import { getJson, postJson, putJson, deleteJson } from '../utils/api.js'
import {
  guardarDocumentosLocal,
  marcarSincronizado,
  getDocumentosLocales,
  eliminarDocumentoLocal,
  generarUid
} from '../stores/comprasDb.js'
import { agregarPendiente, getProveedores, hayDatosEnOtraEmpresa } from '../stores/maestrosDb.js'
import { empresaActiva } from '../utils/empresa.js'
import { filtrarPorEmpresa } from './aislamientoServidor.js'
import { tipoTransaccionPorDefecto, tipoTransaccionDel } from '../utils/tipoTransaccion.js'
import { normalizeControlNumber } from '../utils/parse.js'
import { quitarImagen, sinImagen } from '../utils/imagen.js'

// ============================================================
// Servicio del Libro de Compras (front <-> API)
// ============================================================
// Estrategia offline-first: el documento se guarda siempre en
// IndexedDB y se intenta enviar a la API. Si la API no responde,
// queda en la cola de sincronización para reintentar después.
// ============================================================

export const TIPO_SYNC_COMPRAS = 'compras_documento'

// La API responde `documentos` (confirmados) y `errores` (rechazados
// con uid). Todo local que no aparezca entre los confirmados debe
// volver a la cola: si no, se queda guardado solo en este equipo
// y nadie lo reintenta. Exception: un rechazo marcado `duplicado` es
// definitivo (la factura ya existe en la base) — reencolarlo sería
// un reintento cada dos minutos que nunca va a ser aceptado.
export function documentosNoConfirmados(res, locales) {
  const confirmados = new Set(
    ((res && res.documentos) || []).map((d) => d && d.uid).filter(Boolean)
  )
  const duplicados = new Set(
    ((res && res.errores) || [])
      .filter((e) => e && e.duplicado && e.uid)
      .map((e) => e.uid)
  )
  return locales.filter((d) => d && d.uid && !confirmados.has(d.uid) && !duplicados.has(d.uid))
}

export function normalizarRif(rif) {
  return String(rif || '').replace(/[\s-]/g, '').toUpperCase()
}

// --- Reglas fiscales (verificadas con el Libro real del cliente) ---
//   Total de Compras = Base Nac + Cred.Fiscal Nac + No Gravadas
//                      + Base Imp + Cred.Fiscal Imp
//                      + Base Adicional + Cred.Fiscal Adicional
//   Credito Fiscal = Base Imponible × Alicuota (por cada grupo IVA)
//   Ret IVA = Base Imponible Nac × Alicuota × %Contribucion
//
// El "triple IVA" es la tercera alícuota de una misma factura
// (además de la nacional y la de importación): p. ej. 16 % general,
// 8 % adicional y 31 % suntuario / exento.
// ============================================================

function redondear2(v) {
  return Math.round((Number(v) || 0) * 100) / 100
}

// Grupos de IVA: base, alícuota y crédito fiscal de cada uno.
export const GRUPOS_IVA = [
  { grupo: 'nacional', base: 'baseNacional', alicuota: 'alicuotaNac', credito: 'creditoFiscalNac', alicuotaDefecto: 16 },
  { grupo: 'importacion', base: 'baseImportacion', alicuota: 'alicuotaImp', credito: 'creditoFiscalImp', alicuotaDefecto: 16 },
  { grupo: 'adicional', base: 'baseAdicional', alicuota: 'alicuotaAdic', credito: 'creditoFiscalAdic', alicuotaDefecto: 8 }
]

export function calcularCreditoFiscal(record) {
  const base = Number(record.baseNacional) || 0
  const alicuota = Number(record.alicuotaNac) || 16
  if (!base) return 0
  return Math.round(base * alicuota) / 100
}

// Crédito fiscal de un grupo cualquiera (nacional, importación o adicional).
export function calcularCreditoFiscalGrupo(record, def) {
  const base = Number(record[def.base]) || 0
  const alicuota = Number(record[def.alicuota]) || def.alicuotaDefecto
  return redondear2(base * alicuota / 100)
}

export function calcularTotalCompras(record) {
  let total = Number(record.noGravadas) || 0
  for (const def of GRUPOS_IVA) {
    total += (Number(record[def.base]) || 0) + (Number(record[def.credito]) || 0)
  }
  return redondear2(total)
}

// Signo del documento: las notas de crédito restan en el libro.
export function esNotaCredito(record) {
  return (record && record.tipoDocumento) === 'nota_credito'
}

// Tipo de transacción (columna del SENIAT): ver utils/tipoTransaccion.js.
export {
  TIPOS_TRANSACCION,
  esTipoNota,
  tipoTransaccionPorDefecto,
  tipoTransaccionDel
} from '../utils/tipoTransaccion.js'

export function signoDocumento(record) {
  return esNotaCredito(record) ? -1 : 1
}

// Recalcula automáticamente al editar un campo:
//   - base o alícuota de un grupo -> su crédito fiscal
//   - cualquier componente      -> total de compras
// Devuelve SOLO los campos que cambian (para fusionarlos en el
// registro). El total nunca pisa una edición del propio total, y el
// crédito fiscal tampoco se recalcula si lo que se editó es el
// propio crédito (edición manual respetada pero validada aparte).
export function recalcularDocumento(record, campo) {
  const cambios = {}
  for (const def of GRUPOS_IVA) {
    if (campo === def.base || campo === def.alicuota) {
      cambios[def.credito] = calcularCreditoFiscalGrupo(record, def)
    }
  }
  const componentes = ['noGravadas', ...GRUPOS_IVA.flatMap((d) => [d.base, d.credito])]
  // El total se recalcula si cambió un componente O si la edición
  // recalculó un crédito fiscal (p. ej. al cambiar la alícuota).
  if (componentes.includes(campo) || Object.keys(cambios).length > 0) {
    cambios.totalComprasIVA = calcularTotalCompras({ ...record, ...cambios })
  }
  return cambios
}

// --- Validación fiscal (misma regla que la API) ---
// Devuelve [{ nivel: 'error'|'aviso', campo, mensaje }]. Se usa en
// vivo mientras se edita: "no importa si se edita: los cálculos se
// sacan solos y si no cuadran, se notifica".
const RE_COMPROBANTE_RET = /^\d{6}\d{8}$/
const TOLERANCIA = 0.01

function rifValidoFormato(rif) {
  return /^[VEJPGC]\d{9}$/.test(normalizarRif(rif))
}

export function validarDocumento(doc) {
  const avisos = []
  const add = (nivel, campo, mensaje) => avisos.push({ nivel, campo, mensaje })
  const num = (v) => Number(v) || 0

  if (!doc.fecha) add('error', 'fecha', 'Falta la fecha del documento')
  if (!doc.rif) {
    add('error', 'rif', doc.ambito === 'ventas' ? 'Falta el RIF del cliente' : 'Falta el RIF del proveedor')
  } else if (!rifValidoFormato(doc.rif)) add('aviso', 'rif', 'El RIF no tiene un formato válido (letra + 9 dígitos)')

  const total = num(doc.totalComprasIVA)
  const totalEsperado = calcularTotalCompras(doc)
  if (Math.abs(total - totalEsperado) > TOLERANCIA) {
    add('aviso', 'totalComprasIVA',
      `El total (${total.toFixed(2)}) no coincide con base + crédito fiscal + no gravadas (${totalEsperado.toFixed(2)})`)
  }

  for (const def of GRUPOS_IVA) {
    const base = num(doc[def.base])
    const ali = num(doc[def.alicuota]) || def.alicuotaDefecto
    const cf = num(doc[def.credito])
    if (base > 0 && Math.abs(cf - redondear2(base * ali / 100)) > TOLERANCIA) {
      add('aviso', def.credito,
        `El crédito fiscal (${cf.toFixed(2)}) no coincide con ${base.toFixed(2)} × ${ali}% (${redondear2(base * ali / 100).toFixed(2)})`)
    }
  }

  const pct = num(doc.porcentajeContribucion)
  const ret = num(doc.retIVA)
  const baseNac = num(doc.baseNacional)
  const aliNac = num(doc.alicuotaNac) || 16
  if (baseNac > 0 && pct > 0) {
    const retEsperado = redondear2(baseNac * aliNac / 100 * pct / 100)
    if (Math.abs(ret - retEsperado) > TOLERANCIA) {
      add('aviso', 'retIVA',
        `La retención (${ret.toFixed(2)}) no coincide con base × ${aliNac}% × ${pct}% (${retEsperado.toFixed(2)})`)
    }
  }

  if (doc.comprobanteIVA) {
    if (!RE_COMPROBANTE_RET.test(String(doc.comprobanteIVA))) {
      add('error', 'comprobanteIVA', 'El comprobante de retención debe tener el formato AAAAMM + 8 dígitos')
    }
    if (!doc.fechaIVA) add('aviso', 'fechaIVA', 'Falta la fecha del comprobante de retención')
  }

  if (total === 0 && ret === 0) {
    add('aviso', 'totalComprasIVA', 'El documento no tiene importes ni retención')
  }

  // Una nota de crédito resta: montos positivos mezclarían el libro.
  if (esNotaCredito(doc) && total > 0) {
    add('aviso', 'totalComprasIVA', 'Una nota de crédito normalmente lleva montos negativos (resta en el libro)')
  }

  return avisos
}

// Tipos de documento que maneja el Libro de Compras (incluye
// exportación, que se carga y procesa como cualquier otra pero con su
// propio tipo para reportes y contabilización).
export const TIPOS_DOCUMENTO_LIBRO = [
  { value: 'factura', label: 'Factura' },
  { value: 'nota_credito', label: 'Nota Crédito' },
  { value: 'nota_debito', label: 'Nota Débito' },
  { value: 'factura_exportacion', label: 'Factura Exportación' },
  { value: 'reporte_z', label: 'Reporte Z' }
]

export function etiquetaTipoDocumento(tipo) {
  const t = TIPOS_DOCUMENTO_LIBRO.find((x) => x.value === tipo)
  return t ? t.label : (tipo || 'Factura')
}

// Campos monetarios del documento: al clasificar como nota de crédito
// se niegan (una NC RESTA en el Libro de Compras, incluida la Ret IVA).
export const CAMPOS_MONETARIOS = [
  'totalComprasIVA', 'baseNacional', 'creditoFiscalNac', 'noGravadas',
  'baseImportacion', 'creditoFiscalImp', 'baseAdicional', 'creditoFiscalAdic',
  'retIVA', 'retIslr1', 'islr1', 'retIslr2', 'islr2', 'igtf'
]

// Fija el signo (abs × signo) de los montos no nulos del registro.
export function montosConSigno(record, signo) {
  const out = {}
  for (const campo of CAMPOS_MONETARIOS) {
    const n = Number(record && record[campo]) || 0
    if (n === 0) continue
    out[campo] = Math.round(Math.abs(n) * signo * 100) / 100
  }
  return out
}

// Defaults al clasificar un registro por tipo de documento:
//   - exportación: el IVA de exportación no se carga como nacional;
//   - nota de crédito: TODOS los montos se vuelven negativos (resta);
//   - nota de débito / factura: los montos quedan positivos (suman).
export function cambiosPorTipoDocumento(tipo, record = {}) {
  // El tipo de transacción lo fija el tipo de documento: la compra
  // siempre "01 - Reg" y la nota su código (ver utils/tipoTransaccion.js).
  const transaccion = tipoTransaccionPorDefecto(tipo)
  if (tipo === 'factura_exportacion') {
    return { tipoDocumento: tipo, alicuotaNac: 0, creditoFiscalNac: 0, tipoTransaccion: transaccion }
  }
  if (tipo === 'nota_credito') {
    return { tipoDocumento: tipo, tipoTransaccion: transaccion, ...montosConSigno(record, -1) }
  }
  if (tipo === 'nota_debito') {
    return { tipoDocumento: tipo, tipoTransaccion: transaccion, ...montosConSigno(record, 1) }
  }
  if (tipo === 'factura') {
    const alicuota = Number(record.alicuotaNac) || 16
    return { tipoDocumento: tipo, alicuotaNac: alicuota, tipoTransaccion: transaccion, ...montosConSigno(record, 1) }
  }
  return { tipoDocumento: tipo, tipoTransaccion: transaccion }
}

// Retención de IVA sugerida (base × alícuota × % contribución).
export function calcularRetIva(record) {
  const base = Number(record.baseNacional) || 0
  const alicuota = Number(record.alicuotaNac) || 16
  const pct = Number(record.porcentajeContribucion) || 0
  if (!base || !pct) return null
  return Math.round(base * alicuota * pct) / 10000
}

// === Retenciones del documento (como el sistema anterior) ===
//   TOTAL RETENIDO = Ret IVA + Ret ISLR 1 + Ret ISLR 2
//   TOTAL A PAGAR  = Total de compras - TOTAL RETENIDO
// (I.S.L.R. 1 y 2 son datos informativos del comprobante: no suman
// al retenido, igual que en el sistema anterior.)
export function totalRetenido(record) {
  return redondear2(
    (Number(record.retIVA) || 0) +
    (Number(record.retIslr1) || 0) +
    (Number(record.retIslr2) || 0)
  )
}

export function totalAPagar(record) {
  return redondear2((Number(record.totalComprasIVA) || 0) - totalRetenido(record))
}

// --- Maestros de proveedores ---

// Caché POR EMPRESA: si fuera global, cambiar de empresa (sin
// logout) devolvería los proveedores de la anterior.
let proveedoresCache = { empresaId: null, lista: null }

export async function cargarProveedores({ force = false } = {}) {
  const empresaId = (empresaActiva() || {}).id || null
  if (!force && proveedoresCache.empresaId === empresaId && proveedoresCache.lista) {
    return proveedoresCache.lista
  }
  let lista
  try {
    const res = await getJson('/proveedores')
    const crudos = res.proveedores || []
    const { conEmpresa, filas } = filtrarPorEmpresa(crudos, empresaId)
    if (conEmpresa) {
      lista = filas
    } else if (await hayDatosEnOtraEmpresa()) {
      // API sin multiempresa y otra empresa ya tiene datos locales:
      // no "heredar" proveedores ajenos (aislamiento por empresa).
      lista = await getProveedores().catch(() => [])
    } else {
      lista = crudos
    }
  } catch {
    lista = await getProveedores().catch(() => [])
  }
  proveedoresCache = { empresaId, lista }
  return lista
}

export function buscarProveedorEnLista(lista, rif) {
  const r = normalizarRif(rif)
  if (!r) return null
  return (lista || []).find((p) => normalizarRif(p.rif) === r) || null
}

// Busca el proveedor en el maestro local y, si no está, en la API.
export async function buscarProveedor(rif) {
  const r = normalizarRif(rif)
  if (!r) return null
  const locales = await getProveedores().catch(() => [])
  const local = buscarProveedorEnLista(locales, r)
  if (local) return local
  const remotos = await cargarProveedores()
  return buscarProveedorEnLista(remotos, r)
}

// Rellena los campos que dependen del proveedor.
// Sólo completa lo que está vacío, salvo el % de contribución (que es
// el dato fiscal que manda) y la cuenta contable por defecto.
export function autoCompletarProveedor(record, proveedor, opciones = {}) {
  if (!proveedor) return {}
  const forzar = !!opciones.forzar
  const cambios = {}
  const vacio = (v) => v === undefined || v === null || v === '' || (typeof v === 'number' && v === 0)
  // Por defecto sólo se rellenan los campos vacíos: el dato del documento manda.
  // Con { forzar: true } gana el maestro (selección explícita del usuario).
  const set = (campo, valor) => {
    if (valor === null || valor === undefined || valor === '') return
    if (!forzar && !vacio(record[campo])) return
    cambios[campo] = valor
  }

  set('nombreRazon', proveedor.nombre)
  set('condicion', proveedor.condicion)
  set('proveedorRif', normalizarRif(proveedor.rif))
  // El RIF del documento es el del proveedor: si el registro no lo
  // trae (OCR no lo leyó), se completa desde el maestro.
  set('rif', proveedor.rif)
  set('codigoCuenta', proveedor.codigoCuenta)
  set('diasCredito', proveedor.diasCredito)
  set('conceptoIslr', proveedor.conceptoIslr)
  // La dirección fiscal: es lo que el cliente pedía que "cargara".
  // En la ficha del proveedor puede estar en direccionFiscal o en direccion.
  set('direccionFiscal', proveedor.direccionFiscal || proveedor.direccion)

  // El % de contribución del maestro rellena el campo vacío.
  const pct = Number(proveedor.porcentajeRetIva)
  if (pct && (forzar || vacio(record.porcentajeContribucion))) {
    cambios.porcentajeContribucion = pct
  }
  return cambios
}

// ============================================================
// Duplicados: una misma factura no puede cargarse dos veces
// ============================================================
// Regla del cliente (máxima prioridad): para un proveedor no pueden
// existir dos facturas iguales. La llave es RIF + número de factura,
// y también RIF + número de control cuando el control es real (el
// comodín "00-0" no identifica a ningún documento). Las notas de
// crédito y de débito referencian una factura: quedan fuera.

// Número de factura/control en forma comparable: sin guiones, puntos
// ni espacios, en mayúsculas y sin ceros a la izquierda — así
// "00-0000001" (como lo pide el cliente) y "0000001" (como lo trae
// el OCR) resuelven a la misma factura.
export function normalizarNumeroDocumento(valor) {
  return String(valor || '').toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .replace(/^0+(?=\d)/, '')
}

// RIF comparable con lo que guarda la base (la consulta SQL quita
// todo lo que no sea letra o número): "J-500821484" y "J500821484"
// tienen que resolverse igual en ambos lados.
function rifComparable(rif) {
  return String(rif || '').toUpperCase().replace(/[^A-Z0-9]/g, '')
}

// Un control formado solo por ceros (p. ej. el comodín "00-0") no
// sirve para comparar: lo tiene cualquier factura sin control.
function controlRealDe(valor) {
  const ctrl = normalizarNumeroDocumento(valor)
  return ctrl && !/^0+$/.test(ctrl) ? ctrl : ''
}

// ¿Este documento entra en la regla de duplicados?
export function esFacturaComparable(doc) {
  if (!doc) return false
  const tipo = doc.tipoDocumento || 'factura'
  if (tipo === 'nota_credito' || tipo === 'nota_debito') return false
  if (!rifComparable(doc.rif)) return false
  return !!(normalizarNumeroDocumento(doc.nroFactura) || controlRealDe(doc.nroControl))
}

// Compras y ventas son libros distintos: una factura puede repetirse
// entre ellos sin ser duplicado.
function ambitoDe(doc) {
  return (doc && (doc.ambito || (doc.payload && doc.payload.ambito))) || 'compras'
}

// Documento existente que choca con `nuevo` (o null). El propio
// `nuevo.uid` nunca cuenta: editar un documento no es duplicarlo.
export function duplicadoDe(nuevo, existentes) {
  if (!esFacturaComparable(nuevo)) return null
  const rif = rifComparable(nuevo.rif)
  const ambito = ambitoDe(nuevo)
  const factura = normalizarNumeroDocumento(nuevo.nroFactura)
  const control = controlRealDe(nuevo.nroControl)
  for (const doc of existentes || []) {
    if (!doc || doc.uid === nuevo.uid) continue
    if (ambitoDe(doc) !== ambito) continue
    if (rifComparable(doc.rif) !== rif) continue
    if (!esFacturaComparable(doc)) continue
    if (factura && normalizarNumeroDocumento(doc.nroFactura) === factura) return doc
    if (control && controlRealDe(doc.nroControl) === control) return doc
  }
  return null
}

// Mensaje en lenguaje llano para quien usa el sistema.
export function mensajeDuplicado(nuevo, existente) {
  const nombre = String((existente && existente.nombreRazon) || nuevo.nombreRazon || '').trim()
  const facturaNueva = normalizarNumeroDocumento(nuevo.nroFactura)
  const mismaFactura = facturaNueva &&
    facturaNueva === normalizarNumeroDocumento(existente && existente.nroFactura)
  const que = mismaFactura
    ? `la factura ${nuevo.nroFactura}`
    : `el número de control ${nuevo.nroControl}`
  const de = nombre ? ` de ${nombre}` : ''
  return `Ya está registrada ${que}${de}: no se puede guardar otra vez.`
}

// Base de comparación: lo que hay en este equipo (IndexedDB, que solo
// guarda la empresa activa) más lo que haya en la API (cubierto desde
// otra computadora). La API se consulta por RIF para no bajarse el
// libro entero; si no responde, manda lo local.
async function baseDeDuplicados(candidatos) {
  const porUid = new Map()
  try {
    for (const doc of await getDocumentosLocales()) {
      if (doc && doc.uid) porUid.set(doc.uid, doc)
    }
  } catch { /* sin IndexedDB: se compara solo con la API */ }
  const rifs = [...new Set(candidatos.map((c) => normalizarRif(c.rif)).filter(Boolean))]
  await Promise.all(rifs.map(async (rif) => {
    try {
      const res = await getJson('/compras/documentos?rif=' + encodeURIComponent(rif) + '&limit=500')
      for (const doc of (res && res.documentos) || []) {
        if (doc && doc.uid) porUid.set(doc.uid, doc)
      }
    } catch { /* sin API: manda lo local */ }
  }))
  return [...porUid.values()]
}

// Devuelve [{ uid, mensaje, existente, verUid }] por cada registro que
// ya está en la base. También detecta repetidos dentro del mismo lote
// (cargar la misma factura dos veces en una sola subida).
// `verUid` es el uid del documento ya guardado cuando se conoce: el
// aviso de repetido lo usa para abrirlo. En un repetido del mismo lote
// no hay nada guardado que abrir, y el rechazo de la API no trae ese
// uid, así que va en null y el aviso queda solo con el mensaje.
export async function buscarDuplicados(records) {
  const candidatos = (records || []).filter(esFacturaComparable)
  if (!candidatos.length) return []
  const existentes = await baseDeDuplicados(candidatos)
  const enLote = []
  const duplicados = []
  for (const doc of candidatos) {
    const yaGuardado = duplicadoDe(doc, existentes)
    const choque = yaGuardado || duplicadoDe(doc, enLote)
    if (choque) {
      duplicados.push({
        uid: doc.uid,
        mensaje: mensajeDuplicado(doc, choque),
        existente: choque,
        verUid: yaGuardado && choque.uid ? choque.uid : null
      })
    } else {
      enLote.push(doc)
    }
  }
  return duplicados
}

// --- Persistencia ---

export function prepararDocumento(record) {
  return {
    uid: record.uid || generarUid(),
    nro: Number(record.nro) || null,
    tipoDocumento: record.tipoDocumento || 'factura',
    fecha: record.fecha || '',
    rif: record.rif || '',
    nombreRazon: record.nombreRazon || '',
    porcentajeContribucion: record.porcentajeContribucion === '' || record.porcentajeContribucion === null || record.porcentajeContribucion === undefined
      ? ''
      : Number(record.porcentajeContribucion),
    condicion: record.condicion || '',
    nroFactura: record.nroFactura || '',
    // Siempre con el prefijo 00- (aunque el registro venga de un
    // Excel o de la edición manual sin formato).
    nroControl: normalizeControlNumber(record.nroControl),
    numeroMaquinaFiscal: record.numeroMaquinaFiscal || '',
    nroNotaDebito: record.nroNotaDebito || '',
    nroNotaCredito: record.nroNotaCredito || '',
    tipoTransaccion: tipoTransaccionDel(record),
    nroFacturaAfectada: record.nroFacturaAfectada || '',
    totalComprasIVA: Number(record.totalComprasIVA) || 0,
    noGravadas: Number(record.noGravadas) || 0,
    baseNacional: Number(record.baseNacional) || 0,
    alicuotaNac: Number(record.alicuotaNac) || 16,
    creditoFiscalNac: Number(record.creditoFiscalNac) || 0,
    baseImportacion: Number(record.baseImportacion) || 0,
    alicuotaImp: Number(record.alicuotaImp) || 16,
    creditoFiscalImp: Number(record.creditoFiscalImp) || 0,
    baseAdicional: Number(record.baseAdicional) || 0,
    alicuotaAdic: Number(record.alicuotaAdic) || 8,
    creditoFiscalAdic: Number(record.creditoFiscalAdic) || 0,
    direccionFiscal: record.direccionFiscal || '',
    numExpediente: record.numExpediente || '',
    numPlanilla: record.numPlanilla || '',
    fechaPlanilla: record.fechaPlanilla || '',
    retIVA: Number(record.retIVA) || 0,
    comprobanteIVA: record.comprobanteIVA || '',
    fechaIVA: record.fechaIVA || '',
    retIslr1: Number(record.retIslr1) || 0,
    islr1: Number(record.islr1) || 0,
    retIslr2: Number(record.retIslr2) || 0,
    islr2: Number(record.islr2) || 0,
    igtf: Number(record.igtf) || 0,
    proveedorRif: record.proveedorRif || '',
    codigoCuenta: record.codigoCuenta || '',
    diasCredito: Number(record.diasCredito) || 0,
    conceptoIslr: record.conceptoIslr || '',
    estado: record.estado || 'BORRADOR',
    // Apartado de destino: 'compras' | 'ventas'. Lo decide el usuario
    // antes de procesar el lote (ProcesarPanel) y separa el Libro de
    // Compras del de Ventas, además de orientar el asiento contable.
    ambito: record.ambito || (record.payload && record.payload.ambito) || 'compras',
    origen: record.origen || 'ocr',
    origenArchivo: record.origenArchivo || record.source || '',
    motorOcr: record.engine || '',
    notas: record.notas || record.note || '',
    observaciones: record.observaciones || '',
    documentoPadreUid: record.documentoPadreUid || '',
    // Punto 13: imagen compacta del escaneo. Se guarda SOLO en
    // IndexedDB (viaja con el documento local) para que la miniatura
    // siga visible después de guardar; se quita antes de enviar a la
    // API con quitarImagen().
    imagen: typeof record.imagen === 'string' ? record.imagen : '',
    // `ambito` se replica dentro de `payload` (JSON libre que la API
    // sí persiste): el back no conoce el campo y lo descarta, y sin
    // él la venta volvería a clasificarse como compra al regenerar
    // los asientos desde lo que devuelve el servidor.
    payload: { ...(record.payload || {}), ambito: record.ambito || (record.payload && record.payload.ambito) || 'compras' }
  }
}

// Guarda los documentos: primero en local, después en la API.
// Devuelve { guardados, errores, offline }.
//
// Al guardar se genera el asiento contable de cada documento (requisito:
// "cada vez que se registra una factura se crea un asiento"). El asiento
// se persiste con uid estable, de modo que corregir la factura lo
// actualiza en lugar de duplicarlo.
export async function guardarDocumentos(records, { revisarDuplicados = true } = {}) {
  // Bloqueo de duplicados ANTES de tocar nada: la misma factura del
  // mismo proveedor no entra ni en local ni en la API.
  if (revisarDuplicados) {
    const duplicados = await buscarDuplicados(records)
    if (duplicados.length) {
      return {
        guardados: 0,
        errores: duplicados.map((d) => ({ uid: d.uid, error: d.mensaje, duplicado: true })),
        duplicados,
        offline: false
      }
    }
  }

  const docs = records.map(prepararDocumento)
  const locales = await guardarDocumentosLocal(docs)

  // Asiento automático: si falla (p. ej. sin IndexedDB) el documento
  // ya quedó guardado; el asiento se regenerará en Contabilizar.
  for (const doc of locales) await regenerarAsientoDe(doc)

  const duplicados = []
  try {
    const res = await postJson('/compras/documentos/sync', { documentos: quitarImagen(locales) })
    // El servidor rechazó un duplicado (otra computadora lo guardó
    // primero): el ejemplar local se retira junto con su asiento para
    // no dejar una copia fantasma, y no se reencola.
    for (const e of (res.errores || [])) {
      if (!e || !e.duplicado || !e.uid) continue
      await eliminarDocumentoLocal(e.uid)
      await borrarAsientosDe(e.uid)
      duplicados.push({ uid: e.uid, mensaje: String(e.error || 'Ya está registrada esa factura.'), existente: null })
    }
    for (const d of res.documentos || []) {
      await marcarSincronizado(d.uid, d)
    }
    for (const d of documentosNoConfirmados(res, locales)) {
      try {
        await agregarPendiente(TIPO_SYNC_COMPRAS, sinImagen(d), { uid: d.uid })
      } catch (e) {
        console.warn('[compras] no se pudo encolar un documento rechazado:', e)
      }
    }
    return { guardados: res.guardados || 0, errores: res.errores || [], duplicados, offline: false }
  } catch (e) {
    for (const d of locales) {
      await agregarPendiente(TIPO_SYNC_COMPRAS, sinImagen(d), { uid: d.uid })
    }
    return { guardados: 0, errores: [], duplicados, offline: true, error: e.message }
  }
}

// El reintento de la cola vive en src/services/sync.js
// (sincronizarCola/sincronizarAhora), que además cubre los
// demás módulos y se dispara solo al volver la conexión.

// Filtro local equivalente al del back (`construirWhereDocumentos`).
// Cuando la API no responde se devuelven los documentos del navegador
// (modo local); si no se aplicaran aquí los filtros, buscar por
// proveedor o por RIF devolvería la lista completa sin filtrar.
// `fecha` llega como DD/MM/AAAA y `fechaIso` como YYYY-MM-DD.
export function filtrarDocumentosLocales(docs = [], filtros = {}) {
  const { rif = '', proveedor = '', desde = '', hasta = '', estado = '', q = '' } = filtros || {}
  const sinGuiones = (v) => String(v || '').toUpperCase().replace(/[\s-]/g, '')
  const r = sinGuiones(rif)
  const p = String(proveedor || '').trim().toLowerCase()
  const e = String(estado || '').trim()
  const t = String(q || '').trim().toLowerCase()
  const d1 = fechaIsoLocal(desde)
  const d2 = fechaIsoLocal(hasta)

  return (docs || []).filter((d) => {
    if (r && !sinGuiones(d.rif).includes(r)) return false
    if (p && !String(d.nombreRazon || d.nombre_razon || '').toLowerCase().includes(p)) return false
    // Estado sin importar mayúsculas/minúsculas: en la BD puede quedar
    // "Validado" y el filtro llegar como "VALIDADO" (o al revés).
    if (e && String(d.estado || '').trim().toUpperCase() !== e.toUpperCase()) return false
    if (t) {
      const texto = [d.nombreRazon, d.nombre_razon, d.rif, d.nroFactura, d.nroControl, d.comprobanteIva, d.comprobante]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
      if (!texto.includes(t)) return false
    }
    const f = fechaIsoLocal(d.fecha || d.fechaIso)
    if (d1 && (!f || f < d1)) return false
    if (d2 && (!f || f > d2)) return false
    return true
  })
}

// Valida una fecha escrita en los filtros (DD/MM/AAAA o AAAA-MM-DD).
// Devuelve false si está vacía mal escrita: un 32/13/2026 o un texto
// cualquiera llegaría al back y se ignoraría en silencio (o tiraría
// error de SQL), y el usuario creería que el filtro se aplicó.
export function fechaFiltroValida(valor) {
  const s = String(valor || '').trim()
  if (!s) return true
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/)
  if (m) return fechaReal(Number(m[1]), Number(m[2]), Number(m[3]))
  m = s.match(/^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{2}|\d{4})$/)
  if (m) {
    let anio = m[3]
    if (anio.length === 2) anio = 2000 + Number(anio)
    return fechaReal(Number(anio), Number(m[2]), Number(m[1]))
  }
  return false
}

function fechaReal(anio, mes, dia) {
  if (!anio || mes < 1 || mes > 12 || dia < 1 || dia > 31) return false
  const d = new Date(anio, mes - 1, dia)
  return d.getFullYear() === anio && d.getMonth() === mes - 1 && d.getDate() === dia
}

// Fecha a ISO (YYYY-MM-DD) para comparar rangos en modo local.
function fechaIsoLocal(valor) {
  if (!valor) return ''
  if (valor instanceof Date && !isNaN(valor)) return valor.toISOString().slice(0, 10)
  const s = String(valor).trim()
  let m = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/)
  if (m) return `${m[1]}-${String(m[2]).padStart(2, '0')}-${String(m[3]).padStart(2, '0')}`
  m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})/)
  if (m) {
    let anio = m[3]
    if (anio.length <= 3) anio = String(2000 + parseInt(anio, 10))
    return `${anio}-${String(m[2]).padStart(2, '0')}-${String(m[1]).padStart(2, '0')}`
  }
  return ''
}

// Lista los documentos. Si la API no responde, devuelve los locales.
// Aislamiento por empresa: si la API ya etiqueta con `empresa_id`
// El back (versión del compañero) todavía no persiste `payload` ni el
// campo `ambito`: los descarta al guardar y no los devuelve al leer.
// Como el apartado (compras/ventas) y el contenido de `payload`
// (totales, retenciones, ámbito) son datos del documento, se
// completan aquí desde la copia local, que sí los conserva. En cuanto
// el back los incluya, esta fusión deja de aportar nada: los valores
// ya vienen en la respuesta.
async function completarDesdeLocal(filas) {
  const locales = await getDocumentosLocales()
  if (!locales.length) return filas
  const porUid = new Map(locales.map((d) => [d.uid, d]))
  return filas.map((f) => {
    const l = porUid.get(f.uid)
    if (!l) return f
    const p = f.payload && typeof f.payload === 'object' ? f.payload : null
    return {
      ...f,
      payload: p && Object.keys(p).length ? p : (l.payload || {}),
      ambito: f.ambito || l.ambito || ''
    }
  })
}

// se devuelven solo los de esta empresa; si todavía no (back actual)
// y otra empresa tiene datos locales, se usan los locales en lugar
// de mezclar documentos ajenos. El header `X-Empresa-Id` viaja en
// la petición para que el back pueda aplicar el filtro.
export async function listarDocumentos(filtros = {}) {
  const params = new URLSearchParams()
  for (const [k, v] of Object.entries(filtros)) {
    if (v !== '' && v !== null && v !== undefined) params.set(k, v)
  }
  try {
    const res = await getJson('/compras/documentos?' + params.toString())
    const crudos = res.documentos || []
    const empresaId = (empresaActiva() || {}).id || null
    const { conEmpresa, filas } = filtrarPorEmpresa(crudos, empresaId)
    if (conEmpresa) {
      const documentos = await completarDesdeLocal(filas)
      // `res.total` es el total real del back (puede traer más filas de
      // las que entran en el límite); sin él la vista no puede avisar
      // de que la lista está cortada en 500.
      return { documentos, total: res.total || documentos.length, origen: 'api', error: null, conEmpresa: true }
    }
    if (await hayDatosEnOtraEmpresa()) {
      const locales = filtrarDocumentosLocales(await getDocumentosLocales(), filtros)
      return { documentos: locales, total: locales.length, origen: 'local', error: null, conEmpresa: false }
    }
    const documentos = await completarDesdeLocal(crudos)
    return { documentos, total: res.total || 0, origen: 'api', error: null, conEmpresa: false }
  } catch (e) {
    const locales = filtrarDocumentosLocales(await getDocumentosLocales(), filtros)
    return { documentos: locales, total: locales.length, origen: 'local', error: e.message, conEmpresa: false }
  }
}

// `conEmpresa` (opcional): resultado de listarDocumentos. Si la lista
// vino etiquetada, el back separa por empresa y el agregado llega ya
// calculado solo para esta empresa (header X-Empresa-Id); se confía en
// él. Sin esa señal y con datos de otra empresa en local, el resumen
// sin etiqueta no se usa (la vista oculta las tarjetas con v-if).
export async function obtenerResumen(filtros = {}, { conEmpresa = null } = {}) {
  const params = new URLSearchParams()
  for (const [k, v] of Object.entries(filtros)) {
    if (v !== '' && v !== null && v !== undefined) params.set(k, v)
  }
  try {
    const res = await getJson('/compras/documentos/resumen?' + params.toString())
    if (conEmpresa) return res.resumen
    const empresaId = (empresaActiva() || {}).id || null
    const { conEmpresa: etiquetado } = filtrarPorEmpresa(res.resumen ? [res.resumen] : [], empresaId)
    if (!etiquetado && (await hayDatosEnOtraEmpresa())) return null
    return res.resumen
  } catch {
    return null
  }
}

// El asiento contable es una entidad derivada del documento: al borrar
// la factura hay que borrar también sus asientos para no dejar filas
// huérfanas en el Libro Diario. Nunca debe romper el borrado del doc.
async function borrarAsientosDe(uid) {
  try {
    const { eliminarAsientosDeDocumento } = await import('./asientos.js')
    await eliminarAsientosDeDocumento(uid)
  } catch (e) {
    console.warn('[compras] no se pudieron borrar los asientos de', uid, e)
  }
}

// Regenera (y por uid estable, sobrescribe) el asiento del documento.
async function regenerarAsientoDe(doc) {
  try {
    const { generarYGuardarAsientos } = await import('./asientos.js')
    await generarYGuardarAsientos([doc], [])
  } catch (e) {
    console.warn('[compras] no se pudo generar el asiento:', e)
  }
}

export async function eliminarDocumento(uid) {
  await deleteJson('/compras/documentos/' + encodeURIComponent(uid))
  await eliminarDocumentoLocal(uid)
  await borrarAsientosDe(uid)
}

export async function guardarDocumento(documento) {
  // Misma regla que en el lote: una factura repetida no se guarda.
  const duplicados = await buscarDuplicados([documento])
  if (duplicados.length) {
    const err = new Error(duplicados[0].mensaje)
    err.duplicado = true
    throw err
  }
  const doc = prepararDocumento(documento)
  const [local] = await guardarDocumentosLocal([doc])
  await regenerarAsientoDe(local)
  try {
    const res = await putJson('/compras/documentos/' + encodeURIComponent(local.uid), sinImagen(doc))
    await marcarSincronizado(local.uid, res.documento || {})
    return { documento: res.documento, offline: false }
  } catch (e) {
    // Rechazo por duplicado: la factura ya está en la base. El ejemplar
    // local y su asiento se retiran y NO se encola (nunca sería
    // aceptado); el error se propaga para que la vista lo muestre.
    if (e && e.duplicado) {
      await eliminarDocumentoLocal(local.uid)
      await borrarAsientosDe(local.uid)
      throw e
    }
    await agregarPendiente(TIPO_SYNC_COMPRAS, sinImagen(local), { uid: local.uid })
    return { documento: local, offline: true, error: e.message }
  }
}

// Baja offline-first: se quita primero de IndexedDB para que la vista
// nunca muestre un documento ya eliminado aunque la API esté caída.
export async function eliminarDocumentoOffline(uid) {
  await eliminarDocumentoLocal(uid)
  try {
    await deleteJson('/compras/documentos/' + encodeURIComponent(uid))
    return { offline: false }
  } catch (e) {
    await agregarPendiente(TIPO_SYNC_COMPRAS + '_delete', { uid }, { uid, motivo: 'delete_documento' })
    return { offline: true, error: e.message }
  }
}
