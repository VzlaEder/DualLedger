// ============================================================
// DualLedger - Plan de Cuentas universal (servicio puro)
// ============================================================
// Helpers sin dependencias de Vue, IndexedDB ni API: todo recibe
// listas y devuelve listas nuevas (no muta la entrada), para que
// la vista pueda probar cambios antes de guardarlos.
//
// DEC-1 (Opción A, aprobada): `codigo` sigue siendo la IDENTIDAD
// de la cuenta. `orden` es solo presentación (reordenar hermanos
// sin tocar el código). "Reapadronar" = recalcular el código de la
// rama + cascada sobre los descendientes + reparación de las
// referencias que apuntaban al código viejo.
//
// Ver DISENO-PLAN-CUENTAS.md §3 (modelo), §4 (contrato de la API)
// y §6 (UI).
// ============================================================

import * as XLSX_NS from 'xlsx-js-style'
import {
  calcularCodigoPadre,
  compararCodigos,
  naturalezaPorCodigo,
  corregirPlan
} from './importAccounts.js'

// Interop con el CJS de SheetJS: en navegador (Vite) y en Node (tests)
// el objeto real queda en `default`; con fallback al namespace.
const XLSX = XLSX_NS.default || XLSX_NS

// Re-export para que la vista no tenga que importar dos servicios.
export { corregirPlan }

// ------------------------------------------------------------
// Catálogos
// ------------------------------------------------------------

// Naturaleza del saldo (columna `naturaleza` del §3.1).
// A = Activo · P = Pasivo/Patrimonio (acreedor) ·
// E = Egreso (costo o gasto) · R = Ingreso · C = Contra-activo.
export const NATURALEZAS = [
  { valor: 'A', label: 'Activo' },
  { valor: 'P', label: 'Pasivo / Patrimonio' },
  { valor: 'E', label: 'Costo / Gasto' },
  { valor: 'R', label: 'Ingreso' },
  { valor: 'C', label: 'Contra-activo' }
]

// Campos con los que cada tabla referencia una cuenta contable.
// Los usa `repararReferencias` al reapadronar y `buscarUsos` al
// eliminar (§4: artículos, proveedores, activos y documentos).
export const CAMPOS_REFERENCIA = {
  articulos: ['centroCostoCompra', 'centroCostoVenta'],
  proveedores: ['codigoCuenta'],
  activosFijos: ['cuentaActivo', 'cuentaDepreciacionAcumulada', 'cuentaGastoDepreciacion'],
  documentosNoFiscales: ['codigoCuenta']
}

// Máximo de niveles del plan (5 = ej. 1.1.1.01.001).
export const MAX_NIVEL = 5

export const COLUMNAS_PLAN = [
  'Código', 'Cuenta', 'Nivel', 'Naturaleza', 'Grupo', 'Movimiento', 'Orden',
  'Estado', 'Saldo Inicial', 'Debe', 'Haber', 'Saldo Final'
]

// ------------------------------------------------------------
// Helpers locales
// ------------------------------------------------------------

function texto(v) {
  return String(v == null ? '' : v).trim()
}

function num(v, decimales = 2) {
  const n = Number(v)
  if (!isFinite(n)) return 0
  const factor = Math.pow(10, decimales)
  return Math.round(n * factor) / factor
}

const RE_CODIGO = /^\d+(\.\d+)*$/

// ------------------------------------------------------------
// Normalización y validación
// ------------------------------------------------------------

export function cuentaVacio() {
  return {
    codigo: '',
    nombre: '',
    nivel: 1,
    codigoPadre: '',
    grupo: '',
    grupoNombre: '',
    esMovimiento: true,
    orden: 0,
    naturaleza: 'A',
    activa: true,
    config: null,
    saldoInicial: 0,
    debe: 0,
    haber: 0,
    saldoFinal: 0
  }
}

/**
 * Normaliza un formulario a una cuenta completa, derivando lo que
 * sale del código (nivel, padre, grupo) y lo que sale de los
 * hermanos existentes (grupoNombre, esMovimiento).
 */
export function normalizarCuenta(form = {}, { existentes = [], orden = null } = {}) {
  const v = { ...cuentaVacio(), ...(form || {}) }
  const codigo = texto(v.codigo)
  const nivel = codigo ? codigo.split('.').length : 1
  // El padre SIEMPRE se deriva del código: no se puede tener un
  // código y un padre que no concuerden.
  const codigoPadre = codigo ? calcularCodigoPadre(codigo) : texto(v.codigoPadre)
  const grupo = codigo ? codigo.split('.')[0] : ''
  const raiz = (existentes || []).find((c) => c.codigo === grupo)
  const conHijos = (existentes || []).some((c) => c.codigoPadre === codigo)

  return {
    ...v,
    codigo,
    nombre: texto(v.nombre),
    nivel,
    codigoPadre,
    grupo,
    grupoNombre: raiz ? texto(raiz.nombre) : texto(v.grupoNombre),
    // Derivado: una cuenta es de movimiento si no tiene hijos.
    esMovimiento: !conHijos,
    orden: orden == null ? (isFinite(Number(v.orden)) ? Number(v.orden) : 0) : orden,
    // `cuentaVacio()` ya trae 'A', así que hay que mirar SOLO lo que
    // trae el formulario: si el usuario no indicó nada, se deriva del
    // código; si lo indicó, se respeta.
    naturaleza: texto(form.naturaleza) || naturalezaPorCodigo(codigo) || 'A',
    activa: v.activa !== false,
    config: v.config == null ? null : v.config,
    saldoInicial: num(v.saldoInicial),
    debe: num(v.debe),
    haber: num(v.haber),
    saldoFinal: num(v.saldoFinal)
  }
}

// Devuelve '' cuando la cuenta es válida; si no, el mensaje a mostrar.
export function validarCuenta(form = {}, { existentes = [], esNuevo = true, codigoOriginal = '' } = {}) {
  const c = normalizarCuenta(form, { existentes })

  if (!c.nombre) return 'Escribe el nombre de la cuenta.'
  if (!c.codigo) return 'Indica el código de la cuenta.'
  if (!RE_CODIGO.test(c.codigo)) return 'El código debe ser numérico con puntos (ej. 1.1.1.01.001).'
  if (c.nivel > MAX_NIVEL) return `La jerarquía no puede superar ${MAX_NIVEL} niveles.`

  const yaExiste = (existentes || []).some((x) => x.codigo === c.codigo)
  const cambiandoCodigo = !esNuevo && codigoOriginal && c.codigo !== codigoOriginal
  if (yaExiste && (esNuevo || cambiandoCodigo)) {
    return `Ya existe una cuenta con el código ${c.codigo}.`
  }

  if (c.nivel > 1 && !(existentes || []).some((x) => x.codigo === c.codigoPadre)) {
    return `El padre ${c.codigoPadre} no existe en el plan.`
  }
  return ''
}

// ------------------------------------------------------------
// Jerarquía
// ------------------------------------------------------------

/**
 * Siguiente código libre bajo un padre.
 *
 * El ancho del segmento se deduce de los hermanos existentes y, si
 * no los hay, del nivel del hijo (nivel 4 → 2 dígitos `01`,
 * nivel 5 → 3 dígitos `001`, resto → 1 dígito).
 */
export function calcularCodigoHijo(codigoPadre, existentes = []) {
  const padre = texto(codigoPadre)
  const lista = existentes || []

  if (!padre) {
    const raices = lista
      .filter((c) => !c.codigoPadre)
      .map((c) => Number(c.codigo))
      .filter((n) => isFinite(n))
    const max = raices.length ? Math.max(...raices) : 0
    return String(max + 1)
  }

  const prefijo = padre + '.'
  const sufijos = lista
    .map((c) => texto(c.codigo))
    .filter((cod) => cod.startsWith(prefijo) && !cod.slice(prefijo.length).includes('.'))
    .map((cod) => cod.slice(prefijo.length))

  const nivelHijo = padre.split('.').length + 1
  const anchoDefecto = nivelHijo >= MAX_NIVEL ? 3 : nivelHijo === 4 ? 2 : 1

  let ancho = anchoDefecto
  let maximo = 0
  for (const s of sufijos) {
    if (!/^\d+$/.test(s)) continue
    ancho = Math.max(ancho, s.length)
    maximo = Math.max(maximo, Number(s))
  }

  // Siempre el siguiente POR ENCIMA del hermano más alto, nunca se
  // rellena un hueco: reutilizar un código ya emitido re-enlazaría
  // las referencias antiguas que aún apuntaran a la cuenta borrada.
  const n = maximo + 1
  return padre + '.' + String(n).padStart(ancho, '0')
}

/** Todas las cuentas por debajo de `codigo` (sin incluirla). */
export function descendientes(cuentas, codigo) {
  const cod = texto(codigo)
  const hijos = new Map()
  for (const c of cuentas || []) {
    const k = c.codigoPadre || ''
    if (!hijos.has(k)) hijos.set(k, [])
    hijos.get(k).push(c)
  }
  const salida = []
  const visitar = (padre) => {
    for (const h of hijos.get(padre) || []) {
      salida.push(h)
      visitar(h.codigo)
    }
  }
  visitar(cod)
  return salida
}

/**
 * Recalcula todos los campos derivados (nivel, padre, grupo,
 * grupoNombre, esMovimiento). Se invoca tras cualquier cambio
 * estructural para que el plan nunca quede incoherente.
 */
export function refrescarJerarquia(cuentas) {
  const lista = (cuentas || []).map((c) => ({ ...c }))
  const raices = new Map()

  for (const c of lista) {
    c.codigo = texto(c.codigo)
    c.nivel = c.codigo.split('.').length
    c.codigoPadre = calcularCodigoPadre(c.codigo)
    c.grupo = c.codigo.split('.')[0]
    if (c.nivel === 1) raices.set(c.codigo, c.nombre)
  }

  const conHijos = new Set(lista.map((c) => c.codigoPadre).filter(Boolean))
  for (const c of lista) {
    c.grupoNombre = raices.get(c.grupo) || texto(c.grupoNombre)
    c.esMovimiento = !conHijos.has(c.codigo)
    c.orden = isFinite(Number(c.orden)) ? Number(c.orden) : 0
    c.activa = c.activa !== false
    if (!texto(c.naturaleza)) c.naturaleza = naturalezaPorCodigo(c.codigo) || 'A'
  }
  return lista
}

/** Lista plana → árbol con `hijos: []`, ordenado por `orden`. */
export function planAJerarquia(cuentas) {
  const nodos = new Map()
  for (const c of cuentas || []) nodos.set(c.codigo, { ...c, hijos: [] })

  const raices = []
  for (const n of nodos.values()) {
    const padre = n.codigoPadre ? nodos.get(n.codigoPadre) : null
    if (padre) padre.hijos.push(n)
    else raices.push(n)
  }

  const ordenar = (lista) => {
    lista.sort((a, b) => (a.orden - b.orden) || compararCodigos(a.codigo, b.codigo))
    for (const n of lista) ordenar(n.hijos)
  }
  ordenar(raices)
  return raices
}

/** Los 7 grupos raíz, para el filtro "Grupo". */
export function gruposDelPlan(cuentas) {
  return (cuentas || [])
    .filter((c) => c.nivel === 1)
    .map((c) => ({ codigo: c.codigo, nombre: c.nombre }))
}

// ------------------------------------------------------------
// Orden entre hermanos (DEC-1: `orden`, no el código)
// ------------------------------------------------------------

// Renumbera cada grupo de hermanos respetando su orden actual y,
// a igualdad, el orden natural de código.
function normalizarOrdenes(lista) {
  const grupos = new Map()
  for (const c of lista) {
    const k = c.codigoPadre || ''
    if (!grupos.has(k)) grupos.set(k, [])
    grupos.get(k).push(c)
  }

  const ordenFinal = new Map()
  for (const grupo of grupos.values()) {
    grupo.sort((a, b) => (a.orden - b.orden) || compararCodigos(a.codigo, b.codigo))
    grupo.forEach((c, i) => ordenFinal.set(c.codigo, i))
  }
  return lista.map((c) => ({ ...c, orden: ordenFinal.get(c.codigo) }))
}

// Coloca `codigo` en la posición `posicion` dentro de sus hermanos.
function colocarEnPosicion(lista, padre, codigo, posicion) {
  const clave = padre || ''
  const grupo = lista.filter((c) => (c.codigoPadre || '') === clave)
  if (!grupo.some((c) => c.codigo === codigo)) return lista

  grupo.sort((a, b) => (a.orden - b.orden) || compararCodigos(a.codigo, b.codigo))
  const resto = grupo.filter((c) => c.codigo !== codigo)
  const destino = grupo.find((c) => c.codigo === codigo)
  const i = Math.max(0, Math.min(Math.trunc(posicion), resto.length))
  resto.splice(i, 0, destino)

  const ordenFinal = new Map(resto.map((c, idx) => [c.codigo, idx]))
  return lista.map((c) => (ordenFinal.has(c.codigo) ? { ...c, orden: ordenFinal.get(c.codigo) } : c))
}

// ------------------------------------------------------------
// Núcleo del movimiento (reapadronar + cascada)
// ------------------------------------------------------------

/**
 * Mueve `codigo` para que quede bajo `nuevoCodigo` (código completo),
 * arrastrando toda su rama y reordenando los hermanos.
 *
 * Es la máquina compartida por `moverCuenta` ("Mover a…") y por
 * `editarCuenta` cuando el usuario cambia el código a mano.
 */
function aplicarMovimiento(lista, codigo, nuevoCodigo, posicion) {
  const existe = lista.find((c) => c.codigo === codigo)
  if (!existe) return { ok: false, error: `No existe la cuenta ${codigo}.`, cuentas: lista }

  const descs = descendientes(lista, codigo)
  const rama = [existe, ...descs]
  const cambios = []

  if (nuevoCodigo !== codigo) {
    if (!RE_CODIGO.test(nuevoCodigo)) {
      return { ok: false, error: 'El código destino debe ser numérico con puntos.', cuentas: lista }
    }

    const nuevoPadre = calcularCodigoPadre(nuevoCodigo)
    if (nuevoPadre && !lista.some((c) => c.codigo === nuevoPadre)) {
      return { ok: false, error: `El padre ${nuevoPadre} no existe en el plan.`, cuentas: lista }
    }
    // Ciclo: no puede colgarse de sí misma ni de un descendiente.
    if (nuevoPadre === codigo || descs.some((d) => d.codigo === nuevoPadre)) {
      return {
        ok: false,
        error: 'Una cuenta no puede moverse bajo sí misma ni bajo uno de sus descendientes.',
        cuentas: lista
      }
    }

    const enRama = new Set(rama.map((c) => c.codigo))
    for (const c of rama) {
      const destino = nuevoCodigo + c.codigo.slice(codigo.length)
      if (destino.split('.').length > MAX_NIVEL) {
        return {
          ok: false,
          error: `Al mover, ${c.codigo} superaría los ${MAX_NIVEL} niveles de jerarquía.`,
          cuentas: lista
        }
      }
      if (lista.some((x) => x.codigo === destino && !enRama.has(x.codigo))) {
        return {
          ok: false,
          error: `El movimiento chocaría con la cuenta existente ${destino}.`,
          cuentas: lista
        }
      }
      cambios.push({ desde: c.codigo, hasta: destino })
    }
  }

  // Cuentas cabecera inmutables: no se mueven ni se reordenan. Va
  // después de las comprobaciones estructurales para que ciclo y
  // niveles sigan respondiendo con su mensaje propio.
  if (tieneHijos(lista, codigo)) return rechazoCabecera(lista, codigo)

  let nuevas = lista
  if (cambios.length) {
    const mapa = new Map(cambios.map((x) => [x.desde, x.hasta]))
    nuevas = refrescarJerarquia(
      lista.map((c) => (mapa.has(c.codigo) ? { ...c, codigo: mapa.get(c.codigo) } : c))
    )

    // Red de seguridad: el remapeo nunca debe producir duplicados.
    const vistos = new Set()
    for (const c of nuevas) {
      if (vistos.has(c.codigo)) {
        return { ok: false, error: `Código duplicado ${c.codigo} tras el movimiento.`, cuentas: lista }
      }
      vistos.add(c.codigo)
    }
  }

  nuevas = normalizarOrdenes(nuevas)
  if (posicion != null && isFinite(Number(posicion))) {
    nuevas = colocarEnPosicion(nuevas, calcularCodigoPadre(nuevoCodigo), nuevoCodigo, Number(posicion))
  }

  return {
    ok: true,
    cuentas: nuevas,
    cambios,
    cuenta: nuevas.find((c) => c.codigo === nuevoCodigo) || null
  }
}

// ------------------------------------------------------------
// CRUD
// ------------------------------------------------------------

/**
 * Crea una cuenta. Si no se envía `codigo`, se sugiere bajo
 * `codigoPadre` con `calcularCodigoHijo`.
 */
export function crearCuenta(cuentas, form = {}) {
  const lista = cuentas || []
  let codigo = texto(form.codigo)
  if (!codigo) codigo = calcularCodigoHijo(texto(form.codigoPadre), lista)

  const candidata = { ...form, codigo, codigoPadre: calcularCodigoPadre(codigo) }
  const error = validarCuenta(candidata, { existentes: lista, esNuevo: true })
  if (error) return { ok: false, error, cuentas: lista }

  const hermanos = lista.filter((c) => c.codigoPadre === candidata.codigoPadre)
  const orden = hermanos.length ? Math.max(...hermanos.map((c) => c.orden)) + 1 : 0

  const cuenta = normalizarCuenta(candidata, { existentes: lista, orden })
  const nuevas = refrescarJerarquia([...lista, cuenta])
  return { ok: true, cuentas: nuevas, cuenta: nuevas.find((c) => c.codigo === cuenta.codigo) }
}

/**
 * ¿Tiene subcuentas? (La cuenta es cabecera / "madre" del grupo.)
 */
function tieneHijos(lista, codigo) {
  const cod = texto(codigo)
  return lista.some((c) => c.codigoPadre === cod)
}

// Las cuentas cabecera son inmutables: solo se crean y se les
// agregan subcuentas. Protección aplicada en editar, mover,
// reordenar y eliminar (decisión del equipo).
function errorCabecera(cod) {
  return (
    `${cod} es una cuenta cabecera (tiene subcuentas): es inmutable. ` +
    'Solo se puede crear y agregarle subcuentas.'
  )
}

function rechazoCabecera(lista, codigo, extra = {}) {
  return {
    ok: false,
    motivo: 'cabecera_protegida',
    error: errorCabecera(codigo),
    cuentas: lista,
    ...extra
  }
}

/**
 * Edita los datos de una cuenta SIN tocar su código (DEC-1: el
 * código es la identidad). Si llega un `codigo` distinto, se trata
 * como reapadronar y se delega en la misma máquina que "Mover a…".
 *
 * Las cuentas cabecera no se editan (ni siquiera para reapadronar).
 */
export function editarCuenta(cuentas, codigo, cambios = {}) {
  const lista = cuentas || []
  const cod = texto(codigo)
  const idx = lista.findIndex((c) => c.codigo === cod)
  if (idx < 0) return { ok: false, error: `No existe la cuenta ${cod}.`, cuentas: lista }
  if (tieneHijos(lista, cod)) return rechazoCabecera(lista, cod)

  const destino = texto(cambios.codigo)
  if (destino && destino !== cod) {
    return aplicarMovimiento(lista, cod, destino, cambios.orden)
  }

  const actual = lista[idx]
  const candidata = { ...actual, ...cambios, codigo: cod }
  const error = validarCuenta(candidata, { existentes: lista, esNuevo: false, codigoOriginal: cod })
  if (error) return { ok: false, error, cuentas: lista }

  const editada = normalizarCuenta(candidata, { existentes: lista, orden: actual.orden })
  const nuevas = refrescarJerarquia([...lista.slice(0, idx), editada, ...lista.slice(idx + 1)])
  return { ok: true, cuentas: nuevas, cuenta: nuevas.find((c) => c.codigo === cod) }
}

/**
 * "Mover a…": recoloca la cuenta bajo `nuevoPadre` (o la reordena
 * si el padre no cambia) y arrastra su rama.
 *
 * `posicion` = índice entre los hermanos de destino.
 */
export function moverCuenta(cuentas, { codigo, nuevoPadre = null, posicion = null } = {}) {
  const lista = cuentas || []
  const cod = texto(codigo)
  const existe = lista.find((c) => c.codigo === cod)
  if (!existe) return { ok: false, error: `No existe la cuenta ${cod}.`, cuentas: lista }

  // `nuevoPadre === null` significa "no cambiar de padre" (reordenar).
  const padre = nuevoPadre == null ? existe.codigoPadre : texto(nuevoPadre)

  if (padre === existe.codigoPadre) {
    return aplicarMovimiento(lista, cod, cod, posicion)
  }
  if (padre === '') {
    return {
      ok: false,
      error: 'Solo las cuentas de nivel 1 pueden ubicarse en la raíz del plan.',
      cuentas: lista
    }
  }

  // Conserva el segmento propio: 6.1.1.05.008 bajo 6.2.1.01 → 6.2.1.01.008
  const partes = cod.split('.')
  const partesPadre = existe.codigoPadre ? existe.codigoPadre.split('.') : []
  const sufijo = existe.codigoPadre ? partes.slice(partesPadre.length) : partes
  const nuevoCodigo = `${padre}.${sufijo.join('.')}`

  return aplicarMovimiento(lista, cod, nuevoCodigo, posicion)
}

/** Reordenar hermanos (arrastrar y soltar) sin cambiar de padre. */
export function reordenarCuentas(cuentas, codigo, posicion) {
  const lista = cuentas || []
  const c = lista.find((x) => x.codigo === texto(codigo))
  if (!c) return { ok: false, error: `No existe la cuenta ${codigo}.`, cuentas: lista }
  return aplicarMovimiento(lista, c.codigo, c.codigo, posicion)
}

// ------------------------------------------------------------
// Usos, referencias y borrado
// ------------------------------------------------------------

/**
 * Registros que apuntan a alguna de las cuentas indicadas.
 * Devuelve `[{ tabla, campo, codigo, cantidad, ejemplos }]`.
 */
export function buscarUsos(referencias = {}, codigos = []) {
  const objetivos = new Set((Array.isArray(codigos) ? codigos : [codigos]).map(texto))
  const usos = []

  for (const [tabla, items] of Object.entries(referencias || {})) {
    const campos = CAMPOS_REFERENCIA[tabla] || []
    const porClave = new Map()

    for (const item of items || []) {
      for (const campo of campos) {
        const valor = texto(item[campo])
        if (!objetivos.has(valor)) continue
        const clave = `${tabla}|${campo}|${valor}`
        if (!porClave.has(clave)) {
          porClave.set(clave, { tabla, campo, codigo: valor, cantidad: 0, ejemplos: [] })
          usos.push(porClave.get(clave))
        }
        const uso = porClave.get(clave)
        uso.cantidad++
        if (uso.ejemplos.length < 3) {
          uso.ejemplos.push(texto(item.uid || item.rif || item.codigo || item.nombre))
        }
      }
    }
  }
  return usos
}

/**
 * Reescribe las referencias que apuntaban a un código viejo.
 * `cambios` = `[{ desde, hasta }]` (la salida de un reapadronar).
 */
export function repararReferencias(cambios = [], referencias = {}) {
  const mapa = new Map(
    (cambios || []).filter((x) => x && x.desde != null).map((x) => [texto(x.desde), texto(x.hasta)])
  )
  if (!mapa.size) return { referencias, reparaciones: 0, porTabla: {} }

  const salida = {}
  const porTabla = {}
  let total = 0

  for (const [tabla, items] of Object.entries(referencias || {})) {
    const campos = CAMPOS_REFERENCIA[tabla] || []
    let n = 0
    salida[tabla] = (items || []).map((item) => {
      let copia = null
      for (const campo of campos) {
        const destino = mapa.get(texto(item[campo]))
        if (!destino) continue
        if (!copia) copia = { ...item }
        copia[campo] = destino
        n++
      }
      return copia || item
    })
    porTabla[tabla] = n
    total += n
  }

  return { referencias: salida, reparaciones: total, porTabla }
}

/**
 * Borrado con las guardas del §4:
 *
 * 1. Si tiene hijos que NO vienen en el mismo lote → rechaza.
 * 2. Si está referenciada → exige `reasignarA` o `limpiar: true`.
 *    ("reasignarlo a otra cuenta o eliminarlo", del requisito).
 *
 * `referencias` = `{ articulos: [...], proveedores: [...] }`.
 */
export function eliminarCuenta(cuentas, codigos, { referencias = {}, reasignarA = '', limpiar = false } = {}) {
  const lista = cuentas || []
  const objetivos = (Array.isArray(codigos) ? codigos : [codigos]).map(texto).filter(Boolean)
  if (!objetivos.length) {
    return { ok: false, error: 'No hay cuentas para eliminar.', cuentas: lista, referencias }
  }

  const set = new Set(objetivos)

  // Guarda 1: las cuentas cabecera son inmutables: no se eliminan
  // (ni siquiera en cascada explícita con sus subcuentas).
  const protegidas = objetivos.filter((cod) => tieneHijos(lista, cod))
  if (protegidas.length) {
    const hijos = lista.filter((c) => protegidas.includes(c.codigoPadre)).map((c) => c.codigo)
    return rechazoCabecera(lista, protegidas.join(', '), {
      hijos,
      referencias,
      error:
        protegidas.length === 1
          ? `${protegidas[0]} es una cuenta cabecera (tiene subcuentas): es inmutable y no se puede eliminar.`
          : `${protegidas.join(', ')} son cuentas cabecera: inmutables, no se pueden eliminar.`
    })
  }

  // Guarda 2: referencias vivas en otros maestros.
  const usos = buscarUsos(referencias, objetivos)
  if (usos.length && !limpiar && !reasignarA) {
    return {
      ok: false,
      motivo: 'referenciada',
      error: 'La cuenta está referenciada por otros registros.',
      usos,
      cuentas: lista,
      referencias
    }
  }

  const destino = texto(reasignarA)
  if (destino) {
    if (set.has(destino)) {
      return { ok: false, error: 'La cuenta destino no puede ser una de las que se eliminan.', cuentas: lista, referencias }
    }
    if (!lista.some((c) => c.codigo === destino)) {
      return { ok: false, error: `La cuenta destino ${destino} no existe.`, cuentas: lista, referencias }
    }
  }

  let nuevasRefs = referencias
  if (usos.length) {
    if (limpiar) {
      nuevasRefs = reescribirUsos(referencias, set, null)
    } else {
      nuevasRefs = reescribirUsos(referencias, set, destino)
    }
  }

  const nuevas = refrescarJerarquia(lista.filter((c) => !set.has(c.codigo)))
  return { ok: true, cuentas: nuevas, referencias: nuevasRefs, eliminadas: objetivos, usos }
}

// Pone `destino` (o cadena vacía si es null) en los campos que
// apuntaban a alguna de las cuentas eliminadas.
function reescribirUsos(referencias, set, destino) {
  const salida = {}
  for (const [tabla, items] of Object.entries(referencias || {})) {
    const campos = CAMPOS_REFERENCIA[tabla] || []
    salida[tabla] = (items || []).map((item) => {
      let copia = null
      for (const campo of campos) {
        if (!set.has(texto(item[campo]))) continue
        if (!copia) copia = { ...item }
        copia[campo] = destino || ''
      }
      return copia || item
    })
  }
  return salida
}

// ------------------------------------------------------------
// Filtro de la vista
// ------------------------------------------------------------

// ¿Pasa una cuenta los filtros de la vista? Compartido por
// `filtrarCuentas` (tabla plana) y `filasVisiblesArbol` (árbol).
export function coincideFiltro(c, filtros = {}) {
  const f = filtros || {}
  const q = texto(f.busqueda).toLowerCase().trim()
  if (q && !texto(c.codigo).toLowerCase().includes(q) && !texto(c.nombre).toLowerCase().includes(q)) {
    return false
  }
  if (f.nivel != null && f.nivel !== '' && Number(c.nivel) !== Number(f.nivel)) return false
  if (f.grupo && texto(c.grupo) !== texto(f.grupo)) return false
  if (f.soloMovimiento && !c.esMovimiento) return false
  if (f.soloInactivas && c.activa !== false) return false
  if (f.ocultarInactivas && c.activa === false) return false
  return true
}

// ¿Hay algún filtro activo? Decide entre el modo árbol manual
// (ramas `expandidos`) y el modo búsqueda (ruta automática).
export function hayFiltroActivo(filtros = {}) {
  const f = filtros || {}
  return Boolean(
    texto(f.busqueda).trim() ||
      (f.nivel != null && f.nivel !== '') ||
      f.grupo ||
      f.soloMovimiento ||
      f.soloInactivas ||
      f.ocultarInactivas
  )
}

export function filtrarCuentas(cuentas, filtros = {}) {
  return (cuentas || []).filter((c) => coincideFiltro(c, filtros))
}

/**
 * Filas visibles de la vista con árbol colapsable (§6.2):
 *
 * · Sin filtros: solo se desciende por las ramas en `expandidos`
 *   (colapsado por defecto → se ven las raíces del plan).
 * · Con filtros: se muestra una cuenta si coincide o si algún
 *   descendiente coincide (los padres quedan como contexto de la
 *   ruta) y NO depende del estado de expansión.
 *
 * Cada fila sale con `profundidad` (para la sangría) y `coincide`
 * (false = es contexto de ruta, no pasó el filtro).
 */
export function filasVisiblesArbol(cuentas, { expandidos = null, filtros = {} } = {}) {
  const lista = cuentas || []
  const nodos = new Map()
  for (const c of lista) nodos.set(c.codigo, c)

  // Hijos por padre (con el mismo orden que la tabla: `orden` y
  // luego código natural).
  const hijos = new Map()
  for (const c of lista) {
    const k = c.codigoPadre || ''
    if (!hijos.has(k)) hijos.set(k, [])
    hijos.get(k).push(c)
  }
  const ordenar = (arr) => arr.sort((a, b) => (a.orden - b.orden) || compararCodigos(a.codigo, b.codigo))
  for (const arr of hijos.values()) ordenar(arr)

  // Raíces: nivel 1 o cuyo padre no exista en el plan (huérfana
  // de una importación incompleta) — mismo criterio que planAJerarquia.
  const raices = lista.filter((c) => !c.codigoPadre || !nodos.has(c.codigoPadre))
  ordenar(raices)

  const hayFiltro = hayFiltroActivo(filtros)
  const abiertos = expandidos instanceof Set ? expandidos : new Set(expandidos || [])

  // Coincide la rama: la cuenta o algún descendiente (memoizado).
  const rama = new Set()
  const propias = new Set()
  const calcular = (c) => {
    const propia = coincideFiltro(c, filtros)
    if (propia) propias.add(c.codigo)
    let hay = propia
    for (const h of hijos.get(c.codigo) || []) {
      if (calcular(h)) hay = true
    }
    if (hay) rama.add(c.codigo)
    return hay
  }
  for (const r of raices) calcular(r)

  const salida = []
  const visitar = (codigo, profundidad) => {
    for (const h of hijos.get(codigo) || []) {
      if (hayFiltro && !rama.has(h.codigo)) continue
      salida.push({ ...h, profundidad, coincide: hayFiltro ? propias.has(h.codigo) : true })
      // Con filtro se desciende siempre (los hijos ya se encargan
      // de filtrarse); a mano, solo si la rama está abierta.
      if (hayFiltro || abiertos.has(h.codigo)) visitar(h.codigo, profundidad + 1)
    }
  }

  for (const r of raices) {
    if (hayFiltro && !rama.has(r.codigo)) continue
    salida.push({ ...r, profundidad: 1, coincide: hayFiltro ? propias.has(r.codigo) : true })
    if (hayFiltro || abiertos.has(r.codigo)) visitar(r.codigo, 2)
  }
  return salida
}

// ------------------------------------------------------------
// Exportación
// ------------------------------------------------------------

function listaExportacion(cuentas, { soloRama = '' } = {}) {
  const lista = cuentas || []
  const raiz = texto(soloRama)
  if (!raiz) return lista
  const cuenta = lista.find((c) => c.codigo === raiz)
  if (!cuenta) return lista
  return [cuenta, ...descendientes(lista, raiz)]
}

function filaPlan(c) {
  return [
    c.codigo,
    c.nombre,
    c.nivel,
    texto(c.naturaleza),
    texto(c.grupoNombre),
    c.esMovimiento ? 'Sí' : 'No',
    c.orden,
    c.activa === false ? 'Inactiva' : 'Activa',
    num(c.saldoInicial),
    num(c.debe),
    num(c.haber),
    num(c.saldoFinal)
  ]
}

/**
 * CSV con la convención del repo: separador `;`, campos entre
 * comillas, BOM `\uFEFF` (para que Excel lea UTF-8) y `\r\n`.
 */
export function exportarCsv(cuentas, opciones = {}) {
  const filas = listaExportacion(cuentas, opciones).map(filaPlan)
  const cuerpo = [COLUMNAS_PLAN, ...filas]
    .map((fila) => fila.map((v) => `"${texto(v).replace(/"/g, '""')}"`).join(';'))
    .join('\r\n')
  return '\uFEFF' + cuerpo + '\r\n'
}

/** Devuelve un `ArrayBuffer` listo para descargar como .xlsx. */
export function exportarXlsx(cuentas, opciones = {}) {
  const aoa = [COLUMNAS_PLAN, ...listaExportacion(cuentas, opciones).map(filaPlan)]
  const wb = XLSX.utils.book_new()
  const ws = XLSX.utils.aoa_to_sheet(aoa)
  ws['!cols'] = [
    { wch: 18 }, { wch: 46 }, { wch: 7 }, { wch: 12 }, { wch: 34 },
    { wch: 11 }, { wch: 7 }, { wch: 10 },
    { wch: 14 }, { wch: 14 }, { wch: 14 }, { wch: 14 }
  ]
  XLSX.utils.book_append_sheet(wb, ws, 'Plan de Cuentas')
  return XLSX.write(wb, { type: 'array', bookType: 'xlsx' })
}
