// ============================================================
// DualLedger - Tests del módulo Contabilizar (node:test)
// Cubre: asientos de facturas (FC/NC), retenciones IVA/ISLR,
// nómina (líneas planas y agrupadas), período completo con
// payload real y exportaciones TXT/CSV.
// ============================================================
import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import {
  TIPOS_ASIENTO,
  ESTADOS_CONTAB,
  CUENTAS_REQUERIDAS,
  validarCuentasRequeridas,
  generarAsientoFactura,
  generarAsientoRetencionIVA,
  generarAsientoRetencionISLR,
  generarAsientoNomina,
  generarAsientosPeriodo,
  exportarAsientosTXT,
  exportarAsientosCSV
} from '../src/services/contabilizar.js'

// Utilidades locales (idénticas a las del servicio)
function num(v, def = 0) {
  const n = Number(v)
  return isFinite(n) ? n : def
}
function red(v, d = 2) {
  const f = Math.pow(10, d)
  return Math.round(num(v) * f) / f
}

// Suma de una parte del asiento (debe o haber)
function suma(asiento, lado) {
  return red((asiento.lineas || []).reduce((s, l) => s + num(l[lado]), 0))
}

// ============================================================
// Fixture: documento con la forma REAL que produce
// comprasDiarias.js → { origenModulo, factura, totales, retenciones }
// ============================================================
function docReal(extra = {}) {
  return {
    uid: 'doc-fc-1',
    fecha: '2026-03-15',
    rif: 'J-12345678-9',
    nombreRazon: 'PROVEEDOR DEMO C.A.',
    estado: 'VALIDADO',
    payload: {
      origenModulo: 'compras_diarias',
      factura: {
        uid: 'doc-fc-1',
        tipoDocumento: 'factura',
        nroFactura: 'FC-000123',
        nroControl: '00-000123',
        fechaEmision: '2026-03-15',
        proveedorRif: 'J-12345678-9',
        proveedorNombre: 'PROVEEDOR DEMO C.A.',
        porcentajeContribucion: 75,
        codigoCuenta: '6.1.1.01.010'
      },
      totales: {
        subtotal: 1000,
        baseImponible: 1000,
        iva: 160,
        igtf: 0,
        totalGeneral: 1160
      },
      retenciones: {
        alicuota: 16,
        retIva: 120, // 75% de 160
        comprobanteIVA: '00000001',
        retIslr: 60,
        comprobanteISLR: '00000002',
        fechaRetencion: '2026-03-20',
        detalleIslr: {
          codigoSeniat: '001',
          nombre: 'Honorarios profesionales',
          porcentaje: 10,
          base: 1000,
          sustraendoUt: 0
        }
      },
      ...extra
    }
  }
}

// ============================================================
// Catálogos y validación de cuentas
// ============================================================
describe('Catálogos', () => {
  test('TIPOS_ASIENTO cubre compras, retenciones y nómina', () => {
    const values = TIPOS_ASIENTO.map((t) => t.value)
    for (const esperado of ['compras', 'nota_credito', 'nota_debito', 'retencion_iva', 'retencion_islr', 'nomina']) {
      assert.ok(values.includes(esperado), `falta tipo ${esperado}`)
    }
  })

  test('ESTADOS_CONTAB tiene los 4 estados', () => {
    const values = ESTADOS_CONTAB.map((e) => e.value)
    assert.deepEqual(values, ['pendiente', 'generado', 'contabilizado', 'anulado'])
  })

  test('CUENTAS_REQUERIDAS incluye proveedores y retenciones', () => {
    const claves = CUENTAS_REQUERIDAS.map((c) => c.clave)
    for (const clave of ['proveedores', 'retIva', 'retIslr']) {
      assert.ok(claves.includes(clave), `falta cuenta ${clave}`)
    }
  })
})

describe('validarCuentasRequeridas', () => {
  test('sin cuentas → todas faltantes', () => {
    const r = validarCuentasRequeridas([])
    assert.ok(Array.isArray(r.faltantes))
    assert.ok(r.faltantes.length >= 3)
    assert.equal(r.valido, false)
  })

  test('con las cuentas requeridas (códigos ejemplo) → válido', () => {
    const cuentas = CUENTAS_REQUERIDAS.map((c) => ({
      codigo: c.ejemplo,
      nombre: `Cuenta ${c.clave}`
    }))
    const r = validarCuentasRequeridas(cuentas)
    assert.equal(r.valido, true)
    assert.equal(r.faltantes.length, 0)
  })

  test('falta una cuenta → aparece en faltantes', () => {
    const cuentas = CUENTAS_REQUERIDAS
      .filter((c) => c.clave !== 'retIva')
      .map((c) => ({ codigo: c.ejemplo, nombre: c.etiqueta }))
    const r = validarCuentasRequeridas(cuentas)
    assert.equal(r.valido, false)
    assert.ok(r.faltantes.some((f) => f.clave === 'retIva'))
  })
})

// ============================================================
// Asiento de factura
// ============================================================
describe('generarAsientoFactura (forma real de payload)', () => {
  test('FC cuadrada: gasto + IVA = retenciones + neto al proveedor', () => {
    const a = generarAsientoFactura(docReal())
    assert.equal(a.tipo, 'compras')
    assert.equal(a.numeroDocumento, 'FC-000123')
    assert.ok(a.descripcion.includes('PROVEEDOR DEMO C.A.'))
    // DEBE: gasto 1000 + IVA 160 = 1160
    assert.equal(suma(a, 'debe'), 1160)
    // HABER: ret IVA 120 + ret ISLR 60 + neto 980 = 1160
    assert.equal(suma(a, 'haber'), 1160)
    assert.equal(a.totalDebe, a.totalHaber)
    assert.equal(a.cuadrado, true)
    // El neto a pagar descuenta las retenciones
    const proveedor = a.lineas.find((l) => l.cuenta === '2.1.1.01.001')
    assert.equal(proveedor.haber, 980)
  })

  test('usa la cuenta contable de la factura (codigoCuenta)', () => {
    const a = generarAsientoFactura(docReal())
    const gasto = a.lineas.find((l) => l.concepto.includes('Gasto'))
    assert.equal(gasto.cuenta, '6.1.1.01.010')
  })

  test('nota de crédito invierte signos y sigue cuadrando', () => {
    const doc = docReal()
    doc.payload.factura.tipoDocumento = 'nota_credito'
    doc.payload.factura.nroFactura = 'NC-000045'
    const a = generarAsientoFactura(doc)
    assert.equal(a.numeroDocumento, 'NC-000045')
    assert.equal(a.cuadrado, true)
    assert.equal(suma(a, 'debe'), suma(a, 'haber'))
    // La nota de crédito genera una línea de gasto en HABER
    const gasto = a.lineas.find((l) => l.concepto.includes('Gasto'))
    assert.equal(gasto.haber, 1000)
    assert.equal(gasto.debe, 0)
  })

  test('factura sin retenciones: solo gasto, IVA y proveedor', () => {
    const doc = docReal()
    doc.payload.retenciones = { alicuota: 16, retIva: 0, retIslr: 0 }
    const a = generarAsientoFactura(doc)
    assert.equal(a.cuadrado, true)
    assert.equal(suma(a, 'debe'), 1160)
    assert.equal(suma(a, 'haber'), 1160)
    const proveedor = a.lineas.find((l) => l.cuenta === '2.1.1.01.001')
    assert.equal(proveedor.haber, 1160) // sin retenciones se paga el total
  })
})

// ============================================================
// Asientos de retenciones
// ============================================================
describe('generarAsientoRetencionIVA', () => {
  test('genera asiento cuadrado por el monto retenido', () => {
    const a = generarAsientoRetencionIVA(docReal())
    assert.equal(a.tipo, 'retencion_iva')
    assert.equal(a.numeroDocumento, '00000001')
    assert.equal(a.totalDebe, 120)
    assert.equal(a.totalHaber, 120)
    assert.equal(a.cuadrado, true)
    // Proveedor DEBE / Retención por pagar HABER
    assert.equal(a.lineas[0].cuenta, '2.1.1.01.001')
    assert.equal(a.lineas[1].cuenta, '2.1.2.01.001')
  })

  test('sin retención IVA → null', () => {
    const doc = docReal()
    doc.payload.retenciones.retIva = 0
    assert.equal(generarAsientoRetencionIVA(doc), null)
  })
})

describe('generarAsientoRetencionISLR', () => {
  test('genera asiento cuadrado con comprobante', () => {
    const a = generarAsientoRetencionISLR(docReal())
    assert.equal(a.tipo, 'retencion_islr')
    assert.equal(a.numeroDocumento, '00000002')
    assert.equal(a.totalDebe, 60)
    assert.equal(a.totalHaber, 60)
    assert.equal(a.cuadrado, true)
    assert.equal(a.lineas[1].cuenta, '2.1.2.01.002')
  })

  test('sin retención ISLR → null', () => {
    const doc = docReal()
    doc.payload.retenciones.retIslr = 0
    assert.equal(generarAsientoRetencionISLR(doc), null)
  })
})

// ============================================================
// Asiento de nómina
// ============================================================
describe('generarAsientoNomina', () => {
  // Líneas planas (forma de la tienda nominaLineas)
  const lineasPlanas = [
    { tipo: 'asignacion', conceptoCodigo: 'SAL_INTEG', conceptoNombre: 'Salario Integral', monto: 450 },
    { tipo: 'asignacion', conceptoCodigo: 'BONO_ANTI', conceptoNombre: 'Bono de Antigüedad', monto: 75 },
    { tipo: 'deduccion', conceptoCodigo: 'SEG_SOCIAL', conceptoNombre: 'IVSS', monto: 60 },
    { tipo: 'deduccion', conceptoCodigo: 'FAOV', conceptoNombre: 'FAOV', monto: 15 },
    { tipo: 'deduccion', conceptoCodigo: 'INCES', conceptoNombre: 'INCES', monto: 7.5 }
  ]

  test('líneas planas: cuadre gasto = neto + retenciones + patronal', () => {
    const a = generarAsientoNomina({
      uid: 'nom_2026-01',
      periodo: '2026-01',
      fechaProceso: '2026-01-31',
      lineas: lineasPlanas,
      totalAsignaciones: 525
    })
    assert.equal(a.tipo, 'nomina')
    assert.equal(a.numeroDocumento, 'NOM-2026-01')
    assert.equal(a.cuadrado, true)
    assert.equal(suma(a, 'debe'), suma(a, 'haber'))
    // Gasto = 525 + patronal (12%+2%+2% de 525 = 84) = 609
    assert.equal(suma(a, 'debe'), 609)
    // Neto a pagar = 525 - 82.50 = 442.50
    const pagar = a.lineas.find((l) => l.cuenta === '2.1.1.02.001')
    assert.equal(pagar.haber, 442.5)
    // Retenciones empleado = 82.50
    const retenciones = a.lineas.find((l) => l.cuenta === '2.1.2.02.004')
    assert.equal(retenciones.haber, 82.5)
    // Aportes patronales = 84
    const patronal = a.lineas.find((l) => l.cuenta === '2.1.2.02.005')
    assert.equal(patronal.haber, 84)
  })

  test('líneas agrupadas por empleado ({ lineas: [...] })', () => {
    const a = generarAsientoNomina({
      uid: 'nom_2026-02',
      periodo: '2026-02',
      fechaProceso: '2026-02-28',
      payload: {
        lineas: [{ empleadoNombre: 'ANA GARCÍA', lineas: lineasPlanas }],
        totalAsignaciones: 525
      }
    })
    assert.equal(a.cuadrado, true)
    assert.equal(suma(a, 'debe'), 609)
  })

  test('payload.totalAsignaciones alimenta la base patronal', () => {
    const a = generarAsientoNomina({
      periodo: '2026-03',
      payload: { lineas: lineasPlanas, totalAsignaciones: 1000 }
    })
    const patronal = a.lineas.find((l) => l.cuenta === '2.1.2.02.005')
    // 16% de 1000 = 160
    assert.equal(patronal.haber, 160)
    assert.equal(a.cuadrado, true)
  })

  test('nómina sin líneas → null', () => {
    assert.equal(generarAsientoNomina({ periodo: '2026-04' }), null)
  })
})

// ============================================================
// Período completo (payload real + nómina)
// ============================================================
describe('generarAsientosPeriodo', () => {
  test('factura con retenciones genera 3 asientos, todos cuadrados', () => {
    const { asientos, errores } = generarAsientosPeriodo([docReal()], [])
    assert.equal(errores.length, 0)
    assert.equal(asientos.length, 3)
    const tipos = asientos.map((a) => a.tipo)
    assert.deepEqual(tipos, ['compras', 'retencion_iva', 'retencion_islr'])
    for (const a of asientos) {
      assert.equal(a.cuadrado, true, `asiento ${a.tipo} descuadrado`)
      assert.equal(a.totalDebe, a.totalHaber)
    }
    // Regresión: antes del fix el asiento salía con SIN-NRO y en cero
    const compras = asientos[0]
    assert.notEqual(compras.numeroDocumento, 'SIN-NRO')
    assert.equal(compras.numeroDocumento, 'FC-000123')
    assert.equal(compras.totalDebe, 1160)
  })

  test('nota de crédito también cuadra dentro del período', () => {
    const doc = docReal()
    doc.payload.factura.tipoDocumento = 'nota_credito'
    const { asientos, errores } = generarAsientosPeriodo([doc], [])
    assert.equal(errores.length, 0)
    for (const a of asientos) assert.equal(a.cuadrado, true)
  })

  test('documentos de otros módulos se excluyen', () => {
    const doc = docReal()
    doc.payload.origenModulo = 'otro_modulo'
    const { asientos } = generarAsientosPeriodo([doc], [])
    assert.equal(asientos.length, 0)
  })

  test('nómina adjunta por línea (línea plana) entra al período', () => {
    const nomina = {
      uid: 'nom_2026-01',
      periodo: '2026-01',
      fechaProceso: '2026-01-31',
      lineas: [{ tipo: 'asignacion', monto: 500 }],
      totalAsignaciones: 500
    }
    const { asientos, errores } = generarAsientosPeriodo([], [nomina])
    assert.equal(errores.length, 0)
    assert.equal(asientos.length, 1)
    assert.equal(asientos[0].tipo, 'nomina')
    assert.equal(asientos[0].cuadrado, true)
  })

  test('documento roto no detiene el resto (error atrapado)', () => {
    const roto = { uid: 'mal-1', payload: { origenModulo: 'compras_diarias' } }
    const { asientos, errores } = generarAsientosPeriodo([roto, docReal()], [])
    assert.equal(errores.length, 0) // sin payload.factura no lanza: genera con defaults
    assert.ok(asientos.length >= 1)
  })
})

// ============================================================
// Exportaciones TXT / CSV
// ============================================================
describe('exportarAsientosTXT', () => {
  test('incluye cabecera, líneas y totales CUADRADO', () => {
    const { asientos } = generarAsientosPeriodo([docReal()], [])
    const txt = exportarAsientosTXT(asientos)
    assert.ok(txt.includes('2026-03-15|compras|FC-000123|'))
    assert.ok(txt.includes('TOTALES|1160.00|1160.00|CUADRADO'))
    assert.ok(txt.includes('  6.1.1.01.010|1000.00|0.00|'))
  })
})

describe('exportarAsientosCSV', () => {
  test('cabecera con columnas contables y filas entrecomilladas', () => {
    const { asientos } = generarAsientosPeriodo([docReal()], [])
    const csv = exportarAsientosCSV(asientos)
    const lineas = csv.split('\r\n')
    assert.ok(lineas[0].includes('"Fecha"'))
    assert.ok(lineas[0].includes('"Cuadrado"'))
    assert.ok(csv.includes('"TOTALES"'))
    assert.ok(csv.includes('"CUADRADO"'))
    // Cada fila se entrecomilla y separa con ;
    assert.ok(lineas[1].startsWith('"'))
    assert.ok(lineas[1].includes('";"'))
  })
})
