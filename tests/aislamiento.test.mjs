import { test } from 'node:test'
import assert from 'node:assert/strict'
import { nombreDbEmpresa, borrarBaseDeEmpresa } from '../src/stores/maestrosDb.js'
import { filtrarPorEmpresa } from '../src/services/aislamientoServidor.js'

test('borrarBaseDeEmpresa no rompe sin IndexedDB (Node) y lo reporta', async () => {
  const r = await borrarBaseDeEmpresa('emp-x')
  assert.equal(r.ok, false)
  assert.match(r.error, /IndexedDB/i)
})

// ============================================================
// Aislamiento de datos por empresa (requisito del cliente:
// "al seleccionar empresa, TODO se guarda en esa empresa").
// La separación se logra con una base IndexedDB por empresa;
// aquí se prueba la regla de nombrado que la sostiene.
// ============================================================

test('cada empresa recibe su propia base de datos', () => {
  const a = nombreDbEmpresa('emp-1')
  const b = nombreDbEmpresa('emp-2')
  assert.notEqual(a, b, 'dos empresas jamás comparten base')
  assert.ok(a.startsWith('dualledger-maestros__'), 'mantiene el prefijo legado')
  assert.equal(a, 'dualledger-maestros__emp-1')
  assert.equal(b, 'dualledger-maestros__emp-2')
})

test('el nombre es estable: la misma empresa siempre abre la misma base', () => {
  // Si el nombre cambiara entre sesiones, los datos "desaparecerían".
  assert.equal(nombreDbEmpresa('emp-abc'), nombreDbEmpresa('emp-abc'))
})

test('caracteres especiales en el id no rompen el nombre', () => {
  const nombre = nombreDbEmpresa('emp/../extraño #1')
  assert.ok(nombre.startsWith('dualledger-maestros__'))
  assert.ok(!/[/#]/.test(nombre.slice('dualledger-maestros__'.length)), 'id sanitizado')
  // Debe seguir siendo un nombre único e identificable.
  assert.ok(nombre.includes('emp'))
})

test('sin empresa activa usa una base propia (nunca la de otra empresa)', () => {
  const desconocida = nombreDbEmpresa(null)
  const vacia = nombreDbEmpresa(undefined)
  assert.equal(desconocida, 'dualledger-maestros__sin-empresa')
  assert.equal(vacia, 'dualledger-maestros__sin-empresa')
  assert.notEqual(desconocida, nombreDbEmpresa('emp-1'))
})

test('las bases de dos empresas con nombres parecidos no colisionan', () => {
  const casi = [nombreDbEmpresa('emp-1'), nombreDbEmpresa('emp-11'), nombreDbEmpresa('emp-1a')]
  assert.equal(new Set(casi).size, casi.length, 'sin colisiones')
})

// --- Relleno desde la API (aislamientoServidor) ---

test('API con empresa_id: solo se quedan las filas de la empresa activa', () => {
  const filas = [
    { codigo: 'a', empresa_id: 'emp-1' },
    { codigo: 'b', empresa_id: 'emp-2' },
    { codigo: 'c', empresa_id: 'emp-1' }
  ]
  const { conEmpresa, filas: salida } = filtrarPorEmpresa(filas, 'emp-1')
  assert.equal(conEmpresa, true, 'la API está preparada para multiempresa')
  assert.deepEqual(salida.map((f) => f.codigo), ['a', 'c'], 'no se cuela la de emp-2')
})

test('API sin empresa_id (back actual): se devuelve todo y se marca como no etiquetada', () => {
  const filas = [{ codigo: 'a' }, { codigo: 'b' }]
  const { conEmpresa, filas: salida } = filtrarPorEmpresa(filas, 'emp-1')
  assert.equal(conEmpresa, false, 'la API no distingue empresa')
  assert.equal(salida.length, 2, 'el llamador aplica su propio guardia')
})

test('respuesta sin lista (null/undefined) no revienta', () => {
  assert.deepEqual(filtrarPorEmpresa(null, 'emp-1'), { conEmpresa: false, filas: [] })
  assert.deepEqual(filtrarPorEmpresa(undefined, 'emp-2'), { conEmpresa: false, filas: [] })
})

test('mezcla etiquetadas y sin etiquetar: solo sobreviven las de la empresa activa', () => {
  // Si el back etiqueta aunque sea parcialmente, lo conservador es
  // quedarse únicamente con las filas certificadas de esta empresa.
  const filas = [
    { codigo: 'a', empresa_id: 'emp-1' },
    { codigo: 'sin-etiqueta' }
  ]
  const { conEmpresa, filas: salida } = filtrarPorEmpresa(filas, 'emp-1')
  assert.equal(conEmpresa, true)
  assert.deepEqual(salida.map((f) => f.codigo), ['a'])
})
