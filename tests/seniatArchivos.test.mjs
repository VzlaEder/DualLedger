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

test('el TXT tiene una línea por retención y 9 campos separados por pipe', () => {
  const txt = construirTxtRetencionesIva(listarRetencionesIva([documentoEjemplo()]))
  const lineas = txt.split('\n')
  assert.equal(lineas.length, 1)
  const campos = lineas[0].split(SEPARADOR)
  assert.equal(campos.length, CAMPOS_TXT.length)
  assert.equal(CAMPOS_TXT.length, 9)
  assert.equal(campos[0], '202609')
  assert.equal(campos[1], '20260900000001')
  assert.equal(campos[2], 'J500821484')
  assert.equal(campos[4], 'GRUPO HIERROCA, C.A.')
})

test('los montos del TXT usan punto decimal con 2 cifras', () => {
  const txt = construirTxtRetencionesIva(listarRetencionesIva([documentoEjemplo()]))
  const campos = txt.split('\n')[0].split(SEPARADOR)
  assert.equal(campos[5], '40000.00')
  assert.equal(campos[6], '6400.00')
  assert.equal(campos[7], '4800.00')
  assert.match(campos[5], /^\d+\.\d{2}$/)
})

test('el TXT escapa pipes y saltos de línea de los campos de texto', () => {
  const doc = { ...documentoEjemplo(), nombreRazon: 'EMPRESA | PRUEBA\nLÍNEA 2' }
  const txt = construirTxtRetencionesIva(listarRetencionesIva([doc]))
  const campos = txt.split('\n')[0].split(SEPARADOR)
  assert.equal(campos.length, 9, 'un pipe en el nombre no debe romper la línea')
  assert.equal(campos[4], 'EMPRESA / PRUEBA LÍNEA 2')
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
  assert.equal(ret.conceptoCodigo, 'HON-PRO')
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

test('el XML tiene cabecera, comprobantes y raíz RetencionesISLR', () => {
  const xml = construirXmlRetencionesIslr(listarRetencionesIslr([documentoEjemplo()]), { rif: 'J500821484', razonSocial: 'GRUPO HIERROCA, C.A.' })
  assert.ok(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>'))
  assert.match(xml, /<RetencionesISLR>/)
  assert.match(xml, /<\/RetencionesISLR>/)
  assert.match(xml, /<RifRetenedor>J500821484<\/RifRetenedor>/)
  assert.match(xml, /<NombreRetenedor>GRUPO HIERROCA, C.A.<\/NombreRetenedor>/)
  assert.match(xml, /<Periodo>202609<\/Periodo>/)
  assert.equal((xml.match(/<Comprobante>/g) || []).length, 1)
  assert.match(xml, /<MontoRetenido>2000.00<\/MontoRetenido>/)
  assert.match(xml, /<BaseImponible>40000.00<\/BaseImponible>/)
  assert.match(xml, /<Porcentaje>5.00<\/Porcentaje>/)
  assert.match(xml, /<ConceptoCodigo>HON-PRO<\/ConceptoCodigo>/)
})

test('el XML sin retenciones queda bien formado (Comprobantes vacío)', () => {
  const xml = construirXmlRetencionesIslr([], { rif: 'J1', razonSocial: 'X' })
  assert.match(xml, /<Comprobantes \/>/)
  assert.equal((xml.match(/<Comprobante>/g) || []).length, 0)
})

test('escaparXml codifica los caracteres que rompen el documento', () => {
  assert.equal(escaparXml('A & B < C > D " E \' F'), 'A &amp; B &lt; C &gt; D &quot; E &apos; F')
  assert.equal(escaparXml(null), '')
  const xml = construirXmlRetencionesIslr([{ rifRetenido: 'J1&2', nombreRetenido: '<EMPRESA>', numeroComprobante: '1', montoRetenido: 10 }], {})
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
