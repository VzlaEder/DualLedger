# -*- coding: utf-8 -*-
"""Genera las diapositivas (PPTX) del informe de DualLedger."""
from pptx import Presentation
from pptx.util import Inches, Pt, Emu
from pptx.dml.color import RGBColor
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR

# Colores
AZUL = RGBColor(0x1A, 0x56, 0xDB)
AZUL_CLARO = RGBColor(0xEE, 0xF2, 0xFF)
ROJO = RGBColor(0xDC, 0x26, 0x26)
NARANJA = RGBColor(0xD9, 0x77, 0x06)
VERDE = RGBColor(0x05, 0x96, 0x69)
GRIS = RGBColor(0x55, 0x55, 0x55)
BLANCO = RGBColor(0xFF, 0xFF, 0xFF)
NEGRO = RGBColor(0x22, 0x22, 0x22)

prs = Presentation()
prs.slide_width = Inches(13.333)
prs.slide_height = Inches(7.5)
blank_layout = prs.slide_layouts[6]

def add_slide(title, subtitle=None):
    slide = prs.slides.add_slide(blank_layout)
    # Barra superior
    bar = slide.shapes.add_shape(1, 0, 0, prs.slide_width, Inches(0.9))  # 1 = rectangulo
    bar.fill.solid()
    bar.fill.fore_color.rgb = AZUL
    bar.line.fill.background()
    tf = bar.text_frame
    tf.text = title
    tf.word_wrap = True
    p = tf.paragraphs[0]
    p.font.size = Pt(28)
    p.font.bold = True
    p.font.color.rgb = BLANCO
    tf.vertical_anchor = MSO_ANCHOR.MIDDLE
    tf.margin_left = Inches(0.4)
    if subtitle:
        sub = slide.shapes.add_textbox(Inches(0.4), Inches(1.0), prs.slide_width - Inches(0.8), Inches(0.5))
        stf = sub.text_frame
        stf.text = subtitle
        stf.paragraphs[0].font.size = Pt(14)
        stf.paragraphs[0].font.color.rgb = GRIS
    # Línea decorativa
    line = slide.shapes.add_shape(1, 0, Inches(0.9), prs.slide_width, Pt(2))
    line.fill.solid()
    line.fill.fore_color.rgb = AZUL
    line.line.fill.background()
    return slide

def add_bullets(slide, items, left=Inches(0.5), top=Inches(1.6), width=Inches(12.4), height=Inches(5.6),
                font_size=16, space_after=8, bullet_color=AZUL):
    tb = slide.shapes.add_textbox(left, top, width, height)
    tf = tb.text_frame
    tf.word_wrap = True
    first = True
    for item in items:
        p = tf.paragraphs[0] if first else tf.add_paragraph()
        first = False
        p.text = item
        p.font.size = Pt(font_size)
        p.font.color.rgb = NEGRO
        p.space_after = Pt(space_after)
        # bullet char
        p.text = "▪  " + item
    return tb

def add_table(slide, data, col_widths, left=Inches(0.5), top=Inches(1.7), width=Inches(12.4),
              header_color=AZUL, font_size=11, row_height=0.35):
    rows = len(data)
    cols = len(data[0])
    shape = slide.shapes.add_table(rows, cols, left, top, width, Inches(row_height * rows))
    table = shape.table
    # Desactivar banda de estilo por defecto
    table.first_row = False
    table.horz_banding = False
    # Anchos de columna
    total = sum(col_widths)
    for i, w in enumerate(col_widths):
        table.columns[i].width = Emu(int(w / total * width))
    for r in range(rows):
        table.rows[r].height = Inches(row_height)
        for c in range(cols):
            cell = table.cell(r, c)
            cell.margin_left = Inches(0.08)
            cell.margin_right = Inches(0.08)
            cell.margin_top = Inches(0.03)
            cell.margin_bottom = Inches(0.03)
            cell.vertical_anchor = MSO_ANCHOR.MIDDLE
            tf = cell.text_frame
            tf.word_wrap = True
            p = tf.paragraphs[0]
            p.text = str(data[r][c])
            if r == 0:
                p.font.size = Pt(font_size)
                p.font.bold = True
                p.font.color.rgb = BLANCO
                cell.fill.solid()
                cell.fill.fore_color.rgb = header_color
            else:
                p.font.size = Pt(font_size)
                p.font.color.rgb = NEGRO
                cell.fill.solid()
                cell.fill.fore_color.rgb = BLANCO if r % 2 == 1 else AZUL_CLARO
    return table

# =========================================================
# Diapositiva 1: Portada
# =========================================================
s = prs.slides.add_slide(blank_layout)
bg = s.shapes.add_shape(1, 0, 0, prs.slide_width, prs.slide_height)
bg.fill.solid()
bg.fill.fore_color.rgb = AZUL
bg.line.fill.background()
tb = s.shapes.add_textbox(Inches(1), Inches(2.2), prs.slide_width - Inches(2), Inches(3))
tf = tb.text_frame
tf.word_wrap = True
p = tf.paragraphs[0]
p.text = "DualLedger"
p.font.size = Pt(48)
p.font.bold = True
p.font.color.rgb = BLANCO
p.alignment = PP_ALIGN.CENTER
p2 = tf.add_paragraph()
p2.text = "Libro de Compras — Extractor de Datos Fiscales"
p2.font.size = Pt(20)
p2.font.color.rgb = BLANCO
p2.alignment = PP_ALIGN.CENTER
p3 = tf.add_paragraph()
p3.space_before = Pt(20)
p3.text = "Informe de Requerimientos Funcionales\nMódulos, Registros y Posibles Fallas"
p3.font.size = Pt(16)
p3.font.color.rgb = AZUL_CLARO
p3.alignment = PP_ALIGN.CENTER
tb4 = s.shapes.add_textbox(Inches(1), Inches(6.2), prs.slide_width - Inches(2), Inches(0.8))
tf4 = tb4.text_frame
p4 = tf4.paragraphs[0]
p4.text = "Análisis de solo lectura — sin modificar el repositorio\nVersión 1.0.0 · PWA offline-first (Vue 3 + Vite) · Mercado venezolano"
p4.font.size = Pt(12)
p4.font.color.rgb = BLANCO
p4.alignment = PP_ALIGN.CENTER

# =========================================================
# Diapositiva 2: Resumen del proyecto
# =========================================================
s = add_slide("1. Resumen del Proyecto", "Alcance y credenciales de acceso")
add_bullets(s, [
    "PWA para empresas venezolanas que necesitan digitalizar y procesar documentos fiscales de compra.",
    "OCR dual: Gemini AI (nube) con fallback automático a Tesseract.js (local).",
    "Genera archivo Excel en formato “Libro de Compras” listo para declaración fiscal (SENIAT).",
    "Arquitectura offline-first: IndexedDB local + sincronización con Express + PostgreSQL.",
    "Si la API falla, las operaciones se encolan en syncQueue.",
], font_size=16)
# Tabla credenciales
add_table(s, [
    ["Usuario", "Contraseña", "Rol"],
    ["admin", "admin123", "Administrador (Configuración: Usuarios y Roles)"],
    ["consultor", "consultor123", "Consultor (lectura general)"],
], col_widths=[2.2, 2.2, 8.0], top=Inches(4.2), row_height=0.5, font_size=13)

# =========================================================
# Diapositiva 3: RF 01-04
# =========================================================
s = add_slide("2. Requerimientos Funcionales (RF-01 a RF-04)", "Acceso, Dashboard, OCR y Maestros")
add_bullets(s, [
    "RF-01: Login, control de acceso por rol, sesión sin persistencia (vuelve a #/login al recargar).",
    "RF-02: Dashboard con KPI y tarjetas informativas (referencia).",
    "RF-03: Subida de imágenes (máx. 10 MB) y PDF (máx. 25 MB), OCR dual, 28 campos base por documento,",
    "       tipos de documento (factura, nota de crédito/débito, reporte Z), aviso sonoro, historial en IndexedDB.",
    "RF-04: Catálogo de artículos, alta/edición/eliminación, importación del plan de cuentas,",
    "       vínculo C.C Compra / C.C Venta, ficha por pestañas.",
    "RF-05: Maestro de proveedores, validación de RIF, consulta SENIAT con captcha y caché PostgreSQL,",
    "       retención IVA (75 % / 100 %), concepto ISLR, días de crédito.",
], font_size=14)

# =========================================================
# Diapositiva 4: RF 06-09
# =========================================================
s = add_slide("3. Requerimientos Funcionales (RF-06 a RF-09)", "Compras diarias, reportes y CxP")
add_bullets(s, [
    "RF-06: Documentos no fiscales (recibos/tickets) offline-first; NO entran al Libro de Compras.",
    "RF-07: Compras diarias — Libro de Compras, filtros, ficha con 6 pestañas, retenciones IVA/ISLR automáticas,",
    "       estados BORRADOR/VALIDADO/ENVIADO/ANULADO, sincronización por lote.",
    "RF-08: Relación de Gastos (solo lectura) — gastos deducibles / no deducibles, filtros, resumen mensual,",
    "       IVA acreditable vs no acreditable, exportación CSV e impresión.",
    "RF-09: CxP (solo lectura) — saldos y vencimientos, saldo = total + IGTF − retenciones, aging,",
    "       agrupaciones, exportación CSV. No registra pagos ni abonos.",
], font_size=14)

# =========================================================
# Diapositiva 5: RF 10-13
# =========================================================
s = add_slide("4. Requerimientos Funcionales (RF-10 a RF-13)", "Activos fijos, módulos pendientes y SENIAT")
add_bullets(s, [
    "RF-10: Activos Fijos — alta/edición, depreciación derivada (no persistida), tabla anual,",
    "       cuentas contables vinculadas, exportación CSV e impresión.",
    "RF-11: Retenciones (Trabajadores) y Ventas — placeholders sin implementar.",
    "RF-12: Configuración (solo Administrador) — Usuarios y Roles (vista demo).",
    "RF-13: Proxy local Express (/api) para consulta SENIAT, caché rif_cache en PostgreSQL,",
    "       normalización de RIF sin guiones, inicialización automática de BD al arrancar.",
], font_size=14)

# =========================================================
# Diapositiva 6: Tabla de registros
# =========================================================
s = add_slide("5. Módulos, Registros y Persistencia", "Correspondencia Módulo ↔ Tabla ↔ Store IndexedDB")
add_table(s, [
    ["Módulo", "Tabla PostgreSQL", "Store IndexedDB", "Clave primaria"],
    ["Caché RIF SENIAT", "rif_cache", "—", "rif"],
    ["Plan de cuentas", "cuentas_contables", "cuentas", "codigo"],
    ["Conceptos ISLR", "conceptos_islr", "conceptosIslr", "codigo"],
    ["Proveedores", "proveedores", "proveedores", "rif"],
    ["Libro de Compras", "compras_documentos", "comprasDocumentos", "uid"],
    ["Documentos no fiscales", "documentos_no_fiscales", "documentosNoFiscales", "uid"],
    ["Artículos", "articulos", "articulos", "uid"],
    ["Activos Fijos", "activos_fijos", "activosFijos", "uid"],
    ["Sync (offline)", "—", "syncQueue", "id (autoIncrement)"],
], col_widths=[3.4, 3.6, 3.4, 2.0], top=Inches(1.6), row_height=0.5, font_size=12)

# =========================================================
# Diapositiva 7: Posibles fallas (1)
# =========================================================
s = add_slide("6. Posibles Fallas y Riesgos (1 de 2)", "Arquitectura, persistencia y OCR")
add_bullets(s, [
    "F-01: Autenticación en memoria sin persistencia — sesión se pierde al recargar.",
    "F-02: PostgreSQL no disponible en entorno actual — rutas /api responden 500.",
    "F-03: IndexedDB v5 sin migración automática — clientes previos no tendrán store activosFijos.",
    "F-04: syncQueue sin procesar — riesgo de pérdida de datos si se limpia IndexedDB sin sincronizar.",
    "F-05: Dependencia de API externa Gemini — rate limits y cupos gratuitos.",
    "F-06: Fallback Tesseract.js menos preciso en manuscritos y más lento.",
    "F-07: Límite de tamaño (10 MB imagen / 25 MB PDF) y 1024 tokens de respuesta.",
    "F-08: Confusión de caracteres (0/8, O/D) en extracción de RIF, facturas y montos.",
], font_size=13, space_after=6)

# =========================================================
# Diapositiva 8: Posibles fallas (2)
# =========================================================
s = add_slide("7. Posibles Fallas y Riesgos (2 de 2)", "Lógica fiscal, módulos pendientes y UX")
add_bullets(s, [
    "F-09: Retención ISLR sin columna propia (viaja en payload JSONB) — difícil de consultar en SQL.",
    "F-10: Signos de notas de crédito — CxP debía ajustar el signo para no duplicarlo.",
    "F-11: IVA no acreditable en Relación de Gastos — requiere validación contable.",
    "F-12: Formatos fiscales SENIAT no definidos (Libro formal, TXT retenciones IVA, XML ISLR).",
    "F-13: Retenciones (Trabajadores) sin definir — brecha funcional.",
    "F-14: Módulo Ventas sin implementar — flujo incompleto (sin ventas/CxC).",
    "F-15: CxP sin pagos ni abonos — no hay control real de cancelación de obligaciones.",
    "F-16: Roles y usuarios en demo — seguridad limitada, sin persistencia real.",
], font_size=13, space_after=6)

# =========================================================
# Diapositiva 9: Puntos a abordar (Alta)
# =========================================================
s = add_slide("8. Puntos a Abordar — Prioridad Alta", "Crítico para operación en producción")
add_bullets(s, [
    "P-01: Definir y documentar alcance de Retenciones (Trabajadores) [RF-11.1].",
    "P-02: Definir y documentar alcance del módulo Ventas [RF-11.2].",
    "P-03: Validar formatos fiscales SENIAT (Libro formal, TXT retenciones IVA, XML ISLR) [RF-07, RF-08].",
    "P-04: Estrategia de migración de IndexedDB (incrementar DB_VERSION de 5 a 6) [F-03].",
    "P-05: Disponibilidad de PostgreSQL y sincronización offline-first [F-02, RF-13].",
], font_size=15, bullet_color=ROJO, space_after=10)

# =========================================================
# Diapositiva 10: Puntos a abordar (Media/Baja)
# =========================================================
s = add_slide("9. Puntos a Abordar — Prioridad Media y Baja", "Robustez, calidad y mantenimiento")
add_bullets(s, [
    "Media — P-06: Autenticación persistente y gestión de usuarios reales.",
    "Media — P-07: CxP con registro de pagos y abonos.",
    "Media — P-08: Mejoras en OCR (reintentos Gemini, validación de campos críticos).",
    "Media — P-09: Trazabilidad de retenciones ISLR (columnas dedicadas).",
    "Media — P-10: Exportación e impresión consistentes en todos los reportes.",
    "Baja — P-11: Historial de exportaciones y limpieza de syncQueue.",
    "Baja — P-12: Cobertura de pruebas (incluir Plan de Cuentas .xls o mockearlo).",
    "Baja — P-13: Indicador de estado de conexión/sincronización en UI.",
    "Baja — P-14: Optimización del build (code-splitting).",
    "Baja — P-15: Revisar y commitear cambios pendientes de UI.",
], font_size=13, space_after=5)

# =========================================================
# Diapositiva 11: Matriz de trazabilidad
# =========================================================
s = add_slide("10. Matriz de Trazabilidad", "Módulo → Requerimiento → Falla posible")
add_table(s, [
    ["Módulo", "Requerimiento", "Registros principales", "Fallas principales"],
    ["Login / Acceso", "RF-01", "usuarios (memoria)", "F-01, F-16"],
    ["Procesar (OCR)", "RF-03", "registros OCR temporales", "F-05 a F-08"],
    ["Artículos", "RF-04", "articulos", "—"],
    ["Proveedores", "RF-05", "proveedores", "F-05 (SENIAT)"],
    ["Documentos no fiscales", "RF-06", "documentos_no_fiscales", "—"],
    ["Compras diarias", "RF-07", "compras_documentos", "F-09, F-10"],
    ["Relación de Gastos", "RF-08", "(derivado)", "F-11"],
    ["CxP", "RF-09", "(derivado)", "F-10, F-15"],
    ["Activos Fijos", "RF-10", "activos_fijos", "—"],
    ["Retenciones (Trabajadores)", "RF-11.1", "— (pendiente)", "F-13"],
    ["Ventas", "RF-11.2", "— (pendiente)", "F-14"],
], col_widths=[3.6, 2.2, 3.4, 3.2], top=Inches(1.6), row_height=0.52, font_size=11)

# =========================================================
# Diapositiva 12: Conclusión
# =========================================================
s = add_slide("11. Conclusión", "Hallazgos clave y recomendación")
add_bullets(s, [
    "DualLedger es una aplicación funcional y bien estructurada para la gestión fiscal de compras en Venezuela.",
    "Cobertura sólida del ciclo de compras: OCR, maestros, Libro de Compras, reportes derivados y activos fijos.",
    "Arquitectura offline-first con IndexedDB y sincronización con PostgreSQL.",
    "Antes de producción se deben implementar los módulos pendientes (Retenciones de Trabajadores y Ventas),",
    "validar formatos fiscales SENIAT, definir estrategia de migración de IndexedDB y fortalecer autenticación.",
    "Informe elaborado sin modificar el repositorio.",
], font_size=15, space_after=10)
# Footer diapositiva
tb = s.shapes.add_textbox(Inches(0.5), prs.slide_height - Inches(0.5), prs.slide_width - Inches(1), Inches(0.4))
tf = tb.text_frame
p = tf.paragraphs[0]
p.text = "DualLedger — Informe de Requerimientos Funcionales | Análisis de solo lectura"
p.font.size = Pt(10)
p.font.color.rgb = GRIS
p.alignment = PP_ALIGN.CENTER

prs.save("Presentacion_DualLedger_Requisitos_Funcionales.pptx")
print("Presentación generada correctamente.")