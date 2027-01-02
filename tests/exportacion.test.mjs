// ============================================================
// DualLedger - Tests del módulo Exportación (node:test)
// Cubre: Libro de Compras TXT/CSV, Libro Mayor, Balance de
// Comprobación, Retenciones IVA/ISLR TXT, XML SENIAT
// (IVA/ISLR) y comprobante HTML de retención.
// ============================================================
import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import {
  generarLibroComprasTXT,
  generarLibroComprasCSV,
  celdaCsv,
  generarLibroMayorTXT,
  generarBalanceComprobacion,
  generarRetencionesIVATXT,
  generarRetencionesISLRTXT,
  generarXMLRetencionesIVA,
  generarXMLRetencionesISLR,
  generarComprobanteRetencionHTML
} from '../src/services/exportacion.js'
import { generarAsientosPeriodo } from '../src/services/contabilizar.js'

// ============================================================
// Fixture: documento con la forma REAL de comprasDiarias.js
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
        retIva: 120,
        comprobanteIVA: '00000001',
        retIslr: 60,
        retIslrPrincipal: 60,
        comprobanteISLR: '00000002',
        fechaRetencion: '2026-03-20',
        detalleIslr: {
          codigoSeniat: '001',
          nombre: 'Honorarios profesionales',
          porcentaje: 10,
          base: 1000,
          sustraendoUt: 0
        },
        retIslrAdicionales: [
          { codigo: '055', porcentaje: 5, base: 400, sustraendoUt: 0, monto: 20 }
        ]
      },
      ...extra
    }
  }
}

// Cuenta y asientos de ejemplo para Libro Mayor / Balance
const cuentas = [
  { codigo: '6.1.1.01.010', nombre: 'Compras' },
  { codigo: '2.1.1.01.002', nombre: 'Impuesto Al Valor Agregado - Iva' },
  { codigo: '2.1.1.01.013', nombre: 'Cuentas Por Pagar Proveedores' },
  { codigo: '2.1.1.01.003', nombre: 'Iva Retenido A Proveedores' },
  { codigo: '2.1.1.01.004', nombre: 'Retenciones Islr A Terceros' }
]

function asientosEjemplo() {
  return generarAsientosPeriodo([docReal()], []).asientos
}

// ============================================================
// Libro de Compras
// ============================================================
describe('generarLibroComprasTXT (SENIAT)', () => {
  test('cabecera con las 19 columnas de la providencia', () => {
    const txt = generarLibroComprasTXT([docReal()])
    const lineas = txt.split('\r\n')
    const cabecera = lineas[0].split('|')
    assert.equal(cabecera.length, 19)
    assert.equal(cabecera[0], 'TIPO_DOCUMENTO')
    assert.equal(cabecera[18], 'ESTADO')
  })

  test('fila con los datos reales y montos con 2 decimales', () => {
    const txt = generarLibroComprasTXT([docReal()])
    const fila = txt.split('\r\n')[1].split('|')
    assert.equal(fila.length, 19)
    assert.equal(fila[0], 'factura')
    assert.equal(fila[1], 'FC-000123')
    assert.equal(fila[2], '00-000123')
    assert.equal(fila[4], 'J-12345678-9')
    assert.equal(fila[6], '1160.00') // total compras
    assert.equal(fila[7], '1000.00') // base imponible
    assert.equal(fila[8], '16.00') // alícuota
    assert.equal(fila[9], '160.00') // crédito fiscal
    assert.equal(fila[10], '120.00') // ret IVA
    assert.equal(fila[15], '60.00') // ret ISLR
    assert.equal(fila[18], 'VALIDADO')
  })

  test('excluye documentos de otros módulos pero acepta payload sin origen', () => {
    const otro = docReal()
    otro.payload.origenModulo = 'otro_modulo'
    const sinOrigen = docReal()
    delete sinOrigen.payload.origenModulo
    const lineas = generarLibroComprasTXT([otro, sinOrigen]).split('\r\n')
    assert.equal(lineas.length, 2) // cabecera + 1 fila (sinOrigen)
    assert.equal(lineas[1].split('|')[1], 'FC-000123')
  })

  test('lista vacía → solo cabecera', () => {
    const txt = generarLibroComprasTXT([])
    assert.equal(txt.split('\r\n').length, 1)
  })
})

describe('generarLibroComprasCSV', () => {
  test('filas entrecomilladas separadas por ; (Excel es-VE)', () => {
    const csv = generarLibroComprasCSV([docReal()])
    const lineas = csv.split('\r\n')
    assert.equal(lineas.length, 2)
    assert.ok(lineas[0].startsWith('"TIPO_DOCUMENTO";'))
    assert.ok(lineas[1].includes('"FC-000123"'))
    assert.ok(lineas[1].includes('"1160.00"'))
    // 20 columnas también en CSV
    assert.equal(lineas[1].split('";"').length, 20)
  })

  test('excluye otros módulos', () => {
    const otro = docReal()
    otro.payload.origenModulo = 'ventas'
    assert.equal(generarLibroComprasCSV([otro]).split('\r\n').length, 1)
  })
})

// ============================================================
// Libro Mayor y Balance
// ============================================================
describe('generarLibroMayorTXT', () => {
  test('una línea por partida con nombre de cuenta y cuadre', () => {
    const asientos = asientosEjemplo()
    const txt = generarLibroMayorTXT(asientos, cuentas)
    const lineas = txt.split('\r\n')
    assert.equal(lineas[0], 'FECHA|TIPO_ASIENTO|DOCUMENTO|CUENTA|NOMBRE_CUENTA|DEBE|HABER|CONCEPTO|CUADRADO')
    // El asiento de compras tiene 3 partidas: gasto, IVA y proveedor
    // (las retenciones van en su propio asiento)
    const compras = lineas.filter((l) => l.startsWith('2026-03-15|compras|'))
    assert.equal(compras.length, 3)
    assert.ok(compras[0].includes('|Compras|'))
    assert.ok(compras[0].endsWith('|SI'))
    // Montos con 2 decimales
    assert.ok(compras.some((l) => l.includes('|1000.00|0.00|')))
  })

  test('lista vacía → solo cabecera', () => {
    assert.equal(generarLibroMayorTXT([], []).split('\r\n').length, 1)
  })
})

describe('generarBalanceComprobacion', () => {
  test('agrupa por cuenta y los totales cuadran', () => {
    const txt = generarBalanceComprobacion(asientosEjemplo(), cuentas)
    const lineas = txt.split('\r\n')
    assert.equal(lineas[0], 'CUENTA|NOMBRE|DEBE|HABER|SALDO')
    const totales = lineas[lineas.length - 1]
    const [tDebe, tHaber] = totales.split('|').slice(2)
    // Compras 1160 + ret IVA 120 + ret ISLR 60 = 1340 en ambos lados
    assert.equal(tDebe, '1340.00')
    assert.equal(tHaber, '1340.00')
    assert.ok(totales.endsWith('|0.00'))
    // La cuenta de compras acumula 1000 de debe
    const compras = lineas.find((l) => l.startsWith('6.1.1.01.010|'))
    assert.ok(compras.includes('|Compras|1000.00|0.00|1000.00'))
  })

  test('asientos de 3 tipos (FC + 2 retenciones) se consolidan', () => {
    const asientos = asientosEjemplo()
    assert.equal(asientos.length, 3)
    const txt = generarBalanceComprobacion(asientos, cuentas)
    // Proveedores: acreditado por el bruto en la factura (1160) y
    // debitado una vez por cada comprobante (120 + 60)
    const prov = txt.split('\r\n').find((l) => l.startsWith('2.1.1.01.013|'))
    assert.ok(prov.includes('|180.00|1160.00|'))
  })
})

// ============================================================
// Retenciones TXT
// ============================================================
describe('generarRetencionesIVATXT', () => {
  test('solo documentos con retención IVA, en las 16 columnas oficiales (TAB)', () => {
    const txt = generarRetencionesIVATXT([docReal()], { rif: 'J500821484' })
    const lineas = txt.split('\r\n').filter(Boolean)
    assert.equal(lineas.length, 1)
    assert.ok(!txt.includes('|'), 'el oficial separa con TAB, no con pipe')
    assert.ok(txt.endsWith('\r\n'), 'CRLF final')
    const fila = lineas[0].split('\t')
    assert.equal(fila.length, 16)
    assert.equal(fila[0], 'J500821484') // RIF del agente de retención
    assert.equal(fila[1], '202603') // periodo AAAAMM (de la fecha)
    assert.equal(fila[2], '2026-03-15') // fecha del documento
    assert.equal(fila[3], 'C') // operación de compras
    assert.equal(fila[4], '01') // factura
    assert.equal(fila[5], 'J123456789') // RIF retenido sin guiones
    assert.equal(fila[6], 'FC-000123')
    assert.equal(fila[7], '00-000123')
    assert.equal(fila[8], ' 1160') // monto del documento
    assert.equal(fila[9], ' 1000') // base imponible
    assert.equal(fila[10], ' 120') // IVA retenido
    assert.equal(fila[11], '0') // documento afectado
    assert.equal(fila[12], '00000001') // comprobante
    assert.equal(fila[13], ' 0') // exento
    assert.equal(fila[14], ' 16') // alícuota
    assert.equal(fila[15], '0') // expediente de importación
  })

  test('documento sin retención IVA → no se incluye', () => {
    const doc = docReal()
    doc.payload.retenciones.retIva = 0
    assert.equal(generarRetencionesIVATXT([doc]).split('\r\n').length, 1)
  })
})

describe('generarRetencionesISLRTXT', () => {
  test('principal + adicional en filas separadas', () => {
    const txt = generarRetencionesISLRTXT([docReal()])
    const lineas = txt.split('\r\n')
    assert.equal(lineas[0].split('|').length, 10)
    assert.equal(lineas.length, 3) // cabecera + principal + adicional
    const principal = lineas[1].split('|')
    assert.equal(principal[0], '00000002')
    assert.equal(principal[4], '001') // código SENIAT
    assert.equal(principal[5], '10.00')
    assert.equal(principal[8], '60.00')
    const adicional = lineas[2].split('|')
    assert.equal(adicional[4], '055')
    assert.equal(adicional[8], '20.00')
  })

  test('documento sin retención ISLR → no se incluye', () => {
    const doc = docReal()
    doc.payload.retenciones.retIslr = 0
    doc.payload.retenciones.retIslrAdicionales = []
    assert.equal(generarRetencionesISLRTXT([doc]).split('\r\n').length, 1)
  })
})

// ============================================================
// XML SENIAT
// ============================================================
describe('generarXMLRetencionesIVA', () => {
  test('estructura raíz SENIAT con declaración XML', () => {
    const xml = generarXMLRetencionesIVA([docReal()], { rif: 'J500821484', razonSocial: 'GRUPO HIERROCA' })
    assert.ok(xml.startsWith('<?xml version="1.0" encoding="ISO-8859-1"?>'))
    assert.ok(xml.includes('<RetencionesIVA>'))
    assert.ok(xml.includes('</RetencionesIVA>'))
    assert.ok(xml.includes('<RifRetenido>J500821484</RifRetenido>'))
    assert.ok(xml.includes('<RazonSocial>GRUPO HIERROCA</RazonSocial>'))
    // Período YYYYMM
    assert.ok(/<Periodo>\d{6}<\/Periodo>/.test(xml))
  })

  test('detalle con montos y datos del proveedor', () => {
    const xml = generarXMLRetencionesIVA([docReal()], { rif: 'J500821484' })
    assert.ok(xml.includes('<DetalleRetencion>'))
    assert.ok(xml.includes('<Comprobante>00000001</Comprobante>'))
    assert.ok(xml.includes('<BaseImponible>1000.00</BaseImponible>'))
    assert.ok(xml.includes('<Alicuota>16.00</Alicuota>'))
    assert.ok(xml.includes('<PorcentajeContribucion>75.00</PorcentajeContribucion>'))
    assert.ok(xml.includes('<MontoRetencion>120.00</MontoRetencion>'))
    assert.ok(xml.includes('<NumeroFactura>FC-000123</NumeroFactura>'))
  })

  test('escapa caracteres XML especiales', () => {
    const doc = docReal()
    doc.payload.factura.proveedorNombre = 'ALMACÉN & "Hnos" <Sur>'
    const xml = generarXMLRetencionesIVA([doc], {})
    assert.ok(xml.includes('ALMACÉN &amp; &quot;Hnos&quot; &lt;Sur&gt;'))
    assert.ok(!xml.includes('<Sur>'))
  })

  test('sin retenciones → solo la estructura', () => {
    const xml = generarXMLRetencionesIVA([], {})
    assert.ok(!xml.includes('<DetalleRetencion>'))
    assert.ok(xml.trim().endsWith('</RetencionesIVA>'))
  })
})

describe('generarXMLRetencionesISLR', () => {
  test('estructura raíz SENIAT y detalle con código de concepto', () => {
    const xml = generarXMLRetencionesISLR([docReal()], { rif: 'J500821484', razonSocial: 'GRUPO HIERROCA' })
    assert.ok(xml.startsWith('<?xml version="1.0" encoding="ISO-8859-1"?>'))
    // Raíz oficial: RelacionRetencionesISLR con RIF y periodo en atributos
    assert.ok(xml.includes('<RelacionRetencionesISLR RifAgente="J500821484" Periodo="202603">'))
    assert.ok(xml.trim().endsWith('</RelacionRetencionesISLR>'))
    assert.ok(xml.includes('<RifRetenido>J123456789</RifRetenido>'))
    assert.ok(xml.includes('<NumeroFactura>FC-000123</NumeroFactura>'))
    assert.ok(xml.includes('<NumeroControl>00-000123</NumeroControl>'))
    assert.ok(xml.includes('<FechaOperacion>15/03/2026</FechaOperacion>'))
    assert.ok(xml.includes('<CodigoConcepto>001</CodigoConcepto>'))
    assert.ok(xml.includes('<PorcentajeRetencion>10</PorcentajeRetencion>'))
    assert.ok(xml.includes('<MontoOperacion>1000</MontoOperacion>'))
    // Ret ISLR 2: cada retención va en su propio DetalleRetencion
    assert.equal((xml.match(/<DetalleRetencion>/g) || []).length, 2)
    assert.ok(xml.includes('<CodigoConcepto>055</CodigoConcepto>'))
    assert.ok(xml.includes('<MontoOperacion>400</MontoOperacion>'))
  })

  test('documento sin retención ISLR → solo la estructura', () => {
    const doc = docReal()
    doc.payload.retenciones.retIslr = 0
    doc.payload.retenciones.retIslrAdicionales = []
    const xml = generarXMLRetencionesISLR([doc], { rif: 'J500821484' })
    assert.ok(!xml.includes('<DetalleRetencion>'))
    assert.ok(xml.trim().endsWith('</RelacionRetencionesISLR>'))
  })
})

// ============================================================
// Comprobante HTML
// ============================================================
describe('generarComprobanteRetencionHTML', () => {
  test('comprobante IVA imprimible con todos los datos', () => {
    const doc = docReal()
    const html = generarComprobanteRetencionHTML(
      { tipo: 'iva', ...doc.payload.retenciones, baseIva: 1000 },
      { razonSocial: 'GRUPO HIERROCA', rif: 'J-500821484' },
      doc.payload.factura
    )
    assert.ok(html.startsWith('<!doctype html>'))
    assert.ok(html.includes('COMPROBANTE DE RETENCIÓN DE IVA'))
    assert.ok(html.includes('GRUPO HIERROCA'))
    assert.ok(html.includes('J-500821484'))
    assert.ok(html.includes('FC-000123'))
    assert.ok(html.includes('00000001'))
    assert.ok(html.includes('120.00'))
    assert.ok(html.includes('Firma y sello del retenedor'))
    assert.ok(html.includes('@media print'))
  })

  test('comprobante ISLR con concepto del detalle', () => {
    const doc = docReal()
    const html = generarComprobanteRetencionHTML(
      { tipo: 'islr', ...doc.payload.retenciones },
      { razonSocial: 'GRUPO HIERROCA', rif: 'J-500821484' },
      doc.payload.factura
    )
    assert.ok(html.includes('COMPROBANTE DE RETENCIÓN DE ISLR'))
    assert.ok(html.includes('Honorarios profesionales'))
    assert.ok(html.includes('00000002'))
    assert.ok(html.includes('60.00'))
  })
})

// ============================================================
// Robustez de la generaci�n de archivos
// ============================================================

describe('exportaci�n robusta', () => {
  test('un documento sin payload no rompe los generadores', () => {
    const doc = { uid: 'x', rif: 'J123', nombreRazon: 'SIN PAYLOAD S.A.' }
    assert.doesNotThrow(() => generarLibroComprasTXT([doc]))
    assert.doesNotThrow(() => generarLibroComprasCSV([doc]))
    assert.doesNotThrow(() => generarRetencionesISLRTXT([doc]))
    assert.doesNotThrow(() => generarXMLRetencionesIVA([doc]))
  })

  test('un asiento con l�neas incompletas no rompe el Libro Mayor', () => {
    const txt = generarLibroMayorTXT(
      [{ fecha: '2026-12-01', tipo: 'compras', numeroDocumento: '1', lineas: [{ cuenta: '1.1.1', concepto: 'x' }] }],
      [{ codigo: '1.1.1', nombre: 'CAJA' }]
    )
    assert.ok(txt.includes('0.00|0.00'))
  })

  test('celdaCsv: escapa comillas y neutraliza f�rmulas de Excel', () => {
    assert.equal(celdaCsv('hola'), '"hola"')
    assert.equal(celdaCsv('di "hola"'), '"di ""hola"""')
    // Inyecci�n de f�rmulas: se antepone un ap�strofo a los textos.
    assert.equal(celdaCsv('=SUM(A1:A9)'), '"\'=SUM(A1:A9)"')
    assert.equal(celdaCsv('+1+2'), '"\'+1+2"')
    assert.equal(celdaCsv('@cmd'), '"\'@cmd"')
    assert.equal(celdaCsv('-HYPERLINK()'), '"\'-HYPERLINK()"')
    // Los n�meros (incluidos negativos) se exportan tal cual.
    assert.equal(celdaCsv('-123.45'), '"-123.45"')
    assert.equal(celdaCsv('1234,56'), '"1234,56"')
    assert.equal(celdaCsv(null), '""')
  })
})

// ============================================================
// Punto 11: observaciones en la exportación
// ============================================================
describe('filasLibroCompras: observaciones', () => {
  test('la cabecera del CSV termina en OBSERVACIONES', () => {
    const cab = generarLibroComprasCSV([docReal()]).split('\r\n')[0]
    assert.ok(cab.endsWith('"OBSERVACIONES"'), cab)
  })

  test('las observaciones del documento salen en la última columna', () => {
    const doc = docReal()
    doc.observaciones = 'Camioneta Toyota Hilux 2019'
    const fila = generarLibroComprasCSV([doc]).split('\r\n')[1]
    assert.ok(fila.endsWith('"Camioneta Toyota Hilux 2019"'), fila)

    const sinObs = generarLibroComprasCSV([docReal()]).split('\r\n')[1]
    assert.ok(sinObs.endsWith('""'), sinObs)
  })
})
