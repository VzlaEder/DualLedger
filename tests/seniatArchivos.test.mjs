import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  CAMPOS_TXT,
  SEPARADOR,
  construirTxtRetencionesIva,
  generarTxtRetencionesIva,
  listarRetencionesIva,
  nombreArchivoTxt,
  periodoDeFecha,
  retencionIvaDeDocumento
} from '../src/utils/seniatTxt.js'
import {
  construirXmlRetencionesIslr,
  escaparXml,
  generarXmlRetencionesIslr,
  listarRetencionesIslr,
  nombreArchivoXml,
  retencionIslrDeDocumento
} from '../src/utils/seniatXml.js'
import { aDocumentoLibro, calcularRetenciones, facturaVacia } from '../src/services/comprasDiarias.js'

const conceptos = [
  { codigo: 'HON-PRO', nombre: 'Honorarios profesionales', porcentaje: 5, sustraendoUt: 0, baseMinimaUt: 50, activo: true }
]

// Documento tal como lo guarda Compras diarias: campos planos en la raíz
// + payload.retenciones / payload.totales anidados.
function facturaEjemplo() {
  return {
    ...facturaVacia(),
    proveedorRif: 'J500821484',
    proveedorNombre: 'GRUPO HIERROCA, C.A.',
    fechaEmision: '2026-09-14',
    fechaDeclaracion: '2026-09-14',
    nroFactura: '20FP7700056',
    nroControl: '000208926',
    codigoCuenta: '6.1.07.00',
    porcentajeContribucion: 75,
    conceptoIslr: 'HON-PRO',
    detalles: [
      { codigo: '6.1.07.00', descripcion: 'Honorarios Contadores', cantidad: 1, precio: 40000, alicuotaIVA: 16 }
    ]
  }
}

function opciones() {
  return { unidadTributaria: 150, conceptos, tasaIGTF: 0, secuencia: 1 }
}

function documentoEjemplo() {
  return aDocumentoLibro(facturaEjemplo(), opciones())
}

// ---------------------------------------------------------------
// F-01 — TXT de retenciones de IVA
// ---------------------------------------------------------------

test('periodoDeFecha convierte fechas ISO a AAAAMM', () => {
  assert.equal(periodoDeFecha('2026-09-14'), '202609')
  assert.equal(periodoDeFecha('2026-01-01'), '202601')
  assert.equal(periodoDeFecha('202609'), '202609')
  assert.equal(periodoDeFecha(''), '')
  assert.equal(periodoDeFecha(null), '')
})

test('retencionIvaDeDocumento arma la línea desde el payload real', () => {
  const linea = retencionIvaDeDocumento(documentoEjemplo())
  assert.ok(linea, 'la factura de ejemplo debe producir retención de IVA')
  assert.equal(linea.periodo, '202609')
  assert.equal(linea.comprobante, '20260900000001')
  assert.equal(linea.rifRetenido, 'J500821484')
  assert.equal(linea.cedula, '', 'los RIF con J/G/E no llevan cédula')
  assert.equal(linea.nombreRetenido, 'GRUPO HIERROCA, C.A.')
  assert.equal(linea.baseImponible, 40000)
  assert.equal(linea.iva, 6400)
  // Ret IVA = base 40000 × 16% × 75% = 4800
  assert.equal(linea.retencion, 4800)
  assert.equal(linea.fechaDeclaracion, '2026-09-14')
  assert.equal(linea.fechaFactura, '2026-09-14', 'el comprobante muestra la fecha de emisión de la factura')
})

test('retencionIvaDeDocumento devuelve null sin retención', () => {
  const sin = { ...documentoEjemplo(), retIVA: 0, payload: { ...documentoEjemplo().payload, retenciones: { ...documentoEjemplo().payload.retenciones, retIva: 0 } } }
  assert.equal(retencionIvaDeDocumento(sin), null)
  assert.equal(retencionIvaDeDocumento({}), null)
})

test('retencionIvaDeDocumento toma la cédula de un RIF natural', () => {
  const doc = { ...documentoEjemplo(), rif: 'V-12345678' }
  const linea = retencionIvaDeDocumento(doc)
  assert.equal(linea.rifRetenido, 'V12345678')
  assert.equal(linea.cedula, '12345678')
})

test('listarRetencionesIva filtra los documentos sin retención', () => {
  const con = documentoEjemplo()
  const sinIva = { ...con, retIVA: 0, payload: { ...con.payload, retenciones: { ...con.payload.retenciones, retIva: 0 } } }
  const lista = listarRetencionesIva([con, sinIva, con])
  assert.equal(lista.length, 2)
  assert.equal(listarRetencionesIva(null).length, 0)
})

test('el TXT tiene una línea por retención y 16 campos separados por TAB', () => {
  const txt = construirTxtRetencionesIva(listarRetencionesIva([documentoEjemplo()]), { rifAgente: 'J500821484' })
  const lineas = txt.split('\r\n').filter(Boolean)
  assert.equal(lineas.length, 1)
  const campos = lineas[0].split(SEPARADOR)
  assert.equal(campos.length, CAMPOS_TXT.length)
  assert.equal(CAMPOS_TXT.length, 16)
  assert.equal(SEPARADOR, '\t')
  assert.equal(campos[0], 'J500821484', 'RIF del agente de retención')
  assert.equal(campos[1], '202609', 'periodo desde el comprobante')
  assert.equal(campos[2], '2026-09-14', 'fecha del documento')
  assert.equal(campos[3], 'C', 'tipo de operación: compras')
  assert.equal(campos[4], '01', 'tipo de documento: factura')
  assert.equal(campos[5], 'J500821484', 'RIF retenido')
  assert.equal(campos[12], '20260900000001', 'número de comprobante')
})

test('los montos del TXT llevan espacio inicial y punto decimal sin ceros de más', () => {
  const txt = construirTxtRetencionesIva(listarRetencionesIva([documentoEjemplo()]), { rifAgente: 'J1' })
  const campos = txt.split('\r\n').filter(Boolean)[0].split(SEPARADOR)
  // Campos 9, 10, 11, 14 y 15 del formato oficial.
  assert.equal(campos[8], ' 46400', 'monto documento (40000 + 6400 IVA)')
  assert.equal(campos[9], ' 40000', 'base imponible')
  assert.equal(campos[10], ' 4800', 'IVA retenido')
  assert.equal(campos[13], ' 0', 'monto exento')
  assert.equal(campos[14], ' 16', 'alícuota')
  assert.equal(campos[15], '0', 'expediente de importación sin dato')
})

test('el TXT coincide línea por línea con el formato del archivo real del cliente', () => {
  // Réplica de una línea de pdf/clientes/RETIVA202611 1ra quincena.txt:
  // J500821484 202611 2026-09-15 C 01 J001198490 293316 00-00222816
  //   ' 2789337.23' ' 2404601.06' ' 288552.13' 0 20261100001715 ' 0' ' 16' 0
  const base = documentoEjemplo()
  const doc = {
    ...base,
    rif: 'J001198490',
    nombreRazon: 'PROVEEDOR EJEMPLO',
    fecha: '2026-09-15',
    nroFactura: '293316',
    nroControl: '00-00222816',
    totalComprasIVA: 2789337.23,
    baseNacional: 2404601.06,
    retIVA: 288552.13,
    noGravadas: 0,
    alicuotaNac: 16,
    comprobanteIVA: '20261100001715',
    nroFacturaAfectada: '',
    payload: {
      ...base.payload,
      retenciones: {
        ...base.payload.retenciones,
        retIva: 288552.13,
        baseIva: 2404601.06,
        comprobanteIVA: '20261100001715',
        alicuota: 16
      }
    }
  }
  const txt = construirTxtRetencionesIva(listarRetencionesIva([doc]), { rifAgente: 'J500821484' })
  const esperado = [
    'J500821484', '202611', '2026-09-15', 'C', '01', 'J001198490', '293316', '00-00222816',
    ' 2789337.23', ' 2404601.06', ' 288552.13', '0', '20261100001715', ' 0', ' 16', '0'
  ].join('\t')
  assert.equal(txt, esperado + '\r\n', 'una línea exactamente igual a la del archivo real')
})

test('una nota de crédito se marca como tipo de documento 02', () => {
  const doc = { ...documentoEjemplo(), tipoDocumento: 'nota_credito' }
  const txt = construirTxtRetencionesIva(listarRetencionesIva([doc]), { rifAgente: 'J1' })
  assert.equal(txt.split('\r\n').filter(Boolean)[0].split(SEPARADOR)[4], '02')
})

test('el TXT escapa tabuladores y saltos de línea de los campos de texto', () => {
  const doc = { ...documentoEjemplo(), nroControl: 'A\tB\nC | D' }
  const txt = construirTxtRetencionesIva(listarRetencionesIva([doc]), { rifAgente: 'J1' })
  const campos = txt.split('\r\n').filter(Boolean)[0].split(SEPARADOR)
  assert.equal(campos.length, 16, 'un tabulador en el número de control no debe romper la línea')
  assert.equal(campos[7], 'A B C / D')
})

test('generarTxtRetencionesIva y nombreArchivoTxt producen el archivo esperado', () => {
  const lista = listarRetencionesIva([documentoEjemplo()])
  const txt = generarTxtRetencionesIva([documentoEjemplo()])
  assert.equal(txt, construirTxtRetencionesIva(lista))
  assert.equal(nombreArchivoTxt(lista), 'retenciones-iva-202609.txt')
  assert.equal(generarTxtRetencionesIva([]), '')
})

// ---------------------------------------------------------------
// F-02 — XML de retenciones de ISLR
// ---------------------------------------------------------------

test('retencionIslrDeDocumento arma los datos desde el payload real', () => {
  const doc = documentoEjemplo()
  const ret = retencionIslrDeDocumento(doc)
  assert.ok(ret, 'la factura de ejemplo debe producir retención ISLR')
  assert.equal(ret.rifRetenido, 'J500821484')
  assert.equal(ret.nombreRetenido, 'GRUPO HIERROCA, C.A.')
  assert.equal(ret.numeroComprobante, '0000000001')
  assert.equal(ret.numeroControl, '000208926')
  assert.equal(ret.numeroFactura, '20FP7700056')
  assert.equal(ret.fechaFactura, '2026-09-14')
  // El portal exige el código de 3 dígitos: la clave interna
  // 'HON-PRO' se resuelve a '002' (§14.2).
  assert.equal(ret.conceptoCodigo, '002')
  assert.equal(ret.conceptoNombre, 'Honorarios profesionales')
  assert.equal(ret.baseImponible, 40000)
  assert.equal(ret.porcentaje, 5)
  // Ret ISLR = (40000 × 5%) − (0 × 150 UT) = 2000
  assert.equal(ret.montoRetenido, 2000)
})

test('retencionIslrDeDocumento devuelve null sin retención ISLR', () => {
  const con = documentoEjemplo()
  const sin = { ...con, payload: { ...con.payload, retenciones: { ...con.payload.retenciones, retIslr: 0 } } }
  assert.equal(retencionIslrDeDocumento(sin), null)
  assert.equal(retencionIslrDeDocumento({}), null)
})

test('listarRetencionesIslr filtra los documentos sin retención', () => {
  const con = documentoEjemplo()
  const sin = { ...con, payload: { ...con.payload, retenciones: { ...con.payload.retenciones, retIslr: 0 } } }
  assert.equal(listarRetencionesIslr([con, sin]).length, 1)
  assert.equal(listarRetencionesIslr(undefined).length, 0)
})

test('el XML tiene raíz RelacionRetencionesISLR con RIF y periodo en atributos', () => {
  const xml = construirXmlRetencionesIslr(listarRetencionesIslr([documentoEjemplo()]), { rif: 'J500821484', razonSocial: 'GRUPO HIERROCA, C.A.' })
  assert.ok(xml.startsWith('<?xml version="1.0" encoding="ISO-8859-1"?>'))
  assert.ok(xml.includes('<RelacionRetencionesISLR RifAgente="J500821484" Periodo="202609">'))
  assert.ok(xml.includes('</RelacionRetencionesISLR>'))
  // El formato real no lleva ni RifRetenedor ni NombreRetenedor.
  assert.ok(!xml.includes('RifRetenedor'))
  assert.ok(!xml.includes('NombreRetenedor'))
  assert.equal((xml.match(/<DetalleRetencion>/g) || []).length, 1)
  assert.ok(xml.includes('<RifRetenido>J500821484</RifRetenido>'))
  assert.ok(xml.includes('<NumeroFactura>20FP7700056</NumeroFactura>'))
  assert.ok(xml.includes('<NumeroControl>000208926</NumeroControl>'))
  assert.ok(xml.includes('<FechaOperacion>14/09/2026</FechaOperacion>'))
  assert.ok(xml.includes('<CodigoConcepto>002</CodigoConcepto>'))
  assert.ok(xml.includes('<MontoOperacion>40000</MontoOperacion>'), 'montos sin ceros sobrantes')
  assert.ok(xml.includes('<PorcentajeRetencion>5</PorcentajeRetencion>'), 'porcentaje entero')
})

test('el XML coincide con el formato del archivo real del cliente', () => {
  // Réplica de un detalle de pdf/clientes/ISLR202611.xml (sin sangría,
  // una etiqueta por línea, CRLF y salto final).
  const ret = {
    rifRetenido: 'J500843577',
    numeroFactura: '0000015116',
    numeroControl: '00015798',
    fechaFactura: '2026-11-06',
    conceptoCodigo: '055',
    baseImponible: 671165.7,
    porcentaje: 2
  }
  const xml = construirXmlRetencionesIslr([ret], { rif: 'J500821484' }, { periodo: '202611' })
  const esperado = [
    '<?xml version="1.0" encoding="ISO-8859-1"?>',
    '<RelacionRetencionesISLR RifAgente="J500821484" Periodo="202611">',
    '<DetalleRetencion>',
    '<RifRetenido>J500843577</RifRetenido>',
    '<NumeroFactura>0000015116</NumeroFactura>',
    '<NumeroControl>00015798</NumeroControl>',
    '<FechaOperacion>06/11/2026</FechaOperacion>',
    '<CodigoConcepto>055</CodigoConcepto>',
    '<MontoOperacion>671165.7</MontoOperacion>',
    '<PorcentajeRetencion>2</PorcentajeRetencion>',
    '</DetalleRetencion>',
    '</RelacionRetencionesISLR>',
    ''
  ].join('\r\n')
  assert.equal(xml, esperado, 'línea por línea igual al XML real del cliente')
})

test('el XML sin retenciones queda bien formado (sin DetalleRetencion)', () => {
  const xml = construirXmlRetencionesIslr([], { rif: 'J1', razonSocial: 'X' })
  assert.ok(xml.includes('<RelacionRetencionesISLR RifAgente="J1"'))
  assert.ok(xml.includes('</RelacionRetencionesISLR>'))
  assert.equal((xml.match(/<DetalleRetencion>/g) || []).length, 0)
})

test('escaparXml codifica los caracteres que rompen el documento', () => {
  assert.equal(escaparXml('A & B < C > D " E \' F'), 'A &amp; B &lt; C &gt; D &quot; E &apos; F')
  assert.equal(escaparXml(null), '')
  const xml = construirXmlRetencionesIslr([{ rifRetenido: 'J1&2', conceptoCodigo: '<EMPRESA>', numeroComprobante: '1', montoRetenido: 10 }], {})
  assert.match(xml, /J1&amp;2/)
  assert.match(xml, /&lt;EMPRESA&gt;/)
  assert.ok(!/<EMPRESA>/.test(xml))
})

test('generarXmlRetencionesIslr y nombreArchivoXml producen el archivo esperado', () => {
  const lista = listarRetencionesIslr([documentoEjemplo()])
  const xml = generarXmlRetencionesIslr([documentoEjemplo()], { rif: 'J500821484', razonSocial: 'GRUPO HIERROCA, C.A.' })
  assert.equal(xml, construirXmlRetencionesIslr(lista, { rif: 'J500821484', razonSocial: 'GRUPO HIERROCA, C.A.' }))
  assert.equal(nombreArchivoXml(lista), 'retenciones-islr-202609.xml')
})

test('una factura con ambas retenciones alimenta los dos archivos', () => {
  const doc = documentoEjemplo()
  const retencionesIva = listarRetencionesIva([doc])
  const retencionesIslr = listarRetencionesIslr([doc])
  assert.equal(retencionesIva.length, 1)
  assert.equal(retencionesIslr.length, 1)
  // El comprobante de cada archivo es el de su propio impuesto.
  assert.equal(retencionesIva[0].comprobante, '20260900000001')
  assert.equal(retencionesIslr[0].numeroComprobante, '0000000001')
})

test('las fórmulas de retención del manual coinciden con los montos exportados', () => {
  // Ret IVA = base × alícuota × %contribución / 100 / 100
  const ret = calcularRetenciones(facturaEjemplo(), opciones())
  assert.equal(ret.retIva, 40000 * 16 / 100 * 75 / 100)
  // Ret ISLR = (base × % / 100) − (sustraendo × UT)
  assert.equal(ret.retIslr, 40000 * 5 / 100 - 0 * 150)
})
