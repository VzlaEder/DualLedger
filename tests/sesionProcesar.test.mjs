import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  CLAVE_SESION_PROCESAR,
  serializarSesion,
  deserializarSesion
} from '../src/utils/sesionProcesar.js'

// La sesión de procesamiento sobrevive a irse de la pantalla y volver.

test('serializarSesion omite las miniaturas (object URLs no persistentes)', () => {
  const raw = serializarSesion([
    { uid: 'a', rif: 'J1', miniatura: 'blob:http://x/1' },
    { uid: 'b', rif: 'J2' }
  ])
  const lista = JSON.parse(raw)
  assert.deepEqual(lista, [
    { uid: 'a', rif: 'J1' },
    { uid: 'b', rif: 'J2' }
  ])
})

test('serializarSesion soporta listas vacías o basura', () => {
  assert.equal(serializarSesion([]), '[]')
  assert.equal(serializarSesion(null), '[]')
  assert.equal(JSON.parse(serializarSesion([null, 3])).length, 2)
})

test('deserializarSesion devuelve solo registros válidos', () => {
  const raw = JSON.stringify([{ uid: 'a', rif: 'J1' }, null, {}, { sin: 'uid' }, 'x'])
  assert.deepEqual(deserializarSesion(raw), [{ uid: 'a', rif: 'J1' }])
})

test('deserializarSesion tolera dato corrupto o vacío', () => {
  assert.deepEqual(deserializarSesion('{no es json'), [])
  assert.deepEqual(deserializarSesion(''), [])
  assert.deepEqual(deserializarSesion('{"a":1}'), [])
  assert.deepEqual(deserializarSesion(null), [])
})

test('ida y vuelta: misma lista (sin miniatura)', () => {
  const original = [
    { uid: 'a', rif: 'J1', totalComprasIVA: 1160, miniatura: 'blob:x' },
    { uid: 'b', rif: 'J2' }
  ]
  const vuelta = deserializarSesion(serializarSesion(original))
  assert.deepEqual(vuelta, [
    { uid: 'a', rif: 'J1', totalComprasIVA: 1160 },
    { uid: 'b', rif: 'J2' }
  ])
  assert.equal(CLAVE_SESION_PROCESAR, 'dualledger:procesarSesion')
})
