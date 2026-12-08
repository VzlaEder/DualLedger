import { test } from 'node:test'
import assert from 'node:assert/strict'
import { documentosNoConfirmados, TIPO_SYNC_COMPRAS } from '../src/services/compras.js'

// Los documentos rechazados por la API (o no incluidos en la
// respuesta) deben volver a la cola; si no, se pierden en local.

const locales = [
  { uid: 'A', total: 100 },
  { uid: 'B', total: 200 },
  { uid: 'C', total: 300 }
]

test('documentosNoConfirmados: solo devuelve los que la API no confirmó', () => {
  const res = {
    guardados: 2,
    documentos: [{ uid: 'A' }, { uid: 'B' }],
    errores: [{ uid: 'C', error: 'conflicto' }]
  }
  const pendientes = documentosNoConfirmados(res, locales)
  assert.deepEqual(pendientes.map((d) => d.uid), ['C'])
  assert.equal(TIPO_SYNC_COMPRAS, 'compras_documento')
})

test('documentosNoConfirmados: un error con uid confirmado no se reencola', () => {
  const res = {
    documentos: [{ uid: 'A' }],
    errores: [{ uid: 'A', error: 'duplicado' }, { uid: 'B', error: 'fallo' }]
  }
  assert.deepEqual(
    documentosNoConfirmados(res, locales).map((d) => d.uid),
    ['B', 'C']
  )
})

test('documentosNoConfirmados: sin respuesta, todo vuelve a la cola', () => {
  assert.deepEqual(documentosNoConfirmados(null, locales).map((d) => d.uid), ['A', 'B', 'C'])
  assert.deepEqual(documentosNoConfirmados({}, locales).map((d) => d.uid), ['A', 'B', 'C'])
})

test('documentosNoConfirmados: ignora documentos sin uid', () => {
  const res = { documentos: [{ uid: 'A' }], errores: [] }
  const conBasura = [...locales, { total: 1 }, null]
  assert.deepEqual(documentosNoConfirmados(res, conBasura).map((d) => d.uid), ['B', 'C'])
})
