import { test } from 'node:test'
import assert from 'node:assert/strict'
import { CONCEPTOS_ISLR_SEED, codigoSeniatDe, resolverConcepto } from '../src/services/conceptosIslr.js'
import { calcularRetenciones } from '../src/services/comprasDiarias.js'
import { extraerJson } from '../src/services/sanearCatalogo.js'
import { PARAMETROS_DEFECTO, mergeConDefecto, parametrosAArray } from '../src/services/parametros.js'

test('seed de conceptos ISLR = catálogo SENIAT del §14.2 y editable', () => {
  // Los 7 códigos oficiales (§14.2): el portal no acepta claves
  // internas tipo 'HON-PRO'.
  assert.deepEqual(CONCEPTOS_ISLR_SEED.map((c) => c.codigo), [
    '001', '002', '004', '053', '055', '063', '072'
  ])

  const codes = new Set(CONCEPTOS_ISLR_SEED.map(c => c.codigo))
  assert.equal(codes.size, CONCEPTOS_ISLR_SEED.length, 'códigos únicos')

  const names = new Set(CONCEPTOS_ISLR_SEED.map(c => c.nombre))
  assert.equal(names.size, CONCEPTOS_ISLR_SEED.length, 'nombres únicos')

  for (const c of CONCEPTOS_ISLR_SEED) {
    assert.ok(c.nombre && c.nombre.trim().length, `nombre de ${c.codigo}`)
    assert.ok(c.porcentaje >= 0 && c.porcentaje <= 100, `% en rango de ${c.codigo}`)
    assert.ok(c.sustraendoUt >= 0, `sustraendo no negativo de ${c.codigo}`)
    assert.ok(c.baseMinimaUt >= 0, `base mínima no negativa de ${c.codigo}`)
    assert.equal(typeof c.activo, 'boolean', `activo de ${c.codigo}`)
    // `codigoSeniat` es el de 3 dígitos que viaja al portal.
    assert.match(c.codigoSeniat, /^\d{3}$/, `codigoSeniat de ${c.codigo}`)
    assert.equal(c.codigoSeniat, c.codigo, `${c.codigo}: la clave ya es la oficial`)
    assert.ok(['natural', 'juridica'].includes(c.persona), `persona de ${c.codigo}`)
  }

  // 001 = sueldos: 0% porque la tarifa es propia (§14.2).
  assert.equal(CONCEPTOS_ISLR_SEED[0].porcentaje, 0)
  assert.equal(CONCEPTOS_ISLR_SEED[0].persona, 'natural')
})

// ------------------------------------------------------------
// Fase 7.5 · Migración de los códigos internos (§14.2)
// ------------------------------------------------------------

test('codigoSeniatDe usa el código oficial si ya existe', () => {
  assert.equal(codigoSeniatDe({ codigo: '002', codigoSeniat: '002' }), '002')
  assert.equal(codigoSeniatDe({ codigo: '055' }), '055') // ya es el oficial
  // Claves internas viejas: solo lo que el catálogo permite afirmar.
  assert.equal(codigoSeniatDe({ codigo: 'HON-PRO' }), '002')
  assert.equal(codigoSeniatDe({ codigo: 'ARR-ACT' }), '063')
  // Sin equivalente confirmado no se inventa código.
  assert.equal(codigoSeniatDe({ codigo: 'DIV-ACC' }), '')
  assert.equal(codigoSeniatDe(null), '')
})

test('resolverConcepto tolera claves viejas de proveedores y documentos', () => {
  const lista = CONCEPTOS_ISLR_SEED

  assert.equal(resolverConcepto('002', lista).nombre, 'Honorarios Profesionales no mercantiles PNR')
  assert.equal(resolverConcepto('HON-PRO', lista).codigo, '002')
  assert.equal(resolverConcepto('ARR-ACT', lista).codigo, '063')
  // Se busca también por codigoSeniat (fila con clave interna).
  assert.equal(resolverConcepto('072', [{ codigo: 'INT-072', codigoSeniat: '072' }]).codigo, 'INT-072')
  // Nada que resolver → null (el caller muestra el código tal cual).
  assert.equal(resolverConcepto('', lista), null)
  assert.equal(resolverConcepto('ZZZ', lista), null)
  assert.equal(resolverConcepto('DIV-ACC', lista), null)
})

test('calcularRetenciones resuelve el concepto con clave vieja', () => {
  // Un documento guardado con 'HON-PRO' sigue calculando con el
  // catálogo nuevo (§14.2) y emite el código de 3 dígitos.
  const factura = {
    fechaDeclaracion: '2026-09-14',
    conceptoIslr: 'HON-PRO',
    detalles: [{ codigo: 'S', cantidad: 1, precio: 40000, alicuotaIVA: 16 }]
  }
  const r = calcularRetenciones(factura, { unidadTributaria: 100, conceptos: CONCEPTOS_ISLR_SEED, secuencia: 1 })
  assert.equal(r.detalleIslr.codigo, '002')
  assert.equal(r.detalleIslr.codigoSeniat, '002')
  // 40.000 × 3% − 0 = 1.200
  assert.equal(r.retIslr, 1200)
})

test('extraerJson tolera fences y texto alrededor', () => {
  assert.deepEqual(extraerJson('```json\n{"a":1}\n```'), { a: 1 })
  assert.deepEqual(extraerJson('Aquí va: {"a":[1,2]} fin.'), { a: [1, 2] })
  assert.equal(extraerJson('sin json'), null)
  assert.equal(extraerJson(''), null)
})

test('parámetros por defecto y merge preservan la empresa', () => {
  assert.equal(PARAMETROS_DEFECTO.empresa.razonSocial, 'GRUPO HIERROCA, C.A.')
  assert.equal(PARAMETROS_DEFECTO.empresa.rif, 'J500821484')

  const conCambios = mergeConDefecto({ empresa: { direccion: 'Valencia, Edo. Carabobo' } })
  assert.equal(conCambios.empresa.razonSocial, 'GRUPO HIERROCA, C.A.', 'razón social no se pierde')
  assert.equal(conCambios.empresa.direccion, 'Valencia, Edo. Carabobo', 'nuevo campo se agrega')
  assert.equal(conCambios.tasaIVA, 16)
  assert.equal(conCambios.tasaIGTF, 3)

  const arr = parametrosAArray(conCambios)
  assert.equal(arr.length, 1)
  assert.equal(arr[0].clave, 'configuracion')
  assert.equal(arr[0].valor.empresa.rif, 'J500821484')
})