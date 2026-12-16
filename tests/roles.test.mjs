import { test } from 'node:test'
import assert from 'node:assert/strict'
import { puede, accionesDisponibles } from '../src/utils/roles.js'

// === Empresas: crear/editar/eliminar solo Administrador ===

test('empresa_crear: solo el Administrador', () => {
  assert.equal(puede('Administrador', 'empresa_crear'), true)
  assert.equal(puede('Consultor', 'empresa_crear'), false)
})

test('empresa_editar y empresa_eliminar: solo el Administrador', () => {
  for (const accion of ['empresa_editar', 'empresa_eliminar']) {
    assert.equal(puede('Administrador', accion), true, `${accion} admin`)
    assert.equal(puede('Consultor', accion), false, `${accion} consultor`)
  }
})

test('empresa_seleccionar y empresa_ver: ambos roles', () => {
  for (const accion of ['empresa_ver', 'empresa_seleccionar']) {
    assert.equal(puede('Administrador', accion), true, `${accion} admin`)
    assert.equal(puede('Consultor', accion), true, `${accion} consultor`)
  }
})

// === Acciones preexistentes (regresión) ===

test('acciones de administrador siguen reservadas', () => {
  for (const accion of ['sync', 'delete', 'import', 'export', 'admin']) {
    assert.equal(puede('Administrador', accion), true, `${accion} admin`)
    assert.equal(puede('Consultor', accion), false, `${accion} consultor`)
  }
})

test('acciones comunes permitidas a ambos roles', () => {
  for (const accion of ['read', 'create', 'update', 'view']) {
    assert.equal(puede('Administrador', accion), true, `${accion} admin`)
    assert.equal(puede('Consultor', accion), true, `${accion} consultor`)
  }
})

// === Casos límite ===

test('sin sesión o sin rol no da ningún permiso', () => {
  assert.equal(puede(null, 'empresa_seleccionar'), false)
  assert.equal(puede(undefined, 'read'), false)
  assert.equal(puede('', 'view'), false)
})

test('rol desconocido no recibe permisos de admin ni de empresa', () => {
  assert.equal(puede('Invitado', 'empresa_crear'), false)
  assert.equal(puede('Invitado', 'delete'), false)
  // Las acciones comunes sí: el rol existe pero no es admin.
  assert.equal(puede('Invitado', 'read'), true)
})

test('accion desconocida se rechaza', () => {
  assert.equal(puede('Administrador', 'accion_inventada'), false)
  assert.equal(puede('Consultor', 'accion_inventada'), false)
})

test('accionesDisponibles lista las 14 y sin duplicados', () => {
  const lista = accionesDisponibles()
  assert.equal(lista.length, 14)
  assert.equal(new Set(lista).size, lista.length, 'sin duplicados')
  assert.ok(lista.includes('empresa_crear'))
  assert.ok(lista.includes('empresa_seleccionar'))
})
