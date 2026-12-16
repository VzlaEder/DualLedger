# -*- coding: utf-8 -*-
"""Genera la especificación técnica del endpoint del Dashboard (P2).

Documento dirigido al compañero que implementa el backend:
qué datos necesita el Dashboard, qué tabla usa, el contrato
exacto del endpoint y el SQL sugerido.
"""
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import cm
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, PageBreak, Preformatted
)
from reportlab.lib.enums import TA_CENTER, TA_JUSTIFY

styles = getSampleStyleSheet()

title_style = ParagraphStyle('TitleC', parent=styles['Title'], fontSize=19, spaceAfter=12, alignment=TA_CENTER, textColor=colors.HexColor('#1a56db'))
subtitle_style = ParagraphStyle('SubC', parent=styles['Normal'], fontSize=11, alignment=TA_CENTER, textColor=colors.HexColor('#555555'), spaceAfter=10)
h1_style = ParagraphStyle('H1C', parent=styles['Heading1'], fontSize=14, spaceBefore=14, spaceAfter=7, textColor=colors.HexColor('#1a56db'))
h2_style = ParagraphStyle('H2C', parent=styles['Heading2'], fontSize=11.5, spaceBefore=9, spaceAfter=5, textColor=colors.HexColor('#2563eb'))
body_style = ParagraphStyle('BodyC', parent=styles['Normal'], fontSize=9.5, leading=13, alignment=TA_JUSTIFY, spaceAfter=6)
bullet_style = ParagraphStyle('BulletC', parent=styles['Normal'], fontSize=9.5, leading=12.5, leftIndent=14, bulletIndent=4, spaceAfter=3)
code_style = ParagraphStyle('CodeC', parent=styles['Code'], fontSize=7.6, leading=9.6, fontName='Courier', leftIndent=6, spaceBefore=4, spaceAfter=6, textColor=colors.HexColor('#1e3a8a'), backColor=colors.HexColor('#f1f5f9'), borderPadding=6)
table_cell = ParagraphStyle('TC', parent=styles['Normal'], fontSize=8, leading=10)
table_header = ParagraphStyle('TH', parent=styles['Normal'], fontSize=8.5, leading=10, textColor=colors.white, fontName='Helvetica-Bold')

def P(text, style=body_style): return Paragraph(text, style)
def B(text): return Paragraph(text, bullet_style)
def C(text): return Preformatted(text, code_style)

def footer(canvas, doc):
    canvas.saveState()
    canvas.setFont('Helvetica', 7.5)
    canvas.setFillColor(colors.grey)
    canvas.drawString(2*cm, 1.2*cm, "DualLedger - Especificacion tecnica: Endpoint Dashboard (Backend)")
    canvas.drawRightString(A4[0]-2*cm, 1.2*cm, f"Pagina {doc.page}")
    canvas.setStrokeColor(colors.HexColor('#1a56db'))
    canvas.setLineWidth(0.5)
    canvas.line(2*cm, 1.6*cm, A4[0]-2*cm, 1.6*cm)
    canvas.restoreState()

def make_table(data, col_widths, header_color='#1a56db'):
    t = Table(data, colWidths=col_widths, repeatRows=1)
    t.setStyle(TableStyle([
        ('GRID', (0,0), (-1,-1), 0.4, colors.HexColor('#cbd5e1')),
        ('BACKGROUND', (0,0), (-1,0), colors.HexColor(header_color)),
        ('VALIGN', (0,0), (-1,-1), 'TOP'),
        ('LEFTPADDING', (0,0), (-1,-1), 5),
        ('RIGHTPADDING', (0,0), (-1,-1), 5),
        ('TOPPADDING', (0,0), (-1,-1), 4),
        ('BOTTOMPADDING', (0,0), (-1,-1), 4),
        ('ROWBACKGROUNDS', (0,1), (-1,-1), [colors.white, colors.HexColor('#f8fafc')]),
    ]))
    return t

doc = SimpleDocTemplate(
    "ESPECIFICACION-Dashboard-Backend.pdf",
    pagesize=A4, leftMargin=2*cm, rightMargin=2*cm, topMargin=2*cm, bottomMargin=2.2*cm,
    title="Especificacion tecnica - Endpoint Dashboard",
    author="DualLedger - equipo de desarrollo"
)

story = []

# ============ PORTADA ============
story.append(Spacer(1, 1.2*cm))
story.append(P("ESPECIFICACIÓN TÉCNICA", title_style))
story.append(P("Endpoint del Dashboard — Backend y Base de datos (P2)", subtitle_style))
story.append(Spacer(1, 0.4*cm))

info = [
    [P("<b>Documento:</b>", table_cell), P("Contrato del endpoint que consume el Dashboard de Compras", table_cell)],
    [P("<b>Proyecto:</b>", table_cell), P("DualLedger — PWA offline-first (Vue 3 + Vite + Express + PostgreSQL)", table_cell)],
    [P("<b>Dirigido a:</b>", table_cell), P("Companion que implementa el backend (server/routes/compras.js)", table_cell)],
    [P("<b>Prioridad:</b>", table_cell), P("P2 — Dashboard con datos reales (hallazgo del análisis técnico)", table_cell)],
    [P("<b>Estado:</b>", table_cell), P("Frontend a la espera: al publicarse este endpoint se conecta sin más cambios de backend", table_cell)],
    [P("<b>Fecha:</b>", table_cell), P("07/12/2026", table_cell)],
]
story.append(make_table(info, [3.6*cm, 13.4*cm], header_color='#1a56db'))

# ============ 1. CONTEXTO ============
story.append(P("1. Contexto y objetivo", h1_style))
story.append(P(
    "El <font face='Courier'>DashboardView.vue</font> muestra hoy <b>datos inventados</b> "
    "(KPIs, series y meses fijos: hallazgo P2 del análisis). El objetivo es que lea datos reales "
    "del Libro de Compras con <b>una sola petición</b>, y para eso se requiere el siguiente endpoint. "
    "No se necesitan cambios de esquema: todas las columnas ya existen.",
    body_style
))
story.append(B("<b>Objetivo:</b> entregar de una vez todo lo que el Dashboard pinta (KPIs con deltas, 2 gráficos de serie y 1 donut)."))
story.append(B("<b>Alcance:</b> solo <font face='Courier'>server/routes/compras.js</font> (la ruta ya está montada en <font face='Courier'>/api</font> desde <font face='Courier'>server/index.js:1083</font>; no hay que tocar el índice)."))
story.append(B("<b>Fuera de alcance:</b> migraciones, cambios en el frontend, cambios en <font face='Courier'>/compras/documentos/resumen</font> existente."))

# ============ 2. QUÉ NECESITA EL DASHBOARD ============
story.append(P("2. Datos que necesita cada elemento del Dashboard", h1_style))
necesidad = [
    [P("<b>Elemento</b>", table_header), P("<b>Datos</b>", table_header), P("<b>Cálculo</b>", table_header)],
    [P("KPI: Documentos del mes", table_cell), P("documentos", table_cell), P("count(*) del periodo actual vs periodo anterior (delta %)", table_cell)],
    [P("KPI: Monto compras (mes)", table_cell), P("totalComprasIVA", table_cell), P("sum(total_compras_iva) con delta %", table_cell)],
    [P("KPI: Proveedores activos", table_cell), P("proveedores", table_cell), P("count(DISTINCT rif) con delta %", table_cell)],
    [P("KPI: Retención IVA (mes)", table_cell), P("retIVA", table_cell), P("sum(ret_iva) con delta %", table_cell)],
    [P("Gráfico de barras: Documentos vs con retención (6 meses)", table_cell), P("porMes[].documentos, porMes[].conRetencion", table_cell), P("Serie mensual de conteos", table_cell)],
    [P("Gráfico de línea: Evolución mensual de compras (Bs)", table_cell), P("porMes[].monto", table_cell), P("sum(total_compras_iva) por mes", table_cell)],
    [P("Donut: Distribución por tipo de documento", table_cell), P("porTipo[].tipo, porTipo[].documentos", table_cell), P("count(*) agrupado por tipo_documento (el % lo calcula el front)", table_cell)],
]
story.append(make_table(necesidad, [5.2*cm, 5.6*cm, 6.2*cm], header_color='#2563eb'))

# ============ 3. BASE DE DATOS ============
story.append(P("3. Base de datos", h1_style))
story.append(P(
    "Tabla <font face='Courier'>compras_documentos</font> "
    "(migración <font face='Courier'>server/migrations/0002_compras.sql</font>). "
    "<b>No se requiere ninguna migración:</b> todas las columnas necesarias ya existen.",
    body_style
))
columnas = [
    [P("<b>Columna</b>", table_header), P("<b>Tipo</b>", table_header), P("<b>Uso en el Dashboard</b>", table_header)],
    [P("<font face='Courier'>fecha</font>", table_cell), P("DATE", table_cell), P("Filtro del periodo y serie mensual. Ya indexada: <font face='Courier'>idx_compras_documentos_fecha</font>", table_cell)],
    [P("<font face='Courier'>tipo_documento</font>", table_cell), P("TEXT DEFAULT 'factura'", table_cell), P("Donut. Valores reales en el código: <font face='Courier'>factura</font>, <font face='Courier'>nota_credito</font>, <font face='Courier'>nota_debito</font>, <font face='Courier'>reporte_z</font>", table_cell)],
    [P("<font face='Courier'>rif</font>", table_cell), P("TEXT", table_cell), P("KPI proveedores: <font face='Courier'>count(DISTINCT rif)</font>", table_cell)],
    [P("<font face='Courier'>total_compras_iva</font>", table_cell), P("NUMERIC(14,2)", table_cell), P("KPI monto y serie mensual (Bs)", table_cell)],
    [P("<font face='Courier'>ret_iva</font>", table_cell), P("NUMERIC(14,4)", table_cell), P("KPI retención IVA y serie «con retención» (<font face='Courier'>ret_iva &gt; 0</font>)", table_cell)],
    [P("<font face='Courier'>no_gravadas, base_nacional, credito_fiscal_nac, base_importacion, credito_fiscal_imp, igtf</font>", table_cell), P("NUMERIC", table_cell), P("Totales del resumen (misma forma que <font face='Courier'>/resumen</font> para no divergir)", table_cell)],
    [P("<font face='Courier'>estado</font>", table_cell), P("TEXT (BORRADOR/VALIDADO/ENVIADO/ANULADO)", table_cell), P("<b>Sin filtro</b>, igual que <font face='Courier'>/resumen</font> actual: se cuentan todos los estados", table_cell)],
]
story.append(make_table(columnas, [4.6*cm, 3.4*cm, 9*cm], header_color='#2563eb'))
story.append(Spacer(1, 0.2*cm))
story.append(B("<b>Ojo con pg:</b> los <font face='Courier'>NUMERIC</font> llegan como <b>string</b> desde node-postgres → convertir con <font face='Courier'>Number(...)</font> antes de responder (como ya hace <font face='Courier'>/resumen</font>)."))
story.append(B("<b>Consistencia:</b> el objeto <font face='Courier'>actual</font> debe ser idéntico al que devuelve <font face='Courier'>GET /compras/documentos/resumen?desde&amp;hasta</font> con las mismas fechas."))

story.append(PageBreak())

# ============ 4. EL ENDPOINT ============
story.append(P("4. Especificación del endpoint", h1_style))
contracto = [
    [P("<b>Propiedad</b>", table_header), P("<b>Valor</b>", table_header)],
    [P("Método y ruta", table_cell), P("<font face='Courier'>GET /api/compras/documentos/dashboard</font>", table_cell)],
    [P("Autenticación", table_cell), P("<font face='Courier'>Authorization: Bearer &lt;JWT&gt;</font> — las rutas <font face='Courier'>/api/compras/*</font> <b>no</b> están exentas de token", table_cell)],
    [P("Query params", table_cell), P("<font face='Courier'>desde=YYYY-MM-DD</font> (obligatorio) · <font face='Courier'>hasta=YYYY-MM-DD</font> (obligatorio). Usar el <font face='Courier'>parseFecha</font> existente para aceptar también dd/mm/aaaa", table_cell)],
    [P("200 OK", table_cell), P("<font face='Courier'>{ ok: true, dashboard: { actual, anterior, porMes, porTipo } }</font>", table_cell)],
    [P("400", table_cell), P("Faltan <font face='Courier'>desde</font> o <font face='Courier'>hasta</font> (o no son fechas válidas)", table_cell)],
    [P("401", table_cell), P("Sin token o token inválido (middleware global existente)", table_cell)],
    [P("503", table_cell), P("<font face='Courier'>{ ok:false, code:'DB_DOWN' }</font> vía el <font face='Courier'>requirePool</font> existente (PostgreSQL caído)", table_cell)],
    [P("500", table_cell), P("Error de SQL, con <font face='Courier'>console.error</font> igual que las rutas vecinas", table_cell)],
]
story.append(make_table(contracto, [3.4*cm, 13.6*cm]))

story.append(P("4.1 Forma exacta de la respuesta (200)", h2_style))
story.append(C(
"""{
  "ok": true,
  "dashboard": {
    "actual": {
      "documentos": 12, "filasFactura": 10, "filasRetencion": 4,
      "proveedores": 7,
      "totalComprasIVA": 45320.00, "noGravadas": 1200.00,
      "baseNacional": 30000.00, "creditoFiscalNac": 4800.00,
      "baseImportacion": 5000.00, "creditoFiscalImp": 800.00,
      "retIVA": 3600.00, "igtf": 0
    },
    "anterior": { "...": "mismos 12 campos que actual" },
    "porMes": [
      { "mes": "2026-07", "documentos": 8,  "monto": 32000.00, "conRetencion": 3 },
      { "mes": "2026-08", "documentos": 11, "monto": 41500.00, "conRetencion": 5 },
      { "mes": "2026-09", "documentos": 9,  "monto": 38200.00, "conRetencion": 4 },
      { "mes": "2026-10", "documentos": 14, "monto": 52100.00, "conRetencion": 6 },
      { "mes": "2026-11", "documentos": 12, "monto": 45320.00, "conRetencion": 4 },
      { "mes": "2026-12", "documentos": 5,  "monto": 18900.00, "conRetencion": 2 }
    ],
    "porTipo": [
      { "tipo": "factura",      "documentos": 46 },
      { "tipo": "nota_credito", "documentos": 4 },
      { "tipo": "nota_debito",  "documentos": 1 }
    ]
  }
}"""
))
story.append(B("<b>porMes:</b> máximo 6 elementos, <font face='Courier'>mes</font> en formato <font face='Courier'>YYYY-MM</font> <b>ascendente</b>, solo meses con datos (el front rellena los faltantes con 0)."))
story.append(B("<b>porTipo:</b> solo los tipos presentes en el periodo, orden descendente por cantidad."))
story.append(B("<b>numéricos:</b> siempre JSON number (no string), redondeados como los devuelve hoy <font face='Courier'>/resumen</font>."))

# ============ 5. LOGICA ============
story.append(P("5. Lógica de negocio", h1_style))

story.append(P("5.1 periodo anterior (para los deltas de los KPIs)", h2_style))
story.append(P(
    "<b>Regla:</b> mismas fechas un mes atrás. Si el día es el <b>último día de su mes</b>, "
    "el resultado es el <b>último día del mes destino</b> (así un mes completo se compara con "
    "el mes completo anterior y no se pierde el último día).",
    body_style
))
rangos = [
    [P("<b>desde</b>", table_header), P("<b>hasta</b>", table_header), P("<b>anterior desde</b>", table_header), P("<b>anterior hasta</b>", table_header), P("<b>Caso</b>", table_header)],
    [P("2026-12-01", table_cell), P("2026-12-07", table_cell), P("2026-11-01", table_cell), P("2026-11-07", table_cell), P("Mes en curso vs mismos días del mes pasado", table_cell)],
    [P("2026-11-01", table_cell), P("2026-11-30", table_cell), P("2026-10-01", table_cell), P("2026-10-31", table_cell), P("Mes completo → mes completo (30 = último día)", table_cell)],
    [P("2026-03-31", table_cell), P("2026-03-31", table_cell), P("2026-02-28", table_cell), P("2026-02-28", table_cell), P("Clamp: febrero no tiene 31", table_cell)],
    [P("2024-03-01", table_cell), P("2024-03-31", table_cell), P("2024-02-01", table_cell), P("2024-02-29", table_cell), P("Año bisiesto", table_cell)],
    [P("2026-01-15", table_cell), P("2026-01-31", table_cell), P("2025-12-15", table_cell), P("2025-12-31", table_cell), P("Cambio de año", table_cell)],
]
story.append(make_table(rangos, [2.7*cm, 2.7*cm, 3*cm, 3*cm, 5.6*cm], header_color='#2563eb'))

story.append(P("5.2 serie mensual (porMes)", h2_style))
story.append(B("6 meses calendario terminando en el mes de <font face='Courier'>hasta</font> (p. ej. hasta=2026-12-07 → de 2026-07 a 2026-12)."))
story.append(B("El mes en curso va <b>incompleto</b> (cuenta hasta <font face='Courier'>hasta</font>): es correcto, es «mes a la fecha»."))

story.append(P("5.3 distribución por tipo (porTipo)", h2_style))
story.append(B("<font face='Courier'>GROUP BY tipo_documento</font> en el periodo; el front convierte a porcentajes."))

story.append(PageBreak())

# ============ 6. IMPLEMENTACION ============
story.append(P("6. Implementación sugerida (listo para copiar)", h1_style))
story.append(P(
    "Todo en <font face='Courier'>server/routes/compras.js</font>. El helper de fechas va a nivel de "
    "módulo (se exporta para poder testearlo); las consultas reutilizan el patrón de <font face='Courier'>/resumen</font>.",
    body_style
))

story.append(P("6.1 helper de fechas (a nivel de módulo, junto a parseFecha)", h2_style))
story.append(C(
"""// Desplaza una fecha ISO un mes atras sin pasar del ultimo dia
// del mes destino; si el dia es el ultimo de su mes, el resultado
// es el ultimo del mes destino.
function mesAnteriorISO(iso) {
  const m = String(iso || '').match(/^(\\d{4})-(\\d{2})-(\\d{2})$/)
  if (!m) return null
  const y = Number(m[1]); const mes = Number(m[2]); const dia = Number(m[3])
  const ty = mes === 1 ? y - 1 : y
  const tm = mes === 1 ? 12 : mes - 1
  const ultimo = (a, b) => new Date(Date.UTC(a, b, 0)).getUTCDate()
  const d = dia === ultimo(y, mes)
    ? ultimo(ty, tm)
    : Math.min(dia, ultimo(ty, tm))
  return `${ty}-${String(tm).padStart(2, '0')}-${String(d).padStart(2, '0')}`
}

// Rango del mes anterior con las mismas fechas (deltas reales).
// Devuelve [desde, hasta] o [null, null] si faltan parametros.
export function rangoAnterior(desde, hasta) {
  if (!desde || !hasta) return [null, null]
  return [mesAnteriorISO(desde), mesAnteriorISO(hasta)]
}"""
))

story.append(P("6.2 consultas (a nivel de módulo, antes de createComprasRouter)", h2_style))
story.append(C(
"""const SQL_RESUMEN = `
  SELECT
    count(*)::int AS documentos,
    count(*) FILTER (WHERE total_compras_iva > 0)::int AS filas_factura,
    count(*) FILTER (WHERE ret_iva > 0)::int AS filas_retencion,
    COALESCE(sum(total_compras_iva), 0) AS total_compras_iva,
    COALESCE(sum(no_gravadas), 0) AS no_gravadas,
    COALESCE(sum(base_nacional), 0) AS base_nacional,
    COALESCE(sum(credito_fiscal_nac), 0) AS credito_fiscal_nac,
    COALESCE(sum(base_importacion), 0) AS base_importacion,
    COALESCE(sum(credito_fiscal_imp), 0) AS credito_fiscal_imp,
    COALESCE(sum(ret_iva), 0) AS ret_iva,
    COALESCE(sum(igtf), 0) AS igtf,
    count(DISTINCT rif)::int AS proveedores
  FROM compras_documentos`

// Mismas conversiones que /resumen: Number() porque pg devuelve
// los NUMERIC como string.
function filaAResumen(r) {
  return {
    documentos: r.documentos, filasFactura: r.filas_factura,
    filasRetencion: r.filas_retencion, proveedores: r.proveedores,
    totalComprasIVA: Number(r.total_compras_iva),
    noGravadas: Number(r.no_gravadas),
    baseNacional: Number(r.base_nacional),
    creditoFiscalNac: Number(r.credito_fiscal_nac),
    baseImportacion: Number(r.base_importacion),
    creditoFiscalImp: Number(r.credito_fiscal_imp),
    retIVA: Number(r.ret_iva), igtf: Number(r.igtf)
  }
}

async function consultarResumen(pool, desde, hasta) {
  const params = []; const where = []
  if (desde) { params.push(desde); where.push(`fecha >= $${params.length}`) }
  if (hasta) { params.push(hasta); where.push(`fecha <= $${params.length}`) }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : ''
  const { rows } = await pool.query(`${SQL_RESUMEN} ${whereSql}`, params)
  return filaAResumen(rows[0])
}

async function consultarPorMes(pool, hasta) {
  const { rows } = await pool.query(
    `SELECT to_char(date_trunc('month', fecha), 'YYYY-MM') AS mes,
            count(*)::int AS documentos,
            COALESCE(sum(total_compras_iva), 0) AS monto,
            count(*) FILTER (WHERE ret_iva > 0)::int AS con_retencion
       FROM compras_documentos
      WHERE fecha >= date_trunc('month', $1::date - interval '5 month')
        AND fecha <= $2::date
      GROUP BY 1 ORDER BY 1`,
    [hasta, hasta]
  )
  return rows.map((r) => ({
    mes: r.mes, documentos: r.documentos,
    monto: Number(r.monto), conRetencion: r.con_retencion
  }))
}

async function consultarPorTipo(pool, desde, hasta) {
  const { rows } = await pool.query(
    `SELECT tipo_documento AS tipo, count(*)::int AS documentos
       FROM compras_documentos
      WHERE fecha >= $1 AND fecha <= $2
      GROUP BY 1 ORDER BY 2 DESC, 1`,
    [desde, hasta]
  )
  return rows.map((r) => ({ tipo: r.tipo || 'factura', documentos: r.documentos }))
}"""
))

story.append(P("6.3 la ruta (dentro de createComprasRouter)", h2_style))
story.append(C(
"""router.get('/compras/documentos/dashboard', async (req, res) => {
  const pool = requirePool(res)
  if (!pool) return
  const q = req.query || {}
  const desde = parseFecha(q.desde)
  const hasta = parseFecha(q.hasta)
  if (!desde || !hasta) {
    return res.status(400).json({ ok: false, error: 'Faltan desde o hasta (YYYY-MM-DD)' })
  }
  const [desdeAnt, hastaAnt] = rangoAnterior(desde, hasta)
  try {
    const [actual, anterior, porMes, porTipo] = await Promise.all([
      consultarResumen(pool, desde, hasta),
      consultarResumen(pool, desdeAnt, hastaAnt),
      consultarPorMes(pool, hasta),
      consultarPorTipo(pool, desde, hasta)
    ])
    res.json({ ok: true, dashboard: { actual, anterior, porMes, porTipo } })
  } catch (e) {
    console.error('[Compras] dashboard error:', e.message)
    res.status(500).json({ ok: false, error: String(e.message) })
  }
})"""
))
story.append(B("Actualizar el comentario de rutas del encabezado del archivo (agregar <font face='Courier'>GET /compras/documentos/dashboard</font>)."))

story.append(PageBreak())

# ============ 7. VALIDACION ============
story.append(P("7. Validación", h1_style))
story.append(P("7.1 Prueba manual (curl)", h2_style))
story.append(C(
"""# 1) login -> JWT
TOKEN=$(curl -s -X POST http://127.0.0.1:8787/api/auth/login \\
  -H "Content-Type: application/json" \\
  -d '{"username":"admin","password":"admin123"}' | jq -r .token)

# 2) dashboard del mes en curso
curl -s "http://127.0.0.1:8787/api/compras/documentos/dashboard?desde=2026-12-01&hasta=2026-12-07" \\
  -H "Authorization: Bearer $TOKEN" | jq

# 3) consistencia: actual debe ser igual que /resumen
curl -s "http://127.0.0.1:8787/api/compras/documentos/resumen?desde=2026-12-01&hasta=2026-12-07" \\
  -H "Authorization: Bearer $TOKEN" | jq .resumen"""
))

story.append(P("7.2 Criterios de aceptación", h2_style))
checklist = [
    "GET sin token → 401; con token → 200.",
    "Sin desde/hasta → 400 con mensaje claro.",
    "PostgreSQL caído → 503 con code DB_DOWN (requirePool).",
    "La respuesta trae exactamente las 4 claves: actual, anterior, porMes, porTipo.",
    "actual coincide campo por campo con /resumen?desde&hasta (mismas fechas).",
    "anterior = mismo rango un mes atrás (tabla de la sección 5.1).",
    "porMes: hasta 6 elementos YYYY-MM ascendente, monto como number.",
    "porTipo: solo tipos presentes, ordenado de mayor a menor.",
    "GET /compras/documentos/resumen sigue respondiendo igual (regresión).",
    "npm test en la raíz sigue en verde (166 pruebas).",
]
for c in checklist:
    story.append(B(f"☐ {c}"))

story.append(Spacer(1, 0.4*cm))
story.append(P(
    "<b>Nota para el frontend:</b> en cuanto este endpoint responda, "
    "<font face='Courier'>DashboardView.vue</font> se conecta con "
    "<font face='Courier'>desde = primer día del mes en curso</font> y <font face='Courier'>hasta = hoy</font>. "
    "Mientras el endpoint no exista (o la BD esté caída), el Dashboard muestra un aviso de «sin conexión» "
    "en lugar de datos inventados.",
    body_style
))

doc.build(story, onFirstPage=footer, onLaterPages=footer)
print("Especificacion generada: ESPECIFICACION-Dashboard-Backend.pdf")
