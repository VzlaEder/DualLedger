// ============================================================
// DualLedger - Archivo XML de Retenciones de ISLR (SENIAT)
// ============================================================
// Formato VALIDADO con el archivo real del cliente:
//   pdf/clientes/ISLR202611.xml  (RelacionRetencionesISLR)
//
// Estructura real:
//   <?xml version="1.0" encoding="ISO-8859-1"?>
//   <RelacionRetencionesISLR RifAgente="J500821484" Periodo="202611">
//   <DetalleRetencion>
//     <RifRetenido>..</RifRetenido>
//     <NumeroFactura>..</NumeroFactura>
//     <NumeroControl>..</NumeroControl>
//     <FechaOperacion>06/11/2026</FechaOperacion>
//     <CodigoConcepto>055</CodigoConcepto>
//     <MontoOperacion>671165.7</MontoOperacion>
//     <PorcentajeRetencion>2</PorcentajeRetencion>
//   </DetalleRetencion>
//   ...
//   </RelacionRetencionesISLR>
//
// Reglas observadas: sin sangría, una etiqueta por línea, CRLF y
// salto de línea final. Montos sin ceros sobrantes ('881880',
// '671165.7'), porcentaje entero, fecha en dd/mm/aaaa.
// ============================================================

function num(v) {
  const n = Number(v)
  return isFinite(n) ? n : 0
}

function redondear(v) {
  return Math.round(num(v) * 100) / 100
}

function monto(v) {
  return String(redondear(v))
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

// dd/mm/aaaa a partir de una fecha ISO (YYYY-MM-DD).
export function fechaCorta(iso) {
  const s = String(iso || '').trim()
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (m) return `${m[3]}/${m[2]}/${m[1]}`
  const c = s.match(/^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{2,4})/)
  if (c) {
    const anio = c[3].length === 2 ? `20${c[3]}` : c[3]
    return `${c[1].padStart(2, '0')}/${c[2].padStart(2, '0')}/${anio}`
  }
  return s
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
  // Código de concepto SENIAT (3 dígitos). `codigoSeniat` tiene prioridad:
  // los códigos internos tipo 'HON-PRO' no los acepta el portal.
  const conceptoCodigo =
    detalle.codigoSeniat ||
    (doc && doc.codigoSeniat) ||
    ret.conceptoIslr ||
    detalle.codigo ||
    (doc && doc.conceptoIslr) ||
    ''
  const porcentaje = num(detalle.porcentaje)

  const conceptoNombre = detalle.nombre || ''

  // Retenciones adicionales (Ret ISLR 1 y 2): cada una va en su propio
  // <DetalleRetencion>, igual que en el archivo real del cliente.
  const adicionales = (Array.isArray(ret.retIslrAdicionales) ? ret.retIslrAdicionales : [])
    .map((ad) => ({
      conceptoCodigo: ad.codigoSeniat || ad.codigo || '',
      porcentaje: num(ad.porcentaje),
      baseImponible: num(ad.base)
    }))
    .filter((ad) => ad.conceptoCodigo)

  return {
    rifRetenido: String((doc && doc.rif) || '').replace(/[\s-]/g, '').toUpperCase(),
    nombreRetenido: String((doc && doc.nombreRazon) || '').trim(),
    numeroComprobante: String(ret.comprobanteISLR || '').trim(),
    numeroControl: String((doc && doc.nroControl) || '').trim(),
    numeroFactura: String((doc && doc.nroFactura) || '').trim(),
    fechaFactura: (doc && doc.fecha) || '',
    fechaDeclaracion,
    conceptoCodigo,
    conceptoNombre,
    baseImponible,
    porcentaje,
    // Datos del comprobante impreso (layout real del cliente):
    montoDocumento: num(totales.totalGeneral) || num(doc && doc.totalComprasIVA),
    sustraendo: num(detalle.sustraendo),
    montoRetenido: retIslr,
    adicionales
  }
}

export function listarRetencionesIslr(documentos) {
  return (Array.isArray(documentos) ? documentos : [])
    .map(retencionIslrDeDocumento)
    .filter(Boolean)
}

function lineaDetalle(r, indent = '') {
  // Sin sangría: el archivo real del cliente pega cada etiqueta al inicio.
  return [
    `${indent}<DetalleRetencion>`,
    `${indent}${etiqueta('RifRetenido', r.rifRetenido)}`,
    `${indent}${etiqueta('NumeroFactura', r.numeroFactura || 'NA')}`,
    `${indent}${etiqueta('NumeroControl', r.numeroControl || 'NA')}`,
    `${indent}${etiqueta('FechaOperacion', fechaCorta(r.fechaFactura || r.fechaDeclaracion))}`,
    `${indent}${etiqueta('CodigoConcepto', r.conceptoCodigo)}`,
    `${indent}${etiqueta('MontoOperacion', monto(r.baseImponible))}`,
    `${indent}${etiqueta('PorcentajeRetencion', String(Math.trunc(num(r.porcentaje))))}`,
    `${indent}</DetalleRetencion>`
  ].join('\r\n')
}

// Construye el documento XML completo.
// empresa: { rif, razonSocial }  (parametros.empresa)
export function construirXmlRetencionesIslr(retenciones, empresa = {}, opciones = {}) {
  // Sin código de concepto de 3 dígitos el portal rechaza el archivo
  // entero: esas retenciones quedan fuera del XML (siguen visibles en
  // el reporte TXT y en la lista de Comprobantes).
  const lista = (Array.isArray(retenciones) ? retenciones : [])
    .filter((r) => r && r.conceptoCodigo)

  // Periodo AAAAMM: el del primer comprobante o el de la fecha actual.
  const periodo = opciones.periodo ||
    (lista[0] && lista[0].fechaDeclaracion
      ? String(lista[0].fechaDeclaracion).slice(0, 7).replace('-', '')
      : new Date().toISOString().slice(0, 7).replace('-', ''))

  const cabecera =
    `<RelacionRetencionesISLR RifAgente="${escaparXml(empresa.rif || '')}" Periodo="${escaparXml(periodo)}">`

  // Cada retención (principal + adicionales) aporta su DetalleRetencion.
  const detalles = lista.flatMap((r) => [
    lineaDetalle(r),
    ...(r.adicionales || []).map((ad) => lineaDetalle({ ...r, ...ad }))
  ])

  return [
    '<?xml version="1.0" encoding="ISO-8859-1"?>',
    cabecera,
    ...detalles,
    '</RelacionRetencionesISLR>',
    ''
  ].join('\r\n')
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

// El archivo real del cliente está en ISO-8859-1 (no UTF-8): los bytes
// se escriben uno a uno por código de carácter para que el encoding de
// la declaración coincida con el contenido.
function bytesLatin1(texto) {
  const bytes = new Uint8Array(texto.length)
  for (let i = 0; i < texto.length; i++) {
    const c = texto.charCodeAt(i)
    bytes[i] = c <= 0xff ? c : 0x3f // '?' fuera de Latin-1
  }
  return bytes
}

export function descargarXml(nombreArchivo, contenido) {
  const blob = new Blob([bytesLatin1(contenido)], { type: 'application/xml;charset=iso-8859-1' })
  const url = URL.createObjectURL(blob)
  const enlace = document.createElement('a')
  enlace.href = url
  enlace.download = nombreArchivo
  enlace.click()
  URL.revokeObjectURL(url)
}
