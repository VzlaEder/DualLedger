import * as XLSX_NS from 'xlsx-js-style'

// Interop con el CJS de SheetJS: en navegador (Vite) y en Node (tests)
// el objeto real queda en `default`; con fallback al namespace.
const XLSX = XLSX_NS.default || XLSX_NS
import { tipoTransaccionDel } from './tipoTransaccion.js'

// Cabecera por defecto del Libro de Compras. La fuente de verdad
// es PARAMETROS_DEFECTO.empresa (services/parametros.js); aquí
// queda como respaldo para llamadas sin empresa. (P1 del análisis:
// antes la empresa venía SIEMPRE hardcodeada como GRUPO HIERROCA.)
const HEADER_CONFIG = {
  companyName: 'GRUPO HIERROCA, C.A.',
  companyRif: 'J500821484',
  companyAddress: 'Av 2 San Juan, entre calle 4 y 3 local nro s/n sector frente al teatro municipal Municipio Carache Edo Trujillo',
  title: 'LIBRO DE COMPRAS'
}

const COLUMN_HEADERS = [
  'Nro.',
  'Fecha',
  'Rif',
  'Nombre o Razon Social',
  'Nro. Factura',
  'Nro. Control',
  'Nro. Nota de Debito',
  'Nro. Nota de Credito',
  'Tipo de Transaccion',
  'Nro. Factura Afectada',
  'Total de Compras Incluyendo IVA',
  'No Gravadas',
  'Base Imponible Nac.',
  'Alicuota Nac.',
  'Credito Fiscal Nac.',
  'Base Imponible Imp.',
  'Alicuota Imp.',
  'Credito Fiscal Imp.',
  'Numero Expediente Import.',
  'Numero Planilla Import.',
  'Fecha Planilla Import.',
  'Ret IVA',
  'Comprobante IVA',
  'Fecha IVA',
  '(3%) IGTF'
]

// Columnas oficiales del Libro de Ventas (mismo modelo SENIAT que el
// de Compras: el cliente entrega el formato ya diseñado y el sistema
// solo monta la información). "Guias de Traslado" aún no tiene campo
// en el registro y sale vacía.
const COLUMN_HEADERS_VENTAS = [
  'Nro.',
  'Fecha',
  'RIF / CI',
  'Nombre o Razón Social',
  'Nro. Factura',
  'Nro. Control',
  'Nro. Nota de Debito',
  'Nro. Nota de Credito',
  'Guias de Traslado',
  'Tipo de TXN',
  'Nro. Factura Afectada',
  'Total de Ventas',
  'Ventas No Gravadas',
  '(3%) IGTF',
  'Base Contribuyentes',
  'Alicuota Contrib.',
  'Impto. Contribuyentes',
  'Base No Contribuyentes',
  'Alicuota No Contrib.',
  'Impto. No Contribuyentes',
  'Monto Retenido',
  'Comprobante Ret IVA',
  'Fecha Ret IVA'
]

// Formato de cada columna: alineación + formato numérico. Los montos
// salen con separador de miles y dos decimales (#,##0.00), como pide
// el formato oficial; hoy se exportaban como número crudo.
const FORMATOS = {
  texto: { alignment: { horizontal: 'left', vertical: 'center' } },
  centro: { alignment: { horizontal: 'center', vertical: 'center' } },
  entero: { alignment: { horizontal: 'center', vertical: 'center' }, z: '#,##0' },
  numero: { alignment: { horizontal: 'right', vertical: 'center' }, z: '#,##0.00' },
  decimal: { alignment: { horizontal: 'right', vertical: 'center' }, z: '#,##0.00' },
  fecha: { alignment: { horizontal: 'center', vertical: 'center' }, z: 'dd/mm/yyyy' }
}

const TIPOS_COMPRAS = [
  'entero', 'fecha', 'centro', 'texto', 'centro', 'centro', 'centro', 'centro',
  'centro', 'centro', 'numero', 'numero', 'numero', 'decimal', 'numero',
  'numero', 'decimal', 'numero', 'centro', 'centro', 'fecha', 'numero',
  'centro', 'fecha', 'numero'
]

const TIPOS_VENTAS = [
  'entero', 'fecha', 'centro', 'texto', 'centro', 'centro', 'centro', 'centro',
  'centro', 'centro', 'centro', 'numero', 'numero', 'numero', 'numero',
  'decimal', 'numero', 'numero', 'decimal', 'numero', 'numero', 'centro', 'fecha'
]

const ANCHOS_COMPRAS = [
  { wch: 6 }, { wch: 12 }, { wch: 16 }, { wch: 35 }, { wch: 14 },
  { wch: 14 }, { wch: 14 }, { wch: 14 }, { wch: 14 }, { wch: 16 },
  { wch: 22 }, { wch: 14 }, { wch: 18 }, { wch: 10 }, { wch: 16 },
  { wch: 18 }, { wch: 10 }, { wch: 16 }, { wch: 18 }, { wch: 18 },
  { wch: 16 }, { wch: 10 }, { wch: 16 }, { wch: 12 }, { wch: 10 }
]

const ANCHOS_VENTAS = [
  { wch: 6 }, { wch: 12 }, { wch: 16 }, { wch: 35 }, { wch: 14 },
  { wch: 14 }, { wch: 14 }, { wch: 14 }, { wch: 16 }, { wch: 14 },
  { wch: 18 }, { wch: 16 }, { wch: 16 }, { wch: 10 }, { wch: 16 },
  { wch: 12 }, { wch: 16 }, { wch: 18 }, { wch: 14 }, { wch: 18 },
  { wch: 16 }, { wch: 18 }, { wch: 12 }
]

// ------------------------------------------------------------------
// Formato oficial de la hoja (SENIAT)
// ------------------------------------------------------------------
const BORDE_DELGADO = { style: 'thin', color: { rgb: 'FF000000' } }
const BORDES = {
  top: BORDE_DELGADO,
  bottom: BORDE_DELGADO,
  left: BORDE_DELGADO,
  right: BORDE_DELGADO
}
const RELLENO_ENCABEZADO = { patternType: 'solid', fgColor: { rgb: 'FFD9D9D9' } }

/** Letra de columna de Excel para un índice 0-based (0 -> A, 27 -> AA). */
function letraColumna(indice) {
  let n = indice + 1
  let letra = ''
  while (n > 0) {
    const resto = (n - 1) % 26
    letra = String.fromCharCode(65 + resto) + letra
    n = Math.floor((n - 1) / 26)
  }
  return letra
}

/**
 * Aplica el formato del libro oficial a una hoja ya construida con
 * aoa_to_sheet: bordes en toda la tabla, encabezados en negrita y
 * centrados con fondo gris, montos con separador de miles, altos de
 * fila y autofiltro.
 *
 * @param {object} ws hoja de trabajo
 * @param {object} opciones
 * @param {number} opciones.filasTitulo    filas de título (empresa/dirección/período), sin borde
 * @param {number} opciones.filaEncabezado índice (0-based) de la fila de encabezados
 * @param {number} opciones.numFilas       total de filas usadas en la hoja
 * @param {string[]} opciones.columnas     tipo de formato por columna
 * @param {boolean} [opciones.filtro]      agrega autofiltro (por defecto true)
 * @returns {object} la misma hoja, formateada
 */
export function formatearLibro(ws, { filasTitulo = 0, filaEncabezado, numFilas, columnas, filtro = true }) {
  const numCols = columnas.length
  const ultimaLetra = letraColumna(numCols - 1)

  // 1) Títulos: RIF + razón social, dirección y período. Negrita y
  //    centrados, igual que el formato oficial (sin borde).
  for (let r = 0; r < filasTitulo; r++) {
    const ref = `A${r + 1}`
    const celda = ws[ref] || (ws[ref] = { t: 's', v: '' })
    celda.s = {
      font: { name: 'Arial', sz: 10, bold: true },
      alignment: { horizontal: 'center', vertical: 'center' }
    }
  }

  // 2) Encabezado de columnas: negrita, centrado, con salto de línea,
  //    fondo gris y borde. Es la fila que se toma para el autofiltro.
  for (let c = 0; c < numCols; c++) {
    const ref = `${letraColumna(c)}${filaEncabezado + 1}`
    const celda = ws[ref] || (ws[ref] = { t: 's', v: '' })
    celda.s = {
      font: { name: 'Arial', sz: 8, bold: true },
      fill: RELLENO_ENCABEZADO,
      alignment: { horizontal: 'center', vertical: 'center', wrapText: true },
      border: BORDES
    }
  }

  // 3) Datos: borde en todas las celdas y formato numérico por
  //    columna (separador de miles, alineación a la derecha).
  for (let r = filaEncabezado + 1; r < numFilas; r++) {
    for (let c = 0; c < numCols; c++) {
      const ref = `${letraColumna(c)}${r + 1}`
      const formato = FORMATOS[columnas[c]] || FORMATOS.texto
      const celda = ws[ref] || (ws[ref] = { t: 'z' })
      celda.s = {
        font: { name: 'Arial', sz: 8 },
        alignment: formato.alignment,
        border: BORDES
      }
      if (formato.z) celda.z = formato.z
    }
  }

  // 4) Altos de fila: el encabezado es más alto porque va con salto
  //    de línea, como en el formato oficial.
  const altos = []
  for (let r = 0; r < numFilas; r++) altos[r] = { hpt: r === filaEncabezado ? 44 : 14 }
  ws['!rows'] = altos

  // 5) Autofiltro sobre el encabezado (Excel lo ofrece al abrir).
  if (filtro) {
    ws['!autofilter'] = {
      ref: `A${filaEncabezado + 1}:${ultimaLetra}${numFilas}`
    }
  }

  return ws
}

// Filas de encabezado del Libro de Compras:
//   1) RIF + razón social de la empresa (desde parámetros)
//   2) Dirección fiscal
//   3) Título con el rango de fechas del reporte
// Función pura y testeable: la comparte generateExcel.
export function headerRows(empresa, dateRange = {}, titulo = HEADER_CONFIG.title) {
  const e = empresa || {}
  const rif = String(e.rif || '').trim() || HEADER_CONFIG.companyRif
  const nombre = String(e.razonSocial || '').trim() || HEADER_CONFIG.companyName
  const direccion = String(e.direccion || '').trim() || HEADER_CONFIG.companyAddress
  return [
    [`${rif} ${nombre}`],
    [direccion],
    [`${titulo} Desde el ${dateRange.from || '__/__/____'} Al ${dateRange.to || '__/__/____'}`]
  ]
}

/** true cuando todos los registros son del ámbito de ventas. */
export function esLibroVentas(records) {
  return Array.isArray(records) && records.length > 0 && records.every((r) => r && r.ambito === 'ventas')
}

// Fila de datos del Libro de Compras (25 columnas).
function filaCompras(r, i) {
  // El Libro de Compras oficial no tiene una 3.ª columna de IVA: la
  // alícuota adicional se suma a la base y al crédito fiscal
  // nacionales para que los componentes cuadren con el total.
  const baseAdic = Number(r.baseAdicional) || 0
  const cfAdic = Number(r.creditoFiscalAdic) || 0
  return [
    r.nro || (i + 1),
    r.fecha || '',
    r.rif || '',
    r.nombreRazon || '',
    r.nroFactura || '',
    r.nroControl || '',
    r.nroNotaDebito || '',
    r.nroNotaCredito || '',
    tipoTransaccionDel(r),
    r.nroFacturaAfectada || '',
    r.totalComprasIVA || 0,
    r.noGravadas || 0,
    (Number(r.baseNacional) || 0) + baseAdic,
    r.alicuotaNac || 16,
    (Number(r.creditoFiscalNac) || 0) + cfAdic,
    r.baseImportacion || 0,
    r.alicuotaImp || 16,
    r.creditoFiscalImp || 0,
    r.numExpediente || '',
    r.numPlanilla || '',
    r.fechaPlanilla || '',
    r.retIVA || 0,
    r.comprobanteIVA || '',
    r.fechaIVA || '',
    r.igtf || 0
  ]
}

// Fila de datos del Libro de Ventas (23 columnas). Mismos campos que
// el de Compras leídos como venta: el total va a "Total de Ventas" y
// el IVA calculado a "Impto. Contribuyentes".
function filaVentas(r, i) {
  const baseAdic = Number(r.baseAdicional) || 0
  const cfAdic = Number(r.creditoFiscalAdic) || 0
  return [
    r.nro || (i + 1),
    r.fecha || '',
    r.rif || '',
    r.nombreRazon || '',
    r.nroFactura || '',
    r.nroControl || '',
    r.nroNotaDebito || '',
    r.nroNotaCredito || '',
    r.guiasTraslado || '',
    tipoTransaccionDel(r),
    r.nroFacturaAfectada || '',
    r.totalComprasIVA || 0,
    r.noGravadas || 0,
    r.igtf || 0,
    (Number(r.baseNacional) || 0) + baseAdic,
    r.alicuotaNac || 16,
    (Number(r.creditoFiscalNac) || 0) + cfAdic,
    r.baseImportacion || 0,
    r.alicuotaImp || 16,
    r.creditoFiscalImp || 0,
    r.retIVA || 0,
    r.comprobanteIVA || '',
    r.fechaIVA || ''
  ]
}

/**
 * Construye la hoja del libro (Compras o Ventas) ya con el formato
 * oficial aplicado. Es pura: no escribe archivos, por eso la cubren
 * las pruebas; generateExcel solo la pasa a disco.
 */
export function crearHojaLibro(records, dateRange = {}, empresa = null) {
  const ventas = esLibroVentas(records)
  const columnas = ventas ? COLUMN_HEADERS_VENTAS : COLUMN_HEADERS
  const tipos = ventas ? TIPOS_VENTAS : TIPOS_COMPRAS
  const titulo = ventas ? 'LIBRO DE VENTAS' : HEADER_CONFIG.title
  const armarFila = ventas ? filaVentas : filaCompras

  const wsData = []

  wsData.push(...headerRows(empresa, dateRange, titulo))
  wsData.push([])
  wsData.push(columnas)

  records.forEach((r, i) => wsData.push(armarFila(r, i)))

  const ws = XLSX.utils.aoa_to_sheet(wsData)

  ws['!cols'] = ventas ? ANCHOS_VENTAS : ANCHOS_COMPRAS

  ws['!merges'] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: columnas.length - 1 } },
    { s: { r: 1, c: 0 }, e: { r: 1, c: columnas.length - 1 } },
    { s: { r: 2, c: 0 }, e: { r: 2, c: columnas.length - 1 } }
  ]

  // Formato oficial: bordes, negritas, montos con separador de miles
  // y autofiltro. Fila 5 (índice 4) = encabezados; antes van las tres
  // filas de título y una en blanco.
  formatearLibro(ws, {
    filasTitulo: 3,
    filaEncabezado: 4,
    numFilas: wsData.length,
    columnas: tipos
  })

  return { ws, ventas, numFilas: wsData.length }
}

// empresa: PARAMETROS_DEFECTO.empresa (services/parametros.js):
// { razonSocial, rif, direccion, ... }. Si no se pasa, usa los
// valores por defecto de HEADER_CONFIG.
export function generateExcel(records, dateRange = {}, empresa = null) {
  const wb = XLSX.utils.book_new()
  const { ws, ventas } = crearHojaLibro(records, dateRange, empresa)

  XLSX.utils.book_append_sheet(wb, ws, 'Sheet1')

  const now = new Date()
  const dateStr = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`
  const fileName = `Libro_${ventas ? 'Ventas' : 'Compras'}_${dateStr}_${now.getTime()}.xlsx`

  XLSX.writeFile(wb, fileName)

  return {
    fileName,
    recordCount: records.length,
    generatedAt: now.toISOString()
  }
}

export { COLUMN_HEADERS, COLUMN_HEADERS_VENTAS, HEADER_CONFIG }
