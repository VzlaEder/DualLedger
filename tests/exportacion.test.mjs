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
  { codigo: '1.1.2.01.005', nombre: 'IVA Crédito Fiscal' },
  { codigo: '2.1.1.01.001', nombre: 'Proveedores' },
  { codigo: '2.1.2.01.001', nombre: 'Ret. IVA por pagar' },
  { codigo: '2.1.2.01.002', nombre: 'Ret. ISLR por pagar' }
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
    // 19 columnas también en CSV
    assert.equal(lineas[1].split('";"').length, 19)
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
    // El asiento de compras tiene 5 partidas
    const compras = lineas.filter((l) => l.startsWith('2026-03-15|compras|'))
    assert.equal(compras.length, 5)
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
    // Proveedores: debe en el asiento de retención IVA (120) e ISLR (60)
    const prov = txt.split('\r\n').find((l) => l.startsWith('2.1.1.01.001|'))
    assert.ok(prov.includes('|180.00|980.00|'))
  })
})

// ============================================================
// Retenciones TXT
// ============================================================
describe('generarRetencionesIVATXT', () => {
  test('solo documentos con retención IVA, con sus 9 columnas', () => {
    const txt = generarRetencionesIVATXT([docReal()])
    const lineas = txt.split('\r\n')
    assert.equal(lineas[0].split('|').length, 9)
    assert.equal(lineas.length, 2)
    const fila = lineas[1].split('|')
    assert.equal(fila[0], '00000001') // comprobante
    assert.equal(fila[1], '2026-03-20')
    assert.equal(fila[4], '1000.00') // base
    assert.equal(fila[5], '16.00') // alícuota
    assert.equal(fila[6], '75.00') // % contribución
    assert.equal(fila[7], '120.00') // retención
    assert.equal(fila[8], 'FC-000123')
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
  test('estructura raíz y detalle con código de concepto', () => {
    const xml = generarXMLRetencionesISLR([docReal()], { rif: 'J500821484', razonSocial: 'GRUPO HIERROCA' })
    assert.ok(xml.startsWith('<?xml version="1.0" encoding="ISO-8859-1"?>'))
    assert.ok(xml.includes('<RetencionesISLR>'))
    assert.ok(xml.includes('</RetencionesISLR>'))
    assert.ok(xml.includes('<CodigoConcepto>001</CodigoConcepto>'))
    assert.ok(xml.includes('<Porcentaje>10.00</Porcentaje>'))
    assert.ok(xml.includes('<BaseImponible>1000.00</BaseImponible>'))
    assert.ok(xml.includes('<MontoRetencion>60.00</MontoRetencion>'))
    // Concepto adicional
    assert.ok(xml.includes('<CodigoConcepto>055</CodigoConcepto>'))
    assert.ok(xml.includes('<MontoRetencion>20.00</MontoRetencion>'))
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
