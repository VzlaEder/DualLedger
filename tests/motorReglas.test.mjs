import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  AMBITOS,
  UMBRAL_CONFIANZA,
  ambitoMasEspecifico,
  aprenderDeRegistro,
  confianza,
  condicionPara,
  contextoDesdeFactura,
  cuentaInicial,
  descartarRegla,
  evaluarReglas,
  idRegla,
  normalizarContexto,
  reglasDesdeHistorial
} from '../src/services/motorReglas.js'

// ------------------------------------------------------------

test('AMBITOS cubre los 10 ámbitos con prioridad creciente', () => {
  assert.equal(AMBITOS.length, 10)
  const prioridades = AMBITOS.map((a) => a.prioridad)
  assert.deepEqual(prioridades, [...prioridades].sort((a, b) => a - b))
  assert.equal(new Set(AMBITOS.map((a) => a.ambito)).size, 10)

  // Solo los ámbitos aprendibles pueden auto-generarse.
  const aprendizaje = AMBITOS.filter((a) => a.aprendizaje).map((a) => a.ambito)
  assert.deepEqual(aprendizaje, ['proveedor_articulo', 'articulo', 'proveedor', 'categoria'])
})

test('evaluarReglas elige por ORIGEN antes que por prioridad', () => {
  const config = {
    id: 'x', ambito: 'default', origen: 'config', prioridad: 90,
    condicion: {}, cuentaCodigo: '4.1.1', peso: 1, activa: true
  }
  const aprendida = {
    id: 'y', ambito: 'articulo', origen: 'aprendida', prioridad: 20,
    condicion: { codigoArticulo: 'MAT-001' }, cuentaCodigo: '5.1.1', peso: 99, activa: true
  }
  const r = evaluarReglas([aprendida, config], { codigoArticulo: 'MAT-001' })
  // La de menor prioridad (aprendida) NO gana: config manda.
  assert.equal(r.codigo, '4.1.1')
  assert.equal(r.etiqueta, 'Configurado')
  assert.equal(r.confianza, 1)
})

test('evaluarReglas desempata por prioridad y luego por peso', () => {
  // prioridad real de cada ámbito (§8.2): 10 vs 30.
  const base = { origen: 'aprendida', activa: true }
  const reglas = [
    { ...base, id: 'a', ambito: 'proveedor_articulo', prioridad: 10, condicion: { rif: 'J-1', codigoArticulo: 'M' }, cuentaCodigo: '5.1', peso: 2 },
    { ...base, id: 'b', ambito: 'proveedor', prioridad: 30, condicion: { rif: 'J-1' }, cuentaCodigo: '6.1', peso: 50 }
  ]
  // prioridad 10 < 30: gana la más específica aunque pese menos.
  assert.equal(evaluarReglas(reglas, { rif: 'J-1', codigoArticulo: 'M' }).codigo, '5.1')

  // Misma prioridad y ámbito: gana la de más peso.
  const misma = [
    { ...base, id: 'c', ambito: 'proveedor', prioridad: 30, condicion: { rif: 'J-1' }, cuentaCodigo: '6.2', peso: 3 },
    { ...base, id: 'd', ambito: 'proveedor', prioridad: 30, condicion: { rif: 'J-1' }, cuentaCodigo: '6.3', peso: 9 }
  ]
  assert.equal(evaluarReglas(misma, { rif: 'J-1' }).codigo, '6.3')
})

test('las reglas descartadas (activa=false) no se ofrecen', () => {
  const reglas = [
    { id: 'a', ambito: 'articulo', origen: 'aprendida', prioridad: 20, condicion: { codigoArticulo: 'M' }, cuentaCodigo: '5.1', peso: 4, activa: false }
  ]
  assert.equal(evaluarReglas(reglas, { codigoArticulo: 'M' }), null)
})

test('umbral de confianza: por debajo de 0.60 es débil', () => {
  const regla = (peso) => ({ ambito: 'articulo', origen: 'aprendida', prioridad: 20, condicion: { codigoArticulo: 'M' }, cuentaCodigo: '5.1', peso, activa: true })

  const r1 = evaluarReglas([regla(1)], { codigoArticulo: 'M' })
  assert.equal(r1.confianza, 0.55)
  assert.equal(r1.debil, true)

  const r2 = evaluarReglas([regla(10)], { codigoArticulo: 'M' })
  assert.equal(r2.confianza, 0.95) // tope
  assert.equal(r2.debil, false)

  assert.ok(UMBRAL_CONFIANZA > 0.5 && UMBRAL_CONFIANZA < 1)
  assert.equal(confianza({ origen: 'config' }), 1)
  assert.equal(confianza(null), 0)
})

test('normalizarContexto acepta los nombres del contexto legacy', () => {
  const ctx = normalizarContexto({ proveedorRif: 'x', codigoArticulo: ' M ', porcentajeRetIva: 75, codigoConceptoIslr: 'S1' })
  assert.equal(ctx.rif, '')
  assert.equal(ctx.codigoArticulo, 'M')
  assert.equal(ctx.porcentaje, 75)
  assert.equal(ctx.codigoConcepto, 'S1')

  const otro = normalizarContexto({ rif: 'J-1', porcentaje: '100' })
  assert.equal(otro.rif, 'J-1')
  assert.equal(otro.porcentaje, 100)
})

test('condicionPara devuelve null si falta algo y {} para default', () => {
  assert.deepEqual(condicionPara('articulo', { codigoArticulo: 'M' }), { codigoArticulo: 'M' })
  assert.equal(condicionPara('articulo', {}), null)
  assert.deepEqual(condicionPara('default', {}), {})
  assert.deepEqual(condicionPara('proveedor_articulo', { rif: 'J-1', codigoArticulo: 'M' }), { rif: 'J-1', codigoArticulo: 'M' })
  assert.equal(condicionPara('proveedor_articulo', { rif: 'J-1' }), null)
})

test('aprenderDeRegistro crea la regla con peso 1 y luego la incrementa', () => {
  const ctx = { rif: 'J-1', codigoArticulo: 'M' }

  const primera = aprenderDeRegistro([], ctx, '5.1')
  assert.equal(primera.reglas.length, 1)
  assert.equal(primera.aprendio.ambito, 'proveedor_articulo')
  assert.equal(primera.aprendio.peso, 1)
  assert.equal(primera.aprendio.cuentaCodigo, '5.1')
  assert.equal(primera.aprendio.origen, 'aprendida')

  const segunda = aprenderDeRegistro(primera.reglas, ctx, '5.2')
  assert.equal(segunda.reglas.length, 1)
  assert.equal(segunda.aprendio.peso, 2)
  // La decisión humana más reciente manda sobre la anterior.
  assert.equal(segunda.aprendio.cuentaCodigo, '5.2')
  assert.equal(segunda.aprendio.ultimaCuenta, '5.2')
})

test('aprenderDeRegistro no inventa ámbitos de configuración', () => {
  const r = aprenderDeRegistro([], { codigoArticulo: 'M' }, '5.1')
  assert.equal(r.aprendio.ambito, 'articulo')

  const vacio = aprenderDeRegistro([], {}, '5.1')
  assert.equal(vacio.aprendio, null)
  assert.equal(vacio.reglas.length, 0)

  const sinCuenta = aprenderDeRegistro([], { codigoArticulo: 'M' }, '')
  assert.equal(sinCuenta.aprendio, null)
})

test('aprenderDeRegistro no reactiva una regla descartada', () => {
  const ctx = { codigoArticulo: 'M' }
  const original = ambitoCon(ctx)
  const descartada = descartarRegla([original], original).descartada
  const r = aprenderDeRegistro([descartada], ctx, '5.9')
  assert.equal(r.aprendio.activa, false)
  assert.equal(r.aprendio.peso, (Number(descartada.peso) || 0) + 1)
})

test('descartarRegla la apaga sin borrar el historial', () => {
  const original = ambitoCon({ codigoArticulo: 'M' })
  const { reglas, descartada } = descartarRegla([original], original)
  assert.equal(reglas.length, 1)
  assert.equal(descartada.activa, false)
  assert.equal(descartada.peso, original.peso) // el historial no se borra
  // Repetir el descarte no duplica filas.
  const otra = descartarRegla(reglas, { ambito: descartada.ambito, condicion: descartada.condicion })
  assert.equal(otra.reglas.length, 1)
  assert.equal(otra.descartada.activa, false)
  // Una condición distinta no toca a la original.
  const otra2 = descartarRegla(reglas, { ambito: 'articulo', condicion: { codigoArticulo: 'Otro' } })
  assert.equal(otra2.descartada, null)
})

test('ambitoMasEspecifico prioriza proveedor+artículo sobre artículo', () => {
  assert.equal(ambitoMasEspecifico({ rif: 'J-1', codigoArticulo: 'M' }), 'proveedor_articulo')
  assert.equal(ambitoMasEspecifico({ codigoArticulo: 'M' }), 'articulo')
  assert.equal(ambitoMasEspecifico({ rif: 'J-1' }), 'proveedor')
  assert.equal(ambitoMasEspecifico({ grupoArticulos: 'MP' }), 'categoria')
  // El tipo de documento es configuración: el motor no lo aprende.
  assert.equal(ambitoMasEspecifico({ tipoDocumento: 'nota_credito' }), null)
  assert.equal(ambitoMasEspecifico({}), null)
})

test('reglasDesdeHistorial acumula pesos por proveedor+artículo', () => {
  const docs = [
    { proveedorRif: 'J-1', codigoCuenta: '5.1', detalles: [{ codigo: 'M' }, { codigo: 'M' }] },
    { proveedorRif: 'J-1', codigoCuenta: '5.2', detalles: [{ codigo: 'M' }] },
    { proveedorRif: 'J-1', codigoCuenta: '5.3', detalles: [{ codigo: 'Otro' }] },
    { codigoCuenta: '5.4', detalles: [{ codigo: 'SinRif' }] },
    // Sin cuenta contable no enseña nada.
    { proveedorRif: 'J-9', detalles: [{ codigo: 'X' }] }
  ]
  const reglas = reglasDesdeHistorial(docs)
  const principal = reglas.find((r) => r.condicion.rif === 'J-1' && r.condicion.codigoArticulo === 'M')
  assert.equal(principal.peso, 3)
  assert.equal(principal.cuentaCodigo, '5.2') // la más reciente

  // Sin rif → ámbito `articulo`.
  const sinRif = reglas.find((r) => r.ambito === 'articulo')
  assert.equal(sinRif.condicion.codigoArticulo, 'SinRif')

  // Sin detalles no genera regla huérfana.
  assert.equal(reglas.some((r) => r.condicion.codigoArticulo === 'X'), false)
})

test('contextoDesdeFactura usa el artículo solo con una línea', () => {
  const articulos = [
    { codigo: 'M', grupoArticulos: 'MATERIA PRIMA' },
    { codigo: 'S', grupoArticulos: 'SERVICIOS' }
  ]

  const una = contextoDesdeFactura({ proveedorRif: 'J-1', detalles: [{ codigo: 'M' }] }, articulos)
  assert.equal(una.codigoArticulo, 'M')
  assert.equal(una.grupoArticulos, 'MATERIA PRIMA')

  const varias = contextoDesdeFactura({ detalles: [{ codigo: 'M' }, { codigo: 'S' }] }, articulos)
  assert.equal(varias.codigoArticulo, '')
  assert.equal(varias.grupoArticulos, '') // categorías distintas

  const mismaCategoria = contextoDesdeFactura(
    { detalles: [{ codigo: 'M' }, { codigo: 'M2' }] },
    [...articulos, { codigo: 'M2', grupoArticulos: 'MATERIA PRIMA' }]
  )
  assert.equal(mismaCategoria.codigoArticulo, '')
  assert.equal(mismaCategoria.grupoArticulos, 'MATERIA PRIMA')
})

test('el id de la regla es estable entre dispositivos', () => {
  const a = idRegla('articulo', { codigoArticulo: 'M', rif: '' })
  const b = idRegla('articulo', { rif: '', codigoArticulo: 'M' })
  assert.equal(a, b)
  assert.equal(a, 'articulo:{"codigoArticulo":"M"}')
})

test('cuentaInicial: la regla sugiere la cuenta y sin reglas queda vacía', () => {
  const reglas = [
    {
      id: 'p', ambito: 'proveedor', origen: 'aprendida', prioridad: 30,
      condicion: { rif: 'J-1' }, cuentaCodigo: '5.1.1.01.001', peso: 4, activa: true
    }
  ]
  const factura = { proveedorRif: 'J-1', detalles: [{ codigo: 'M' }] }

  // La regla del proveedor es el valor inicial de "Clasificar en cuenta".
  assert.equal(cuentaInicial(reglas, factura, []), '5.1.1.01.001')
  // Sin reglas no se inventa nada: el usuario elige a mano.
  assert.equal(cuentaInicial([], factura, []), '')

  // Una regla descartada (activa=false) no se ofrece.
  const descartada = descartarRegla(reglas, reglas[0]).reglas
  assert.equal(cuentaInicial(descartada, factura, []), '')
})

// ------------------------------------------------------------

function ambitoCon(condicion) {
  return {
    id: idRegla('articulo', condicion),
    ambito: 'articulo',
    origen: 'aprendida',
    prioridad: 20,
    condicion,
    cuentaCodigo: '5.1',
    peso: 4,
    ultimaCuenta: '5.1',
    activa: true
  }
}
