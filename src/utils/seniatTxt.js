// ============================================================
// DualLedger - Archivo TXT de Retenciones de IVA (manual 1.4.2.1)
// ============================================================
// El manual exige: "Pulsando el botón 'generar', obtenemos el reporte
// total de retenciones de IVA en formato T.X.T. que es el que pide el
// SENIAT para cargar la información en su portal."
//
// Formato: una línea por comprobante de retención, campos separados por
// pipe (|). El orden y el separador son una CONVENCIÓN de este proyecto:
// el portal del SENIAT debe confirmarse con el cliente antes de declarar,
// por eso quedan centralizados aquí (un solo lugar para ajustarlos).
// ============================================================

// Separador de campos del TXT del SENIAT.
export const SEPARADOR = '|'

// Orden de los campos de cada línea. Documentado para facilitar el ajuste
// cuando el cliente confirme el formato oficial.
//   1 Periodo (AAAAMM)  2 Comprobante  3 RIF retenido  4 Cédula
//   5 Nombre retenido   6 Base imponible  7 IVA  8 Retención  9 Fecha declaración
export const CAMPOS_TXT = [
  'periodo',
  'comprobante',
  'rifRetenido',
  'cedula',
  'nombreRetenido',
  'baseImponible',
  'iva',
  'retencion',
  'fechaDeclaracion'
]

function num(v) {
  const n = Number(v)
  return isFinite(n) ? n : 0
}

// Los montos del TXT usan punto decimal y 2 decimales (120.00), a diferencia
// de la vista en pantalla, que formatea con coma decimal en es-VE.
function monto(v) {
  return num(v).toFixed(2)
}

// RIF jurídico (J/G/E) -> sin cédula; persona natural (V/E) -> su cédula.
function cedulaDeRif(rif) {
  const limpio = String(rif || '').replace(/[\s-]/g, '').toUpperCase()
  if (/^[VE]\d{6,9}$/.test(limpio)) return limpio.slice(1)
  return ''
}

// AAAAMM a partir de una fecha ISO (YYYY-MM-DD).
export function periodoDeFecha(iso) {
  const s = String(iso || '')
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s.slice(0, 4) + s.slice(5, 7)
  if (/^\d{6}$/.test(s)) return s
  return ''
}

// Extrae las retenciones de IVA de un documento del Libro de Compras.
// Tolera tanto el payload anidado (facturas de Compras diarias) como los
// campos planos (registros importados desde el OCR).
export function retencionIvaDeDocumento(doc) {
  const payload = (doc && doc.payload) || {}
  const ret = payload.retenciones || {}
  const retIva = num(doc && doc.retIVA) || num(ret.retIva)

  // Sin retención no hay línea en el TXT.
  if (retIva <= 0) return null

  const fechaDeclaracion =
    ret.fechaRetencion ||
    payload.fechaDeclaracion ||
    (doc && doc.fechaIVA) ||
    (doc && doc.fecha) ||
    ''

  const baseImponible = num(ret.baseIva) || num(doc && doc.baseNacional)
  const alicuota = num(ret.alicuota) || num(doc && doc.alicuotaNac) || 16
  const iva = num(payload.totales && payload.totales.iva) || num(baseImponible) * alicuota / 100
  const rif = String((doc && doc.rif) || '').replace(/[\s-]/g, '').toUpperCase()

  return {
    periodo: periodoDeFecha(fechaDeclaracion),
    comprobante: String(ret.comprobanteIVA || doc.comprobanteIVA || '').trim(),
    rifRetenido: rif,
    cedula: cedulaDeRif(rif),
    nombreRetenido: String((doc && doc.nombreRazon) || '').trim(),
    baseImponible,
    iva,
    retencion: retIva,
    fechaDeclaracion,
    fechaFactura: (doc && doc.fecha) || ''
  }
}

// Filtra los documentos que efectivamente tienen retención de IVA.
export function listarRetencionesIva(documentos) {
  return (Array.isArray(documentos) ? documentos : [])
    .map(retencionIvaDeDocumento)
    .filter(Boolean)
}

function escapar(valor) {
  // Los campos de texto no deben romper la línea: sin pipes ni saltos.
  return String(valor == null ? '' : valor)
    .replace(/\r?\n/g, ' ')
    .replace(/\|/g, '/')
    .trim()
}

// Construye el contenido del archivo TXT (sin BOM, un registro por línea).
export function construirTxtRetencionesIva(retenciones) {
  return (Array.isArray(retenciones) ? retenciones : [])
    .map((r) =>
      [
        escapar(r.periodo),
        escapar(r.comprobante),
        escapar(r.rifRetenido),
        escapar(r.cedula),
        escapar(r.nombreRetenido),
        monto(r.baseImponible),
        monto(r.iva),
        monto(r.retencion),
        escapar(r.fechaDeclaracion)
      ].join(SEPARADOR)
    )
    .join('\n')
}

// Punto de entrada: documentos del Libro -> texto TXT listo para descargar.
export function generarTxtRetencionesIva(documentos) {
  return construirTxtRetencionesIva(listarRetencionesIva(documentos))
}

// Nombre de archivo sugerido: retenciones-iva-AAAAMM.txt
export function nombreArchivoTxt(retenciones) {
  const periodos = (Array.isArray(retenciones) ? retenciones : [])
    .map((r) => r.periodo)
    .filter(Boolean)
    .sort()
  const periodo = periodos.length ? periodos[0] : new Date().toISOString().slice(0, 7).replace('-', '')
  return `retenciones-iva-${periodo || 'general'}.txt`
}

// Descarga el TXT en el navegador.
export function descargarTxt(nombreArchivo, contenido) {
  const blob = new Blob([contenido], { type: 'text/plain;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const enlace = document.createElement('a')
  enlace.href = url
  enlace.download = nombreArchivo
  enlace.click()
  URL.revokeObjectURL(url)
}
