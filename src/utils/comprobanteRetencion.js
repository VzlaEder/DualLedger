// ============================================================
// DualLedger - Comprobantes de retención (IVA e ISLR)
// ============================================================
// Se reconstruyen como SVG de 842x595 pt con la geometría EXACTA de
// los comprobantes reales del cliente (ver comprobanteLayout.js):
//   pdf/clientes/Retencion 1796 CSC E030024.pdf    (IVA)
//   pdf/clientes/Retencion ISLR 638 M&A 2570.pdf   (ISLR)
//
// Textos legales fijos (no se editan desde la UI):
//   IVA  : Providencia SNAT/2025/000054 + Art. 11 Ley del IVA +
//           Art. 16 de la misma Providencia (G.O. 43.171).
//   ISLR : Decreto de retención G.O. N° 36203 de fecha 12/05/1997
//           Art. 24.
//
// Firmas: la empresa aporta logo, firma y sello (data URL, ya
// validados en utils/empresa.js). El sujeto retenido firma en
// blanco, como en el formato impreso.
// ============================================================

import { dinero, fechaMostrar, esc } from './reporte.js'
import {
  ANCHOS_ARIAL,
  ANCHOS_ARIAL_NEGRITA,
  LAYOUT_IVA,
  LAYOUT_ISLR
} from './comprobanteLayout.js'

// --- Textos oficiales (los del comprobante real del cliente) ---

export const PROVIDENCIA_IVA =
  'Providencia Administrativa Nº SNAT/2025/000054 de fecha 02 de Julio 2025'

// El real los imprime en tres renglones; se parte en los mismos
// puntos para conservar el dibujo exacto.
const LEY_IVA_LINEAS = [
  'LEY DEL IVA - ART. N° 11: " La administracion Tributaria podra designar como responsables del pago del impuesto, en',
  'calidad de agentes de retencion a quienes por sus funciones publicas o por razon de sus actividades privadas intervengan',
  'en operaciones gravadas con el impuesto establecido en este Decreto con Rango, Valor y Fuerza de Ley"'
]

export const LEY_IVA_ART11 = LEY_IVA_LINEAS.join(' ')

export const ART16_PROVIDENCIA_IVA =
  'Este comprobante se emite según lo establecido en el Artículo Nº 16 de la Providencia ' +
  'Administrativa Nº SNAT/2025/000054 de fecha 02 de julio de 2025, Publicada Gaceta Oficial ' +
  'N° 43.171 de fecha 16 Julio de 2025'

// Renglón 1 en negrita 6.7; los tres siguientes en 8.2.
const DECRETO_ISLR_LINEAS = [
  'DECRETO DE RETENCION GACETA OFICIAL N° 36203 DE FECHA 12 DE MAYO DE 1997 ART.24',
  'Los agentes de retención están obligados a entregar a los contribuyentes un comprobante',
  'por cada retención de impuesto que practique, en el cual se indique, entre otra información',
  'el monto pagado en cuenta y la cantidad retenida'
]

export const DECRETO_ISLR =
  DECRETO_ISLR_LINEAS[0] + '  ' + DECRETO_ISLR_LINEAS.slice(1).join(' ')

// El real trunca este pie ("…de fecha 16 Julio de 20"); aquí se
// imprime completo, encogido solo lo necesario para caber.
const PIE_IVA = { y: 561, x: 46, ancho: 754, tam: 7.5, negrita: true }

// ============================================================
// Métrica de Arial (tablas medidas en el navegador, ver
// comprobanteLayout.js): permite medir/envolver sin tocar el DOM.
// ============================================================
const ANCHO_CAR = (negrita) => (negrita ? ANCHOS_ARIAL_NEGRITA : ANCHOS_ARIAL)

export function medir(txt, tam, negrita = false) {
  const tabla = ANCHO_CAR(!!negrita)
  const s = String(txt)
  let suma = 0
  for (let i = 0; i < s.length; i++) {
    const code = s.charCodeAt(i)
    const ancho = code === 8230 ? 1000 : tabla[code - 32] // … = 1 em
    suma += ancho === undefined ? 556 : ancho
  }
  return (suma / 1000) * tam
}

export function envolver(txt, tam, max, negrita = false) {
  const lineas = []
  let actual = ''
  for (const bruta of String(txt).trim().split(/\s+/)) {
    if (!bruta) continue
    let palabra = bruta
    // Palabra más ancha que la caja: se corta a mano.
    while (palabra.length > 1 && medir(palabra, tam, negrita) > max) {
      let corte = palabra.length - 1
      while (corte > 1 && medir(palabra.slice(0, corte), tam, negrita) > max) corte--
      if (actual) {
        lineas.push(actual)
        actual = ''
      }
      lineas.push(palabra.slice(0, corte))
      palabra = palabra.slice(corte)
    }
    const cand = actual ? `${actual} ${palabra}` : palabra
    if (actual && medir(cand, tam, negrita) > max) {
      lineas.push(actual)
      actual = palabra
    } else {
      actual = cand
    }
  }
  if (actual) lineas.push(actual)
  return lineas
}

// Encoge el cuerpo hasta que quepa en `maxLineas`; si aun así no
// cabe, trunca el último renglón con …
function ajustar(txt, tam, max, maxLineas, negrita = false) {
  let t = tam
  let lineas = envolver(txt, t, max, negrita)
  while (lineas.length > maxLineas && t > 5.5) {
    t = Math.round((t - 0.1) * 10) / 10
    lineas = envolver(txt, t, max, negrita)
  }
  if (lineas.length > maxLineas) {
    lineas = lineas.slice(0, maxLineas)
    let ult = lineas[maxLineas - 1]
    while (ult.length > 1 && medir(`${ult}…`, t, negrita) > max) ult = ult.slice(0, -1)
    lineas[maxLineas - 1] = `${ult}…`
  }
  return { tam: t, lineas }
}

// Montos: NUNCA se parten ni se truncan (perder un dígito de un monto
// es peor que un renglón apretado). Se encogen hasta el mínimo; si aún
// no cabe, se imprime completo al mínimo y crece hacia la izquierda
// cuando el campo va anclado a la derecha.
export function ajustarMonto(txt, tam, max) {
  const s = String(txt)
  let t = tam
  while (t > 5.5 && medir(s, t) > max) t = Math.round((t - 0.1) * 10) / 10
  return { tam: t, lineas: [s] }
}

// Campos de texto largo (direcciones fiscales): se imprimen COMPLETOS,
// sin limite de renglones y sin truncarse. Cada renglon de mas agrega
// una linea y baja todo lo que sigue (campo 6, campo 8, la tabla y el
// bloque inferior) para cuadrar el formato; la hoja crece lo necesario
// y luego se escala a A4 al imprimir/descargar.
const CAMPOS_EXTENSIBLES = new Set(['dirAgente', 'dirSujeto', 'dirFiscal'])

export function limiteDeCampo(c) {
  return CAMPOS_EXTENSIBLES.has(c.id) ? Number.POSITIVE_INFINITY : c.max
}

// Ids cuyo valor es un monto/número: no se parten ni se truncan.
const IDS_MONTO = new Set(['total', 'monto', 'base', 'iva', 'porcentaje', 'sustraendo', 'sinIva', 'compra'])

export function esMonto(id) {
  return IDS_MONTO.has(id)
}

// Interlineado de un campo del layout (si el formato trae un segundo
// renglón se respeta su medida; si no, el estándar de 12 pt).
function pasoDe(c) {
  return c.lineas.length > 1 ? c.lineas[1] - c.lineas[0] : 12
}

// ============================================================
// Auxiliares
// ============================================================

// Periodo fiscal AAAA-MM: de los 6 primeros dígitos del comprobante
// (20261200001796 -> 2026-12); si no, de la fecha de declaración.
export function periodoFiscalDe(datos = {}) {
  const comp = String(datos.comprobante || '').replace(/\s/g, '')
  if (/^\d{6}/.test(comp)) return `${comp.slice(0, 4)}-${comp.slice(4, 6)}`
  const fecha = String(datos.fechaDeclaracion || '')
  if (/^\d{4}-\d{2}/.test(fecha)) return fecha.slice(0, 7)
  return '—'
}

// Tipo de transacción del Libro de Compras (el real usa '01-Reg').
function tipoTransaccionDe(datos) {
  if (datos.tipoTransaccion) return String(datos.tipoTransaccion)
  const tipo = String(datos.tipoDocumento || '').toLowerCase()
  if (tipo.includes('nota_credito') || tipo.includes('nota credito') || datos.numeroNotaCredito)
    return '02-NC'
  if (tipo.includes('nota_debito') || tipo.includes('nota debito') || datos.numeroNotaDebito)
    return '03-ND'
  return '01-Reg'
}

function cero(v) {
  const n = Number(v)
  return isFinite(n) && n !== 0 ? v : null
}

// Montos de la fila ISLR: sin separador de miles (así los emite el
// formato real del cliente: 861690,13 / 37141,82).
function dineroSinMiles(v) {
  const [entero, decimal] = dinero(v).split(',')
  const limpio = entero.replace(/\./g, '')
  return decimal === undefined ? limpio : `${limpio},${decimal}`
}

function empresaDe(ctx) {
  return (ctx && ctx.empresa) || {}
}

function proveedorDe(ctx) {
  return (ctx && ctx.proveedor) || {}
}

// Solo se embeben las imágenes validadas como data URL (mismo
// criterio que utils/empresa.js): nada de URLs externas.
function imagen(src) {
  return typeof src === 'string' &&
    /^data:image\/(png|jpe?g|webp|gif|svg\+xml);base64,/i.test(src)
    ? src
    : ''
}

// Redondeo a 2 decimales: las sumas de coordenadas (campos + filas +
// empuje) arrastran ruido de punto flotante (293.70000000000005).
const n2 = (v) => Math.round(v * 100) / 100

function imagenTag(src, x, y, w, h) {
  const url = imagen(src)
  if (!url || !w || !h) return ''
  return (
    `<image href="${esc(url)}" x="${n2(x)}" y="${n2(y)}" width="${n2(w)}" height="${n2(h)}" ` +
    'preserveAspectRatio="xMidYMid meet"/>'
  )
}

function texto(x, y, txt, { tam = 8.2, negrita = false, ancla = 0 } = {}) {
  return (
    `<text x="${n2(x)}" y="${n2(y)}" font-size="${tam}" fill="#000000"` +
    (negrita ? ' font-weight="bold"' : '') +
    (ancla ? ' text-anchor="end"' : '') +
    `>${esc(txt)}</text>`
  )
}

// ============================================================
// Valores de campos y de la fila de detalle
// ============================================================
function valorCampo(tipo, id, d, ctx) {
  const e = empresaDe(ctx)
  const p = proveedorDe(ctx)
  const vacio = ''
  if (tipo === 'iva') {
    switch (id) {
      case 'fecha':
        return d.fechaDeclaracion ? fechaMostrar(d.fechaDeclaracion) : vacio
      case 'numero':
        return d.comprobante || vacio
      case 'agente':
        return e.razonSocial || vacio
      case 'rifAgente':
        return e.rif || vacio
      case 'periodo':
        return periodoFiscalDe(d)
      case 'dirAgente':
        return e.direccion || vacio
      case 'sujeto':
        return d.nombreRetenido || vacio
      case 'rifSujeto':
        return d.rifRetenido || vacio
      case 'dirFiscal':
        return d.direccionFiscal || p.direccionFiscal || vacio
      case 'telefono':
        return p.telefono || vacio
    }
    return vacio
  }
  switch (id) {
    case 'numero':
      return d.numeroComprobante || vacio
    case 'fecha':
      return d.fechaDeclaracion ? fechaMostrar(d.fechaDeclaracion) : vacio
    case 'rifAgente':
      return e.rif || vacio
    case 'agente':
      return e.razonSocial || vacio
    case 'dirAgente':
      return e.direccion || vacio
    case 'rifSujeto':
      return d.rifRetenido || vacio
    case 'sujeto':
      return d.nombreRetenido || p.razonSocial || vacio
    case 'dirSujeto':
      return d.direccionFiscal || p.direccionFiscal || vacio
    case 'total':
      return d.montoRetenido === undefined || d.montoRetenido === null
        ? vacio
        : dinero(d.montoRetenido)
  }
  return vacio
}

function valorFila(tipo, id, d, ctx, indice, contribucion) {
  // Ausencia de dato -> celda vacía (0 real sí se imprime como 0,00).
  const num = (v, fmt) => (v === undefined || v === null || v === '' ? '' : fmt(v))
  if (tipo === 'iva') {
    switch (id) {
      case 'nro':
        return String(indice + 1)
      case 'fecha': {
        const f = d.fechaDocumento || d.fechaFactura
        return f ? fechaMostrar(f) : ''
      }
      case 'factura':
        return d.numeroDocumento || ''
      case 'control':
        return d.numeroControl || ''
      case 'nd':
        return cero(d.numeroNotaDebito) || ''
      case 'nc':
        return cero(d.numeroNotaCredito) || ''
      case 'tipo':
        return tipoTransaccionDe(d)
      case 'afectada':
        return cero(d.documentoAfectado) || ''
      case 'total':
        return num(d.montoDocumento, dinero)
      case 'sinIva':
        return num(d.montoExento, dinero)
      case 'base':
        return num(d.baseImponible, dinero)
      case 'porcentaje':
        return num(d.alicuota, dinero)
      case 'iva':
        return num(d.iva, dinero)
      case 'compra':
        return dinero(contribucion)
      case 'monto':
        return num(d.retencion, dinero)
    }
    return ''
  }
  switch (id) {
    case 'fecha':
      return d.fechaFactura ? fechaMostrar(d.fechaFactura) : ''
    case 'factura':
      return d.numeroFactura || ''
    case 'control':
      return d.numeroControl || ''
    case 'concepto':
      return d.conceptoNombre || d.conceptoCodigo || ''
    case 'total':
      return num(d.montoDocumento, dineroSinMiles)
    case 'base':
      return num(d.baseImponible, dineroSinMiles)
    case 'porcentaje':
      return num(d.porcentaje, dineroSinMiles)
    case 'sustraendo':
      return num(d.sustraendo, dineroSinMiles)
    case 'monto':
      return num(d.montoRetenido, dineroSinMiles)
  }
  return ''
}

// ============================================================
// Render
// ============================================================
// El PDF real traza líneas de 0.06 pt; cualquier rasterizador las
// dibuja con ~0.4 pt de cobertura (medido sobre el PDF real: pico de
// oscuridad 200/255 sobre un solo píxel). Se usa un rect de 0.4 pt
// arrancado en la coordenada para reproducir esa cobertura.
const GROSOR = 0.4

function pinturasHtml(L, desp, extensibles = []) {
  let s = ''
  for (const [tipo, x, y, w, h, c] of L.pinturas) {
    let yy = n2(y + desp(y))
    let hh = h
    // Marco de una direccion que crecio: su borde inferior (trazo
    // horizontal bajo la primera linea) baja con el texto y los
    // laterales/relleno de esa fila se estiran lo mismo, con el
    // mismo color del formato. Sin esto, el texto cruzaba el borde.
    for (const ext of extensibles) {
      if (x + w < ext.x - 4 || x > ext.x + ext.w + 4) continue
      if (tipo === 1 && h === 0) {
        if (y > ext.y - 0.5 && y < ext.y + ext.paso) yy = n2(yy + ext.estira)
      } else if (y >= ext.y - ext.paso && y <= ext.y + ext.paso * 0.5 && y + h <= ext.y + ext.paso + 1) {
        hh = n2(hh + ext.estira)
      }
    }
    if (tipo === 0) {
      s += `<rect x="${x}" y="${yy}" width="${w}" height="${hh}" fill="${c}"/>`
    } else if (w === 0) {
      s += `<rect x="${x}" y="${yy}" width="${GROSOR}" height="${hh}" fill="${c}"/>`
    } else {
      s += `<rect x="${x}" y="${yy}" width="${w}" height="${GROSOR}" fill="${c}"/>`
    }
  }
  return s
}

function fijosHtml(L, desp, omitir) {
  let s = ''
  for (const [x, y, , tam, negrita, txt] of L.fijos) {
    // Las coordenadas traen decimales: se compara redondeado.
    if (omitir.has(Math.round(y))) continue
    s += texto(x, y + desp(y), txt, { tam, negrita: !!negrita })
  }
  return s
}

function camposHtml(L, valores, desp) {
  let s = ''
  for (const c of L.campos) {
    const v = valores[c.id]
    if (v === undefined || v === null || v === '') continue
    const { tam, lineas } = esMonto(c.id)
      ? ajustarMonto(String(v), c.tam, c.w)
      : ajustar(String(v), c.tam, c.w, limiteDeCampo(c), false)
    const paso = c.lineas.length > 1 ? c.lineas[1] - c.lineas[0] : 12
    const y0 = c.y + desp(c.y)
    lineas.forEach((l, i) => {
      s += texto(c.x, y0 + paso * i, l, { tam, ancla: c.ancla })
    })
  }
  return s
}

// Bloques de texto legal. Si el bloque trae `ancho`, el cuerpo se
// vuelve a partir y acomodar; si no, se imprimen los renglones
// literales para que el dibujo coincida con el real renglón por
// renglón.
function bloquesHtml(L, bloques, desp) {
  // El renglón se ancla a la posición EXACTA del texto fijo que
  // reemplaza (las coordenadas del layout traen decimales).
  const yDe = (y) => {
    const f = L.fijos.find(([, fy]) => Math.round(fy) === y)
    return f ? f[1] : y
  }
  let s = ''
  for (const b of bloques) {
    let renglones = b.renglones
    let tam = b.tam
    if (b.ancho) {
      const a = ajustar(renglones.join(' '), b.tam, b.ancho, b.lineas.length, !!b.negrita)
      renglones = a.lineas
      tam = a.tam
    }
    const f0 = L.fijos.find(([, fy]) => Math.round(fy) === b.lineas[0])
    const x0 = f0 ? f0[0] : b.x
    renglones.forEach((l, i) => {
      const y = yDe(b.lineas[i])
      s += texto(x0, y + desp(y), l, { tam, negrita: !!b.negrita })
    })
  }
  return s
}

function filasHtml(L, lista, ctx, tipo, contribucion, dyCampos) {
  let s = ''
  for (let i = 0; i < lista.length; i++) {
    // La tabla no "baja" con sus propias filas: crece hacia abajo.
    // Solo se desplaza cuando los campos de encima ocupan más renglones.
    const y = L.tabla.linea + dyCampos + L.tabla.paso * i
    for (const [id, x, , tam, negrita, ancho, ancla] of L.filas) {
      const v = valorFila(tipo, id, lista[i], ctx, i, contribucion)
      if (v === '') continue
      let t = tam
      while (t > 5.5 && medir(v, t, !!negrita) > ancho) t = Math.round((t - 0.1) * 10) / 10
      s += texto(x, y, v, { tam: t, negrita: !!negrita, ancla })
    }
  }
  return s
}

function hoja(titulo, cuerpo, alto) {
  const escala = Math.min(1, 595 / alto)
  const wMm = (297 * escala).toFixed(2)
  const hMm = (alto * (25.4 / 72) * escala).toFixed(2)
  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<title>${esc(titulo)}</title>
<style>
@page{size:A4 landscape;margin:0}
html,body{margin:0;padding:0;background:#fff}
body{font-family:Arial,Helvetica,sans-serif}
.hoja{width:842px;height:${alto}px;margin:0 auto;overflow:hidden}
svg{display:block;width:100%;height:100%}
@media print{.hoja{width:${wMm}mm;height:${hMm}mm}}
</style>
</head>
<body>
<div class="hoja"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 842 ${alto}" width="842" height="${alto}" font-family="Arial, Helvetica, sans-serif" preserveAspectRatio="xMidYMid meet">${cuerpo}</svg></div>
</body>
</html>`
}

function construir({ L, tipo, d, ctx, titulo, bloques, omitir, contribucion }) {
  const lista = Array.isArray(d.filas) && d.filas.length ? d.filas : [d]
  const paso = L.tabla.paso
  const dyFilas = paso * (lista.length - 1)
  const umbral = L.tabla.umbral
  // Primera línea del bloque inferior (ley / decreto / firmas / pie).
  // Por debajo de esa línea nada se mueve con la tabla: solo con el
  // empuje que haga falta para no encimarlos (requisito del cliente:
  // la ley y las firmas quedan fijas).
  const yFijo = L.yFijo === undefined ? L.alto : L.yFijo

  const valores = {}
  for (const c of L.campos) valores[c.id] = valorCampo(tipo, c.id, d, ctx)

  // ---- Campos que ocupan más renglones que el formato ----
  // Cada campo que necesita N renglones de más empuja hacia abajo todo
  // lo que tenga por debajo (la dirección fiscal de 3 líneas mueve la
  // tabla y lo que vaya detrás). Los campos de la misma línea comparten
  // renglón: se toma el mayor crecimiento del grupo.
  const grupos = new Map()
  const extensibles = []
  for (const c of L.campos) {
    const v = valores[c.id]
    const usadas =
      v === undefined || v === null || v === ''
        ? 0
        : esMonto(c.id)
          ? 1
          : ajustar(String(v), c.tam, c.w, limiteDeCampo(c), false).lineas.length
    // Las direcciones crecen sin limite: cada renglon de mas baja
    // todo lo que sigue en un renglon, igual que baja su borde
    // inferior (ver extensibles), para conservar la misma
    // separacion entre campos que trae la plantilla.
    const extra = CAMPOS_EXTENSIBLES.has(c.id)
      ? Math.max(0, usadas - 1) * pasoDe(c)
      : Math.max(0, usadas - c.lineas.length) * pasoDe(c)
    if (CAMPOS_EXTENSIBLES.has(c.id) && usadas > 1) {
      extensibles.push({
        x: c.x,
        w: c.w,
        y: c.y,
        paso: pasoDe(c),
        estira: (usadas - 1) * pasoDe(c)
      })
    }
    const g = Math.round(c.y / 6)
    grupos.set(g, Math.max(grupos.get(g) || 0, extra))
  }
  const orden = [...grupos.keys()].sort((a, b) => a - b)
  const dyCampos = orden.reduce((s, k) => s + grupos.get(k), 0)
  // Cuánto han crecido los campos que están por encima de `y`.
  const encima = (y) => {
    const g = Math.round(y / 6)
    let s = 0
    for (const k of orden) if (k < g) s += grupos.get(k)
    return s
  }

  // ---- Empuje del bloque inferior ----
  // El área de datos (tabla + bloques que cuelgan de ella) solo
  // empuja a la ley/firmas si la invade; el resto del tiempo esas
  // líneas ni se enteran.
  const MARGEN = 6
  const xTabla0 = Math.min(...L.filas.map((f2) => f2[1]))
  const xTabla1 = Math.max(...L.filas.map((f2) => f2[1] + f2[5]))
  const datos = [
    { x0: xTabla0, x1: xTabla1, abajo: L.tabla.linea + dyCampos + dyFilas + 8 }
  ]
  const solapa = (a, b) => !(a.x1 < b.x0 || b.x1 < a.x0)
  for (const c of L.campos) {
    if (c.y <= umbral || c.y >= yFijo) continue
    const x0 = c.ancla ? c.x - c.w : c.x
    datos.push({ x0, x1: c.ancla ? c.x : c.x + c.w, abajo: c.y + encima(c.y) + dyFilas + 8 })
  }
  for (const [fx, fy, fw] of L.fijos) {
    if (fy <= umbral || fy >= yFijo) continue
    datos.push({ x0: fx, x1: fx + fw, abajo: fy + encima(fy) + dyFilas + 8 })
  }
  const abajo = []
  for (const [px, py, pw] of L.pinturas) if (py >= yFijo) abajo.push({ x0: px, x1: px + pw, y: py })
  for (const [fx, fy, fw] of L.fijos) if (fy >= yFijo) abajo.push({ x0: fx, x1: fx + fw, y: fy })
  if (L.sello) abajo.push({ x0: L.sello[0], x1: L.sello[0] + L.sello[2], y: L.sello[1] })

  let empuje = 0
  for (const b of abajo) {
    let rel = null
    for (const dd of datos) {
      if (!solapa(dd, b)) continue
      rel = rel === null || dd.abajo > rel ? dd.abajo : rel
    }
    if (rel !== null) empuje = Math.max(empuje, rel + MARGEN - b.y)
  }
  empuje = Math.max(0, Math.ceil(empuje))

  // Desplazamiento de cualquier elemento según dónde esté:
  //   por encima de la tabla  -> solo le afectan los campos de encima;
  //   entre la tabla y abajo  -> sigue el crecimiento de filas;
  //   bloque inferior         -> solo el empuje (ley y firmas fijas).
  const desp = (y) => (y >= yFijo ? empuje : encima(y) + (y > umbral ? dyFilas : 0))

  const f = L.fondo
  const fondo = `<rect x="${f[0]}" y="${f[1]}" width="${f[2]}" height="${n2(f[3] + empuje)}" fill="#ffffff"/>`

  const e = empresaDe(ctx)
  const [sx, sy, sw, sh] = L.sello || [0, 0, 0, 0]
  const firmas =
    imagenTag(e.firma, sx, sy + empuje, sw, sh / 2) +
    imagenTag(e.sello, sx, sy + sh / 2 + empuje, sw, sh / 2)

  const cuerpo = [
    fondo,
    pinturasHtml(L, desp, extensibles),
    imagenTag(e.logo, L.logo[0], L.logo[1], L.logo[2], L.logo[3]),
    fijosHtml(L, desp, omitir),
    bloquesHtml(L, bloques, desp),
    camposHtml(L, valores, desp),
    filasHtml(L, lista, ctx, tipo, contribucion, dyCampos),
    firmas
  ].join('')

  // La hoja crece solo cuando el bloque inferior ya no cabe en A4.
  let contenido = f[1] + f[3] + empuje
  for (const [, y] of L.fijos) contenido = Math.max(contenido, y + desp(y) + 8)
  for (const b of bloques) {
    const yMax = Math.max(...b.lineas)
    contenido = Math.max(contenido, yMax + desp(yMax) + 8)
  }
  for (const c of L.campos) {
    contenido = Math.max(
      contenido,
      c.y + desp(c.y) + (c.lineas.length - 1) * pasoDe(c) + 8
    )
  }
  contenido = Math.max(contenido, L.tabla.linea + dyCampos + dyFilas + 8)
  const alto = Math.max(L.alto, Math.ceil(contenido))

  return hoja(titulo, cuerpo, alto)
}

// ------------------------------------------------------------
// COMPROBANTE DE RETENCIÓN DE IVA
// ------------------------------------------------------------
// d: salida de retencionIvaDeDocumento (seniatTxt.js)
// ctx: { empresa, proveedor, porcentajeContribucion }
export function htmlComprobanteIva(d = {}, ctx = {}) {
  const contribucion = Number(ctx.porcentajeContribucion)
  const pct = isFinite(contribucion) && contribucion > 0 ? contribucion : 75

  return construir({
    L: LAYOUT_IVA,
    tipo: 'iva',
    d,
    ctx,
    contribucion: pct,
    titulo: 'COMPROBANTE DE RETENCION DE IMPUESTO AL VALOR AGREGADO',
    omitir: new Set([460, 472, 485, PIE_IVA.y]),
    bloques: [
      { x: 46, lineas: [460, 472, 485], tam: 8.2, renglones: LEY_IVA_LINEAS },
      {
        x: PIE_IVA.x,
        lineas: [PIE_IVA.y],
        tam: PIE_IVA.tam,
        negrita: PIE_IVA.negrita,
        ancho: PIE_IVA.ancho,
        renglones: [ART16_PROVIDENCIA_IVA]
      }
    ]
  })
}

// ------------------------------------------------------------
// COMPROBANTE DE RETENCIÓN DE ISLR
// ------------------------------------------------------------
// d: salida de retencionIslrDeDocumento (seniatXml.js)
// ctx: { empresa, proveedor }
export function htmlComprobanteIslr(d = {}, ctx = {}) {
  return construir({
    L: LAYOUT_ISLR,
    tipo: 'islr',
    d,
    ctx,
    contribucion: 0,
    titulo: 'COMPROBANTE DE RETENCION DE IMPUESTO SOBRE LA RENTA',
    omitir: new Set([396, 408, 421, 433]),
    bloques: [
      { x: 92, lineas: [396], tam: 6.7, negrita: true, renglones: [DECRETO_ISLR_LINEAS[0]] },
      { x: 92, lineas: [408, 421, 433], tam: 8.2, renglones: DECRETO_ISLR_LINEAS.slice(1) }
    ]
  })
}


// ============================================================
// PDF directo del comprobante (opcion de descarga sin pasar por
// el dialogo de impresion): la hoja oficial (SVG de 842 x alto)
// se dibuja en un lienzo del navegador y aqui se empaqueta como
// una pagina A4 apaisada con esa imagen. Si la hoja crecio por
// direcciones largas, se encoge para caber en el alto A4, igual
// que hace la impresion (@page landscape en hoja()).
// ============================================================
export function construirPdfImagen(jpeg, anchoImagen, altoImagen, altoHoja) {
  const bytes = jpeg instanceof Uint8Array ? jpeg : new Uint8Array(jpeg || [])
  const alto = Math.max(1, Number(altoHoja) || 595)
  const escala = Math.min(1, 595 / alto)
  const anchoPdf = n2(842 * escala)
  const altoPdf = n2(alto * escala)
  const xPdf = n2((842 - anchoPdf) / 2)
  const yPdf = n2(595 - altoPdf)
  const contenido = 'q ' + anchoPdf + ' 0 0 ' + altoPdf + ' ' + xPdf + ' ' + yPdf + ' cm /Im1 Do Q\n'

  let jpegBin = ''
  for (let i = 0; i < bytes.length; i += 8192) {
    jpegBin += String.fromCharCode.apply(null, bytes.subarray(i, i + 8192))
  }

  const objetos = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 842 595] /Contents 4 0 R ' +
      '/Resources << /XObject << /Im1 5 0 R >> >> >>',
    '<< /Length ' + contenido.length + ' >>\nstream\n' + contenido + 'endstream',
    '<< /Type /XObject /Subtype /Image /Width ' + (Number(anchoImagen) | 0) +
      ' /Height ' + (Number(altoImagen) | 0) +
      ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' +
      bytes.length + ' >>\nstream\n' + jpegBin + '\nendstream'
  ]

  let pdf = '%PDF-1.4\n%' + String.fromCharCode(226, 227, 207, 211) + '\n'
  const offsets = []
  objetos.forEach((cuerpo, i) => {
    offsets.push(pdf.length)
    pdf += (i + 1) + ' 0 obj\n' + cuerpo + '\nendobj\n'
  })
  const xref = pdf.length
  pdf += 'xref\n0 ' + (objetos.length + 1) + '\n0000000000 65535 f \n'
  for (const off of offsets) pdf += String(off).padStart(10, '0') + ' 00000 n \n'
  pdf += 'trailer\n<< /Size ' + (objetos.length + 1) +
    ' /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF\n'

  const salida = new Uint8Array(pdf.length)
  for (let i = 0; i < pdf.length; i++) salida[i] = pdf.charCodeAt(i) & 0xff
  return salida
}


// Descarga directa del comprobante como PDF: dibuja la hoja oficial
// (el SVG de htmlComprobanteIva/htmlComprobanteIslr) en un lienzo a
// alta resolucion y la descarga como .pdf A4 apaisado, sin pasar por
// el dialogo de impresion. Solo corre en el navegador; si el HTML no
// trae la hoja oficial, lanza error para que el llamador use la
// vista de impresion como respaldo.
export async function descargarHtmlComoPdf(html, nombreArchivo) {
  if (typeof document === 'undefined') {
    throw new Error('La descarga directa de PDF solo esta disponible en el navegador')
  }
  const texto = String(html || '')
  const svg = texto.slice(texto.indexOf('<svg'), texto.indexOf('</svg>') + 6)
  if (!svg || !svg.includes('viewBox')) {
    throw new Error('El comprobante no trae la hoja oficial para generar el PDF')
  }
  const altoHoja = Number((svg.match(/viewBox="0 0 842 ([\d.]+)"/) || [])[1]) || 595
  const factor = 3
  const svgGrande = svg.replace(
    'width="842" height="' + altoHoja + '"',
    'width="' + 842 * factor + '" height="' + Math.round(altoHoja * factor) + '"'
  )
  const url = URL.createObjectURL(new Blob([svgGrande], { type: 'image/svg+xml;charset=utf-8' }))
  try {
    const imagen = await new Promise((resolve, reject) => {
      const img = new Image()
      img.onload = () => resolve(img)
      img.onerror = reject
      img.src = url
    })
    const lienzo = document.createElement('canvas')
    lienzo.width = imagen.naturalWidth || 842 * factor
    lienzo.height = imagen.naturalHeight || Math.round(altoHoja * factor)
    const ctx = lienzo.getContext('2d')
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, lienzo.width, lienzo.height)
    ctx.drawImage(imagen, 0, 0, lienzo.width, lienzo.height)
    const dataUrl = lienzo.toDataURL('image/jpeg', 0.92)
    const binario = atob(dataUrl.split(',')[1] || '')
    const bytes = new Uint8Array(binario.length)
    for (let i = 0; i < binario.length; i++) bytes[i] = binario.charCodeAt(i)
    const pdf = construirPdfImagen(bytes, lienzo.width, lienzo.height, altoHoja)
    const enlace = document.createElement('a')
    enlace.href = URL.createObjectURL(new Blob([pdf], { type: 'application/pdf' }))
    enlace.download = nombreArchivo || 'comprobante.pdf'
    document.body.appendChild(enlace)
    enlace.click()
    enlace.remove()
    setTimeout(() => URL.revokeObjectURL(enlace.href), 2000)
  } finally {
    URL.revokeObjectURL(url)
  }
}
