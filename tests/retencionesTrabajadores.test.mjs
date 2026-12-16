// ============================================================
// DualLedger - Tests de Retenciones de ISLR a trabajadores
// (node:test + assert de node:assert/strict)
// Cubre: cálculo con UT, validación de documento/persona,
// creación normalizada, comprobante, filtros, resumen y
// exportaciones TXT/CSV.
// ============================================================
import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import {
  COLUMNAS_TXT,
  calcularRetencion,
  crearRetencion,
  csvRetencionesTrabajadores,
  datosComprobante,
  exportarRetencionesTrabajadoresTXT,
  filtrarRetenciones,
  resumenRetenciones,
  validarDocumentoPersona,
  validarRetencion
} from '../src/services/retencionesTrabajadores.js'
import { CONCEPTOS_ISLR_SEED } from '../src/services/conceptosSeniat.js'

const OPS = { conceptos: CONCEPTOS_ISLR_SEED, unidadTributaria: 100 }

function retencion(extra = {}) {
  return {
    fechaPago: '2026-03-15',
    comprobante: '00000001',
    beneficiario: 'ANA GARCÍA',
    documento: 'V-20111222-5',
    concepto: '002', // Honorarios profesionales (3 %)
    base: 1000,
    ...extra
  }
}

// ============================================================
// Validación de documento (cédula / RIF)
// ============================================================
describe('validarDocumentoPersona', () => {
  test('cédula con guiones se normaliza', () => {
    const r = validarDocumentoPersona('V-20111222-5')
    assert.equal(r.valido, true)
    assert.equal(r.documento, 'V-20111222-5')
  })

  test('cédula numérica pura asume venezolana', () => {
    const r = validarDocumentoPersona('20111222')
    assert.equal(r.valido, true)
    assert.equal(r.documento, 'V-20111222')
  })

  test('RIF válido pasa con dígito verificador', () => {
    const r = validarDocumentoPersona('J500821484')
    assert.equal(r.valido, true)
    assert.equal(r.documento, 'J-50082148-4')
  })

  test('RIF con dígito inválido se rechaza', () => {
    const r = validarDocumentoPersona('J500821480')
    assert.equal(r.valido, false)
    assert.ok(r.error.length > 0)
  })

  test('texto basura se rechaza', () => {
    assert.equal(validarDocumentoPersona('hola').valido, false)
    assert.equal(validarDocumentoPersona('').valido, false)
  })
})

// ============================================================
// Cálculo
// ============================================================
describe('calcularRetencion', () => {
  test('honorarios 002: 3 % sobre 1.000 = 30', () => {
    const c = calcularRetencion({ concepto: '002', base: 1000 }, OPS)
    assert.equal(c.codigoSeniat, '002')
    assert.equal(c.porcentaje, 3)
    assert.equal(c.monto, 30)
    assert.equal(c.aviso, '')
  })

  test('sustraendo se convierte con la UT', () => {
    // 5 % de 10.000 = 500 − (1 UT × 100) = 400
    const c = calcularRetencion(
      { concepto: '063', base: 10000, sustraendoUt: 1 },
      OPS
    )
    assert.equal(c.sustraendo, 100)
    assert.equal(c.monto, 400)
  })

  test('sin UT configurada el sustraendo es cero', () => {
    const c = calcularRetencion(
      { concepto: '063', base: 10000, sustraendoUt: 1 },
      { conceptos: CONCEPTOS_ISLR_SEED, unidadTributaria: 0 }
    )
    assert.equal(c.sustraendo, 0)
    assert.equal(c.monto, 500)
  })

  test('concepto 001 (sueldos, 0 %) genera cero', () => {
    const c = calcularRetencion({ concepto: '001', base: 5000 }, OPS)
    assert.equal(c.monto, 0)
  })

  test('base mínima no alcanzada → cero con aviso', () => {
    const conceptos = [
      { codigo: '999', codigoSeniat: '999', nombre: 'Prueba', porcentaje: 10, sustraendoUt: 0, baseMinimaUt: 100, activo: true }
    ]
    // baseMinima = 100 UT × 10 = 1.000; base 500 < 1.000
    const c = calcularRetencion({ concepto: '999', base: 500 }, { conceptos, unidadTributaria: 10 })
    assert.equal(c.monto, 0)
    assert.ok(c.aviso.includes('mínima'))
  })

  test('el monto nunca queda negativo', () => {
    const c = calcularRetencion(
      { concepto: '002', base: 10, sustraendoUt: 5 },
      OPS
    )
    assert.equal(c.monto, 0)
  })
})

// ============================================================
// Validación completa
// ============================================================
describe('validarRetencion', () => {
  test('registro completo → válido', () => {
    const r = validarRetencion(retencion(), OPS)
    assert.equal(r.valido, true)
    assert.equal(r.errores.length, 0)
    assert.equal(r.documento, 'V-20111222-5')
  })

  test('sin campos obligatorios → todos los errores', () => {
    const r = validarRetencion({}, OPS)
    assert.equal(r.valido, false)
    assert.ok(r.errores.length >= 5)
  })

  test('fecha con formato inválido se rechaza', () => {
    const r = validarRetencion(retencion({ fechaPago: '15/03/2026' }), OPS)
    assert.equal(r.valido, false)
    assert.ok(r.errores.some((e) => e.includes('AAAA-MM-DD')))
  })

  test('concepto fuera del catálogo se rechaza', () => {
    const r = validarRetencion(retencion({ concepto: 'ZZZ' }), OPS)
    assert.equal(r.valido, false)
    assert.ok(r.errores.some((e) => e.includes('catálogo')))
  })
})

// ============================================================
// Creación
// ============================================================
describe('crearRetencion', () => {
  test('crea el registro normalizado con periodo y cálculo', () => {
    const res = crearRetencion(retencion(), OPS)
    assert.equal(res.ok, true)
    const r = res.retencion
    assert.equal(r.uid, 'rt-2026-03-15-00000001')
    assert.equal(r.periodo, '202603')
    assert.equal(r.documento, 'V-20111222-5')
    assert.equal(r.codigoSeniat, '002')
    assert.equal(r.conceptoNombre, 'Honorarios Profesionales no mercantiles PNR')
    assert.equal(r.monto, 30)
    assert.ok(r.creadoEn)
  })

  test('sin uid propio genera uno estable por fecha+comprobante', () => {
    const a = crearRetencion(retencion(), OPS).retencion
    const b = crearRetencion(retencion(), OPS).retencion
    assert.equal(a.uid, b.uid)
  })

  test('con errores no devuelve retención', () => {
    const res = crearRetencion({ concepto: '002' }, OPS)
    assert.equal(res.ok, false)
    assert.equal(res.retencion, undefined)
    assert.ok(res.errores.length > 0)
  })

  test('resuelve el código legacy HON-PRO → 002', () => {
    const res = crearRetencion(retencion({ concepto: 'HON-PRO' }), OPS)
    assert.equal(res.ok, true)
    assert.equal(res.retencion.concepto, '002')
    assert.equal(res.retencion.codigoSeniat, '002')
  })
})

// ============================================================
// Comprobante oficial
// ============================================================
describe('datosComprobante', () => {
  test('produce el shape que espera htmlComprobanteIslr', () => {
    const r = crearRetencion(retencion(), OPS).retencion
    const d = datosComprobante(r)
    assert.equal(d.numeroComprobante, '00000001')
    assert.equal(d.conceptoCodigo, '002')
    assert.equal(d.baseImponible, 1000)
    assert.equal(d.porcentaje, 3)
    assert.equal(d.montoRetenido, 30)
    assert.equal(d.fechaDeclaracion, '2026-03-15')
    assert.equal(d.rifRetenido, 'V201112225') // sin guiones
    assert.equal(d.nombreRetenido, 'ANA GARCÍA')
  })
})

// ============================================================
// Filtros y resumen
// ============================================================
describe('filtrarRetenciones / resumenRetenciones', () => {
  const lista = [
    crearRetencion(retencion(), OPS).retencion,
    crearRetencion(retencion({
      fechaPago: '2026-04-02',
      comprobante: '00000002',
      beneficiario: 'LUIS PÉREZ',
      concepto: '053',
      base: 2000
    }), OPS).retencion
  ]

  test('búsqueda por beneficiario y comprobante', () => {
    assert.equal(filtrarRetenciones(lista, { busqueda: 'ana' }).length, 1)
    assert.equal(filtrarRetenciones(lista, { busqueda: '00000002' }).length, 1)
    assert.equal(filtrarRetenciones(lista, { busqueda: 'zzz' }).length, 0)
  })

  test('rango de fechas', () => {
    assert.equal(filtrarRetenciones(lista, { desde: '2026-04-01' }).length, 1)
    assert.equal(filtrarRetenciones(lista, { hasta: '2026-03-31' }).length, 1)
    assert.equal(filtrarRetenciones(lista, { desde: '2026-05-01' }).length, 0)
  })

  test('filtro por concepto (clave interna o SENIAT)', () => {
    assert.equal(filtrarRetenciones(lista, { concepto: '053' }).length, 1)
    assert.equal(filtrarRetenciones(lista, { concepto: '002' }).length, 1)
  })

  test('resumen suma base y retenido', () => {
    const r = resumenRetenciones(lista)
    assert.equal(r.registros, 2)
    assert.equal(r.base, 3000)
    assert.equal(r.retenido, 30 + 20) // 3 % de 1.000 + 1 % de 2.000
  })
})

// ============================================================
// Exportaciones
// ============================================================
describe('exportarRetencionesTrabajadoresTXT', () => {
  const lista = [
    crearRetencion(retencion({ fechaPago: '2026-04-02', comprobante: '00000002' }), OPS).retencion,
    crearRetencion(retencion(), OPS).retencion
  ]

  test('cabecera con las 11 columnas y filas ordenadas por fecha', () => {
    const txt = exportarRetencionesTrabajadoresTXT(lista)
    const lineas = txt.split('\r\n')
    assert.equal(lineas[0].split('|').length, COLUMNAS_TXT.length)
    assert.equal(lineas[0], COLUMNAS_TXT.join('|'))
    assert.equal(lineas.length, 3)
    // Orden cronológico: 15/03 antes que 02/04
    assert.ok(lineas[1].startsWith('2026-03-15|'))
    assert.ok(lineas[2].startsWith('2026-04-02|'))
    const fila = lineas[1].split('|')
    assert.equal(fila[1], 'V-20111222-5')
    assert.equal(fila[3], '002')
    assert.equal(fila[5], '1000.00')
    assert.equal(fila[6], '3.00')
    assert.equal(fila[8], '30.00')
    assert.equal(fila[10], '202603')
  })

  test('lista vacía → solo cabecera', () => {
    assert.equal(exportarRetencionesTrabajadoresTXT([]).split('\r\n').length, 1)
  })
})

describe('csvRetencionesTrabajadores', () => {
  test('BOM + separador ; y campos entrecomillados', () => {
    const lista = [crearRetencion(retencion(), OPS).retencion]
    const csv = csvRetencionesTrabajadores(lista)
    assert.ok(csv.startsWith('\uFEFF"FECHA_PAGO";'))
    assert.ok(csv.includes('"ANA GARCÍA"'))
    assert.ok(csv.includes('"1000.00"'))
    assert.equal(csv.split('\r\n').length, 2)
  })

  test('escapa comillas dobles en los datos', () => {
    const lista = [
      crearRetencion(retencion({ beneficiario: 'EMPRESA "X" C.A.' }), OPS).retencion
    ]
    const csv = csvRetencionesTrabajadores(lista)
    assert.ok(csv.includes('"EMPRESA ""X"" C.A."'))
  })
})
