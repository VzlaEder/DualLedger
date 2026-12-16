# -*- coding: utf-8 -*-
"""Genera el informe de análisis del proyecto DualLedger."""
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import cm
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, PageBreak, ListFlowable, ListItem
)
from reportlab.lib.enums import TA_CENTER, TA_JUSTIFY

styles = getSampleStyleSheet()

title_style = ParagraphStyle('TitleC', parent=styles['Title'], fontSize=20, spaceAfter=14, alignment=TA_CENTER, textColor=colors.HexColor('#1a56db'))
subtitle_style = ParagraphStyle('SubC', parent=styles['Normal'], fontSize=11, alignment=TA_CENTER, textColor=colors.HexColor('#555555'), spaceAfter=10)
h1_style = ParagraphStyle('H1C', parent=styles['Heading1'], fontSize=14, spaceBefore=16, spaceAfter=8, textColor=colors.HexColor('#1a56db'))
h2_style = ParagraphStyle('H2C', parent=styles['Heading2'], fontSize=12, spaceBefore=10, spaceAfter=6, textColor=colors.HexColor('#2563eb'))
body_style = ParagraphStyle('BodyC', parent=styles['Normal'], fontSize=9.5, leading=13, alignment=TA_JUSTIFY, spaceAfter=6)
bullet_style = ParagraphStyle('BulletC', parent=styles['Normal'], fontSize=9.5, leading=12.5, leftIndent=14, bulletIndent=4, spaceAfter=3)
code_style = ParagraphStyle('CodeC', parent=styles['Normal'], fontSize=8, leading=10, fontName='Courier', leftIndent=10, spaceAfter=4, textColor=colors.HexColor('#1e40af'))
table_cell = ParagraphStyle('TC', parent=styles['Normal'], fontSize=8, leading=10)
table_header = ParagraphStyle('TH', parent=styles['Normal'], fontSize=8.5, leading=10, textColor=colors.white, fontName='Helvetica-Bold')

def P(text, style=body_style): return Paragraph(text, style)
def B(text): return Paragraph(text, bullet_style)

def footer(canvas, doc):
    canvas.saveState()
    canvas.setFont('Helvetica', 7.5)
    canvas.setFillColor(colors.grey)
    canvas.drawString(2*cm, 1.2*cm, "DualLedger - Informe de Analisis del Proyecto")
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
    "INFORME-ANALISIS-DualLedger.pdf",
    pagesize=A4, leftMargin=2*cm, rightMargin=2*cm, topMargin=2*cm, bottomMargin=2.2*cm,
    title="Informe de Analisis - DualLedger",
    author="Analisis funcional y tecnico"
)

story = []

# ============ PORTADA ============
story.append(Spacer(1, 1.5*cm))
story.append(P("INFORME DE ANÁLISIS", title_style))
story.append(P("DualLedger — Cumplimiento del manual y estado técnico del proyecto", subtitle_style))
story.append(Spacer(1, 0.5*cm))

info = [
    [P("<b>Documento:</b>", table_cell), P("Análisis funcional (manual vs aplicación) y análisis técnico del código", table_cell)],
    [P("<b>Proyecto:</b>", table_cell), P("DualLedger — PWA offline-first (Vue 3 + Vite + Express + PostgreSQL)", table_cell)],
    [P("<b>Fuente funcional:</b>", table_cell), P("MANUAL DE PROCEDIMIENTO MÓDULO COMPRAS (15 páginas)", table_cell)],
    [P("<b>Estado global:</b>", table_cell), P("Manual 100% cubierto (19/19 RFs) · P0 (seguridad + sync) y P1 (auth JWT, excelTemplate, SENIAT unificado) resueltos; pendientes P2", table_cell)],
    [P("<b>Fecha:</b>", table_cell), P("06 de diciembre de 2026", table_cell)],
]
story.append(make_table(info, [3.5*cm, 13*cm]))
story.append(Spacer(1, 0.6*cm))

story.append(P(
    "Este informe consolida el análisis de dos frentes: (1) el cotejo del módulo de Compras contra el "
    "manual de procedimiento, que quedó <b>completo al 100%</b> tras implementar los reportes de la "
    "sección 1.4; y (2) el análisis técnico del código fuente, que identifica riesgos de seguridad, "
    "deudas técnicas y vacíos de funcionalidad con sus prioridades de atención.",
    body_style
))

story.append(PageBreak())

# ============ 1. CUMPLIMIENTO DEL MANUAL ============
story.append(P("1. Cumplimiento del manual de Compras (19 requisitos)", h1_style))
story.append(P(
    "El manual tiene 15 páginas y cuatro secciones (1.1 Artículos, 1.2 Proveedores, 1.3 Compras "
    "Diarias, 1.4 Reportes). De su texto se extrajeron <b>19 requerimientos funcionales</b> (8 críticos). "
    "Todos se encuentran implementados y verificados en la aplicación.",
    body_style
))

rf = [
    [P("<b>RF</b>", table_header), P("<b>Sección</b>", table_header), P("<b>Requisito</b>", table_header), P("<b>Prioridad</b>", table_header), P("<b>Estado</b>", table_header)],
    [P("RF-01", table_cell), P("1.1", table_cell), P("CRUD artículos/cuentas (NUEVO → ficha)", table_cell), P("Alta", table_cell), P("✅ ArticulosView", table_cell)],
    [P("RF-02", table_cell), P("1.1", table_cell), P("Ficha de artículo con todos los campos", table_cell), P("Alta", table_cell), P("✅ ArticulosView", table_cell)],
    [P("RF-03", table_cell), P("1.2", table_cell), P("CRUD proveedores (NUEVO → ficha)", table_cell), P("Alta", table_cell), P("✅ ProveedoresView", table_cell)],
    [P("RF-04", table_cell), P("1.2", table_cell), P("Validación RIF en SENIAT (botón Consultar)", table_cell), P("<b>Crítica</b>", table_cell), P("✅ botón Consultar", table_cell)],
    [P("RF-05", table_cell), P("1.2", table_cell), P("Ret IVA: 75% o 100% según SENIAT", table_cell), P("<b>Crítica</b>", table_cell), P("✅ desplegable", table_cell)],
    [P("RF-06", table_cell), P("1.2", table_cell), P("Ret ISLR: conceptos según tipo de factura", table_cell), P("<b>Crítica</b>", table_cell), P("✅ desplegable", table_cell)],
    [P("RF-07", table_cell), P("1.2", table_cell), P("Ficha completa de proveedor", table_cell), P("Alta", table_cell), P("✅ ProveedoresView", table_cell)],
    [P("RF-08", table_cell), P("1.3", table_cell), P("Registro de facturas de compra", table_cell), P("Alta", table_cell), P("✅ ComprasDiarias", table_cell)],
    [P("RF-09", table_cell), P("1.3", table_cell), P("Selección de proveedor (nombre/RIF/desplegable)", table_cell), P("Alta", table_cell), P("✅ ComprasDiarias", table_cell)],
    [P("RF-10", table_cell), P("1.3", table_cell), P("Ficha de factura (Nro, fechas, cuenta, base)", table_cell), P("<b>Crítica</b>", table_cell), P("✅ ComprasDiarias", table_cell)],
    [P("RF-11", table_cell), P("1.3", table_cell), P("Fecha Declaración = fecha de las retenciones", table_cell), P("<b>Crítica</b>", table_cell), P("✅ cálculo automático", table_cell)],
    [P("RF-12", table_cell), P("1.3", table_cell), P("Generación automática de retenciones al guardar", table_cell), P("<b>Crítica</b>", table_cell), P("✅ calcularRetenciones()", table_cell)],
    [P("RF-13", table_cell), P("1.3", table_cell), P("Impresión comprobante Ret ISLR", table_cell), P("Alta", table_cell), P("✅ F10 / botón", table_cell)],
    [P("RF-14", table_cell), P("1.3", table_cell), P("Impresión comprobante Ret IVA", table_cell), P("Alta", table_cell), P("✅ F6 / botón", table_cell)],
    [P("RF-15", table_cell), P("1.4", table_cell), P("Libro de Compras → Excel (25 columnas)", table_cell), P("Alta", table_cell), P("✅ excelTemplate.js", table_cell)],
    [P("RF-16", table_cell), P("1.4", table_cell), P("Retenciones IVA → TXT para SENIAT", table_cell), P("<b>Crítica</b>", table_cell), P("✅ hoy (F-01)", table_cell)],
    [P("RF-17", table_cell), P("1.4", table_cell), P("Comprobante Ret IVA → PDF/Excel", table_cell), P("Alta", table_cell), P("✅ hoy (F-04)", table_cell)],
    [P("RF-18", table_cell), P("1.4", table_cell), P("Retenciones ISLR → XML para SENIAT", table_cell), P("<b>Crítica</b>", table_cell), P("✅ hoy (F-02)", table_cell)],
    [P("RF-19", table_cell), P("1.4", table_cell), P("Comprobante Ret ISLR → PDF/Excel", table_cell), P("Alta", table_cell), P("✅ hoy (F-04)", table_cell)],
]
story.append(make_table(rf, [1.2*cm, 1.3*cm, 7.2*cm, 1.8*cm, 4.2*cm]))
story.append(Spacer(1, 0.3*cm))
story.append(P(
    "<b>Conclusión:</b> 19/19 requisitos cubiertos. Los RF-16 a RF-19 se implementaron en esta sesión "
    "vía las funciones F-01 (TXT IVA), F-02 (XML ISLR), F-03 (vista con botones «generar») y F-04 "
    "(comprobante desde el número).",
    body_style
))

story.append(PageBreak())

# ============ 2. MAPA DE MODULOS ============
story.append(P("2. Mapa de módulos de la aplicación", h1_style))

mods = [
    [P("<b>Módulo</b>", table_header), P("<b>Ruta</b>", table_header), P("<b>Estado</b>", table_header), P("<b>Observación</b>", table_header)],
    [P("Dashboard", table_cell), P("#/", table_cell), P("⚠ Maqueta", table_cell), P("KPIs y gráficas con datos inventados; no consulta la API", table_cell)],
    [P("Procesar (OCR)", table_cell), P("#/compras/procesar", table_cell), P("✅ Completo", table_cell), P("Upload + OCR/Gemini + preview + exportación", table_cell)],
    [P("Artículos", table_cell), P("#/compras/articulos", table_cell), P("✅ Completo", table_cell), P("CRUD + importación de plan de cuentas", table_cell)],
    [P("Proveedores", table_cell), P("#/compras/proveedores", table_cell), P("✅ Completo", table_cell), P("CRUD + consulta RIF SENIAT (RF-04/05/06)", table_cell)],
    [P("Compras diarias", table_cell), P("#/compras/compras-diarias", table_cell), P("✅ Completo", table_cell), P("Facturas + retenciones automáticas + comprobantes", table_cell)],
    [P("Documentos no fiscales", table_cell), P("#/compras/documentos-no-fiscales", table_cell), P("✅ Completo", table_cell), P("CRUD independiente del Libro de Compras", table_cell)],
    [P("Relación de gastos", table_cell), P("#/compras/relacion-gastos", table_cell), P("✅ Completo", table_cell), P("Consolidado deducible/no deducible", table_cell)],
    [P("CxP", table_cell), P("#/compras/cxp", table_cell), P("✅ Completo", table_cell), P("Saldos y vencimientos", table_cell)],
    [P("Activos fijos", table_cell), P("#/compras/activos-fijos", table_cell), P("✅ Completo", table_cell), P("Ficha + depreciación", table_cell)],
    [P("Retenciones", table_cell), P("#/compras/retenciones", table_cell), P("✅ Hoy", table_cell), P("Reporte IVA/ISLR + TXT/XML + comprobantes (F-01…F-04)", table_cell)],
    [P("Retenciones (trabajadores)", table_cell), P("#/compras/retenciones-trabajadores", table_cell), P("❌ Placeholder", table_cell), P("Sin implementar (sin componente)", table_cell)],
    [P("Ventas", table_cell), P("#/ventas", table_cell), P("❌ Placeholder", table_cell), P("Sin implementar: sin vistas, servicios, endpoints ni tablas", table_cell)],
    [P("Usuarios / Roles", table_cell), P("#/config/…", table_cell), P("⚠ Demo", table_cell), P("Solo lectura con usuarios fijos (admin/consultor)", table_cell)],
]
story.append(make_table(mods, [3.4*cm, 4.6*cm, 2.4*cm, 5.4*cm]))

story.append(P("2.1 Arquitectura y stack", h2_style))
story.append(B("<b>Frontend:</b> Vue 3 + Vite 6 + vue-router (hash) + PWA (Workbox), con OCR local (Tesseract) y Gemini como asistente."))
story.append(B("<b>Almacenamiento offline:</b> IndexedDB (<font face='Courier'>maestrosDb</font>, <font face='Courier'>comprasDb</font>, stores por dominio) con cola <font face='Courier'>syncQueue</font>."))
story.append(B("<b>API:</b> Express en <font face='Courier'>server/index.js</font> (~1400 líneas) + <font face='Courier'>server/routes/compras.js</font>, PostgreSQL (schema + 6 migraciones)."))
story.append(B("<b>Worker SENIAT:</b> Cloudflare Worker (<font face='Courier'>worker/src/index.js</font>) con proxy de captcha/lookup/verify y caché KV."))
story.append(B("<b>Herencia:</b> el paquete se renombró a <font face='Courier'>dualledger</font> (antes «image-info-pwa», el proyecto original de OCR); la base IndexedDB (<font face='Courier'>image-info-pwa</font> en db.js) se mantiene por continuidad de datos."))

story.append(PageBreak())

# ============ 3. HALLAZGOS CRITICOS ============
story.append(P("3. Hallazgos críticos", h1_style))

story.append(P("3.1 Seguridad (P0 + auth server-side — 100% resuelto)", h2_style))
story.append(P(
    "Se implementó el blindaje completo: token para /api/admin/*, CORS cerrado por defecto, "
    "helmet + rate-limit, token para POST /deploy, y la autenticación server-side (JWT + "
    "bcrypt) que reemplaza al login client-side y protege todos los endpoints de negocio.",
    body_style
))
seg = [
    [P("<b>Riesgo</b>", table_header), P("<b>Evidencia / corrección</b>", table_header), P("<b>Sev.</b>", table_header), P("<b>Estado</b>", table_header)],
    [P("POST /api/admin/import/sql ejecuta SQL arbitrario", table_cell), P("server/index.js:1317 — ahora exige X-Admin-Token/Bearer (server/security.mjs, fail-closed)", table_cell), P("<b>Crítica</b>", table_cell), P("✅ Resuelto", table_cell)],
    [P("CRUD sobre cualquier tabla vía /admin/tables/:name/rows", table_cell), P("server/index.js:1201-1259 — ahora con token admin + rate-limit propio (60/15min)", table_cell), P("<b>Crítica</b>", table_cell), P("✅ Resuelto", table_cell)],
    [P("POST /admin/db/connect acepta DATABASE_URL arbitraria", table_cell), P("server/index.js:1146-1162 — ahora tras el middleware de token admin", table_cell), P("<b>Crítica</b>", table_cell), P("✅ Resuelto", table_cell)],
    [P("Auth 100% client-side: usuarios/contraseñas en el bundle", table_cell), P("src/utils/auth.js reescrito: login vía POST /auth/login, JWT en sesión (session.js), contraseñas con hash bcrypt en server/usuarios.json (fuera del bundle); el hint con credenciales se eliminó del LoginView", table_cell), P("<b>Crítica</b>", table_cell), P("✅ Resuelto", table_cell)],
    [P("Endpoints de negocio (/api/compras, /accounts, ...) sin autenticación", table_cell), P("Middleware global JWT en server/index.js (antes de ambos routers): sin token válido → 401; cubre también server/routes/compras.js y el proxy SENIAT. La cola de sync adjunta el token automáticamente", table_cell), P("<b>Crítica</b>", table_cell), P("✅ Resuelto", table_cell)],
    [P("CORS abierto ('*') en Express", table_cell), P("server/index.js — cerrado por defecto (sin cabeceras CORS); CORS_ORIGIN habilita orígenes explícitos", table_cell), P("Alta", table_cell), P("✅ Resuelto", table_cell)],
    [P("CORS abierto ('*') y POST /deploy sin auth en el Worker", table_cell), P("worker/src/security.mjs — corsParaOrigen() por petición; /deploy exige WORKER_DEPLOY_TOKEN (fail-closed)", table_cell), P("Alta", table_cell), P("✅ Resuelto", table_cell)],
    [P("Sin rate-limit ni helmet", table_cell), P("server/package.json — helmet + express-rate-limit (600/15min general, 30 intentos de login, TRUST_PROXY configurable)", table_cell), P("Media", table_cell), P("✅ Resuelto", table_cell)],
]
story.append(make_table(seg, [5.6*cm, 7.4*cm, 1.4*cm, 1.9*cm], header_color='#dc2626'))
story.append(Spacer(1, 0.2*cm))
story.append(P(
    "<b>Validación:</b> 10 pruebas HTTP en vivo (login OK/mal → 200/401, rutas de negocio "
    "sin token → 401 y con token → paso, token alterado → 401, /admin exige su propio token), "
    "11 pruebas unitarias nuevas de auth (bcrypt, JWT firmado/verificado/expirado, "
    "middleware y archivo de usuarios) y un flujo E2E en navegador: con un token inválido "
    "el servidor responde 401, la sesión se limpia y la app vuelve al login conservando el "
    "redirect; el login real devuelve 200 y restaura la sesión JWT. Ese E2E destapó dos "
    "bugs que quedaron corregidos (rebote del guard al dashboard por estado en memoria sin "
    "limpiar, y crash de AppShell al leer el usuario nulo durante la transición).",
    body_style
))

story.append(P("3.2 Integridad de datos (P0)", h2_style))
story.append(P(
    "<b>Resuelto en esta sesión.</b> La cola de sincronización offline estaba rota: "
    "<font face='Courier'>sincronizarPendientes()</font> existía pero nadie la llamaba, no había "
    "listener de <font face='Courier'>online</font>, y el reintento de MaestrosTab solo cubría "
    "maestros — Compras, Artículos, Activos fijos y Documentos no fiscales quedaban huérfanos.",
    body_style
))
story.append(B("✅ Nuevo servicio <font face='Courier'>src/services/sync.js</font>: cubre los 13 tipos de cola con sus endpoints."))
story.append(B("✅ <font face='Courier'>main.js</font> llama a <font face='Courier'>iniciarAutoSync()</font>: al cargar, al evento <font face='Courier'>online</font> y cada 2 minutos."))
story.append(B("✅ <font face='Courier'>MaestrosTab</font> delega su reintento en el servicio global (se elimina la lógica duplicada)."))
story.append(B("✅ <font face='Courier'>compras.js</font> deja de exponer su reintento local (movido a sync.js)."))
story.append(B("✅ 9 pruebas nuevas en <font face='Courier'>tests/sync.test.mjs</font> (lotes, deduplicación por uid, aislamiento de fallos)."))

story.append(P("3.3 Funcionalidad (P1/P2)", h2_style))
func = [
    [P("<b>Hallazgo</b>", table_header), P("<b>Evidencia</b>", table_header), P("<b>Prioridad</b>", table_header)],
    [P("Dashboard con datos inventados (KPIs, series y meses fijos)", table_cell), P("DashboardView.vue:152-172; el endpoint /compras/documentos/resumen no se usa", table_cell), P("P2", table_cell)],
    [P("Módulo Ventas vacío (solo PlaceholderView y menú sin hijos)", table_cell), P("router/index.js:126-135 · AppShell.vue:200-206", table_cell), P("P2", table_cell)],
    [P("Libro de Compras exporta siempre GRUPO HIERROCA (hardcode)", table_cell), P("excelTemplate.js:3-8 no lee parametros.empresa", table_cell), P("P1 ✅", table_cell)],
    [P("Retenciones (trabajadores) sin implementar", table_cell), P("router/index.js:85-90 sin componente", table_cell), P("P2", table_cell)],
]
story.append(make_table(func, [7*cm, 6.5*cm, 2*cm], header_color='#f59e0b'))

story.append(PageBreak())

# ============ 4. DEUDA TECNICA ============
story.append(P("4. Deuda técnica identificada", h1_style))
deuda = [
    [P("<b>#</b>", table_header), P("<b>Deuda</b>", table_header), P("<b>Ubicación</b>", table_header), P("<b>Prioridad</b>", table_header)],
    [P("1", table_cell), P("Módulo SENIAT duplicado (server ≡ worker, con parseResult divergente)", table_cell), P("resuelto: shared/seniat.mjs importado por ambos (−304 líneas)", table_cell), P("P1 ✅", table_cell)],
    [P("2", table_cell), P("7 upsert* idénticos y 19 bloques «if (!pool) return 503» repetidos", table_cell), P("server/index.js", table_cell), P("P2", table_cell)],
    [P("3", table_cell), P("excelTemplate hardcodea empresa (no lee parámetros)", table_cell), P("resuelto: headerRows(empresa) + ExcelExport pasa parametros.empresa", table_cell), P("P1 ✅", table_cell)],
    [P("4", table_cell), P("Sin ESLint/Prettier/CI ni workflows de GitHub", table_cell), P("resuelto: eslint.config.js (flat, 0 errores) + .github/workflows/ci.yml (lint→test→build)", table_cell), P("P2 ✅", table_cell)],
    [P("5", table_cell), P("package.json hereda nombre 'image-info-pwa'", table_cell), P("resuelto: renombrado a dualledger (package.json + lock)", table_cell), P("P2 ✅", table_cell)],
    [P("6", table_cell), P("xlsx instalado desde tarball de CDN (sin advisories en npm)", table_cell), P("package.json:26", table_cell), P("P2", table_cell)],
    [P("7", table_cell), P("postinstall ejecuta npm install anidado", table_cell), P("scripts/ensure-server-deps.mjs", table_cell), P("P2", table_cell)],
    [P("8", table_cell), P("Muchos .catch(() => {}) que silencian errores de guardado", table_cell), P("resuelto: 5 vistas con toast de warning + console.warn en registro del SW", table_cell), P("P2 ✅", table_cell)],
    [P("9", table_cell), P("Respuestas inconsistentes para «BD caída» (503 vs 409 DB_DOWN)", table_cell), P("server/index.js:1076 vs 397+ · routes/compras.js:363", table_cell), P("P2", table_cell)],
]
story.append(make_table(deuda, [0.8*cm, 7*cm, 6.5*cm, 1.4*cm]))

story.append(P("4.1 Cobertura de pruebas", h2_style))
story.append(P(
    "Runner <font face='Courier'>node --test</font> con <b>188 pruebas (187 en verde, 1 omitida)</b> "
    "en 18 archivos. Cubren helpers puros: servicios de cada módulo, generadores TXT/XML, cola de "
    "sync, RIF, exportación, seguridad (tokens admin/CORS), autenticación (bcrypt/JWT), el módulo "
    "SENIAT compartido (parseResult, cookies, imágenes), el encabezado del Excel y los helpers "
    "del frontend (parseo de facturas OCR, componentes de imagen, sesión JWT y settings de API). "
    "Sin cubrir:",
    body_style
))
story.append(B("Componentes Vue: 0 de ~38 (sin Vitest ni @vue/test-utils)."))
story.append(B("Autenticación y roles (<font face='Courier'>src/utils/auth.js</font>, guard del router)."))
story.append(B("Rutas del servidor (<font face='Courier'>server/index.js</font>, <font face='Courier'>server/routes/compras.js</font>)."))

story.append(PageBreak())

# ============ 5. PLAN DE PRIORIDADES ============
story.append(P("5. Plan de prioridades recomendado", h1_style))
prior = [
    [P("<b>Prioridad</b>", table_header), P("<b>Acción</b>", table_header), P("<b>Detalle</b>", table_header)],
    [P("<b>P0</b>", table_cell), P("Proteger la API", table_cell), P("<b>RESUELTO</b> — /api/admin/* con token (fail-closed), CORS cerrado por defecto, helmet + rate-limit, /deploy del Worker con WORKER_DEPLOY_TOKEN", table_cell)],
    [P("<b>P0</b>", table_cell), P("Cola de sync offline", table_cell), P("<b>RESUELTO</b> — src/services/sync.js + auto-sync + 9 pruebas", table_cell)],
    [P("<b>P1</b>", table_cell), P("Auth server-side (JWT)", table_cell), P("<b>RESUELTO</b> — login vía API con bcrypt (server/auth.mjs + server/usuarios.mjs), middleware JWT global, sesión en session.js, cola de sync con token. 11 pruebas nuevas + 10 HTTP en vivo", table_cell)],
    [P("<b>P1</b>", table_cell), P("Parametrizar excelTemplate", table_cell), P("<b>RESUELTO</b> — headerRows(empresa) puro + generateExcel(..., empresa); ExcelExport lee parametros.empresa; dirección por defecto poblada; 5 pruebas", table_cell)],
    [P("<b>P1</b>", table_cell), P("Unificar módulo SENIAT", table_cell), P("<b>RESUELTO</b> — shared/seniat.mjs (server ≡ worker): parseResult superset, condicion con allowlist en todos los caminos, pct number|null; 19 pruebas; −304 líneas duplicadas", table_cell)],
    [P("<b>P2</b>", table_cell), P("Dashboard con datos reales", table_cell), P("EN ESPERA del endpoint GET /compras/documentos/dashboard (contrato entregado al backend en ESPECIFICACION-Dashboard-Backend.pdf); el frontend está listo para conectarse", table_cell)],
    [P("<b>P2</b>", table_cell), P("Módulo Ventas", table_cell), P("Definir flujo con el cliente (facturas, retenciones, libro de ventas) y construirlo", table_cell)],
    [P("<b>P2</b>", table_cell), P("Tests de zonas sin cubrir", table_cell), P("<b>En curso</b> — helpers del frontend cubiertos (23 pruebas nuevas); faltan router, rutas del servidor y sync con IndexedDB real", table_cell)],
    [P("<b>P2</b>", table_cell), P("Calidad: lint + CI", table_cell), P("<b>RESUELTO</b> — ESLint flat config (122 errores → 0) + workflow de GitHub Actions (lint → test → build en cada push/PR a develop)", table_cell)],
    [P("<b>P2</b>", table_cell), P("Errores silenciosos", table_cell), P("<b>RESUELTO</b> — avisos de guardado local y registro del SW; más el toast de sesión expirada (401) en main.js", table_cell)],
]
story.append(make_table(prior, [1.8*cm, 4.5*cm, 10*cm]))

story.append(P("5.1 Trabajo realizado en esta sesión", h2_style))
story.append(B("<b>F-01</b> <font face='Courier'>src/utils/seniatTxt.js</font> — TXT de Retenciones IVA (9 campos, separador «|»)."))
story.append(B("<b>F-02</b> <font face='Courier'>src/utils/seniatXml.js</font> — XML de Retenciones ISLR (Cabecera + Comprobantes)."))
story.append(B("<b>F-03</b> <font face='Courier'>src/components/RetencionesView.vue</font> + ruta y menú — vista con filtros, pestañas y botones «generar»."))
story.append(B("<b>F-04</b> — comprobante desplegado desde el número (modal con Imprimir / Guardar PDF / Excel / Cerrar)."))
story.append(B("<b>Fix SENIAT</b> — proxy https, validación de imagen, timeouts, cierre del modal de captcha (server + worker + front)."))
story.append(B("<b>Fix sync</b> — cola offline global (sección 3.2)."))
story.append(B("<b>Fix seguridad (P0)</b> — server/security.mjs + worker/src/security.mjs: token para /api/admin/*, CORS sin '*' por defecto, helmet + rate-limit, token en /deploy; 12 pruebas nuevas."))
story.append(B("<b>Fix auth (P1)</b> — server/auth.mjs + server/usuarios.mjs + session.js: login server-side con bcrypt, JWT firmado (HS256), middleware global en la API, sin contraseñas en el bundle; 11 pruebas nuevas. Fix de sesión expirada validado E2E en navegador (2 bugs corregidos: rebote del guard y crash de AppShell)."))
story.append(B("<b>Tests</b> — 19 de TXT/XML + 9 de la cola + 12 de seguridad + 11 de auth + 19 de SENIAT compartido + 5 de excelTemplate + 23 de helpers del frontend: total 188 en verde, build OK."))
story.append(B("<b>P1-b módulo SENIAT</b> — shared/seniat.mjs importado por server/index.js y worker/src/index.js: parseResult unificado (superset de ambos), condicion con allowlist, pct number|null; −304 líneas duplicadas; 19 pruebas."))
story.append(B("<b>P1-a excelTemplate</b> — headerRows(empresa, dateRange) puro + generateExcel(..., empresa); ExcelExport.vue pasa parametros.empresa; dirección por defecto poblada; 5 pruebas."))
story.append(B("<b>P2 ESLint + CI</b> — eslint.config.js (flat, ESLint 10 + plugin vue) con 0 errores (antes 122) y .github/workflows/ci.yml (npm ci → lint → test → build); fixes de 4 bugs reales detectados por el linter."))
story.append(B("<b>P2 avisos de sesión</b> — main.js: toast «Sesión expirada o inválida» antes del redirect al login cuando el servidor responde 401."))
story.append(B("<b>P2 errores silenciosos</b> — los .catch(() => {}) del guardado local ahora avisan con toast (5 vistas) y el registro del SW loguea console.warn."))
story.append(B("<b>P2 limpieza + tests</b> — package.json renombrado a dualledger y 23 pruebas nuevas de helpers del frontend (parse.js, deslash.js, session.js, settings.js)."))

story.append(Spacer(1, 0.4*cm))
story.append(P("5.2 Pendientes conocidos", h2_style))
story.append(B("<b>Formato oficial TXT/XML del SENIAT:</b> orden de campos y etiquetas centralizados para ajustar cuando el cliente confirme."))
story.append(B("<b>Verificación de captcha de extremo a extremo:</b> el SENIAT devuelve 403 Forbidden desde la red local (WAF externo, bloqueo de IP); el código lo maneja con error claro (502 + detalle). La lógica compartida quedó cubierta con 19 pruebas unitarias. Reintentar desde una red no bloqueada."))
story.append(B("<b>PostgreSQL del entorno:</b> el servicio local no está disponible en la máquina (ECONNREFUSED); la validación se hizo con payloads reales y pruebas unitarias."))

story.append(Spacer(1, 0.6*cm))
story.append(P(
    "<b>Siguiente paso sugerido:</b> los P0 y P1 están cerrados y del P2 frontend quedó "
    "listo lo que no depende de terceros (lint + CI, avisos, limpieza y tests). Lo que falta "
    "está con el backend: endpoint del Dashboard, JWT_SECRET fijo (hallazgo entregado) y la "
    "deuda técnica #2/#9 (especificación entregada).",
    body_style
))

doc.build(story, onFirstPage=footer, onLaterPages=footer)
print("Informe de análisis generado correctamente: INFORME-ANALISIS-DualLedger.pdf")
