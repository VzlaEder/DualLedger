// ============================================================
// DualLedger - Tests del asiento manual del Libro Diario
// Cubre: validación (fecha, concepto, líneas, cuadre), la
// construcción del asiento (uid estable, apartado 'manual') y
// que ambitoDeAsiento lo clasifique aparte de compras/ventas.
// ============================================================
import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import {
  validarAsientoManual,
  crearAsientoManual,
  editarAsiento,
  ambitoDeAsiento,
  libroDiario
} from '../src/services/contabilizar.js'

function linea(cuenta, debe, haber) {
  return { cuenta, debe, haber }
}

const VALIDA = {
  fecha: '2026-12-30',
  concepto: 'Nómina de diciembre',
  lineas: [
    linea('6.1.1.04.002', 1000, 0),
    linea('2.1.1.01.001', 0, 1000)
  ]
}

describe('validarAsientoManual', () => {
  test('acepta un asiento que cuadra', () => {
    const r = validarAsientoManual(VALIDA)
    assert.equal(r.valido, true)
    assert.deepEqual(r.errores, [])
    assert.equal(r.totalDebe, 1000)
    assert.equal(r.totalHaber, 1000)
  })

  test('rechaza fecha ausente o mal formada', () => {
    assert.equal(validarAsientoManual({ ...VALIDA, fecha: '' }).valido, false)
    assert.equal(validarAsientoManual({ ...VALIDA, fecha: '30/12/2026' }).valido, false)
  })

  test('rechaza concepto vacío', () => {
    const r = validarAsientoManual({ ...VALIDA, concepto: '   ' })
    assert.equal(r.valido, false)
    assert.ok(r.errores.some((e) => e.includes('concepto')))
  })

  test('exige al menos 2 líneas', () => {
    const r = validarAsientoManual({ ...VALIDA, lineas: [linea('6.1.1.04.002', 100, 0)] })
    assert.equal(r.valido, false)
    assert.ok(r.errores.some((e) => e.includes('2 líneas')))
  })

  test('exige cuenta en cada línea', () => {
    const r = validarAsientoManual({
      ...VALIDA,
      lineas: [linea('', 1000, 0), linea('2.1.1.01.001', 0, 1000)]
    })
    assert.equal(r.valido, false)
    assert.ok(r.errores.some((e) => e.includes('línea 1')))
  })

  test('una línea no puede llevar Debe y Haber a la vez', () => {
    const r = validarAsientoManual({
      ...VALIDA,
      lineas: [linea('6.1.1.04.002', 500, 500), linea('2.1.1.01.001', 0, 1000)]
    })
    assert.equal(r.valido, false)
    assert.ok(r.errores.some((e) => e.includes('Debe y en Haber')))
  })

  test('una línea sin importes no vale', () => {
    const r = validarAsientoManual({
      ...VALIDA,
      lineas: [linea('6.1.1.04.002', 1000, 0), linea('2.1.1.01.001', 0, 0)]
    })
    assert.equal(r.valido, false)
    assert.ok(r.errores.some((e) => e.includes('línea 2')))
  })

  test('no acepta montos negativos', () => {
    const r = validarAsientoManual({
      ...VALIDA,
      lineas: [linea('6.1.1.04.002', -1000, 0), linea('2.1.1.01.001', 0, 1000)]
    })
    assert.equal(r.valido, false)
    assert.ok(r.errores.some((e) => e.includes('negativos')))
  })

  test('rechaza un asiento descuadrado y dice cuánto falta', () => {
    const r = validarAsientoManual({
      ...VALIDA,
      lineas: [linea('6.1.1.04.002', 900, 0), linea('2.1.1.01.001', 0, 1000)]
    })
    assert.equal(r.valido, false)
    assert.ok(r.errores.some((e) => e.includes('cuadrar')))
    assert.equal(r.totalDebe, 900)
    assert.equal(r.totalHaber, 1000)
  })

  test('rechaza un asiento por 0,00', () => {
    const r = validarAsientoManual({
      ...VALIDA,
      lineas: [linea('6.1.1.04.002', 0, 0), linea('2.1.1.01.001', 0, 0)]
    })
    assert.equal(r.valido, false)
  })
})

describe('las marcas para pintar en rojo', () => {
  test('un asiento válido no marca nada', () => {
    const m = validarAsientoManual(VALIDA).marcas
    assert.equal(m.fecha, false)
    assert.equal(m.concepto, false)
    assert.deepEqual(m.lineas, [
      { cuenta: false, importe: false },
      { cuenta: false, importe: false }
    ])
  })

  test('marca fecha y concepto cuando faltan', () => {
    const m = validarAsientoManual({ ...VALIDA, fecha: '', concepto: ' ' }).marcas
    assert.equal(m.fecha, true)
    assert.equal(m.concepto, true)
  })

  test('marca la línea que no tiene cuenta', () => {
    const m = validarAsientoManual({
      ...VALIDA,
      lineas: [linea('', 1000, 0), linea('2.1.1.01.001', 0, 1000)]
    }).marcas
    assert.equal(m.lineas[0].cuenta, true)
    assert.equal(m.lineas[0].importe, false)
    assert.equal(m.lineas[1].cuenta, false)
  })

  test('marca la línea sin importe y la que tiene ambos lados', () => {
    const m = validarAsientoManual({
      ...VALIDA,
      lineas: [linea('6.1.1.04.002', 500, 500), linea('2.1.1.01.001', 0, 0)]
    }).marcas
    assert.equal(m.lineas[0].importe, true)
    assert.equal(m.lineas[0].cuenta, false)
    assert.equal(m.lineas[1].importe, true)
  })

  test('la marca desaparece cuando se corrige el campo', () => {
    const mala = validarAsientoManual({ ...VALIDA, concepto: '' }).marcas
    assert.equal(mala.concepto, true)
    const buena = validarAsientoManual({ ...VALIDA, concepto: 'Ajuste' }).marcas
    assert.equal(buena.concepto, false)
  })
})

describe('crearAsientoManual', () => {
  test('construye el asiento con su forma de persistencia', () => {
    const a = crearAsientoManual({ ...VALIDA, numeroDocumento: 'MAN-0001' })
    assert.equal(a.tipo, 'manual')
    assert.equal(a.ambito, 'manual')
    assert.equal(a.origen, 'manual')
    assert.equal(a.fecha, '2026-12-30')
    assert.equal(a.numeroDocumento, 'MAN-0001')
    assert.equal(a.descripcion, 'Nómina de diciembre')
    assert.equal(a.totalDebe, 1000)
    assert.equal(a.totalHaber, 1000)
    assert.equal(a.cuadrado, true)
    assert.equal(a.lineas.length, 2)
    // El concepto del asiento se copia a cada línea (lo que pinta el diario).
    assert.ok(a.lineas.every((l) => l.concepto === 'Nómina de diciembre'))
  })

  test('el uid es estable y lleva el prefijo manual:', () => {
    const a = crearAsientoManual({ ...VALIDA, id: 'man-123' })
    assert.equal(a.uid, 'manual:man-123')
    assert.equal(a.uidOrigen, 'man-123')
    // Regenerarlo con el mismo id produce el MISMO uid (sin duplicados).
    const b = crearAsientoManual({ ...VALIDA, id: 'man-123' })
    assert.equal(b.uid, a.uid)
  })

  test('genera un id propio si no se pasa', () => {
    const a = crearAsientoManual(VALIDA)
    const b = crearAsientoManual(VALIDA)
    assert.ok(a.uid.startsWith('manual:man-'))
    assert.notEqual(a.uid, b.uid)
  })

  test('lanza con el primer problema de validación', () => {
    assert.throws(
      () => crearAsientoManual({ ...VALIDA, fecha: '' }),
      (e) => e.message.includes('fecha')
    )
  })
})

describe('ambitoDeAsiento con asientos manuales', () => {
  test('un asiento manual es apartado "manual"', () => {
    assert.equal(ambitoDeAsiento({ ambito: 'manual' }), 'manual')
    assert.equal(ambitoDeAsiento({ tipo: 'manual' }), 'manual')
    assert.equal(ambitoDeAsiento(crearAsientoManual(VALIDA)), 'manual')
  })

  test('compras y ventas no cambian de significado', () => {
    assert.equal(ambitoDeAsiento({ ambito: 'ventas' }), 'ventas')
    assert.equal(ambitoDeAsiento({ tipo: 'venta' }), 'ventas')
    assert.equal(ambitoDeAsiento({ ambito: 'compras' }), 'compras')
    assert.equal(ambitoDeAsiento({}), 'compras')
    assert.equal(ambitoDeAsiento(null), 'compras')
  })

  test('el Libro Diario lo lista y lo filtra por apartado "manual"', () => {
    const manual = crearAsientoManual({ ...VALIDA, id: 'man-1' })
    const compra = {
      uid: 'compras:doc-1',
      tipo: 'compras',
      ambito: 'compras',
      fecha: '2026-12-30',
      lineas: [],
      totalDebe: 5,
      totalHaber: 5
    }
    const todos = libroDiario([manual, compra])
    assert.equal(todos.length, 1)
    assert.equal(todos[0].asientos.length, 2)

    const soloManual = libroDiario([manual, compra], { ambito: 'manual' })
    assert.equal(soloManual.length, 1)
    assert.equal(soloManual[0].asientos.length, 1)
    assert.equal(soloManual[0].asientos[0].uid, 'manual:man-1')

    const soloCompras = libroDiario([manual, compra], { ambito: 'compras' })
    assert.equal(soloCompras[0].asientos.length, 1)
    assert.equal(soloCompras[0].asientos[0].uid, 'compras:doc-1')
  })
})

// ============================================================
// Edición de un asiento existente (punto 8)
// ============================================================
describe('editarAsiento', () => {
  const original = {
    uid: 'compras:doc-9',
    tipo: 'compras',
    ambito: 'compras',
    fecha: '2026-12-01',
    numeroDocumento: 'FC-000123',
    proveedor: 'Proveedor C.A.',
    rif: 'J-12345678-9',
    descripcion: 'Compra de materiales',
    origen: 'compras',
    uidOrigen: 'doc-9',
    lineas: [
      { cuenta: '1.1.1.01.001', debe: 100, haber: 0, concepto: 'Compra de materiales' },
      { cuenta: '2.1.1.01.001', debe: 0, haber: 100, concepto: 'Compra de materiales' }
    ],
    totalDebe: 100,
    totalHaber: 100,
    cuadrado: true,
    estado: 'contabilizado',
    creadoEn: '2026-12-01T10:00:00.000Z'
  }

  test('cambia fecha, concepto e importes conservando identidad', () => {
    const e = editarAsiento(original, {
      fecha: '2026-12-15',
      concepto: 'Corregido',
      lineas: [
        linea('1.1.1.01.001', 250, 0),
        linea('2.1.1.01.001', 0, 250)
      ]
    })
    // Identidad intacta
    assert.equal(e.uid, 'compras:doc-9')
    assert.equal(e.numeroDocumento, 'FC-000123')
    assert.equal(e.origen, 'compras')
    assert.equal(e.estado, 'contabilizado')
    // Cambios aplicados
    assert.equal(e.fecha, '2026-12-15')
    assert.equal(e.descripcion, 'Corregido')
    assert.equal(e.totalDebe, 250)
    assert.equal(e.totalHaber, 250)
    assert.equal(e.lineas[0].concepto, 'Corregido')
  })

  test('queda marcado como modificado (la regeneración lo respeta)', () => {
    const e = editarAsiento(original, VALIDA)
    assert.equal(e.modificado, true)
    assert.ok(e.modificadoEn)
  })

  test('el asiento debe seguir cuadrando', () => {
    assert.throws(
      () => editarAsiento(original, {
        fecha: '2026-12-15',
        concepto: 'Mal',
        lineas: [linea('1.1.1.01.001', 100, 0), linea('2.1.1.01.001', 0, 50)]
      }),
      /cuadrar/
    )
  })

  test('rechaza entrada inválida sin tocar el original', () => {
    assert.throws(() => editarAsiento(original, { fecha: '', concepto: '', lineas: [] }))
    assert.equal(original.modificado, undefined)
    assert.equal(original.fecha, '2026-12-01')
  })
})
