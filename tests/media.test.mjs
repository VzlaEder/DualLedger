import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  MAX_PIXELES_OCR,
  MAX_PAGINAS_PDF,
  escalaParaDimensiones,
  paginasAProcesar
} from '../src/utils/media.js'

// Guardas de memoria al procesar imágenes y PDFs.

test('escalaParaDimensiones: imágenes normales usan la escala completa (3)', () => {
  assert.equal(escalaParaDimensiones(800, 600), 3)
  assert.equal(escalaParaDimensiones(1200, 1000), 3)
  // Justo en el límite de píxeles del presupuesto.
  assert.equal(escalaParaDimensiones(1600, 1100), 3)
})

test('escalaParaDimensiones: una foto enorme se reduce para no agotar la memoria', () => {
  const escala = escalaParaDimensiones(4000, 3000)
  assert.ok(escala < 3, 'no escala ×3 una foto de 12 Mpx')
  assert.ok(escala >= 1, 'nunca por debajo del original')
  const px = 4000 * 3000 * escala * escala
  assert.ok(px <= MAX_PIXELES_OCR + 1, `píxeles resultantes ${Math.round(px)}`)
  // Aun así conserva más resolución que el original.
  assert.ok(escala > 1)
})

test('escalaParaDimensiones: una imagen gigante nunca baja de 1', () => {
  assert.equal(escalaParaDimensiones(20000, 20000), 1)
})

test('escalaParaDimensiones: dimensiones inválidas devuelven la escala deseada', () => {
  assert.equal(escalaParaDimensiones(0, 0), 3)
  assert.equal(escalaParaDimensiones(undefined, undefined), 3)
})

test('paginasAProcesar: hasta el máximo se procesa todo', () => {
  assert.equal(paginasAProcesar(1), 1)
  assert.equal(paginasAProcesar(10), 10)
  assert.equal(paginasAProcesar(MAX_PAGINAS_PDF), MAX_PAGINAS_PDF)
})

test('paginasAProcesar: un PDF enorme avisa en vez de tumbar la app', () => {
  assert.throws(() => paginasAProcesar(MAX_PAGINAS_PDF + 1), /máximo/i)
  assert.throws(() => paginasAProcesar(500), /500 páginas/)
})

test('paginasAProcesar: valores basura no rompen', () => {
  assert.equal(paginasAProcesar(undefined), 0)
  assert.equal(paginasAProcesar('7'), 7)
})
