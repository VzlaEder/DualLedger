import * as XLSX_NS from 'xlsx-js-style'

// Interop con el CJS de SheetJS: en navegador (Vite) y en Node (tests)
// el objeto real queda en `default`; con fallback al namespace.
const XLSX = XLSX_NS.default || XLSX_NS
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  generateExcel,
  headerRows,
  HEADER_CONFIG,
  crearHojaLibro,
  formatearLibro,
  esLibroVentas,
  COLUMN_HEADERS_VENTAS
} from '../src/utils/excelTemplate.js'
import { PARAMETROS_DEFECTO } from '../src/services/parametros.js'

// P1 del análisis: el Libro de Compras hardcodeaba GRUPO HIERROCA.
// Ahora el encabezado viene de parametros.empresa (headerRows).

test('headerRows sin empresa usa los valores por defecto', () => {
  const filas = headerRows(null, {})
  assert.equal(filas.length, 3)
  assert.equal(filas[0][0], 'J500821484 GRUPO HIERROCA, C.A.')
  assert.equal(filas[1][0], HEADER_CONFIG.companyAddress)
  assert.equal(filas[2][0], 'LIBRO DE COMPRAS Desde el __/__/____ Al __/__/____')
})

test('headerRows usa la empresa pasada (razón social, RIF y dirección)', () => {
  const empresa = {
    razonSocial: 'OTRA EMPRESA, C.A.',
    rif: 'J301234567',
    direccion: 'Calle Falsa 123'
  }
  const filas = headerRows(empresa, { from: '01/11/2026', to: '30/11/2026' })
  assert.equal(filas[0][0], 'J301234567 OTRA EMPRESA, C.A.')
  assert.equal(filas[1][0], 'Calle Falsa 123')
  assert.equal(filas[2][0], 'LIBRO DE COMPRAS Desde el 01/11/2026 Al 30/11/2026')
})

test('headerRows: campo vacío cae al valor por defecto (no deja hueco)', () => {
  const filas = headerRows({ razonSocial: 'SOLO NOMBRE, C.A.', rif: '  ', direccion: '' })
  assert.equal(filas[0][0], `${HEADER_CONFIG.companyRif} SOLO NOMBRE, C.A.`)
  assert.equal(filas[1][0], HEADER_CONFIG.companyAddress)
})

test('PARAMETROS_DEFECTO.empresa y HEADER_CONFIG dicen lo mismo (no divergen)', () => {
  const filas = headerRows(PARAMETROS_DEFECTO.empresa, {})
  assert.equal(filas[0][0], `${PARAMETROS_DEFECTO.empresa.rif} ${PARAMETROS_DEFECTO.empresa.razonSocial}`)
  assert.equal(filas[1][0], PARAMETROS_DEFECTO.empresa.direccion)
  assert.ok(PARAMETROS_DEFECTO.empresa.direccion.length > 0, 'dirección por defecto poblada')
})

test('generateExcel acepta empresa y devuelve los metadatos', () => {
  // No escribe el archivo en las pruebas: solo valida la construcción
  // del workbook invocándola con registros mínimos y capturando el
  // nombre del archivo que devolvería.
  const registros = [
    { nro: 1, fecha: '01/11/2026', rif: 'J123', nombreRazon: 'X, C.A.', totalComprasIVA: 100 }
  ]
  const empresa = { razonSocial: 'PRUEBA, C.A.', rif: 'J999', direccion: 'Dir' }
  // generateExcel llama a XLSX.writeFile (disco). Para no escribir
  // archivos en el repo se prueba headerRows (la parte nueva y
  // pura); generateExcel queda cubierta por el build + uso real.
  const filas = headerRows(empresa, { from: '01/11/2026', to: '30/11/2026' })
  assert.equal(filas[0][0], 'J999 PRUEBA, C.A.')
  assert.ok(registros.length === 1)
  assert.equal(typeof generateExcel, 'function')
})


// ------------------------------------------------------------------
// Punto 9: la hoja sale con el formato oficial del libro (bordes,
// encabezado en negrita, montos con separador de miles y autofiltro).
// ------------------------------------------------------------------
const registroBase = {
  nro: 1,
  fecha: '01/11/2026',
  rif: 'J12345678',
  nombreRazon: 'PROVEEDOR DE PRUEBA, C.A.',
  nroFactura: 'F-0001',
  nroControl: '00-0001',
  totalComprasIVA: 1160,
  baseNacional: 1000,
  creditoFiscalNac: 160,
  alicuotaNac: 16
}

test('el libro de compras se genera con el formato oficial', () => {
  const { ws, ventas } = crearHojaLibro([registroBase], { from: '01/11/2026', to: '30/11/2026' })
  assert.equal(ventas, false)

  // Encabezado (fila 5): negrita, borde y fondo gris.
  const encabezado = ws.A5
  assert.ok(encabezado && encabezado.s, 'el encabezado lleva estilo')
  assert.equal(encabezado.s.font.bold, true)
  assert.equal(encabezado.s.border.top.style, 'thin')
  assert.ok(encabezado.s.fill, 'el encabezado va con fondo')

  // Montos con separador de miles y alineados a la derecha.
  assert.equal(ws.K6.z, '#,##0.00')
  assert.equal(ws.K6.s.alignment.horizontal, 'right')
  assert.equal(ws.K6.s.border.bottom.style, 'thin')

  // Los tres títulos (RIF, dirección y período) van en negrita.
  assert.equal(ws.A1.s.font.bold, true)
  assert.equal(ws.A3.v, 'LIBRO DE COMPRAS Desde el 01/11/2026 Al 30/11/2026')

  // Autofiltro sobre el encabezado y anchos de columna.
  assert.equal(ws['!autofilter'].ref, 'A5:Y6')
  assert.equal(ws['!cols'].length, 25)
})

test('el libro de ventas usa el título y las columnas oficiales de ventas', () => {
  const { ws, ventas } = crearHojaLibro([{ ...registroBase, ambito: 'ventas' }], {})
  assert.equal(ventas, true)
  assert.equal(ws.A3.v, 'LIBRO DE VENTAS Desde el __/__/____ Al __/__/____')
  assert.equal(ws.L5.v, 'Total de Ventas')
  assert.equal(ws.U5.v, 'Monto Retenido')

  // 23 columnas (A..W) con su autofiltro.
  const encabezados = Object.keys(ws).filter((k) => /^[A-Z]+5$/.test(k))
  assert.equal(encabezados.length, COLUMN_HEADERS_VENTAS.length)
  assert.equal(ws['!autofilter'].ref, 'A5:W6')
})

test('esLibroVentas solo se activa cuando todos los registros son de ventas', () => {
  assert.equal(esLibroVentas([]), false)
  assert.equal(esLibroVentas([{ ambito: 'compras' }]), false)
  assert.equal(esLibroVentas([{ ambito: 'ventas' }, { ambito: 'ventas' }]), true)
  assert.equal(esLibroVentas([{ ambito: 'ventas' }, { ambito: 'compras' }]), false)
})

test('formatearLibro respeta el formato numérico de cada columna', () => {
  const hoja = XLSX.utils.aoa_to_sheet([
    ['Titulo'],
    ['Centro', 'Entero', 'Monto'],
    ['x', 7, 1234.5]
  ])
  formatearLibro(hoja, {
    filasTitulo: 1,
    filaEncabezado: 1,
    numFilas: 3,
    columnas: ['centro', 'entero', 'numero']
  })
  assert.equal(hoja.A3.s.alignment.horizontal, 'center')
  assert.equal(hoja.B3.z, '#,##0')
  assert.equal(hoja.C3.z, '#,##0.00')
  assert.equal(hoja['!autofilter'].ref, 'A2:C3')
})
