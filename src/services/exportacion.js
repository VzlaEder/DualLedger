// ============================================================
// DualLedger - Exportación multiformato
// Genera libros, reportes y comprobantes en .xlsx, .txt, .xml, .pdf
// ============================================================

import { exportarAsientosTXT, exportarAsientosCSV } from './contabilizar.js'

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
 * Genera LIBRO DE COMPRAS (formato SENIAT TXT)
 * Columnas según providencia SENIAT
 */
export function generarLibroComprasTXT(documentos) {
  const lineas = []
  // Cabecera SENIAT
  lineas.push('TIPO_DOCUMENTO|NRO_FACTURA|NRO_CONTROL|FECHA_EMISION|RIF_PROVEEDOR|NOMBRE_PROVEEDOR|TOTAL_COMPRAS|BASE_IMPONIBLE|ALICUOTA|CREDITO_FISCAL|RET_IVA|COMPROBANTE_IVA|FECHA_IVA|IGTF|CONCEPTO_ISLR|RET_ISLR|COMPROBANTE_ISLR|FECHA_ISLR|ESTADO')
  
  for (const doc of (documentos || [])) {
    if (doc.payload?.origenModulo && doc.payload.origenModulo !== 'compras_diarias') continue
    const p = doc.payload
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
 * Genera LIBRO DE COMPRAS en CSV (para Excel)
 */
export function generarLibroComprasCSV(documentos) {
  const filas = [
    ['TIPO_DOCUMENTO', 'NRO_FACTURA', 'NRO_CONTROL', 'FECHA_EMISION', 'RIF_PROVEEDOR', 'NOMBRE_PROVEEDOR',
     'TOTAL_COMPRAS', 'BASE_IMPONIBLE', 'ALICUOTA', 'CREDITO_FISCAL', 'RET_IVA', 'COMPROBANTE_IVA',
     'FECHA_IVA', 'IGTF', 'CONCEPTO_ISLR', 'RET_ISLR', 'COMPROBANTE_ISLR', 'FECHA_ISLR', 'ESTADO']
  ]
  
  for (const doc of (documentos || [])) {
    if (doc.payload?.origenModulo && doc.payload.origenModulo !== 'compras_diarias') continue
    const p = doc.payload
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
      doc.estado || 'VALIDADO'
    ])
  }
  return filas.map(f => f.map(v => `"${String(v).replace(/"/g, '""')}"`).join(';')).join('\r\n')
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
        l.debe.toFixed(2),
        l.haber.toFixed(2),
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
 * Genera RETENCIONES IVA (formato SENIAT)
 */
export function generarRetencionesIVATXT(documentos) {
  const lineas = []
  lineas.push('COMPROBANTE|FECHA|RIF_PROVEEDOR|NOMBRE_PROVEEDOR|BASE_IMPONIBLE|ALICUOTA|PORC_CONTRIB|RETENCION|FACTURA')
  
  for (const doc of (documentos || [])) {
    if (doc.payload?.origenModulo && doc.payload.origenModulo !== 'compras_diarias') continue
    const p = doc.payload
    const f = p.factura || {}
    const r = p.retenciones || {}
    if (!r.retIva) continue
    
    lineas.push([
      r.comprobanteIVA,
      r.fechaRetencion,
      f.proveedorRif || '',
      f.proveedorNombre || '',
      red(num(p.totales?.baseImponible)).toFixed(2),
      num(r.alicuota).toFixed(2),
      num(f.porcentajeContribucion).toFixed(2),
      red(num(r.retIva)).toFixed(2),
      f.nroFactura || ''
    ].join('|'))
  }
  return lineas.join('\r\n')
}

/**
 * Genera RETENCIONES ISLR (formato SENIAT)
 */
export function generarRetencionesISLRTXT(documentos) {
  const lineas = []
  lineas.push('COMPROBANTE|FECHA|RIF_PROVEEDOR|NOMBRE_PROVEEDOR|CONCEPTO|PORCENTAJE|BASE|SUSTRAENDO|RETENCION|FACTURA')
  
  for (const doc of (documentos || [])) {
    if (doc.payload?.origenModulo && doc.payload.origenModulo !== 'compras_diarias') continue
    const p = doc.payload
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
    const p = doc.payload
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
 * Genera XML para SENIAT (Retenciones ISLR)
 */
export function generarXMLRetencionesISLR(documentos, empresa = {}) {
  const fecha = hoyIso()
  const rifEmpresa = texto(empresa.rif || 'J000000000')
  const razonSocial = escapeXml(texto(empresa.razonSocial || 'EMPRESA'))
  
  let xml = `<?xml version="1.0" encoding="ISO-8859-1"?>
<RetencionesISLR>
  <RifRetenido>${rifEmpresa}</RifRetenido>
  <Periodo>${fecha.slice(0, 7).replace('-', '')}</Periodo>
  <RazonSocial>${razonSocial}</RazonSocial>
`
  
  for (const doc of (documentos || [])) {
    if (doc.payload?.origenModulo && doc.payload.origenModulo !== 'compras_diarias') continue
    const p = doc.payload
    const f = p.factura || {}
    const r = p.retenciones || {}
    if (!r.retIslr) continue
    
    // Principal
    if (r.detalleIslr) {
      xml += `  <DetalleRetencion>
    <Comprobante>${escapeXml(r.comprobanteISLR)}</Comprobante>
    <Fecha>${escapeXml(r.fechaRetencion)}</Fecha>
    <RifRetenido>${escapeXml(f.proveedorRif || '')}</RifRetenido>
    <NombreRetenido>${escapeXml(f.proveedorNombre || '')}</NombreRetenido>
    <CodigoConcepto>${escapeXml(r.detalleIslr.codigoSeniat || r.detalleIslr.codigo)}</CodigoConcepto>
    <Porcentaje>${num(r.detalleIslr.porcentaje).toFixed(2)}</Porcentaje>
    <BaseImponible>${red(num(r.detalleIslr.base)).toFixed(2)}</BaseImponible>
    <Sustraendo>${num(r.detalleIslr.sustraendoUt).toFixed(2)}</Sustraendo>
    <MontoRetencion>${red(num(r.retIslrPrincipal || r.retIslr)).toFixed(2)}</MontoRetencion>
    <NumeroFactura>${escapeXml(f.nroFactura || '')}</NumeroFactura>
    <NumeroControl>${escapeXml(f.nroControl || '')}</NumeroControl>
  </DetalleRetencion>
`
    }
    // Adicionales
    for (const ad of (r.retIslrAdicionales || [])) {
      xml += `  <DetalleRetencion>
    <Comprobante>${escapeXml(r.comprobanteISLR)}</Comprobante>
    <Fecha>${escapeXml(r.fechaRetencion)}</Fecha>
    <RifRetenido>${escapeXml(f.proveedorRif || '')}</RifRetenido>
    <NombreRetenido>${escapeXml(f.proveedorNombre || '')}</NombreRetenido>
    <CodigoConcepto>${escapeXml(ad.codigo)}</CodigoConcepto>
    <Porcentaje>${num(ad.porcentaje).toFixed(2)}</Porcentaje>
    <BaseImponible>${red(num(ad.base)).toFixed(2)}</BaseImponible>
    <Sustraendo>${num(ad.sustraendoUt).toFixed(2)}</Sustraendo>
    <MontoRetencion>${red(num(ad.monto)).toFixed(2)}</MontoRetencion>
    <NumeroFactura>${escapeXml(f.nroFactura || '')}</NumeroFactura>
    <NumeroControl>${escapeXml(f.nroControl || '')}</NumeroControl>
  </DetalleRetencion>
`
    }
  }
  
  xml += `</RetencionesISLR>`
  return xml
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
<tr><th>Base imponible</th><td class="num">${base.toFixed(2)}</td></tr>
<tr><th>Alícuota / % contrib.</th><td>${escapeXml(alicuota)}</td></tr>
<tr><th>Monto retenido</th><td class="num fuerte">${monto.toFixed(2)}</td></tr>
<tr><th>N° de comprobante</th><td class="mono">${comprobante}</td></tr>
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
  
  // TXT
  descargarArchivo(generarLibroComprasTXT(documentos), `LibroCompras_${fecha}.txt`)
  descargarArchivo(generarLibroMayorTXT(asientos, cuentas), `LibroMayor_${fecha}.txt`)
  descargarArchivo(generarBalanceComprobacion(asientos, cuentas), `BalanceComprobacion_${fecha}.txt`)
  descargarArchivo(generarRetencionesIVATXT(documentos), `RetencionesIVA_${fecha}.txt`)
  descargarArchivo(generarRetencionesISLRTXT(documentos), `RetencionesISLR_${fecha}.txt`)
  
  // XML
  descargarArchivo(generarXMLRetencionesIVA(documentos, empresa), `RetencionesIVA_${fecha}.xml`, 'application/xml')
  descargarArchivo(generarXMLRetencionesISLR(documentos, empresa), `RetencionesISLR_${fecha}.xml`, 'application/xml')
  
  // CSV (Excel)
  descargarArchivo(generarLibroComprasCSV(documentos), `LibroCompras_${fecha}.csv`, 'text/csv')
  
  // Asientos
  descargarArchivo(exportarAsientosTXT(asientos), `Asientos_${fecha}.txt`)
  descargarArchivo(exportarAsientosCSV(asientos), `Asientos_${fecha}.csv`)
  
  return { ok: true, mensaje: 'Archivos generados y descargados' }
}