// ============================================================
// DualLedger - Generador de documentación
// ============================================================
// Uso:
//   node docs/build-docs.mjs
//
// Genera:
//   docs/img/*.svg          diagramas de la arquitectura
//   docs/img/logo.png       icono de la aplicación
//   docs/DOCUMENTACION.html documentación técnica completa
//   docs/RESUMEN.html       resumen (fuente del PDF)
//   docs/RESUMEN.pdf        resumen en PDF (Chrome/Edge headless)
// ============================================================

import { mkdirSync, writeFileSync, copyFileSync, existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { spawnSync } from 'node:child_process'

const __dirname = dirname(fileURLToPath(import.meta.url))
const root = join(__dirname, '..')
const imgDir = join(__dirname, 'img')
mkdirSync(imgDir, { recursive: true })

// ------------------------------------------------------------------
// Utilidades SVG
// ------------------------------------------------------------------

const esc = (s) =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

const FN = 'font-family="Segoe UI, Arial, Helvetica, sans-serif"'
const FM = 'font-family="Cascadia Mono, Consolas, monospace"'

function t(x, y, str, o = {}) {
  const { size = 12, weight = 400, fill = '#0f172a', anchor = 'start', mono = false } = o
  return `<text x="${x}" y="${y}" ${mono ? FM : FN} font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}">${esc(str)}</text>`
}

function r(x, y, w, h, o = {}) {
  const { fill = '#ffffff', stroke = '#cbd5e1', rx = 10, sw = 1.4, dash = null } = o
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"${dash ? ` stroke-dasharray="${dash}"` : ''}/>`
}

function a(x1, y1, x2, y2, id, o = {}) {
  const { stroke = '#64748b', sw = 1.6, dash = null } = o
  return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${stroke}" stroke-width="${sw}" marker-end="url(#${id}-arrow)"${dash ? ` stroke-dasharray="${dash}"` : ''}/>`
}

function p(d, id, o = {}) {
  const { stroke = '#64748b', sw = 1.6, dash = null } = o
  return `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${sw}" marker-end="url(#${id}-arrow)"${dash ? ` stroke-dasharray="${dash}"` : ''}/>`
}

function frame(id, w, h, inner) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" role="img">
  <defs>
    <marker id="${id}-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
      <path d="M0,0 L10,5 L0,10 z" fill="#64748b"/>
    </marker>
  </defs>
  <rect x="0" y="0" width="${w}" height="${h}" fill="#ffffff"/>
  ${inner}
</svg>`
}

// ------------------------------------------------------------------
// Diagrama 1: arquitectura de procesos
// ------------------------------------------------------------------

function diagramArquitectura() {
  const id = 'ar'
  const W = 1000
  const H = 620
  let s = ''

  // Zona frontend
  s += r(24, 70, 292, 470, { fill: '#eff6ff', stroke: '#bfdbfe' })
  s += t(44, 96, 'FRONTEND · PWA', { size: 14, weight: 700, fill: '#1e40af' })
  s += t(44, 114, 'Vue 3 + Vite · cliente', { size: 10.5, fill: '#1e40af' })

  const A = 40
  const AW = 260
  s += r(A, 126, AW, 62, {})
  s += t(A + 14, 148, 'OCR en el navegador', { size: 12, weight: 700 })
  s += t(A + 14, 165, 'Tesseract.js · PDF.js', { size: 10.5, fill: '#475569' })
  s += t(A + 14, 182, 'Gemini opcional', { size: 10.5, fill: '#475569' })

  s += r(A, 200, AW, 62, {})
  s += t(A + 14, 222, 'DataPreview', { size: 12, weight: 700 })
  s += t(A + 14, 239, 'ficha única de compra', { size: 10.5, fill: '#475569' })
  s += t(A + 14, 256, '25 columnas SENIAT', { size: 10.5, fill: '#475569' })

  s += r(A, 274, AW, 62, {})
  s += t(A + 14, 296, 'IndexedDB', { size: 12, weight: 700 })
  s += t(A + 14, 313, 'dualledger-maestros', { size: 10.5, fill: '#475569' })
  s += t(A + 14, 330, 'comprasDocumentos · syncQueue', { size: 9.5, fill: '#475569' })

  s += r(A, 348, AW, 62, {})
  s += t(A + 14, 370, 'Pestaña Documentos', { size: 12, weight: 700 })
  s += t(A + 14, 387, 'listado · filtros', { size: 10.5, fill: '#475569' })
  s += t(A + 14, 404, 'resumen · borrado', { size: 10.5, fill: '#475569' })

  s += r(A, 430, AW, 95, { fill: '#ffffff' })
  s += t(A + 14, 452, 'Configuración', { size: 12, weight: 700 })
  s += t(A + 14, 472, 'VITE_API_URL', { size: 10, fill: '#475569', mono: true })
  s += t(A + 14, 489, 'dualledger:apiUrl', { size: 10, fill: '#475569', mono: true })
  s += t(A + 14, 506, 'proxy /api en desarrollo', { size: 10, fill: '#475569' })

  // Zona API
  s += r(380, 70, 320, 470, { fill: '#ecfdf5', stroke: '#a7f3d0' })
  s += t(400, 96, 'API · Express (Node)', { size: 14, weight: 700, fill: '#065f46' })
  s += t(400, 114, 'servicio independiente · :8787', { size: 10.5, fill: '#065f46' })

  const B = 396
  const BW = 288
  s += r(B, 126, BW, 62, {})
  s += t(B + 14, 148, 'SENIAT', { size: 12, weight: 700 })
  s += t(B + 14, 165, '/captcha · /lookup', { size: 10, fill: '#475569', mono: true })
  s += t(B + 14, 182, '/verify', { size: 10, fill: '#475569', mono: true })

  s += r(B, 200, BW, 62, {})
  s += t(B + 14, 222, 'Maestros', { size: 12, weight: 700 })
  s += t(B + 14, 239, '/proveedores · /accounts', { size: 9.5, fill: '#475569', mono: true })
  s += t(B + 14, 256, '/conceptos_islr · /parametros', { size: 9.5, fill: '#475569', mono: true })

  s += r(B, 274, BW, 62, { fill: '#ffffff', stroke: '#10b981' })
  s += t(B + 14, 296, 'Libro de Compras', { size: 12, weight: 700, fill: '#065f46' })
  s += t(B + 14, 313, '/compras/documentos', { size: 10, fill: '#475569', mono: true })
  s += t(B + 14, 330, '/sync · /resumen', { size: 10, fill: '#475569', mono: true })

  s += r(B, 348, BW, 62, {})
  s += t(B + 14, 370, 'Administración', { size: 12, weight: 700 })
  s += t(B + 14, 387, '/admin/*', { size: 10, fill: '#475569', mono: true })
  s += t(B + 14, 404, '/health', { size: 10, fill: '#475569', mono: true })

  s += r(B, 430, BW, 95, { fill: '#ffffff' })
  s += t(B + 14, 452, 'Arranque', { size: 12, weight: 700 })
  s += t(B + 14, 472, 'migrate.mjs · init-db.mjs', { size: 9.5, fill: '#475569', mono: true })
  s += t(B + 14, 489, 'CORS_ORIGIN · SERVE_STATIC', { size: 9.5, fill: '#475569', mono: true })
  s += t(B + 14, 506, 'Pool pg · parsers DATE', { size: 10, fill: '#475569' })

  // Zona PostgreSQL
  s += r(736, 70, 240, 300, { fill: '#fffbeb', stroke: '#fcd34d' })
  s += t(756, 96, 'PostgreSQL 18', { size: 14, weight: 700, fill: '#92400e' })
  s += t(756, 114, 'dualledger · :5432', { size: 10.5, fill: '#92400e' })

  const tables = [
    'schema_migrations',
    'proveedores',
    'compras_documentos',
    'cuentas_contables',
    'conceptos_islr',
    'parametros',
    'rif_cache',
    'numeradores_serie'
  ]
  tables.forEach((name, i) => {
    const y = 130 + i * 28
    const hot = name === 'compras_documentos'
    s += r(756, y, 200, 22, {
      fill: hot ? '#fef3c7' : '#ffffff',
      stroke: hot ? '#f59e0b' : '#fcd34d',
      rx: 6,
      sw: hot ? 1.8 : 1.2
    })
    s += t(766, y + 15, name, {
      size: hot ? 9.5 : 9.5,
      mono: true,
      weight: hot ? 700 : 400,
      fill: hot ? '#92400e' : '#334155'
    })
  })

  // Zona SENIAT
  s += r(736, 400, 240, 140, { fill: '#f8fafc', stroke: '#94a3b8', dash: '6 4' })
  s += t(756, 426, 'SENIAT (externo)', { size: 12, weight: 700, fill: '#334155' })
  s += t(756, 448, 'contribuyente.seniat.gob.ve', { size: 9, fill: '#475569', mono: true })
  s += t(756, 470, 'captcha · razón social', { size: 10.5, fill: '#475569' })
  s += t(756, 488, 'reintentos automáticos', { size: 10.5, fill: '#475569' })

  // Flechas
  s += a(316, 300, 380, 300, id)
  s += t(348, 286, 'HTTP /api', { size: 10, anchor: 'middle', fill: '#334155' })
  s += t(348, 320, 'proxy', { size: 9.5, anchor: 'middle', fill: '#64748b' })

  s += a(700, 220, 736, 220, id)
  s += t(718, 206, 'SQL', { size: 10, anchor: 'middle', fill: '#334155' })

  s += a(700, 470, 736, 470, id)
  s += t(718, 456, 'HTTPS', { size: 9.5, anchor: 'middle', fill: '#334155' })

  s += t(24, 588, 'Línea continua: tráfico de la aplicación · Amarillo: persistencia · Gris: servicio externo', {
    size: 10,
    fill: '#64748b'
  })

  return { svg: frame(id, W, H, s), w: W, h: H }
}

// ------------------------------------------------------------------
// Diagrama 2: flujo de datos (OCR -> BD)
// ------------------------------------------------------------------

function stepBox(x, y, w, h, num, title, lines, color = '#1a56db') {
  let s = r(x, y, w, h, {})
  s += `<circle cx="${x + 20}" cy="${y + 20}" r="11" fill="${color}"/>`
  s += t(x + 20, y + 24, String(num), { size: 11, weight: 700, fill: '#ffffff', anchor: 'middle' })
  s += t(x + 38, y + 24, title, { size: 12.5, weight: 700 })
  lines.forEach((ln, i) => {
    s += t(x + 14, y + 46 + i * 17, ln, { size: 10.5, fill: '#475569' })
  })
  return s
}

function diagramFlujo() {
  const id = 'fl'
  const W = 1000
  const H = 580
  let s = ''

  s += stepBox(30, 80, 205, 100, 1, 'Imagen / PDF', ['foto, escaneo o archivo', 'arrastrar o cámara'])
  s += stepBox(277, 80, 205, 100, 2, 'OCR local', ['Tesseract.js · PDF.js', 'Gemini opcional'])
  s += stepBox(524, 80, 205, 100, 3, 'records[]', ['ProcesarPanel', 'uid estable por fila'])
  s += stepBox(771, 80, 205, 100, 4, 'DataPreview', ['proveedor + Ret IVA', 'validación en vivo'])

  s += a(235, 130, 277, 130, id)
  s += a(482, 130, 524, 130, id)
  s += a(729, 130, 771, 130, id)

  s += stepBox(771, 300, 205, 100, 5, 'IndexedDB', ['comprasDocumentos', 'sincronizado = 0'], '#0d9488')
  s += stepBox(524, 300, 205, 100, 6, 'API /sync', ['POST por lote', 'upsert por uid'], '#0d9488')
  s += stepBox(277, 300, 205, 100, 7, 'PostgreSQL', ['compras_documentos', '25 columnas SENIAT'], '#0d9488')
  s += stepBox(30, 300, 205, 100, 8, 'Documentos', ['GET · filtros', 'resumen · borrado'], '#0d9488')

  s += a(873, 180, 873, 300, id)
  s += t(885, 244, 'Guardar', { size: 10, fill: '#334155' })

  s += a(771, 350, 729, 350, id)
  s += a(524, 350, 482, 350, id)
  s += a(277, 350, 235, 350, id)

  s += r(771, 435, 205, 56, { fill: '#fffbeb', stroke: '#fcd34d' })
  s += t(785, 457, 'syncQueue', { size: 11.5, weight: 700, fill: '#92400e' })
  s += t(785, 475, 'reintento posterior', { size: 10, fill: '#92400e' })

  s += a(873, 400, 873, 435, id, { dash: '5 4' })
  s += t(885, 422, 'si falla', { size: 9.5, fill: '#92400e' })

  s += p('M 771 463 H 626 V 400', id, { dash: '5 4', stroke: '#b45309' })
  s += t(700, 455, 'al volver la red', { size: 9.5, anchor: 'middle', fill: '#92400e' })

  s += t(30, 540, 'El uid es la clave de idempotencia: reintentar no duplica documentos.', {
    size: 10.5,
    fill: '#475569'
  })

  return { svg: frame(id, W, H, s), w: W, h: H }
}

// ------------------------------------------------------------------
// Diagrama 3: modelo de datos
// ------------------------------------------------------------------

function tableBox(x, y, w, h, title, lines, o = {}) {
  const { fill = '#ffffff', stroke = '#cbd5e1', titleFill = '#1e3a8a', start = 26, gap = 16 } = o
  let s = r(x, y, w, h, { fill, stroke })
  s += r(x, y, w, 30, { fill, stroke, rx: 10, sw: 1.4 })
  s += t(x + 12, y + 20, title, { size: 12, weight: 700, fill: titleFill, mono: true })
  lines.forEach((ln, i) => {
    s += t(x + 12, y + start + 16 + i * gap, ln, { size: 9.8, fill: '#334155', mono: true })
  })
  return s
}

function diagramModelo() {
  const id = 'md'
  const W = 1000
  const H = 650
  let s = ''

  s += tableBox(30, 80, 270, 210, 'proveedores', [
    'rif · PK',
    'nombre',
    'direccion · telefono',
    'porcentaje_ret_iva',
    'concepto_islr · FK',
    'codigo_cuenta · FK',
    'condicion',
    'dias_credito',
    'fecha_vencimiento',
    'direccion_fiscal'
  ])

  s += tableBox(30, 320, 270, 150, 'cuentas_contables', [
    'codigo · PK',
    'nombre',
    'nivel · codigo_padre',
    'grupo · grupo_nombre',
    'es_movimiento',
    'saldo_inicial · debe · haber'
  ])

  s += tableBox(30, 500, 270, 100, 'numeradores_serie', [
    'serie · PK',
    'ultimo_numero',
    'formato'
  ])

  s += tableBox(700, 80, 270, 150, 'conceptos_islr', [
    'codigo · PK',
    'nombre',
    'porcentaje',
    'sustraendo_ut',
    'base_minima_ut',
    'activo'
  ])

  s += tableBox(700, 260, 270, 100, 'parametros', [
    'clave · PK',
    'valor · JSONB'
  ])

  s += tableBox(700, 390, 270, 110, 'rif_cache', [
    'rif · PK',
    'nombre_razon',
    'porcentaje_contribucion',
    'condicion'
  ])

  s += tableBox(700, 530, 270, 70, 'schema_migrations', [
    'version · PK',
    'name · checksum',
    'applied_at'
  ])

  // Tabla central
  const cx = 340
  const cy = 55
  const cw = 320
  const ch = 470
  s += r(cx, cy, cw, ch, { fill: '#eff6ff', stroke: '#1d4ed8', sw: 2 })
  s += t(cx + 16, cy + 26, 'compras_documentos', { size: 14, weight: 700, fill: '#1e3a8a', mono: true })
  s += t(cx + 16, cy + 44, '1 fila = 1 documento del Libro', { size: 10, fill: '#1e40af' })

  const cols = [
    'uid · PK',
    'tipo_documento',
    'fecha · rif · nombre_razon',
    'nro_factura · nro_control',
    'total_compras_iva · no_gravadas',
    'base_nacional · alicuota_nac',
    'credito_fiscal_nac',
    'base_importacion · alicuota_imp',
    'credito_fiscal_imp',
    'num_expediente · num_planilla',
    'fecha_planilla · igtf',
    'ret_iva · comprobante_iva',
    'fecha_iva',
    'porcentaje_contribucion · condicion',
    'proveedor_rif · FK',
    'codigo_cuenta · FK',
    'dias_credito · concepto_islr · FK',
    'estado · origen · notas',
    'documento_padre_uid · FK',
    'payload · JSONB',
    'created_at · updated_at'
  ]
  cols.forEach((ln, i) => {
    s += t(cx + 16, cy + 68 + i * 17, ln, { size: 9.8, fill: '#1e293b', mono: true })
  })

  // Relaciones (las etiquetas llevan fondo blanco para no quedar cortadas por las líneas)
  const cardinal = (x, y) =>
    `<rect x="${x - 3}" y="${y - 9}" width="23" height="13" fill="#ffffff"/>` +
    t(x, y, 'N:1', { size: 9, fill: '#64748b' })

  s += p('M 340 358 H 318 V 210 H 300', id)
  s += cardinal(324, 300)

  s += p('M 340 392 H 318 V 380 H 300', id)
  s += cardinal(324, 372)

  s += p('M 660 400 H 682 V 155 H 700', id)
  s += cardinal(674, 270)

  // Auto-referencia
  s += p('M 470 525 V 560 H 560 V 525', id, { stroke: '#7c3aed' })
  s += t(468, 578, 'documento_padre_uid → uid', { size: 9.5, fill: '#6d28d9', mono: true })

  s += t(30, 625, 'Claves lógicas: la API valida la coherencia fiscal; las relaciones marcadas se usan para filtros y reportes.', {
    size: 10,
    fill: '#64748b'
  })

  return { svg: frame(id, W, H, s), w: W, h: H }
}

// ------------------------------------------------------------------
// Diagrama 4: reglas fiscales
// ------------------------------------------------------------------

function diagramFiscal() {
  const id = 'fi'
  const W = 1000
  const H = 440

  function card(x, title, formula, example, note) {
    let s = r(x, 70, 290, 140, { fill: '#ffffff', stroke: '#cbd5e1' })
    s += t(x + 18, 100, title, { size: 13, weight: 700, fill: '#1e3a8a' })
    s += t(x + 18, 130, formula, { size: 12, weight: 700, fill: '#1a56db', mono: true })
    s += t(x + 18, 156, example, { size: 10.5, fill: '#334155', mono: true })
    s += t(x + 18, 182, note, { size: 10, fill: '#64748b' })
    return s
  }

  let s = ''
  s += card(30, 'Crédito Fiscal Nacional', 'Base Nac. × Alícuota', '552.700,43 × 16 % = 88.432,07', 'Alícuota general 16 %')
  s += card(355, 'Retención de IVA', 'Base × Alícuota × % Contrib.', '552.700,43 × 12 % = 66.324,0516', '75 % ⇒ 12 % de la base')
  s += card(680, 'Total de Compras', 'Base + CF + No Grav. + Imp.', '1.000 + 160 + 0 + 0 = 1.160,00', 'Suma de los cinco componentes')

  s += r(30, 240, 940, 90, { fill: '#f0fdf4', stroke: '#bbf7d0' })
  s += t(50, 268, 'Verificado contra el libro real del cliente', { size: 12.5, weight: 700, fill: '#166534' })
  s += t(50, 290, '96 filas: 53 con montos + 43 retenciones · 95 exactas y 1 diferencia de redondeo de 0,01', {
    size: 10.5,
    fill: '#166534'
  })
  s += t(50, 310, 'Las 43 retenciones son filas separadas (montos en 0) enlazadas por RIF + Nro. Control + fecha', {
    size: 10.5,
    fill: '#166534'
  })

  s += r(30, 355, 460, 60, { fill: '#ffffff', stroke: '#cbd5e1' })
  s += t(48, 378, 'Comprobante de retención', { size: 11, weight: 700 })
  s += t(48, 398, 'AAAAMM + 8 dígitos · correlativo 1323 → 1365', { size: 9.5, fill: '#475569', mono: true })

  s += r(510, 355, 460, 60, { fill: '#ffffff', stroke: '#cbd5e1' })
  s += t(528, 378, 'Fechas del libro', { size: 11, weight: 700 })
  s += t(528, 398, 'Serial de Excel 46219 → 16/07/2026 · salida DD/MM/AAAA', { size: 9.5, fill: '#475569', mono: true })

  return { svg: frame(id, W, H, s), w: W, h: H }
}

// ------------------------------------------------------------------
// Diagrama 5: offline-first
// ------------------------------------------------------------------

function diagramOffline() {
  const id = 'of'
  const W = 1000
  const H = 360
  let s = ''

  s += r(30, 95, 180, 84, { fill: '#ffffff', stroke: '#cbd5e1' })
  s += t(44, 123, 'Guardar en BD', { size: 12, weight: 700 })
  s += t(44, 145, 'botón por fila o todos', { size: 10, fill: '#475569' })
  s += t(44, 162, 'valida antes de enviar', { size: 10, fill: '#475569' })

  s += r(250, 95, 220, 84, { fill: '#ffffff', stroke: '#0d9488' })
  s += t(264, 123, 'IndexedDB', { size: 12, weight: 700, fill: '#0f766e' })
  s += t(264, 143, 'comprasDocumentos', { size: 10, fill: '#475569', mono: true })
  s += t(264, 160, 'sincronizado = 0', { size: 10, fill: '#475569', mono: true })

  s += `<polygon points="620,92 720,137 620,182 520,137" fill="#fffbeb" stroke="#f59e0b" stroke-width="1.6"/>`
  s += t(620, 133, '¿API', { size: 11, weight: 700, fill: '#92400e', anchor: 'middle' })
  s += t(620, 150, 'responde?', { size: 11, weight: 700, fill: '#92400e', anchor: 'middle' })

  s += r(760, 58, 210, 70, { fill: '#f0fdf4', stroke: '#86efac' })
  s += t(774, 84, 'Sincronizado = 1', { size: 11.5, weight: 700, fill: '#166534' })
  s += t(774, 104, 'badge ✓ BD', { size: 10, fill: '#166534' })

  s += r(760, 190, 210, 70, { fill: '#fffbeb', stroke: '#fcd34d' })
  s += t(774, 216, 'syncQueue', { size: 11.5, weight: 700, fill: '#92400e' })
  s += t(774, 236, 'reintento posterior', { size: 10, fill: '#92400e' })

  s += a(210, 137, 250, 137, id)
  s += a(470, 137, 520, 137, id)
  s += p('M 720 137 H 740 V 93 H 760', id)
  s += p('M 720 137 H 740 V 225 H 760', id)
  s += p('M 760 225 H 600 V 268 H 360 V 179', id, { dash: '5 4', stroke: '#b45309' })
  s += t(470, 258, 'al recuperar la conexión', { size: 10, anchor: 'middle', fill: '#92400e' })

  s += t(30, 320, 'El guardado es idempotente: la API hace upsert por uid, así que reintentar no duplica documentos.', {
    size: 10.5,
    fill: '#475569'
  })

  return { svg: frame(id, W, H, s), w: W, h: H }
}

// ------------------------------------------------------------------
// Diagramas
// ------------------------------------------------------------------

const diagrams = {
  arquitectura: diagramArquitectura(),
  flujo: diagramFlujo(),
  modelo: diagramModelo(),
  fiscal: diagramFiscal(),
  offline: diagramOffline()
}

for (const [name, d] of Object.entries(diagrams)) {
  const sized = d.svg.replace('<svg ', `<svg width="${d.w}" height="${d.h}" `)
  writeFileSync(join(imgDir, `${name}.svg`), sized, 'utf8')
}

const logoSource = join(root, 'public', 'icon-512.png')
if (existsSync(logoSource)) {
  copyFileSync(logoSource, join(imgDir, 'logo.png'))
}

// ------------------------------------------------------------------
// Estilos compartidos
// ------------------------------------------------------------------

const CSS = `
:root{
  --primary:#1a56db; --primary-dark:#1e3a8a; --ink:#0f172a; --muted:#475569;
  --line:#e2e8f0; --soft:#f8fafc; --ok:#15803d; --warn:#b45309; --danger:#b91c1c;
}
*{box-sizing:border-box}
html{-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{margin:0;background:#eef2f7;color:var(--ink);font-family:'Segoe UI',system-ui,Arial,sans-serif;font-size:15px;line-height:1.6}
.sheet{max-width:920px;margin:32px auto;background:#fff;padding:56px 64px;border-radius:16px;box-shadow:0 12px 40px rgba(15,23,42,.12)}
.cover{padding-bottom:26px;border-bottom:1px solid var(--line);margin-bottom:26px}
.cover img.logo{width:76px;height:76px;border-radius:16px;display:block;margin-bottom:18px}
.eyebrow{color:var(--primary);font-weight:700;font-size:12px;letter-spacing:.14em;text-transform:uppercase}
h1{font-size:34px;line-height:1.15;margin:8px 0 12px;letter-spacing:-.02em}
.lead{font-size:17px;color:var(--muted);max-width:660px}
.meta{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px 24px;margin-top:24px;font-size:13px}
.meta div{display:flex;gap:8px}
.meta b{min-width:104px;color:var(--muted);font-weight:600;flex:none}
h2{font-size:23px;margin:38px 0 12px;padding-bottom:6px;border-bottom:1px solid var(--line);letter-spacing:-.01em}
h3{font-size:16.5px;margin:24px 0 8px}
h4{font-size:13px;margin:18px 0 6px;color:var(--muted);text-transform:uppercase;letter-spacing:.06em}
p{margin:0 0 12px}
ul,ol{margin:0 0 14px;padding-left:22px}
li{margin:4px 0}
code{font-family:'Cascadia Mono',Consolas,monospace;font-size:.86em;background:#f1f5f9;border:1px solid var(--line);border-radius:5px;padding:1px 5px}
pre{background:#0f172a;color:#e2e8f0;border-radius:10px;padding:14px 16px;overflow:auto;font-size:12px;line-height:1.5}
pre code{background:none;border:0;color:inherit;padding:0}
figure{margin:20px 0;padding:14px;border:1px solid var(--line);border-radius:12px;background:#fcfdff}
figure svg{width:100%;height:auto;display:block}
figcaption{font-size:12px;color:var(--muted);margin-top:10px;text-align:center}
table{width:100%;border-collapse:collapse;margin:14px 0 18px;font-size:13px}
th,td{border:1px solid var(--line);padding:7px 9px;text-align:left;vertical-align:top}
th{background:#f1f5f9;font-weight:700;color:#334155}
tbody tr:nth-child(even){background:#fbfcfe}
.toc{background:var(--soft);border:1px solid var(--line);border-radius:12px;padding:16px 20px;margin:18px 0 8px}
.toc ol{columns:2;column-gap:36px;margin:0;padding-left:20px;font-size:14px}
.toc a{color:var(--primary);text-decoration:none}
.toc a:hover{text-decoration:underline}
.callout{border-radius:10px;padding:12px 16px;margin:16px 0;border:1px solid;font-size:13.5px}
.callout p:last-child{margin-bottom:0}
.callout.info{background:#eff6ff;border-color:#bfdbfe}
.callout.ok{background:#f0fdf4;border-color:#bbf7d0}
.callout.warn{background:#fffbeb;border-color:#fde68a}
.callout.danger{background:#fef2f2;border-color:#fecaca}
.grid2{display:grid;grid-template-columns:1fr 1fr;gap:14px}
.grid3{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}
.card{border:1px solid var(--line);border-radius:10px;padding:14px 16px;background:#fff}
.card h4{margin-top:0;margin-bottom:4px}
.card .big{font-size:22px;font-weight:700;color:var(--primary);line-height:1.2}
.tag{display:inline-block;font-size:11px;font-weight:700;padding:2px 8px;border-radius:999px;letter-spacing:.02em;white-space:nowrap}
.tag.ok{background:#dcfce7;color:#166534}
.tag.warn{background:#fef3c7;color:#92400e}
.tag.danger{background:#fee2e2;color:#991b1b}
.tag.info{background:#dbeafe;color:#1e40af}
.muted{color:var(--muted)}
.small{font-size:12px}
.docfooter{margin-top:40px;padding-top:14px;border-top:1px solid var(--line);color:var(--muted);font-size:12px;display:flex;justify-content:space-between;gap:16px;flex-wrap:wrap}
@media (max-width:720px){.sheet{margin:0;border-radius:0;padding:28px 20px}.grid2,.grid3{grid-template-columns:1fr}.toc ol{columns:1}.meta{grid-template-columns:1fr}}
@page{size:A4;margin:14mm 13mm 15mm}
@media print{
  body{background:#fff;font-size:11.5pt}
  .sheet{max-width:none;margin:0;padding:0;border-radius:0;box-shadow:none}
  h1{font-size:26pt}
  h2{font-size:16pt;margin-top:20px}
  h3{font-size:12.5pt}
  figure,table,.callout,.card,.toc,pre{break-inside:avoid}
  h2,h3,h4{break-after:avoid}
  a{color:inherit;text-decoration:none}
  .page{break-before:page}
}
`

// ------------------------------------------------------------------
// Documento: RESUMEN (fuente del PDF)
// ------------------------------------------------------------------

const resumen = `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>DualLedger · Resumen de arquitectura</title>
<style>${CSS}</style>
</head>
<body>
<div class="sheet">

<header class="cover">
  <img class="logo" src="img/logo.png" alt="DualLedger">
  <div class="eyebrow">DualLedger · Módulo de Compras</div>
  <h1>Resumen de arquitectura y estado</h1>
  <p class="lead">Cómo está funcionando hoy la separación entre la API y la PWA, cómo se persiste el Libro de Compras en PostgreSQL y qué queda pendiente para cerrar los pasos 0 y 1.</p>
  <div class="meta">
    <div><b>Proyecto</b><span>image-info-pwa · Libro de Compras</span></div>
    <div><b>Versión</b><span>1.0 · pasos 0 y 1</span></div>
    <div><b>Fecha</b><span>04/11/2026</span></div>
    <div><b>Entorno verificado</b><span>Windows 11 · Node 24 · PostgreSQL 18</span></div>
    <div><b>Estado</b><span>Persistencia y auto-completado operativos</span></div>
    <div><b>Bloqueo</b><span>Paso 3 espera TXT/XML del SENIAT</span></div>
  </div>
</header>

<h2 id="resumen">1 · Resumen ejecutivo</h2>
<p>El módulo dejó de ser una PWA monolítica. Ahora hay <strong>dos procesos independientes</strong>: una API Express que concentra la lógica de negocio y la base de datos, y un frontend Vite que sigue funcionando en el navegador —incluido el OCR— y consume la API por HTTP.</p>
<p>El paso 0 quedó cerrado: el resultado del OCR se guarda en PostgreSQL a través de una API versionada, con validación fiscal en el servidor y una copia local en IndexedDB para no perder datos si la API no responde. El paso 1 también: al elegir un proveedor, la ficha de compra se auto-completa y sugiere la retención de IVA.</p>

<div class="grid3">
  <div class="card"><h4>Documentos reales importados</h4><div class="big">96</div><div class="small muted">53 con montos + 43 retenciones</div></div>
  <div class="card"><h4>Errores de validación</h4><div class="big">0</div><div class="small muted">totales idénticos al XLS</div></div>
  <div class="card"><h4>Retención verificada</h4><div class="big">66.324,0516</div><div class="small muted">552.700,43 × 16 % × 75 %</div></div>
</div>

<div class="callout ok">
  <p><strong>Qué ya funciona:</strong> separación API/front, migraciones versionadas, CRUD del Libro de Compras, sincronización por lote, listado con filtros y resumen, auto-completado por proveedor y guardado individual o masivo desde la ficha.</p>
</div>

<h2 id="arquitectura">2 · Arquitectura de procesos</h2>
<figure>
  ${diagrams.arquitectura.svg}
  <figcaption>Frontend, API y PostgreSQL son despliegues separados. La API es la única que habla con la base de datos y con el SENIAT.</figcaption>
</figure>

<p>La comunicación es siempre por <code>/api</code>. En desarrollo Vite hace proxy hacia <code>127.0.0.1:8787</code>; en producción el front se sirve como estático y <code>VITE_API_URL</code> indica dónde vive la API. La API no importa el frontend y, por defecto, tampoco lo sirve.</p>

<table>
  <thead><tr><th>Modo</th><th>Frontend</th><th>API</th><th>Cuándo usarlo</th></tr></thead>
  <tbody>
    <tr><td>Desarrollo</td><td>Vite :3000</td><td>:8787 con <code>--watch</code></td><td>Trabajo diario; <code>npm run dev</code> levanta ambos.</td></tr>
    <tr><td>Un solo proceso</td><td>Build en <code>dist/</code></td><td>:8787 con <code>SERVE_STATIC=1</code></td><td>Instalación simple en una PC o servidor pequeño.</td></tr>
    <tr><td>Separado</td><td>Estático en CDN/Nginx</td><td>Dominio propio</td><td>Recomendado: escalan y se despliegan por separado.</td></tr>
  </tbody>
</table>

<h2 id="flujo">3 · Flujo de una compra</h2>
<figure>
  ${diagrams.flujo.svg}
  <figcaption>Del archivo a la base de datos. El guardado local ocurre siempre antes de intentar la API.</figcaption>
</figure>

<p>El OCR corre en el navegador y produce filas planas: una factura es una fila y cada retención es otra fila enlazada por RIF, número de control y fecha. La ficha <code>DataPreview</code> es la única pantalla de edición: valida, auto-completa y guarda.</p>

<figure>
  ${diagrams.offline.svg}
  <figcaption>El <code>uid</code> hace que el guardado sea idempotente: reintentar nunca duplica documentos.</figcaption>
</figure>

<h2 id="datos">4 · Modelo de datos</h2>
<figure>
  ${diagrams.modelo.svg}
  <figcaption>El Libro se guarda plano, con las 25 columnas del SENIAT como columnas reales para poder filtrar y totalizar en SQL.</figcaption>
</figure>

<p>Las tablas maestras (<code>proveedores</code>, <code>cuentas_contables</code>, <code>conceptos_islr</code>, <code>parametros</code>) alimentan el auto-completado. <code>rif_cache</code> guarda lo consultado al SENIAT y <code>schema_migrations</code> registra el esquema aplicado.</p>

<h2 id="fiscal">5 · Reglas fiscales</h2>
<figure>
  ${diagrams.fiscal.svg}
  <figcaption>Fórmulas confirmadas contra el libro real; no son supuestos.</figcaption>
</figure>

<ul>
  <li><strong>Total de Compras</strong> = Base Nac. + Crédito Fiscal Nac. + No Gravadas + Base Imp. + Crédito Fiscal Imp.</li>
  <li><strong>Crédito Fiscal Nac.</strong> = Base Imponible Nac. × Alícuota (16 %).</li>
  <li><strong>Ret IVA</strong> = Base Imponible Nac. × Alícuota × % Contribución (75 % ⇒ 12 % de la base), con 4 decimales.</li>
  <li>El comprobante de retención es <code>AAAAMM</code> + 8 dígitos y el correlativo es consecutivo.</li>
</ul>

<h2 id="api">6 · Superficie de la API</h2>
<table>
  <thead><tr><th>Grupo</th><th>Rutas principales</th></tr></thead>
  <tbody>
    <tr><td>Salud</td><td><code>GET /api/health</code></td></tr>
    <tr><td>SENIAT</td><td><code>POST /api/captcha</code>, <code>/lookup</code>, <code>/verify</code></td></tr>
    <tr><td>Maestros</td><td><code>GET/POST /api/proveedores</code>, <code>/accounts</code>, <code>/conceptos_islr</code>, <code>/parametros</code> (+ <code>/sync</code>)</td></tr>
    <tr><td>Libro de Compras</td><td><code>GET/POST /api/compras/documentos</code>, <code>GET /resumen</code>, <code>PUT/DELETE /:uid</code>, <code>POST /sync</code></td></tr>
    <tr><td>Administración</td><td><code>GET /api/admin/*</code>, <code>/admin/export/*</code>, <code>/admin/import/*</code></td></tr>
  </tbody>
</table>
<p>Cada documento se valida en el servidor (RIF, total, crédito fiscal, retención, comprobante y fecha). La respuesta incluye <code>validacion</code> con avisos y errores; el guardado no se bloquea por avisos.</p>

<h2 id="estado">7 · Estado y pendientes</h2>
<table>
  <thead><tr><th>Área</th><th>Estado</th><th>Detalle</th></tr></thead>
  <tbody>
    <tr><td>Separación API / frontend</td><td><span class="tag ok">Hecho</span></td><td>Proxy, CORS, <code>VITE_API_URL</code>, <code>SERVE_STATIC</code> opt-in.</td></tr>
    <tr><td>Migraciones versionadas</td><td><span class="tag ok">Hecho</span></td><td><code>0001_base</code> y <code>0002_compras</code> aplicadas.</td></tr>
    <tr><td>API del Libro de Compras</td><td><span class="tag ok">Hecho</span></td><td>CRUD, sync, resumen, filtros y validación.</td></tr>
    <tr><td>Persistencia desde la ficha</td><td><span class="tag ok">Hecho</span></td><td>IndexedDB + API, guardado individual y masivo.</td></tr>
    <tr><td>Auto-completado por proveedor</td><td><span class="tag ok">Hecho</span></td><td>Razón social, condición, % Ret IVA, crédito, cuenta e ISLR.</td></tr>
    <tr><td>Drenaje automático de la cola</td><td><span class="tag warn">Pendiente</span></td><td>La función existe, pero no se invoca al recuperar conexión.</td></tr>
    <tr><td>Docker de la API</td><td><span class="tag warn">Pendiente</span></td><td>Falta servicio <code>api</code> y <code>server/Dockerfile</code>.</td></tr>
    <tr><td>TXT / XML del SENIAT</td><td><span class="tag danger">Bloqueado</span></td><td>Paso 3 espera los formatos oficiales del cliente.</td></tr>
    <tr><td>Calibración 75 % / 100 %</td><td><span class="tag warn">Pendiente</span></td><td>Requiere las facturas originales de los 43 comprobantes.</td></tr>
  </tbody>
</table>

<div class="callout warn">
  <p><strong>Riesgo abierto:</strong> si el ERP heredado sigue emitiendo comprobantes, pueden generarse dos numeraciones distintas. Hay que definir quién numera antes de habilitar el envío.</p>
</div>

<div class="docfooter">
  <span>DualLedger · Resumen de arquitectura · v1.0</span>
  <span>Documentación completa: <code>docs/DOCUMENTACION.html</code></span>
</div>

</div>
</body>
</html>`

// ------------------------------------------------------------------
// Documento: DOCUMENTACIÓN completa
// ------------------------------------------------------------------

const documentacion = `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>DualLedger · Documentación técnica</title>
<style>${CSS}</style>
</head>
<body>
<div class="sheet">

<header class="cover">
  <img class="logo" src="img/logo.png" alt="DualLedger">
  <div class="eyebrow">DualLedger · Módulo de Compras</div>
  <h1>Documentación técnica</h1>
  <p class="lead">Arquitectura, flujo funcional, modelo de datos, API, reglas fiscales y estado del proyecto. Documento acumulado hasta la fecha.</p>
  <div class="meta">
    <div><b>Proyecto</b><span>image-info-pwa · Libro de Compras</span></div>
    <div><b>Versión</b><span>1.0 · pasos 0 y 1</span></div>
    <div><b>Fecha</b><span>04/11/2026</span></div>
    <div><b>Entorno</b><span>Windows 11 · Node 24 · PostgreSQL 18</span></div>
    <div><b>Base de datos</b><span><code>dualledger</code> · puerto 5432</span></div>
    <div><b>API</b><span>Express · puerto 8787</span></div>
  </div>
</header>

<nav class="toc">
  <ol>
    <li><a href="#resumen">Resumen ejecutivo</a></li>
    <li><a href="#alcance">Alcance</a></li>
    <li><a href="#arquitectura">Arquitectura</a></li>
    <li><a href="#flujo">Flujo funcional</a></li>
    <li><a href="#datos">Modelo de datos</a></li>
    <li><a href="#api">API HTTP</a></li>
    <li><a href="#fiscal">Reglas fiscales</a></li>
    <li><a href="#frontend">Frontend</a></li>
    <li><a href="#operacion">Operación</a></li>
    <li><a href="#verificacion">Verificación</a></li>
    <li><a href="#estado">Estado del proyecto</a></li>
    <li><a href="#deuda">Deuda técnica</a></li>
    <li><a href="#abierto">Decisiones abiertas</a></li>
    <li><a href="#anexos">Anexos</a></li>
  </ol>
</nav>

<h2 id="resumen">1 · Resumen ejecutivo</h2>
<p>DualLedger es una PWA para extraer datos de facturas de compra y construir el Libro de Compras del SENIAT. El proyecto se reorganizó en dos despliegues independientes: una API Express con PostgreSQL y un frontend Vue que conserva el OCR en el navegador.</p>
<p>Los pasos 0 y 1 están implementados y verificados: el OCR se persiste en la base de datos mediante una API versionada y la ficha de compra se auto-completa a partir del maestro de proveedores, incluyendo la retención de IVA sugerida.</p>

<h3>Principios de diseño</h3>
<ul>
  <li><strong>Una sola ficha de compra.</strong> <code>DataPreview</code> es el único lugar donde se edita y valida un documento.</li>
  <li><strong>Modelo plano.</strong> Una fila del Libro es un documento; no hay tabla de líneas de detalle.</li>
  <li><strong>Offline-first.</strong> El dato se guarda primero en IndexedDB y luego se sincroniza.</li>
  <li><strong>Idempotencia.</strong> El <code>uid</code> del documento permite reintentar sin duplicar.</li>
  <li><strong>Servidor como autoridad fiscal.</strong> La API valida antes de persistir y devuelve avisos explícitos.</li>
</ul>

<h2 id="alcance">2 · Alcance</h2>
<div class="grid2">
  <div class="card">
    <h4>Incluido</h4>
    <ul>
      <li>OCR de imágenes y PDF en el navegador.</li>
      <li>Consulta de RIF al SENIAT con captcha.</li>
      <li>Persistencia del Libro de Compras en PostgreSQL.</li>
      <li>Maestros de proveedores, cuentas, conceptos ISLR y parámetros.</li>
      <li>Exportación del libro al formato de Excel del SENIAT.</li>
      <li>Administración provisional de la base por API.</li>
    </ul>
  </div>
  <div class="card">
    <h4>Fuera de alcance (por ahora)</h4>
    <ul>
      <li>Líneas de detalle por factura (cantidad, precio).</li>
      <li>Generación del TXT/XML oficial del SENIAT.</li>
      <li>Multiempresa y multidivisa.</li>
      <li>Usuarios, roles y auditoría por usuario.</li>
      <li>Sustitución del ERP heredado.</li>
    </ul>
  </div>
</div>

<h2 id="arquitectura">3 · Arquitectura</h2>
<figure>
  ${diagrams.arquitectura.svg}
  <figcaption>Figura 1. Tres capas: cliente, API y persistencia. El SENIAT queda como servicio externo consultado solo por la API.</figcaption>
</figure>

<h3>3.1 · Separación de procesos</h3>
<p>El frontend y la API se ejecutan en procesos distintos. El frontend nunca importa código del servidor: <code>vite.config.js</code> ya no carga <code>server/</code>. La única relación es HTTP bajo el prefijo <code>/api</code>.</p>
<ul>
  <li><strong>Desarrollo:</strong> Vite en <code>:3000</code> con proxy <code>/api</code> hacia <code>http://127.0.0.1:8787</code>.</li>
  <li><strong>Producción separada:</strong> front estático + API en otro dominio; se define <code>VITE_API_URL</code> en el build.</li>
  <li><strong>Producción de un proceso:</strong> <code>SERVE_STATIC=1</code> hace que la API sirva <code>dist/</code>; es opt-in y está apagado por defecto.</li>
</ul>

<h3>3.2 · Variables de entorno</h3>
<table>
  <thead><tr><th>Variable</th><th>Dónde</th><th>Por defecto</th><th>Uso</th></tr></thead>
  <tbody>
    <tr><td><code>VITE_API_URL</code></td><td>Frontend</td><td>vacío</td><td>URL de la API. Vacío = usar <code>/api</code> del mismo origen.</td></tr>
    <tr><td><code>VITE_API_PROXY_TARGET</code></td><td>Frontend (dev)</td><td><code>http://127.0.0.1:8787</code></td><td>Destino del proxy de Vite.</td></tr>
    <tr><td><code>VITE_SENIAT_WORKER_URL</code></td><td>Frontend</td><td>vacío</td><td>Compatibilidad con builds anteriores.</td></tr>
    <tr><td><code>PORT</code></td><td>API</td><td><code>8787</code></td><td>Puerto de escucha.</td></tr>
    <tr><td><code>DATABASE_URL</code></td><td>API</td><td>—</td><td>Cadena de conexión a PostgreSQL.</td></tr>
    <tr><td><code>CORS_ORIGIN</code></td><td>API</td><td><code>*</code></td><td>Orígenes permitidos, separados por coma.</td></tr>
    <tr><td><code>SERVE_STATIC</code></td><td>API</td><td><code>0</code></td><td><code>1</code> sirve <code>dist/</code> desde la API.</td></tr>
  </tbody>
</table>
<p>La API lee primero <code>server/.env</code> y luego el <code>.env</code> de la raíz; el archivo del servidor tiene prioridad.</p>

<h3>3.3 · Modos de ejecución</h3>
<table>
  <thead><tr><th>Modo</th><th>Frontend</th><th>API</th><th>Notas</th></tr></thead>
  <tbody>
    <tr><td>Desarrollo</td><td><code>vite</code> :3000</td><td><code>node --watch server/index.js</code></td><td><code>npm run dev</code> levanta ambos con prefijos de color.</td></tr>
    <tr><td>Un proceso</td><td><code>dist/</code></td><td>:8787</td><td>Requiere <code>SERVE_STATIC=1</code> y build previo.</td></tr>
    <tr><td>Separado</td><td>CDN / Nginx</td><td>dominio propio</td><td>Recomendado para producción.</td></tr>
  </tbody>
</table>

<h2 id="flujo">4 · Flujo funcional</h2>
<figure>
  ${diagrams.flujo.svg}
  <figcaption>Figura 2. Pipeline completo: imagen → OCR → filas → ficha → persistencia local → API → PostgreSQL.</figcaption>
</figure>

<h3>4.1 · Extracción (OCR)</h3>
<p>El OCR se ejecuta en el cliente con Tesseract.js y PDF.js; Gemini se usa como apoyo opcional para captchas y texto impreso. El resultado se normaliza a un arreglo de registros con las 25 columnas del libro.</p>

<h3>4.2 · Ficha de compra (paso 0 y paso 1)</h3>
<ul>
  <li>Cada registro recibe un <code>uid</code> estable al crearse, de modo que la identidad no depende de la posición en la lista.</li>
  <li>Al seleccionar un proveedor del maestro se aplican: razón social, condición, % de retención, días de crédito, cuenta contable y concepto ISLR.</li>
  <li>El auto-completado <strong>solo rellena campos vacíos</strong>: el dato leído del documento manda. Si el usuario elige un proveedor explícitamente en el formulario, se fuerza la aplicación de los valores del maestro.</li>
  <li>Se sugiere la retención de IVA a partir de base, alícuota y porcentaje de contribución, con un botón para aplicarla.</li>
  <li>El usuario elige el concepto ISLR y la fecha de declaración; no se imponen.</li>
</ul>

<h3>4.3 · Guardado y sincronización</h3>
<figure>
  ${diagrams.offline.svg}
  <figcaption>Figura 3. Guardado offline-first con reintento posterior.</figcaption>
</figure>
<p>La ficha ofrece guardado por registro y guardado masivo. En ambos casos el documento se escribe en IndexedDB con <code>sincronizado = 0</code> y se envía a <code>POST /api/compras/documentos/sync</code>. Si la API no responde, se encola en <code>syncQueue</code> y la ficha muestra el estado <span class="tag warn">pendiente</span>.</p>

<h2 id="datos">5 · Modelo de datos</h2>
<figure>
  ${diagrams.modelo.svg}
  <figcaption>Figura 4. Tablas principales. Las claves foráneas se usan para filtros y reportes; la API valida la coherencia fiscal.</figcaption>
</figure>

<h3>5.1 · <code>compras_documentos</code></h3>
<p>Las 25 columnas del Libro se guardan como columnas reales, en el mismo orden que la plantilla de exportación. Se añaden campos internos que no forman parte del archivo del SENIAT.</p>
<table>
  <thead><tr><th>#</th><th>Columna</th><th>Tipo</th><th>Descripción</th></tr></thead>
  <tbody>
    <tr><td>1</td><td><code>nro</code></td><td>INTEGER</td><td>Nro. de fila del libro.</td></tr>
    <tr><td>2</td><td><code>fecha</code></td><td>DATE</td><td>Fecha del documento.</td></tr>
    <tr><td>3</td><td><code>rif</code></td><td>TEXT</td><td>RIF del proveedor.</td></tr>
    <tr><td>4</td><td><code>nombre_razon</code></td><td>TEXT</td><td>Nombre o razón social.</td></tr>
    <tr><td>5</td><td><code>nro_factura</code></td><td>TEXT</td><td>Número de factura.</td></tr>
    <tr><td>6</td><td><code>nro_control</code></td><td>TEXT</td><td>Número de control.</td></tr>
    <tr><td>7</td><td><code>nro_nota_debito</code></td><td>TEXT</td><td>Nota de débito.</td></tr>
    <tr><td>8</td><td><code>nro_nota_credito</code></td><td>TEXT</td><td>Nota de crédito.</td></tr>
    <tr><td>9</td><td><code>tipo_transaccion</code></td><td>TEXT</td><td><code>01 -Reg</code> por defecto.</td></tr>
    <tr><td>10</td><td><code>nro_factura_afectada</code></td><td>TEXT</td><td>Factura afectada por la nota.</td></tr>
    <tr><td>11</td><td><code>total_compras_iva</code></td><td>NUMERIC(14,2)</td><td>Total incluyendo IVA.</td></tr>
    <tr><td>12</td><td><code>no_gravadas</code></td><td>NUMERIC(14,2)</td><td>Monto no gravado.</td></tr>
    <tr><td>13</td><td><code>base_nacional</code></td><td>NUMERIC(14,2)</td><td>Base imponible nacional.</td></tr>
    <tr><td>14</td><td><code>alicuota_nac</code></td><td>NUMERIC(6,2)</td><td>Alícuota nacional (16 por defecto).</td></tr>
    <tr><td>15</td><td><code>credito_fiscal_nac</code></td><td>NUMERIC(14,2)</td><td>Crédito fiscal nacional.</td></tr>
    <tr><td>16</td><td><code>base_importacion</code></td><td>NUMERIC(14,2)</td><td>Base imponible de importación.</td></tr>
    <tr><td>17</td><td><code>alicuota_imp</code></td><td>NUMERIC(6,2)</td><td>Alícuota de importación.</td></tr>
    <tr><td>18</td><td><code>credito_fiscal_imp</code></td><td>NUMERIC(14,2)</td><td>Crédito fiscal de importación.</td></tr>
    <tr><td>19</td><td><code>num_expediente</code></td><td>TEXT</td><td>Expediente de importación.</td></tr>
    <tr><td>20</td><td><code>num_planilla</code></td><td>TEXT</td><td>Planilla de importación.</td></tr>
    <tr><td>21</td><td><code>fecha_planilla</code></td><td>DATE</td><td>Fecha de la planilla.</td></tr>
    <tr><td>22</td><td><code>ret_iva</code></td><td>NUMERIC(14,4)</td><td>Retención de IVA (4 decimales).</td></tr>
    <tr><td>23</td><td><code>comprobante_iva</code></td><td>TEXT</td><td>Comprobante <code>AAAAMM</code> + 8 dígitos.</td></tr>
    <tr><td>24</td><td><code>fecha_iva</code></td><td>DATE</td><td>Fecha del comprobante.</td></tr>
    <tr><td>25</td><td><code>igtf</code></td><td>NUMERIC(14,4)</td><td>IGTF (3 %).</td></tr>
  </tbody>
</table>

<h4>Campos internos</h4>
<table>
  <thead><tr><th>Campo</th><th>Tipo</th><th>Uso</th></tr></thead>
  <tbody>
    <tr><td><code>uid</code></td><td>TEXT PK</td><td>Identidad estable e idempotencia.</td></tr>
    <tr><td><code>tipo_documento</code></td><td>TEXT</td><td>factura, nota de débito/crédito, retención…</td></tr>
    <tr><td><code>porcentaje_contribucion</code></td><td>NUMERIC(5,2)</td><td>75 % o 100 % para la retención.</td></tr>
    <tr><td><code>condicion</code></td><td>TEXT</td><td>Condición del contribuyente.</td></tr>
    <tr><td><code>proveedor_rif</code></td><td>TEXT</td><td>Enlace lógico con el maestro.</td></tr>
    <tr><td><code>codigo_cuenta</code></td><td>TEXT</td><td>Cuenta contable por defecto.</td></tr>
    <tr><td><code>dias_credito</code></td><td>INTEGER</td><td>Días de crédito del proveedor.</td></tr>
    <tr><td><code>concepto_islr</code></td><td>TEXT</td><td>Concepto de retención de ISLR.</td></tr>
    <tr><td><code>estado</code></td><td>TEXT</td><td><code>BORRADOR</code>, <code>VALIDADO</code>, <code>ENVIADO</code>, <code>ANULADO</code>.</td></tr>
    <tr><td><code>origen</code>, <code>origen_archivo</code>, <code>motor_ocr</code></td><td>TEXT</td><td>Trazabilidad de la extracción.</td></tr>
    <tr><td><code>numero_maquina_fiscal</code></td><td>TEXT</td><td>Dato adicional de la imprenta.</td></tr>
    <tr><td><code>documento_padre_uid</code></td><td>TEXT FK</td><td>Enlaza la retención con su factura.</td></tr>
    <tr><td><code>payload</code></td><td>JSONB</td><td>Respaldo del JSON original.</td></tr>
  </tbody>
</table>

<h3>5.2 · Otras tablas</h3>
<table>
  <thead><tr><th>Tabla</th><th>Contenido</th></tr></thead>
  <tbody>
    <tr><td><code>proveedores</code></td><td>RIF, nombre, contacto, % Ret IVA, condición, cuenta, concepto ISLR, días de crédito, vencimiento y dirección fiscal.</td></tr>
    <tr><td><code>cuentas_contables</code></td><td>Plan de cuentas con jerarquía y saldos.</td></tr>
    <tr><td><code>conceptos_islr</code></td><td>Conceptos con porcentaje, sustraendo y base mínima en UT.</td></tr>
    <tr><td><code>parametros</code></td><td>Configuración en JSONB (empresa, UT, tasas).</td></tr>
    <tr><td><code>rif_cache</code></td><td>Resultado de consultas al SENIAT.</td></tr>
    <tr><td><code>numeradores_serie</code></td><td>Correlativos por serie (comprobantes).</td></tr>
    <tr><td><code>schema_migrations</code></td><td>Versión, checksum y fecha de cada migración aplicada.</td></tr>
  </tbody>
</table>

<h3>5.3 · Migraciones</h3>
<p>El esquema evoluciona con archivos SQL numerados en <code>server/migrations/</code>. El runner <code>server/migrate.mjs</code> aplica cada migración en una transacción, registra el checksum y toma un lock de asesoría para evitar ejecuciones concurrentes. Se ejecuta automáticamente en <code>predev</code> y <code>prestart</code> vía <code>server/init-db.mjs</code>.</p>
<pre><code>node server/migrate.mjs            # aplica pendientes
node server/migrate.mjs --status   # muestra el estado</code></pre>

<h2 id="api">6 · API HTTP</h2>
<h3>6.1 · Convenciones</h3>
<ul>
  <li>Prefijo <code>/api</code>; JSON en <code>camelCase</code> y base de datos en <code>snake_case</code>.</li>
  <li>Respuestas <code>{ ok: true, ... }</code> o <code>{ ok: false, error }</code>.</li>
  <li>Fechas de entrada: <code>DD/MM/AAAA</code>, ISO o serial de Excel. Salida: <code>DD/MM/AAAA</code> + <code>fechaIso</code>.</li>
  <li>El upsert por <code>uid</code> hace que <code>POST</code> y <code>PUT</code> sean equivalentes para el cliente.</li>
</ul>

<h3>6.2 · Endpoints</h3>
<table>
  <thead><tr><th>Método</th><th>Ruta</th><th>Descripción</th></tr></thead>
  <tbody>
    <tr><td>GET</td><td><code>/api/health</code></td><td>Estado del servicio y de la base.</td></tr>
    <tr><td>POST</td><td><code>/api/captcha</code></td><td>Obtiene imagen y cookies del SENIAT.</td></tr>
    <tr><td>POST</td><td><code>/api/lookup</code></td><td>Consulta en caché.</td></tr>
    <tr><td>POST</td><td><code>/api/verify</code></td><td>Consulta al SENIAT con captcha.</td></tr>
    <tr><td>GET / POST</td><td><code>/api/accounts</code>, <code>/api/accounts/sync</code></td><td>Plan de cuentas.</td></tr>
    <tr><td>GET / POST</td><td><code>/api/conceptos_islr</code>, <code>/sync</code></td><td>Conceptos ISLR.</td></tr>
    <tr><td>GET / POST</td><td><code>/api/proveedores</code>, <code>/sync</code>, <code>/delete</code></td><td>Maestro de proveedores.</td></tr>
    <tr><td>GET / POST</td><td><code>/api/parametros</code>, <code>/sync</code></td><td>Parámetros generales.</td></tr>
    <tr><td>GET</td><td><code>/api/compras/documentos</code></td><td>Listado con filtros y paginación.</td></tr>
    <tr><td>GET</td><td><code>/api/compras/documentos/resumen</code></td><td>Totales del libro.</td></tr>
    <tr><td>GET</td><td><code>/api/compras/documentos/:uid</code></td><td>Detalle.</td></tr>
    <tr><td>POST</td><td><code>/api/compras/documentos</code></td><td>Alta o edición (upsert).</td></tr>
    <tr><td>PUT</td><td><code>/api/compras/documentos/:uid</code></td><td>Edición por uid.</td></tr>
    <tr><td>DELETE</td><td><code>/api/compras/documentos/:uid</code></td><td>Baja.</td></tr>
    <tr><td>POST</td><td><code>/api/compras/documentos/sync</code></td><td>Lote <code>{ documentos: [...] }</code>.</td></tr>
    <tr><td>GET / POST</td><td><code>/api/admin/*</code></td><td>Estado, tablas, exportación e importación.</td></tr>
  </tbody>
</table>

<h3>6.3 · Contrato de un documento</h3>
<pre><code>{
  "uid": "doc-m8x2-4f1c9a",
  "tipoDocumento": "factura",
  "fecha": "16/07/2026",
  "rif": "J-01234567-8",
  "nombreRazon": "PROVEEDOR C.A.",
  "porcentajeContribucion": 75,
  "condicion": "02 -Contado",
  "nroFactura": "000123",
  "nroControl": "00-CTRL",
  "totalComprasIVA": 1160.00,
  "baseNacional": 1000.00,
  "alicuotaNac": 16,
  "creditoFiscalNac": 160.00,
  "retIVA": 120.0000,
  "comprobanteIVA": "20260700012345",
  "fechaIVA": "31/07/2026",
  "proveedorRif": "J-01234567-8",
  "codigoCuenta": "5.1.1.01.001",
  "diasCredito": 30,
  "conceptoIslr": "01",
  "estado": "BORRADOR",
  "documentoPadreUid": ""
}</code></pre>

<h3>6.4 · Validación fiscal</h3>
<p><code>validarDocumento</code> devuelve una lista de avisos con nivel <code>error</code> o <code>aviso</code>:</p>
<ul>
  <li>Falta de fecha o de RIF; formato de RIF inválido.</li>
  <li>Total distinto de la suma de sus componentes (tolerancia 0.02).</li>
  <li>Crédito fiscal distinto de base × alícuota.</li>
  <li>Retención distinta de base × alícuota × % contribución.</li>
  <li>Comprobante fuera del formato <code>AAAAMM</code> + 8 dígitos o sin fecha.</li>
  <li>Documento sin importes ni retención.</li>
</ul>

<h2 id="fiscal">7 · Reglas fiscales</h2>
<figure>
  ${diagrams.fiscal.svg}
  <figcaption>Figura 5. Fórmulas y evidencia de la verificación contra el libro real.</figcaption>
</figure>

<table>
  <thead><tr><th>Concepto</th><th>Fórmula</th><th>Ejemplo</th></tr></thead>
  <tbody>
    <tr><td>Crédito fiscal nacional</td><td>Base Nac. × Alícuota</td><td>552.700,43 × 16 % = 88.432,07</td></tr>
    <tr><td>Retención de IVA</td><td>Base × Alícuota × % Contribución</td><td>552.700,43 × 16 % × 75 % = 66.324,0516</td></tr>
    <tr><td>Total de compras</td><td>Base Nac. + CF Nac. + No Gravadas + Base Imp. + CF Imp.</td><td>1.000 + 160 + 0 + 0 + 0 = 1.160,00</td></tr>
  </tbody>
</table>

<h3>7.1 · Comprobante de retención</h3>
<p>Formato <code>AAAAMM</code> + correlativo de 8 dígitos. En el libro real, los 43 comprobantes van de 1323 a 1365 de forma consecutiva.</p>

<h3>7.2 · Fechas</h3>
<p>Las fechas del archivo original son seriales de Excel (por ejemplo <code>46219</code>, que corresponde al 16/07/2026). La API las convierte y las devuelve en <code>DD/MM/AAAA</code>.</p>

<h3>7.3 · RIF admitidos</h3>
<ul>
  <li><code>J-########-C</code> (con o sin dígito verificador).</li>
  <li><code>G-########</code> para organismos del Estado.</li>
  <li><code>V</code> y <code>E</code> para personas naturales.</li>
  <li>RIF de importación con el patrón <code>20265004/C25350</code>.</li>
</ul>
<div class="callout info">
  <p><code>J-00007702-9</code> es un RIF válido: el sufijo es el dígito verificador y no debe rechazarse.</p>
</div>

<h2 id="frontend">8 · Frontend</h2>
<table>
  <thead><tr><th>Capa</th><th>Archivo</th><th>Responsabilidad</th></tr></thead>
  <tbody>
    <tr><td>Vista</td><td><code>src/components/ProcesarPanel.vue</code></td><td>Pestañas, estado global de registros y generación de <code>uid</code>.</td></tr>
    <tr><td>Vista</td><td><code>src/components/DataPreview.vue</code></td><td>Ficha única: edición, proveedor, Ret IVA, guardado y badges.</td></tr>
    <tr><td>Vista</td><td><code>src/components/ComprasDocumentos.vue</code></td><td>Listado persistido, filtros, resumen y borrado.</td></tr>
    <tr><td>Servicio</td><td><code>src/services/compras.js</code></td><td>Reglas fiscales, auto-completado, guardado, sync y consultas.</td></tr>
    <tr><td>Store</td><td><code>src/stores/comprasDb.js</code></td><td>CRUD local de documentos y estado de sincronización.</td></tr>
    <tr><td>Store</td><td><code>src/stores/maestrosDb.js</code></td><td>IndexedDB <code>dualledger-maestros</code> v2 y <code>syncQueue</code>.</td></tr>
    <tr><td>HTTP</td><td><code>src/utils/api.js</code></td><td><code>resolveApiBase()</code> y verbos JSON.</td></tr>
    <tr><td>Config</td><td><code>src/utils/settings.js</code></td><td>Override de URL de API en <code>localStorage</code>.</td></tr>
    <tr><td>OCR</td><td><code>src/utils/ocr.js</code>, <code>gemini.js</code>, <code>seniat.js</code></td><td>Extracción, apoyo con Gemini y consulta SENIAT.</td></tr>
  </tbody>
</table>

<h3>8.1 · Prioridad de la URL de la API</h3>
<ol>
  <li>Override manual en <code>localStorage</code> (<code>dualledger:apiUrl</code>).</li>
  <li><code>VITE_API_URL</code> del build.</li>
  <li><code>VITE_SENIAT_WORKER_URL</code> (compatibilidad).</li>
  <li><code>/api</code> del mismo origen.</li>
</ol>

<h2 id="operacion">9 · Operación</h2>
<h3>9.1 · Comandos</h3>
<table>
  <thead><tr><th>Comando</th><th>Efecto</th></tr></thead>
  <tbody>
    <tr><td><code>npm run dev</code></td><td>API + Vite con proxy. Antes aplica migraciones.</td></tr>
    <tr><td><code>npm run dev:api</code></td><td>Solo API con recarga.</td></tr>
    <tr><td><code>npm run dev:web</code></td><td>Solo Vite.</td></tr>
    <tr><td><code>npm run build</code></td><td>Build de producción en <code>dist/</code>.</td></tr>
    <tr><td><code>npm start</code></td><td>Migra y levanta la API.</td></tr>
    <tr><td><code>npm run preview</code></td><td>Sirve el build con proxy a la API.</td></tr>
    <tr><td><code>node server/migrate.mjs --status</code></td><td>Estado de las migraciones.</td></tr>
  </tbody>
</table>

<h3>9.2 · Requisitos</h3>
<ul>
  <li>Node 20 o superior (verificado con Node 24).</li>
  <li>PostgreSQL 16 o superior (verificado con 18).</li>
  <li>Dependencias del servidor instaladas; <code>postinstall</code> las asegura.</li>
</ul>

<h3>9.3 · Diagnóstico</h3>
<ul>
  <li><code>GET /api/health</code> informa <code>db: ok | error | deshabilitado</code>.</li>
  <li>Si el puerto 8787 está ocupado, la API no arranca: cerrar el proceso anterior.</li>
  <li>Sin <code>DATABASE_URL</code> la app funciona, pero sin persistencia; la ficha cae al modo local.</li>
</ul>

<h2 id="verificacion">10 · Verificación realizada</h2>
<div class="callout ok">
  <p><strong>Importación E2E:</strong> se importaron las 96 filas del archivo real (<code>Libro de Compras con importación 2da quincena con importación.xls</code>): 96 guardadas, 0 errores de validación y totales idénticos al XLS.</p>
</div>
<ul>
  <li>CRUD completo, sincronización por lote, filtros por RIF y rango de fechas, resumen y borrado.</li>
  <li>Reglas fiscales del front y del servidor contrastadas con los datos reales (95 coincidencias exactas y 1 diferencia de redondeo de 0.01).</li>
  <li>Build de producción correcto y migraciones <code>0001</code> y <code>0002</code> aplicadas en PostgreSQL 18 local.</li>
</ul>

<h2 id="estado">11 · Estado del proyecto</h2>
<table>
  <thead><tr><th>Área</th><th>Estado</th><th>Detalle</th></tr></thead>
  <tbody>
    <tr><td>Separación API / frontend</td><td><span class="tag ok">Hecho</span></td><td>Proxy, CORS, <code>VITE_API_URL</code> y <code>SERVE_STATIC</code>.</td></tr>
    <tr><td>Migraciones versionadas</td><td><span class="tag ok">Hecho</span></td><td>Runner, checksum y ejecución automática.</td></tr>
    <tr><td>API del Libro de Compras</td><td><span class="tag ok">Hecho</span></td><td>CRUD, sync, resumen, filtros y validación.</td></tr>
    <tr><td>Persistencia desde la ficha</td><td><span class="tag ok">Hecho</span></td><td>IndexedDB + API; guardado individual y masivo.</td></tr>
    <tr><td>Auto-completado por proveedor</td><td><span class="tag ok">Hecho</span></td><td>Razón social, condición, % Ret IVA, crédito, cuenta e ISLR.</td></tr>
    <tr><td>Pestaña Documentos</td><td><span class="tag ok">Hecho</span></td><td>Listado, filtros, resumen y borrado.</td></tr>
    <tr><td>Drenaje automático de la cola</td><td><span class="tag warn">Pendiente</span></td><td><code>sincronizarPendientes()</code> no se invoca al recuperar conexión.</td></tr>
    <tr><td>Docker de la API</td><td><span class="tag warn">Pendiente</span></td><td>Falta servicio <code>api</code> y <code>server/Dockerfile</code>.</td></tr>
    <tr><td>Documentación del análisis</td><td><span class="tag warn">Pendiente</span></td><td><code>ANALISIS-MODULO-COMPRAS.md</code> no refleja el modelo plano.</td></tr>
    <tr><td>TXT / XML del SENIAT</td><td><span class="tag danger">Bloqueado</span></td><td>Paso 3 a la espera de los formatos oficiales.</td></tr>
    <tr><td>Calibración 75 % / 100 %</td><td><span class="tag warn">Pendiente</span></td><td>Faltan las facturas originales de los 43 comprobantes.</td></tr>
  </tbody>
</table>

<h2 id="deuda">12 · Deuda técnica</h2>
<table>
  <thead><tr><th>Tema</th><th>Impacto</th><th>Acción sugerida</th></tr></thead>
  <tbody>
    <tr><td>La cola offline no se drena sola</td><td>Un documento puede quedar pendiente hasta que el usuario vuelva a guardar.</td><td>Invocar <code>sincronizarPendientes()</code> al iniciar y al recuperar conexión.</td></tr>
    <tr><td><code>server/schema.sql</code> convive con las migraciones</td><td>Dos fuentes de esquema; el SQL no incluye <code>compras_documentos</code>.</td><td>Retirarlo o generarlo desde las migraciones.</td></tr>
    <tr><td><code>docker-compose.yml</code> sin servicio <code>api</code></td><td>El despliegue con Docker está incompleto.</td><td>Añadir el servicio y montar las migraciones.</td></tr>
    <tr><td><code>guardarDocumento()</code> sin uso</td><td>Código muerto que confunde el flujo.</td><td>Eliminarlo o usarlo para ediciones puntuales.</td></tr>
    <tr><td>Comentario desactualizado en <code>comprasDb.js</code></td><td>Habla de <code>false</code> pero se guarda <code>0/1</code>.</td><td>Corregir el comentario.</td></tr>
    <tr><td>Sin suite de pruebas automatizada</td><td>Las verificaciones fueron scripts temporales.</td><td>Convertirlas en pruebas del repositorio.</td></tr>
    <tr><td><code>estado</code> siempre <code>BORRADOR</code></td><td>No hay interfaz para validar o enviar.</td><td>Definir el flujo de estados en el paso 2/3.</td></tr>
  </tbody>
</table>

<h2 id="abierto">13 · Decisiones abiertas</h2>
<table>
  <thead><tr><th>Tema</th><th>Pregunta pendiente</th></tr></thead>
  <tbody>
    <tr><td>Numeración de comprobantes</td><td>¿El ERP heredado sigue emitiendo? ¿Quién numera para evitar duplicados?</td></tr>
    <tr><td>Retención 75 % / 100 %</td><td>¿Qué proveedores aplican 100 % y cómo se identifica en la factura?</td></tr>
    <tr><td>Sustraendo ISLR</td><td>¿Se expresa en UT o en bolívares?</td></tr>
    <tr><td>Formato oficial</td><td>Falta el TXT y el XML del SENIAT para implementar el paso 3.</td></tr>
    <tr><td>Entorno de producción</td><td>¿API en el mismo dominio o separada? ¿Docker o servicio del sistema?</td></tr>
  </tbody>
</table>

<h2 id="anexos">14 · Anexos</h2>
<h3>14.1 · Archivos clave</h3>
<table>
  <thead><tr><th>Ruta</th><th>Contenido</th></tr></thead>
  <tbody>
    <tr><td><code>server/index.js</code></td><td>API Express, CORS, <code>/api/health</code> y montaje de rutas.</td></tr>
    <tr><td><code>server/routes/compras.js</code></td><td>CRUD, sync, resumen y validación fiscal.</td></tr>
    <tr><td><code>server/migrations/0001_base.sql</code></td><td>Esquema base.</td></tr>
    <tr><td><code>server/migrations/0002_compras.sql</code></td><td><code>compras_documentos</code> y ampliación de proveedores.</td></tr>
    <tr><td><code>server/migrate.mjs</code></td><td>Runner de migraciones.</td></tr>
    <tr><td><code>server/dbAdmin.mjs</code></td><td>Pool, parsers de fecha y utilidades de administración.</td></tr>
    <tr><td><code>src/services/compras.js</code></td><td>Reglas fiscales y capa de servicio del front.</td></tr>
    <tr><td><code>src/stores/comprasDb.js</code></td><td>Persistencia local de documentos.</td></tr>
    <tr><td><code>src/components/DataPreview.vue</code></td><td>Ficha única de compra.</td></tr>
    <tr><td><code>src/components/ComprasDocumentos.vue</code></td><td>Listado persistido.</td></tr>
    <tr><td><code>src/utils/excelTemplate.js</code></td><td>Orden oficial de las 25 columnas.</td></tr>
    <tr><td><code>vite.config.js</code></td><td>Proxy <code>/api</code> y configuración PWA.</td></tr>
    <tr><td><code>scripts/dev.mjs</code></td><td>Lanzador de API + frontend.</td></tr>
  </tbody>
</table>

<h3>14.2 · Glosario</h3>
<table>
  <thead><tr><th>Término</th><th>Significado</th></tr></thead>
  <tbody>
    <tr><td>ocr</td><td>Reconocimiento óptico de caracteres.</td></tr>
    <tr><td>pc</td><td>Número de control del documento fiscal.</td></tr>
    <tr><td>zi</td><td>Zona de renta o tipo de documento.</td></tr>
    <tr><td>ut</td><td>Unidad tributaria.</td></tr>
    <tr><td>igtf</td><td>Impuesto a las Grandes Transacciones Financieras.</td></tr>
    <tr><td>upsert</td><td>Insertar o actualizar según exista la clave.</td></tr>
  </tbody>
</table>

<div class="docfooter">
  <span>DualLedger · Documentación técnica · v1.0</span>
  <span>Generada con <code>node docs/build-docs.mjs</code></span>
</div>

</div>
</body>
</html>`

writeFileSync(join(__dirname, 'RESUMEN.html'), resumen, 'utf8')
writeFileSync(join(__dirname, 'DOCUMENTACION.html'), documentacion, 'utf8')

// ------------------------------------------------------------------
// PDF con Chrome/Edge headless
// ------------------------------------------------------------------

function findBrowser() {
  const candidates = [
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    process.env.LOCALAPPDATA ? join(process.env.LOCALAPPDATA, 'Google/Chrome/Application/chrome.exe') : null,
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Microsoft/Edge/Application/msedge.exe'
  ].filter(Boolean)
  return candidates.find((p) => existsSync(p)) || null
}

function printPdf(htmlPath, pdfPath) {
  const browser = findBrowser()
  if (!browser) {
    console.warn('[docs] No se encontró Chrome ni Edge: el PDF no se generó.')
    return false
  }
  const args = [
    '--headless=new',
    '--disable-gpu',
    '--no-sandbox',
    '--disable-extensions',
    '--virtual-time-budget=8000',
    '--run-all-compositor-stages-before-draw',
    '--no-pdf-header-footer',
    `--print-to-pdf=${pdfPath}`,
    pathToFileURL(htmlPath).href
  ]
  const res = spawnSync(browser, args, { stdio: 'ignore', timeout: 180000 })
  if (res.status !== 0 || !existsSync(pdfPath)) {
    console.warn('[docs] La impresión del PDF falló (código ' + res.status + ').')
    return false
  }
  return true
}

const pdfOk = printPdf(join(__dirname, 'RESUMEN.html'), join(__dirname, 'RESUMEN.pdf'))

console.log('[docs] Diagramas:  ' + Object.keys(diagrams).join(', '))
console.log('[docs] HTML:       docs/DOCUMENTACION.html')
console.log('[docs] Resumen:    docs/RESUMEN.html')
console.log('[docs] PDF:        ' + (pdfOk ? 'docs/RESUMEN.pdf' : 'no generado'))
