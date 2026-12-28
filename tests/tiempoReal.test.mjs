import { test } from 'node:test'
import assert from 'node:assert/strict'
import { publicarCambio, iniciarSondeo } from '../src/services/tiempoReal.js'

// Actualización viva entre pestañas/dispositivos (BroadcastChannel).
// En Node existe BroadcastChannel, así que se prueba de verdad.

const esperar = (ms) => new Promise((r) => setTimeout(r, ms))

test('publicarCambio llega a otro suscriptor', async () => {
  const recibidos = []
  const parar = iniciarSondeo((tipo) => recibidos.push(tipo), { intervaloMs: 60000 })
  try {
    publicarCambio('empresas')
    // BroadcastChannel es asíncrono: se espera hasta 1s a que llegue
    // (antes solo 20 ms y el test parpadeaba con la máquina cargada).
    for (let i = 0; i < 50 && recibidos.length === 0; i++) await esperar(20)
    assert.deepEqual(recibidos, ['empresas'])
  } finally {
    parar()
  }
})

test('tras detenerse ya no recibe cambios', async () => {
  const recibidos = []
  const parar = iniciarSondeo((tipo) => recibidos.push(tipo), { intervaloMs: 60000 })
  parar()
  publicarCambio('otra')
  await esperar(100)
  assert.deepEqual(recibidos, [])
})

test('publicarCambio sin tipo o sin función no rompe', () => {
  assert.doesNotThrow(() => publicarCambio(''))
  assert.doesNotThrow(() => publicarCambio(null))
  assert.equal(typeof iniciarSondeo(null), 'function', 'devuelve una función de parada')
})
