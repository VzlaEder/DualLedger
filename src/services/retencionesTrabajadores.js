// ============================================================
// DualLedger - Retenciones de ISLR a trabajadores / personas
// ============================================================
// Registro central de pagos con retención ISLR hechos a personas
// naturales y jurídicas (trabajadores, profesionales, arrendadores).
//
// NO duplica lo que ya existe:
//   · Nómina ya calcula la retención del trabajador (concepto
//     ISLR_EMPL / fórmula islr_trabajador) dentro del período;
//   · Compras diarias permite agregar ISLR manual sobre facturas;
// este módulo registra el pago/retención que NO está amarrado a una
// factura de compra ni al período de nómina, con su comprobante y
// su exportación.
//
// Reutiliza: catálogo §14.2 (conceptosSeniat.js), la fórmula con UT
// igual que comprasDiarias (base × % − sustraendo × UT), el
// comprobante oficial (utils/comprobanteRetencion.js) y la
// validación de RIF (services/rif.js).
// ============================================================

import { resolverConcepto, codigoSeniatDe } from './conceptosSeniat.js'
import { validarRif, formatearRif } from './rif.js'

function num(v, def = 0) {
  const n = Number(v)
  return isFinite(n) ? n : def
}

function red(v, d = 2) {
  const f = Math.pow(10, d)
  return Math.round(num(v) * f) / f
}

function texto(v) {
  return String(v == null ? '' : v).trim()
}

// ------------------------------------------------------------
// Columnas de los archivos de exportación (mismo estilo SENIAT)
// ------------------------------------------------------------
export const COLUMNAS_TXT = [
  'FECHA_PAGO', 'DOCUMENTO', 'BENEFICIARIO', 'COD_CONCEPTO', 'CONCEPTO',
  'BASE_IMPONIBLE', 'PORCENTAJE', 'SUSTRAENDO_UT', 'MONTO_RETENIDO',
  'COMPROBANTE', 'PERIODO'
]
const COLUMNAS_CSV = COLUMNAS_TXT

// ------------------------------------------------------------
// Validación del documento del beneficiario: cédula (V-/E-) o
// RIF (J/G/P/C). Devuelve el documento normalizado.
// ------------------------------------------------------------
export function validarDocumentoPersona(doc) {
  const d = texto(doc).toUpperCase().replace(/\s/g, '')
  if (!d) {
    return { valido: false, documento: '', error: 'Indica la cédula o el RIF del beneficiario.' }
  }
  // Cédula: V-20111222-5 (con o sin guiones; 7 u 8 dígitos).
  const ced = d.match(/^([VE])-?(\d{7,8})-?(\d)$/)
  if (ced) {
    return { valido: true, documento: `${ced[1]}-${ced[2]}-${ced[3]}`, error: '' }
  }
  // Cédula numérica pura (teclado sin letra): se asume venezolana.
  if (/^\d{7,8}$/.test(d)) {
    return { valido: true, documento: `V-${d}`, error: '' }
  }
  // RIF: letra + 9 dígitos con dígito verificador.
  if (/^[JGPC]\d{9}$/.test(d)) {
    const r = validarRif(d)
    if (r.valido) return { valido: true, documento: formatearRif(r.rif), error: '' }
    return { valido: false, documento: d, error: r.error }
  }
  return { valido: false, documento: d, error: 'Formato inválido (ej. V-20111222-5 o J500821484).' }
}

// ------------------------------------------------------------
// Cálculo de la retención: base × % / 100 − sustraendo × UT
// (misma fórmula que comprasDiarias → calcularRetenciones).
// Si el catálogo define base mínima en UT y la base no la
// alcanza, la retención es cero.
// ------------------------------------------------------------
export function calcularRetencion(datos = {}, opciones = {}) {
  const base = Math.max(0, num(datos.base))
  const concepto = resolverConcepto(datos.concepto, opciones.conceptos || []) || null

  const porcentaje = datos.porcentaje !== undefined && datos.porcentaje !== ''
    ? num(datos.porcentaje)
    : num(concepto && concepto.porcentaje)

  const sustraendoUt = datos.sustraendoUt !== undefined && datos.sustraendoUt !== ''
    ? num(datos.sustraendoUt)
    : num(concepto && concepto.sustraendoUt)

  const ut = Math.max(0, num(opciones.unidadTributaria))
  const sustraendo = red(sustraendoUt * ut)
  const baseMinima = red(num(concepto && concepto.baseMinimaUt) * ut)

  let monto = red(Math.max(0, base * porcentaje / 100 - sustraendo))
  let aviso = ''
  if (baseMinima > 0 && base < baseMinima) {
    monto = 0
    aviso = `La base (${red(base)}) no alcanza la mínima del concepto (${baseMinima}).`
  }

  return {
    concepto,
    codigoSeniat: codigoSeniatDe(concepto || {}),
    porcentaje: red(porcentaje),
    sustraendoUt: red(sustraendoUt),
    sustraendo,
    baseMinima,
    ut,
    monto,
    aviso
  }
}

// ------------------------------------------------------------
// Validación completa antes de guardar.
// ------------------------------------------------------------
export function validarRetencion(r = {}, opciones = {}) {
  const errores = []
  if (!texto(r.fechaPago)) errores.push('La fecha de pago es obligatoria.')
  else if (!/^\d{4}-\d{2}-\d{2}$/.test(texto(r.fechaPago))) {
    errores.push('La fecha de pago debe tener formato AAAA-MM-DD.')
  }
  if (!texto(r.beneficiario)) errores.push('El beneficiario es obligatorio.')

  const doc = validarDocumentoPersona(r.documento)
  if (!doc.valido) errores.push(doc.error)

  const concepto = resolverConcepto(r.concepto, opciones.conceptos || [])
  if (!concepto) errores.push('Selecciona un concepto del catálogo SENIAT.')

  if (!(num(r.base) > 0)) errores.push('La base imponible debe ser mayor que cero.')
  if (!texto(r.comprobante)) errores.push('El número de comprobante es obligatorio.')

  return { valido: errores.length === 0, errores, documento: doc.documento, concepto }
}

// ------------------------------------------------------------
// Construye la retención normalizada y lista para persistir.
// ------------------------------------------------------------
export function crearRetencion(r = {}, opciones = {}) {
  const validacion = validarRetencion(r, opciones)
  if (!validacion.valido) return { ok: false, errores: validacion.errores }

  const calculo = calcularRetencion(r, opciones)
  const fechaPago = texto(r.fechaPago)
  const comprobante = texto(r.comprobante)

  return {
    ok: true,
    retencion: {
      uid: texto(r.uid) || `rt-${fechaPago}-${comprobante}`.replace(/\s+/g, ''),
      fechaPago,
      periodo: fechaPago.slice(0, 7).replace('-', ''),
      documento: validacion.documento,
      beneficiario: texto(r.beneficiario),
      concepto: validacion.concepto.codigo,
      codigoSeniat: calculo.codigoSeniat || codigoSeniatDe(validacion.concepto),
      conceptoNombre: validacion.concepto.nombre,
      base: red(r.base),
      porcentaje: calculo.porcentaje,
      sustraendoUt: calculo.sustraendoUt,
      sustraendo: calculo.sustraendo,
      monto: calculo.monto,
      comprobante,
      notas: texto(r.notas),
      creadoEn: texto(r.creadoEn) || new Date().toISOString()
    }
  }
}

// ------------------------------------------------------------
// Datos para el comprobante oficial (mismo shape que devuelve
// retencionIslrDeDocumento de seniatXml.js → htmlComprobanteIslr).
// ------------------------------------------------------------
export function datosComprobante(r = {}) {
  const doc = validarDocumentoPersona(r.documento)
  const calculo = calcularRetencion(r, {})
  return {
    rifRetenido: (doc.documento || texto(r.documento)).replace(/[\s-]/g, '').toUpperCase(),
    nombreRetenido: texto(r.beneficiario),
    numeroComprobante: texto(r.comprobante),
    numeroControl: '',
    numeroFactura: '',
    fechaFactura: '',
    fechaDeclaracion: texto(r.fechaPago),
    conceptoCodigo: texto(r.codigoSeniat) || calculo.codigoSeniat,
    conceptoNombre: texto(r.conceptoNombre),
    baseImponible: red(r.base),
    porcentaje: num(r.porcentaje),
    montoDocumento: red(r.base),
    sustraendo: red(r.sustraendo),
    montoRetenido: red(r.monto)
  }
}

// ------------------------------------------------------------
// Filtros y resumen para la vista.
// ------------------------------------------------------------
export function filtrarRetenciones(lista = [], filtros = {}) {
  const desde = texto(filtros.desde)
  const hasta = texto(filtros.hasta)
  const concepto = texto(filtros.concepto)
  const q = texto(filtros.busqueda).toLowerCase()

  return (lista || []).filter((r) => {
    if (desde && texto(r.fechaPago) < desde) return false
    if (hasta && texto(r.fechaPago) > hasta) return false
    if (concepto && texto(r.concepto) !== concepto && texto(r.codigoSeniat) !== concepto) return false
    if (q) {
      const en = [
        r.beneficiario, r.documento, r.comprobante,
        r.conceptoNombre, r.codigoSeniat, r.notas
      ].some((v) => texto(v).toLowerCase().includes(q))
      if (!en) return false
    }
    return true
  })
}

export function resumenRetenciones(lista = []) {
  let base = 0
  let retenido = 0
  for (const r of lista || []) {
    base += num(r.base)
    retenido += num(r.monto)
  }
  return { registros: (lista || []).length, base: red(base), retenido: red(retenido) }
}

// ------------------------------------------------------------
// Exportaciones: TXT (pipe, estilo SENIAT) y CSV (BOM + ; entre-
// comillado, convención del repo).
// ------------------------------------------------------------
function filaTxt(r) {
  return [
    texto(r.fechaPago),
    texto(r.documento),
    texto(r.beneficiario),
    texto(r.codigoSeniat),
    texto(r.conceptoNombre),
    red(r.base).toFixed(2),
    red(r.porcentaje).toFixed(2),
    red(r.sustraendoUt).toFixed(2),
    red(r.monto).toFixed(2),
    texto(r.comprobante),
    texto(r.periodo)
  ].join('|')
}

export function exportarRetencionesTrabajadoresTXT(lista = []) {
  const ordenadas = [...(lista || [])].sort((a, b) =>
    texto(a.fechaPago).localeCompare(texto(b.fechaPago)))
  return [COLUMNAS_TXT.join('|'), ...ordenadas.map(filaTxt)].join('\r\n')
}

function celdaCsv(v) {
  return `"${String(v == null ? '' : v).replace(/"/g, '""')}"`
}

export function csvRetencionesTrabajadores(lista = []) {
  const ordenadas = [...(lista || [])].sort((a, b) =>
    texto(a.fechaPago).localeCompare(texto(b.fechaPago)))
  const filas = [COLUMNAS_CSV.map(celdaCsv).join(';')]
  for (const r of ordenadas) {
    filas.push([
      r.fechaPago, r.documento, r.beneficiario, r.codigoSeniat, r.conceptoNombre,
      red(r.base).toFixed(2), red(r.porcentaje).toFixed(2), red(r.sustraendoUt).toFixed(2),
      red(r.monto).toFixed(2), r.comprobante, r.periodo
    ].map(celdaCsv).join(';'))
  }
  return '\uFEFF' + filas.join('\r\n')
}
