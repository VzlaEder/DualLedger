// ============================================================
// DualLedger - Exportación multiformato
// Genera libros, reportes y comprobantes en .xlsx, .txt, .xml, .pdf
// ============================================================

import { exportarAsientosTXT, exportarAsientosCSV, payloadEfectivo } from './contabilizar.js'
import { construirTxtRetencionesIva, listarRetencionesIva } from '../utils/seniatTxt.js'
import { generarXmlRetencionesIslr, descargarXml as descargarXmlSeniat } from '../utils/seniatXml.js'
import * as XLSX_NS from 'xlsx-js-style'

// Interop con el CJS de SheetJS: en navegador (Vite) y en Node (tests)
// el objeto real queda en `default`; con fallback al namespace.
const XLSX = XLSX_NS.default || XLSX_NS
import { formatearLibro } from '../utils/excelTemplate.js'

// Utilidades locales (num, red, texto no se exportan desde comprasDiarias)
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
function hoyIso() {
  return new Date().toISOString().slice(0, 10)
}
function escapeXml(v) {
  return String(v || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

/**
 * Normaliza la lista de documentos antes de exportarla.
 *
 * El Libro de Compras se persiste de dos formas:
 *  · documentos de Compras Diarias, con `payload.factura/totales/retenciones`;
 *  · documentos del panel Procesar (OCR) e importados, donde la API sólo
 *    devuelve `payload = { ambito }` y los importes viven en las columnas
 *    planas (`totalComprasIVA`, `baseNacional`, `retIVA`…).
 *
 * Todos los generadores de este módulo leen `payload`, así que sin esta
 * normalización los documentos de la segunda grupo se descargaban con
 * TODOS los montos en 0.00, sin número de factura y sin retenciones.
 */
export function normalizarDocumentos(documentos) {
  return (Array.isArray(documentos) ? documentos : []).map((doc) => {
    if (!doc) return doc
    const p = doc.payload || {}
    // Ya viene completo (Compras Diarias): no se toca.
    if (p.totales && p.retenciones && p.factura) return doc

    const { totales, retenciones } = payloadEfectivo(doc)

    return {
      ...doc,
      payload: {
        ...p,
        totales,
        retenciones: {
          ...retenciones,
          // Campos que sólo existen en el payload de Compras Diarias y
          // que los reportes de retenciones necesitan también en los
          // documentos planos.
          fechaRetencion: texto(retenciones.fechaRetencion) || texto(doc.fechaIVA),
          alicuota: num(retenciones.alicuota) || num(doc.alicuotaNac) || 16,
          baseIva: num(retenciones.baseIva) || num(doc.baseNacional)
        },
        factura: p.factura || {
          tipoDocumento: texto(doc.tipoDocumento) || 'factura',
          nroFactura: texto(doc.nroFactura),
          nroControl: texto(doc.nroControl),
          fechaEmision: texto(doc.fecha),
          proveedorRif: texto(doc.rif),
          proveedorNombre: texto(doc.nombreRazon),
          porcentajeContribucion: num(doc.porcentajeContribucion),
          conceptoIslr: texto(doc.conceptoIslr),
          direccionFiscal: texto(doc.direccionFiscal)
        }
      }
    }
  })
}

/**
 * Genera LIBRO DE COMPRAS (formato SENIAT TXT)
 * Columnas según providencia SENIAT
 */
export function generarLibroComprasTXT(documentos) {
  const lineas = []
  // Cabecera SENIAT
  lineas.push('TIPO_DOCUMENTO|NRO_FACTURA|NRO_CONTROL|FECHA_EMISION|RIF_PROVEEDOR|NOMBRE_PROVEEDOR|TOTAL_COMPRAS|BASE_IMPONIBLE|ALICUOTA|CREDITO_FISCAL|RET_IVA|COMPROBANTE_IVA|FECHA_IVA|IGTF|CONCEPTO_ISLR|RET_ISLR|COMPROBANTE_ISLR|FECHA_ISLR|ESTADO')
  
  for (const doc of (documentos || [])) {
    if (doc.payload?.origenModulo && doc.payload.origenModulo !== 'compras_diarias') continue
    const p = doc.payload || {}
    const f = p.factura || {}
    const r = p.retenciones || {}
    
    const fila = [
      f.tipoDocumento || 'factura',
      f.nroFactura || '',
      f.nroControl || '',
      f.fechaEmision || doc.fecha || '',
      f.proveedorRif || doc.rif || '',
      f.proveedorNombre || doc.nombreRazon || '',
      red(num(p.totales?.totalGeneral)).toFixed(2),
      red(num(p.totales?.baseImponible)).toFixed(2),
      num(r.alicuota).toFixed(2),
      red(num(p.totales?.iva)).toFixed(2),
      red(num(r.retIva)).toFixed(2),
      r.comprobanteIVA || '',
      r.fechaRetencion || '',
      red(num(p.totales?.igtf)).toFixed(2),
      f.conceptoIslr || '',
      red(num(r.retIslr)).toFixed(2),
      r.comprobanteISLR || '',
      r.fechaRetencion || '',
      doc.estado || 'VALIDADO'
    ].join('|')
    lineas.push(fila)
  }
  return lineas.join('\r\n')
}

/**
 * Filas del LIBRO DE COMPRAS (cabecera + un renglón por documento).
 * Fuente única para el CSV y el .xlsx: si un día cambian las columnas,
 * cambian en los dos formatos a la vez.
 */
export function filasLibroCompras(documentos) {
  const filas = [
    ['TIPO_DOCUMENTO', 'NRO_FACTURA', 'NRO_CONTROL', 'FECHA_EMISION', 'RIF_PROVEEDOR', 'NOMBRE_PROVEEDOR',
     'TOTAL_COMPRAS', 'BASE_IMPONIBLE', 'ALICUOTA', 'CREDITO_FISCAL', 'RET_IVA', 'COMPROBANTE_IVA',
     'FECHA_IVA', 'IGTF', 'CONCEPTO_ISLR', 'RET_ISLR', 'COMPROBANTE_ISLR', 'FECHA_ISLR', 'ESTADO',
     'OBSERVACIONES']
  ]
  
  for (const doc of (documentos || [])) {
    if (doc.payload?.origenModulo && doc.payload.origenModulo !== 'compras_diarias') continue
    const p = doc.payload || {}
    const f = p.factura || {}
    const r = p.retenciones || {}
    
    filas.push([
      f.tipoDocumento || 'factura',
      f.nroFactura || '',
      f.nroControl || '',
      f.fechaEmision || doc.fecha || '',
      f.proveedorRif || doc.rif || '',
      f.proveedorNombre || doc.nombreRazon || '',
      red(num(p.totales?.totalGeneral)).toFixed(2),
      red(num(p.totales?.baseImponible)).toFixed(2),
      num(p.retenciones?.alicuota).toFixed(2),
      red(num(p.totales?.iva)).toFixed(2),
      red(num(p.retenciones?.retIva)).toFixed(2),
      r.comprobanteIVA || '',
      r.fechaRetencion || '',
      red(num(p.totales?.igtf)).toFixed(2),
      f.conceptoIslr || '',
      red(num(p.retenciones?.retIslr)).toFixed(2),
      r.comprobanteISLR || '',
      r.fechaRetencion || '',
      doc.estado || 'VALIDADO',
      f.observaciones || doc.observaciones || ''
    ])
  }
  return filas
}

/**
 * Genera LIBRO DE COMPRAS en CSV (para Excel)
 */
// Una celda CSV: comillas dobles escapadas. Además, Excel evalúa como
// FÓRMULA lo que empieza por = + - @ (inyección de fórmulas): a los
// textos se les antepone un apóstrofo; los números no se tocan.
export function celdaCsv(valor) {
  let s = String(valor == null ? '' : valor)
  const esNumero = /^-?\d+([.,]\d+)?$/.test(s.trim())
  if (!esNumero && /^[=+\-@\t\r]/.test(s)) s = `'${s}`
  return `"${s.replace(/"/g, '""')}"`
}

export function generarLibroComprasCSV(documentos) {
  return filasLibroCompras(documentos)
    .map(f => f.map(celdaCsv).join(';'))
    .join('\r\n')
}

// Columnas numéricas del Libro de Compras: en el .xlsx van como número
// (no como texto) para que Excel los sume y ordene correctamente.
const COLUMNAS_NUM_COMPRAS = new Set([6, 7, 8, 9, 10, 13, 15])

/**
 * Genera LIBRO DE COMPRAS en .xlsx real (librería `xlsx`).
 * Devuelve un ArrayBuffer listo para el Blob.
 */
// Formato de cada columna del .xlsx de Exportacion (20 columnas,
// mismo orden que filasLibroCompras): 'numero' y 'decimal' salen con
// separador de miles, 'fecha' va centrada.
const TIPOS_EXPORTACION = [
  'centro', 'centro', 'centro', 'fecha', 'centro', 'texto',
  'numero', 'numero', 'decimal', 'numero', 'numero', 'centro',
  'fecha', 'numero', 'texto', 'numero', 'centro', 'fecha', 'centro',
  'texto'
]

const ANCHOS_EXPORTACION = [
  { wch: 14 }, { wch: 14 }, { wch: 14 }, { wch: 12 }, { wch: 16 }, { wch: 34 },
  { wch: 16 }, { wch: 16 }, { wch: 10 }, { wch: 16 }, { wch: 12 }, { wch: 18 },
  { wch: 12 }, { wch: 12 }, { wch: 24 }, { wch: 12 }, { wch: 18 }, { wch: 12 },
  { wch: 12 }, { wch: 40 }
]

export function generarLibroComprasXLSX(documentos) {
  const aoa = filasLibroCompras(documentos).map((fila, i) => {
    if (i === 0) return fila
    return fila.map((v, c) => {
      if (!COLUMNAS_NUM_COMPRAS.has(c)) return v
      const n = Number(v)
      return v !== '' && v != null && isFinite(n) ? n : v
    })
  })
  const wb = XLSX.utils.book_new()
  const ws = XLSX.utils.aoa_to_sheet(aoa)
  // Formato oficial: bordes en toda la tabla, encabezado en negrita
  // y con fondo gris, montos con separador de miles y autofiltro.
  ws['!cols'] = ANCHOS_EXPORTACION
  formatearLibro(ws, {
    filasTitulo: 0,
    filaEncabezado: 0,
    numFilas: aoa.length,
    columnas: TIPOS_EXPORTACION
  })
  XLSX.utils.book_append_sheet(wb, ws, 'Libro de Compras')
  return XLSX.write(wb, { type: 'array', bookType: 'xlsx' })
}

/**
 * Descarga un ArrayBuffer como .xlsx.
 */
export function descargarXLSX(buffer, nombre) {
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = nombre
  a.click()
  URL.revokeObjectURL(url)
}

/**
 * Genera LIBRO MAYOR (formato SENIAT TXT)
 */
export function generarLibroMayorTXT(asientos, cuentas) {
  const mapaCuentas = new Map((cuentas || []).map(c => [c.codigo, c.nombre]))
  const lineas = []
  lineas.push('FECHA|TIPO_ASIENTO|DOCUMENTO|CUENTA|NOMBRE_CUENTA|DEBE|HABER|CONCEPTO|CUADRADO')
  
  for (const a of (asientos || [])) {
    for (const l of a.lineas || []) {
      lineas.push([
        a.fecha,
        a.tipo,
        a.numeroDocumento,
        l.cuenta,
        mapaCuentas.get(l.cuenta) || '',
        num(l.debe).toFixed(2),
        num(l.haber).toFixed(2),
        l.concepto,
        a.cuadrado ? 'SI' : 'NO'
      ].join('|'))
    }
  }
  return lineas.join('\r\n')
}

/**
 * Genera BALANCE DE COMPROBACIÓN
 */
export function generarBalanceComprobacion(asientos, cuentas) {
  const mapaCuentas = new Map((cuentas || []).map(c => [c.codigo, c.nombre]))
  const saldos = new Map()
  
  for (const a of (asientos || [])) {
    for (const l of a.lineas || []) {
      const codigo = l.cuenta
      const actual = saldos.get(codigo) || { debe: 0, haber: 0, nombre: mapaCuentas.get(codigo) || '' }
      actual.debe = red(actual.debe + num(l.debe))
      actual.haber = red(actual.haber + num(l.haber))
      saldos.set(codigo, actual)
    }
  }
  
  const lineas = ['CUENTA|NOMBRE|DEBE|HABER|SALDO']
  let totalDebe = 0, totalHaber = 0
  for (const [codigo, s] of saldos) {
    const saldo = red(s.debe - s.haber)
    lineas.push(`${codigo}|${s.nombre}|${s.debe.toFixed(2)}|${s.haber.toFixed(2)}|${saldo.toFixed(2)}`)
    totalDebe = red(totalDebe + s.debe)
    totalHaber = red(totalHaber + s.haber)
  }
  lineas.push(`TOTALES||${totalDebe.toFixed(2)}|${totalHaber.toFixed(2)}|${red(totalDebe - totalHaber).toFixed(2)}`)
  return lineas.join('\r\n')
}

/**
 * Presenta un documento con los campos en columnas planas.
 *
 * Los generadores SENIAT validados (utils/seniatTxt.js y utils/seniatXml.js)
 * leen `doc.nroFactura`, `doc.nroControl`, `doc.totalComprasIVA`…, pero las
 * facturas de Compras Diarias guardan todo dentro de `payload`. Sin este
 * puente, el TXT oficial salía con la factura vacía y el monto en 0.
 */
function aVistaPlana(doc) {
  if (!doc) return doc
  const p = doc.payload || {}
  const f = p.factura || {}
  const t = p.totales || {}
  const r = p.retenciones || {}
  return {
    ...doc,
    rif: doc.rif || f.proveedorRif || '',
    nombreRazon: doc.nombreRazon || f.proveedorNombre || '',
    nroFactura: doc.nroFactura || f.nroFactura || '',
    nroControl: doc.nroControl || f.nroControl || '',
    fecha: doc.fecha || f.fechaEmision || '',
    totalComprasIVA: doc.totalComprasIVA ?? t.totalGeneral,
    baseNacional: doc.baseNacional ?? t.baseImponible,
    noGravadas: doc.noGravadas ?? t.exento,
    alicuotaNac: doc.alicuotaNac ?? r.alicuota,
    tipoDocumento: doc.tipoDocumento || f.tipoDocumento || '',
    conceptoIslr: doc.conceptoIslr || f.conceptoIslr || ''
  }
}

/**
 * Genera RETENCIONES IVA en el formato OFICIAL del SENIAT:
 * 16 columnas separadas por TAB, terminadas en CRLF y sin BOM.
 *
 * Es el mismo archivo que genera el módulo Retenciones
 * (utils/seniatTxt.js, validado contra el archivo real del cliente).
 * Antes este módulo emitía un reporte propio de 9 columnas con el
 * rótulo "TXT (SENIAT)", que el portal no acepta.
 */
export function generarRetencionesIVATXT(documentos, empresa = {}) {
  const docs = normalizarDocumentos(documentos).map(aVistaPlana)
  return construirTxtRetencionesIva(listarRetencionesIva(docs), {
    rifAgente: empresa.rif || ''
  })
}

/**
 * Genera RETENCIONES ISLR (formato SENIAT)
 */
export function generarRetencionesISLRTXT(documentos) {
  const lineas = []
  lineas.push('COMPROBANTE|FECHA|RIF_PROVEEDOR|NOMBRE_PROVEEDOR|CONCEPTO|PORCENTAJE|BASE|SUSTRAENDO|RETENCION|FACTURA')
  
  for (const doc of normalizarDocumentos(documentos)) {
    if (doc.payload?.origenModulo && doc.payload.origenModulo !== 'compras_diarias') continue
    const p = doc.payload || {}
    const f = p.factura || {}
    const r = p.retenciones || {}
    if (!r.retIslr) continue
    
    // Principal
    if (r.detalleIslr) {
      lineas.push([
        r.comprobanteISLR,
        r.fechaRetencion,
        f.proveedorRif || '',
        f.proveedorNombre || '',
        r.detalleIslr.codigoSeniat || r.detalleIslr.codigo,
        num(r.detalleIslr.porcentaje).toFixed(2),
        red(num(r.detalleIslr.base)).toFixed(2),
        num(r.detalleIslr.sustraendoUt).toFixed(2),
        red(num(r.retIslrPrincipal || r.retIslr)).toFixed(2),
        f.nroFactura || ''
      ].join('|'))
    }
    // Adicionales
    for (const ad of (r.retIslrAdicionales || [])) {
      lineas.push([
        r.comprobanteISLR,
        r.fechaRetencion,
        f.proveedorRif || '',
        f.proveedorNombre || '',
        ad.codigo,
        num(ad.porcentaje).toFixed(2),
        red(num(ad.base)).toFixed(2),
        num(ad.sustraendoUt).toFixed(2),
        red(num(ad.monto)).toFixed(2),
        f.nroFactura || ''
      ].join('|'))
    }
    // Retención declarada pero sin detalle de concepto (documento
    // capturado sin código/porcentaje): se muestra igual para que no
    // desaparezca del reporte; el dato faltante es de captura.
    if (!r.detalleIslr && !(r.retIslrAdicionales || []).length) {
      lineas.push([
        r.comprobanteISLR || '',
        r.fechaRetencion || '',
        f.proveedorRif || doc.rif || '',
        f.proveedorNombre || doc.nombreRazon || '',
        f.conceptoIslr || doc.conceptoIslr || '',
        num(f.porcentajeContribucion || doc.porcentajeContribucion).toFixed(2),
        red(num(p.totales?.baseImponible)).toFixed(2),
        '0.00',
        red(num(r.retIslr)).toFixed(2),
        f.nroFactura || doc.nroFactura || ''
      ].join('|'))
    }
  }
  return lineas.join('\r\n')
}

/**
 * Genera XML para SENIAT (Retenciones IVA)
 */
export function generarXMLRetencionesIVA(documentos, empresa = {}) {
  const fecha = hoyIso()
  const rifEmpresa = texto(empresa.rif || 'J000000000')
  const razonSocial = escapeXml(texto(empresa.razonSocial || 'EMPRESA'))
  
  let xml = `<?xml version="1.0" encoding="ISO-8859-1"?>
<RetencionesIVA>
  <RifRetenido>${rifEmpresa}</RifRetenido>
  <Periodo>${fecha.slice(0, 7).replace('-', '')}</Periodo>
  <RazonSocial>${razonSocial}</RazonSocial>
`
  
  for (const doc of (documentos || [])) {
    if (doc.payload?.origenModulo && doc.payload.origenModulo !== 'compras_diarias') continue
    const p = doc.payload || {}
    const f = p.factura || {}
    const r = p.retenciones || {}
    if (!r.retIva) continue
    
    xml += `  <DetalleRetencion>
    <Comprobante>${escapeXml(r.comprobanteIVA)}</Comprobante>
    <Fecha>${escapeXml(r.fechaRetencion)}</Fecha>
    <RifRetenido>${escapeXml(f.proveedorRif || '')}</RifRetenido>
    <NombreRetenido>${escapeXml(f.proveedorNombre || '')}</NombreRetenido>
    <BaseImponible>${red(num(p.totales?.baseImponible)).toFixed(2)}</BaseImponible>
    <Alicuota>${num(r.alicuota).toFixed(2)}</Alicuota>
    <PorcentajeContribucion>${num(f.porcentajeContribucion).toFixed(2)}</PorcentajeContribucion>
    <MontoRetencion>${red(num(r.retIva)).toFixed(2)}</MontoRetencion>
    <NumeroFactura>${escapeXml(f.nroFactura || '')}</NumeroFactura>
    <NumeroControl>${escapeXml(f.nroControl || '')}</NumeroControl>
  </DetalleRetencion>
`
  }
  
  xml += `</RetencionesIVA>`
  return xml
}

/**
 * Genera XML para SENIAT (Retenciones ISLR).
 *
 * Delega en el generador VALIDADO contra el archivo real del cliente
 * (utils/seniatXml.js): raíz <RelacionRetencionesISLR RifAgente Periodo>,
 * una etiqueta por línea, ISO-8859-1 y CRLF. El emisor propio de este
 * módulo emitía <RetencionesISLR> con <RazonSocial> y un orden de
 * campos que el portal del SENIAT no reconoce.
 */
export function generarXMLRetencionesISLR(documentos, empresa = {}) {
  return generarXmlRetencionesIslr(normalizarDocumentos(documentos).map(aVistaPlana), empresa)
}

/**
 * Genera COMPROBANTE DE RETENCIÓN (PDF HTML para imprimir)
 */
export function generarComprobanteRetencionHTML(retencion, empresa = {}, factura = {}) {
  const esIVA = retencion.tipo === 'iva'
  const titulo = esIVA ? 'COMPROBANTE DE RETENCIÓN DE IVA' : 'COMPROBANTE DE RETENCIÓN DE ISLR'
  const concepto = esIVA 
    ? `RETENCIÓN IVA ${factura.porcentajeContribucion}%`
    : (retencion.detalleIslr ? retencion.detalleIslr.nombre : 'Retención ISLR')
  const base = esIVA ? retencion.baseIva : (retencion.totales?.baseImponible || 0)
  const alicuota = esIVA ? `${retencion.alicuota}% × ${factura.porcentajeContribucion}%` : `${retencion.detalleIslr?.porcentaje}%`
  const monto = esIVA ? retencion.retIva : retencion.retIslr
  const comprobante = esIVA ? retencion.comprobanteIVA : retencion.comprobanteISLR
  const dirFiscal = factura.direccionFiscal || factura.direccion || (empresa.direccion || '')
  // Usar base y monto en el template
  
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>${titulo}</title>
<style>
body{font-family:Arial,Helvetica,sans-serif;color:#222;margin:24px;font-size:12px;line-height:1.4}
h1{font-size:15px;text-align:center;letter-spacing:1px;margin:0 0 4px}
.emp{text-align:center;margin-bottom:18px}.emp strong{font-size:14px;display:block}
.emp div{font-size:11px;word-break:break-word}
table{border-collapse:collapse;width:100%;margin-bottom:14px;table-layout:fixed}
td,th{border:1px solid #999;padding:5px 7px;text-align:left;word-wrap:break-word;overflow-wrap:break-word}
th{background:#f0f0f0;width:36%;font-weight:600;font-size:11px}
td{font-size:11px}.mono{font-family:Consolas,Monospace,monospace;font-size:11px}
.fuerte{font-weight:700}.num{text-align:right}
.nota{font-size:9px;margin-top:18px;border-top:1px solid #999;padding-top:6px;color:#444}
.firma{margin-top:36px;border-top:1px solid #222;width:50%;text-align:center;padding-top:6px;font-size:11px}
@media print { body { margin: 0; } }
</style></head><body>
<div class="emp"><strong>${escapeXml(empresa.razonSocial || 'EMPRESA')}</strong><div>RIF: ${escapeXml(empresa.rif || '')}</div><div>${escapeXml(dirFiscal)}</div></div>
<h1>${titulo}</h1>
<table>
<tr><th>Fecha de emisión</th><td>${retencion.fechaRetencion || ''}</td></tr>
<tr><th>Fecha de declaración</th><td>${factura.fechaDeclaracion || ''}</td></tr>
<tr><th>Fecha de comprobante</th><td>${retencion.fechaRetencion || ''}</td></tr>
<tr><th>Proveedor</th><td>${escapeXml(factura.proveedorNombre || '')}</td></tr>
<tr><th>RIF proveedor</th><td class="mono">${escapeXml(factura.proveedorRif || '')}</td></tr>
<tr><th>Dir. Fiscal proveedor</th><td>${escapeXml(factura.direccionFiscal || '—')}</td></tr>
<tr><th>Factura N°</th><td class="mono">${escapeXml(factura.nroFactura || '')}</td></tr>
<tr><th>N° de control</th><td class="mono">${escapeXml(factura.nroControl || '')}</td></tr>
<tr><th>Concepto</th><td>${escapeXml(concepto)}</td></tr>
<tr><th>Base imponible</th><td class="num">${num(base).toFixed(2)}</td></tr>
<tr><th>Alícuota / % contrib.</th><td>${escapeXml(alicuota)}</td></tr>
<tr><th>Monto retenido</th><td class="num fuerte">${num(monto).toFixed(2)}</td></tr>
<tr><th>N° de comprobante</th><td class="mono">${escapeXml(comprobante || '')}</td></tr>
</table>
<p class="nota">LA CONDICIÓN DE ESTE CONTRIBUYENTE REQUIERE LA RETENCIÓN DEL ${factura.porcentajeContribucion || 75}% DEL IMPUESTO CAUSADO, SALVO QUE INCURRA…</p>
<div class="firma">Firma y sello del retenedor</div>
</body></html>`
}

/**
 * Descarga un blob como archivo
 */
export function descargarArchivo(contenido, nombre, tipo = 'text/plain') {
  const blob = new Blob([contenido], { type: tipo + ';charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = nombre
  a.click()
  URL.revokeObjectURL(url)
}

/**
 * Exporta TODO: descarga los 10 archivos individuales
 * (5 TXT + 2 XML + 1 CSV de compras + 2 de asientos).
 * No es un ZIP: cada archivo se descarga por separado.
 */
export async function exportarTodo(documentos, asientos, cuentas, nominas, empresa = {}) {
  const fecha = hoyIso().replace(/-/g, '')
  // Mismo normalizador que usa la vista: los documentos del panel
  // Procesar vienen sin payload.totales y exportarían en 0.00.
  const docs = normalizarDocumentos(documentos)

  // TXT
  descargarArchivo(generarLibroComprasTXT(docs), `LibroCompras_${fecha}.txt`)
  descargarArchivo(generarLibroMayorTXT(asientos, cuentas), `LibroMayor_${fecha}.txt`)
  descargarArchivo(generarBalanceComprobacion(asientos, cuentas), `BalanceComprobacion_${fecha}.txt`)
  descargarArchivo(generarRetencionesIVATXT(docs, empresa), `RetencionesIVA_${fecha}.txt`)
  descargarArchivo(generarRetencionesISLRTXT(docs), `RetencionesISLR_${fecha}.txt`)
  
  // XML
  descargarArchivo(generarXMLRetencionesIVA(docs, empresa), `RetencionesIVA_${fecha}.xml`, 'application/xml')
  // El ISLR real va en ISO-8859-1 (así lo entrega el archivo del cliente).
  descargarXmlSeniat(`RetencionesISLR_${fecha}.xml`, generarXMLRetencionesISLR(docs, empresa))
  
  // CSV (Excel)
  descargarArchivo(generarLibroComprasCSV(docs), `LibroCompras_${fecha}.csv`, 'text/csv')
  
  // Asientos
  descargarArchivo(exportarAsientosTXT(asientos), `Asientos_${fecha}.txt`)
  descargarArchivo(exportarAsientosCSV(asientos), `Asientos_${fecha}.csv`)
  
  return { ok: true, mensaje: 'Archivos generados y descargados' }
}