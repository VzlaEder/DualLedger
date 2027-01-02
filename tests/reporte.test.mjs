import { test } from 'node:test'
import assert from 'node:assert/strict'
import { dinero, porcentaje, fechaMostrar } from '../src/utils/reporte.js'

// Formato compartido de las vistas (punto 10): los montos en pantalla
// llevan separador de miles y coma decimal es-VE; los porcentajes no
// arrastran ceros sobrantes.

test('dinero: separador de miles y dos decimales (es-VE)', () => {
  assert.equal(dinero(426807), '426.807,00')
  assert.equal(dinero('1000000.5'), '1.000.000,50')
  assert.equal(dinero(0), '0,00')
  assert.equal(dinero(null), '0,00')
  assert.equal(dinero('abc'), '0,00')
})

test('dinero: negativos con el signo delante', () => {
  assert.equal(dinero(-1500), '-1.500,00')
})

test('porcentaje: sin ceros sobrantes y coma decimal', () => {
  assert.equal(porcentaje(75), '75')
  assert.equal(porcentaje('16.6666667'), '16,67')
  assert.equal(porcentaje(0), '0')
  assert.equal(porcentaje('x'), '0')
})

test('fechaMostrar: ISO a dd/mm/aaaa y defecto', () => {
  assert.equal(fechaMostrar('2026-12-29'), '29/12/2026')
  assert.equal(fechaMostrar(''), '—')
  assert.equal(fechaMostrar(null), '—')
})
