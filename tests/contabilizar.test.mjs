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
  AMBITOS,
  CUENTAS,
  CUENTAS_REQUERIDAS,
  CUENTAS_VENTA_REQUERIDAS,
  uidAsiento,
  ambitoDeAsiento,
  validarCuentasRequeridas,
  generarAsientoFactura,
  generarAsientoVenta,
  generarAsientoRetencionIVA,
  generarAsientoRetencionISLR,
  generarAsientoIgtf,
  generarAsientoNomina,
  generarAsientosPeriodo,
  libroDiario,
  libroPorAmbito,
  libroPorCuenta,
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

// Haber acumulado en un conjunto de cuentas (para la nómina, que reparte
// retenciones y aportes en una cuenta por tipo).
function sumaCuentas(asiento, cuentas, lado = 'haber') {
  return red(
    (asiento.lineas || [])
      .filter((l) => cuentas.includes(l.cuenta))
      .reduce((s, l) => s + num(l[lado]), 0)
  )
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
  test('TIPOS_ASIENTO cubre compras, retenciones, IGTF y nómina', () => {
    const values = TIPOS_ASIENTO.map((t) => t.value)
    for (const esperado of ['compras', 'nota_credito', 'nota_debito', 'retencion_iva', 'retencion_islr', 'igtf', 'nomina']) {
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
  test('FC cuadrada: gasto + IVA = total bruto al proveedor', () => {
    const a = generarAsientoFactura(docReal())
    assert.equal(a.tipo, 'compras')
    assert.equal(a.numeroDocumento, 'FC-000123')
    assert.ok(a.descripcion.includes('PROVEEDOR DEMO C.A.'))
    // DEBE: gasto 1000 + IVA 160 = 1160
    assert.equal(suma(a, 'debe'), 1160)
    // HABER: el proveedor acredita por el TOTAL BRUTO. Las retenciones
    // y el IGTF no se descuentan aquí (diseño "factura bruto +
    // comprobante descuenta"): lo hace cada comprobante aparte.
    assert.equal(suma(a, 'haber'), 1160)
    assert.equal(a.totalDebe, a.totalHaber)
    assert.equal(a.cuadrado, true)
    const proveedor = a.lineas.find((l) => l.cuenta === CUENTAS.proveedores)
    assert.equal(proveedor.haber, 1160)
    // La factura ya NO trae líneas de retención ni de IGTF
    const cuentas = a.lineas.map((l) => l.cuenta)
    assert.equal(cuentas.includes(CUENTAS.retIva), false)
    assert.equal(cuentas.includes(CUENTAS.retIslr), false)
    assert.equal(cuentas.includes(CUENTAS.igtf), false)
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
    const proveedor = a.lineas.find((l) => l.cuenta === CUENTAS.proveedores)
    assert.equal(proveedor.haber, 1160) // sin retenciones se paga el total
  })
})

// ============================================================
// Asiento del IGTF (comprobante aparte, como las retenciones)
// ============================================================
describe('generarAsientoIgtf', () => {
  test('D proveedor / H IGTF por el monto retenido', () => {
    const doc = docPlano({ igtf: 116 })
    const a = generarAsientoIgtf(doc)
    assert.ok(a, 'no se generó el asiento de IGTF')
    assert.equal(a.tipo, 'igtf')
    assert.equal(a.totalDebe, 116)
    assert.equal(a.totalHaber, 116)
    assert.equal(a.cuadrado, true)
    assert.equal(a.lineas[0].cuenta, CUENTAS.proveedores)
    assert.equal(a.lineas[0].debe, 116)
    assert.equal(a.lineas[1].cuenta, CUENTAS.igtf)
    assert.equal(a.lineas[1].haber, 116)
  })

  test('sin IGTF → null', () => {
    assert.equal(generarAsientoIgtf(docPlano()), null)
  })

  test('el proveedor se descuenta UNA sola vez entre factura y comprobantes', () => {
    // FC-000452: 23.200 con 2.400 de retención IVA y 116 de IGTF.
    const doc = docPlano({
      uid: 'doc-plano-igtf',
      totalComprasIVA: 23200,
      baseNacional: 20000,
      creditoFiscalNac: 3200,
      igtf: 116,
      retIVA: 2400,
      retIslr1: 0
    })
    const { asientos } = generarAsientosPeriodo([doc], [])
    const proveedor = CUENTAS.proveedores
    const haber = asientos.reduce(
      (s, a) => s + (a.lineas || []).filter((l) => l.cuenta === proveedor)
        .reduce((x, l) => x + num(l.haber), 0), 0)
    const debe = asientos.reduce(
      (s, a) => s + (a.lineas || []).filter((l) => l.cuenta === proveedor)
        .reduce((x, l) => x + num(l.debe), 0), 0)
    // Acreditado por el bruto y descontado una vez por comprobante:
    // 23.200 - 2.400 - 116 = 20.684
    assert.equal(red(haber), 23200)
    assert.equal(red(debe), 2516)
    assert.equal(red(haber - debe), 20684)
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
    assert.equal(a.lineas[0].cuenta, CUENTAS.proveedores)
    assert.equal(a.lineas[1].cuenta, CUENTAS.retIva)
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
    assert.equal(a.lineas[0].cuenta, CUENTAS.proveedores)
    assert.equal(a.lineas[1].cuenta, CUENTAS.retIslr)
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
    const pagar = a.lineas.find((l) => l.cuenta === CUENTAS.nominaPagar)
    assert.equal(pagar.haber, 442.5)
    // Retenciones del empleado: una cuenta del plan por tipo (82.50 en total)
    assert.equal(sumaCuentas(a, [CUENTAS.retIvss, CUENTAS.retFaov, CUENTAS.retInces]), 82.5)
    // Aportes patronales: una cuenta por aporte (63 + 10.5 + 10.5 = 84)
    assert.equal(sumaCuentas(a, [CUENTAS.aporteIvss, CUENTAS.aporteFaov, CUENTAS.aporteInces]), 84)
    // Gasto de personal con la cuenta del plan
    const gasto = a.lineas.find((l) => l.concepto.includes('Gasto personal'))
    assert.equal(gasto.cuenta, CUENTAS.gastosPersonal)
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
    // 16% de 1000 = 160, repartido entre las tres cuentas patronales
    assert.equal(sumaCuentas(a, [CUENTAS.aporteIvss, CUENTAS.aporteFaov, CUENTAS.aporteInces]), 160)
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

// ============================================================
// Cadena factura → asiento → libro (requisito: el asiento se crea
// al facturar y de él se derivan el diario y los libros)
// ============================================================

// Documento en COLUMNAS PLANAS: así lo guarda el panel Procesar (OCR),
// sin payload.totales. Antes no tenía de qué calcular su asiento.
function docPlano(extra = {}) {
  return {
    uid: 'doc-ocr-1',
    fecha: '2026-03-15',
    ambito: 'compras',
    tipoDocumento: 'factura',
    nroFactura: 'FC-000777',
    nombreRazon: 'PROVEEDOR OCR S.A.',
    proveedorRif: 'J-87654321-0',
    totalComprasIVA: 1160,
    baseNacional: 1000,
    creditoFiscalNac: 160,
    igtf: 0,
    retIVA: 120,
    retIslr1: 60,
    ...extra
  }
}

// Documento de VENTA (apartado elegido antes de procesar el lote).
function docVenta(extra = {}) {
  return {
    uid: 'doc-vta-1',
    fecha: '2026-03-16',
    ambito: 'ventas',
    tipoDocumento: 'factura',
    nroFactura: 'FV-000100',
    nombreRazon: 'CLIENTE DEMO C.A.',
    proveedorRif: 'J-11111111-1',
    totalComprasIVA: 1160,
    baseNacional: 1000,
    creditoFiscalNac: 160,
    ...extra
  }
}

describe('asiento desde documento en columnas planas (OCR)', () => {
  test('un documento sin payload.totales igual genera asiento', () => {
    const { asientos, errores } = generarAsientosPeriodo([docPlano()], [])
    assert.equal(errores.length, 0)
    assert.ok(asientos.length >= 1, 'no se generó asiento para el documento plano')
    const compras = asientos.find((a) => a.tipo === 'compras')
    assert.ok(compras, 'falta el asiento de compras')
    assert.equal(compras.totalDebe, compras.totalHaber)
    assert.ok(compras.lineas.length > 0)
    // Debe: gasto 1000 + IVA 160 = 1160
    assert.equal(compras.totalDebe, 1160)
  })

  test('las retenciones planas también producen su asiento', () => {
    const { asientos } = generarAsientosPeriodo([docPlano()], [])
    const retIva = asientos.find((a) => a.tipo === 'retencion_iva')
    const retIslr = asientos.find((a) => a.tipo === 'retencion_islr')
    assert.ok(retIva, 'falta asiento de retención IVA')
    assert.ok(retIslr, 'falta asiento de retención ISLR')
    assert.equal(retIva.totalDebe, 120)
    assert.equal(retIslr.totalDebe, 60)
  })

  test('documento sin importes no deja un asiento vacío', () => {
    const { asientos } = generarAsientosPeriodo([docPlano({ totalComprasIVA: 0, baseNacional: 0, creditoFiscalNac: 0, retIVA: 0, retIslr1: 0 })], [])
    assert.equal(asientos.length, 0)
  })
})

describe('uid estable del asiento (evita duplicados al persistir)', () => {
  test('uidAsiento usa el tipo y el uid de origen', () => {
    assert.equal(uidAsiento('compras', 'doc-1'), 'compras:doc-1')
    assert.equal(uidAsiento('venta', 'doc-2'), 'venta:doc-2')
    // Sin origen, cae al número de documento (y si falta, marcador).
    assert.equal(uidAsiento('compras', '', 'FC-1'), 'compras:FC-1')
    assert.equal(uidAsiento('compras', '', ''), 'compras:SIN-ORIGEN')
  })

  test('regenerar el mismo documento da el mismo uid (clave única)', () => {
    const uno = generarAsientosPeriodo([docReal()], [])
    const dos = generarAsientosPeriodo([docReal()], [])
    assert.deepEqual(
      uno.asientos.map((a) => a.uid),
      dos.asientos.map((a) => a.uid)
    )
    assert.equal(new Set(uno.asientos.map((a) => a.uid)).size, uno.asientos.length)
  })

  test('ambitoDeAsiento: ventas explícito, el resto compras', () => {
    assert.equal(ambitoDeAsiento({ ambito: 'ventas' }), 'ventas')
    assert.equal(ambitoDeAsiento({ tipo: 'venta' }), 'ventas')
    assert.equal(ambitoDeAsiento({ ambito: 'compras' }), 'compras')
    assert.equal(ambitoDeAsiento({}), 'compras')
    assert.equal(ambitoDeAsiento(null), 'compras')
  })
})

describe('aparto Compras / Ventas (pregunta antes de procesar)', () => {
  test('AMBITOS declara las dos opciones', () => {
    assert.deepEqual(AMBITOS.map((a) => a.value), ['compras', 'ventas'])
  })

  test('el asiento de venta va de cliente a ingreso + IVA débito', () => {
    const a = generarAsientoVenta(docVenta())
    assert.ok(a, 'no se generó el asiento de venta')
    assert.equal(a.tipo, 'venta')
    assert.equal(a.ambito, 'ventas')
    assert.equal(a.totalDebe, a.totalHaber)
    assert.equal(a.totalDebe, 1160)
    const cuentas = a.lineas.map((l) => l.cuenta)
    assert.ok(cuentas.includes('1.1.2.01.003'), 'falta Cuentas por cobrar')
    assert.ok(cuentas.includes('4.1.1.01.001'), 'falta Ingresos')
    assert.ok(cuentas.includes(CUENTAS.iva), 'falta IVA débito fiscal')
    const iva = a.lineas.find((l) => l.cuenta === CUENTAS.iva)
    assert.equal(iva.haber, 160)
  })

  test('generarAsientosPeriodo enruta por ambito', () => {
    const { asientos } = generarAsientosPeriodo([docVenta(), docPlano()], [])
    const venta = asientos.filter((a) => a.ambito === 'ventas')
    const compras = asientos.filter((a) => a.ambito === 'compras')
    assert.ok(venta.length >= 1, 'la venta no generó asiento de ventas')
    assert.ok(compras.length >= 1, 'la compra no generó asiento de compras')
    // Una venta no debe arrastrar retenciones: son de compra.
    assert.equal(venta.some((a) => a.tipo.startsWith('retencion')), false)
  })

  test('CUENTAS_VENTA_REQUERIDAS apunta a cuentas de la semilla', () => {
    assert.ok(CUENTAS_VENTA_REQUERIDAS.length >= 3)
    for (const c of CUENTAS_VENTA_REQUERIDAS) assert.ok(c.ejemplo.includes('.'))
  })
})

describe('libroDiario (vista derivada de los asientos)', () => {
  const periodo = () => generarAsientosPeriodo([docReal(), docVenta()], []).asientos

  test('agrupa por fecha en orden cronológico', () => {
    const dias = libroDiario(periodo())
    assert.ok(dias.length >= 2)
    const fechas = dias.map((d) => d.fecha)
    assert.deepEqual(fechas, [...fechas].sort())
  })

  test('cada día acumula debe y haber; el acumulado global cuadra', () => {
    const dias = libroDiario(periodo())
    const totalDebe = dias.reduce((s, d) => s + d.debe, 0)
    const totalHaber = dias.reduce((s, d) => s + d.haber, 0)
    assert.equal(Math.round(totalDebe * 100), Math.round(totalHaber * 100))
    // El acumulado del último día es el total del libro.
    const ultimo = dias[dias.length - 1]
    assert.equal(Math.round(ultimo.acumDebe * 100), Math.round(totalDebe * 100))
  })

  test('filtra por apartado (compras vs ventas)', () => {
    const todas = periodo()
    const soloCompras = libroDiario(todas, { ambito: 'compras' })
    const soloVentas = libroDiario(todas, { ambito: 'ventas' })
    const total = soloCompras.reduce((s, d) => s + d.asientos.length, 0)
      + soloVentas.reduce((s, d) => s + d.asientos.length, 0)
    assert.equal(total, todas.length)
    assert.ok(soloVentas.length >= 1)
    for (const d of soloVentas) {
      for (const a of d.asientos) assert.equal(a.ambito, 'ventas')
    }
  })

  test('filtra por rango de fechas', () => {
    const dias = libroDiario(periodo(), { desde: '2026-03-16' })
    for (const d of dias) assert.ok(d.fecha >= '2026-03-16')
  })

  test('lista vacía devuelve diario vacío (sin lanzar)', () => {
    assert.deepEqual(libroDiario([]), [])
    assert.deepEqual(libroDiario(null), [])
  })
})

describe('libroPorAmbito (Libro de Compras / Ventas)', () => {
  const periodo = () => generarAsientosPeriodo([docReal(), docVenta()], []).asientos

  test('el libro de compras no contiene asientos de venta', () => {
    const libro = libroPorAmbito(periodo(), 'compras')
    assert.ok(libro.length >= 1)
    assert.equal(libro.some((f) => f.tipo === 'venta'), false)
    for (const f of libro) assert.ok(f.fecha && f.numeroDocumento)
  })

  test('el libro de ventas contiene los asientos de venta', () => {
    const libro = libroPorAmbito(periodo(), 'ventas')
    assert.ok(libro.length >= 1)
    for (const f of libro) assert.equal(f.tipo, 'venta')
  })

  test('compras + ventas = todas las filas (misma fuente)', () => {
    const todas = periodo()
    const c = libroPorAmbito(todas, 'compras').length
    const v = libroPorAmbito(todas, 'ventas').length
    assert.equal(c + v, todas.length)
  })

  test('ambas vistas cuadran: el total debe es igual al haber', () => {
    const todas = periodo()
    for (const ambito of ['compras', 'ventas']) {
      const libro = libroPorAmbito(todas, ambito)
      const debe = libro.reduce((s, f) => s + Number(f.debe || 0), 0)
      const haber = libro.reduce((s, f) => s + Number(f.haber || 0), 0)
      assert.equal(Math.round(debe * 100), Math.round(haber * 100), `libro ${ambito} descuadrado`)
    }
  })
})

describe('libroPorCuenta (agrupado por cuenta del plan)', () => {
  const periodo = () => generarAsientosPeriodo([docReal(), docVenta()], []).asientos

  test('agrupa las lineas por cuenta en orden del plan', () => {
    const grupos = libroPorCuenta(periodo(), 'compras')
    assert.ok(grupos.length >= 3, 'compras debe tener varias cuentas')
    const codigos = grupos.map((g) => g.cuenta)
    assert.deepEqual(codigos, [...codigos].sort((a, b) => a.localeCompare(b, 'es', { numeric: true })))
    // Cada grupo es una cuenta con sus lineas y subtotal.
    for (const g of grupos) {
      assert.ok(g.cuenta)
      assert.ok(Array.isArray(g.lineas) && g.lineas.length > 0)
      const debe = g.lineas.reduce((s, l) => s + l.debe, 0)
      const haber = g.lineas.reduce((s, l) => s + l.haber, 0)
      assert.equal(Math.round(debe * 100), Math.round(g.debe * 100))
      assert.equal(Math.round(haber * 100), Math.round(g.haber * 100))
    }
  })

  test('separa el apartado: las lineas de ventas salen solo de asientos de venta', () => {
    const todas = periodo()
    const ventas = libroPorCuenta(todas, 'ventas')
    const compras = libroPorCuenta(todas, 'compras')
    assert.ok(ventas.length >= 1, 'la venta debe aparecer agrupada')
    // El asiento de venta usa Cuentas por Cobrar/Ingresos/IVA debito.
    const cuentasVenta = ventas.map((g) => g.cuenta)
    assert.ok(cuentasVenta.includes(CUENTAS.clientes), 'debe incluir la cuenta de clientes')

    // Cada linea del libro pertenece a un asiento de su apartado: si se
    // suma por apartado se recupera exactamente el total de ese apartado.
    const asientosVenta = todas.filter((a) => a.ambito === 'ventas')
    const lineasVenta = ventas.reduce((s, g) => s + g.lineas.length, 0)
    const esperadas = asientosVenta.reduce((s, a) => s + (a.lineas || []).length, 0)
    assert.equal(lineasVenta, esperadas, 'las lineas de ventas no corresponden a sus asientos')

    const asientosCompra = todas.filter((a) => a.ambito === 'compras')
    const lineasCompra = compras.reduce((s, g) => s + g.lineas.length, 0)
    const esperadasC = asientosCompra.reduce((s, a) => s + (a.lineas || []).length, 0)
    assert.equal(lineasCompra, esperadasC, 'las lineas de compras no corresponden a sus asientos')
  })

  test('los subtotales cuadran con el total del asiento del apartado', () => {
    const todas = periodo()
    for (const ambito of ['compras', 'ventas']) {
      const grupos = libroPorCuenta(todas, ambito)
      const debe = grupos.reduce((s, g) => s + g.debe, 0)
      const haber = grupos.reduce((s, g) => s + g.haber, 0)
      assert.equal(Math.round(debe * 100), Math.round(haber * 100), `libro ${ambito} descuadrado`)
    }
  })

  test('lista vacia devuelve vacio (sin lanzar)', () => {
    assert.deepEqual(libroPorCuenta([], 'ventas'), [])
  })
})
