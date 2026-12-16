# -*- coding: utf-8 -*-
"""Genera la especificacion de trabajo del backend (P2).

Documento para el companion que implementa el backend: estado del
proyecto, convenciones, tareas P2 con contrato exacto (endpoint
Dashboard), deuda tecnica #2 y #9, y como testear sin PostgreSQL.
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
code_style = ParagraphStyle('CodeC', parent=styles['Code'], fontSize=7.4, leading=9.4, fontName='Courier', leftIndent=6, spaceBefore=4, spaceAfter=6, textColor=colors.HexColor('#1e3a8a'), backColor=colors.HexColor('#f1f5f9'), borderPadding=6)
table_cell = ParagraphStyle('TC', parent=styles['Normal'], fontSize=8, leading=10)
table_header = ParagraphStyle('TH', parent=styles['Normal'], fontSize=8.5, leading=10, textColor=colors.white, fontName='Helvetica-Bold')

def P(text, style=body_style): return Paragraph(text, style)
def B(text): return Paragraph(text, bullet_style)
def C(text): return Preformatted(text, code_style)

def footer(canvas, doc):
    canvas.saveState()
    canvas.setFont('Helvetica', 7.5)
    canvas.setFillColor(colors.grey)
    canvas.drawString(2*cm, 1.2*cm, "DualLedger - Especificacion de trabajo: Backend (P2)")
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
    "ESPECIFICACION-BACKEND.pdf",
    pagesize=A4, leftMargin=2*cm, rightMargin=2*cm, topMargin=2*cm, bottomMargin=2.2*cm,
    title="Especificacion de trabajo - Backend P2",
    author="DualLedger - equipo de desarrollo"
)

story = []

# ============ PORTADA ============
story.append(Spacer(1, 1.2*cm))
story.append(P("ESPECIFICACIÓN DE TRABAJO", title_style))
story.append(P("Backend — Tareas P2 completas (API + base de datos)", subtitle_style))
story.append(Spacer(1, 0.4*cm))

info = [
    [P("<b>Documento:</b>", table_cell), P("Todo lo necesario para implementar el backend de DualLedger en una sola pasada", table_cell)],
    [P("<b>Proyecto:</b>", table_cell), P("DualLedger — PWA offline-first (Vue 3 + Vite + Express + PostgreSQL + Cloudflare Worker)", table_cell)],
    [P("<b>Dirigido a:</b>", table_cell), P("Companion que implementa el backend (server/routes/compras.js y server/index.js)", table_cell)],
    [P("<b>Prioridad:</b>", table_cell), P("P2 — Dashboard con datos reales + deuda técnica del servidor", table_cell)],
    [P("<b>Relacionado:</b>", table_cell), P("ESPECIFICACION-Dashboard-Backend.pdf (contrato detallado del endpoint; se resume aquí)", table_cell)],
    [P("<b>Fecha:</b>", table_cell), P("07/12/2026", table_cell)],
]
story.append(make_table(info, [3.6*cm, 13.4*cm], header_color='#1a56db'))

# ============ 1. ESTADO ============
story.append(P("1. Estado actual del proyecto", h1_style))
story.append(P(
    "El proyecto está en <b>raíl de calidad</b>: todo lo P0 y P1 está cerrado y "
    "acaba de entrar un pipeline de CI. Cualquier tarea nueva debe mantener esa barra.",
    body_style
))
estado = [
    [P("<b>Área</b>", table_header), P("<b>Estado</b>", table_header), P("<b>Detalle</b>", table_header)],
    [P("P0 seguridad", table_cell), P("<b>RESUELTO</b>", table_cell), P("Token admin fail-closed en /api/admin/*, CORS cerrado, helmet + rate-limit, /deploy protegido", table_cell)],
    [P("P0 sync offline", table_cell), P("<b>RESUELTO</b>", table_cell), P("src/services/sync.js: cola global de 13 tipos, auto-sync cada 2 min, 9 pruebas", table_cell)],
    [P("P1 auth JWT", table_cell), P("<b>RESUELTO</b>", table_cell), P("server/auth.mjs + usuarios.mjs (bcrypt), middleware global en /api, sesión en session.js", table_cell)],
    [P("P1 excelTemplate", table_cell), P("<b>RESUELTO</b>", table_cell), P("headerRows(empresa, rango) parametrizado; lee parametros.empresa", table_cell)],
    [P("P1 SENIAT unificado", table_cell), P("<b>RESUELTO</b>", table_cell), P("shared/seniat.mjs importado por server y worker (−304 líneas duplicadas)", table_cell)],
    [P("Calidad de código", table_cell), P("<b>RESUELTO</b>", table_cell), P("ESLint 10 en verde (0 errores) + GitHub Actions: lint → tests → build en cada push a develop", table_cell)],
    [P("Dashboard", table_cell), P("<b>EN CURSO</b>", table_cell), P("Frontend listo para consumir; falta el endpoint (Tarea A de este documento)", table_cell)],
    [P("Tests", table_cell), P("166 en verde", table_cell), P("165 pass + 1 skip; corren con npm test (node --test tests/*.test.mjs)", table_cell)],
]
story.append(make_table(estado, [3.2*cm, 2.6*cm, 11.2*cm], header_color='#2563eb'))

story.append(P("1.1 Convenciones de trabajo", h2_style))
story.append(B("<b>Rama:</b> todo se integra en <font face='Courier'>develop</font>; el CI (GitHub Actions) corre lint + tests + build en cada push."))
story.append(B("<b>Antes de subir:</b> <font face='Courier'>npm run lint</font> · <font face='Courier'>npm test</font> · <font face='Courier'>npm run build</font> — los tres en verde (el CI lo exige igual)."))
story.append(B("<b>Arquitectura:</b> rutas de compras en <font face='Courier'>server/routes/compras.js</font> (router creado con <font face='Courier'>createComprasRouter({ getPool })</font>); el resto de la API en <font face='Courier'>server/index.js</font>."))
story.append(B("<b>Respuestas:</b> siempre <font face='Courier'>{ ok: boolean, ... }</font>; errores con <font face='Courier'>error</font> legible; código de dominio con <font face='Courier'>code</font> (p. ej. <font face='Courier'>DB_DOWN</font>)."))
story.append(B("<b>Sin PostgreSQL en la máquina de desarrollo:</b> los endpoints responden 503; la validación de las tareas se hace con pruebas unitarias (ver sección 5)."))

story.append(PageBreak())

# ============ 2. TAREA A ============
story.append(P("2. Tarea A — Endpoint del Dashboard (P2, máxima prioridad)", h1_style))
story.append(P(
    "Desbloquea el frontend del Dashboard, que hoy muestra <b>datos inventados</b>. "
    "Contrato completo en <b>ESPECIFICACION-Dashboard-Backend.pdf</b> (7 páginas con SQL y "
    "código listo para copiar); aquí está el resumen ejecutivo.",
    body_style
))

story.append(P("2.1 Contrato", h2_style))
contrato = [
    [P("<b>Propiedad</b>", table_header), P("<b>Valor</b>", table_header)],
    [P("Método y ruta", table_cell), P("<font face='Courier'>GET /api/compras/documentos/dashboard?desde=YYYY-MM-DD&amp;hasta=YYYY-MM-DD</font>", table_cell)],
    [P("Archivo", table_cell), P("<font face='Courier'>server/routes/compras.js</font> (no tocar server/index.js: la ruta ya está montada en /api)", table_cell)],
    [P("Auth", table_cell), P("JWT obligatorio (middleware global existente) — sin token → 401", table_cell)],
    [P("200 OK", table_cell), P("<font face='Courier'>{ ok: true, dashboard: { actual, anterior, porMes, porTipo } }</font>", table_cell)],
    [P("400 / 503 / 500", table_cell), P("Faltan fechas · BD caída (code DB_DOWN) · error de SQL", table_cell)],
    [P("Migración", table_cell), P("<b>Ninguna</b>: todo se calcula sobre compras_documentos (ya existe)", table_cell)],
]
story.append(make_table(contrato, [3.4*cm, 13.6*cm]))

story.append(P("2.2 Forma de la respuesta", h2_style))
story.append(C(
"""{
  "ok": true,
  "dashboard": {
    "actual":  { "documentos": 12, "proveedores": 7,
                 "totalComprasIVA": 45320.00, "retIVA": 3600.00,
                 "...": "12 campos en total" },
    "anterior": { "...": "mismos 12 campos (periodo previo)" },
    "porMes":  [ { "mes": "2026-07", "documentos": 8,
                   "monto": 32000.00, "conRetencion": 3 }, "...6 max" ],
    "porTipo": [ { "tipo": "factura", "documentos": 46 }, "...desc" ]
  }
}"""
))

story.append(P("2.3 Reglas de negocio", h2_style))
story.append(B("<b>actual:</b> agregado del rango pedido; idéntico campo por campo a <font face='Courier'>GET /compras/documentos/resumen?desde&amp;hasta</font> con las mismas fechas."))
story.append(B("<b>anterior:</b> mismas fechas un mes atrás; si el día es el último de su mes, cae al último día del mes destino (clamp; p. ej. 31/03 → 28/02)."))
story.append(B("<b>porMes:</b> 6 meses <font face='Courier'>YYYY-MM</font> ascendente terminando en el mes de <font face='Courier'>hasta</font>, solo meses con datos (el front rellena con 0)."))
story.append(B("<b>porTipo:</b> <font face='Courier'>GROUP BY tipo_documento</font> del periodo, orden descendente; el % lo calcula el front."))
story.append(B("<b>numéricos:</b> siempre JSON number (pg devuelve NUMERIC como string → <font face='Courier'>Number(...)</font>, igual que /resumen)."))

story.append(P("2.4 SQL base (las 4 consultas)", h2_style))
story.append(C(
"""-- agregado del periodo (mismos campos que /resumen)
SELECT count(*)::int AS documentos,
       count(*) FILTER (WHERE total_compras_iva > 0)::int AS filas_factura,
       count(*) FILTER (WHERE ret_iva > 0)::int AS filas_retencion,
       count(DISTINCT rif)::int AS proveedores,
       COALESCE(sum(total_compras_iva),0) AS total_compras_iva,
       COALESCE(sum(no_gravadas),0) AS no_gravadas,
       COALESCE(sum(base_nacional),0) AS base_nacional,
       COALESCE(sum(credito_fiscal_nac),0) AS credito_fiscal_nac,
       COALESCE(sum(base_importacion),0) AS base_importacion,
       COALESCE(sum(credito_fiscal_imp),0) AS credito_fiscal_imp,
       COALESCE(sum(ret_iva),0) AS ret_iva, COALESCE(sum(igtf),0) AS igtf
  FROM compras_documentos WHERE fecha >= $1 AND fecha <= $2

-- serie mensual (6 meses hasta 'hasta')
SELECT to_char(date_trunc('month', fecha), 'YYYY-MM') AS mes,
       count(*)::int AS documentos,
       COALESCE(sum(total_compras_iva),0) AS monto,
       count(*) FILTER (WHERE ret_iva > 0)::int AS con_retencion
  FROM compras_documentos
 WHERE fecha >= date_trunc('month', $1::date - interval '5 month')
   AND fecha <= $1::date
 GROUP BY 1 ORDER BY 1

-- distribucion por tipo
SELECT tipo_documento AS tipo, count(*)::int AS documentos
  FROM compras_documentos WHERE fecha >= $1 AND fecha <= $2
 GROUP BY 1 ORDER BY 2 DESC, 1"""
))
story.append(B("Ejecutar las 4 con <font face='Courier'>Promise.all</font>; el rango anterior se deriva con el helper <font face='Courier'>rangoAnterior(desde, hasta)</font> (código en el PDF detallado)."))
story.append(B("PostgreSQL caído → responder con el <font face='Courier'>requirePool</font> existente en <font face='Courier'>routes/compras.js</font> (503 + code DB_DOWN), igual que las rutas vecinas."))

story.append(PageBreak())

# ============ 3. TAREA B ============
story.append(P("3. Tarea B — Deuda técnica #2: upserts y guardas duplicados", h1_style))
story.append(P(
    "<font face='Courier'>server/index.js</font> (≈1400 líneas) repite dos patrones decenas de veces. "
    "La meta es <b>centralizar sin cambiar comportamiento observable</b> (mismos códigos HTTP y cuerpos).",
    body_style
))

story.append(P("3.1 Las 7 funciones upsert idénticas", h2_style))
upserts = [
    [P("<b>Función</b>", table_header), P("<b>Línea</b>", table_header), P("<b>Tabla</b>", table_header), P("<b>PK</b>", table_header)],
    [P("<font face='Courier'>upsertCuentas</font>", table_cell), P("367", table_cell), P("cuentas_contables", table_cell), P("codigo", table_cell)],
    [P("<font face='Courier'>upsertConceptos</font>", table_cell), P("438", table_cell), P("conceptos_islr", table_cell), P("codigo", table_cell)],
    [P("<font face='Courier'>upsertProveedores</font>", table_cell), P("505", table_cell), P("proveedores", table_cell), P("rif", table_cell)],
    [P("<font face='Courier'>upsertDocumentosNoFiscales</font>", table_cell), P("620", table_cell), P("documentos_no_fiscales", table_cell), P("uid", table_cell)],
    [P("<font face='Courier'>upsertArticulos</font>", table_cell), P("731", table_cell), P("articulos", table_cell), P("codigo", table_cell)],
    [P("<font face='Courier'>upsertActivosFijos</font>", table_cell), P("858", table_cell), P("activos_fijos", table_cell), P("codigo", table_cell)],
    [P("<font face='Courier'>upsertParametros</font>", table_cell), P("999", table_cell), P("parametros", table_cell), P("(clave)", table_cell)],
]
story.append(make_table(upserts, [5.4*cm, 1.8*cm, 5.6*cm, 4.2*cm], header_color='#2563eb'))
story.append(Spacer(1, 0.2*cm))
story.append(B("Todas hacen lo mismo: loop fila a fila → <font face='Courier'>INSERT ... ON CONFLICT (pk) DO UPDATE SET ... RETURNING (xmax = 0) AS is_new</font> → cuentan inserted/updated."))
story.append(B("<b>Especificación:</b> crear un helper genérico (p. ej. <font face='Courier'>upsertTabla(pool, { tabla, pk, columnas, filas, mapear })</font>) que arme el SQL con <font face='Courier'>EXCLUDED</font> y devuelva <font face='Courier'>{ inserted, updated }</font>; cada función queda como una llamada de ~5 líneas con su mapeo de columnas."))
story.append(B("<b>Alternativa aceptable:</b> reutilizar <font face='Courier'>dbAdmin.upsertRows(pool, info, rows)</font> (ya existe, la usa /admin/import) si encaja con el mapeo camelCase → snake_case de cada tabla."))

story.append(P("3.2 Las 18 guardas «if (!pool) return 503»", h2_style))
story.append(P(
    "18 rutas de <font face='Courier'>server/index.js</font> repiten el mismo bloque con el mismo cuerpo "
    "(líneas 402, 420, 462, 480, 546, 564, 582, 658, 675, 696, 780, 797, 815, 916, 933, 951, 1018, 1036):",
    body_style
))
story.append(C(
"""if (!pool) {
  return res.status(503).json({
    ok: false, error: 'PostgreSQL no configurado (falta DATABASE_URL)'
  })
}"""
))
story.append(B("<b>Especificación:</b> extraer a un helper <font face='Courier'>sinPool503(res)</font> (o middleware) y reemplazar los 18 bloques por una línea. <b>Conservar el cuerpo exacto</b> de la respuesta (no romper mensajes que el front muestre tal cual)."))

story.append(PageBreak())

# ============ 4. TAREA C ============
story.append(P("4. Tarea C — Deuda técnica #9: respuestas inconsistentes de «BD caída»", h1_style))
story.append(P(
    "Hoy la misma condición (PostgreSQL no disponible) responde de <b>tres formas distintas</b>:",
    body_style
))
inconsist = [
    [P("<b>Ubicación</b>", table_header), P("<b>Respuesta actual</b>", table_header), P("<b>Uso</b>", table_header)],
    [P("<font face='Courier'>server/index.js</font> (18 rutas de negocio)", table_cell), P("503 · sin code · «PostgreSQL no configurado (falta DATABASE_URL)»", table_cell), P("Maestros, sync de catálogos, artículos…", table_cell)],
    [P("<font face='Courier'>server/index.js:1088</font> requirePool", table_cell), P("<b>409</b> · code DB_DOWN · «no está levantada»", table_cell), P("Solo rutas /admin/* (líneas 1206-1364)", table_cell)],
    [P("<font face='Courier'>server/routes/compras.js:363</font> requirePool", table_cell), P("503 · code DB_DOWN · «no está disponible»", table_cell), P("Todas las rutas de compras", table_cell)],
]
story.append(make_table(inconsist, [5.6*cm, 7.4*cm, 4*cm], header_color='#f59e0b'))

story.append(P("4.1 Contrato unificado (especificación)", h2_style))
story.append(C(
"""// UNA sola forma para toda la API:
{ ok: false, code: 'DB_DOWN',
  error: 'La base de datos no esta disponible' }   // HTTP 503"""
))
story.append(B("<b>Decisión:</b> 503 («servicio no disponible») + <font face='Courier'>code: 'DB_DOWN'</font> en <b>todos</b> los caminos. El 409 de /admin/* no es un conflicto: cambiarlo a 503."))
story.append(B("<b>Compatibilidad verificada:</b> el front distingue por <font face='Courier'>code</font> (<font face='Courier'>apiAdmin.js:17</font> lo propaga; DataExplorer.vue:312 y HerramientasModal.vue:137 comparan <font face='Courier'>e.code === 'DB_DOWN'</font>) — el código se conserva, así que <b>ninguna vista se rompe</b>. <font face='Courier'>sanearCatalogo.js:48</font> ya espera 503."))
story.append(B("<b>Alcance:</b> unificar los 18 guards + el requirePool de index.js + el de routes/compras.js (este último solo si hay que igualar el mensaje; su status/code ya es el objetivo)."))
story.append(B("<b>No tocar:</b> los 503 de <font face='Courier'>seniat.js</font>/<font face='Courier'>gemini.js</font> del front (son de otros servicios, no de la BD)."))

story.append(P("4.2 Verificación mínima sin PostgreSQL", h2_style))
story.append(C(
"""# con la API corriendo sin DATABASE_URL:
curl -i http://127.0.0.1:8787/api/accounts
# -> HTTP/1.1 503 y cuerpo con code DB_DOWN (antes: sin code)

curl -i http://127.0.0.1:8787/api/admin/tables
# -> HTTP/1.1 503 con code DB_DOWN (antes: 409)

curl -i http://127.0.0.1:8787/api/compras/documentos
# -> HTTP/1.1 503 con code DB_DOWN (ya era asi: sin regresion)"""
))

story.append(PageBreak())

# ============ 5. TESTS ============
story.append(P("5. Validación con pruebas (sin PostgreSQL)", h1_style))
story.append(P(
    "En esta máquina no hay PostgreSQL: los endpoints responden 503 y eso es esperado. "
    "Lo que sí se puede (y debe) probar con pruebas unitarias en <font face='Courier'>tests/</font>:",
    body_style
))

story.append(P("5.1 Patrón: router con pool falso", h2_style))
story.append(C(
"""// tests/dashboard.test.mjs (node --test, sin dependencias nuevas)
import test from 'node:test'
import assert from 'node:assert/strict'
import { createComprasRouter } from '../server/routes/compras.js'

// Pool falso: devuelve filas por coincidencia de la consulta.
function poolFake(respuestas) {
  return { query: async (sql, params) => {
    const hit = respuestas.find(r => r.en.test(sql))
    if (!hit) throw new Error('SQL inesperado: ' + sql.slice(0, 60))
    return { rows: hit.rows, rowCount: 1 }
  } }
}

test('rangoAnterior: ultimo dia cae al ultimo del mes destino', async () => {
  const { rangoAnterior } = await import('../server/routes/compras.js')
  assert.deepEqual(rangoAnterior('2026-03-31', '2026-03-31'),
                   ['2026-02-28', '2026-02-28'])
})

test('dashboard responde las 4 claves con el pool falso', async () => {
  // montar createComprasRouter con getPool: () => poolFake([...])
  // y llamar la ruta con req/res simulados (o express + fetch en un puerto efimero)
})"""
))
story.append(B("<b>Prioridad de pruebas:</b> (1) <font face='Courier'>rangoAnterior</font> puro — reglas de clamp de la sección 2.3; (2) agregados con pool falso; (3) guardas 503/DB_DOWN con <font face='Courier'>getPool: () => null</font>; (4) la unificación de la Tarea B no cambia respuestas."))
story.append(B("Si se necesita HTTP real: <font face='Courier'>app.listen(0)</font> (puerto efímero) + <font face='Courier'>fetch</font> nativo — sin instalar supertest."))

story.append(P("5.2 Comandos de control", h2_style))
story.append(C(
"""npm run lint      # 0 errores (lo exige el CI)
npm test          # 166+ pruebas en verde
npm run build     # bundle del front OK
node --check server/index.js
node --check server/routes/compras.js"""
))

# ============ 6. ORDEN ============
story.append(P("6. Orden de implementación sugerido", h1_style))
orden = [
    [P("<b>#</b>", table_header), P("<b>Tarea</b>", table_header), P("<b>Esfuerzo</b>", table_header), P("<b>Por qué este orden</b>", table_header)],
    [P("A", table_cell), P("Endpoint Dashboard", table_cell), P("Media", table_cell), P("Desbloquea el frontend; contrato cerrado en el PDF detallado", table_cell)],
    [P("C", table_cell), P("Unificar respuestas DB_DOWN (503)", table_cell), P("Baja", table_cell), P("Cambio pequeño y autocontenido; deja la base para B", table_cell)],
    [P("B", table_cell), P("Centralizar upserts + guardas", table_cell), P("Alta", table_cell), P("Refactor; hacerlo con pruebas ya puestas (A y C verdes)", table_cell)],
    [P("D", table_cell), P("Pruebas de sección 5", table_cell), P("Media", table_cell), P("Acompaña a cada tarea, no al final", table_cell)],
]
story.append(make_table(orden, [0.9*cm, 5.2*cm, 2.2*cm, 8.7*cm], header_color='#1a56db'))

story.append(Spacer(1, 0.4*cm))
story.append(P("6.1 Criterios de aceptación globales", h2_style))
for c in [
    "npm run lint, npm test y npm run build en verde; CI de GitHub en verde tras el push.",
    "GET /api/compras/documentos/dashboard cumple el contrato de la sección 2 (10 criterios del PDF detallado).",
    "GET /compras/documentos/resumen sigue respondiendo igual (regresión).",
    "Toda respuesta de «BD caída» es 503 + code DB_DOWN (sección 4.1) y las vistas siguen mostrando su aviso.",
    "server/index.js pierde los 18 bloques duplicados y las 7 upsert pasan por el helper, sin cambio de comportamiento.",
    "Sin migraciones nuevas y sin tocar el frontend (salvo lo acordado).",
]:
    story.append(B(f"☐ {c}"))

story.append(Spacer(1, 0.4*cm))
story.append(P("6.2 Fuera de alcance (para no confundir)", h2_style))
story.append(B("<b>Módulo Ventas:</b> requiere definir el flujo con el cliente antes de codificar."))
story.append(B("<b>Retenciones a trabajadores:</b> pendiente de definición funcional (existe la ruta en el menú, no el diseño)."))
story.append(B("<b>SENIAT en vivo:</b> la red local recibe 403 del WAF del SENIAT; la lógica está cubierta con 19 pruebas unitarias."))
story.append(B("<b>xlsx desde CDN / postinstall anidado:</b> deuda técnica de configuración, no bloquea estas tareas."))

doc.build(story, onFirstPage=footer, onLaterPages=footer)
print("Especificacion generada: ESPECIFICACION-BACKEND.pdf")
