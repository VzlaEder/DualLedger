import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  listarEmpresas,
  empresaActiva,
  setEmpresaActiva,
  crearEmpresa,
  eliminarEmpresa,
  subscribeEmpresas,
  empresaMatriz,
  matrizDeEmpresa,
  marcarEmpresaMatriz,
  actualizarEmpresa,
  rifEmpresaValido,
  aplicarEmpresasDesdeServidor
} from '../src/utils/empresa.js'

// Nota: empresa.js mantiene estado en el módulo (sin localStorage en
// Node). Los tests corren en orden y comparten ese estado, igual que
// en la app real donde la lista vive durante toda la sesión.

// Imagen mínima válida (data URL PNG de 1x1). Firma y sello son
// obligatorios al registrar una empresa, así que casi todos los altas
// de prueba los llevan.
const PNG_VALIDO =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='
const FIRMAS = { firma: PNG_VALIDO, sello: PNG_VALIDO }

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
    { nombre: 'OTRA EMPRESA C.A.', rif: 'J-444444444', ...FIRMAS },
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

// === Imágenes: firma y sello obligatorios; logo opcional ===

test('crearEmpresa exige firma digital y sello', () => {
  const sinFirma = crearEmpresa({ nombre: 'SIN FIRMA', rif: 'J-101010101', sello: PNG_VALIDO }, 'Administrador')
  assert.equal(sinFirma.ok, false)
  assert.match(sinFirma.error, /firma/i)
  const sinSello = crearEmpresa({ nombre: 'SIN SELLO', rif: 'J-202020202', firma: PNG_VALIDO }, 'Administrador')
  assert.equal(sinSello.ok, false)
  assert.match(sinSello.error, /sello/i)
})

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

test('crearEmpresa guarda empresas sin logo sin campos vacíos', () => {
  const r = crearEmpresa({ nombre: 'EMPRESA SIN LOGO', rif: 'J-777777777', ...FIRMAS }, 'Administrador')
  assert.equal(r.ok, true, r.error)
  assert.equal('logo' in r.empresa, false, 'sin campo logo')
  assert.equal(r.empresa.firma, PNG_VALIDO, 'la firma obligatoria sí se guarda')
  assert.equal(r.empresa.sello, PNG_VALIDO, 'el sello obligatorio sí se guarda')
})

test('crearEmpresa rechaza imágenes que no sean data URL de imagen', () => {
  const r = crearEmpresa(
    { nombre: 'IMG MALA', rif: 'J-888888888', firma: PNG_VALIDO, sello: 'http://ejemplo.com/sello.png' },
    'Administrador'
  )
  assert.equal(r.ok, false)
  assert.match(r.error, /sello/i)
})

test('crearEmpresa rechaza imágenes de más de 400KB', () => {
  const gigante = `data:image/png;base64,${'A'.repeat(401 * 1024)}`
  const r = crearEmpresa({ nombre: 'IMG GRANDE', rif: 'J-999999999', firma: gigante, sello: PNG_VALIDO }, 'Administrador')
  assert.equal(r.ok, false)
  assert.match(r.error, /400KB/i)
})

// === Suscripción para la UI ===

test('subscribeEmpresas avisa al cambiar de empresa y se puede cancelar', () => {
  // Necesitamos al menos dos empresas para poder cambiar.
  const creada = crearEmpresa({ nombre: 'EMPRESA SUSCRIPCION', rif: 'J-555555555', ...FIRMAS }, 'Administrador')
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

// === Empresa matriz (solo Administrador) ===

test('solo el Administrador puede marcar la matriz', () => {
  const emp = listarEmpresas()[0]
  const r = marcarEmpresaMatriz(emp.id, true, 'Consultor')
  assert.equal(r.ok, false)
  assert.match(r.error, /Administrador/)
  assert.equal(empresaMatriz(), null, 'el consultor no cambia nada')
})

test('marcar matriz: única y se mueve al marcar otra', () => {
  const lista = listarEmpresas()
  const a = lista[0]
  const b = lista[1]
  assert.ok(b, 'se necesitan 2 empresas')
  assert.equal(marcarEmpresaMatriz(a.id, true, 'Administrador').ok, true)
  assert.equal(empresaMatriz().id, a.id)
  // Marcar otra mueve la matriz (solo hay una).
  assert.equal(marcarEmpresaMatriz(b.id, true, 'Administrador').ok, true)
  assert.equal(empresaMatriz().id, b.id)
  assert.ok(!listarEmpresas().find((e) => e.id === a.id).esMatriz)
  // Desmarcar
  assert.equal(marcarEmpresaMatriz(b.id, false, 'Administrador').ok, true)
  assert.equal(empresaMatriz(), null)
})

test('crear una hija desde la matriz guarda su matrizId', () => {
  const m = listarEmpresas()[0]
  marcarEmpresaMatriz(m.id, true, 'Administrador')
  const hija = crearEmpresa({ nombre: 'HIJA MATRIZ', rif: 'J-123123123', matrizId: m.id, ...FIRMAS }, 'Administrador')
  assert.equal(hija.ok, true, hija.error)
  assert.equal(hija.empresa.matrizId, m.id)
  assert.deepEqual(matrizDeEmpresa(hija.empresa.id).id, m.id)
})

test('crear desde una matriz inexistente falla', () => {
  const r = crearEmpresa({ nombre: 'X', rif: 'J-321321321', matrizId: 'no-existe' }, 'Administrador')
  assert.equal(r.ok, false)
  assert.match(r.error, /matriz/i)
})

test('eliminar la matriz deja a las hijas sin herencia (sin perder datos)', () => {
  const m = empresaMatriz()
  const hija = listarEmpresas().find((e) => e.matrizId === m.id)
  assert.ok(hija)
  // La matriz no puede ser la activa para poder eliminarla.
  setEmpresaActiva(hija.id)
  const r = eliminarEmpresa(m.id, 'Administrador')
  assert.equal(r.ok, true)
  const despues = listarEmpresas().find((e) => e.id === hija.id)
  assert.equal(despues.matrizId, undefined)
  assert.equal(matrizDeEmpresa(hija.id), null)
})

// === Edición de una empresa ya creada ===

test('actualizarEmpresa: solo Administrador', () => {
  const e = listarEmpresas()[0]
  const r = actualizarEmpresa(e.id, { nombre: 'X' }, 'Consultor')
  assert.equal(r.ok, false)
  assert.match(r.error, /Administrador/)
})

test('actualizarEmpresa: edita en sitio (mismo id: no se pierden sus datos)', () => {
  const e = listarEmpresas()[0]
  const r = actualizarEmpresa(
    e.id,
    { nombre: 'EDITADA C.A.', rif: 'J-505050505', ejercicioDesde: '02-01' },
    'Administrador'
  )
  assert.equal(r.ok, true, r.error)
  assert.equal(r.empresa.id, e.id, 'conserva el id (y su IndexedDB)')
  const despues = listarEmpresas().find((x) => x.id === e.id)
  assert.equal(despues.nombre, 'EDITADA C.A.')
  assert.equal(despues.rif, 'J-505050505')
  assert.equal(despues.ejercicioDesde, '02-01')
  assert.equal(despues.ejercicioHasta, e.ejercicioHasta, 'lo no enviado no cambia')
})

test('actualizarEmpresa: RIF de otra empresa falla', () => {
  const lista = listarEmpresas()
  const a = lista[0]
  const b = lista[1]
  const r = actualizarEmpresa(a.id, { rif: b.rif }, 'Administrador')
  assert.equal(r.ok, false)
  assert.match(r.error, /RIF/)
})

test('actualizarEmpresa: conserva la imagen existente y la borra con cadena vacía', () => {
  const e = listarEmpresas()[0]
  const png = 'data:image/png;base64,iVBORw0KGgo='
  assert.equal(actualizarEmpresa(e.id, { logo: png }, 'Administrador').ok, true)
  // Sin enviar logo -> se conserva
  assert.equal(actualizarEmpresa(e.id, { nombre: 'EDITADA 2 C.A.' }, 'Administrador').ok, true)
  assert.equal(listarEmpresas().find((x) => x.id === e.id).logo, png)
  // Con '' -> se borra
  assert.equal(actualizarEmpresa(e.id, { logo: '' }, 'Administrador').ok, true)
  assert.equal(listarEmpresas().find((x) => x.id === e.id).logo, undefined)
})

// === La lista de empresas viene del servidor ===

test('aplicarEmpresasDesdeServidor trae las del servidor y conserva las locales', () => {
  const locales = listarEmpresas().map((e) => e.id)
  const r = aplicarEmpresasDesdeServidor([
    { id: 'emp-s1', nombre: 'SERVIDOR 1', rif: 'J-900000001' },
    { id: 'emp-s2', nombre: 'SERVIDOR 2', rif: 'J-900000002' }
  ])
  assert.equal(r.ok, true)
  const ids = listarEmpresas().map((e) => e.id)
  // Las del servidor están…
  assert.ok(ids.includes('emp-s1') && ids.includes('emp-s2'))
  // …y NINGUNA local se perdió (se re-subirán en la próxima sincronización).
  for (const id of locales) assert.ok(ids.includes(id), `se conserva ${id}`)
  assert.equal(r.soloLocales, locales.length)
})

test('aplicarEmpresasDesdeServidor conserva la activa si sigue existiendo', () => {
  setEmpresaActiva('emp-s2')
  aplicarEmpresasDesdeServidor([
    { id: 'emp-s1', nombre: 'SERVIDOR 1', rif: 'J-900000001' },
    { id: 'emp-s2', nombre: 'SERVIDOR 2', rif: 'J-900000002' }
  ])
  assert.equal(empresaActiva().id, 'emp-s2')
})

test('aplicarEmpresasDesdeServidor ignora filas inválidas y listas vacías', () => {
  assert.equal(aplicarEmpresasDesdeServidor([]).ok, false)
  assert.equal(aplicarEmpresasDesdeServidor(null).ok, false)
  aplicarEmpresasDesdeServidor([{ id: 'emp-s3', nombre: 'SERVIDOR 3', rif: 'J-900000003' }, null, { id: 'X' }])
  const ids = listarEmpresas().map((e) => e.id)
  assert.ok(ids.includes('emp-s3'))
  assert.ok(!ids.includes('X'), 'la fila sin nombre/RIF se ignora')
})

test('crearEmpresa rechaza un RIF con formato inv�lido (igual que el servidor)', () => {
  const r = crearEmpresa({ nombre: 'RIF MALO', rif: '123123213123123', ...FIRMAS }, 'Administrador')
  assert.equal(r.ok, false)
  assert.match(r.error, /formato/i)
})

test('rifEmpresaValido acepta las formas oficiales del RIF', () => {
  assert.equal(rifEmpresaValido('J-500821484'), true)
  assert.equal(rifEmpresaValido('j-500821484-4'), true)
  assert.equal(rifEmpresaValido('V123456789'), true)
  assert.equal(rifEmpresaValido('123123213123123'), false)
  assert.equal(rifEmpresaValido('X123456789'), false)
  assert.equal(rifEmpresaValido(''), false)
})

test('actualizarEmpresa: marca y desmarca la herencia de la matriz', () => {
  const m = crearEmpresa({ nombre: 'MATRIZ X', rif: 'J-121212121', ...FIRMAS }, 'Administrador')
  assert.equal(marcarEmpresaMatriz(m.empresa.id, true, 'Administrador').ok, true)
  const h = crearEmpresa({ nombre: 'NORMAL Y', rif: 'J-131313131', ...FIRMAS }, 'Administrador')
  assert.equal(h.ok, true, h.error)

  // Marcar la herencia al editar
  let r = actualizarEmpresa(h.empresa.id, { matrizId: m.empresa.id }, 'Administrador')
  assert.equal(r.ok, true, r.error)
  assert.equal(matrizDeEmpresa(h.empresa.id).id, m.empresa.id)

  // Desmarcarla (no borra datos, solo deja de heredar)
  r = actualizarEmpresa(h.empresa.id, { matrizId: null }, 'Administrador')
  assert.equal(r.ok, true)
  assert.equal(matrizDeEmpresa(h.empresa.id), null)

  // Matriz inexistente -> error
  r = actualizarEmpresa(h.empresa.id, { matrizId: 'no-existe' }, 'Administrador')
  assert.equal(r.ok, false)

  // Una matriz no puede heredar de otra
  const m2 = crearEmpresa({ nombre: 'MATRIZ Z', rif: 'J-141414141', ...FIRMAS }, 'Administrador')
  r = actualizarEmpresa(m.empresa.id, { matrizId: m2.empresa.id }, 'Administrador')
  assert.equal(r.ok, false)
})
