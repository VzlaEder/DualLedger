// ============================================================
// DualLedger - Archivo TXT de Retenciones de IVA (SENIAT)
// ============================================================
// Formato VALIDADO con archivos reales del cliente:
//   pdf/clientes/RETIVA202611 1ra quincena.txt   (63 registros)
//   pdf/clientes/Txt Seniat.xlsx                 (encabezados)
//
// Reglas observadas en el archivo real:
//   - separador: TABulador (\t); fin de línea CRLF; sin BOM.
//   - 16 campos por línea, siempre en el mismo orden.
//   - los montos (campos 9, 10, 11, 14 y 15) llevan un espacio
//     inicial y punto decimal sin ceros sobrantes:
//       ' 27113.25'  ' 2561166.7'  ' 0'  ' 16'
//   - campo 4 siempre 'C' (operación de compras).
//   - campo 5: '01' factura / '02' nota de crédito.
//   - campos sin dato: '0' (documento afectado, expediente importación).
//   - el periodo (campo 2) sale de los 6 primeros dígitos del comprobante.
// ============================================================

// Separador de campos del TXT del SENIAT.
export const SEPARADOR = '\t'

// Orden exacto de los 16 campos de cada línea (encabezados de la
// plantilla "Txt Seniat.xlsx" del cliente).
export const CAMPOS_TXT = [
  'rifAgente',
  'periodo',
  'fechaDocumento',
  'tipoOperacion',
  'tipoDocumento',
  'rifRetenido',
  'numeroDocumento',
  'numeroControl',
  'montoDocumento',
  'baseImponible',
  'montoIvaRetenido',
  'documentoAfectado',
  'numeroComprobante',
  'montoExento',
  'alicuota',
  'expedienteImportacion'
]

function num(v) {
  const n = Number(v)
  return isFinite(n) ? n : 0
}

// Redondea a 2 decimales sin arrastrar errores de punto flotante
// (0.1 + 0.2 -> 0.3) y sin ceros sobrantes al convertir a texto.
function redondear(v) {
  return Math.round(num(v) * 100) / 100
}

// Monto con el espacio inicial que usa el archivo real.
function monto(v) {
  return ' ' + String(redondear(v))
}

// Texto libre: nunca puede contener el separador ni saltos de línea.
function escapar(valor) {
  return String(valor == null ? '' : valor)
    .replace(/\r?\n/g, ' ')
    .replace(/\t/g, ' ')
    .replace(/\|/g, '/')
    .trim()
}

// RIF jurídico (J/G/E) -> sin cédula; persona natural (V/E) -> su cédula.
function cedulaDeRif(rif) {
  const limpio = String(rif || '').replace(/[\s-]/g, '').toUpperCase()
  if (/^[VE]\d{6,9}$/.test(limpio)) return limpio.slice(1)
  return ''
}

// AAAAMM a partir de una fecha ISO (YYYY-MM-DD), dd/mm/aaaa o AAAAMM.
export function periodoDeFecha(iso) {
  const s = String(iso || '').trim()
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s.slice(0, 4) + s.slice(5, 7)
  if (/^\d{6}$/.test(s)) return s
  const c = s.match(/^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{4})$/)
  if (c) return c[3] + c[2].padStart(2, '0')
  return ''
}

// Un prefijo de comprobante sólo es periodo si parece AAAAMM real
// (año 20xx y mes 01-12). Los comprobantes cortos tipo '00000001'
// producían periodo '000000' y el portal rechazaba el archivo.
function esPeriodoValido(v) {
  return /^20\d{2}(0[1-9]|1[0-2])$/.test(v)
}

// Periodo de declaración: los 6 primeros dígitos del comprobante
// (20261100001681 -> 202611); si el comprobante no trae periodo,
// se usa la fecha de la retención.
function periodoDe(ret) {
  const comp = String(ret.comprobante || '').replace(/\s/g, '')
  const prefijo = comp.slice(0, 6)
  if (esPeriodoValido(prefijo)) return prefijo
  return ret.periodo || periodoDeFecha(ret.fechaDeclaracion) || ''
}

// Tipo de documento SENIAT: 01 factura, 02 nota de crédito.
function tipoDocumentoDe(doc) {
  const tipo = String((doc && doc.tipoDocumento) || '').toLowerCase()
  if (tipo.includes('nota_credito') || tipo.includes('nota credito') || tipo === 'nc') return '02'
  if (doc && doc.nroNotaCredito) return '02'
  return '01'
}

// dd/mm/aaaa o aaaa-mm-dd -> aaaa-mm-dd. El archivo real del SENIAT
// trae la fecha del documento en ISO; el Libro de Compras la guarda
// en formato local (10/12/2026).
function aIso(fecha) {
  const s = String(fecha || '').trim()
  const c = s.match(/^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{4})$/)
  if (c) return `${c[3]}-${c[2].padStart(2, '0')}-${c[1].padStart(2, '0')}`
  return s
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
    // Dirección fiscal del proveedor: primero la del documento (si el
    // OCR o la ficha la trajeron) y si no queda vacío para que el
    // comprobante busque en el maestro.
    direccionFiscal: String((doc && doc.direccionFiscal) || (payload && payload.direccionFiscal) || '').trim(),
    baseImponible,
    iva,
    retencion: retIva,
    fechaDeclaracion,
    fechaFactura: aIso((doc && doc.fechaIso) || (doc && doc.fecha) || ''),
    // --- campos del formato oficial de 16 columnas ---
    fechaDocumento: aIso((doc && doc.fechaIso) || (doc && doc.fecha) || ''),
    tipoOperacion: 'C',
    tipoDocumento: tipoDocumentoDe(doc),
    numeroDocumento: String((doc && doc.nroFactura) || '').trim(),
    numeroControl: String((doc && doc.nroControl) || '').trim(),
    montoDocumento: num(doc && doc.totalComprasIVA),
    alicuota,
    documentoAfectado: String((doc && doc.nroFacturaAfectada) || '').trim() || '0',
    montoExento: num(doc && doc.noGravadas),
    expedienteImportacion: String((doc && doc.numExpediente) || '').trim() || '0'
  }
}

// Filtra los documentos que efectivamente tienen retención de IVA.
export function listarRetencionesIva(documentos) {
  return (Array.isArray(documentos) ? documentos : [])
    .map(retencionIvaDeDocumento)
    .filter(Boolean)
}

// Construye el contenido del archivo TXT (sin BOM, un registro por línea).
// opciones: { rifAgente }  -> RIF del agente de retención (parametros.empresa)
export function construirTxtRetencionesIva(retenciones, opciones = {}) {
  const rifAgente = escapar(opciones.rifAgente || '')
  const lista = Array.isArray(retenciones) ? retenciones : []
  if (!lista.length) return ''

  const lineas = lista.map((r) =>
    [
      rifAgente,
      periodoDe(r),
      escapar(r.fechaDocumento || r.fechaFactura),
      escapar(r.tipoOperacion || 'C'),
      escapar(r.tipoDocumento || '01'),
      escapar(r.rifRetenido),
      escapar(r.numeroDocumento),
      escapar(r.numeroControl),
      monto(r.montoDocumento),
      monto(r.baseImponible),
      monto(r.retencion),
      escapar(r.documentoAfectado || '0'),
      escapar(r.comprobante),
      monto(r.montoExento),
      monto(r.alicuota),
      escapar(r.expedienteImportacion || '0')
    ].join(SEPARADOR)
  )

  // El archivo real termina cada línea con CRLF, incluida la última.
  return lineas.join('\r\n') + '\r\n'
}

// Punto de entrada: documentos del Libro -> texto TXT listo para descargar.
export function generarTxtRetencionesIva(documentos, opciones) {
  return construirTxtRetencionesIva(listarRetencionesIva(documentos), opciones)
}

// Nombre de archivo sugerido: retenciones-iva-AAAAMM.txt
export function nombreArchivoTxt(retenciones) {
  const lista = Array.isArray(retenciones) ? retenciones : []
  const periodos = lista
    .map((r) => periodoDe(r))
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
