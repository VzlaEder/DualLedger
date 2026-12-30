// ============================================================
// DualLedger - Motor de reglas de cuentas (§8)
// ============================================================
// Servicio puro: sin Vue, sin IndexedDB, sin API. Las reglas
// viven en el store `reglasCuentas` (src/stores/reglasCuentasDb.js)
// y se sincronizan con POST /reglas-cuentas/sync.
//
// Reglas del diseño:
//   · Orden de precedencia: `activa` → ORIGEN (`config` antes que
//     `aprendida`) → `prioridad` → `peso` → recencia. Gana el
//     primero (§8.2).
//   · `confianza = min(0.95, 0.5 + 0.05 * peso)`; las de origen
//     `config` salen con confianza 1 y etiqueta "Configurado"
//     (§8.3).
//   · Umbral: por debajo de 0.60 la sugerencia es "débil".
//   · Aprender = +1 de peso y `ultimaCuenta` con la decisión
//     humana; descartar = `activa = false` (§8.4).
// ============================================================

// ------------------------------------------------------------
// Catálogos
// ------------------------------------------------------------

// Ámbitos en orden de precedencia (menor prioridad = primero).
// `aprendizaje: true` marca los ámbitos que el motor puede
// aprender solo (los de `config` vienen del maestro legacy).
export const AMBITOS = [
  { ambito: 'tipo_documento', prioridad: 5, origen: 'config', aprendizaje: false, etiqueta: 'Tipo de documento' },
  { ambito: 'retencion_iva', prioridad: 7, origen: 'config', aprendizaje: false, etiqueta: 'Retención IVA' },
  { ambito: 'retencion_islr', prioridad: 8, origen: 'config', aprendizaje: false, etiqueta: 'Retención ISLR' },
  { ambito: 'proveedor_articulo', prioridad: 10, origen: 'aprendida', aprendizaje: true, etiqueta: 'Proveedor + artículo' },
  { ambito: 'articulo', prioridad: 20, origen: 'aprendida', aprendizaje: true, etiqueta: 'Artículo' },
  { ambito: 'proveedor', prioridad: 30, origen: 'aprendida', aprendizaje: true, etiqueta: 'Proveedor' },
  { ambito: 'categoria', prioridad: 40, origen: 'aprendida', aprendizaje: true, etiqueta: 'Categoría' },
  { ambito: 'centro_costo', prioridad: 45, origen: 'config', aprendizaje: false, etiqueta: 'Centro de costo' },
  { ambito: 'cuenta_proveedor', prioridad: 50, origen: 'config', aprendizaje: false, etiqueta: 'Cuenta del proveedor' },
  { ambito: 'default', prioridad: 90, origen: 'config', aprendizaje: false, etiqueta: 'Por defecto' }
]

// Por debajo de esto la sugerencia se pinta como "débil".
export const UMBRAL_CONFIANZA = 0.6

// Claves de condición que reconoce cada ámbito (y por tanto las
// que puede traer el contexto).
const CLAVES_AMBITO = {
  tipo_documento: ['tipoDocumento'],
  retencion_iva: ['porcentaje'],
  retencion_islr: ['codigoConcepto'],
  proveedor_articulo: ['rif', 'codigoArticulo'],
  articulo: ['codigoArticulo'],
  proveedor: ['rif'],
  categoria: ['grupoArticulos'],
  centro_costo: ['centroCosto'],
  cuenta_proveedor: ['rif'],
  default: []
}

// ------------------------------------------------------------
// Helpers
// ------------------------------------------------------------

function texto(v) {
  return String(v == null ? '' : v).trim()
}

function meta(ambito) {
  return AMBITOS.find((a) => a.ambito === ambito) || null
}

// Acepta los nombres del contexto del diseño (`codigoConceptoIslr`,
// `porcentajeRetIva`) y los canónicos de la condición.
export function normalizarContexto(ctx = {}) {
  const c = ctx || {}
  const porcentaje = c.porcentaje != null && c.porcentaje !== '' ? c.porcentaje : (c.porcentajeRetIva ?? '')
  return {
    rif: texto(c.rif),
    codigoArticulo: texto(c.codigoArticulo),
    grupoArticulos: texto(c.grupoArticulos),
    tipoDocumento: texto(c.tipoDocumento),
    porcentaje: porcentaje === '' ? '' : Number(porcentaje),
    codigoConcepto: texto(c.codigoConcepto ?? c.codigoConceptoIslr),
    centroCosto: texto(c.centroCosto)
  }
}

// Condición con las claves en orden fijo (para comparar y para
// generar el id de forma determinista entre dispositivos). Las
// claves vacías se descartan: `{ codigo: 'M', rif: '' }` y
// `{ codigo: 'M' }` son la MISMA regla.
function condicionOrdenada(condicion = {}) {
  const salida = {}
  for (const k of Object.keys(condicion || {}).sort()) {
    const v = condicion[k]
    if (v === '' || v == null) continue
    salida[k] = v
  }
  return salida
}

export function mismaCondicion(a, b) {
  return JSON.stringify(condicionOrdenada(a)) === JSON.stringify(condicionOrdenada(b))
}

// Id determinista: mismo ámbito + misma condición = misma regla.
export function idRegla(ambito, condicion) {
  return `${ambito}:${JSON.stringify(condicionOrdenada(condicion))}`
}

// ------------------------------------------------------------
// Confianza y explicación (§8.3)
// ------------------------------------------------------------

export function confianza(regla) {
  if (!regla) return 0
  if (regla.origen === 'config') return 1
  const peso = Number(regla.peso) || 0
  return Math.min(0.95, 0.5 + 0.05 * peso)
}

export function explicacionRegla(regla, contexto = {}) {
  if (!regla) return ''
  const ctx = normalizarContexto(contexto)
  const peso = Number(regla.peso) || 0

  switch (regla.ambito) {
    case 'tipo_documento':
      return `Configurado: tipo de documento ${ctx.tipoDocumento || '—'} → cuenta`
    case 'retencion_iva':
      return `Configurado: retención IVA ${ctx.porcentaje || '—'}% → cuenta`
    case 'retencion_islr':
      return `Configurado: concepto ISLR ${ctx.codigoConcepto || '—'} → cuenta`
    case 'proveedor_articulo':
      return `${peso} registro(s) previo(s) con este proveedor y artículo`
    case 'articulo':
      return `${peso} registro(s) previo(s) con este artículo`
    case 'proveedor':
      return `${peso} registro(s) previo(s) con este proveedor`
    case 'categoria':
      return `${peso} registro(s) previo(s) de esta categoría`
    case 'centro_costo':
      return `Configurado: centro de costo ${ctx.centroCosto || '—'} → cuenta`
    case 'cuenta_proveedor':
      return 'Configurado en la ficha del proveedor'
    case 'default':
      return 'Cuenta por defecto configurable'
    default:
      return ''
  }
}

// ------------------------------------------------------------
// Condición y precedencia
// ------------------------------------------------------------

/**
 * Condición canónica de un ámbito para el contexto dado, o null
 * si el contexto no trae lo que el ámbito necesita.
 */
export function condicionPara(ambito, contexto = {}) {
  const ctx = normalizarContexto(contexto)
  const claves = CLAVES_AMBITO[ambito]
  if (!claves) return null
  if (!claves.length) return {}

  const condicion = {}
  for (const clave of claves) {
    const valor = ctx[clave]
    if (valor === '' || valor == null) return null
    condicion[clave] = valor
  }
  return condicion
}

function condicionCoincide(condicion, ctx) {
  const entradas = Object.entries(condicion || {})
  if (!entradas.length) return true // `default`
  return entradas.every(([clave, valor]) => {
    const enContexto = ctx[clave]
    if (enContexto === '' || enContexto == null) return false
    if (typeof valor === 'number' || typeof enContexto === 'number') {
      return Number(valor) === Number(enContexto)
    }
    return texto(valor) === texto(enContexto)
  })
}

// origen → prioridad → peso (mayor primero) → recencia → id.
function compararPrecedencia(a, b) {
  const oa = a.origen === 'config' ? 0 : 1
  const ob = b.origen === 'config' ? 0 : 1
  if (oa !== ob) return oa - ob

  const pa = Number(a.prioridad) || 0
  const pb = Number(b.prioridad) || 0
  if (pa !== pb) return pa - pb

  const wa = Number(a.peso) || 0
  const wb = Number(b.peso) || 0
  if (wa !== wb) return wb - wa

  const ta = texto(a.actualizadaEn)
  const tb = texto(b.actualizadaEn)
  if (ta !== tb) return ta < tb ? 1 : -1

  return texto(a.id) < texto(b.id) ? -1 : 1
}

// ------------------------------------------------------------
// Evaluación (§8.3)
// ------------------------------------------------------------

/**
 * Mejor regla aplicable al contexto.
 *
 * @param {Array} reglas   todas las reglas de la empresa
 * @param {object} contexto `{ rif, codigoArticulo, grupoArticulos, tipoDocumento, … }`
 * @returns {null | { codigo, ambito, origen, confianza, debil,
 *                   etiqueta, explicacion, regla }}
 */
export function evaluarReglas(reglas, contexto = {}) {
  const ctx = normalizarContexto(contexto)

  const candidatas = (reglas || [])
    .filter((r) => r && r.activa !== false)
    .filter((r) => condicionCoincide(r.condicion, ctx))

  if (!candidatas.length) return null

  const mejor = [...candidatas].sort(compararPrecedencia)[0]
  const c = confianza(mejor)

  return {
    codigo: texto(mejor.cuentaCodigo),
    ambito: mejor.ambito,
    origen: mejor.origen,
    confianza: c,
    debil: c < UMBRAL_CONFIANZA,
    etiqueta: mejor.origen === 'config' ? 'Configurado' : 'Aprendido',
    explicacion: explicacionRegla(mejor, ctx),
    regla: mejor
  }
}

// ------------------------------------------------------------
// Aprendizaje (§8.4)
// ------------------------------------------------------------

/**
 * Ámbito más específico que el contexto permite aprender.
 * Solo los ámbitos `aprendizaje: true`: la configuración
 * explícita no se inventa desde el histórico.
 */
export function ambitoMasEspecifico(contexto = {}) {
  const ctx = normalizarContexto(contexto)
  for (const a of AMBITOS) {
    if (!a.aprendizaje) continue
    if (condicionPara(a.ambito, ctx)) return a.ambito
  }
  return null
}

/**
 * Registra la decisión humana al guardar una compra: +1 de peso
 * y `ultimaCuenta` en la regla del ámbito más específico.
 *
 * Si el contador ignoró la sugerencia y eligió otra cuenta, la
 * regla aprende igualmente (el histórico es la fuente de verdad).
 * Una regla descartada (`activa: false`) NO se reactiva desde
 * aquí: el descarte es explícito del usuario.
 *
 * @returns {{ reglas: Array, aprendio: object|null }}
 */
export function aprenderDeRegistro(reglas = [], contexto = {}, cuenta = '') {
  const lista = [...(reglas || [])]
  const cod = texto(cuenta)
  const ambito = ambitoMasEspecifico(contexto)
  if (!ambito || !cod) return { reglas: lista, aprendio: null }

  const condicion = condicionPara(ambito, contexto)
  const idx = lista.findIndex((r) => r && r.ambito === ambito && mismaCondicion(r.condicion, condicion))

  if (idx < 0) {
    const nueva = {
      id: idRegla(ambito, condicion),
      ambito,
      origen: 'aprendida',
      prioridad: meta(ambito).prioridad,
      condicion,
      cuentaCodigo: cod,
      peso: 1,
      ultimaCuenta: cod,
      activa: true
    }
    lista.push(nueva)
    return { reglas: lista, aprendio: nueva }
  }

  const actual = lista[idx]
  const actualizada = {
    ...actual,
    cuentaCodigo: cod,
    peso: (Number(actual.peso) || 0) + 1,
    ultimaCuenta: cod,
    actualizadaEn: new Date().toISOString()
  }
  lista[idx] = actualizada
  return { reglas: lista, aprendio: actualizada }
}

/**
 * Descarte explícito del chip: la combinación deja de
 * sugerirse (`activa = false`), sin borrar el historial.
 */
export function descartarRegla(reglas = [], { ambito, condicion } = {}) {
  const lista = [...(reglas || [])]
  const idx = lista.findIndex((r) => r && r.ambito === ambito && mismaCondicion(r.condicion, condicion))
  if (idx < 0) return { reglas: lista, descartada: null }

  const actual = lista[idx]
  const descartada = { ...actual, activa: false, actualizadaEn: new Date().toISOString() }
  lista[idx] = descartada
  return { reglas: lista, descartada }
}

/**
 * Fallback de arranque: si no hay reglas, se siembran recorriendo
 * las compras ya registradas para no partir de cero.
 *
 * `documentos` = filas de `comprasDocumentos`
 * (`{ proveedorRif, codigoCuenta, detalles: [{ codigo }] }`).
 */
export function reglasDesdeHistorial(documentos = []) {
  const acumuladas = new Map()

  for (const doc of documentos || []) {
    const cuenta = texto(doc && doc.codigoCuenta)
    if (!cuenta) continue
    const rif = texto(doc.proveedorRif || doc.rif)

    for (const linea of (doc && doc.detalles) || []) {
      const codigoArticulo = texto(linea.codigo)
      if (!codigoArticulo) continue

      const ambito = rif ? 'proveedor_articulo' : 'articulo'
      const condicion = rif ? { rif, codigoArticulo } : { codigoArticulo }
      const clave = idRegla(ambito, condicion)
      const previa = acumuladas.get(clave)

      if (previa) {
        previa.peso += 1
        previa.ultimaCuenta = cuenta
        previa.cuentaCodigo = cuenta
      } else {
        acumuladas.set(clave, {
          id: clave,
          ambito,
          origen: 'aprendida',
          prioridad: meta(ambito).prioridad,
          condicion: condicionOrdenada(condicion),
          cuentaCodigo: cuenta,
          peso: 1,
          ultimaCuenta: cuenta,
          activa: true
        })
      }
    }
  }

  return [...acumuladas.values()].sort(compararPrecedencia)
}

// ------------------------------------------------------------
// Contexto desde la factura en pantalla
// ------------------------------------------------------------

/**
 * Construye el contexto de evaluación a partir de la factura que
 * se está editando.
 *
 * Con UNA sola línea se usa también su artículo (el ámbito más
 * específico); con varias, solo si todas caen en la misma
 * categoría.
 */
export function contextoDesdeFactura(factura = {}, articulos = []) {
  const f = factura || {}
  const codigos = [...new Set((f.detalles || []).map((l) => texto(l.codigo)).filter(Boolean))]

  const contexto = {
    rif: texto(f.proveedorRif),
    tipoDocumento: texto(f.tipoDocumento || f.tipo || 'factura'),
    codigoArticulo: '',
    grupoArticulos: ''
  }

  if (codigos.length === 1) {
    contexto.codigoArticulo = codigos[0]
    const art = (articulos || []).find((a) => texto(a.codigo) === codigos[0])
    if (art) contexto.grupoArticulos = texto(art.grupoArticulos)
  } else if (codigos.length > 1) {
    const grupos = new Set(
      codigos.map((cod) => {
        const art = (articulos || []).find((a) => texto(a.codigo) === cod)
        return art ? texto(art.grupoArticulos) : ''
      })
    )
    if (grupos.size === 1) contexto.grupoArticulos = [...grupos][0]
  }

  return contexto
}

// ------------------------------------------------------------
// Cuenta inicial para clasificar (punto 6 del plan)
// ------------------------------------------------------------

/**
 * Cuenta con la que se abre "Clasificar en cuenta" en la revisión
 * del documento: la que sugiere la mejor regla aplicable al
 * proveedor/artículos de la factura.
 *
 * Si no hay reglas (o todas están descartadas) devuelve '' y la
 * fila queda sin cuenta: el usuario la elige a mano.
 *
 * @param {Array}  reglas    reglas de la empresa (store `reglasCuentas`)
 * @param {object} factura   `{ proveedorRif, tipoDocumento, detalles: [{ codigo }] }`
 * @param {Array}  articulos maestro de artículos (para `grupoArticulos`)
 * @returns {string} código de cuenta o ''
 */
export function cuentaInicial(reglas, factura, articulos = []) {
  const r = evaluarReglas(reglas, contextoDesdeFactura(factura, articulos))
  return r && r.codigo ? r.codigo : ''
}
