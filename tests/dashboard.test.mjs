import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  mesDe,
  ultimosMeses,
  construirGraficos,
  kpisDeResumen
} from '../src/utils/dashboard.js'

test('mesDe acepta DD/MM/AAAA e ISO, y descarta fechas inválidas', () => {
  assert.equal(mesDe('05/12/2026'), '2026-12')
  assert.equal(mesDe('20-11-2026'), '2026-11')
  assert.equal(mesDe('2026-10-01'), '2026-10')
  assert.equal(mesDe(''), '')
  assert.equal(mesDe('no fecha'), '')
})

test('ultimosMeses termina en el mes actual', () => {
  const meses = ultimosMeses(new Date(2026, 11, 15))
  assert.equal(meses.length, 6)
  assert.deepEqual(meses[5], { clave: '2026-12', label: 'Dic' })
  assert.deepEqual(meses[4], { clave: '2026-11', label: 'Nov' })
  assert.equal(meses[0].clave, '2026-07')
})

test('construirGraficos usa solo documentos de los ultimos 6 meses', () => {
  const ahora = new Date(2026, 11, 15)
  const docs = [
    { fecha: '05/12/2026', tipoDocumento: 'factura', totalComprasIVA: 116, retIVA: 17.4 },
    { fecha: '20/11/2026', tipoDocumento: 'nota_credito', totalComprasIVA: -50, retIVA: 0 },
    { fecha: '01/01/2020', tipoDocumento: 'reporte_z', totalComprasIVA: 999, retIVA: 1 }
  ]
  const g = construirGraficos(docs, ahora)
  assert.equal(g.barCompras[5], 1)
  assert.equal(g.barCompras[4], 1)
  assert.equal(g.barCompras.reduce((a, b) => a + b, 0), 2)
  assert.equal(g.lineValues[5], 116)
  assert.equal(g.lineValues[4], -50)
  assert.equal(g.barRetenciones[5], 17.4)
  assert.deepEqual(g.donutData, [
    { label: 'Facturas', count: 1 },
    { label: 'Notas de crédito', count: 1 },
    { label: 'Reportes Z', count: 1 }
  ])
  assert.equal(g.barMonths.length, 6)
  assert.equal(g.lineMonths.length, 6)
})

test('construirGraficos sin documentos devuelve series en cero', () => {
  const g = construirGraficos([], new Date(2026, 11, 15))
  assert.deepEqual(g.barCompras, [0, 0, 0, 0, 0, 0])
  assert.deepEqual(g.lineValues, [0, 0, 0, 0, 0, 0])
  assert.deepEqual(g.donutData, [])
})

test('kpisDeResumen prefiere el resumen de la API', () => {
  const k = kpisDeResumen(
    { documentos: 7, totalComprasIVA: 1000, creditoFiscalNac: 120, creditoFiscalImp: 30, proveedores: 4 },
    [],
    (v) => `Bs ${v}`
  )
  assert.equal(k[0].value, '7')
  assert.equal(k[1].value, 'Bs 150')
  assert.equal(k[2].value, 'Bs 1000')
  assert.equal(k[3].value, '4')
})

test('kpisDeResumen deriva los valores de documentos locales', () => {
  const docs = [
    { rif: 'J500821484', totalComprasIVA: 116, creditoFiscalNac: 16 },
    { rif: 'V12345678', totalComprasIVA: 232, creditoFiscalNac: 32 },
    { rif: 'J500821484', totalComprasIVA: 50, creditoFiscalNac: 0 }
  ]
  const k = kpisDeResumen(null, docs, String)
  assert.equal(k[0].value, '3')
  assert.equal(k[1].value, '48')
  assert.equal(k[2].value, '398')
  assert.equal(k[3].value, '2', 'rif duplicado cuenta una vez')
})
