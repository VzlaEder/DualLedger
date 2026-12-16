# -*- coding: utf-8 -*-
"""Genera el PDF del hallazgo JWT_SECRET para el backend."""
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import cm
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, Preformatted,
    PageBreak
)
from reportlab.lib.enums import TA_CENTER, TA_JUSTIFY

styles = getSampleStyleSheet()

title_style = ParagraphStyle('TitleC', parent=styles['Title'], fontSize=18, spaceAfter=10, alignment=TA_CENTER, textColor=colors.HexColor('#1a56db'))
subtitle_style = ParagraphStyle('SubC', parent=styles['Normal'], fontSize=11, alignment=TA_CENTER, textColor=colors.HexColor('#555555'), spaceAfter=10)
h1_style = ParagraphStyle('H1C', parent=styles['Heading1'], fontSize=13.5, spaceBefore=13, spaceAfter=6, textColor=colors.HexColor('#1a56db'))
h2_style = ParagraphStyle('H2C', parent=styles['Heading2'], fontSize=11, spaceBefore=8, spaceAfter=4, textColor=colors.HexColor('#2563eb'))
body_style = ParagraphStyle('BodyC', parent=styles['Normal'], fontSize=9.5, leading=13, alignment=TA_JUSTIFY, spaceAfter=6)
bullet_style = ParagraphStyle('BulletC', parent=styles['Normal'], fontSize=9.5, leading=12.5, leftIndent=14, bulletIndent=4, spaceAfter=3)
code_style = ParagraphStyle('CodeC', parent=styles['Code'], fontSize=7.6, leading=9.8, fontName='Courier', leftIndent=6, spaceBefore=4, spaceAfter=6, textColor=colors.HexColor('#1e3a8a'), backColor=colors.HexColor('#f1f5f9'), borderPadding=6)
table_cell = ParagraphStyle('TC', parent=styles['Normal'], fontSize=8, leading=10)
table_header = ParagraphStyle('TH', parent=styles['Normal'], fontSize=8.5, leading=10, textColor=colors.white, fontName='Helvetica-Bold')

def P(text, style=body_style): return Paragraph(text, style)
def B(text): return Paragraph(text, bullet_style)
def C(text): return Preformatted(text, code_style)

def footer(canvas, doc):
    canvas.saveState()
    canvas.setFont('Helvetica', 7.5)
    canvas.setFillColor(colors.grey)
    canvas.drawString(2*cm, 1.2*cm, "DualLedger - Hallazgo: JWT_SECRET no definido (Backend)")
    canvas.drawRightString(A4[0]-2*cm, 1.2*cm, f"Pagina {doc.page}")
    canvas.setStrokeColor(colors.HexColor('#dc2626'))
    canvas.setLineWidth(0.5)
    canvas.line(2*cm, 1.6*cm, A4[0]-2*cm, 1.6*cm)
    canvas.restoreState()

def make_table(data, col_widths, header_color='#1a56db', header_row=True):
    t = Table(data, colWidths=col_widths, repeatRows=1 if header_row else 0)
    estilo = [
        ('GRID', (0,0), (-1,-1), 0.4, colors.HexColor('#cbd5e1')),
        ('VALIGN', (0,0), (-1,-1), 'TOP'),
        ('LEFTPADDING', (0,0), (-1,-1), 5),
        ('RIGHTPADDING', (0,0), (-1,-1), 5),
        ('TOPPADDING', (0,0), (-1,-1), 4),
        ('BOTTOMPADDING', (0,0), (-1,-1), 4),
        ('ROWBACKGROUNDS', (0,0), (-1,-1), [colors.white, colors.HexColor('#f8fafc')]),
    ]
    if header_row:
        estilo.append(('BACKGROUND', (0,0), (-1,0), colors.HexColor(header_color)))
    t.setStyle(TableStyle(estilo))
    return t

doc = SimpleDocTemplate(
    "HALLAZGO-JWT-SECRET.pdf",
    pagesize=A4, leftMargin=2*cm, rightMargin=2*cm, topMargin=2*cm, bottomMargin=2.2*cm,
    title="Hallazgo - JWT_SECRET no definido",
    author="DualLedger - equipo de desarrollo"
)

story = []

# ============ PORTADA ============
story.append(Spacer(1, 1.0*cm))
story.append(P("HALLAZGO — ACCIÓN REQUERIDA", title_style))
story.append(P("JWT_SECRET no definido: cada reinicio del API invalida todas las sesiones", subtitle_style))
story.append(Spacer(1, 0.3*cm))

info = [
    [P("<b>Severidad:</b>", table_cell), P("<b>Alta</b> — en producción, cada deploy/reinicio cierra la sesión de todos los usuarios activos", table_cell)],
    [P("<b>Área:</b>", table_cell), P("Backend — configuración del servidor (server/index.js + .env)", table_cell)],
    [P("<b>Detectado por:</b>", table_cell), P("Frontend: usuario reportó «al entrar en Artículos me desloguea» (07/12/2026)", table_cell)],
    [P("<b>Estado:</b>", table_cell), P("Pendiente en backend — el frontend ya avisa al usuario con un toast, pero la causa raíz es esta", table_cell)],
    [P("<b>Relacionado:</b>", table_cell), P("ESPECIFICACION-BACKEND.pdf (Tarea A-D) — este hallazgo es independiente y más urgente", table_cell)],
]
story.append(make_table(info, [3.4*cm, 13.6*cm], header_row=False))

# ============ 1. SINTOMA ============
story.append(P("1. Síntoma reportado", h1_style))
story.append(P(
    "Al navegar a una vista (se reportó con <font face='Courier'>/compras/articulos</font>), "
    "la aplicación <b>regresaba al login</b> sin mensaje. No era un bug de la vista: "
    "el servidor estaba devolviendo <b>401</b> en la primera petición de datos posterior a un "
    "reinicio del API.",
    body_style
))
story.append(P("Evidencia capturada (registro de red del navegador):", body_style))
story.append(C(
"""22:19:13  POST /api/auth/login              -> 200  (token emitido)
22:19:13  GET  /api/compras/documentos      -> 500  (BD caida; auth OK, NO desloguea)
22:19:13  ... el proceso del API se reinicia (node --watch) ...
22:19:18  GET  /api/articulos               -> 401  firma invalida -> logout"""
))
story.append(B("El <b>500</b> (PostgreSQL caído) <b>no</b> cierra sesión — solo el <b>401</b>."))
story.append(B("Por eso era intermitente: solo pasaba si el API se reiniciaba entre el login y la petición."))

story.append(P("2. Causa raíz", h1_style))
story.append(P(
    "El archivo <font face='Courier'>.env</font> <b>no define</b> "
    "<font face='Courier'>JWT_SECRET</font> "
    "(sí lo sugiere <font face='Courier'>server/.env.example:31</font>, pero vacío). Sin él, "
    "<font face='Courier'>resolverJwtSecret()</font> genera un <b>secreto aleatorio en cada arranque</b>:",
    body_style
))
story.append(C(
"""// server/auth.mjs:136
export function resolverJwtSecret(leerEnv = () => process.env.JWT_SECRET) {
  const configurado = String(leerEnv() || '').trim()
  if (configurado) return { secreto: configurado, generado: false }
  return { secreto: randomBytes(32).toString('hex'), generado: true }  // <-- cada arranque
}"""
))
story.append(B("El API corre bajo <font face='Courier'>node --watch server/index.js</font> (scripts/dev.mjs:96): <b>cualquier cambio en server/ lo reinicia</b>."))
story.append(B("El propio servidor lo avisa al arrancar: <font face='Courier'>[auth] JWT_SECRET no definido; se generó uno para este arranque</font> (server/index.js:92)."))
story.append(B("Al reiniciar: secreto nuevo → todos los JWT firmados antes quedan con <b>firma inválida</b> → 401 → el frontend limpia la sesión (api.js:37)."))

story.append(PageBreak())

# ============ 3. IMPACTO ============
story.append(P("3. Impacto", h1_style))
impacto = [
    [P("<b>Entorno</b>", table_header), P("<b>Qué pasa hoy</b>", table_header)],
    [P("Desarrollo (local)", table_cell), P("Logouts intermitentes al editar código (el --watch reinicia el API). Se veía como bug de la vista.", table_cell)],
    [P("<b>Producción</b>", table_cell), P("<b>Cada reinicio/deploy del servidor cierra TODAS las sesiones activas.</b> Sin aviso previo al usuario.", table_cell)],
    [P("Múltiples instancias", table_cell), P("Si algún día hay más de una réplica del API, ninguna aceptará los tokens de otra.", table_cell)],
]
story.append(make_table(impacto, [4.2*cm, 12.8*cm], header_color='#dc2626'))

# ============ 4. FIX ============
story.append(P("4. Corrección (backend)", h1_style))
story.append(P("4.1 Paso 1 — definir el secreto en .env", h2_style))
story.append(C(
"""# generar un valor una sola vez (PowerShell):
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"

# y agregarlo al archivo .env del entorno (NO se versiona):
JWT_SECRET=<el valor generado>"""
))
story.append(P("4.2 Paso 2 — verificar que el servidor lo usa", h2_style))
story.append(C(
"""# arrancar el API y confirmar que YA NO aparece el aviso:
#   [auth] JWT_SECRET no definido; se genero uno para este arranque   <- NO debe aparecer

# prueba de persistencia de sesion:
TOKEN=$(curl -s -X POST http://127.0.0.1:8787/api/auth/login \\
  -H "Content-Type: application/json" \\
  -d '{"username":"admin","password":"admin123"}' | jq -r .token)

# reiniciar el servidor (Ctrl+C y de nuevo, o guardar un archivo en server/)
# y reusar el MISMO token:
curl -i http://127.0.0.1:8787/api/articulos -H "Authorization: Bearer $TOKEN"
# ESPERADO: 200 o 500 (BD caida)   ANTES del fix: 401"""
))

story.append(P("4.3 Recomendación adicional (producción)", h2_style))
story.append(B("<font face='Courier'>ADMIN_TOKEN</font> tiene el mismo patrón (<font face='Courier'>resolverTokenAdmin</font>): definirlo también para que el token de administración no cambie en cada arranque."))
story.append(B("Documentar en <font face='Courier'>.env.example</font> el comando para generar el secreto (paso 4.1), no solo la línea vacía."))
story.append(B("Si se usa Docker/CI: inyectar <font face='Courier'>JWT_SECRET</font> como variable de entorno del entorno, nunca generar uno efímero en el entrypoint."))

story.append(Spacer(1, 0.3*cm))
story.append(P("5. Criterios de aceptación", h2_style))
for c in [
    "JWT_SECRET definido en el .env del entorno (y en la config de producción).",
    "Al arrancar NO aparece el aviso «JWT_SECRET no definido».",
    "Un token emitido antes de reiniciar el servidor sigue dando 200/500 después del reinicio (ya no 401).",
    "ADMIN_TOKEN definido igual (no cambia entre arranques).",
    "npm test en la raíz sigue en verde (166 pruebas).",
]:
    story.append(B(f"☐ {c}"))

story.append(Spacer(1, 0.3*cm))
story.append(P(
    "<b>Nota para el frontend (ya hecho):</b> en cuanto llega un 401, la app ahora muestra "
    "«Sesión expirada o inválida: vuelve a iniciar sesión» antes de redirigir al login "
    "(commit 3ef1d94). Esto hace visible el problema, pero <b>no lo sustituye</b>: la corrección "
    "de arriba es la que evita que las sesiones mueran al reiniciar.",
    body_style
))

doc.build(story, onFirstPage=footer, onLaterPages=footer)
print("Hallazgo generado: HALLAZGO-JWT-SECRET.pdf")
