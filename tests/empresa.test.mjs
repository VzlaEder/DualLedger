import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  listarEmpresas,
  empresaActiva,
  setEmpresaActiva,
  crearEmpresa,
  eliminarEmpresa,
  subscribeEmpresas
} from '../src/utils/empresa.js'

// Nota: empresa.js mantiene estado en el módulo (sin localStorage en
// Node). Los tests corren en orden y comparten ese estado, igual que
// en la app real donde la lista vive durante toda la sesión.

// === Estado inicial ===

test('siempre hay una empresa activa (semilla GRUPO HIERROCA)', () => {
  const lista = listarEmpresas()
  assert.ok(lista.length >= 1, 'la lista no puede estar vacía')
  const activa = empresaActiva()
  assert.ok(activa, 'debe haber empresa activa')
  assert.ok(lista.some((e) => e.id === activa.id), 'la activa está en la lista')
  assert.ok(
    lista.some((e) => e.nombre === 'GRUPO HIERROCA' && e.rif === 'J-500821484'),
    'existe la semilla del cliente'
  )
})

// === Cambio de empresa (ágil, sin logout) ===

test('setEmpresaActiva cambia el contexto sin tocar la sesión', () => {
  const lista = listarEmpresas()
  const destino = lista[0]
  const r = setEmpresaActiva(destino.id)
  assert.equal(r.ok, true)
  assert.equal(empresaActiva().id, destino.id)
  // La lista no cambió: no se desloguea ni se borra nada.
  assert.equal(listarEmpresas().length, lista.length)
})

test('setEmpresaActiva rechaza un id inexistente', () => {
  const antes = empresaActiva().id
  const r = setEmpresaActiva('emp-que-no-existe')
  assert.equal(r.ok, false)
  assert.match(r.error, /no encontrada/i)
  assert.equal(empresaActiva().id, antes, 'la activa no cambia')
})

// === Alta de empresa: solo Administrador ===

test('crearEmpresa con rol Consultor falla', () => {
  const antes = listarEmpresas().length
  const r = crearEmpresa({ nombre: 'SOLO CONSULTOR C.A.', rif: 'J-111111111' }, 'Consultor')
  assert.equal(r.ok, false)
  assert.match(r.error, /Administrador/i)
  assert.equal(listarEmpresas().length, antes, 'no se creó nada')
})

test('crearEmpresa sin rol falla', () => {
  const r = crearEmpresa({ nombre: 'X', rif: 'J-222222222' }, null)
  assert.equal(r.ok, false)
})

test('crearEmpresa valida nombre y RIF obligatorios', () => {
  assert.equal(crearEmpresa({ rif: 'J-333333333' }, 'Administrador').ok, false)
  assert.equal(crearEmpresa({ nombre: 'Sin RIF' }, 'Administrador').ok, false)
})

test('crearEmpresa rechaza RIF duplicado', () => {
  const r = crearEmpresa({ nombre: 'DUPLICADA', rif: 'j-500821484' }, 'Administrador')
  assert.equal(r.ok, false)
  assert.match(r.error, /RIF/i)
})

test('crearEmpresa como Administrador crea y no cambia la activa', () => {
  const antes = listarEmpresas().length
  const activaAntes = empresaActiva().id
  const r = crearEmpresa(
    { nombre: 'OTRA EMPRESA C.A.', rif: 'J-444444444' },
    'Administrador'
  )
  assert.equal(r.ok, true, r.error)
  assert.ok(r.empresa.id, 'tiene id')
  assert.equal(r.empresa.nombre, 'OTRA EMPRESA C.A.')
  assert.equal(r.empresa.rif, 'J-444444444')
  assert.equal(r.empresa.ejercicioDesde, '01-01', 'ejercicio por defecto')
  assert.equal(r.empresa.ejercicioHasta, '12-31', 'ejercicio por defecto')
  assert.equal(listarEmpresas().length, antes + 1)
  assert.equal(empresaActiva().id, activaAntes, 'crear no selecciona sola')
})

test('se puede cambiar a la empresa recién creada', () => {
  const nueva = listarEmpresas().find((e) => e.rif === 'J-444444444')
  const r = setEmpresaActiva(nueva.id)
  assert.equal(r.ok, true)
  assert.equal(empresaActiva().id, nueva.id)
})

// === Baja de empresa: solo Administrador y nunca la activa ===

test('eliminarEmpresa con rol Consultor falla', () => {
  const antes = listarEmpresas().length
  const r = eliminarEmpresa('emp-1', 'Consultor')
  assert.equal(r.ok, false)
  assert.match(r.error, /Administrador/i)
  assert.equal(listarEmpresas().length, antes)
})

test('no se puede eliminar la empresa activa (ni siquiera como Admin)', () => {
  const activa = empresaActiva().id
  const r = eliminarEmpresa(activa, 'Administrador')
  assert.equal(r.ok, false)
  assert.match(r.error, /activa/i)
  assert.ok(listarEmpresas().some((e) => e.id === activa))
})

test('el Administrador elimina una empresa que no está activa', () => {
  // Aseguramos que la activa sea otra (la recién creada quedó activa).
  const otra = listarEmpresas().find((e) => e.rif !== 'J-444444444')
  setEmpresaActiva(otra.id)
  const activa = empresaActiva().id
  const victima = listarEmpresas().find((e) => e.id !== activa && e.rif === 'J-444444444')
  assert.ok(victima, 'hay una empresa inactiva para eliminar')
  const r = eliminarEmpresa(victima.id, 'Administrador')
  assert.equal(r.ok, true)
  assert.equal(listarEmpresas().some((e) => e.id === victima.id), false)
  assert.equal(empresaActiva().id, activa, 'la activa sigue intacta')
})

// === Imágenes: logo y firma (opcionales) ===

const PNG_VALIDO =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='

test('crearEmpresa acepta logo, firma y sello como data URL', () => {
  const r = crearEmpresa(
    {
      nombre: 'EMPRESA CON IMAGEN',
      rif: 'J-666666666',
      logo: PNG_VALIDO,
      firma: PNG_VALIDO,
      sello: PNG_VALIDO
    },
    'Administrador'
  )
  assert.equal(r.ok, true, r.error)
  assert.equal(r.empresa.logo, PNG_VALIDO)
  assert.equal(r.empresa.firma, PNG_VALIDO)
  assert.equal(r.empresa.sello, PNG_VALIDO)
})

test('crearEmpresa guarda empresas sin imagen sin campos vacíos', () => {
  const r = crearEmpresa({ nombre: 'EMPRESA SIN IMAGEN', rif: 'J-777777777' }, 'Administrador')
  assert.equal(r.ok, true, r.error)
  assert.equal('logo' in r.empresa, false, 'sin campo logo')
  assert.equal('firma' in r.empresa, false, 'sin campo firma')
  assert.equal('sello' in r.empresa, false, 'sin campo sello')
})

test('crearEmpresa rechaza imágenes que no sean data URL de imagen', () => {
  const r = crearEmpresa(
    { nombre: 'IMG MALA', rif: 'J-888888888', sello: 'http://ejemplo.com/sello.png' },
    'Administrador'
  )
  assert.equal(r.ok, false)
  assert.match(r.error, /sello/i)
})

test('crearEmpresa rechaza imágenes de más de 400KB', () => {
  const gigante = `data:image/png;base64,${'A'.repeat(401 * 1024)}`
  const r = crearEmpresa({ nombre: 'IMG GRANDE', rif: 'J-999999999', firma: gigante }, 'Administrador')
  assert.equal(r.ok, false)
  assert.match(r.error, /400KB/i)
})

// === Suscripción para la UI ===

test('subscribeEmpresas avisa al cambiar de empresa y se puede cancelar', () => {
  // Necesitamos al menos dos empresas para poder cambiar.
  const creada = crearEmpresa({ nombre: 'EMPRESA SUSCRIPCION', rif: 'J-555555555' }, 'Administrador')
  assert.equal(creada.ok, true, creada.error)
  let avisos = 0
  const cancelar = subscribeEmpresas(() => {
    avisos++
  })
  const otra = listarEmpresas().find((e) => e.id !== empresaActiva().id)
  setEmpresaActiva(otra.id)
  assert.equal(avisos, 1, 'un aviso por cambio')
  cancelar()
  setEmpresaActiva(listarEmpresas().find((e) => e.id !== otra.id).id)
  assert.equal(avisos, 1, 'tras cancelar ya no avisa')
})
