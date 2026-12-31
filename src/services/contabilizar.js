// ============================================================
// DualLedger - Contabilización (lógica pura)
// Genera asientos contables a partir de compras, nómina y retenciones.
// ============================================================

import * as XLSX_NS from 'xlsx-js-style'

// Interop con el CJS de SheetJS: en navegador (Vite) y en Node (tests)
// el objeto real queda en `default`; con fallback al namespace.
const XLSX = XLSX_NS.default || XLSX_NS
import { formatearLibro } from '../utils/excelTemplate.js'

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

/**
 * Normaliza cualquier fecha recibida a `YYYY-MM-DD` (ISO), que es el
 * formato con el que comparan los filtros de período, se ordena el
 * Libro Diario y se agrupa por día.
 *
 * Acepta ISO (`2026-12-10`, con hora o no) y el formato que devuelve
 * la API (`10/12/2026`). Si no se puede interpretar, devuelve ''.
 */
export function fechaIso(v) {
  const s = texto(v)
  if (!s) return ''
  let m = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/.exec(s)
  if (m) return `${m[1]}-${String(m[2]).padStart(2, '0')}-${String(m[3]).padStart(2, '0')}`
  m = /^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/.exec(s)
  if (m) return `${m[3]}-${String(m[2]).padStart(2, '0')}-${String(m[1]).padStart(2, '0')}`
  return ''
}

// Fecha del documento en ISO, con la preferencia habitual: la que
// normaliza la API, la de emisión y por último la del registro.
function fechaDocumento(f) {
  return fechaIso(f && (f.fechaIso || f.fechaEmision || f.fecha)) ||
    new Date().toISOString().slice(0, 10)
}

/**
 * Totales y retenciones de un documento.
 *
 * Dos formas de entrada, igual que en el resto del sistema:
 *  · con payload (Compras Diarias: `payload.totales`/`payload.retenciones`);
 *  · en columnas planas del Libro de Compras (lo que guarda el OCR:
 *    `totalComprasIVA`, `creditoFiscalNac`, `retIVA`, `igtf`…).
 *
 * Sin esta segunda lectura, un documento proveniente del panel
 * Procesar no tendría de qué calcular su asiento.
 *
 * Exportada: la reutilizan las exportaciones (Libro de Compras,
 * retenciones, comprobantes), que antes leían SOLO `payload` y
 * descargaban los documentos del OCR con todos los montos en 0.00.
 */
export function payloadEfectivo(f) {
  const payload = f && f.payload
  if (payload && payload.totales) {
    return {
      totales: payload.totales,
      retenciones: payload.retenciones || {}
    }
  }

  const total = num(f && f.totalComprasIVA)
  const iva = red(
    num(f && f.creditoFiscalNac) + num(f && f.creditoFiscalImp) + num(f && f.creditoFiscalAdic)
  )
  // El total del Libro incluye IVA; la base imponible sale de restarlo.
  // Si el documento ya trae base explícita, se respeta.
  const baseDeclarada = red(
    num(f && f.baseNacional) + num(f && f.baseImportacion) + num(f && f.baseAdicional)
  )
  // Prioridad a la base explícita: en una nota de crédito el total va
  // negativo y el IVA positivo, así que restarlos daría base inventada.
  //
  // La base imponible NO incluye las no gravadas (así lo calcula
  // calcularTotalCompras: total = noGravadas + base + IVA), y el gasto
  // SÍ las incluye: sin sumarlas, un documento con parte exenta
  // descuadraría por ese monto.
  const exento = num(f && f.noGravadas)
  const subtotal = baseDeclarada !== 0 ? red(baseDeclarada + exento) : red(total - iva)

  return {
    totales: {
      subtotal,
      baseImponible: subtotal,
      iva,
      igtf: num(f && f.igtf),
      exento: num(f && f.noGravadas),
      totalGeneral: total
    },
    retenciones: {
      retIva: num(f && f.retIVA),
      retIslr: red(num(f && f.retIslr1) + num(f && f.retIslr2)),
      comprobanteIVA: texto(f && f.comprobanteIVA),
      comprobanteISLR: texto(f && f.comprobanteISLR)
    }
  }
}

// Tipos de asiento
export const TIPOS_ASIENTO = [
  { value: 'compras', label: 'Facturas de Compras' },
  { value: 'venta', label: 'Facturas de Ventas' },
  { value: 'nota_credito', label: 'Notas de Crédito' },
  { value: 'nota_debito', label: 'Notas de Débito' },
  { value: 'factura_exportacion', label: 'Facturas Exportación' },
  { value: 'retencion_iva', label: 'Retención IVA' },
  { value: 'retencion_islr', label: 'Retención ISLR' },
  { value: 'igtf', label: 'IGTF' },
  { value: 'nomina', label: 'Nómina' }
]

// Estados de contabilización
export const ESTADOS_CONTAB = [
  { value: 'pendiente', label: 'Pendiente' },
  { value: 'generado', label: 'Generado (previsualización)' },
  { value: 'contabilizado', label: 'Contabilizado' },
  { value: 'anulado', label: 'Anulado' }
]

// Apartado de destino del documento: compras (gasto) o ventas (ingreso).
// El usuario lo elige antes de procesar el lote; de aquí sale el
// Libro de Compras o el de Ventas y el tipo de asiento.
export const AMBITOS = [
  { value: 'compras', label: 'Compras' },
  { value: 'ventas', label: 'Ventas' }
]

// ============================================================
// Cuentas por defecto: tomadas del plan de cuentas REAL del cliente
// (src/data/planCuentasSemilla.js). Todo lo que use un código por
// defecto sale de aquí, de modo que un solo cambio de archivo alinea
// asientos, validación y exportaciones.
//
// Nota: 'nominaPagar' NO existe todavía en el plan del cliente; se
// mantiene como pendiente de que el contador la cree (ver etiqueta en
// CUENTAS_REQUERIDAS).
// ============================================================
export const CUENTAS = {
  // Pasivo corriente
  proveedores: '2.1.1.01.013',   // Cuentas Por Pagar Proveedores
  retIva: '2.1.1.01.003',        // Iva Retenido A Proveedores
  retIslr: '2.1.1.01.004',       // Retenciones Islr A Terceros
  iva: '2.1.1.01.002',           // Impuesto Al Valor Agregado - Iva
  igtf: '2.1.1.01.012',          // Igtf Percibido En Ventas Por Pagar
  nominaPagar: '2.1.1.02.001',   // pendiente: no está en el plan
  aporteIvss: '2.1.1.01.005',    // Aportes Ivss Y Spf Por Pagar
  aporteFaov: '2.1.1.01.006',    // Aportes Faov Por Pagar
  aporteInces: '2.1.1.01.007',   // Aportes Inces Por Pagar
  retIvss: '2.1.1.01.008',       // Retenciones De Ivss Y Spf Por Pagar
  retFaov: '2.1.1.01.009',       // Retenciones De Faov Por Pagar
  retInces: '2.1.1.01.010',      // Retenciones De Inces Por Pagar
  // Activo corriente
  clientes: '1.1.2.01.003',      // Cuentas Por Cobrar
  inventario: '1.1.2.01.004',    // Inventario
  // Ingresos
  ingresos: '4.1.1.01.001',      // Ingresos Generales
  // Gastos
  gasto: '6.1.1.09.001',         // Otros Gastos
  gastosPersonal: '6.1.1.01.001' // Sueldos Y Salarios
}

// Cuentas por defecto del asiento de venta (existen en la semilla del
// plan de cuentas: 1.1.2.01.003, 4.1.1.01.001, 2.1.1.01.002).
export const CUENTAS_VENTA_REQUERIDAS = [
  { clave: 'clientes', etiqueta: 'Cuentas por cobrar (clientes)', ejemplo: CUENTAS.clientes },
  { clave: 'ingresos', etiqueta: 'Ingresos por ventas', ejemplo: CUENTAS.ingresos },
  { clave: 'ivaDebito', etiqueta: 'IVA débito fiscal', ejemplo: CUENTAS.iva }
]

// uid estable de un asiento: es la clave de persistencia y la identidad
// que evita duplicados al regenerar. Se usa también en tests.
export function uidAsiento(tipo, uidOrigen, numeroDocumento) {
  return `${tipo}:${uidOrigen || numeroDocumento || 'SIN-ORIGEN'}`
}

// El apartado al que pertenece un asiento (compras por defecto: todo lo
// heredado antes del requisito era compra). Los asientos manuales
// (cargados a mano en el Libro Diario) tienen su propio apartado para
// no mezclarse con los documentos en los libros de Compras/Ventas.
export function ambitoDeAsiento(a) {
  if (!a) return 'compras'
  if (a.ambito === 'ventas' || a.tipo === 'venta') return 'ventas'
  if (a.ambito === 'manual' || a.tipo === 'manual') return 'manual'
  return 'compras'
}

// Cuentas contables estándar necesarias (se validan contra plan de cuentas).
// Los códigos salen del plan real del cliente; 'nominaPagar' todavía no
// existe en él y se marca `pendiente` para que no dispare el aviso rojo.
export const CUENTAS_REQUERIDAS = [
  { clave: 'proveedores', etiqueta: 'Proveedores (acreedores)', ejemplo: CUENTAS.proveedores },
  { clave: 'retIva', etiqueta: 'Retención IVA por pagar', ejemplo: CUENTAS.retIva },
  { clave: 'retIslr', etiqueta: 'Retención ISLR por pagar', ejemplo: CUENTAS.retIslr },
  { clave: 'ivaCredito', etiqueta: 'IVA (crédito fiscal en compras)', ejemplo: CUENTAS.iva },
  { clave: 'igtf', etiqueta: 'IGTF por pagar', ejemplo: CUENTAS.igtf },
  { clave: 'gastos', etiqueta: 'Gastos / Costos (por defecto)', ejemplo: CUENTAS.gasto },
  { clave: 'inventario', etiqueta: 'Inventario / Mercancías', ejemplo: CUENTAS.inventario },
  {
    clave: 'nominaPagar',
    etiqueta: 'Nómina por pagar (empleados)',
    ejemplo: CUENTAS.nominaPagar,
    pendiente: true
  },
  { clave: 'ivssPatronal', etiqueta: 'Aportes IVSS patronal por pagar', ejemplo: CUENTAS.aporteIvss },
  { clave: 'faovPatronal', etiqueta: 'Aportes FAOV patronal por pagar', ejemplo: CUENTAS.aporteFaov },
  { clave: 'incesPatronal', etiqueta: 'Aportes INCES patronal por pagar', ejemplo: CUENTAS.aporteInces },
  { clave: 'islrTrabajador', etiqueta: 'ISLR del trabajador retenido', ejemplo: CUENTAS.retIslr }
]

/**
 * Valida que existan las cuentas contables requeridas en el plan.
 * Retorna { valido, faltantes, pendientes }:
 *  · faltantes  → cuentas que FALTAN y hay que crear (aviso rojo);
 *  · pendientes → cuentas que el cliente aún no definió (aviso suave).
 */
export function validarCuentasRequeridas(cuentas, opciones = {}) {
  const mapa = new Map((cuentas || []).map(c => [texto(c.codigo), c]))
  const faltantes = []
  const pendientes = []
  const req = opciones.cuentasRequeridas || CUENTAS_REQUERIDAS

  for (const c of req) {
    const existe = mapa.has(c.ejemplo) || (cuentas || []).some(x => texto(x.codigo) === c.ejemplo)
    if (existe) continue
    if (c.pendiente) pendientes.push(c)
    else faltantes.push(c)
  }

  return { valido: faltantes.length === 0, faltantes, pendientes }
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
  const { totales } = payloadEfectivo(f)
  // Las retenciones y el IGTF NO se contabilizan aquí: cada comprobante
  // genera su propio asiento (ver generarAsientosPeriodo).
  // const detalles = (f.payload || {}).detalles || []  // reservado
  const tipoDoc = f.tipoDocumento || 'factura'
  const esNC = tipoDoc === 'nota_credito'
  // const esND = tipoDoc === 'nota_debito'  // reservado
  // const esFE = tipoDoc === 'factura_exportacion'  // reservado
  const signo = esNC ? -1 : 1
  
  const fecha = fechaDocumento(f)
  const nroDoc = f.nroFactura || f.nroControl || 'SIN-NRO'
  const proveedor = f.proveedorNombre || f.nombreRazon || 'PROVEEDOR'
  const rif = f.proveedorRif || f.rif || ''
  const cuentaGasto = f.codigoCuenta || opciones.cuentaGastoPorDefecto || CUENTAS.gasto
  const cuentaProveedor = opciones.cuentaProveedor || CUENTAS.proveedores
  const cuentaIvaCredito = opciones.cuentaIvaCredito || CUENTAS.iva
  // const cuentaInventario = opciones.cuentaInventario || CUENTAS.inventario  // reservado

  const lineas = []
  const descripcionBase = `${tipoDoc.toUpperCase()} ${nroDoc} - ${proveedor} (${rif})`

  // 1. CUENTA DE GASTO / INVENTARIO (DEBE)
  // Si la factura tiene cuenta contable específica, usarla; si no, cuenta por defecto.
  // El IVA no deducible (importación o marcado como no deducible) es
  // COSTO: sin pasarlo al gasto la factura no cuadraría, porque el
  // proveedor se acredita igual por el total bruto.
  const ivaTotal = red(Math.abs(num(totales.iva)) * signo)
  const esImportacion = f.importacion === true
  const creditoFiscalNoDeducible = f.creditoFiscalNoDeducible === true
  const ivaCredito = (!esImportacion && !creditoFiscalNoDeducible) ? ivaTotal : 0
  const ivaGasto = red(ivaTotal - ivaCredito)
  const montoGasto = red(Math.abs(num(totales.subtotal)) * signo + ivaGasto)
  if (montoGasto !== 0) {
    lineas.push({
      cuenta: f.codigoCuenta || cuentaGasto,
      debe: montoGasto > 0 ? montoGasto : 0,
      haber: montoGasto < 0 ? Math.abs(montoGasto) : 0,
      concepto: `${descripcionBase} - Gasto/Inventario`
    })
  }

  // 2. IVA CRÉDITO FISCAL (DEBE) - solo si no es importación y tiene crédito fiscal
  if (ivaCredito !== 0) {
    lineas.push({
      cuenta: cuentaIvaCredito,
      debe: ivaCredito > 0 ? ivaCredito : 0,
      haber: ivaCredito < 0 ? Math.abs(ivaCredito) : 0,
      concepto: `${descripcionBase} - IVA Crédito Fiscal`
    })
  }

  // 3. PROVEEDOR (HABER) por el TOTAL BRUTO de la factura.
  //
  // Diseño elegido: "factura bruto + comprobante descuenta". Aquí NO se
  // descuentan retenciones ni IGTF: cada comprobante genera su propio
  // asiento (D proveedor / H pasivo), de modo que al proveedor solo se
  // le descuenta una vez. Antes se descontaba aquí y el comprobante
  // volvía a debitárselo (doble descuento).
  const totalBruto = red(Math.abs(num(totales.totalGeneral)) * signo)
  if (totalBruto !== 0) {
    lineas.push({
      cuenta: cuentaProveedor,
      debe: totalBruto < 0 ? Math.abs(totalBruto) : 0,
      haber: totalBruto > 0 ? totalBruto : 0,
      concepto: `${descripcionBase} - Total bruto a pagar`
    })
  }
  
  // Verificar cuadrar (debe = haber)
  const totalDebe = red(lineas.reduce((s, l) => s + num(l.debe), 0))
  const totalHaber = red(lineas.reduce((s, l) => s + num(l.haber), 0))
  const cuadrado = totalDebe === totalHaber
  
  return {
    tipo: 'compras',
    ambito: 'compras',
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
 * Genera el asiento de una factura de VENTA.
 * Debe: cuentas por cobrar (cliente) por el total.
 * Haber: ingreso neto + IVA débito fiscal.
 * Devuelve null si no hay importes que contabilizar.
 */
export function generarAsientoVenta(factura, opciones = {}) {
  const f = normalizarFactura(factura)
  const { totales } = payloadEfectivo(f)

  const nroDoc = f.nroFactura || f.nroControl || 'SIN-NRO'
  const cliente = f.proveedorNombre || f.nombreRazon || 'CLIENTE'
  const rif = f.proveedorRif || f.rif || ''
  const fecha = fechaDocumento(f)

  const neto = red(num(totales.subtotal))
  const iva = red(num(totales.iva))
  const total = red(neto + iva)
  if (total === 0) return null

  const cuentaClientes = opciones.cuentaClientes || CUENTAS.clientes
  const cuentaIngresos = opciones.cuentaIngresos || CUENTAS.ingresos
  const cuentaIvaDebito = opciones.cuentaIvaDebito || CUENTAS.iva

  const descripcionBase = `VENTA ${nroDoc} - ${cliente} (${rif})`
  const lineas = [
    {
      cuenta: cuentaClientes,
      debe: total,
      haber: 0,
      concepto: `${descripcionBase} - Cliente a cobrar`
    },
    {
      cuenta: cuentaIngresos,
      debe: 0,
      haber: neto,
      concepto: `${descripcionBase} - Ingreso`
    }
  ]
  if (iva !== 0) {
    lineas.push({
      cuenta: cuentaIvaDebito,
      debe: 0,
      haber: iva,
      concepto: `${descripcionBase} - IVA débito fiscal`
    })
  }

  const totalDebe = red(lineas.reduce((s, l) => s + num(l.debe), 0))
  const totalHaber = red(lineas.reduce((s, l) => s + num(l.haber), 0))

  return {
    tipo: 'venta',
    ambito: 'ventas',
    fecha,
    numeroDocumento: nroDoc,
    proveedor: cliente,
    rif,
    descripcion: descripcionBase,
    lineas,
    totalDebe,
    totalHaber,
    cuadrado: totalDebe === totalHaber,
    origen: 'factura',
    uidOrigen: f.uid
  }
}

/**
 * Genera asientos de retención IVA (comprobante separado)
 */
export function generarAsientoRetencionIVA(factura, opciones = {}) {
  const f = normalizarFactura(factura)
  const { retenciones: ret } = payloadEfectivo(f)
  const retIva = red(Math.abs(num(ret.retIva)))
  if (retIva === 0) return null

  const fecha = fechaIso(f.fechaComprobante || f.fechaDeclaracion) || fechaDocumento(f)
  const cuentaRetIva = opciones.cuentaRetIva || CUENTAS.retIva
  const cuentaProveedor = opciones.cuentaProveedor || CUENTAS.proveedores
  const nroDoc = f.nroFactura || f.nroControl
  const proveedor = f.proveedorNombre || f.nombreRazon

  // La factura acredita al proveedor por el BRUTO, así que el comprobante
  // es el que lo descuenta (D proveedor / H retención). Una nota de
  // crédito revierte ese comprobante para no debitárselo dos veces.
  const invierte = (f.tipoDocumento || 'factura') === 'nota_credito'
  const lineaProveedor = {
    cuenta: cuentaProveedor,
    debe: invierte ? 0 : retIva,
    haber: invierte ? retIva : 0,
    concepto: `${invierte ? 'Reverso ' : ''}Ret. IVA${f.porcentajeContribucion ? ` ${f.porcentajeContribucion}%` : ''} sobre factura ${nroDoc}`
  }
  const lineaRetencion = {
    cuenta: cuentaRetIva,
    debe: invierte ? retIva : 0,
    haber: invierte ? 0 : retIva,
    concepto: `${invierte ? 'Reverso ' : ''}Ret. IVA por pagar - Comp. ${ret.comprobanteIVA}`
  }

  return {
    tipo: 'retencion_iva',
    ambito: 'compras',
    fecha,
    numeroDocumento: texto(ret.comprobanteIVA) || f.nroFactura || 'SIN-NRO',
    proveedor,
    descripcion: `Comp. Ret. IVA ${ret.comprobanteIVA} - ${proveedor}`,
    lineas: [lineaProveedor, lineaRetencion],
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
  const { retenciones: ret } = payloadEfectivo(f)
  const retIslr = red(Math.abs(num(ret.retIslr)))
  if (retIslr === 0) return null

  const fecha = fechaIso(f.fechaComprobante || f.fechaDeclaracion) || fechaDocumento(f)
  const cuentaRetIslr = opciones.cuentaRetIslr || CUENTAS.retIslr
  const cuentaProveedor = opciones.cuentaProveedor || CUENTAS.proveedores
  const nroDoc = f.nroFactura || f.nroControl
  const proveedor = f.proveedorNombre || f.nombreRazon

  // Mismo criterio que el IVA: el comprobante descuenta al proveedor y
  // la nota de crédito lo revierte.
  const invierte = (f.tipoDocumento || 'factura') === 'nota_credito'
  const lineaProveedor = {
    cuenta: cuentaProveedor,
    debe: invierte ? 0 : retIslr,
    haber: invierte ? retIslr : 0,
    concepto: `${invierte ? 'Reverso ' : ''}Ret. ISLR sobre factura ${nroDoc}`
  }
  const lineaRetencion = {
    cuenta: cuentaRetIslr,
    debe: invierte ? retIslr : 0,
    haber: invierte ? 0 : retIslr,
    concepto: `${invierte ? 'Reverso ' : ''}Ret. ISLR por pagar - Comp. ${ret.comprobanteISLR}`
  }

  return {
    tipo: 'retencion_islr',
    ambito: 'compras',
    fecha,
    numeroDocumento: texto(ret.comprobanteISLR) || f.nroFactura || 'SIN-NRO',
    proveedor,
    descripcion: `Comp. Ret. ISLR ${ret.comprobanteISLR} - ${proveedor}`,
    lineas: [lineaProveedor, lineaRetencion],
    totalDebe: retIslr,
    totalHaber: retIslr,
    cuadrado: true,
    origen: 'retencion_islr',
    uidOrigen: f.uid
  }
}

/**
 * Genera el asiento del IGTF retenido (comprobante aparte).
 *
 * El IGTF es un pasivo (se le paga al SENIAT), nunca un gasto: el
 * comprobante hace D proveedor / H IGTF, de modo que el proveedor se
 * descuenta exactamente una vez (la factura ya lo acreditó por bruto).
 * Una nota de crédito revierte el comprobante.
 *
 * Devuelve null si el documento no tiene IGTF.
 */
export function generarAsientoIgtf(factura, opciones = {}) {
  const f = normalizarFactura(factura)
  const { totales } = payloadEfectivo(f)
  const igtf = red(Math.abs(num(totales.igtf)))
  if (igtf === 0) return null

  const fecha = fechaDocumento(f)
  const nroDoc = f.nroFactura || f.nroControl || 'SIN-NRO'
  const proveedor = f.proveedorNombre || f.nombreRazon || 'PROVEEDOR'
  const rif = f.proveedorRif || f.rif || ''
  const cuentaProveedor = opciones.cuentaProveedor || CUENTAS.proveedores
  const cuentaIGTF = opciones.cuentaIGTF || CUENTAS.igtf
  const invierte = (f.tipoDocumento || 'factura') === 'nota_credito'
  const descripcion = `IGTF ${nroDoc} - ${proveedor} (${rif})`

  const lineas = invierte
    ? [
        { cuenta: cuentaIGTF, debe: igtf, haber: 0, concepto: `${descripcion} - Reverso IGTF por pagar` },
        { cuenta: cuentaProveedor, debe: 0, haber: igtf, concepto: `${descripcion} - IGTF devuelto al proveedor` }
      ]
    : [
        { cuenta: cuentaProveedor, debe: igtf, haber: 0, concepto: `${descripcion} - IGTF retenido` },
        { cuenta: cuentaIGTF, debe: 0, haber: igtf, concepto: `${descripcion} - IGTF por pagar` }
      ]

  return {
    tipo: 'igtf',
    ambito: 'compras',
    fecha,
    numeroDocumento: nroDoc,
    proveedor,
    rif,
    descripcion,
    lineas,
    totalDebe: igtf,
    totalHaber: igtf,
    cuadrado: true,
    origen: 'igtf',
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
  
  const cuentaNominaPagar = opciones.cuentaNominaPagar || CUENTAS.nominaPagar
  const cuentaGastosPersonal = opciones.cuentaGastosPersonal || CUENTAS.gastosPersonal
  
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

  // 3. Retenciones del empleado (HABER): una línea por tipo con la
  //    cuenta del plan que le corresponde. El plan del cliente no trae
  //    una cuenta única de "retenciones de nómina", así que no se
  //    agrupan en un solo código inexistente.
  const retencionesEmpleado = [
    { clave: 'IVSS', monto: totales.deducciones.ivss, cuenta: opciones.cuentaRetIvss || CUENTAS.retIvss },
    { clave: 'FAOV', monto: totales.deducciones.faov, cuenta: opciones.cuentaRetFaov || CUENTAS.retFaov },
    { clave: 'INCES', monto: totales.deducciones.inces, cuenta: opciones.cuentaRetInces || CUENTAS.retInces },
    { clave: 'ISLR', monto: totales.deducciones.islr, cuenta: opciones.cuentaIslrTrabajador || CUENTAS.retIslr },
    // El plan no tiene cuenta de "otras retenciones" (préstamos,
    // anticipos): queda con la de nómina por pagar, que también está
    // pendiente de que el cliente la cree.
    { clave: 'otras', monto: totales.deducciones.otras, cuenta: opciones.cuentaRetOtras || CUENTAS.nominaPagar }
  ]
  for (const r of retencionesEmpleado) {
    const monto = red(r.monto)
    if (monto === 0) continue
    lineas.push({
      cuenta: r.cuenta,
      debe: 0,
      haber: monto,
      concepto: `${descripcion} - Ret. ${r.clave} empleado`
    })
  }

  // 4. Aportes patronales (HABER): una línea por aporte.
  const aportesPatronales = [
    { clave: 'IVSS', monto: totales.patronales.ivss, cuenta: opciones.cuentaIvssPatronal || CUENTAS.aporteIvss },
    { clave: 'FAOV', monto: totales.patronales.faov, cuenta: opciones.cuentaFaovPatronal || CUENTAS.aporteFaov },
    { clave: 'INCES', monto: totales.patronales.inces, cuenta: opciones.cuentaIncesPatronal || CUENTAS.aporteInces }
  ]
  for (const a of aportesPatronales) {
    const monto = red(a.monto)
    if (monto === 0) continue
    lineas.push({
      cuenta: a.cuenta,
      debe: 0,
      haber: monto,
      concepto: `${descripcion} - Aporte patronal ${a.clave}`
    })
  }
  
  const totalDebe = red(lineas.reduce((s, l) => s + num(l.debe), 0))
  const totalHaber = red(lineas.reduce((s, l) => s + num(l.haber), 0))
  
  return {
    tipo: 'nomina',
    ambito: 'compras',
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
 * Genera todos los asientos de un período.
 *
 * Cada documento se enruta por su `ambito` (lo decide el usuario antes
 * de procesar el lote): 'ventas' → asiento de ingreso; 'compras' o sin
 * definir → el flujo histórico de gasto. El `uid` se asigna aquí para
 * que sea estable y sirva de clave al persistir (ver guardarAsientos).
 */
export function generarAsientosPeriodo(documentos, nominas, opciones = {}) {
  const asientos = []
  const errores = []

  // 1. Documentos (FC, NC, ND, FE) de compras o ventas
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

      // Ventas: un solo asiento de ingreso (cliente / ingreso / IVA).
      // Las retenciones son un fenómeno de compra, no de venta.
      const esVenta = (doc.ambito || base.ambito) === 'ventas'
      if (esVenta) {
        const asiento = generarAsientoVenta(factura, opciones)
        if (asiento && (asiento.lineas || []).length) asientos.push(asiento)
        continue
      }

      const asiento = generarAsientoFactura(factura, opciones)
      // Un documento sin importes no produce asiento: en lugar de
      // guardar una fila vacía (0 = 0) se omite.
      if (asiento && (asiento.lineas || []).length) asientos.push(asiento)

      // Comprobantes aparte: la factura acredita al proveedor por el
      // bruto y cada comprobante lo descuenta (retenciones e IGTF).
      const retIva = generarAsientoRetencionIVA(factura, opciones)
      if (retIva) asientos.push(retIva)

      const retIslr = generarAsientoRetencionISLR(factura, opciones)
      if (retIslr) asientos.push(retIslr)

      const igtf = generarAsientoIgtf(factura, opciones)
      if (igtf) asientos.push(igtf)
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

  // uid estable + apartado: sin esto, cada pantalla calcularía lo
  // mismo a su manera y la persistencia no tendría clave fija.
  for (const a of asientos) {
    a.uid = uidAsiento(a.tipo, a.uidOrigen, a.numeroDocumento)
    a.ambito = ambitoDeAsiento(a)
  }

  return { asientos, errores }
}

// ============================================================
// Asiento manual (Libro Diario → botón «Asiento manual»)
// ============================================================
// El cliente pide cargar asientos sin factura (nómina, un gasto
// suelto, un ajuste). Un asiento manual:
//   · se guarda en el MISMO almacén que los generados → entra en
//     el Libro Diario y en las exportaciones del diario;
//   · tiene apartado 'manual' → NO aparece en el Libro de Compras
//     ni en el de Ventas, que son para documentos;
//   · su uid es estable (`manual:<id>`) → regenerar los asientos
//     de los documentos no lo borra ni lo duplica.
// Todo es puro y testeable; el guardado lo hace services/asientos.js.

/**
 * Valida un asiento cargado a mano.
 * Reglas: fecha ISO obligatoria, concepto, al menos 2 líneas, cada
 * línea con cuenta y un solo lado con monto (ni Debe y Haber a la
 * vez, ni ambos en cero), sin negativos y cuadre estricto
 * (Debe = Haber).
 *
 * Además devuelve `marcas`: qué campo exacto está mal, para que la
 * pantalla lo pinte en rojo en lugar de listar advertencias.
 *
 * @returns {{valido: boolean, errores: string[], marcas: {fecha: boolean, concepto: boolean, lineas: Array<{cuenta: boolean, importe: boolean}>}, totalDebe: number, totalHaber: number}}
 */
export function validarAsientoManual(entrada = {}) {
  const errores = []
  const marcas = { fecha: false, concepto: false, lineas: [] }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(entrada.fecha || ''))) {
    errores.push('La fecha es obligatoria.')
    marcas.fecha = true
  }
  if (!String(entrada.concepto || '').trim()) {
    errores.push('El concepto es obligatorio.')
    marcas.concepto = true
  }

  const lineas = Array.isArray(entrada.lineas) ? entrada.lineas : []
  if (lineas.length < 2) {
    errores.push('Un asiento necesita al menos 2 líneas (cuentas).')
  }

  let totalDebe = 0
  let totalHaber = 0
  lineas.forEach((l, i) => {
    const n = i + 1
    const debe = num(l && l.debe)
    const haber = num(l && l.haber)
    const marca = { cuenta: false, importe: false }
    if (!String((l && l.cuenta) || '').trim()) {
      errores.push(`La línea ${n} necesita una cuenta contable.`)
      marca.cuenta = true
    }
    if (debe < 0 || haber < 0) {
      errores.push(`La línea ${n} no puede tener montos negativos.`)
      marca.importe = true
    } else if (debe > 0 && haber > 0) {
      errores.push(`La línea ${n} no puede tener importe en Debe y en Haber a la vez.`)
      marca.importe = true
    } else if (debe === 0 && haber === 0) {
      errores.push(`La línea ${n} necesita un importe en Debe o en Haber.`)
      marca.importe = true
    }
    marcas.lineas.push(marca)
    totalDebe += debe
    totalHaber += haber
  })

  const d = red(totalDebe)
  const h = red(totalHaber)
  if (!errores.length && d === 0) {
    errores.push('El asiento no puede ser por 0,00.')
  }
  if (!errores.length && d !== h) {
    errores.push(`El asiento debe cuadrar: Debe ${d.toFixed(2)} ≠ Haber ${h.toFixed(2)}.`)
  }

  return { valido: errores.length === 0, errores, marcas, totalDebe: d, totalHaber: h }
}

/**
 * Construye (sin guardar) un asiento manual validado.
 * Lanza Error con el primer problema si la validación falla.
 *
 * @param {{fecha: string, concepto: string, lineas: Array, numeroDocumento?: string, id?: string}} entrada
 * @returns {object} asiento con la forma que persiste maestrosDb
 */
export function crearAsientoManual(entrada = {}) {
  const { valido, errores, totalDebe, totalHaber } = validarAsientoManual(entrada)
  if (!valido) throw new Error(errores[0])

  const concepto = String(entrada.concepto).trim()
  const id = String(
    entrada.id || `man-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`
  )
  const lineas = entrada.lineas.map((l) => ({
    cuenta: String(l.cuenta).trim(),
    debe: red(num(l.debe)),
    haber: red(num(l.haber)),
    concepto
  }))

  return {
    uid: uidAsiento('manual', id),
    tipo: 'manual',
    ambito: 'manual',
    fecha: String(entrada.fecha),
    numeroDocumento: String(entrada.numeroDocumento || 'MANUAL'),
    proveedor: '',
    rif: '',
    descripcion: concepto,
    lineas,
    totalDebe,
    totalHaber,
    cuadrado: true,
    origen: 'manual',
    uidOrigen: id
  }
}

/**
 * Aplica una edición manual sobre un asiento ya existente.
 * Conserva la identidad (uid, tipo, ámbito, documento, origen y
 * estado) y solo cambia fecha, concepto e importes. Queda marcado
 * como `modificado`: así la regeneración desde el documento ya no
 * lo sobrescribe. Lanza Error si la entrada no valida.
 *
 * @param {object} original asiento persistido
 * @param {{fecha: string, concepto: string, lineas: Array}} entrada
 * @returns {object} asiento listo para guardarAsiento()
 */
export function editarAsiento(original = {}, entrada = {}) {
  const { valido, errores, totalDebe, totalHaber } = validarAsientoManual(entrada)
  if (!valido) throw new Error(errores[0])

  const concepto = String(entrada.concepto).trim()
  const lineas = (entrada.lineas || []).map((l) => ({
    cuenta: String(l.cuenta || '').trim(),
    debe: red(num(l.debe)),
    haber: red(num(l.haber)),
    concepto
  }))

  return {
    ...original,
    fecha: String(entrada.fecha),
    descripcion: concepto,
    lineas,
    totalDebe,
    totalHaber,
    cuadrado: true,
    modificado: true,
    modificadoEn: new Date().toISOString()
  }
}

/**
 * Deriva el Libro Diario desde los asientos.
 * Es una VISTA: ordena por fecha, acumulaDebe/Haber por día y no
 * guarda nada propio. Así el diario nunca puede divergir del asiento.
 *
 * @param {Array} asientos
 * @param {{desde?: string, hasta?: string, ambito?: string}} filtros
 * @returns {Array<{fecha, asientos, debe, haber, acumDebe, acumHaber}>}
 */
export function libroDiario(asientos, filtros = {}) {
  const { desde, hasta, ambito } = filtros
  const seleccion = (asientos || [])
    .filter((a) => {
      if (ambito && ambitoDeAsiento(a) !== ambito) return false
      if (desde && String(a.fecha || '') < desde) return false
      if (hasta && String(a.fecha || '') > hasta) return false
      return true
    })
    .sort((a, b) => String(a.fecha || '').localeCompare(String(b.fecha || '')))

  const porFecha = new Map()
  for (const a of seleccion) {
    const dia = String(a.fecha || 'S/F')
    if (!porFecha.has(dia)) porFecha.set(dia, [])
    porFecha.get(dia).push(a)
  }

  let acumDebe = 0
  let acumHaber = 0
  return [...porFecha.entries()]
    .sort(([x], [y]) => String(x).localeCompare(String(y)))
    .map(([fecha, lista]) => {
      const debe = red(lista.reduce((s, a) => s + num(a.totalDebe), 0))
      const haber = red(lista.reduce((s, a) => s + num(a.totalHaber), 0))
      acumDebe = red(acumDebe + debe)
      acumHaber = red(acumHaber + haber)
      return { fecha, asientos: lista, debe, haber, acumDebe, acumHaber }
    })
}

/**
 * Libro de Compras o de Ventas derivado de los asientos: filtra por
 * apartado y aplana a una fila por asiento. Misma fuente que el
 * diario, así que ambos cuadran siempre.
 *
 * @param {Array} asientos
 * @param {'compras'|'ventas'} ambito
 */
export function libroPorAmbito(asientos, ambito = 'compras') {
  return (asientos || [])
    .filter((a) => ambitoDeAsiento(a) === ambito)
    .sort((a, b) => String(a.fecha || '').localeCompare(String(b.fecha || '')))
    .map((a) => ({
      fecha: a.fecha,
      tipo: a.tipo,
      numeroDocumento: a.numeroDocumento,
      tercero: a.proveedor,
      rif: a.rif,
      descripcion: a.descripcion,
      debe: a.totalDebe,
      haber: a.totalHaber,
      estado: a.estado,
      uid: a.uid
    }))
}

/**
 * Libro de Compras/Ventas agrupado por cuenta del plan de cuentas:
 * cada grupo reúne todas las líneas de una cuenta (fecha, documento,
 * tercero, concepto) con su subtotal debe/haber, ordenadas por código.
 *
 * Es la misma fuente que libroDiario/libroPorAmbito (los asientos),
 * solo cambia la proyección: así el libro por cuenta cuadra siempre
 * con el diario y con el asiento que lo originó.
 *
 * @param {Array} asientos
 * @param {'compras'|'ventas'} ambito
 * @returns {Array<{cuenta: string, lineas: Array, debe: number, haber: number}>}
 */
export function libroPorCuenta(asientos, ambito = 'compras') {
  const grupos = new Map()
  for (const a of (asientos || [])) {
    if (ambitoDeAsiento(a) !== ambito) continue
    for (const l of (a.lineas || [])) {
      const codigo = String(l.cuenta || 'SIN CUENTA')
      if (!grupos.has(codigo)) grupos.set(codigo, { cuenta: codigo, lineas: [], debe: 0, haber: 0 })
      const g = grupos.get(codigo)
      g.lineas.push({
        fecha: a.fecha,
        tipo: a.tipo,
        numeroDocumento: a.numeroDocumento,
        tercero: a.proveedor,
        rif: a.rif,
        concepto: l.concepto,
        debe: red(num(l.debe)),
        haber: red(num(l.haber)),
        uid: a.uid
      })
      g.debe = red(g.debe + num(l.debe))
      g.haber = red(g.haber + num(l.haber))
    }
  }
  return [...grupos.values()].sort((x, y) =>
    x.cuenta.localeCompare(y.cuenta, 'es', { numeric: true })
  )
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
 * Filas (cabecera + renglones) de los asientos para planilla.
 * Fuente única del CSV y del .xlsx.
 */
export function filasAsientos(asientos) {
  const filas = [
    ['Fecha', 'Tipo', 'Documento', 'Descripción', 'Cuenta', 'Debe', 'Haber', 'Concepto', 'Cuadrado']
  ]
  for (const a of asientos) {
    for (const l of a.lineas) {
      filas.push([a.fecha, a.tipo, a.numeroDocumento, a.descripcion, l.cuenta, l.debe.toFixed(2), l.haber.toFixed(2), l.concepto, a.cuadrado ? 'SÍ' : 'NO'])
    }
    filas.push([a.fecha, '', '', 'TOTALES', '', a.totalDebe.toFixed(2), a.totalHaber.toFixed(2), a.cuadrado ? 'CUADRADO' : 'DESCUADRADO', ''])
  }
  return filas
}

/**
 * Exporta asientos a CSV para Excel
 */
export function exportarAsientosCSV(asientos) {
  return filasAsientos(asientos)
    .map(f => f.map(v => `"${String(v).replace(/"/g, '""')}"`).join(';'))
    .join('\r\n')
}

/**
 * Exporta asientos a .xlsx real (librería `xlsx`).
 * Devuelve un ArrayBuffer listo para el Blob; Debe/Haber van como
 * número para que Excel los sume.
 */
// Columnas de filasAsientos: Fecha, Tipo, Documento, Descripcion,
// Cuenta, Debe, Haber, Concepto, Cuadrado. Debe/Haber van como numero
// con separador de miles para que Excel los sume.
const TIPOS_ASIENTOS = [
  'fecha', 'centro', 'centro', 'texto', 'centro', 'numero', 'numero', 'texto', 'centro'
]

const ANCHOS_ASIENTOS = [
  { wch: 12 }, { wch: 14 }, { wch: 16 }, { wch: 44 }, { wch: 14 },
  { wch: 14 }, { wch: 14 }, { wch: 44 }, { wch: 12 }
]

export function exportarAsientosXLSX(asientos) {
  const aoa = filasAsientos(asientos).map((fila, i) => {
    if (i === 0) return fila
    return fila.map((v, c) => {
      if (c !== 5 && c !== 6) return v
      const n = Number(v)
      return v !== '' && v != null && isFinite(n) ? n : v
    })
  })
  const wb = XLSX.utils.book_new()
  const ws = XLSX.utils.aoa_to_sheet(aoa)
  // Formato oficial: bordes, encabezado en negrita, montos con
  // separador de miles y autofiltro sobre la primera fila.
  ws['!cols'] = ANCHOS_ASIENTOS
  formatearLibro(ws, {
    filasTitulo: 0,
    filaEncabezado: 0,
    numFilas: aoa.length,
    columnas: TIPOS_ASIENTOS
  })
  XLSX.utils.book_append_sheet(wb, ws, 'Asientos')
  return XLSX.write(wb, { type: 'array', bookType: 'xlsx' })
}
