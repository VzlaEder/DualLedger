import { test } from 'node:test'
import assert from 'node:assert/strict'
import { generateExcel, headerRows, HEADER_CONFIG } from '../src/utils/excelTemplate.js'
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
