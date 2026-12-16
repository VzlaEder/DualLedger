# -*- coding: utf-8 -*-
"""Genera el INFORME DE PRECIO de DualLedger (valoración + cotización)."""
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

title_style = ParagraphStyle('TitleC', parent=styles['Title'], fontSize=19, spaceAfter=8, alignment=TA_CENTER, textColor=colors.HexColor('#1a56db'))
subtitle_style = ParagraphStyle('SubC', parent=styles['Normal'], fontSize=11, alignment=TA_CENTER, textColor=colors.HexColor('#555555'), spaceAfter=10)
h1_style = ParagraphStyle('H1C', parent=styles['Heading1'], fontSize=13.5, spaceBefore=13, spaceAfter=6, textColor=colors.HexColor('#1a56db'))
h2_style = ParagraphStyle('H2C', parent=styles['Heading2'], fontSize=11, spaceBefore=8, spaceAfter=4, textColor=colors.HexColor('#2563eb'))
body_style = ParagraphStyle('BodyC', parent=styles['Normal'], fontSize=9.5, leading=13, alignment=TA_JUSTIFY, spaceAfter=6)
bullet_style = ParagraphStyle('BulletC', parent=styles['Normal'], fontSize=9.5, leading=12.5, leftIndent=14, bulletIndent=4, spaceAfter=3)
code_style = ParagraphStyle('CodeC', parent=styles['Code'], fontSize=7.6, leading=9.8, fontName='Courier', leftIndent=6, spaceBefore=4, spaceAfter=6, textColor=colors.HexColor('#1e3a8a'), backColor=colors.HexColor('#f1f5f9'), borderPadding=6)
table_cell = ParagraphStyle('TC', parent=styles['Normal'], fontSize=8, leading=10)
table_cell_big = ParagraphStyle('TCB', parent=styles['Normal'], fontSize=9, leading=12)
table_header = ParagraphStyle('TH', parent=styles['Normal'], fontSize=8.5, leading=10, textColor=colors.white, fontName='Helvetica-Bold')
rec_style = ParagraphStyle('REC', parent=styles['Normal'], fontSize=10.5, leading=14, alignment=TA_CENTER, textColor=colors.HexColor('#14532d'))

def P(text, style=body_style): return Paragraph(text, style)
def B(text): return Paragraph(text, bullet_style, bulletText='•')
def C(text): return Preformatted(text, code_style)

def footer(canvas, doc):
    canvas.saveState()
    canvas.setFont('Helvetica', 7.5)
    canvas.setFillColor(colors.grey)
    canvas.drawString(2*cm, 1.2*cm, "DualLedger - Informe de precio (confidencial)")
    canvas.drawRightString(A4[0]-2*cm, 1.2*cm, f"Pagina {doc.page}")
    canvas.setStrokeColor(colors.HexColor('#1a56db'))
    canvas.setLineWidth(0.5)
    canvas.line(2*cm, 1.6*cm, A4[0]-2*cm, 1.6*cm)
    canvas.restoreState()

def make_table(data, col_widths, header_color='#1a56db', header_row=True, font_size=8):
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
    "INFORME-PRECIO-DualLedger.pdf",
    pagesize=A4, leftMargin=2*cm, rightMargin=2*cm, topMargin=2*cm, bottomMargin=2.2*cm,
    title="Informe de precio - DualLedger",
    author="DualLedger - equipo de desarrollo"
)

story = []

# ============ PORTADA ============
story.append(Spacer(1, 0.8*cm))
story.append(P("INFORME DE PRECIO", title_style))
story.append(P("DualLedger — Libro de Compras · Valoración interna y cotización comercial", subtitle_style))
story.append(Spacer(1, 0.2*cm))

info = [
    [P("<b>Objetivo</b>", table_cell), P("Determinar el precio de venta de DualLedger, comparando <b>licencia única</b> y <b>suscripción</b>, partiendo del rango indicado (US$ 5.700 – 6.800) y con análisis propio de mercado.", table_cell)],
    [P("<b>Supuesto</b>", table_cell), P("La aplicación se considera <b>completa</b>: backend casi terminado, con el módulo de Compras íntegro y roles de usuario incluidos, más la versión móvil (PWA).", table_cell)],
    [P("<b>Uso</b>", table_cell), P("Dual: valoración interna del producto + cotización presentable al cliente.", table_cell)],
    [P("<b>Fecha</b>", table_cell), P("08 de diciembre de 2026", table_cell)],
]
story.append(make_table(info, [3.0*cm, 14.0*cm], header_row=False))

story.append(Spacer(1, 0.4*cm))
rec = [[P("<b>RECOMENDACIÓN: licencia estándar US$ 6.250</b> (ancla: Corporativa US$ 6.800 · piso US$ 5.700) + implementación US$ 600 y mantenimiento anual 15% desde el año 2. Alternativa sin desembolso: suscripción <b>US$ 69/mes</b>.", rec_style)]]
t = Table(rec, colWidths=[17*cm])
t.setStyle(TableStyle([
    ('BACKGROUND', (0,0), (-1,-1), colors.HexColor('#dcfce7')),
    ('BOX', (0,0), (-1,-1), 1.2, colors.HexColor('#16a34a')),
    ('LEFTPADDING', (0,0), (-1,-1), 10), ('RIGHTPADDING', (0,0), (-1,-1), 10),
    ('TOPPADDING', (0,0), (-1,-1), 10), ('BOTTOMPADDING', (0,0), (-1,-1), 10),
]))
story.append(t)

# ============ 1. RESUMEN EJECUTIVO ============
story.append(P("1. Resumen ejecutivo", h1_style))
story.append(P(
    "DualLedger es un sistema de Libro de Compras para pymes venezolanas: extracción de datos por OCR, "
    "generación de las tres salidas fiscales obligatorias (Libro de Compras en Excel, TXT de Retención IVA y "
    "XML de Retención ISLR), integración con el SENIAT, trabajo offline con sincronización y "
    "<b>versión móvil (PWA instalable)</b>. El precio se analiza con tres enfoques: costo de reposición, "
    "precios de mercado y valor generado para el cliente.",
    body_style
))
story.append(B("<b>Mercado:</b> las licencias locales de contabilidad rondan los US$ 5.750 (Profit Plus Corporativa) y las suscripciones cloud de contabilidad en LatAm oscilan entre US$ 15 y 74 al mes."))
story.append(B("<b>Costo de reposición:</b> reconstruir la aplicación costaría unos US$ 21.000 – 62.000 según quién lo haga; el precio de venta equivaldría al 10–30% de ese costo."))
story.append(B("<b>Rango indicado:</b> US$ 5.700 es el par de mercado (competidor local directo); US$ 6.800 exige diferenciadores claros; <b>el punto medio US$ 6.250 es el precio recomendado</b>."))
story.append(B("<b>Modelo:</b> la licencia única genera 2,6× más ingreso que la suscripción en los primeros 3 años por cliente; la suscripción se ofrece como alternativa de entrada, no como modelo principal."))

story.append(PageBreak())

# ============ 2. EL PRODUCTO ============
story.append(P("2. El producto valorado (versión completa)", h1_style))
mods = [
    [P("<b>Módulo</b>", table_header), P("<b>Alcance</b>", table_header), P("<b>Estado</b>", table_header)],
    [P("Compras (Libro de Compras)", table_cell), P("Diario, procesamiento de facturas (OCR + IA), artículos, proveedores, documentos no fiscales, relación de gastos, CxP, activos fijos, parámetros de empresa", table_cell), P("Completo", table_cell)],
    [P("Salidas fiscales", table_cell), P("Excel del Libro de Compras parametrizado, TXT de Retención IVA (9 campos), XML de Retención ISLR, comprobantes imprimibles", table_cell), P("Completo", table_cell)],
    [P("Integración SENIAT", table_cell), P("Consulta de RIF/condición, proxy de captcha con caché (Cloudflare Worker), módulo compartido server ≡ worker", table_cell), P("Completo", table_cell)],
    [P("Backend y seguridad", table_cell), P("API Express + PostgreSQL, auth server-side (JWT + bcrypt), roles de usuario y permisos, rate-limit, CORS cerrado, token admin", table_cell), P("Completo", table_cell)],
    [P("Móvil (PWA)", table_cell), P("Aplicación instalable, modo oscuro/claro, offline con IndexedDB y cola de sincronización automática", table_cell), P("Completo", table_cell)],
    [P("Calidad", table_cell), P("188 pruebas, ESLint + CI en cada push, build de producción", table_cell), P("Completo", table_cell)],
    [P("Ventas / Retenciones trabajadores", table_cell), P("Fuera del alcance actual del producto", table_cell), P("Excluido", table_cell)],
]
story.append(make_table(mods, [4.0*cm, 10.6*cm, 2.4*cm]))

story.append(P("2.1 Diferenciadores frente a la competencia", h2_style))
story.append(B("<b>Especialización SENIAT:</b> Libro de Compras + TXT/XML de retenciones en un solo flujo; el software genérico latino no cubre el formato venezolano."))
story.append(B("<b>Offline real:</b> funciona sin internet y sincroniza solo (clave para pymes con conectividad intermitente)."))
story.append(B("<b>Móvil sin coste extra:</b> la PWA no necesita App Store ni Google Play (ni cuota anual de $99 de desarrollador)."))
story.append(B("<b>OCR + asistente IA:</b> extracción automática de facturas en imagen/PDF, reduciendo el digiteo manual."))

# ============ 3. METODOLOGIA ============
story.append(P("3. Metodología: tres enfoques", h1_style))
met = [
    [P("<b>Enfoque</b>", table_header), P("<b>Pregunta</b>", table_header), P("<b>Resultado</b>", table_header)],
    [P("Costo de reposición", table_cell), P("¿Cuánto costaría construir esto desde cero?", table_cell), P("US$ 21.000 – 62.000 (techo de valor) → §4", table_cell)],
    [P("Precios de mercado", table_cell), P("¿Cuánto cobra la competencia por algo parecido?", table_cell), P("Licencia ≈ US$ 5.750 · SaaS US$ 15–74/mes (ancla) → §5", table_cell)],
    [P("Valor para el cliente", table_cell), P("¿Cuánto ahorra o gana el cliente con esto?", table_cell), P("US$ 60 – 240/mes en horas de contador → §6", table_cell)],
]
story.append(make_table(met, [3.6*cm, 7.4*cm, 6.0*cm]))
story.append(P(
    "El precio de venta se fija por <b>valor y mercado</b>, no por costo: el costo solo define el piso por debajo del cual "
    "no conviene vender (y marca la ganga para el comprador).",
    body_style
))

story.append(PageBreak())

# ============ 4. COSTO DE REPOSICION ============
story.append(P("4. Costo de reposición (valor interno)", h1_style))
horas = [
    [P("<b>Componente</b>", table_header), P("<b>Horas est.</b>", table_header)],
    [P("Frontend Vue 3: 38+ vistas/componentes, router, estado", table_cell), P("480", table_cell)],
    [P("Diseño UI/UX + PWA móvil (instalable, offline, theming)", table_cell), P("160", table_cell)],
    [P("OCR y extracción (Tesseract + IA) y parseo de facturas", table_cell), P("120", table_cell)],
    [P("Generadores fiscales: Excel Libro de Compras, TXT IVA, XML ISLR", table_cell), P("140", table_cell)],
    [P("Backend Express: auth JWT, roles, seguridad, rate-limit, admin", table_cell), P("320", table_cell)],
    [P("Endpoints de negocio + cola de sincronización offline (13 tipos)", table_cell), P("200", table_cell)],
    [P("PostgreSQL: esquema + 6 migraciones", table_cell), P("90", table_cell)],
    [P("Worker SENIAT (captcha/lookup/verify + caché KV)", table_cell), P("110", table_cell)],
    [P("Pruebas (188), ESLint, CI, QA y despliegue", table_cell), P("160", table_cell)],
    [P("<b>Total estimado</b>", table_cell), P("<b>≈ 1.780 h</b> (rango prudente 1.600 – 2.000)", table_cell)],
]
story.append(make_table(horas, [13.0*cm, 4.0*cm]))
story.append(Spacer(1, 0.2*cm))
tarifas = [
    [P("<b>Tarifa aplicable</b>", table_header), P("<b>Hora</b>", table_header), P("<b>Costo total</b>", table_header)],
    [P("Freelance Venezuela (Upwork: US$ 12/h) — caso local", table_cell), P("$12", table_cell), P("≈ $21.400", table_cell)],
    [P("Desarrollador remoto semi-senior LatAm", table_cell), P("$25", table_cell), P("≈ $44.500", table_cell)],
    [P("Agencia / estudio (LatAm/España, € 40–70/h)", table_cell), P("$45", table_cell), P("≈ $80.000", table_cell)],
]
story.append(make_table(tarifas, [10.0*cm, 2.5*cm, 4.5*cm]))
story.append(P(
    "<b>Lectura:</b> reconstruir DualLedger costaría <b>US$ 21.000 – 62.000</b> (coincide con los estudios de mercado: "
    "una app empresarial a medida cuesta € 18.000 – 45.000). Un precio de venta de US$ 5.700 – 6.800 equivale al "
    "<b>10 – 30%</b> del costo de reconstrucción: argumento de venta potente («lo compra terminado, no lo paga por construir») "
    "y, a la vez, el piso lógico del precio: por debajo de ~US$ 5.000 el margen sobre el costo local de desarrollo deja de compensar.",
    body_style
))

# ============ 5. MERCADO ============
story.append(P("5. Investigación de mercado (anclas de precio)", h1_style))
comp = [
    [P("<b>Comparable</b>", table_header), P("<b>Modelo</b>", table_header), P("<b>Precio observado</b>", table_header)],
    [P("Profit Plus Contabilidad 4.1 Corporativa (Venezuela, licencia local)", table_cell), P("Licencia única", table_cell), P("<b>US$ 5.750</b>", table_cell)],
    [P("Sistema Contable GT, 1 equipo (Venezuela)", table_cell), P("Licencia", table_cell), P("US$ 80 (versión básica limitada)", table_cell)],
    [P("Software contable en Venezuela (comparasoftware.com.ve)", table_cell), P("Suscripción", table_cell), P("US$ 15 – 50 / mes", table_cell)],
    [P("Alegra (contabilidad cloud, LatAm; planes RD/Panamá/Colombia)", table_cell), P("Suscripción", table_cell), P("US$ 53 – 74 / mes", table_cell)],
    [P("CONTIA Perú (facturación electrónica + ERP)", table_cell), P("Suscripción", table_cell), P("US$ 7 – 80 / mes", table_cell)],
    [P("App empresarial a medida (Yeeply, 2026)", table_cell), P("Proyecto", table_cell), P("€ 18.000 – 45.000", table_cell)],
    [P("Desarrollador freelance Venezuela (Upwork)", table_cell), P("Hora", table_cell), P("US$ 12 / h", table_cell)],
    [P("Servicio contable gestionado para pymes latinas (Contely)", table_cell), P("Servicio+software", table_cell), P("US$ 297 – 1.597 / mes", table_cell)],
]
story.append(make_table(comp, [8.4*cm, 3.4*cm, 5.2*cm], header_color='#f59e0b'))
story.append(P(
    "<b>Lectura:</b> el rango indicado por el equipo está bien calibrado. El piso US$ 5.700 ≈ par con la licencia local "
    "referencia (US$ 5.750 de Profit Plus); el tope US$ 6.800 es un 18% por encima y solo se justifica por la diferenciación "
    "(módulo SENIAT, móvil PWA, offline, OCR+IA). La suscripción de referencia para este producto cae en "
    "<b>US$ 50 – 75/mes</b> (software contable LatAm: US$ 15–50 genérico; con módulos fiscales, US$ 53–74).",
    body_style
))

story.append(PageBreak())

# ============ 6. VALOR PARA EL CLIENTE ============
story.append(P("6. Valor generado para el cliente (justificación del precio)", h1_style))
story.append(P(
    "Base: una pyme con compras mensuales necesita cargar facturas, mantener el Libro de Compras y preparar "
    "retenciones para el contador. Estimación conservadora:",
    body_style
))
valor = [
    [P("<b>Concepto</b>", table_header), P("<b>Cálculo</b>", table_header), P("<b>Valor/mes</b>", table_header)],
    [P("Horas de digiteo y conciliación evitadas (OCR + sync)", table_cell), P("8 h × US$ 5–10 (asistente contable)", table_cell), P("US$ 40 – 80", table_cell)],
    [P("Horas de contador reducidas (datos ya ordenados)", table_cell), P("2–4 h × US$ 10–20", table_cell), P("US$ 20 – 80", table_cell)],
    [P("Multas e intereses por errores en TXT/XML de retenciones", table_cell), P("evita 1 error mínimo de presentación", table_cell), P("US$ 0 – 60 (riesgo)", table_cell)],
    [P("<b>Total beneficio mensual</b>", table_cell), P("<b>US$ 60 – 220/mes → US$ 720 – 2.640/año</b>", table_cell), P("<b>US$ 60 – 220</b>", table_cell)],
]
story.append(make_table(valor, [7.0*cm, 7.0*cm, 3.0*cm], header_color='#16a34a'))
story.append(P(
    "<b>Lectura:</b> a US$ 6.250, la licencia se paga sola en <b>28 – 87 meses</b> solo con ahorro operativo; "
    "pero el cierre fiscal anual (Libro de Compras obligatorio) hace que el valor real se concentre en evitar "
    "sanciones y liberar al contador — el argumento correcto no es «cuánto ahorra» sino "
    "<b>«cuesta menos que una multa y cumple la obligación»</b>.",
    body_style
))

# ============ 7. ANALISIS DEL RANGO ============
story.append(P("7. Análisis del rango US$ 5.700 – 6.800", h1_style))
rango = [
    [P("<b>Posición</b>", table_header), P("<b>Precio</b>", table_header), P("<b>Análisis</b>", table_header)],
    [P("Piso", table_cell), P("US$ 5.700", table_cell), P("≈ par con Profit Plus (US$ 5.750). Rápido de cerrar, pero deja valor sobre la mesa: solo conviene por volumen o cliente urgente. No bajar de aquí.", table_cell)],
    [P("<b>Punto medio</b>", table_cell), P("<b>US$ 6.250</b>", table_cell), P("<b>Recomendado.</b> +8,7% sobre el par de mercado, justificado por móvil PWA, SENIAT, offline y OCR/IA. Psicología: queda «por debajo de los 6.500» y dentro del rango pedido.", table_cell)],
    [P("Tope", table_cell), P("US$ 6.800", table_cell), P("Viable solo en paquete Corporativa (roles, multi-sucursal, soporte prioritario). Presentarlo siempre: hace que 6.250 se vea razonable (efecto ancla).", table_cell)],
]
story.append(make_table(rango, [2.6*cm, 2.6*cm, 11.8*cm], header_color='#dc2626'))

story.append(PageBreak())

# ============ 8. MODELOS COMPARADOS ============
story.append(P("8. Licencia única vs suscripción (comparación)", h1_style))
esc = [
    [P("<b>Escenario</b>", table_header), P("<b>Año 1</b>", table_header), P("<b>Años 2–3</b>", table_header), P("<b>3 años/cliente</b>", table_header), P("<b>5 años/cliente</b>", table_header)],
    [P("A) Piso — licencia 5.700 + mant. 15%", table_cell), P("$5.700", table_cell), P("$855/año", table_cell), P("$7.410", table_cell), P("$9.120", table_cell)],
    [P("<b>B) Recomendado — licencia 6.250 + impl. 600 + mant. 15%</b>", table_cell), P("<b>$6.850</b>", table_cell), P("$938/año", table_cell), P("<b>$8.726</b>", table_cell), P("<b>$10.602</b>", table_cell)],
    [P("C) Premium — Corporativa 6.800 + impl. 900 + mant. 15%", table_cell), P("$7.700", table_cell), P("$1.020/año", table_cell), P("$9.740", table_cell), P("$11.780", table_cell)],
    [P("D) Suscripción 69/mes (+ impl. 600 opcional)", table_cell), P("$1.428", table_cell), P("$828/año", table_cell), P("$3.084", table_cell), P("$4.740", table_cell)],
]
story.append(make_table(esc, [7.0*cm, 2.2*cm, 2.6*cm, 2.6*cm, 2.6*cm], header_color='#7c3aed'))
story.append(Spacer(1, 0.2*cm))
story.append(P("8.1 Cuándo conviene cada modelo", h2_style))
story.append(B("<b>Licencia única (recomendada):</b> cliente con servidor propio, quiere control total y pago único; el ingreso del Año 1 (US$ 6.850) equivale a <b>8,3 años</b> de suscripción. Genera flujo inmediato para seguir desarrollando."))
story.append(B("<b>Suscripción (alternativa):</b> ideal para clientes reacios al desembolso y para escalar a muchas pymes pequeñas; a igual número de clientes, tarda ~7,5 años en igualar el ingreso de la licencia. Úsela para <b>captar</b>, no como modelo principal."))
story.append(B("<b>Híbrido (el mejor de ambos):</b> licencia + mantenimiento anual obligatorio desde el año 2 = ingreso recurrente garantizado (US$ 938/cliente/año) sin asumir el costo de hosting ni soportar la app de otros."))

# ============ 9. RECOMENDACION ============
story.append(P("9. Recomendación final y estructura de precios", h1_style))
rec2 = [
    [P("<b>Concepto</b>", table_header), P("<b>Precio</b>", table_header), P("<b>Detalle</b>", table_header)],
    [P("Licencia Estándar", table_cell), P("<b>US$ 6.250</b>", table_cell), P("1 empresa · hasta 5 usuarios · 1 año de actualizaciones y soporte · instalación asistida", table_cell)],
    [P("Licencia Corporativa (ancla)", table_cell), P("US$ 6.800", table_cell), P("Roles y permisos avanzados · multi-sucursal · soporte prioritario · migración de datos incluida", table_cell)],
    [P("Implementación / migración", table_cell), P("US$ 600 – 900", table_cell), P("Opcional: instalación, carga de datos históricos y capacitación (en Estándar; incluida en Corporativa)", table_cell)],
    [P("Mantenimiento anual (desde año 2)", table_cell), P("15% = US$ 938", table_cell), P("Actualizaciones fiscales SENIAT + soporte. Sin renovación, sin parches.", table_cell)],
    [P("Suscripción (alternativa)", table_cell), P("US$ 69/mes · US$ 690/año", table_cell), P("Hasta 5 usuarios · 2 meses gratis pagando anual · sin desembolso inicial", table_cell)],
]
story.append(make_table(rec2, [4.6*cm, 3.6*cm, 8.8*cm], header_color='#16a34a'))

story.append(P("9.1 Táctica de presentación", h2_style))
story.append(B("Presentar <b>siempre las tres opciones</b> en una sola cotización (Corporativa / Estándar / Suscripción): la mirada se fija en el precio medio y 6.250 se percibe como la opción «razonable»."))
story.append(B("Descuento máximo <b>10% por pago total anticipado</b> (baja a 5.625 — nunca por debajo del piso de 5.700 sin autorización)."))
story.append(B("El <b>mantenimiento del año 1 está incluido</b>; a partir del año 2 se cobra aparte — es el ingreso recurrente que sostiene el producto."))
story.append(B("Argumento central de venta: <b>«cuesta menos que reconstruirlo (US$ 21.000+) y menos que una multa del SENIAT»</b>, con offline y móvil incluidos (los competidores cobran el móvil aparte o no lo tienen)."))

story.append(PageBreak())

# ============ 10. SUPUESTOS ============
story.append(P("10. Supuestos, riesgos y próximos pasos", h1_style))
story.append(P("Supuestos", h2_style))
story.append(B("Producto completo (Compras íntegro + roles de usuarios) y en producción; sin módulo de Ventas."))
story.append(B("Precios en USD, sin IVA (agregar 16% si aplica); despliegue on-prem para licencia y hosting propio para suscripción."))
story.append(B("Soporte en español, una implementación por venta, sin personalización profunda incluida."))
story.append(P("Riesgos", h2_style))
story.append(B("Tipo de cambio y salarios locales: si el costo de desarrollo local sube, el piso de 5.700 se queda corto (recalcular cada 6 meses)."))
story.append(B("Entrada de SaaS extranjero barato (Alegra ya opera en Venezuela): defender por especialización SENIAT y offline."))
story.append(B("Suscripción = obligación de hosting y SLA: solo lanzarla si hay infraestructura y soporte para sostenerla."))
story.append(P("Próximos pasos", h2_style))
story.append(B("Validar el rango con 2–3 clientes potenciales (prueba de precio antes de fijar lista)."))
story.append(B("Cerrar la cotización tipo con las 3 opciones (§9) y el argumento de reconstrucción (§4)."))
story.append(B("Revisar este informe al completar Ventas, que amplía el alcance y el precio."))

story.append(Spacer(1, 0.4*cm))
story.append(P("Fuentes consultadas (07–08/12/2026)", h2_style))
for f in [
    "MercadoLibre Venezuela — «Profit Plus Contabilidad 4.1 Corporativa US$ 5.750» y «Sistema Contable GT US$ 80».",
    "comparasoftware.com.ve/contabilidad — rango de precios de software contable en Venezuela: US$ 15–50/mes.",
    "alegra.com (precios RD, Panamá, Colombia) — suscripción contable LatAm: US$ 53–74/mes.",
    "contia-software.com/precios — facturación electrónica + ERP desde US$ 7 hasta US$ 80/mes.",
    "contely.net/prices — servicio contable gestionado para pymes latinas: US$ 297–1.597/mes.",
    "yeeply.com/cuanto-cuesta — app empresarial a medida 2026: € 18.000–45.000.",
    "metodoviral.com — tarifas de profesionales independientes de desarrollo 2026: € 40–150/h.",
    "talently.tech y hiretalent.lat — salarios de desarrolladores en Venezuela 2026 (US$ 1.000–3.575/mes).",
    "upwork.com/hire/software-development-freelancers/ve — tarifa freelance Venezuela: US$ 12/h.",
    "straitsresearch.com — mercado global de software ERP: US$ 86.000 millones en 2026.",
]:
    story.append(B(f))

doc.build(story, onFirstPage=footer, onLaterPages=footer)
print("Informe de precio generado: INFORME-PRECIO-DualLedger.pdf")
