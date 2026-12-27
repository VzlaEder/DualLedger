// ============================================================
// DualLedger FRONT - Reglas de contraseñas (usuarios)
// ============================================================
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  PASSWORD_MIN,
  PASSWORD_MAX,
  validarPasswordNueva,
  validarCambioPassword
} from '../src/utils/usuarios.js'

test('validarPasswordNueva: acepta claves de 8 a 72 caracteres', () => {
  assert.equal(validarPasswordNueva('12345678'), '')
  assert.equal(validarPasswordNueva('clave-segura-2026'), '')
  assert.equal(validarPasswordNueva('a'.repeat(PASSWORD_MAX)), '')
  assert.equal(PASSWORD_MIN, 8)
  assert.equal(PASSWORD_MAX, 72)
})

test('validarPasswordNueva: rechaza vacía, corta o demasiado larga', () => {
  assert.match(validarPasswordNueva(''), /vacía/)
  assert.match(validarPasswordNueva(null), /vacía/)
  assert.match(validarPasswordNueva(undefined), /vacía/)
  assert.match(validarPasswordNueva(12345678), /vacía/, 'no-string cuenta como vacía')
  assert.match(validarPasswordNueva('1234567'), /8 caracteres/)
  assert.match(validarPasswordNueva('a'.repeat(PASSWORD_MAX + 1)), /72 caracteres/)
})

test('validarCambioPassword: exige que ambas claves coincidan', () => {
  assert.equal(validarCambioPassword('clave-larga', 'clave-larga'), '')
  assert.match(validarCambioPassword('clave-larga', 'otra-clave'), /no coinciden/)
  // El orden importa: primero la fortaleza, luego la coincidencia.
  assert.match(validarCambioPassword('corta', 'corta'), /8 caracteres/)
  assert.match(validarCambioPassword('corta', 'distinta'), /8 caracteres/)
})
