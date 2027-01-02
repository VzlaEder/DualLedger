import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  normalizarNumeroDocumento,
  esFacturaComparable,
  duplicadoDe,
  mensajeDuplicado,
  buscarDuplicados,
  documentosNoConfirmados
} from '../src/services/compras.js'

// ============================================================
// Regla del cliente (máxima prioridad): para un proveedor no pueden
// existir dos facturas iguales. La llave es RIF + nro. de factura, y
// también RIF + nro. de control cuando el control es real.
// ============================================================

function factura(extra = {}) {
  return {
    uid: 'doc-nueva',
    rif: 'J500821484',
    nombreRazon: 'MENDEZ & ASOCIADOS',
    nroFactura: '0000001',
    nroControl: '00-0000001',
    tipoDocumento: 'factura',
    ambito: 'compras',
    ...extra
  }
}

test('normalizarNumeroDocumento ignora guiones y ceros de relleno', () => {
  assert.equal(normalizarNumeroDocumento('00-0000001'), '1')
  assert.equal(normalizarNumeroDocumento('0000001'), '1')
  assert.equal(normalizarNumeroDocumento('00000010'), '10')
  assert.equal(normalizarNumeroDocumento(''), '')
})

test('las notas de crédito y de débito no entran en la regla', () => {
  assert.equal(esFacturaComparable(factura()), true)
  assert.equal(esFacturaComparable(factura({ tipoDocumento: 'nota_credito' })), false)
  assert.equal(esFacturaComparable(factura({ tipoDocumento: 'nota_debito' })), false)
  assert.equal(esFacturaComparable(factura({ rif: '' })), false)
  assert.equal(esFacturaComparable(factura({ nroFactura: '', nroControl: '' })), false)
  assert.equal(esFacturaComparable(null), false)
})

test('misma factura del mismo proveedor = duplicado, sin importar el formato', () => {
  const guardada = factura({ uid: 'doc-vieja', nroFactura: '0000001', nroControl: '0000001' })
  const nueva = factura({ nroFactura: '1', nroControl: '00-0000001', rif: 'J-500821484' })
  assert.equal(duplicadoDe(nueva, [guardada]), guardada)
})

test('otro proveedor o otro número no es duplicado', () => {
  const guardada = factura({ uid: 'doc-vieja' })
  assert.equal(duplicadoDe(factura({ rif: 'V123456789' }), [guardada]), null)
  assert.equal(duplicadoDe(factura({ nroFactura: '0000002', nroControl: '00-0000002' }), [guardada]), null)
})

test('el número de control también bloquea cuando no hay factura', () => {
  const guardada = factura({ uid: 'doc-vieja', nroFactura: '', nroControl: '00-002597' })
  const nueva = factura({ nroFactura: '', nroControl: '002597' })
  assert.equal(duplicadoDe(nueva, [guardada]), guardada)
})

test('el comodín 00-0 no cuenta como control (son facturas distintas)', () => {
  const guardada = factura({ uid: 'doc-vieja', nroFactura: '0000001', nroControl: '00-0' })
  const otra = factura({ uid: 'doc-otra', nroFactura: '0000002', nroControl: '00-0' })
  assert.equal(duplicadoDe(otra, [guardada]), null, 'solo comparten el comodín')
})

test('editar un documento no es duplicarlo', () => {
  const propia = factura({ uid: 'doc-1' })
  assert.equal(duplicadoDe(propia, [propia]), null)
})

test('compras y ventas son libros distintos', () => {
  const venta = factura({ uid: 'doc-venta', ambito: 'ventas' })
  assert.equal(duplicadoDe(factura(), [venta]), null, 'una venta no bloquea una compra')
})

test('una nota de crédito existente no bloquea la factura', () => {
  const nota = factura({ uid: 'doc-nc', tipoDocumento: 'nota_credito' })
  assert.equal(duplicadoDe(factura(), [nota]), null)
})

test('mensajeDuplicado explica qué factura está repetida', () => {
  const msg = mensajeDuplicado(
    factura(),
    factura({ uid: 'doc-vieja', nombreRazon: 'GRUPO HIERROCA, C.A.' })
  )
  assert.equal(
    msg,
    'Ya está registrada la factura 0000001 de GRUPO HIERROCA, C.A.: no se puede guardar otra vez.'
  )
})

test('buscarDuplicados detecta el repetido dentro del mismo lote', async () => {
  const a = factura({ uid: 'a' })
  const b = factura({ uid: 'b' })
  const c = factura({ uid: 'c', nroFactura: '0000002', nroControl: '00-0000002' })
  const duplicados = await buscarDuplicados([a, b, c])
  assert.deepEqual(duplicados.map((d) => d.uid), ['b'], 'la primera entra, la segunda no')
  assert.match(duplicados[0].mensaje, /Ya está registrada la factura 0000001/)
})

// El aviso de repetido trae `verUid` para abrir el documento que ya
// está guardado. En un repetido del mismo lote no hay nada guardado.
test('un repetido del mismo lote no ofrece abrir nada', async () => {
  const duplicados = await buscarDuplicados([
    factura({ uid: 'a' }),
    factura({ uid: 'b' })
  ])
  assert.equal(duplicados.length, 1)
  assert.equal(duplicados[0].verUid, null)
})

// Cuando el choque es contra un documento que ya está en la base (la
// API responde con la factura guardada), el aviso lleva su uid para
// poder abrirlo desde "Ver el documento guardado".
test('buscarDuplicados ofrece abrir el documento ya guardado', async () => {
  const originalFetch = globalThis.fetch
  globalThis.fetch = async () =>
    new Response(JSON.stringify({ documentos: [factura({ uid: 'doc-vieja' })] }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' }
    })
  try {
    const duplicados = await buscarDuplicados([factura()])
    assert.equal(duplicados.length, 1)
    assert.equal(duplicados[0].existente.uid, 'doc-vieja')
    assert.equal(duplicados[0].verUid, 'doc-vieja')
  } finally {
    globalThis.fetch = originalFetch
  }
})

test('buscarDuplicados no acusa nada cuando todo es distinto', async () => {
  const lote = [
    factura({ uid: 'a' }),
    factura({ uid: 'b', nroFactura: '0000002', nroControl: '00-0000002' }),
    factura({ uid: 'c', tipoDocumento: 'nota_credito' })
  ]
  assert.deepEqual(await buscarDuplicados(lote), [])
  assert.deepEqual(await buscarDuplicados([]), [])
  assert.deepEqual(await buscarDuplicados(null), [])
})

// Un rechazo por duplicado es definitivo: el servidor ya tiene esa
// factura. Reencolarlo sería reintentar cada dos minutos algo que
// nunca va a ser aceptado.
test('documentosNoConfirmados no reencola un duplicado rechazado', () => {
  const locales = [{ uid: 'A' }, { uid: 'B' }, { uid: 'C' }]
  const res = {
    documentos: [{ uid: 'A' }],
    errores: [
      { uid: 'B', error: 'Ya está registrada la factura 0000001', duplicado: true },
      { uid: 'C', error: 'timeout' }
    ]
  }
  assert.deepEqual(documentosNoConfirmados(res, locales).map((d) => d.uid), ['C'])
})
