// ============================================================
// DualLedger - Compras diarias (manual 1.3 / 1.3.1)
// Helpers puros: convierten la ficha de factura en un registro
// del Libro de Compras y calculan las retenciones que, según el
// manual 1.3.1.4, se generan automáticamente al guardar.
// ============================================================

import { formatearRif, normalizarRif, validarRif } from './rif.js'
import { codigoSeniatDe, resolverConcepto } from './conceptosSeniat.js'

export const TIPOS_DOCUMENTO_COMPRA = [
  { value: 'factura', label: 'FC', descripcion: 'Factura de compra' },
  { value: 'nota_debito', label: 'ND', descripcion: 'Nota de débito' },
  { value: 'nota_credito', label: 'NC', descripcion: 'Nota de crédito' },
  { value: 'factura_exportacion', label: 'FE', descripcion: 'Factura de exportación' }
]

// Alícuotas numéricas aceptadas en una línea de compra.
// Incluye 31% (alícuota C, H-1): si el contador la activa, la
// línea no debe caer al 16% por coerción. Cuáles se OFRECEN en
// una fecha los decide services/alicuotasIva.js (vigencia).
export const ALICUOTAS_IVA = [0, 8, 16, 31]

export function lineaVacia() {
  return {
    codigo: '',
    descripcion: '',
    cantidad: 1,
    precio: 0,
    tipo: 'Servicio',
    alicuotaIVA: 16,
    // Triple IVA: desglose por alícuota (opcional, se calcula automáticamente)
    ivaPorAlicuota: {}
  }
}

export function facturaVacia() {
  return {
    uid: '',
    proveedorRif: '',
    proveedorNombre: '',
    direccion: '',
    direccionFiscal: '',           // NUEVO: dirección fiscal del proveedor
    fechaEmision: '',
    fechaVence: '',
    fechaDeclaracion: '',
    fechaComprobante: '',          // NUEVO: fecha del comprobante de retención (editable)
    tipoDocumento: 'factura',
    nroFactura: '',
    nroControl: '',
    docAplica: '',
    status: 'PENDIENTE',
    importacion: false,
    creditoFiscalNoDeducible: false,
    esExportacion: false,          // NUEVO: flag factura de exportación
    obras: '',
    almacen: '',
    nroPlanilla: '',
    comentarios: '',
    observaciones: '',              // Punto 11: marca, modelo, año u otras notas
    expediente: '',
    requisicion: '',
    fletesOtrosGastos: 0,
    documentoDigital: '',          // NUEVO: ruta/imagen del escaneo
    codigoCuenta: '',
    porcentajeContribucion: 75,    // % contribución IVA (75/100)
    conceptoIslr: '',
    // NUEVO: retenciones ISLR múltiples (Ret ISLR 1 y 2)
    retencionesIslrManual: [],     // [{ concepto, codigo, base, porcentaje, sustraendoUt, monto, manual: true }]
    aplicarIgtf: false,
    detalles: []
  }
}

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

// La vista pasa objetos reactivos de Vue (Proxies). IndexedDB solo puede
// estructurar datos planos, así que se clonan antes de guardarlos en payload.
function clon(v) {
  return v == null ? {} : JSON.parse(JSON.stringify(v))
}

/**
 * Calcula una línea individual: subtotal, IVA, total.
 * Soporta TRIPLE IVA: devuelve desglose por alícuota en `ivaPorAlicuota`.
 */
export function calcularLinea(linea) {
  const l = { ...lineaVacia(), ...(linea || {}) }
  const cantidad = Math.max(0, num(l.cantidad, 1))
  const precio = Math.max(0, num(l.precio))
  const alicuota = ALICUOTAS_IVA.includes(Number(l.alicuotaIVA)) ? Number(l.alicuotaIVA) : 16
  const subTotal = red(cantidad * precio)
  const montoIva = red(subTotal * alicuota / 100)

  // Triple IVA: desglose por alícuota (para líneas con misma alícuota se agrupa)
  const ivaPorAlicuota = {}
  ivaPorAlicuota[alicuota] = red((ivaPorAlicuota[alicuota] || 0) + montoIva)

  return {
    ...l,
    cantidad,
    precio,
    alicuotaIVA: alicuota,
    subTotal,
    montoIva,
    total: red(subTotal + montoIva),
    ivaPorAlicuota
  }
}

/**
 * Agrupa IVA por alícuota de todas las líneas (TRIPLE IVA).
 * Retorna array de { alicuota, base, iva } ordenado por alícuota.
 */
export function agruparIvaPorAlicuota(lineas) {
  const mapa = {}
  for (const l of lineas) {
    const alic = Number(l.alicuotaIVA) || 0
    if (alic === 0) continue
    const base = num(l.subTotal)
    const iva = num(l.montoIva)
    if (!mapa[alic]) mapa[alic] = { alicuota: alic, base: 0, iva: 0 }
    mapa[alic].base = red(mapa[alic].base + base)
    mapa[alic].iva = red(mapa[alic].iva + iva)
  }
  return Object.values(mapa).sort((a, b) => a.alicuota - b.alicuota)
}

export function calcularTotales(factura, tasaIGTF = 3) {
  const lineas = (factura && factura.detalles || []).map(calcularLinea)
  const subtotal = red(lineas.reduce((s, l) => s + l.subTotal, 0))
  const exento = red(lineas.filter((l) => l.alicuotaIVA === 0).reduce((s, l) => s + l.subTotal, 0))
  const baseImponible = red(subtotal - exento)
  const iva = red(lineas.reduce((s, l) => s + l.montoIva, 0))
  const fletes = Math.max(0, num(factura && factura.fletesOtrosGastos))
  const totalGeneral = red(subtotal + iva + fletes)
  const tasa = Math.max(0, num(tasaIGTF, 3))
  const igtf = factura && factura.aplicarIgtf ? red(totalGeneral * tasa / 100) : 0

  // Triple IVA: desglose por alícuota
  const ivaDesglose = agruparIvaPorAlicuota(lineas)

  return { subtotal, exento, baseImponible, iva, fletes, totalGeneral, igtf, lineas, ivaDesglose }
}

// Comprobantes con el formato del SENIAT visto en las capturas:
//   IVA  -> AAAAMM########  (ej. 20260900004134)
//   ISLR -> ##########      (ej. 0000000063)
export function generarComprobantes(fechaDeclaracion, secuencia = 1) {
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.test(fechaDeclaracion || '')
    ? fechaDeclaracion
    : new Date().toISOString().slice(0, 10)
  const anioMes = iso.slice(0, 4) + iso.slice(5, 7)
  const n = Math.max(1, Math.floor(num(secuencia, 1)))
  return {
    comprobanteIVA: `${anioMes}${String(n).padStart(8, '0')}`,
    comprobanteISLR: String(n).padStart(10, '0')
  }
}

// dd/mm/aaaa o aaaa-mm-dd -> aaaa-mm-dd (lo que pide generarComprobantes).
export function isoDeFecha(fecha) {
  const s = texto(fecha)
  const c = s.match(/^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{4})$/)
  if (c) return `${c[3]}-${c[2].padStart(2, '0')}-${c[1].padStart(2, '0')}`
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s
  return new Date().toISOString().slice(0, 10)
}

/**
 * Número de comprobante que sigue: continúa la última secuencia ya
 * usada en el Libro (AAAAMM00000001) para que Procesar y Compras
 * diarias no repitan números de comprobante.
 */
export function siguienteSecuenciaRetenciones(documentos) {
  let max = 0
  for (const d of Array.isArray(documentos) ? documentos : []) {
    const c = texto(d && d.comprobanteIVA)
    if (!/^\d{14}$/.test(c)) continue
    const n = Number(c.slice(6))
    if (Number.isFinite(n)) max = Math.max(max, n)
  }
  return max + 1
}

/**
 * Registro del Libro (OCR o edición manual) -> ficha con la forma que
 * espera calcularRetenciones. Los documentos de Procesar guardan los
 * totales "planos" (baseNacional, noGravadas, alicuotaNac) y no traen
 * `detalles`, así que las líneas se reconstruyen desde esos totales.
 */
export function facturaDeRegistroLibro(record) {
  const r = record || {}
  const base = Math.max(0, num(r.baseNacional))
  const exento = Math.max(0, num(r.noGravadas))
  const alicuota = num(r.alicuotaNac, 16) > 0 ? num(r.alicuotaNac, 16) : 16
  const detalles = []
  if (base > 0) detalles.push({ descripcion: '', cantidad: 1, precio: base, alicuotaIVA: alicuota })
  if (exento > 0) detalles.push({ descripcion: '', cantidad: 1, precio: exento, alicuotaIVA: 0 })
  const fecha = isoDeFecha(r.fecha)
  return {
    tipoDocumento: r.tipoDocumento || 'factura',
    fechaEmision: fecha,
    fechaDeclaracion: fecha,
    fechaComprobante: fecha,
    porcentajeContribucion: num(r.porcentajeContribucion, 0),
    conceptoIslr: texto(r.conceptoIslr),
    retencionesIslrManual: Array.isArray(r.retencionesIslrManual) ? r.retencionesIslrManual : [],
    detalles
  }
}

/**
 * Calcula retenciones IVA e ISLR.
 * NUEVO: Soporta Ret ISLR 1 y 2 (múltiples retenciones ISLR en una factura).
 * NUEVO: Retenciones ISLR manuales (carga de trabajadores).
 */
export function calcularRetenciones(factura, options = {}) {
  const totales = options.totales || calcularTotales(factura, options.tasaIGTF)
  const fecha = factura.fechaComprobante || factura.fechaDeclaracion || new Date().toISOString().slice(0, 10)
  const comprobantes = generarComprobantes(fecha, options.secuencia)
  
  // Para retención IVA: usa la primera alícuota > 0 encontrada (compatibilidad)
  const alicuota = totales.lineas.find((l) => l.alicuotaIVA > 0)
    ? totales.lineas.find((l) => l.alicuotaIVA > 0).alicuotaIVA
    : 16
  const pct = num(factura.porcentajeContribucion, 0)
  const retIva = red(totales.baseImponible * alicuota / 100 * pct / 100)

  const ut = Math.max(0, num(options.unidadTributaria))
  const concepto = resolverConcepto(factura.conceptoIslr, options.conceptos || [])
  const aplicable = concepto && concepto.activo !== false ? concepto : null
  
  // Ret ISLR principal (del concepto seleccionado en la factura)
  let retIslr = 0
  let detalleIslr = null
  if (aplicable && ut > 0 && totales.baseImponible >= num(aplicable.baseMinimaUt) * ut) {
    retIslr = red(Math.max(0, totales.baseImponible * num(aplicable.porcentaje) / 100 - num(aplicable.sustraendoUt) * ut))
    detalleIslr = {
      codigo: aplicable.codigo,
      codigoSeniat: codigoSeniatDe(aplicable),
      nombre: aplicable.nombre,
      porcentaje: num(aplicable.porcentaje),
      sustraendoUt: num(aplicable.sustraendoUt),
      unidadTributaria: ut,
      base: totales.baseImponible,
      monto: retIslr
    }
  }

  // NUEVO: Retenciones ISLR adicionales (Ret ISLR 2, 3, ... desde carga manual)
  const retIslrAdicionales = []
  if (Array.isArray(factura.retencionesIslrManual)) {
    for (const r of factura.retencionesIslrManual) {
      if (!r || !r.concepto || !r.base) continue
      const pctIslr = num(r.porcentaje, 0)
      const sustr = num(r.sustraendoUt, 0)
      const base = num(r.base, 0)
      const monto = red(Math.max(0, base * pctIslr / 100 - sustr * ut))
      if (monto > 0) {
        retIslrAdicionales.push({
          codigo: r.codigo || r.concepto,
          nombre: r.nombre || r.concepto,
          porcentaje: pctIslr,
          sustraendoUt: sustr,
          base,
          monto,
          manual: true
        })
      }
    }
  }

  // Total ISLR = principal + adicionales
  const retIslrTotal = red(retIslr + retIslrAdicionales.reduce((s, r) => s + r.monto, 0))

  return {
    // IVA
    retIva,
    baseIva: totales.baseImponible,
    alicuota,
    ivaDesglose: totales.ivaDesglose,           // Triple IVA
    // ISLR
    retIslr: retIslrTotal,                       // Total combinado
    retIslrPrincipal: retIslr,                   // Del concepto de la factura
    retIslrAdicionales,                          // Array de retenciones manuales
    detalleIslr,                                 // Detalle del principal
    // Comprobantes
    fechaRetencion: fecha,
    ...comprobantes,
    conceptoIslr: factura.conceptoIslr || '',
    // Para el PDF: mostrar todo combinado
    retIslrDetalleCombinado: [detalleIslr, ...retIslrAdicionales].filter(Boolean)
  }
}

/**
 * Validaciones automáticas en tiempo real (UI).
 * Retorna array de { tipo: 'error'|'warning'|'info', campo, mensaje }.
 */
export function validarFacturaCompleta(factura, parametros = {}) {
  const errores = []
  const warnings = []
  const f = factura || {}

  // Validaciones obligatorias
  if (!f.proveedorRif) errores.push({ campo: 'proveedorRif', mensaje: 'Selecciona el proveedor de la factura.' })
  else {
    const rif = validarRif(f.proveedorRif)
    if (!rif.valido) errores.push({ campo: 'proveedorRif', mensaje: rif.error })
  }
  if (!texto(f.proveedorNombre)) errores.push({ campo: 'proveedorNombre', mensaje: 'El proveedor debe tener nombre o razón social.' })
  if (!texto(f.nroFactura)) errores.push({ campo: 'nroFactura', mensaje: 'Indica el número de factura.' })
  if (!/^\d{4}-\d{2}-\d{2}$/.test(f.fechaEmision || '')) errores.push({ campo: 'fechaEmision', mensaje: 'Indica la fecha de emisión.' })
  if (!/^\d{4}-\d{2}-\d{2}$/.test(f.fechaDeclaracion || '')) errores.push({ campo: 'fechaDeclaracion', mensaje: 'Indica la fecha de declaración.' })
  if (!texto(f.codigoCuenta)) errores.push({ campo: 'codigoCuenta', mensaje: 'Selecciona la cuenta contable a imputar.' })
  if (!f.detalles || !f.detalles.length) errores.push({ campo: 'detalles', mensaje: 'Agrega al menos una línea en Detalles.' })
  if (!f.detalles?.some((d) => num(d.precio) > 0)) errores.push({ campo: 'detalles', mensaje: 'El monto de la factura debe ser mayor que cero.' })

  // Validaciones de cálculo (warnings)
  if (f.detalles?.length) {
    const totales = calcularTotales(f, parametros.tasaIGTF)
    const ret = calcularRetenciones(f, { totales, unidadTributaria: parametros.unidadTributaria, conceptos: parametros.conceptos })
    
    // Validar IVA: base imponible * alícuota debe coincidir con IVA calculado
    const ivaEsperado = red(totales.baseImponible * (ret.alicuota || 16) / 100)
    if (Math.abs(totales.iva - ivaEsperado) > 0.02) {
      warnings.push({ campo: 'iva', mensaje: `IVA calculado (${totales.iva}) difiere del esperado por alícuota principal (${ivaEsperado}). Revisa líneas con múltiples alícuotas.` })
    }

    // Validar crédito fiscal
    const creditoFiscal = f.creditoFiscalNoDeducible ? 0 : totales.iva
    if (creditoFiscal < 0) warnings.push({ campo: 'creditoFiscal', mensaje: 'Crédito fiscal negativo: revisa alícuotas y exentos.' })

    // Validar totales
    if (totales.totalGeneral <= 0) warnings.push({ campo: 'totalGeneral', mensaje: 'Total general es cero o negativo.' })

    // Validar retención IVA
    const retIvaEsperada = red(totales.baseImponible * (ret.alicuota || 16) / 100 * num(f.porcentajeContribucion, 0) / 100)
    if (Math.abs(ret.retIva - retIvaEsperada) > 0.02) {
      warnings.push({ campo: 'retIva', mensaje: `Ret. IVA (${ret.retIva}) no coincide con cálculo teórico (${retIvaEsperada}).` })
    }

    // Validar ISLR si hay concepto
    if (f.conceptoIslr && parametros.unidadTributaria > 0) {
      if (totales.baseImponible < num(ret.detalleIslr?.base || 0) * 0.9) {
        warnings.push({ campo: 'retIslr', mensaje: 'Base imponible parece baja para el concepto ISLR seleccionado.' })
      }
    }
  }

  return { errores, warnings, valido: errores.length === 0 }
}

export function validarFacturaDiaria(factura) {
  const { errores } = validarFacturaCompleta(factura)
  return errores[0]?.mensaje || ''
}

// Convierte la ficha en el registro que espera `prepararDocumento`
// de src/services/compras.js (columnas del Libro de Compras).
export function aDocumentoLibro(factura, options = {}) {
  const f = { ...facturaVacia(), ...clon(factura) }
  const totales = options.totales || calcularTotales(f, options.tasaIGTF)
  const retenciones = options.retenciones || calcularRetenciones(f, options)
  const rif = validarRif(f.proveedorRif)
  const rifMostrar = rif.valido ? formatearRif(rif.rif) : texto(f.proveedorRif)
  const tipo = TIPOS_DOCUMENTO_COMPRA.some((t) => t.value === f.tipoDocumento) ? f.tipoDocumento : 'factura'

  const notas = [
    f.comentarios,
    f.requisicion && `Requisición: ${f.requisicion}`,
    f.obras && `Obras: ${f.obras}`,
    f.docAplica && `Doc. aplica: ${f.docAplica}`,
    f.documentoDigital && `Digital: ${f.documentoDigital}`,
    f.direccionFiscal && `Dir. Fiscal: ${f.direccionFiscal}`,
    f.fechaComprobante && f.fechaComprobante !== f.fechaDeclaracion && `F. Comprobante: ${f.fechaComprobante}`
  ].filter(Boolean).join(' | ')

  // Para triple IVA: guardar desglose en payload
  const ivaDesglosePayload = totales.ivaDesglose.map(d => `${d.alicuota}%:B${d.base}|I${d.iva}`).join(';')

  return {
    uid: f.uid,
    fecha: f.fechaEmision,
    rif: rifMostrar,
    nombreRazon: texto(f.proveedorNombre),
    nroFactura: texto(f.nroFactura),
    nroControl: texto(f.nroControl),
    nroNotaDebito: tipo === 'nota_debito' ? texto(f.nroFactura) : '',
    nroNotaCredito: tipo === 'nota_credito' ? texto(f.nroFactura) : '',
    tipoDocumento: tipo,
    totalComprasIVA: tipo === 'nota_credito' ? -totales.totalGeneral : totales.totalGeneral, // NEGATIVO para NC
    noGravadas: totales.exento,
    baseNacional: totales.baseImponible,
    alicuotaNac: retenciones.alicuota,
    creditoFiscalNac: f.creditoFiscalNoDeducible ? 0 : totales.iva,
    retIVA: retenciones.retIva,
    comprobanteIVA: retenciones.comprobanteIVA,
    fechaIVA: retenciones.fechaRetencion,
    igtf: totales.igtf,
    proveedorRif: normalizarRif(f.proveedorRif),
    codigoCuenta: texto(f.codigoCuenta),
    diasCredito: 0,
    porcentajeContribucion: f.porcentajeContribucion,
    condicion: texto(f.status),
    conceptoIslr: texto(f.conceptoIslr),
    estado: 'VALIDADO',
    origen: 'manual',
    notas,
    observaciones: texto(f.observaciones),
    numExpediente: texto(f.expediente),
    numPlanilla: texto(f.nroPlanilla),
    payload: clon({
      origenModulo: 'compras_diarias',
      factura: f,
      totales,
      retenciones,
      detalles: totales.lineas,
      importacion: f.importacion === true,
      esExportacion: f.esExportacion === true,
      fechaDeclaracion: f.fechaDeclaracion,
      fechaVence: f.fechaVence,
      fechaComprobante: f.fechaComprobante,
      direccionFiscal: f.direccionFiscal,
      fletesOtrosGastos: totales.fletes,
      ivaDesglose: ivaDesglosePayload,
      retIslrAdicionales: retenciones.retIslrAdicionales
    })
  }
}