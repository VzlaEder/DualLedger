import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  htmlComprobanteIva,
  htmlComprobanteIslr,
  periodoFiscalDe,
  PROVIDENCIA_IVA,
  LEY_IVA_ART11,
  ART16_PROVIDENCIA_IVA,
  DECRETO_ISLR,
  medir,
  envolver,
  ajustarMonto,
  limiteDeCampo,
  esMonto
} from '../src/utils/comprobanteRetencion.js'

// Réplica de los comprobantes reales del cliente:
//   pdf/clientes/Retencion 1796 CSC E030024.pdf   (IVA)
//   pdf/clientes/Retencion ISLR 638 M&A 2570.pdf  (ISLR)
//
// El comprobante se dibuja como un SVG de 842x595 (A4 apaisado) para que
// el layout coincida punto por punto con el PDF real del cliente.

const FIRMAS = {
  firma: 'data:image/png;base64,aG9sYQ==',
  sello: 'data:image/png;base64,c2VsbG8=',
  logo: 'data:image/png;base64,bG9nbw=='
}

const EMPRESA = {
  razonSocial: 'GRUPO HIERROCA, C.A.',
  rif: 'J500821484',
  direccion:
    'Av 2 San Juan, entre calle 4 y 3 local nro s/n sector frente al teatro municipal Municipio Carache Edo Trujillo',
  ...FIRMAS
}

const PROVEEDOR = {
  razonSocial: 'CORPORACIÓN SOCIALISTA DEL CEMENTO, S.A.',
  direccionFiscal:
    'CALLE LONDRES ENTRE CALLES NUEVA YORK Y TRINIDAD, EDIF TORRE VENEZOLANA DE CEMENTOS PISO 5, OF CENTRAL, URB. LAS MERCEDES - CARACAS MIRANDA - ZONA POSTAL 1060',
  telefono: '0212-5550101'
}

function datosIva() {
  return {
    comprobante: '20261200001796',
    fechaDeclaracion: '2026-12-01',
    fechaDocumento: '2026-11-29',
    numeroDocumento: 'E030024',
    numeroControl: '00-059552',
    documentoAfectado: '0',
    tipoDocumento: 'factura',
    montoDocumento: 4880073.6,
    montoExento: 0,
    baseImponible: 4206960,
    alicuota: 16,
    iva: 673113.6,
    retencion: 504835.2,
    rifRetenido: 'G20009048',
    nombreRetenido: 'CORPORACIÓN SOCIALISTA DEL CEMENTO, S.A.'
  }
}

function datosIslr() {
  return {
    numeroComprobante: '0000000638',
    fechaDeclaracion: '2026-12-01',
    fechaFactura: '2026-11-30',
    numeroFactura: '002570',
    numeroControl: '00-002670',
    conceptoNombre: 'Actividades Profesionales no mercantiles PJD',
    conceptoCodigo: 'HON-PRO',
    montoDocumento: 861690.13,
    baseImponible: 742836.32,
    porcentaje: 5,
    sustraendo: 0,
    montoRetenido: 37141.82,
    rifRetenido: 'J402981546',
    nombreRetenido: 'MENDEZ & ASOCIADOS'
  }
}

const ctx = () => ({ empresa: EMPRESA, proveedor: PROVEEDOR, porcentajeContribucion: 75 })

// El comprobante es un documento HTML con el SVG adentro.
const svgDe = (html) => {
  assert.ok(html.includes('<svg'), 'debe ser un SVG')
  assert.ok(html.includes('@page{size:A4 landscape;margin:0}'), 'impresión A4 apaisado')
  return html
}

const textosDe = (html) => [...html.matchAll(/<text[^>]*>([^<]*)<\/text>/g)].map((m) => m[1])

// Todo el texto del comprobante en una sola línea, sin escapar y con los
// espacios colapsados: sirve para buscar textos que el SVG parte en
// varios renglones (direcciones largas, párrafos legales).
const plano = (html) =>
  textosDe(html)
    .join(' ')
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim()

// ---------------------------------------------------------------
// Comprobante de IVA
// ---------------------------------------------------------------

test('el comprobante de IVA es un SVG de una hoja A4 apaisado', () => {
  const html = svgDe(htmlComprobanteIva(datosIva(), ctx()))
  assert.match(html, /viewBox="0 0 842 595"/)
  assert.ok(html.includes('COMPROBANTE DE RETENCION DE IMPUESTO AL VALOR AGREGADO'))
  assert.ok(html.includes('20261200001796'))
  assert.ok(html.includes('01/12/2026'))
  assert.ok(html.includes(PROVIDENCIA_IVA))
  assert.ok(html.includes('Providencia Administrativa Nº SNAT/2025/000054'))
})

test('el comprobante de IVA trae los 9 campos numerados del formato oficial', () => {
  const html = htmlComprobanteIva(datosIva(), ctx())
  assert.ok(html.includes('1. Fecha'))
  assert.ok(html.includes('2.Nombre o Razón Social del Agente de Retención'))
  assert.ok(html.includes('3.Rif Agente Retención'))
  assert.ok(html.includes('4.Periodo Fiscal'))
  assert.ok(html.includes('5.Dirección del Agente Fiscal de Retención'))
  assert.ok(html.includes('6.Nombre o Razón Social del Sujeto Retenido'))
  assert.ok(html.includes('7.Rif Sujeto Retenido'))
  assert.ok(html.includes('8. Dirección Fiscal'))
  assert.ok(html.includes('9. Teléfonos'))
  // Datos de la empresa y del proveedor (requisito: dirección fiscal).
  assert.ok(html.includes('GRUPO HIERROCA, C.A.'))
  assert.ok(html.includes('J500821484'))
  assert.ok(plano(html).includes(PROVEEDOR.direccionFiscal), 'dirección fiscal en dos renglones')
  assert.ok(html.includes(PROVEEDOR.telefono))
})

test('la dirección fiscal del documento manda sobre la del maestro del proveedor', () => {
  const conDireccion = { ...datosIva(), direccionFiscal: 'AVENIDA DEL LIBERTADOR, TORRE SUR, PISO 12 - CARACAS' }
  const html = htmlComprobanteIva(conDireccion, ctx())
  assert.ok(plano(html).includes('AVENIDA DEL LIBERTADOR'), 'se imprime la dirección del documento')
  assert.ok(!plano(html).includes(PROVEEDOR.direccionFiscal), 'no se mezcla con la del maestro')
  // Sin dirección en el documento se sigue usando la del maestro.
  const sinDireccion = htmlComprobanteIva(datosIva(), ctx())
  assert.ok(plano(sinDireccion).includes(PROVEEDOR.direccionFiscal))
})

test('la tabla de compras del comprobante de IVA tiene las 15 columnas reales', () => {
  const html = htmlComprobanteIva(datosIva(), ctx())
  // Los rótulos vienen tal cual los imprime el PDF del cliente.
  const columnas = [
    'Nro.', 'Fecha', 'Oper Factura', 'Número', 'Factura', 'Control', 'ND', 'NC',
    'Tipo', 'Transacc.', 'Afectada', 'Total', 'Incluy. IVA', 'Total Sin', 'Derec. IVA',
    'Base', 'Imponible', 'IVA', 'COMPRA', '%', 'Monto', 'IVA RETENIDO', 'Compras Internas'
  ]
  for (const c of columnas) assert.ok(html.includes(c), `falta la columna ${c}`)
  // Valores del comprobante real del cliente (con miles, como el original).
  assert.ok(html.includes('4.880.073,60'), 'total incluyendo IVA')
  assert.ok(html.includes('4.206.960,00'), 'base imponible')
  assert.ok(html.includes('673.113,60'), 'IVA')
  assert.ok(html.includes('504.835,20'), 'monto retenido')
  assert.ok(html.includes('01-Reg'), 'tipo de transacción')
  assert.ok(html.includes('75,00'), '% de contribución')
})

test('el comprobante de IVA incluye la ley, las firmas y la fecha de entrega', () => {
  const html = htmlComprobanteIva(datosIva(), ctx())
  const texto = plano(html)
  assert.ok(texto.includes(plano(escapado(LEY_IVA_ART11))), 'ley del Art. 11')
  assert.ok(html.includes('FIRMA AGENTE RETENCION'))
  assert.ok(html.includes('FIRMA SUJETO RETENIDO'))
  assert.ok(html.includes('Fecha de Entrega'))
  assert.ok(html.includes('____/____/____'))
  assert.ok(texto.includes(plano(escapado(ART16_PROVIDENCIA_IVA))), 'pie del Art. 16')
  assert.ok(html.includes('Gaceta Oficial N° 43.171'))
})

test('el comprobante de IVA dibuja logo, sello y firma de la empresa', () => {
  const html = htmlComprobanteIva(datosIva(), ctx())
  assert.ok(html.includes(`<image href="${FIRMAS.logo}"`), 'logo arriba')
  assert.ok(html.includes(`<image href="${FIRMAS.sello}"`), 'sello en la firma del agente')
  assert.ok(html.includes(`<image href="${FIRMAS.firma}"`), 'firma del agente')
  // El sujeto retenido firma en blanco (como en el formato impreso):
  // en el bloque de firmas solo están sello y firma del agente.
  const firmas = html.slice(html.indexOf('FIRMA AGENTE RETENCION') - 3000)
  assert.equal(firmas.split('<image').length - 1, 2, 'solo sello y firma del agente')
})

test('sin imágenes de empresa el comprobante de IVA queda sin etiquetas image', () => {
  const sinImagenes = {
    razonSocial: EMPRESA.razonSocial,
    rif: EMPRESA.rif,
    direccion: EMPRESA.direccion
  }
  const html = htmlComprobanteIva(datosIva(), { empresa: sinImagenes, proveedor: {} })
  assert.ok(!html.includes('<image'), 'nada de imágenes rotas')
  // Sin maestro de proveedor la dirección fiscal sale vacía (celda en blanco).
  assert.ok(!plano(html).includes('CALLE LONDRES'), 'no debe verse ninguna dirección ajena')
  assert.ok(html.includes('8. Dirección Fiscal'), 'el rótulo sigue ahí')
})

test('el comprobante de IVA escapa los datos del proveedor', () => {
  const html = htmlComprobanteIva(
    { ...datosIva(), nombreRetenido: 'ACME <S.A.> & "hijos"' },
    { empresa: EMPRESA, proveedor: {} }
  )
  assert.ok(html.includes('ACME &lt;S.A.&gt; &amp; &quot;hijos&quot;'))
  assert.ok(!html.includes('<S.A.>'))
})

test('la dirección fiscal larga del comprobante de IVA baja a dos renglones', () => {
  const html = htmlComprobanteIva(datosIva(), ctx())
  // El formato real parte la dirección en dos líneas dentro de su caja.
  const lineas = textosDe(html).filter((t) => t.startsWith('CALLE LONDRES'))
  assert.ok(lineas.length >= 1, 'al menos el primer renglón')
  const ancho = medir(lineas[0], 8.2, false)
  assert.ok(ancho <= 592, `el primer renglón debe caber en su caja (${ancho})`)
})

test('periodoFiscalDe sale de los 6 primeros dígitos del comprobante', () => {
  assert.equal(periodoFiscalDe({ comprobante: '20261200001796' }), '2026-12')
  assert.equal(periodoFiscalDe({ fechaDeclaracion: '2026-11-30' }), '2026-11')
  assert.equal(periodoFiscalDe({}), '—')
})

// ---------------------------------------------------------------
// Comprobante de ISLR
// ---------------------------------------------------------------

test('el comprobante de ISLR replica el encabezado del documento real', () => {
  const html = svgDe(htmlComprobanteIslr(datosIslr(), ctx()))
  assert.ok(html.includes('COMPROBANTE DE RETENCION DE IMPUESTO SOBRE LA RENTA'))
  assert.ok(html.includes('0000000638'))
  assert.ok(html.includes('01/12/2026'))
  assert.ok(html.includes('AGENTE DE RETENCION'))
  assert.ok(html.includes('BENEFICIARIO DEL PAGO'))
  assert.ok(html.includes('MENDEZ &amp; ASOCIADOS'), 'escape del ampersand')
})

test('la tabla del comprobante de ISLR tiene las columnas reales', () => {
  const html = htmlComprobanteIslr(datosIslr(), ctx())
  const columnas = [
    'Fecha', 'Factura', 'Nro Control', 'Concepto', 'Total Factura',
    'Base Retención:', '%', 'Sustraendo', 'Monto Retenido', 'Total', 'Retenido'
  ]
  for (const c of columnas) assert.ok(html.includes(c), `falta la columna ${c}`)
  assert.ok(html.includes('002570'))
  assert.ok(html.includes('00-002670'))
  assert.ok(html.includes('Actividades Profesionales no mercantiles PJD'))
})

test('la fila del comprobante de ISLR va sin separador de miles (como el real)', () => {
  const html = htmlComprobanteIslr(datosIslr(), ctx())
  // El PDF real del cliente imprime la fila SIN miles y el total CON miles.
  assert.ok(html.includes('861690,13'), 'total factura sin miles')
  assert.ok(html.includes('742836,32'), 'base sin miles')
  assert.ok(html.includes('37141,82'), 'monto retenido sin miles')
  assert.ok(html.includes('37.141,82'), 'total retenido con miles')
  assert.ok(!html.includes('861.690,13'), 'no miles en la fila')
})

test('el comprobante de ISLR incluye el decreto, las firmas y el total', () => {
  const html = htmlComprobanteIslr(datosIslr(), ctx())
  const texto = plano(html)
  assert.ok(texto.includes(plano(escapado(DECRETO_ISLR))), 'texto del Decreto')
  assert.ok(html.includes('GACETA OFICIAL N° 36203'))
  assert.ok(html.includes('ART.24'))
  assert.ok(html.includes('FIRMA AGENTE RETENCION'))
  assert.ok(html.includes('FIRMA PROVEEDOR'), 'el real dice FIRMA PROVEEDOR, no SUJETO RETENIDO')
  assert.ok(plano(html).includes('Total Retenido'))
  assert.ok(html.includes(`<image href="${FIRMAS.firma}"`))
})

test('el comprobante de ISLR usa la dirección fiscal del proveedor', () => {
  const html = htmlComprobanteIslr(datosIslr(), ctx())
  assert.ok(html.includes('Dirección:'), 'dirección del beneficiario')
  assert.ok(plano(html).includes(PROVEEDOR.direccionFiscal), 'dirección larga repartida en renglones')
  assert.ok(plano(html).includes(EMPRESA.direccion), 'dirección del agente')
})

// ---------------------------------------------------------------
// Medición y ajuste de texto (Arial embebido)
// ---------------------------------------------------------------

test('medir devuelve el ancho real de Arial en puntos', () => {
  // Anchos verificados contra los `it.width` del PDF del cliente (±0,4 %).
  assert.ok(Math.abs(medir('GRUPO HIERROCA, C.A.', 8.2, false) - 96) < 1)
  assert.ok(Math.abs(medir('Nro.', 8.2, true) - 16) < 1)
  assert.ok(medir('COMPROBANTE DE RETENCION DE IMPUESTO AL VALOR AGREGADO', 9.7, true) > 300)
  assert.ok(medir('', 8.2, false) === 0)
})

test('envolver parte el texto en renglones que caben en el ancho', () => {
  const txt =
    'CALLE LONDRES ENTRE CALLES NUEVA YORK Y TRINIDAD, EDIF TORRE VENEZOLANA DE CEMENTOS PISO 5, OF CENTRAL, URB. LAS MERCEDES - CARACAS MIRANDA - ZONA POSTAL 1060'
  const lineas = envolver(txt, 8.2, 590, false)
  assert.ok(lineas.length > 1, 'debe partirse en varios renglones')
  for (const l of lineas) assert.ok(medir(l, 8.2, false) <= 590.01, `sobra ancho en: ${l}`)
  assert.equal(lineas.join(' ').replace(/\s+/g, ' '), txt, 'no se pierde texto')
})

function escapado(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

// ---------------------------------------------------------------
// Desbordamiento: direcciones fiscales largas y montos altos
// ---------------------------------------------------------------

test('ajustarMonto: un monto nunca se parte ni se trunca', () => {
  const grande = '1.234.567.890,12'
  const r = ajustarMonto(grande, 8.2, 60)
  assert.equal(r.lineas.length, 1, 'una sola línea')
  assert.equal(r.lineas[0], grande, 'sin perder dígitos ni …')
  assert.ok(r.tam >= 5.5, 'no baja del mínimo legible')
  // Un monto corto se queda con su tamaño original.
  assert.deepEqual(ajustarMonto('10,00', 8.2, 60), { tam: 8.2, lineas: ['10,00'] })
})

test('limiteDeCampo: las direcciones pueden ocupar más renglones que el formato base', () => {
  const dir = { id: 'dirAgente', max: 3 }
  assert.ok(limiteDeCampo(dir) > dir.max, 'la dirección se imprime completa')
  assert.equal(limiteDeCampo({ id: 'fecha', max: 1 }), 1, 'los demás campos no cambian')
  assert.equal(esMonto('total'), true)
  assert.equal(esMonto('fecha'), false)
})

test('dirección fiscal enorme: se imprime completa (sin …) y empuja el dibujo', () => {
  const direccion = [
    'AVENIDA PRINCIPAL DEL SECTOR INDUSTRIAL, GALPÓN 47-A, ZONA POSTAL 1060,',
    'ENTRE CALLEJÓN LOS PINOS Y AVENIDA SAN JOSÉ, FRENTE A LA PLANTA DE',
    'TRATAMIENTO, MUNICIPIO CARACHE, ESTADO TRUJILLO, REPÚBLICA BOLIVARIANA',
    'DE VENEZUELA, TELÉFONO (0272) 123-4567, APARTADO POSTAL 2103'
  ].join(' ')
  const html = htmlComprobanteIva(
    datosIva(),
    { ...ctx(), empresa: { ...EMPRESA, direccion } }
  )
  const texto = plano(html)
  assert.ok(texto.includes('APARTADO POSTAL 2103'), 'conserva el final de la dirección')
  assert.ok(!texto.includes('…'), 'no se trunca')
  // La hoja crece (o empuja) pero sigue siendo imprimible en A4.
  assert.ok(html.includes('@page{size:A4 landscape;margin:0}'))
})

test('monto total altísimo en el comprobante ISLR: todos los dígitos', () => {
  const datos = { ...datosIslr(), montoRetenido: 1234567890.12 }
  const html = htmlComprobanteIslr(datos, ctx())
  const texto = plano(html)
  assert.ok(texto.includes('1234567890,12'), 'el monto completo: ' + texto.slice(0, 200))
  assert.ok(!texto.includes('…'))
})
