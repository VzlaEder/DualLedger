# -*- coding: utf-8 -*-
"""Genera el PDF del informe de requisitos funcionales de DualLedger."""
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import cm
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, PageBreak, ListFlowable, ListItem
)
from reportlab.lib.enums import TA_CENTER, TA_JUSTIFY, TA_LEFT

# ---------------------------------------------------------------- estilos
styles = getSampleStyleSheet()

title_style = ParagraphStyle(
    'TitleCustom', parent=styles['Title'],
    fontSize=20, spaceAfter=14, alignment=TA_CENTER, textColor=colors.HexColor('#1a56db')
)
subtitle_style = ParagraphStyle(
    'SubtitleCustom', parent=styles['Normal'],
    fontSize=11, alignment=TA_CENTER, textColor=colors.HexColor('#555555'), spaceAfter=10
)
h1_style = ParagraphStyle(
    'H1Custom', parent=styles['Heading1'],
    fontSize=14, spaceBefore=16, spaceAfter=8, textColor=colors.HexColor('#1a56db'),
    borderWidth=0, borderPadding=0
)
h2_style = ParagraphStyle(
    'H2Custom', parent=styles['Heading2'],
    fontSize=12, spaceBefore=10, spaceAfter=6, textColor=colors.HexColor('#2563eb')
)
body_style = ParagraphStyle(
    'BodyCustom', parent=styles['Normal'],
    fontSize=9.5, leading=13, alignment=TA_JUSTIFY, spaceAfter=6
)
bullet_style = ParagraphStyle(
    'BulletCustom', parent=styles['Normal'],
    fontSize=9.5, leading=12.5, leftIndent=14, bulletIndent=4, spaceAfter=3
)
table_cell_style = ParagraphStyle(
    'TableCell', parent=styles['Normal'], fontSize=8, leading=10
)
table_header_style = ParagraphStyle(
    'TableHeader', parent=styles['Normal'], fontSize=8.5, leading=10,
    textColor=colors.white, fontName='Helvetica-Bold'
)

def P(text, style=body_style):
    return Paragraph(text, style)

def B(text):
    return Paragraph(text, bullet_style)

def footer(canvas, doc):
    canvas.saveState()
    canvas.setFont('Helvetica', 7.5)
    canvas.setFillColor(colors.grey)
    canvas.drawString(2 * cm, 1.2 * cm, "DualLedger - Informe de Requerimientos Funcionales")
    canvas.drawRightString(A4[0] - 2 * cm, 1.2 * cm, f"Página {doc.page}")
    canvas.setStrokeColor(colors.HexColor('#1a56db'))
    canvas.setLineWidth(0.5)
    canvas.line(2 * cm, 1.6 * cm, A4[0] - 2 * cm, 1.6 * cm)
    canvas.restoreState()

# ---------------------------------------------------------------- documento
doc = SimpleDocTemplate(
    "Informe_DualLedger_Requisitos_Funcionales.pdf",
    pagesize=A4,
    leftMargin=2 * cm, rightMargin=2 * cm,
    topMargin=2 * cm, bottomMargin=2.2 * cm,
    title="Informe de Requerimientos Funcionales - DualLedger",
    author="Analisis de requisitos funcionales",
    subject="Analisis de modulos, registros y funcionalidades"
)

story = []

# ============================ PORTADA ============================
story.append(Spacer(1, 2 * cm))
story.append(P("📗 DualLedger", title_style))
story.append(P("Libro de Compras — Extractor de Datos Fiscales", subtitle_style))
story.append(Spacer(1, 0.6 * cm))

info_table = Table([
    [P("<b>Documento:</b>", table_cell_style), P("Informe de requerimientos funcionales, módulos, registros y posibles fallas", table_cell_style)],
    [P("<b>Proyecto:</b>", table_cell_style), P("DualLedger — PWA offline-first (Vue 3 + Vite)", table_cell_style)],
    [P("<b>Versión:</b>", table_cell_style), P("1.0.0", table_cell_style)],
    [P("<b>Enfoque:</b>", table_cell_style), P("Empresas venezolanas — gestión fiscal de compras", table_cell_style)],
    [P("<b>Alcance:</b>", table_cell_style), P("Análisis de solo lectura (sin modificar el repositorio)", table_cell_style)],
    [P("<b>Fecha:</b>", table_cell_style), P("05 de diciembre de 2026", table_cell_style)],
], colWidths=[3.5 * cm, 13 * cm])
info_table.setStyle(TableStyle([
    ('GRID', (0, 0), (-1, -1), 0.4, colors.HexColor('#cbd5e1')),
    ('BACKGROUND', (0, 0), (0, -1), colors.HexColor('#eef2ff')),
    ('VALIGN', (0, 0), (-1, -1), 'TOP'),
    ('LEFTPADDING', (0, 0), (-1, -1), 6),
    ('RIGHTPADDING', (0, 0), (-1, -1), 6),
    ('TOPPADDING', (0, 0), (-1, -1), 5),
    ('BOTTOMPADDING', (0, 0), (-1, -1), 5),
]))
story.append(info_table)
story.append(Spacer(1, 1 * cm))
story.append(P(
    "Este documento consolida los requerimientos funcionales identificados en el repositorio DualLedger, "
    "describiendo módulos, registros y funcionalidades por módulo, y enumerando posibles fallas y riesgos. "
    "Incluye una matriz de trazabilidad y puntos a abordar para una eventual puesta en producción.",
    body_style
))

story.append(PageBreak())

# ============================ 1. RESUMEN ============================
story.append(P("1. Resumen del Proyecto", h1_style))
story.append(P(
    "DualLedger es una Progressive Web Application (PWA) diseñada para empresas venezolanas que necesitan "
    "digitalizar y procesar documentos fiscales de compra. Extrae datos de imágenes (JPG/PNG) y PDF usando OCR "
    "dual (Gemini AI en la nube con fallback local a Tesseract.js), y genera un archivo Excel en formato "
    "“Libro de Compras” listo para declaración fiscal ante el SENIAT.", body_style
))
story.append(P(
    "La aplicación opera con enfoque <b>offline-first</b>: persiste datos en <b>IndexedDB</b> "
    "(<i>dualledger-maestros</i>) y sincroniza con una API local Express + <b>PostgreSQL</b> cuando está disponible. "
    "Si la API falla, las operaciones se encolan en <i>syncQueue</i>.", body_style
))

auth_data = [
    [P("<b>Usuario</b>", table_header_style), P("<b>Contraseña</b>", table_header_style), P("<b>Rol</b>", table_header_style)],
    [P("admin", table_cell_style), P("admin123", table_cell_style), P("Administrador (Configuración: Usuarios y Roles)", table_cell_style)],
    [P("consultor", table_cell_style), P("consultor123", table_cell_style), P("Consultor (lectura general)", table_cell_style)],
]
auth_table = Table(auth_data, colWidths=[3 * cm, 3 * cm, 10.5 * cm])
auth_table.setStyle(TableStyle([
    ('GRID', (0, 0), (-1, -1), 0.4, colors.HexColor('#cbd5e1')),
    ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#1a56db')),
    ('VALIGN', (0, 0), (-1, -1), 'TOP'),
    ('LEFTPADDING', (0, 0), (-1, -1), 6),
    ('RIGHTPADDING', (0, 0), (-1, -1), 6),
    ('TOPPADDING', (0, 0), (-1, -1), 5),
    ('BOTTOMPADDING', (0, 0), (-1, -1), 5),
]))
story.append(Spacer(1, 0.4 * cm))
story.append(P("Credenciales de acceso (demo, autenticación en memoria)", h2_style))
story.append(auth_table)

story.append(PageBreak())

# ============================ 2. REQUERIMIENTOS FUNCIONALES ============================
story.append(P("2. Requerimientos Funcionales (RF)", h1_style))

rf_groups = [
    ("RF-01 — Acceso y Autenticación", [
        "RF-01.1: Formulario de login con usuario y contraseña (autenticación en memoria).",
        "RF-01.2: Redirección al dashboard tras autenticarse exitosamente.",
        "RF-01.3: Control de acceso por ruta y por rol (<i>meta.roles</i>).",
        "RF-01.4: La sesión <b>no persiste</b> entre recargas de página (vuelve a <i>#/login</i>).",
        "RF-01.5: Rutas públicas (<i>/login</i>) vs. rutas protegidas.",
    ]),
    ("RF-02 — Dashboard", [
        "RF-02.1: Panel de resumen general con KPI y tarjetas informativas.",
        "RF-02.2: Vista informativa al entrar (referencia, no consolidado operativo en tiempo real).",
    ]),
    ("RF-03 — Módulo Compras → Procesar (OCR)", [
        "RF-03.1: Subida de imágenes (JPG/PNG, máx. 10 MB) y PDF (máx. 25 MB); cada página del PDF como factura independiente.",
        "RF-03.2: Vista previa y miniatura de documentos cargados.",
        "RF-03.3: OCR dual: Gemini AI (nube) con fallback automático a Tesseract.js (local).",
        "RF-03.4: Documentos impresos y manuscritos, con puntuación de confianza por campo.",
        "RF-03.5: Extracción de 28 campos base por documento.",
        "RF-03.6: Revisión y edición de campos extraídos; campos de baja confianza resaltados.",
        "RF-03.7: Agregar o eliminar registros manualmente.",
        "RF-03.8: Tipos: factura, nota de crédito, nota de débito, reporte Z (manejo de signos y factura afectada).",
        "RF-03.9: Aviso sonoro al finalizar (silenciable).",
        "RF-03.10: Historial de exportaciones persistente en IndexedDB.",
    ]),
    ("RF-04 — Módulo Compras → Artículos (Maestro)", [
        "RF-04.1: Catálogo de artículos/cuentas contables según concepto de factura (manual 1.1).",
        "RF-04.2: Listado con filtros y recarga.",
        "RF-04.3: Alta, edición y eliminación de artículos.",
        "RF-04.4: Importación de cuentas desde el plan de cuentas.",
        "RF-04.5: Vinculación de conceptos a cuentas contables (C.C Compra / C.C Venta).",
        "RF-04.6: Ficha por pestañas: Producto, Análisis, Productos Compuestos, Lista de Precios, Avanzado.",
    ]),
    ("RF-05 — Módulo Compras → Proveedores (Maestro)", [
        "RF-05.1: Listado y búsqueda (RIF, nombre, clasificación, retención IVA/ISLR, cuenta, crédito).",
        "RF-05.2: Ficha de alta y edición con validación de RIF.",
        "RF-05.3: Consulta de RIF en el SENIAT (razón social, % contribución, condición), con captcha manual y caché en PostgreSQL.",
        "RF-05.4: Retención IVA (75 % / 100 %), concepto ISLR, cuenta contable y días de crédito.",
        "RF-05.5: Sincronización local IndexedDB ↔ PostgreSQL (offline-first).",
    ]),
    ("RF-06 — Módulo Compras → Documentos No Fiscales", [
        "RF-06.1: Registro offline-first de recibos, tickets y comprobantes sin factura fiscal.",
        "RF-06.2: Listado, búsqueda, alta, edición y eliminación.",
        "RF-06.3: Campos: número, fecha, tipo, RIF, proveedor, concepto, monto, cuenta, deducibilidad, notas, archivo.",
        "RF-06.4: <b>No entra al Libro de Compras</b> ni genera retenciones.",
    ]),
    ("RF-07 — Módulo Compras → Compras Diarias (Libro de Compras)", [
        "RF-07.1: Registro de facturas que alimenta el Libro de Compras (manual 1.3 / 1.3.1).",
        "RF-07.2: Listado con filtros (almacén, desde, hasta, status, búsqueda).",
        "RF-07.3: Ficha con pestañas: Encabezado, Detalles, Retenciones, ISLR, Inventario, Avanzado.",
        "RF-07.4: Selección de proveedor y cuenta contable.",
        "RF-07.5: Líneas importadas desde el maestro de Artículos.",
        "RF-07.6: Cálculo de totales (exento, IVA, IGTF).",
        "RF-07.7: Generación automática de comprobantes de retención IVA e ISLR con impresión.",
        "RF-07.8: Guardado en <i>compras_documentos</i>; detalle viaja en <i>payload</i> JSONB.",
        "RF-07.9: Tipos: factura, nota de débito, nota de crédito.",
        "RF-07.10: Estados: BORRADOR, VALIDADO, ENVIADO, ANULADO.",
        "RF-07.11: Sincronización offline-first por lote.",
    ]),
    ("RF-08 — Módulo Compras → Relación de Gastos (Reporte, solo lectura)", [
        "RF-08.1: Reporte consolidado de gastos deducibles / no deducibles.",
        "RF-08.2: Derivado de facturas del Libro de Compras y documentos no fiscales (no crea campos nuevos).",
        "RF-08.3: Filtros por fecha, origen, cuenta y deducibilidad.",
        "RF-08.4: Resumen mensual, agrupación por cuenta/periodo.",
        "RF-08.5: Separación de IVA acreditable vs. no acreditable.",
        "RF-08.6: Exportación CSV e impresión.",
    ]),
    ("RF-09 — Módulo Compras → CxP (Cuentas por Pagar, solo lectura)", [
        "RF-09.1: Consulta de saldos y vencimientos (derivado del Libro de Compras).",
        "RF-09.2: Cálculo de vencimiento (fecha de factura o días de crédito del proveedor).",
        "RF-09.3: Saldo neto = total + IGTF − retenciones (respeta signo de notas de crédito).",
        "RF-09.4: Estados: vencido, por vencer, sin vencimiento, pagado.",
        "RF-09.5: Aging: Corriente, 1-30 días, 31-60 días, 61-90 días, Más de 90 días, Sin vencimiento, Pagado.",
        "RF-09.6: Filtros, resumen, agrupación por proveedor/antigüedad/periodo.",
        "RF-09.7: Exportación CSV e impresión.",
        "RF-09.8: <b>No registra pagos ni abonos</b> (solo consulta derivada).",
    ]),
    ("RF-10 — Módulo Compras → Activos Fijos (Maestro)", [
        "RF-10.1: Alta, edición y listado con filtros (categoría, estado, cuenta, fecha de cálculo).",
        "RF-10.2: Depreciación derivada (línea recta o saldo decreciente), nunca persistida.",
        "RF-10.3: Tabla anual de depreciación, valor neto en libros.",
        "RF-10.4: Cuentas contables vinculadas (activo, depreciación acumulada, gasto por depreciación) y centro de costo.",
        "RF-10.5: Reglas: costo total = costo adquisición + gastos capitalizables; base depreciable = costo total − valor residual; tasa = 100/vida útil (recta) o 200/vida útil (decreciente); terrenos no deprecian.",
        "RF-10.6: Exportación CSV e impresión.",
    ]),
    ("RF-11 — Módulos Pendientes (Placeholders)", [
        "RF-11.1: Retenciones (Trabajadores) — <i>#/compras/retenciones-trabajadores</i>: alcance por definir.",
        "RF-11.2: Ventas — <i>#/ventas</i>: sin subrutas ni lógica.",
    ]),
    ("RF-12 — Configuración (solo Administrador)", [
        "RF-12.1: Usuarios — listado (usuario, nombre, correo, rol, estado) — vista demo.",
        "RF-12.2: Roles — listado (rol, descripción, módulos permitidos, estado) — vista demo.",
    ]),
    ("RF-13 — SENIAT e Infraestructura", [
        "RF-13.1: Proxy local Express (<i>/api</i>) para consulta de RIF contra portal público del SENIAT.",
        "RF-13.2: Endpoints: <i>/lookup</i>, <i>/verify</i>, <i>/captcha</i>.",
        "RF-13.3: Caché de RIF en PostgreSQL (<i>rif_cache</i>); RIF no existentes no se cachean.",
        "RF-13.4: Normalización de RIF sin guiones (<i>J-508125843</i> → <i>J508125843</i>).",
        "RF-13.5: Cloudflare Worker como backend alternativo opcional (ya no flujo principal).",
        "RF-13.6: Inicialización automática de BD al arrancar (<i>server/init-db.mjs</i> vía hook <i>predev</i>).",
    ]),
]

for grupo, items in rf_groups:
    story.append(P(grupo, h2_style))
    story.append(ListFlowable(
        [ListItem(P(item, bullet_style), value='bullet') for item in items],
        bulletType='bullet', start='circle', leftIndent=10, bulletFontSize=7,
        spaceAfter=4
    ))

story.append(PageBreak())

# ============================ 3. MODULOS, REGISTROS Y FUNCIONALIDADES ============================
story.append(P("3. Módulos, Registros y Funcionalidades por Módulo", h1_style))

story.append(P("3.1 Tabla de correspondencia Módulo ↔ Registro (Persistencia)", h2_style))

mod_headers = [
    P("<b>Módulo</b>", table_header_style),
    P("<b>Tabla PostgreSQL</b>", table_header_style),
    P("<b>Store IndexedDB</b>", table_header_style),
    P("<b>Clave primaria</b>", table_header_style),
    P("<b>Registros / Columnas clave</b>", table_header_style),
]
mod_rows = [
    ["Caché RIF SENIAT", "rif_cache", "—", "rif", "rif, nombre_razon, porcentaje_contribucion, condicion"],
    ["Plan de cuentas", "cuentas_contables", "cuentas", "codigo", "codigo, nombre, nivel, codigo_padre, grupo, es_movimiento, saldos"],
    ["Conceptos ISLR", "conceptos_islr", "conceptosIslr", "codigo", "codigo, nombre, porcentaje, sustraendo_ut, base_minima_ut, activo"],
    ["Proveedores", "proveedores", "proveedores", "rif", "rif, nombre, direccion, telefono, porcentaje_ret_iva, concepto_islr, codigo_cuenta, dias_credito, condicion"],
    ["Parámetros", "parametros", "parametros", "clave", "clave, valor (JSONB)"],
    ["Numeradores", "numeradores_serie", "—", "tipo", "tipo, periodo, ultimo"],
    ["Libro de Compras", "compras_documentos", "comprasDocumentos", "uid", "25 columnas del Libro + payload JSONB, estado, origen, dias_credito"],
    ["Documentos no fiscales", "documentos_no_fiscales", "documentosNoFiscales", "uid", "numero, fecha, tipo, rif, proveedor, concepto, monto, codigo_cuenta, no_deducible"],
    ["Artículos", "articulos", "articulos", "uid", "codigo, descripcion, nombre, tipo, iva, precios, stocks, centros de costo"],
    ["Activos Fijos", "activos_fijos", "activosFijos", "uid", "codigo, descripcion, categoria, fechas, costos, vida útil, método, cuentas contables, estado"],
    ["Sync (offline)", "—", "syncQueue", "id (autoIncrement)", "operaciones pendientes de sincronizar"],
    ["Historial exportaciones", "—", "(db.js)", "—", "registro de exportaciones Excel"],
]
mod_data = [mod_headers] + [[P(c, table_cell_style) for c in row] for row in mod_rows]
mod_table = Table(mod_data, colWidths=[2.6 * cm, 2.6 * cm, 2.2 * cm, 2.2 * cm, 6.9 * cm], repeatRows=1)
mod_table.setStyle(TableStyle([
    ('GRID', (0, 0), (-1, -1), 0.4, colors.HexColor('#cbd5e1')),
    ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#1a56db')),
    ('VALIGN', (0, 0), (-1, -1), 'TOP'),
    ('LEFTPADDING', (0, 0), (-1, -1), 5),
    ('RIGHTPADDING', (0, 0), (-1, -1), 5),
    ('TOPPADDING', (0, 0), (-1, -1), 4),
    ('BOTTOMPADDING', (0, 0), (-1, -1), 4),
    ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, colors.HexColor('#f8fafc')]),
]))
story.append(mod_table)

story.append(Spacer(1, 0.5 * cm))
story.append(P("3.2 Detalle de funcionalidades por módulo", h2_style))

detalle = [
    ("A. Acceso / Login (#/login)", "Usuarios en memoria (admin, consultor).", "Login, logout implícito al recargar, redirección post-login, guard de rutas por rol."),
    ("B. Dashboard (#/)", "Ninguno propio (lectura de KPIs).", "Resumen general de actividad, métricas de referencia."),
    ("C. Compras → Procesar", "Registros OCR temporales (28 campos + confidencias).", "Subir imágenes/PDF, OCR dual Gemini/Tesseract, revisión/edición de campos, extracción regex, cálculo de base imponible/crédito fiscal (16 % IVA), exportar, historial, tipos de documento con signos."),
    ("D. Compras → Artículos", "Maestro de artículos (código, descripción, tipo, IVA, precio, stocks, centros de costo compra/venta).", "Catálogo, filtros, importar cuentas del plan de cuentas, alta/edición/eliminación, ficha por pestañas."),
    ("E. Compras → Proveedores", "Maestro de proveedores (RIF, razón social, retención IVA, concepto ISLR, cuenta, días de crédito, condición SENIAT).", "Listado/búsqueda, alta/edición, validación RIF, consulta SENIAT con captcha, caché PostgreSQL, sincronización offline-first."),
    ("F. Compras → Documentos No Fiscales", "Comprobantes no fiscales (numero, fecha, tipo, monto, cuenta, deducible/no deducible).", "Registro de recibos/tickets, alta/edición/eliminación, no entra al Libro de Compras."),
    ("G. Compras → Compras Diarias", "compras_documentos (25 columnas Libro + payload con líneas, retenciones, ISLR).", "Registro de facturas, filtros por período/estatus, ficha con 6 pestañas, cálculo de totales (exento/IVA/IGTF), retenciones IVA e ISLR automáticas, impresión de comprobantes, estados BORRADOR/VALIDADO/ENVIADO/ANULADO."),
    ("H. Compras → Relación de Gastos", "Ninguno propio (vista derivada de compras_documentos + documentos_no_fiscales).", "Reporte solo lectura, filtros (fecha, origen, cuenta, deducibilidad), resumen mensual, agrupación por cuenta/periodo, IVA acreditable vs no acreditable, exportación CSV, impresión."),
    ("I. Compras → CxP", "Ninguno propio (vista derivada de compras_documentos + maestro proveedores).", "Saldos y vencimientos, cálculo de vencimiento, saldo = total + IGTF − retenciones, estados y aging, filtros, agrupaciones, exportación CSV, impresión. Sin pagos/abonos."),
    ("J. Compras → Activos Fijos", "Maestro de activos (código, descripción, categoría, fechas, costo, gastos capitalizables, valor residual, vida útil, método, cuentas contables, centro de costo, estado).", "Alta/edición/listado, depreciación derivada (no persistida), tabla anual, valor neto, filtros, resumen, exportación CSV, impresión."),
    ("K. Módulos Pendientes (Placeholder)", "—", "Retenciones (Trabajadores) y Ventas sin implementar."),
    ("L. Configuración → Usuarios / Roles", "Usuarios y roles en memoria (demo).", "Listado y consulta (vista demo, solo Administrador)."),
]
det_rows = [[P("<b>Módulo</b>", table_header_style), P("<b>Registros</b>", table_header_style), P("<b>Funcionalidades</b>", table_header_style)]]
for m, r, f in detalle:
    det_rows.append([P(m, table_cell_style), P(r, table_cell_style), P(f, table_cell_style)])
det_table = Table(det_rows, colWidths=[3.6 * cm, 4.6 * cm, 8.3 * cm], repeatRows=1)
det_table.setStyle(TableStyle([
    ('GRID', (0, 0), (-1, -1), 0.4, colors.HexColor('#cbd5e1')),
    ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#1a56db')),
    ('VALIGN', (0, 0), (-1, -1), 'TOP'),
    ('LEFTPADDING', (0, 0), (-1, -1), 5),
    ('RIGHTPADDING', (0, 0), (-1, -1), 5),
    ('TOPPADDING', (0, 0), (-1, -1), 4),
    ('BOTTOMPADDING', (0, 0), (-1, -1), 4),
    ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, colors.HexColor('#f8fafc')]),
]))
story.append(det_table)

story.append(PageBreak())

# ============================ 4. POSIBLES FALLAS ============================
story.append(P("4. Posibles Fallas y Riesgos", h1_style))

fallas_data = [
    [P("<b>#</b>", table_header_style), P("<b>Categoría</b>", table_header_style), P("<b>Falla / Riesgo</b>", table_header_style), P("<b>Descripción</b>", table_header_style), P("<b>Impacto</b>", table_header_style)],
]
fallas = [
    ("F-01", "Arquitectura / Persistencia", "Autenticación en memoria sin persistencia", "La sesión se pierde al recargar la página; vuelve a #/login.", "UX deficiente; re-autenticación frecuente."),
    ("F-02", "Arquitectura / Persistencia", "PostgreSQL no disponible en entorno actual", "Las rutas /api responden 500; escrituras quedan en syncQueue.", "Sincronización y caché SENIAT limitadas; operación solo offline."),
    ("F-03", "Arquitectura / Persistencia", "IndexedDB v5 sin migración automática", "Clientes con versión previa no tendrán el store activosFijos.", "Pérdida de datos o errores de esquema en instalaciones existentes."),
    ("F-04", "Arquitectura / Persistencia", "syncQueue sin procesar", "Si la API permanece caída, operaciones offline se encolan indefinidamente.", "Riesgo de pérdida de datos si se limpia IndexedDB sin sincronizar."),
    ("F-05", "OCR / Extracción", "Dependencia de API externa (Gemini)", "Rate limits de Google; modelo gratuito con cuotas.", "Interrupción del procesamiento si se agota el cupo o no hay API key."),
    ("F-06", "OCR / Extracción", "Fallback Tesseract.js menos preciso", "Menor precisión en manuscritos y procesamiento más lento.", "Errores en extracción; más revisión manual."),
    ("F-07", "OCR / Extracción", "Límite de tamaño de archivo", "10 MB por imagen, 25 MB por PDF; 1024 tokens de respuesta.", "Documentos grandes no pueden procesarse."),
    ("F-08", "OCR / Extracción", "Confusión de caracteres (0/8, O/D)", "El algoritmo deslash zeros mitiga pero no elimina el problema.", "Errores en RIF, números de factura, montos."),
    ("F-09", "Lógica fiscal / Contable", "Retención ISLR sin columna propia", "El detalle viaja en payload JSONB, no como columna dedicada.", "Dificultad para consultar/reportar retenciones ISLR en SQL."),
    ("F-10", "Lógica fiscal / Contable", "Signos de notas de crédito", "Ya vienen con signo negativo del Libro; CxP debía ajustar el signo.", "Saldos de CxP duplicados o erróneos si no se maneja."),
    ("F-11", "Lógica fiscal / Contable", "IVA no acreditable en Relación de Gastos", "Se separa del acreditable pero se incluye en gasto deducible.", "Requiere validación contable del tratamiento fiscal."),
    ("F-12", "Lógica fiscal / Contable", "Formatos SENIAT no definidos", "Libro formal, TXT retenciones IVA, XML ISLR sin formatos/XSD oficiales.", "Riesgo de no cumplimiento con requisitos formales del SENIAT."),
    ("F-13", "Módulos pendientes", "Retenciones (Trabajadores) sin definir", "Placeholder sin alcance, reglas, tarifa ni formatos.", "Brecha funcional; no se procesan retenciones laborales."),
    ("F-14", "Módulos pendientes", "Módulo Ventas sin implementar", "Placeholder sin subrutas ni lógica.", "Flujo incompleto (solo compras, sin ventas/CxC)."),
    ("F-15", "Módulos pendientes", "CxP sin pagos ni abonos", "Solo consulta derivada; no se registran pagos.", "No se puede llevar control real de cancelación de obligaciones."),
    ("F-16", "Seguridad / Usuarios", "Roles y usuarios en demo", "Validación solo del lado del cliente; sin persistencia real.", "Seguridad limitada; no es gestión de usuarios productiva."),
    ("F-17", "UX / Operación", "Build chunk > 500 kB", "Advertencia habitual en npm run build.", "Carga inicial más lenta en redes lentas."),
    ("F-18", "Pruebas", "Plan de cuentas .xls ausente en tests", "Prueba del plan de cuentas se omite si falta el archivo (ignorado por git).", "Cobertura de pruebas incompleta."),
    ("F-19", "UX / Operación", "Indicador de conexión/sincronización", "Puede no notificar claramente online/offline ni pendientes en syncQueue.", "Confusión del usuario sobre estado de datos."),
]
for f in fallas:
    fallas_data.append([P(f[0], table_cell_style), P(f[1], table_cell_style), P(f[2], table_cell_style), P(f[3], table_cell_style), P(f[4], table_cell_style)])
fallas_table = Table(fallas_data, colWidths=[1.1 * cm, 2.6 * cm, 4.2 * cm, 6.2 * cm, 2.4 * cm], repeatRows=1)
fallas_table.setStyle(TableStyle([
    ('GRID', (0, 0), (-1, -1), 0.4, colors.HexColor('#cbd5e1')),
    ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#dc2626')),
    ('VALIGN', (0, 0), (-1, -1), 'TOP'),
    ('LEFTPADDING', (0, 0), (-1, -1), 4),
    ('RIGHTPADDING', (0, 0), (-1, -1), 4),
    ('TOPPADDING', (0, 0), (-1, -1), 3),
    ('BOTTOMPADDING', (0, 0), (-1, -1), 3),
    ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, colors.HexColor('#fef2f2')]),
]))
story.append(fallas_table)

story.append(PageBreak())

# ============================ 5. PUNTOS A ABORDAR ============================
story.append(P("5. Puntos a Abordar (Informe de Acción)", h1_style))
story.append(P(
    "Lista de puntos a abordar organizada por prioridad, considerando módulos, registros y funcionalidades, "
    "vinculada a los requerimientos funcionales. <b>Nota: este informe es de solo lectura; no se modifica el repositorio.</b>",
    body_style
))

puntos_alta = [
    ("P-01", "Definir y documentar el alcance de Retenciones (Trabajadores) [RF-11.1]", "Alta"),
    ("P-02", "Definir y documentar el alcance del módulo Ventas [RF-11.2]", "Alta"),
    ("P-03", "Validar formatos fiscales SENIAT (Libro formal, TXT retenciones IVA, XML ISLR) [RF-07, RF-08]", "Alta"),
    ("P-04", "Estrategia de migración de IndexedDB (incrementar DB_VERSION de 5 a 6) [F-03]", "Alta"),
    ("P-05", "Disponibilidad de PostgreSQL y sincronización offline-first [F-02, RF-13]", "Alta"),
]
puntos_media = [
    ("P-06", "Autenticación persistente y gestión de usuarios reales [RF-01, F-01, F-16]", "Media"),
    ("P-07", "CxP con registro de pagos y abonos [RF-09.8, F-15]", "Media"),
    ("P-08", "Mejoras en OCR y extracción (reintentos Gemini, validación de campos críticos) [F-05 a F-08]", "Media"),
    ("P-09", "Trazabilidad de retenciones ISLR (columnas dedicadas vs solo payload JSONB) [F-09]", "Media"),
    ("P-10", "Exportación e impresión consistentes en todos los reportes [RF-07.7, RF-08.6, RF-09.7, RF-10.6]", "Media"),
]
puntos_baja = [
    ("P-11", "Historial de exportaciones y limpieza de syncQueue [RF-03.10, F-04]", "Baja"),
    ("P-12", "Cobertura de pruebas (incluir Plan de Cuentas .xls o mockearlo) [F-18]", "Baja"),
    ("P-13", "Indicador de estado de conexión/sincronización en UI [F-19]", "Baja"),
    ("P-14", "Optimización del build (code-splitting, reducir chunks) [F-17]", "Baja"),
    ("P-15", "Revisar y commitear cambios pendientes de UI (ReportHeader, SummaryCards, utils/reporte.js) [CONTEXTO-PROYECTO.md §7.4]", "Baja"),
]

def puntos_table(rows, color):
    data = [[P("<b>ID</b>", table_header_style), P("<b>Punto a abordar</b>", table_header_style), P("<b>Prioridad</b>", table_header_style)]]
    for pid, txt, prio in rows:
        data.append([P(pid, table_cell_style), P(txt, table_cell_style), P(prio, table_cell_style)])
    t = Table(data, colWidths=[1.2 * cm, 13.5 * cm, 1.8 * cm], repeatRows=1)
    t.setStyle(TableStyle([
        ('GRID', (0, 0), (-1, -1), 0.4, colors.HexColor('#cbd5e1')),
        ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor(color)),
        ('VALIGN', (0, 0), (-1, -1), 'TOP'),
        ('LEFTPADDING', (0, 0), (-1, -1), 5),
        ('RIGHTPADDING', (0, 0), (-1, -1), 5),
        ('TOPPADDING', (0, 0), (-1, -1), 4),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 4),
        ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, colors.HexColor('#f8fafc')]),
    ]))
    return t

story.append(P("5.1 Prioridad Alta (Crítico para operación en producción)", h2_style))
story.append(puntos_table(puntos_alta, "#dc2626"))
story.append(Spacer(1, 0.4 * cm))
story.append(P("5.2 Prioridad Media (Mejora de robustez y calidad)", h2_style))
story.append(puntos_table(puntos_media, "#d97706"))
story.append(Spacer(1, 0.4 * cm))
story.append(P("5.3 Prioridad Baja (UX, pruebas y mantenimiento)", h2_style))
story.append(puntos_table(puntos_baja, "#059669"))

story.append(Spacer(1, 0.6 * cm))

# ============================ 6. MATRIZ ============================
story.append(P("6. Matriz de Trazabilidad: Módulo → Requerimiento → Falla Posible", h1_style))

matriz_data = [
    [P("<b>Módulo</b>", table_header_style), P("<b>Requerimientos funcionales</b>", table_header_style), P("<b>Registros principales</b>", table_header_style), P("<b>Fallas principales</b>", table_header_style)],
]
matriz = [
    ("Login / Acceso", "RF-01", "usuarios (memoria)", "F-01, F-16"),
    ("Dashboard", "RF-02", "— (lectura)", "—"),
    ("Procesar (OCR)", "RF-03", "registros OCR temporales", "F-05 a F-08"),
    ("Artículos", "RF-04", "articulos", "—"),
    ("Proveedores", "RF-05", "proveedores", "F-05 (SENIAT)"),
    ("Documentos no fiscales", "RF-06", "documentos_no_fiscales", "—"),
    ("Compras diarias", "RF-07", "compras_documentos", "F-09, F-10"),
    ("Relación de Gastos", "RF-08", "(derivado)", "F-11"),
    ("CxP", "RF-09", "(derivado)", "F-10, F-15"),
    ("Activos Fijos", "RF-10", "activos_fijos", "—"),
    ("Retenciones (Trabajadores)", "RF-11.1", "— (pendiente)", "F-13"),
    ("Ventas", "RF-11.2", "— (pendiente)", "F-14"),
    ("Config (Usuarios/Roles)", "RF-12", "usuarios/roles (demo)", "F-16"),
    ("SENIAT / API", "RF-13", "rif_cache", "F-02"),
]
for m in matriz:
    matriz_data.append([P(m[0], table_cell_style), P(m[1], table_cell_style), P(m[2], table_cell_style), P(m[3], table_cell_style)])
matriz_table = Table(matriz_data, colWidths=[3.4 * cm, 2.8 * cm, 3.6 * cm, 6.7 * cm], repeatRows=1)
matriz_table.setStyle(TableStyle([
    ('GRID', (0, 0), (-1, -1), 0.4, colors.HexColor('#cbd5e1')),
    ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#1a56db')),
    ('VALIGN', (0, 0), (-1, -1), 'TOP'),
    ('LEFTPADDING', (0, 0), (-1, -1), 5),
    ('RIGHTPADDING', (0, 0), (-1, -1), 5),
    ('TOPPADDING', (0, 0), (-1, -1), 4),
    ('BOTTOMPADDING', (0, 0), (-1, -1), 4),
    ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, colors.HexColor('#f8fafc')]),
]))
story.append(matriz_table)

story.append(Spacer(1, 0.8 * cm))
story.append(P(
    "Conclusión: DualLedger es una aplicación funcional y bien estructurada para la gestión fiscal de compras en "
    "Venezuela, con cobertura sólida del ciclo de compras (OCR, maestros, Libro de Compras, reportes derivados, "
    "activos fijos) y arquitectura offline-first. Los principales puntos a abordar antes de una puesta en "
    "producción son: (1) definir e implementar los módulos pendientes (Retenciones de Trabajadores y Ventas), "
    "(2) validar los formatos fiscales oficiales del SENIAT, (3) asegurar una estrategia de migración de IndexedDB "
    "para clientes existentes, (4) fortalecer la autenticación y la sincronización con PostgreSQL, y (5) revisar "
    "los cambios de UI pendientes de commit. Todas estas observaciones se presentan sin modificar el repositorio.",
    body_style
))

doc.build(story, onFirstPage=footer, onLaterPages=footer)
print("PDF generado correctamente.")