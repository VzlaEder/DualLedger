import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  documentosNoConfirmados,
  TIPO_SYNC_COMPRAS,
  calcularTotalCompras,
  recalcularDocumento,
  validarDocumento,
  prepararDocumento,
  signoDocumento,
  esNotaCredito,
  totalRetenido,
  totalAPagar,
  TIPOS_DOCUMENTO_LIBRO,
  etiquetaTipoDocumento,
  cambiosPorTipoDocumento,
  GRUPOS_IVA,
  tipoTransaccionDel,
  autoCompletarProveedor,
  filtrarDocumentosLocales,
  fechaFiltroValida
} from '../src/services/compras.js'
import { normalizarTipoTransaccionInicial } from '../src/utils/tipoTransaccion.js'

// Los documentos rechazados por la API (o no incluidos en la
// respuesta) deben volver a la cola; si no, se pierden en local.

const locales = [
  { uid: 'A', total: 100 },
  { uid: 'B', total: 200 },
  { uid: 'C', total: 300 }
]

test('documentosNoConfirmados: solo devuelve los que la API no confirmó', () => {
  const res = {
    guardados: 2,
    documentos: [{ uid: 'A' }, { uid: 'B' }],
    errores: [{ uid: 'C', error: 'conflicto' }]
  }
  const pendientes = documentosNoConfirmados(res, locales)
  assert.deepEqual(pendientes.map((d) => d.uid), ['C'])
  assert.equal(TIPO_SYNC_COMPRAS, 'compras_documento')
})

test('documentosNoConfirmados: un error con uid confirmado no se reencola', () => {
  const res = {
    documentos: [{ uid: 'A' }],
    errores: [{ uid: 'A', error: 'duplicado' }, { uid: 'B', error: 'fallo' }]
  }
  assert.deepEqual(
    documentosNoConfirmados(res, locales).map((d) => d.uid),
    ['B', 'C']
  )
})

test('documentosNoConfirmados: sin respuesta, todo vuelve a la cola', () => {
  assert.deepEqual(documentosNoConfirmados(null, locales).map((d) => d.uid), ['A', 'B', 'C'])
  assert.deepEqual(documentosNoConfirmados({}, locales).map((d) => d.uid), ['A', 'B', 'C'])
})

test('documentosNoConfirmados: ignora documentos sin uid', () => {
  const res = { documentos: [{ uid: 'A' }], errores: [] }
  const conBasura = [...locales, { total: 1 }, null]
  assert.deepEqual(documentosNoConfirmados(res, conBasura).map((d) => d.uid), ['B', 'C'])
})

// === Triple IVA, recálculo automático y validación en vivo ===

function factura(extra = {}) {
  return {
    fecha: '15/12/2026',
    rif: 'J500821484',
    porcentajeContribucion: 75,
    totalComprasIVA: 0,
    noGravadas: 0,
    baseNacional: 0, alicuotaNac: 16, creditoFiscalNac: 0,
    baseImportacion: 0, alicuotaImp: 16, creditoFiscalImp: 0,
    baseAdicional: 0, alicuotaAdic: 8, creditoFiscalAdic: 0,
    ...extra
  }
}

test('hay tres grupos de IVA (nacional, importación y adicional)', () => {
  assert.equal(GRUPOS_IVA.length, 3)
  assert.deepEqual(GRUPOS_IVA.map((g) => g.grupo), ['nacional', 'importacion', 'adicional'])
})

test('calcularTotalCompras suma los tres grupos más las no gravadas', () => {
  const r = factura({
    baseNacional: 1000, creditoFiscalNac: 160,
    baseImportacion: 500, creditoFiscalImp: 80,
    baseAdicional: 200, creditoFiscalAdic: 16,
    noGravadas: 50
  })
  assert.equal(calcularTotalCompras(r), 2006)
})

test('recalcularDocumento: al editar la base se recalcula el crédito fiscal del grupo', () => {
  const cambios = recalcularDocumento(factura({ baseAdicional: 300 }), 'baseAdicional')
  assert.equal(cambios.creditoFiscalAdic, 24)
  // y también el total
  assert.equal(cambios.totalComprasIVA, 324)
})

test('recalcularDocumento: al editar la alícuota se recalcula su crédito y el total', () => {
  const cambios = recalcularDocumento(
    factura({ baseAdicional: 100, alicuotaAdic: 8, creditoFiscalAdic: 8 }), 'alicuotaAdic')
  assert.equal(cambios.creditoFiscalAdic, 8)
  assert.equal(cambios.totalComprasIVA, 108, 'base 100 + CF 8')
})

test('recalcularDocumento: editar el total no lo pisa', () => {
  const cambios = recalcularDocumento(factura({ baseNacional: 100 }), 'totalComprasIVA')
  assert.deepEqual(cambios, {})
})

test('recalcularDocumento: editar un crédito manual recalcula el total pero no el crédito', () => {
  const cambios = recalcularDocumento(
    factura({ baseNacional: 100, creditoFiscalNac: 5 }), 'creditoFiscalNac')
  assert.equal(cambios.creditoFiscalNac, undefined, 'no se pisa la edición manual')
  assert.equal(cambios.totalComprasIVA, 105)
})

test('validarDocumento: una factura cuadrada no genera avisos', () => {
  const r = factura({
    totalComprasIVA: 1376,
    baseNacional: 1000, creditoFiscalNac: 160,
    baseAdicional: 200, creditoFiscalAdic: 16,
    retIVA: 120 // 1000 × 16% × 75%
  })
  assert.deepEqual(validarDocumento(r), [])
})

test('validarDocumento: avisa si el total no cuadra con los componentes', () => {
  const r = factura({ totalComprasIVA: 999, baseNacional: 1000, creditoFiscalNac: 160 })
  const avisos = validarDocumento(r)
  assert.ok(avisos.some((a) => a.campo === 'totalComprasIVA'))
})

test('validarDocumento: avisa si el crédito fiscal no corresponde a base × alícuota', () => {
  const r = factura({
    totalComprasIVA: 1116, baseNacional: 1000, creditoFiscalNac: 100
  })
  const avisos = validarDocumento(r)
  assert.ok(avisos.some((a) => a.campo === 'creditoFiscalNac'))
})

test('validarDocumento: error sin fecha ni RIF; aviso de RIF mal formado', () => {
  const avisos = validarDocumento({ rif: 'XX', totalComprasIVA: 0, retIVA: 0 })
  assert.ok(avisos.some((a) => a.campo === 'fecha' && a.nivel === 'error'))
  assert.ok(avisos.some((a) => a.campo === 'rif'))
})

test('validarDocumento: nota de crédito con montos positivos avisa', () => {
  const r = factura({ tipoDocumento: 'nota_credito', totalComprasIVA: 100, noGravadas: 100 })
  assert.ok(validarDocumento(r).some((a) => /negativos/.test(a.mensaje)))
})

test('nota de crédito: signo negativo en el libro', () => {
  assert.equal(esNotaCredito({ tipoDocumento: 'nota_credito' }), true)
  assert.equal(signoDocumento({ tipoDocumento: 'nota_credito' }), -1)
  assert.equal(signoDocumento({ tipoDocumento: 'factura' }), 1)
  assert.equal(signoDocumento({}), 1)
})

// === Facturas de exportación ===

test('los tipos del libro incluyen la factura de exportación', () => {
  const tipos = TIPOS_DOCUMENTO_LIBRO.map((t) => t.value)
  for (const t of ['factura', 'nota_credito', 'nota_debito', 'factura_exportacion']) {
    assert.ok(tipos.includes(t), t)
  }
  assert.equal(etiquetaTipoDocumento('factura_exportacion'), 'Factura Exportación')
  assert.equal(etiquetaTipoDocumento('desconocido'), 'desconocido')
  assert.equal(etiquetaTipoDocumento(''), 'Factura')
})

test('clasificar como exportación deja la alícuota nacional en 0', () => {
  const r = cambiosPorTipoDocumento('factura_exportacion')
  assert.equal(r.tipoDocumento, 'factura_exportacion')
  assert.equal(r.alicuotaNac, 0)
  assert.equal(r.creditoFiscalNac, 0)
  // Volver a factura restablece el 16 %.
  assert.equal(cambiosPorTipoDocumento('factura').alicuotaNac, 16)
  // Las notas solo cambian el tipo cuando no hay montos (y fijan su
  // código de transacción, nunca el "01 - Reg" de las facturas).
  assert.deepEqual(cambiosPorTipoDocumento('nota_credito'), { tipoDocumento: 'nota_credito', tipoTransaccion: '03 -Ajus' })
  assert.equal(cambiosPorTipoDocumento('factura').tipoTransaccion, '01 -Reg')
  assert.equal(cambiosPorTipoDocumento('nota_debito').tipoTransaccion, '03 -Ajus')
  assert.equal(cambiosPorTipoDocumento('factura_exportacion').tipoTransaccion, '01 -Reg')
})

// === Tipo de transacción automático (columna del SENIAT) ===
// El cliente pide: una compra SIEMPRE "01 - Reg"; otro valor solo en
// notas de crédito/débito.

test('una factura siempre guarda "01 - Reg" aunque el origen traiga otra cosa', () => {
  assert.equal(tipoTransaccionDel({ tipoDocumento: 'factura', tipoTransaccion: 'CONTADO' }), '01 -Reg')
  assert.equal(tipoTransaccionDel({ tipoDocumento: 'factura', tipoTransaccion: 'Crédito' }), '01 -Reg')
  assert.equal(tipoTransaccionDel({ tipoDocumento: 'factura' }), '01 -Reg')
  assert.equal(tipoTransaccionDel({}), '01 -Reg')
  assert.equal(tipoTransaccionDel({ tipoDocumento: 'factura_exportacion' }), '01 -Reg')
})

test('una nota de crédito/débito usa su propio código', () => {
  // Sin valor o con algo que no es un código -> su código.
  assert.equal(tipoTransaccionDel({ tipoDocumento: 'nota_credito' }), '03 -Ajus')
  assert.equal(tipoTransaccionDel({ tipoDocumento: 'nota_debito', tipoTransaccion: '' }), '03 -Ajus')
  assert.equal(tipoTransaccionDel({ tipoDocumento: 'nota_credito', tipoTransaccion: 'EFECTIVO' }), '03 -Ajus')
  // Un código elegido a mano se respeta (el "01 -Reg" genérico ya se
  // cambió antes, al cargar el documento: ver applyNotaAdjustments).
  assert.equal(tipoTransaccionDel({ tipoDocumento: 'nota_credito', tipoTransaccion: '02 - Affect' }), '02 - Affect')
  assert.equal(tipoTransaccionDel({ tipoDocumento: 'nota_debito', tipoTransaccion: '03 -Ajus' }), '03 -Ajus')
  assert.equal(tipoTransaccionDel({ tipoDocumento: 'nota_debito', tipoTransaccion: '01 -Reg' }), '01 -Reg')
})

test('al cargar una nota del OCR el "01 - Reg" genérico se cambia por el suyo', () => {
  assert.equal(normalizarTipoTransaccionInicial({ tipoDocumento: 'nota_credito', tipoTransaccion: '01 -Reg' }), '03 -Ajus')
  assert.equal(normalizarTipoTransaccionInicial({ tipoDocumento: 'nota_debito', tipoTransaccion: '' }), '03 -Ajus')
  assert.equal(normalizarTipoTransaccionInicial({ tipoDocumento: 'nota_credito', tipoTransaccion: '02 - Affect' }), '02 - Affect')
  // Las facturas quedan como están (se fuerzan al guardar).
  assert.equal(normalizarTipoTransaccionInicial({ tipoDocumento: 'factura', tipoTransaccion: 'CONTADO' }), 'CONTADO')
})

// === Dirección del proveedor (pedido del cliente: "no carga la dirección") ===

test('al elegir proveedor la dirección fiscal se carga desde su ficha', () => {
  const prov = { rif: 'J500821484', nombre: 'GRUPO HIERROCA, C.A.', direccionFiscal: 'Av 2 San Juan, Carache' }
  const cambios = autoCompletarProveedor({ rif: 'J500821484' }, prov)
  assert.equal(cambios.direccionFiscal, 'Av 2 San Juan, Carache')
  // Si la ficha solo trae "direccion", se usa esa.
  const soloDireccion = autoCompletarProveedor({}, { nombre: 'X', direccion: 'Calle 5, Valencia' })
  assert.equal(soloDireccion.direccionFiscal, 'Calle 5, Valencia')
  // El RIF del documento también se completa si el registro no lo trae.
  assert.equal(autoCompletarProveedor({}, prov).rif, 'J500821484')
  assert.equal(autoCompletarProveedor({ rif: 'J-11111111-2' }, prov).rif, undefined, 'no pisa el RIF que ya trae el documento')
})

test('la dirección del documento no se pisa salvo que el usuario elija el proveedor', () => {
  const prov = { rif: 'J1', nombre: 'X', direccionFiscal: 'Del maestro' }
  // Sin forzar: solo completa lo vacío.
  const cambios = autoCompletarProveedor({ direccionFiscal: 'Traída por el OCR' }, prov)
  assert.equal(cambios.direccionFiscal, undefined)
  // Con forzar (selección explícita) gana el maestro.
  const forzado = autoCompletarProveedor({ direccionFiscal: 'Traída por el OCR' }, prov, { forzar: true })
  assert.equal(forzado.direccionFiscal, 'Del maestro')
})

test('clasificar una nota de crédito niega todos los montos (incluida Ret IVA)', () => {
  const r = cambiosPorTipoDocumento('nota_credito', factura({
    baseNacional: 69515.42, creditoFiscalNac: 11122.47, totalComprasIVA: 80637.89, retIVA: 11122.47
  }))
  assert.equal(r.baseNacional, -69515.42)
  assert.equal(r.creditoFiscalNac, -11122.47)
  assert.equal(r.totalComprasIVA, -80637.89)
  assert.equal(r.retIVA, -11122.47, 'la Ret IVA también resta en la NC')
})

test('una nota de crédito ya negativa no se vuelve positiva (idempotente)', () => {
  const una = cambiosPorTipoDocumento('nota_credito', factura({ totalComprasIVA: 100 }))
  const dos = cambiosPorTipoDocumento('nota_credito', { ...factura(), ...una })
  assert.equal(dos.totalComprasIVA, -100)
})

test('volver a factura o pasar a nota de débito deja los montos positivos', () => {
  const neg = factura({ totalComprasIVA: -100, baseNacional: -80, retIVA: -8 })
  assert.equal(cambiosPorTipoDocumento('factura', neg).totalComprasIVA, 100)
  assert.equal(cambiosPorTipoDocumento('factura', neg).baseNacional, 80)
  assert.equal(cambiosPorTipoDocumento('nota_debito', neg).retIVA, 8)
})

// === Retenciones del documento (Ret ISLR 1 y 2) ===

test('totalRetenido suma Ret IVA + Ret ISLR 1 + Ret ISLR 2 (caso del sistema anterior)', () => {
  const r = { retIVA: 806.96, retIslr1: 133, retIslr2: 0, totalComprasIVA: 7800.63 }
  assert.equal(totalRetenido(r), 939.96)
  assert.equal(totalAPagar(r), 6860.67)
})

test('totalRetenido: sin retenciones es 0 y el total a pagar es el total', () => {
  assert.equal(totalRetenido({}), 0)
  assert.equal(totalAPagar({ totalComprasIVA: 100 }), 100)
  // I.S.L.R. 1 y 2 son informativos: no suman al retenido.
  assert.equal(totalRetenido({ retIVA: 10, islr1: 99, islr2: 99 }), 10)
})

// === Ámbito (destino Compra / Venta) ===

// prepararDocumento es el que decide qué viaja al back: el ámbito va
// en el campo propio y replicado dentro de payload (JSONB), para que
// al regenerar asientos desde el servidor la venta no se reclassify
// como compra.
test('prepararDocumento: el ámbito de destino viaja en ambito y payload', () => {
  const venta = prepararDocumento({ uid: 'V1', ambito: 'ventas' })
  assert.equal(venta.ambito, 'ventas')
  assert.equal(venta.payload.ambito, 'ventas')

  const compra = prepararDocumento({ uid: 'C1' })
  assert.equal(compra.ambito, 'compras')
  assert.equal(compra.payload.ambito, 'compras')

  // Un registro con el ámbito solo dentro del payload también se lee.
  const porPayload = prepararDocumento({ uid: 'V2', payload: { ambito: 'ventas' } })
  assert.equal(porPayload.ambito, 'ventas')
})

// El cliente pidió que el número de control lleve siempre 00- al
// inicio, sin importar de dónde venga el registro (OCR, Excel o
// edición manual).
test('prepararDocumento: el número de control se guarda con el prefijo 00-', () => {
  assert.equal(prepararDocumento({ uid: 'C1', nroControl: '005367' }).nroControl, '00-005367')
  assert.equal(prepararDocumento({ uid: 'C2', nroControl: '00-005367' }).nroControl, '00-005367')
  assert.equal(prepararDocumento({ uid: 'C3', nroControl: '00-0' }).nroControl, '00-0', 'el comodín se respeta')
  assert.equal(prepararDocumento({ uid: 'C4' }).nroControl, '')
})

// Punto 11: las observaciones libres del usuario (marca, modelo, año
// del activo) viajan con el documento hacia la API.
test('prepararDocumento: conserva las observaciones y quedan vacías por defecto', () => {
  assert.equal(
    prepararDocumento({ uid: 'C5', observaciones: 'Camioneta Toyota Hilux 2019' }).observaciones,
    'Camioneta Toyota Hilux 2019'
  )
  assert.equal(prepararDocumento({ uid: 'C6' }).observaciones, '')
})

// La validación fiscal se muestra en vivo mientras se edita: en ventas
// el RIF faltante es del cliente, no del proveedor.
test('validarDocumento: el RIF faltante nombra al cliente en ventas y al proveedor en compras', () => {
  const enVenta = validarDocumento({ ambito: 'ventas' })
  const msgVenta = enVenta.find((a) => a.campo === 'rif' && a.nivel === 'error')
  assert.ok(msgVenta, 'ventas sin RIF debe señalar el campo rif')
  assert.equal(msgVenta.mensaje, 'Falta el RIF del cliente')

  const enCompra = validarDocumento({ ambito: 'compras' })
  const msgCompra = enCompra.find((a) => a.campo === 'rif' && a.nivel === 'error')
  assert.ok(msgCompra, 'compras sin RIF debe señalar el campo rif')
  assert.equal(msgCompra.mensaje, 'Falta el RIF del proveedor')
})

// ============================================================
// Modo local: cuando la API no responde, la vista de Documentos
// sigue recibiendo los filtros. Si no se aplicaran, buscar por
// proveedor devolvería la lista completa del navegador.
// ============================================================

const docsLocales = [
  { uid: 'A', rif: 'J-50082148-4', nombreRazon: 'PROVEEDOR PRUEBA PUNTO 11 C.A.', fecha: '15/12/2026', estado: 'VALIDADO' },
  { uid: 'B', rif: 'V12345678', nombreRazon: 'MENDEZ & ASOCIADOS', fecha: '02/01/2027', estado: 'BORRADOR' },
  { uid: 'C', rif: 'J500821484', nombreRazon: 'GRUPO HIERROCA C.A.', fecha: '31/12/2026', estado: 'VALIDADO' }
]

test('filtrarDocumentosLocales busca por nombre del proveedor', () => {
  const r = filtrarDocumentosLocales(docsLocales, { proveedor: 'prueba punto 11' })
  assert.deepEqual(r.map((d) => d.uid), ['A'])
  const porParte = filtrarDocumentosLocales(docsLocales, { proveedor: 'hierroca' })
  assert.deepEqual(porParte.map((d) => d.uid), ['C'])
})

test('filtrarDocumentosLocales acepta el RIF completo y una parte', () => {
  assert.deepEqual(filtrarDocumentosLocales(docsLocales, { rif: 'J-50082148-4' }).map((d) => d.uid), ['A', 'C'])
  assert.deepEqual(filtrarDocumentosLocales(docsLocales, { rif: '12345678' }).map((d) => d.uid), ['B'])
})

test('filtrarDocumentosLocales aplica el rango de fechas (DD/MM/AAAA)', () => {
  const r = filtrarDocumentosLocales(docsLocales, { desde: '31/12/2026' })
  assert.deepEqual(r.map((d) => d.uid), ['B', 'C'], 'descarta las anteriores al 31/12/2026')
  const rango = filtrarDocumentosLocales(docsLocales, { desde: '01/01/2027', hasta: '02/01/2027' })
  assert.deepEqual(rango.map((d) => d.uid), ['B'])
})

test('filtrarDocumentosLocales sin filtros devuelve todo y con estado lo separa', () => {
  assert.equal(filtrarDocumentosLocales(docsLocales, {}).length, 3)
  assert.deepEqual(filtrarDocumentosLocales(docsLocales, { estado: 'BORRADOR' }).map((d) => d.uid), ['B'])
})

test('filtrarDocumentosLocales compara el estado sin distinguir mayúsculas', () => {
  assert.deepEqual(filtrarDocumentosLocales(docsLocales, { estado: 'validado' }).map((d) => d.uid), ['A', 'C'])
  assert.deepEqual(filtrarDocumentosLocales(docsLocales, { estado: 'borrador' }).map((d) => d.uid), ['B'])
})

// ============================================================
// Fechas de los filtros Desde/Hasta: si vienen mal escritas la
// vista debe avisar en pantalla; si no, el back las descarta en
// silencio y el resultado parece un listado sin filtro.
// ============================================================

test('fechaFiltroValida acepta vacío y los dos formatos del placeholder', () => {
  assert.equal(fechaFiltroValida(''), true)
  assert.equal(fechaFiltroValida('   '), true)
  assert.equal(fechaFiltroValida('31/12/2026'), true)
  assert.equal(fechaFiltroValida('01/01/2027'), true)
  assert.equal(fechaFiltroValida('2026-12-31'), true)
})

test('fechaFiltroValida rechaza fechas imposibles y textos sueltos', () => {
  assert.equal(fechaFiltroValida('32/13/2026'), false)
  assert.equal(fechaFiltroValida('31/02/2026'), false, 'febrero no tiene 31')
  assert.equal(fechaFiltroValida('ayer'), false)
  assert.equal(fechaFiltroValida('31-12-26'), true, 'año de dos dígitos como en el back')
  assert.equal(fechaFiltroValida('31/12/26'), true)
})
