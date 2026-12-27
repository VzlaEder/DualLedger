// ============================================================
// DualLedger - Permisos (matriz módulo × acción) - módulo puro
// ============================================================
// Espejo de server/rolesPg.mjs de la API: mismos MODULOS, mismas
// ACCIONES y la misma normalización. Si cambia uno, cambiar ambos.
// ============================================================
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  MODULOS,
  MODULOS_INFO,
  ACCIONES,
  ACCIONES_INFO,
  tienePermiso,
  normalizarPermisos,
  validarNombreRol,
  validarPermisos,
  resumenPermisos,
  modulosCompletos
} from '../src/utils/permisos.js'

test('MODULOS / ACCIONES: lista esperada y sincronizada con las etiquetas', () => {
  assert.deepEqual(MODULOS, [
    'dashboard',
    'compras',
    'ventas',
    'contabilidad',
    'nomina',
    'config',
    'empresas'
  ])
  assert.deepEqual(ACCIONES, ['ver', 'crear', 'editar', 'eliminar', 'exportar'])
  assert.deepEqual(
    MODULOS_INFO.map((m) => m.id),
    MODULOS,
    'MODULOS_INFO debe cubrir exactamente los módulos'
  )
  assert.deepEqual(
    ACCIONES_INFO.map((a) => a.id),
    ACCIONES,
    'ACCIONES_INFO debe cubrir exactamente las acciones'
  )
})

test('tienePermiso: lee la matriz y tolera datos ausentes', () => {
  const p = { compras: ['ver', 'exportar'] }
  assert.equal(tienePermiso(p, 'compras', 'ver'), true)
  assert.equal(tienePermiso(p, 'compras', 'exportar'), true)
  assert.equal(tienePermiso(p, 'compras', 'eliminar'), false)
  assert.equal(tienePermiso(p, 'ventas', 'ver'), false, 'módulo sin entrada')
  assert.equal(tienePermiso(null, 'compras', 'ver'), false)
  assert.equal(tienePermiso(undefined, 'compras', 'ver'), false)
  assert.equal(tienePermiso({ compras: 'ver' }, 'compras', 'ver'), false, 'valor no-array')
  assert.equal(tienePermiso({ compras: ['ver'] }, 'compras', null), false)
})

test('normalizarPermisos: descarta claves y acciones desconocidas, deduplica y ordena', () => {
  const r = normalizarPermisos({
    compras: ['exportar', 'volar', 'ver', 'ver'],
    inventario: ['ver'],
    config: 'no soy lista',
    ventas: [],
    nomina: ['editar', 'ver']
  })
  assert.deepEqual(r, {
    compras: ['ver', 'exportar'],
    nomina: ['ver', 'editar']
  })
  assert.deepEqual(normalizarPermisos(null), {})
  assert.deepEqual(normalizarPermisos('x'), {})
  assert.deepEqual(normalizarPermisos([]), {}, 'un array no es una matriz')
  assert.deepEqual(normalizarPermisos({}), {})
})

test('normalizarPermisos: las acciones salen siempre en el orden de ACCIONES', () => {
  const r = normalizarPermisos({ contabilidad: ['exportar', 'editar', 'ver'] })
  assert.deepEqual(r.contabilidad, ['ver', 'editar', 'exportar'])
})

test('validarNombreRol: acepta nombres razonables', () => {
  assert.equal(validarNombreRol('Contador'), '')
  assert.equal(validarNombreRol('  Auditor  '), '', 'recorta espacios')
  assert.equal(validarNombreRol('Mesa de trabajo 2'), '')
})

test('validarNombreRol: rechaza vacío, corto y caracteres raros', () => {
  assert.match(validarNombreRol(''), /vacío/)
  assert.match(validarNombreRol(null), /vacío/)
  assert.match(validarNombreRol('a'), /2 a 40/)
  assert.match(validarNombreRol('rol; DROP TABLE roles'), /2 a 40/)
  assert.match(validarNombreRol('x'.repeat(41)), /2 a 40/)
})

test('validarPermisos: acepta la forma correcta y explica la incorrecta', () => {
  assert.equal(validarPermisos({ compras: ['ver', 'crear'] }), '')
  assert.equal(validarPermisos({}), '', 'matriz vacía válida (rol sin permisos)')
  assert.match(validarPermisos('todo'), /objeto/)
  assert.match(validarPermisos(null), /objeto/)
  assert.match(validarPermisos([]), /objeto/)
  assert.match(validarPermisos({ inventario: ['ver'] }), /Módulo desconocido/)
  assert.match(validarPermisos({ compras: 'ver' }), /lista de acciones/)
  assert.match(validarPermisos({ compras: ['volar'] }), /Acción desconocida/)
})

test('resumenPermisos: traduce la matriz a texto legible', () => {
  const resumen = resumenPermisos({ compras: ['ver', 'editar'], config: [] })
  assert.deepEqual(resumen, ['Compras: Ver, Editar'])
  assert.deepEqual(resumenPermisos(null), [], 'sin matriz no revienta')
  assert.deepEqual(resumenPermisos({ inventario: ['ver'] }), [], 'módulo desconocido se ignora')
})

test('modulosCompletos: cuenta los módulos con las 5 acciones', () => {
  const completo = {}
  for (const m of MODULOS) completo[m] = [...ACCIONES]
  assert.equal(modulosCompletos(completo), MODULOS.length)

  const parcial = { compras: [...ACCIONES], ventas: ['ver'] }
  assert.equal(modulosCompletos(parcial), 1)

  assert.equal(modulosCompletos(null), 0)
  assert.equal(modulosCompletos({}), 0)
})

test('espejo con la API: mismos módulos y acciones que rolesPg.mjs', async () => {
  const api = await import('../../DualLedger-API/server/rolesPg.mjs').catch(() => null)
  if (!api) return // Repo de la API no disponible en este checkout.
  assert.deepEqual(MODULOS, api.MODULOS, 'MODULOS fuera de sincronía con la API')
  assert.deepEqual(ACCIONES, api.ACCIONES, 'ACCIONES fuera de sincronía con la API')
})
