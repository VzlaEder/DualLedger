import { test } from 'node:test'
import assert from 'node:assert/strict'
import { quitarImagen, sinImagen, imagenCompacta } from '../src/utils/imagen.js'

// Punto 13: la imagen del documento se guarda solo en IndexedDB y
// no viaja a la API ni a la cola de sincronización.

test('sinImagen quita solo la imagen y no toca el original', () => {
  const doc = { uid: 'a', rif: 'J1', imagen: 'data:image/jpeg;base64,xx' }
  const limpio = sinImagen(doc)
  assert.deepEqual(limpio, { uid: 'a', rif: 'J1' })
  assert.equal(doc.imagen, 'data:image/jpeg;base64,xx')
})

test('sinImagen respeta valores no-objeto', () => {
  assert.equal(sinImagen(null), null)
  assert.equal(sinImagen('x'), 'x')
  assert.equal(sinImagen(undefined), undefined)
})

test('quitarImagen limpia la lista entera sin mutarla', () => {
  const lista = [
    { uid: 'a', imagen: 'data:1' },
    { uid: 'b' },
    null
  ]
  const salida = quitarImagen(lista)
  assert.deepEqual(salida, [{ uid: 'a' }, { uid: 'b' }, null])
  assert.equal(lista[0].imagen, 'data:1')
  assert.deepEqual(quitarImagen(null), [])
})

test('imagenCompacta devuelve vacío sin origen', async () => {
  assert.equal(await imagenCompacta(''), '')
  assert.equal(await imagenCompacta(null), '')
})

test('imagenCompacta devuelve vacío si la imagen no se puede cargar', async () => {
  // Sin navegador (node) no hay Image ni canvas: en lugar de fallar
  // el guardado, el documento se guarda sin imagen.
  assert.equal(await imagenCompacta('http://localhost/archivo.png'), '')
})
