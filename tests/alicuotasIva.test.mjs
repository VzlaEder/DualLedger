import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  ALICUOTAS_SEED,
  alicuotaPorValor,
  alicuotasVigentes,
  etiquetaIva,
  opcionesIvaTexto,
  valoresIva,
  vigenteEn
} from '../src/services/alicuotasIva.js'

// ------------------------------------------------------------
// H-1 · Alícuotas con vigencia fechativa
// ------------------------------------------------------------

test('el catálogo tiene A=16, B=8 y C=31 con C inactiva (H-1b)', () => {
  assert.deepEqual(ALICUOTAS_SEED.map((a) => [a.tipo, a.valor, a.activa]), [
    ['A', 16, true],
    ['B', 8, true],
    ['C', 31, false]
  ])
  assert.equal(ALICUOTAS_SEED[0].desde, '2009-03-14')
  assert.equal(ALICUOTAS_SEED[2].desde, '2025-08-05')
})

test('vigenteEn respeta desde/hasta y las fechas abiertas', () => {
  const a = { desde: '2009-03-14', hasta: null, activa: true }
  assert.equal(vigenteEn(a, '2009-03-13'), false) // un día antes
  assert.equal(vigenteEn(a, '2009-03-14'), true) // `desde` es inclusivo
  assert.equal(vigenteEn(a, '2026-12-13'), true) // sin `hasta` sigue vigente

  const conTope = { desde: '2020-01-01', hasta: '2021-01-01', activa: true }
  assert.equal(vigenteEn(conTope, '2020-12-31'), true)
  assert.equal(vigenteEn(conTope, '2021-01-01'), false) // `hasta` es exclusivo
  assert.equal(vigenteEn(null, '2026-01-01'), false)
})

test('alicuotasVigentes excluye las inactivas y ordena por valor', () => {
  const hoy = '2026-12-13'
  const valores = alicuotasVigentes(ALICUOTAS_SEED, hoy).map((a) => a.valor)
  // La C (31%) está inactiva: no se ofrece hasta que se confirme.
  assert.deepEqual(valores, [8, 16])
  // Si el contador la activa, aparece (orden ascendente).
  const conC = ALICUOTAS_SEED.map((a) => (a.tipo === 'C' ? { ...a, activa: true } : a))
  assert.deepEqual(alicuotasVigentes(conC, hoy).map((a) => a.valor), [8, 16, 31])
})

test('una alícuota fuera de su vigencia no se ofrece', () => {
  const futura = [{ tipo: 'D', valor: 10, desde: '2030-01-01', hasta: null, activa: true }]
  assert.deepEqual(alicuotasVigentes(futura, '2026-12-13'), [])
  assert.deepEqual(alicuotasVigentes(futura, '2030-01-01').map((a) => a.valor), [10])
})

test('valoresIva siempre empieza en 0 (exento)', () => {
  assert.deepEqual(valoresIva(ALICUOTAS_SEED, '2026-12-13'), [0, 8, 16])
})

test('opcionesIvaTexto para la ficha de artículo incluye 31% solo si está activa', () => {
  assert.deepEqual(opcionesIvaTexto(ALICUOTAS_SEED, '2026-12-13'), ['No aplica', 'Exento', '8%', '16%'])
  const conC = ALICUOTAS_SEED.map((a) => (a.tipo === 'C' ? { ...a, activa: true } : a))
  assert.deepEqual(opcionesIvaTexto(conC, '2026-12-13'), ['No aplica', 'Exento', '8%', '16%', '31%'])
})

test('etiquetaIva convierte el valor numérico en texto', () => {
  assert.equal(etiquetaIva(16), '16%')
  assert.equal(etiquetaIva(8), '8%')
  assert.equal(etiquetaIva(7.5), '7.5%')
  assert.equal(etiquetaIva('x'), '')
})

test('alicuotaPorValor devuelve la fila vigente (16 → A)', () => {
  const a = alicuotaPorValor(ALICUOTAS_SEED, 16, '2026-12-13')
  assert.equal(a.tipo, 'A')
  assert.equal(a.valor, 16)
  // 31 no se ofrece: la C está inactiva.
  assert.equal(alicuotaPorValor(ALICUOTAS_SEED, 31, '2026-12-13'), null)
})

test('normalizarArticulo acepta el 31% del catálogo completo', async () => {
  const { normalizarArticulo } = await import('../src/services/articulos.js')
  assert.equal(normalizarArticulo({ iva: '31%' }).iva, '31%')
  assert.equal(normalizarArticulo({ iva: '99%' }).iva, 'No aplica')
})
