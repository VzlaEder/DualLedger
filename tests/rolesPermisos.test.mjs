// ============================================================
// DualLedger - roles.js con la matriz del rol registrada
// ============================================================
// Cubre el "modo CRUD": services/rolesApi.js descarga la matriz
// desde GET /roles y la registra con registrarPermisos(). A partir
// de ahí puede()/puedeModulo() leen la matriz; sin registro siguen
// mandando las reglas fijas de antes (cubiertas en roles.test.mjs).
// ============================================================
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  registrarPermisos,
  permisosRegistrados,
  puede,
  puedeModulo,
  ROL_ADMIN
} from '../src/utils/roles.js'

const CONSULTOR_MARCA = {
  dashboard: ['ver'],
  compras: ['ver', 'crear', 'editar'],
  config: [],
  empresas: ['ver']
}

test('registrarPermisos: guarda la matriz y el rol de la sesión', () => {
  registrarPermisos(CONSULTOR_MARCA, 'Consultor')
  assert.deepEqual(permisosRegistrados(), CONSULTOR_MARCA)
  registrarPermisos(null, '')
  assert.equal(permisosRegistrados(), null)
})

test('puedeModulo: lee la matriz registrada módulo × acción', () => {
  registrarPermisos(CONSULTOR_MARCA, 'Consultor')
  assert.equal(puedeModulo('compras', 'ver'), true)
  assert.equal(puedeModulo('compras', 'editar'), true)
  assert.equal(puedeModulo('compras', 'eliminar'), false)
  assert.equal(puedeModulo('compras', 'exportar'), false)
  assert.equal(puedeModulo('config', 'ver'), false, 'config sin permisos')
  assert.equal(puedeModulo('nomina', 'ver'), false, 'módulo ausente = sin permisos')
  registrarPermisos(null, '')
})

test('puedeModulo: con matriz registrada no existe el rol fijo de admin', () => {
  // Si el rol de sesión no tiene `eliminar` en compras, ni siquiera
  // el Administrador lo tendría… pero el back le da la matriz
  // completa, así que esto solo comprueba que NO se ignora la matriz.
  registrarPermisos({ compras: ['ver'] }, 'Consultor')
  assert.equal(puedeModulo('compras', 'eliminar'), false)
  registrarPermisos(null, '')
})

test('puede: con matriz, las acciones de empresa se resuelven por módulo', () => {
  registrarPermisos(CONSULTOR_MARCA, 'Consultor')
  assert.equal(puede('Consultor', 'empresa_crear'), false, 'sin empresas:crear')
  assert.equal(puede('Consultor', 'empresa_ver'), true, 'empresas:ver')
  // Seleccionar empresa nunca se bloquea (evita bucle de /empresa).
  assert.equal(puede('Consultor', 'empresa_seleccionar'), true)
  // Acciones globales antiguas: solo el rol Administrador.
  assert.equal(puede('Consultor', 'sync'), false)
  assert.equal(puede('Consultor', 'delete'), false)
  registrarPermisos(null, '')
})

test('puede: un rol con empresas:crear sí puede crear empresas', () => {
  registrarPermisos({ empresas: ['ver', 'crear'] }, 'Almacenista')
  assert.equal(puede('Almacenista', 'empresa_crear'), true)
  assert.equal(puede('Almacenista', 'empresa_eliminar'), false)
  registrarPermisos(null, '')
})

test('sin matriz registrada siguen las reglas fijas por rol', () => {
  registrarPermisos(null, '')
  // Admin puede todo lo antiguo…
  assert.equal(puede(ROL_ADMIN, 'delete'), true)
  assert.equal(puedeModulo('config', 'ver', ROL_ADMIN), true, 'admin ve Configuración')
  // …y el Consultor no toca Configuración ni elimina.
  assert.equal(puede('Consultor', 'delete'), false)
  assert.equal(puedeModulo('config', 'ver', 'Consultor'), false)
  assert.equal(puedeModulo('compras', 'eliminar', 'Consultor'), false)
  assert.equal(puedeModulo('compras', 'editar', 'Consultor'), true)
  // Sin rol explícito ni de sesión: nada.
  assert.equal(puedeModulo('compras', 'ver'), false)
})

test('sin rol no hay permisos ni con ni sin matriz', () => {
  registrarPermisos(CONSULTOR_MARCA, '')
  assert.equal(puedeModulo('compras', 'ver'), false)
  assert.equal(puede('', 'read'), false)
  registrarPermisos(null, '')
})
