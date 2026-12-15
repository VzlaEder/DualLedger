// ============================================================
// DualLedger - Contabilización (lógica pura)
// Genera asientos contables a partir de compras, nómina y retenciones.
// ============================================================

// Helpers locales (num, red, texto no se exportan desde comprasDiarias)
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

// Tipos de asiento
export const TIPOS_ASIENTO = [
  { value: 'compras', label: 'Facturas de Compras' },
  { value: 'nota_credito', label: 'Notas de Crédito' },
  { value: 'nota_debito', label: 'Notas de Débito' },
  { value: 'factura_exportacion', label: 'Facturas Exportación' },
  { value: 'retencion_iva', label: 'Retención IVA' },
  { value: 'retencion_islr', label: 'Retención ISLR' },
  { value: 'nomina', label: 'Nómina' }
]

// Estados de contabilización
export const ESTADOS_CONTAB = [
  { value: 'pendiente', label: 'Pendiente' },
  { value: 'generado', label: 'Generado (previsualización)' },
  { value: 'contabilizado', label: 'Contabilizado' },
  { value: 'anulado', label: 'Anulado' }
]

// Cuentas contables estándar necesarias (se validan contra plan de cuentas)
export const CUENTAS_REQUERIDAS = [
  { clave: 'proveedores', etiqueta: 'Proveedores (acreedores)', ejemplo: '2.1.1.01.001' },
  { clave: 'retIva', etiqueta: 'Retención IVA por pagar', ejemplo: '2.1.2.01.001' },
  { clave: 'retIslr', etiqueta: 'Retención ISLR por pagar', ejemplo: '2.1.2.01.002' },
  { clave: 'ivaCredito', etiqueta: 'IVA Crédito Fiscal', ejemplo: '1.1.2.01.005' },
  { clave: 'igtf', etiqueta: 'IGTF por pagar', ejemplo: '2.1.2.01.003' },
  { clave: 'gastos', etiqueta: 'Gastos / Costos (por defecto)', ejemplo: '6.1.1.01.001' },
  { clave: 'inventario', etiqueta: 'Inventario / Mercancías', ejemplo: '1.1.2.01.004' },
  { clave: 'nominaPagar', etiqueta: 'Nómina por pagar (empleados)', ejemplo: '2.1.1.02.001' },
  { clave: 'ivssPatronal', etiqueta: 'IVSS Patronal por pagar', ejemplo: '2.1.2.02.001' },
  { clave: 'faovPatronal', etiqueta: 'FAOV Patronal por pagar', ejemplo: '2.1.2.02.002' },
  { clave: 'incesPatronal', etiqueta: 'INCES Patronal por pagar', ejemplo: '2.1.2.02.003' },
  { clave: 'islrTrabajador', etiqueta: 'ISLR Trabajador retenido', ejemplo: '2.1.2.01.004' }
]

/**
 * Valida que existan las cuentas contables requeridas en el plan.
 * Retorna { valido: true } o { valido: false, faltantes: [...] }
 */
export function validarCuentasRequeridas(cuentas, opciones = {}) {
  const mapa = new Map((cuentas || []).map(c => [texto(c.codigo), c]))
  const faltantes = []
  const req = opciones.cuentasRequeridas || CUENTAS_REQUERIDAS
  
  for (const c of req) {
    const existe = mapa.has(c.ejemplo) || (cuentas || []).some(x => texto(x.codigo) === c.ejemplo)
    if (!existe) faltantes.push(c)
  }
  
  return { valido: faltantes.length === 0, faltantes }
}

/**
 * Acepta dos formas de entrada:
 *  - la factura fusionada ({ ...doc, ...payload.factura, payload })
 *  - el documento crudo de comprasDiarias ({ payload: { factura, ... } })
 * En ambos casos devuelve un objeto con los datos de la factura en el
 * top-level y payload (totales/retenciones) intacto.
 */
function normalizarFactura(entrada) {
  const f = entrada || {}
  const interna = f.payload?.factura
  if (!interna) return f
  return { ...f, ...interna, payload: f.payload }
}

/**
 * Genera asientos de una factura de compra (FC, NC, ND, FE).
 * Retorna array de { tipo, descripcion, lineas: [{ cuenta, debe, haber, concepto }] }
 */
export function generarAsientoFactura(factura, opciones = {}) {
  const f = normalizarFactura(factura)
  const payload = f.payload || {}
  const totales = payload.totales || {}
  const retenciones = payload.retenciones || {}
  // const detalles = payload.detalles || []  // reservado para uso futuro
  
  const tipoDoc = f.tipoDocumento || 'factura'
  const esNC = tipoDoc === 'nota_credito'
  // const esND = tipoDoc === 'nota_debito'  // reservado
  // const esFE = tipoDoc === 'factura_exportacion'  // reservado
  const signo = esNC ? -1 : 1
  
  const fecha = f.fechaEmision || f.fecha || new Date().toISOString().slice(0, 10)
  const nroDoc = f.nroFactura || f.nroControl || 'SIN-NRO'
  const proveedor = f.proveedorNombre || f.nombreRazon || 'PROVEEDOR'
  const rif = f.proveedorRif || f.rif || ''
  const cuentaGasto = f.codigoCuenta || opciones.cuentaGastoPorDefecto || '6.1.1.01.001'
  const cuentaProveedor = opciones.cuentaProveedor || '2.1.1.01.001'
  const cuentaRetIva = opciones.cuentaRetIva || '2.1.2.01.001'
  const cuentaRetIslr = opciones.cuentaRetIslr || '2.1.2.01.002'
  const cuentaIvaCredito = opciones.cuentaIvaCredito || '1.1.2.01.005'
  const cuentaIGTF = opciones.cuentaIGTF || '2.1.2.01.003'
  // const cuentaInventario = opciones.cuentaInventario || '1.1.2.01.004'  // reservado
  
  const lineas = []
  const descripcionBase = `${tipoDoc.toUpperCase()} ${nroDoc} - ${proveedor} (${rif})`
  
  // 1. CUENTA DE GASTO / INVENTARIO (DEBE)
  // Si la factura tiene cuenta contable específica, usarla; si no, cuenta por defecto
  const montoGasto = red(num(totales.subtotal) * signo)
  if (montoGasto !== 0) {
    lineas.push({
      cuenta: f.codigoCuenta || cuentaGasto,
      debe: montoGasto > 0 ? montoGasto : 0,
      haber: montoGasto < 0 ? Math.abs(montoGasto) : 0,
      concepto: `${descripcionBase} - Gasto/Inventario`
    })
  }
  
  // 2. IVA CRÉDITO FISCAL (DEBE) - solo si no es importación y tiene crédito fiscal
  const ivaCredito = num(totales.iva) * signo
  const esImportacion = f.importacion === true
  const creditoFiscalNoDeducible = f.creditoFiscalNoDeducible === true
  
  if (ivaCredito !== 0 && !esImportacion && !creditoFiscalNoDeducible) {
    lineas.push({
      cuenta: cuentaIvaCredito,
      debe: ivaCredito > 0 ? ivaCredito : 0,
      haber: ivaCredito < 0 ? Math.abs(ivaCredito) : 0,
      concepto: `${descripcionBase} - IVA Crédito Fiscal`
    })
  }
  
  // 3. IGTF (DEBE) - si aplica
  const igtf = num(totales.igtf) * signo
  if (igtf !== 0) {
    lineas.push({
      cuenta: cuentaIGTF,
      debe: igtf > 0 ? igtf : 0,
      haber: igtf < 0 ? Math.abs(igtf) : 0,
      concepto: `${descripcionBase} - IGTF`
    })
  }
  
  // 4. RETENCIÓN IVA (HABER) - la retención es un pasivo a favor del proveedor
  const retIva = num(retenciones.retIva) * signo
  if (retIva !== 0) {
    lineas.push({
      cuenta: cuentaRetIva,
      debe: retIva < 0 ? Math.abs(retIva) : 0,
      haber: retIva > 0 ? retIva : 0,
      concepto: `${descripcionBase} - Ret. IVA ${f.porcentajeContribucion}% (Comp. ${retenciones.comprobanteIVA})`
    })
  }
  
  // 5. RETENCIÓN ISLR (HABER) - principal + adicionales
  const retIslrTotal = num(retenciones.retIslr) * signo
  if (retIslrTotal !== 0) {
    lineas.push({
      cuenta: cuentaRetIslr,
      debe: retIslrTotal < 0 ? Math.abs(retIslrTotal) : 0,
      haber: retIslrTotal > 0 ? retIslrTotal : 0,
      concepto: `${descripcionBase} - Ret. ISLR (Comp. ${retenciones.comprobanteISLR})`
    })
  }
  
  // 6. PROVEEDOR (HABER) - el total a pagar al proveedor (neto de retenciones)
  const totalPagar = red(num(totales.totalGeneral) * signo - retIva - retIslrTotal - num(totales.igtf))
  if (totalPagar !== 0) {
    lineas.push({
      cuenta: cuentaProveedor,
      debe: totalPagar < 0 ? Math.abs(totalPagar) : 0,
      haber: totalPagar > 0 ? totalPagar : 0,
      concepto: `${descripcionBase} - Neto a pagar`
    })
  }
  
  // Verificar cuadrar (debe = haber)
  const totalDebe = red(lineas.reduce((s, l) => s + num(l.debe), 0))
  const totalHaber = red(lineas.reduce((s, l) => s + num(l.haber), 0))
  const cuadrado = totalDebe === totalHaber
  
  return {
    tipo: 'compras',
    fecha,
    numeroDocumento: nroDoc,
    proveedor,
    rif,
    descripcion: descripcionBase,
    lineas,
    totalDebe,
    totalHaber,
    cuadrado,
    origen: 'factura',
    uidOrigen: f.uid
  }
}

/**
 * Genera asientos de retención IVA (comprobante separado)
 */
export function generarAsientoRetencionIVA(factura, opciones = {}) {
  const f = normalizarFactura(factura)
  const ret = f.payload?.retenciones || {}
  const retIva = num(ret.retIva)
  if (retIva === 0) return null
  
  const fecha = f.fechaComprobante || f.fechaDeclaracion || f.fechaEmision
  const cuentaRetIva = opciones.cuentaRetIva || '2.1.2.01.001'
  const cuentaProveedor = opciones.cuentaProveedor || '2.1.1.01.001'
  const nroDoc = f.nroFactura || f.nroControl
  const proveedor = f.proveedorNombre || f.nombreRazon
  
  return {
    tipo: 'retencion_iva',
    fecha,
    numeroDocumento: ret.comprobanteIVA,
    proveedor,
    descripcion: `Comp. Ret. IVA ${ret.comprobanteIVA} - ${proveedor}`,
    lineas: [
      {
        cuenta: cuentaProveedor,
        debe: retIva,
        haber: 0,
        concepto: `Ret. IVA ${f.porcentajeContribucion}% sobre factura ${nroDoc}`
      },
      {
        cuenta: cuentaRetIva,
        debe: 0,
        haber: retIva,
        concepto: `Ret. IVA por pagar - Comp. ${ret.comprobanteIVA}`
      }
    ],
    totalDebe: retIva,
    totalHaber: retIva,
    cuadrado: true,
    origen: 'retencion_iva',
    uidOrigen: f.uid
  }
}

/**
 * Genera asientos de retención ISLR (comprobante separado)
 */
export function generarAsientoRetencionISLR(factura, opciones = {}) {
  const f = normalizarFactura(factura)
  const ret = f.payload?.retenciones || {}
  const retIslr = num(ret.retIslr)
  if (retIslr === 0) return null
  
  const fecha = f.fechaComprobante || f.fechaDeclaracion || f.fechaEmision
  const cuentaRetIslr = opciones.cuentaRetIslr || '2.1.2.01.002'
  const cuentaProveedor = opciones.cuentaProveedor || '2.1.1.01.001'
  const nroDoc = f.nroFactura || f.nroControl
  const proveedor = f.proveedorNombre || f.nombreRazon
  
  return {
    tipo: 'retencion_islr',
    fecha,
    numeroDocumento: ret.comprobanteISLR,
    proveedor,
    descripcion: `Comp. Ret. ISLR ${ret.comprobanteISLR} - ${proveedor}`,
    lineas: [
      {
        cuenta: cuentaProveedor,
        debe: retIslr,
        haber: 0,
        concepto: `Ret. ISLR sobre factura ${nroDoc}`
      },
      {
        cuenta: cuentaRetIslr,
        debe: 0,
        haber: retIslr,
        concepto: `Ret. ISLR por pagar - Comp. ${ret.comprobanteISLR}`
      }
    ],
    totalDebe: retIslr,
    totalHaber: retIslr,
    cuadrado: true,
    origen: 'retencion_islr',
    uidOrigen: f.uid
  }
}

/**
 * Genera asientos de nómina
 */
export function generarAsientoNomina(nomina, opciones = {}) {
  const n = nomina || {}
  const payload = n.payload || {}
  // Acepta: payload.lineas (grupos embebidos), n.lineas (cabecera con
  // líneas) o las líneas por empleado guardadas en la tienda aparte
  // (nominaLineas) que ContabilizarView adjunta a la cabecera.
  const lineasNomina = payload.lineas || n.lineas || []
  
  if (!lineasNomina.length) return null
  
  const fecha = n.fechaProceso || n.fechaPago || new Date().toISOString().slice(0, 10)
  const periodo = n.periodo
  
  const cuentaNominaPagar = opciones.cuentaNominaPagar || '2.1.1.02.001'
  // const cuentaIvssPatronal = opciones.cuentaIvssPatronal || '2.1.2.02.001'  // reservado
  // const cuentaFaovPatronal = opciones.cuentaFaovPatronal || '2.1.2.02.002'  // reservado
  // const cuentaIncesPatronal = opciones.cuentaIncesPatronal || '2.1.2.02.003'  // reservado
  // const cuentaIslrTrabajador = opciones.cuentaIslrTrabajador || '2.1.2.01.004'  // reservado
  const cuentaGastosPersonal = opciones.cuentaGastosPersonal || '6.1.1.01.001'
  
  // Agrupar por tipo de concepto
  const totales = {
    asignaciones: 0,
    deducciones: { ivss: 0, faov: 0, inces: 0, islr: 0, otras: 0 },
    patronales: { ivss: 0, faov: 0, inces: 0 },
    neto: 0
  }
  
  for (const ln of lineasNomina) {
    // Cada elemento puede ser un grupo por empleado ({ lineas: [...] })
    // o una línea de concepto plana ({ tipo, monto, ... }).
    const grupo = Array.isArray(ln.lineas) ? ln.lineas : [ln]
    for (const l of grupo) {
      const monto = num(l.monto)
      if (l.tipo === 'asignacion') {
        totales.asignaciones = red(totales.asignaciones + monto)
        if (l.afectaIslr) totales.deducciones.otras = red(totales.deducciones.otras + monto)
      } else if (l.tipo === 'deduccion') {
        if (l.conceptoCodigo === 'SEG_SOCIAL') totales.deducciones.ivss = red(totales.deducciones.ivss + monto)
        else if (l.conceptoCodigo === 'FAOV') totales.deducciones.faov = red(totales.deducciones.faov + monto)
        else if (l.conceptoCodigo === 'INCES') totales.deducciones.inces = red(totales.deducciones.inces + monto)
        else if (l.conceptoCodigo === 'ISLR_EMPL' || l.formula === 'islr_trabajador') totales.deducciones.islr = red(totales.deducciones.islr + monto)
        else totales.deducciones.otras = red(totales.deducciones.otras + monto)
      }
    }
    totales.neto = red(totales.asignaciones - (totales.deducciones.ivss + totales.deducciones.faov + totales.deducciones.inces + totales.deducciones.islr + totales.deducciones.otras))
  }
  
  // Partidas patronales (porcentajes estándar Venezuela)
  const basePatronal = num(n.payload?.totalAsignaciones ?? n.totalAsignaciones) || 0
  totales.patronales.ivss = red(basePatronal * 12 / 100)  // 12% IVSS patronal
  totales.patronales.faov = red(basePatronal * 2 / 100)   // 2% FAOV patronal
  totales.patronales.inces = red(basePatronal * 2 / 100)  // 2% INCES patronal
  
  const totalGasto = red(totales.asignaciones + totales.patronales.ivss + totales.patronales.faov + totales.patronales.inces)
  const totalPagarEmpleados = red(totales.neto)
  const totalRetenciones = red(totales.deducciones.ivss + totales.deducciones.faov + totales.deducciones.inces + totales.deducciones.islr + totales.deducciones.otras)
  const totalPatronal = red(totales.patronales.ivss + totales.patronales.faov + totales.patronales.inces)
  
  const lineas = []
  const descripcion = `Nómina ${periodo} - ${n.empleadosProcesados || lineasNomina.length} empleados`
  
  // 1. Gasto personal (DEBE) - asignaciones + patronales
  if (totalGasto !== 0) {
    lineas.push({
      cuenta: cuentaGastosPersonal,
      debe: totalGasto,
      haber: 0,
      concepto: `${descripcion} - Gasto personal`
    })
  }
  
  // 2. Nómina por pagar a empleados (HABER) - neto
  if (totalPagarEmpleados !== 0) {
    lineas.push({
      cuenta: cuentaNominaPagar,
      debe: 0,
      haber: totalPagarEmpleados,
      concepto: `${descripcion} - Neto a pagar empleados`
    })
  }
  
  // 3. Retenciones empleado (HABER) - IVSS, FAOV, INCES, ISLR
  if (totalRetenciones !== 0) {
    lineas.push({
      cuenta: '2.1.2.02.004', // Retenciones empleado por pagar
      debe: 0,
      haber: totalRetenciones,
      concepto: `${descripcion} - Ret. empleado (IVSS/FAOV/INCES/ISLR)`
    })
  }
  
  // 4. Aportes patronales (HABER) - IVSS, FAOV, INCES
  if (totalPatronal !== 0) {
    lineas.push({
      cuenta: '2.1.2.02.005', // Aportes patronales por pagar
      debe: 0,
      haber: totalPatronal,
      concepto: `${descripcion} - Aportes patronales (IVSS/FAOV/INCES)`
    })
  }
  
  const totalDebe = red(lineas.reduce((s, l) => s + num(l.debe), 0))
  const totalHaber = red(lineas.reduce((s, l) => s + num(l.haber), 0))
  
  return {
    tipo: 'nomina',
    fecha,
    numeroDocumento: `NOM-${periodo}`,
    descripcion,
    lineas,
    totalDebe,
    totalHaber,
    cuadrado: totalDebe === totalHaber,
    origen: 'nomina',
    uidOrigen: n.uid,
    totales // para referencia
  }
}

/**
 * Genera todos los asientos pendientes de un período
 */
export function generarAsientosPeriodo(documentos, nominas, opciones = {}) {
  const asientos = []
  const errores = []
  
  // 1. Facturas de compras (FC, NC, ND, FE)
  for (const doc of (documentos || [])) {
    const base = doc.payload || {}
    // Solo documentos del módulo de compras (si el campo existe)
    if (base.origenModulo && base.origenModulo !== 'compras_diarias') continue
    try {
      // El documento real guarda la factura en payload.factura y los
      // totales/retenciones en el propio payload; se fusiona para que
      // generarAsientoFactura() encuentre nroFactura, tipoDocumento,
      // fechaEmision, payload.totales y payload.retenciones.
      const factura = { ...doc, ...(base.factura || {}), payload: base }
      const asiento = generarAsientoFactura(factura, opciones)
      if (asiento) asientos.push(asiento)
      
      // Retenciones separadas
      const retIva = generarAsientoRetencionIVA(factura, opciones)
      if (retIva) asientos.push(retIva)
      
      const retIslr = generarAsientoRetencionISLR(factura, opciones)
      if (retIslr) asientos.push(retIslr)
    } catch (e) {
      errores.push({ origen: 'factura', uid: doc.uid, error: e.message })
    }
  }
  
  // 2. Nóminas
  for (const nom of (nominas || [])) {
    try {
      const asiento = generarAsientoNomina(nom, opciones)
      if (asiento) asientos.push(asiento)
    } catch (e) {
      errores.push({ origen: 'nomina', uid: nom.uid, error: e.message })
    }
  }
  
  return { asientos, errores }
}

/**
 * Exporta asientos a formato TXT (formato SENIAT / contable estándar)
 */
export function exportarAsientosTXT(asientos) {
  let txt = ''
  for (const a of asientos) {
    txt += `${a.fecha}|${a.tipo}|${a.numeroDocumento}|${a.descripcion}\n`
    for (const l of a.lineas) {
      txt += `  ${l.cuenta}|${l.debe.toFixed(2)}|${l.haber.toFixed(2)}|${l.concepto}\n`
    }
    txt += `  TOTALES|${a.totalDebe.toFixed(2)}|${a.totalHaber.toFixed(2)}|${a.cuadrado ? 'CUADRADO' : 'DESCUADRADO'}\n`
  }
  return txt
}

/**
 * Exporta asientos a CSV para Excel
 */
export function exportarAsientosCSV(asientos) {
  const filas = [
    ['Fecha', 'Tipo', 'Documento', 'Descripción', 'Cuenta', 'Debe', 'Haber', 'Concepto', 'Cuadrado']
  ]
  for (const a of asientos) {
    for (const l of a.lineas) {
      filas.push([a.fecha, a.tipo, a.numeroDocumento, a.descripcion, l.cuenta, l.debe.toFixed(2), l.haber.toFixed(2), l.concepto, a.cuadrado ? 'SÍ' : 'NO'])
    }
    filas.push([a.fecha, '', '', 'TOTALES', '', a.totalDebe.toFixed(2), a.totalHaber.toFixed(2), a.cuadrado ? 'CUADRADO' : 'DESCUADRADO', ''])
  }
  return filas.map(f => f.map(v => `"${String(v).replace(/"/g, '""')}"`).join(';')).join('\r\n')
}