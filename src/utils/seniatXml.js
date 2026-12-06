// ============================================================
// DualLedger - Archivo XML de Retenciones de ISLR (manual 1.4.3.1)
// ============================================================
// El manual exige: "Pulsando el botón 'generar', obtenemos el reporte
// total de retenciones de ISLR en formato X.M.L. que es el que pide el
// SENIAT para cargar la información en su portal."
//
// Estructura: <RetencionesISLR> con <Cabecera> (datos del retenedor) y
// <Comprobantes> con un <Comprobante> por retención. Los nombres de
// etiqueta son una CONVENCIÓN de este proyecto: el XSD oficial debe
// confirmarse con el cliente/SENIAT, y por eso quedan aquí centralizados.
// ============================================================

function num(v) {
  const n = Number(v)
  return isFinite(n) ? n : 0
}

function monto(v) {
  return num(v).toFixed(2)
}

// Escape XML obligatorio: &, <, >, " y ' rompen el documento si no se codifican.
export function escaparXml(v) {
  return String(v == null ? '' : v)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
    .trim()
}

function etiqueta(nombre, valor) {
  return `<${nombre}>${escaparXml(valor)}</${nombre}>`
}

// Extrae la retención ISLR de un documento del Libro de Compras.
// Devuelve null cuando el documento no tiene retención ISLR.
export function retencionIslrDeDocumento(doc) {
  const payload = (doc && doc.payload) || {}
  const ret = payload.retenciones || {}
  const detalle = ret.detalleIslr || {}
  const retIslr = num(ret.retIslr)

  if (retIslr <= 0) return null

  const fechaDeclaracion =
    ret.fechaRetencion ||
    payload.fechaDeclaracion ||
    (doc && doc.fechaIVA) ||
    (doc && doc.fecha) ||
    ''

  const totales = payload.totales || {}
  const baseImponible = num(totales.baseImponible) || num(doc && doc.baseNacional)
  const conceptoCodigo = ret.conceptoIslr || detalle.codigo || (doc && doc.conceptoIslr) || ''
  const porcentaje = num(detalle.porcentaje)

  return {
    rifRetenido: String((doc && doc.rif) || '').replace(/[\s-]/g, '').toUpperCase(),
    nombreRetenido: String((doc && doc.nombreRazon) || '').trim(),
    numeroComprobante: String(ret.comprobanteISLR || '').trim(),
    numeroControl: String((doc && doc.nroControl) || '').trim(),
    numeroFactura: String((doc && doc.nroFactura) || '').trim(),
    fechaFactura: (doc && doc.fecha) || '',
    fechaDeclaracion,
    conceptoCodigo,
    conceptoNombre: detalle.nombre || '',
    baseImponible,
    porcentaje,
    montoRetenido: retIslr
  }
}

export function listarRetencionesIslr(documentos) {
  return (Array.isArray(documentos) ? documentos : [])
    .map(retencionIslrDeDocumento)
    .filter(Boolean)
}

function lineaComprobante(r, indent = '    ') {
  return [
    `${indent}<Comprobante>`,
    `${indent}  ${etiqueta('RifRetenido', r.rifRetenido)}`,
    `${indent}  ${etiqueta('NombreRetenido', r.nombreRetenido)}`,
    `${indent}  ${etiqueta('NumeroComprobante', r.numeroComprobante)}`,
    `${indent}  ${etiqueta('NumeroControl', r.numeroControl)}`,
    `${indent}  ${etiqueta('NumeroFactura', r.numeroFactura)}`,
    `${indent}  ${etiqueta('FechaFactura', r.fechaFactura)}`,
    `${indent}  ${etiqueta('FechaDeclaracion', r.fechaDeclaracion)}`,
    `${indent}  ${etiqueta('ConceptoCodigo', r.conceptoCodigo)}`,
    `${indent}  ${etiqueta('ConceptoNombre', r.conceptoNombre)}`,
    `${indent}  ${etiqueta('BaseImponible', monto(r.baseImponible))}`,
    `${indent}  ${etiqueta('Porcentaje', monto(r.porcentaje))}`,
    `${indent}  ${etiqueta('MontoRetenido', monto(r.montoRetenido))}`,
    `${indent}</Comprobante>`
  ].join('\n')
}

// Construye el documento XML completo.
// empresa: { rif, razonSocial }  (parametros.empresa)
export function construirXmlRetencionesIslr(retenciones, empresa = {}, opciones = {}) {
  const lista = Array.isArray(retenciones) ? retenciones : []
  const fechaGeneracion = opciones.fechaGeneracion || new Date().toISOString().slice(0, 10)

  // El periodo se toma del primer comprobante; si no hay, el mes actual.
  const periodo = opciones.periodo || (lista[0] && lista[0].fechaDeclaracion
    ? lista[0].fechaDeclaracion.slice(0, 7).replace('-', '')
    : new Date().toISOString().slice(0, 7).replace('-', ''))

  const cabecera = [
    '  <Cabecera>',
    `    ${etiqueta('RifRetenedor', empresa.rif)}`,
    `    ${etiqueta('NombreRetenedor', empresa.razonSocial)}`,
    `    ${etiqueta('Periodo', periodo)}`,
    `    ${etiqueta('FechaGeneracion', fechaGeneracion)}`,
    '  </Cabecera>'
  ].join('\n')

  const comprobantes = lista.length
    ? ['  <Comprobantes>', ...lista.map((r) => lineaComprobante(r, '    ')), '  </Comprobantes>'].join('\n')
    : '  <Comprobantes />'

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<RetencionesISLR>',
    cabecera,
    comprobantes,
    '</RetencionesISLR>'
  ].join('\n')
}

// Punto de entrada: documentos del Libro + empresa -> texto XML.
export function generarXmlRetencionesIslr(documentos, empresa, opciones) {
  return construirXmlRetencionesIslr(listarRetencionesIslr(documentos), empresa, opciones)
}

export function nombreArchivoXml(retenciones) {
  const periodos = (Array.isArray(retenciones) ? retenciones : [])
    .map((r) => r.fechaDeclaracion)
    .filter(Boolean)
    .sort()
  const periodo = periodos.length
    ? periodos[0].slice(0, 7).replace('-', '')
    : new Date().toISOString().slice(0, 7).replace('-', '')
  return `retenciones-islr-${periodo || 'general'}.xml`
}

export function descargarXml(nombreArchivo, contenido) {
  const blob = new Blob([contenido], { type: 'application/xml;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const enlace = document.createElement('a')
  enlace.href = url
  enlace.download = nombreArchivo
  enlace.click()
  URL.revokeObjectURL(url)
}
