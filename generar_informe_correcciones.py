# -*- coding: utf-8 -*-
"""
Informe tecnico para el equipo de testing:
- hallazgos YA corregidos (con como verificarlos),
- hallazgos PENDIENTES (con recomendacion),
- notas de entorno, datos y credenciales.
Mismo estilo tecnico que el "Informe de pruebas online".
"""

import os
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import cm
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, PageBreak
)
from reportlab.lib.enums import TA_JUSTIFY

BASE = os.path.dirname(os.path.abspath(__file__))
SALIDA = os.path.normpath(os.path.join(BASE, "..", "pdf", "Reportes",
                                      "INFORME-CORRECCIONES-Y-PENDIENTES.pdf"))

styles = getSampleStyleSheet()
AZUL = colors.HexColor('#0b4a8f')
AZUL2 = colors.HexColor('#1a56db')
ROJO = colors.HexColor('#b91c1c')
VERDE = colors.HexColor('#166534')
NARANJA = colors.HexColor('#9a3412')
GRIS = colors.HexColor('#555')

titulo = ParagraphStyle('T', parent=styles['Title'], fontSize=20, alignment=0,
                        textColor=colors.white, spaceAfter=2)
subtitulo = ParagraphStyle('S', parent=styles['Normal'], fontSize=10.5,
                           textColor=colors.HexColor('#dbeafe'), alignment=0)
h1 = ParagraphStyle('H1', parent=styles['Heading1'], fontSize=14, spaceBefore=14,
                    spaceAfter=8, textColor=AZUL)
h2 = ParagraphStyle('H2', parent=styles['Heading2'], fontSize=11.5, spaceBefore=10,
                    spaceAfter=4, textColor=AZUL2)
body = ParagraphStyle('B', parent=styles['Normal'], fontSize=9.3, leading=13,
                      alignment=TA_JUSTIFY, spaceAfter=5)
nota = ParagraphStyle('N', parent=styles['Normal'], fontSize=8.8, leading=12,
                      alignment=TA_JUSTIFY, leftIndent=10, rightIndent=10,
                      spaceBefore=3, spaceAfter=6, backColor=colors.HexColor('#eff6ff'),
                      borderPadding=6, borderWidth=0.5, borderColor=AZUL2)
pie = ParagraphStyle('PI', parent=styles['Normal'], fontSize=7.8, textColor=GRIS)
tc = ParagraphStyle('TC', parent=styles['Normal'], fontSize=8.3, leading=10.5)
th = ParagraphStyle('TH', parent=styles['Normal'], fontSize=8.5, leading=10.5,
                    textColor=colors.white, fontName='Helvetica-Bold')
badge = {
    'ALTA': ParagraphStyle('BA', parent=tc, textColor=colors.white, fontName='Helvetica-Bold', alignment=1),
    'MEDIA': ParagraphStyle('BM', parent=tc, textColor=colors.white, fontName='Helvetica-Bold', alignment=1),
    'BAJA': ParagraphStyle('BB', parent=tc, textColor=colors.white, fontName='Helvetica-Bold', alignment=1),
}


def P(t, s=body):
    return Paragraph(t, s)


def TABLA(data, cw, colores_sev=True):
    t = Table(data, colWidths=cw, repeatRows=1)
    estilo = [
        ('GRID', (0, 0), (-1, -1), 0.4, colors.HexColor('#cbd5e1')),
        ('BACKGROUND', (0, 0), (-1, 0), AZUL),
        ('VALIGN', (0, 0), (-1, -1), 'TOP'),
        ('LEFTPADDING', (0, 0), (-1, -1), 4), ('RIGHTPADDING', (0, 0), (-1, -1), 4),
        ('TOPPADDING', (0, 0), (-1, -1), 4), ('BOTTOMPADDING', (0, 0), (-1, -1), 4),
        ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, colors.HexColor('#f8fafc')]),
    ]
    if colores_sev:
        for i, fila in enumerate(data[1:], start=1):
            txt = str(fila[0])
            if 'ALTA' in txt:
                estilo.append(('BACKGROUND', (0, i), (0, i), ROJO))
            elif 'MEDIA' in txt:
                estilo.append(('BACKGROUND', (0, i), (0, i), NARANJA))
            elif 'BAJA' in txt:
                estilo.append(('BACKGROUND', (0, i), (0, i), GRIS))
            elif 'HECHO' in txt:
                estilo.append(('BACKGROUND', (0, i), (0, i), VERDE))
    t.setStyle(TableStyle(estilo))
    return t


def CABECERA(texto_titulo, texto_sub):
    t = Table(
        [[Paragraph(texto_titulo, titulo)], [Paragraph(texto_sub, subtitulo)]],
        colWidths=[17 * cm]
    )
    t.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, -1), AZUL),
        ('LEFTPADDING', (0, 0), (-1, -1), 12), ('RIGHTPADDING', (0, 0), (-1, -1), 12),
        ('TOPPADDING', (0, 0), (-1, 0), 12), ('BOTTOMPADDING', (0, -1), (-1, -1), 12),
    ]))
    return t


def footer(canvas, doc):
    canvas.saveState()
    canvas.setFont('Helvetica', 7)
    canvas.setFillColor(colors.grey)
    canvas.drawString(2 * cm, 1.1 * cm, "DualLedger - Informe de correcciones y pendientes")
    canvas.drawRightString(A4[0] - 2 * cm, 1.1 * cm, "Página %d" % doc.page)
    canvas.setStrokeColor(AZUL)
    canvas.setLineWidth(0.5)
    canvas.line(2 * cm, 1.5 * cm, A4[0] - 2 * cm, 1.5 * cm)
    canvas.restoreState()


doc = SimpleDocTemplate(SALIDA, pagesize=A4, leftMargin=2 * cm, rightMargin=2 * cm,
                        topMargin=1.6 * cm, bottomMargin=2 * cm,
                        title="Informe de correcciones y pendientes", author="DualLedger")
story = []

# ===================== PORTADA / RESUMEN =====================
story.append(CABECERA("Informe de correcciones y pendientes",
                      "Respuesta al informe de pruebas online del 23/12/2026 · Equipo de testing"))
story.append(Spacer(1, 0.5 * cm))
story.append(P("Este documento responde al <i>Informe de pruebas online 23-12-2026</i>. Se separa lo que "
               "<b>ya está corregido y desplegado</b> (con el modo de verificarlo) de lo que "
               "<b>sigue pendiente</b> (con su recomendación)."))
story.append(P("Entorno verificado: front <font face='Courier'>https://dualledger.munii.workers.dev</font> · "
               "API <font face='Courier'>https://dualledger-api.munii.workers.dev/api</font> · base de datos Neon."))
story.append(Spacer(1, 0.2 * cm))
story.append(TABLA([
    [Paragraph("Estado", th), Paragraph("Cantidad", th), Paragraph("Hallazgos", th)],
    [Paragraph("HECHO", tc), Paragraph("8", tc), Paragraph("H-02, H-04, H-05, H-08, H-10, H-14, H-15(a) y el signo de las notas de crédito", tc)],
    [Paragraph("PARCIAL", tc), Paragraph("1", tc), Paragraph("H-03: el guardado masivo ya bloquea registros con errores; falta el guardado individual y la validación en la API", tc)],
    [Paragraph("ALTA", tc), Paragraph("1", tc), Paragraph("H-01: fallo de preprocesamiento OCR (pendiente de reproducir)")],
    [Paragraph("MEDIA", tc), Paragraph("5", tc), Paragraph("H-06 duplicados · H-07 exactitud de Gemini · H-09 feedback SENIAT · H-11 Excel · H-12 clave IA en localStorage", tc)],
    [Paragraph("BAJA", tc), Paragraph("2", tc), Paragraph("H-13 rate limit del login · H-15(b-f) inconsistencias menores", tc)],
], [3.0 * cm, 2.0 * cm, 12.0 * cm]))
story.append(Spacer(1, 0.3 * cm))
story.append(P("<b>Conclusión:</b> los P0 de integridad visibles en la UI quedaron atendidos en su mayoría: "
               "el panel de Documentos ya muestra los totales reales, el banner de contabilidad ya no "
               "miente, no se guardan registros con errores desde el botón masivo y la credencial fija "
               "de consultor quedó deshabilitada. Sigue pendiente lo que depende del OCR (H-01) y "
               "mejoras de protección (duplicados, clave IA, validación en el servidor)."))
story.append(PageBreak())

# ===================== CORREGIDOS =====================
story.append(P("1. Hallazgos corregidos", h1))
story.append(P("Cada fila indica dónde se corrigió y cómo puede verificarlo el equipo de testing.", ))

CORREGIDOS = [
    ["ID", "Hallazgo", "Corrección", "Cómo verificar"],
    ["H-02\nALTA", "Panel Documentos con resumen en 0 aunque la API devuelve totales",
     "El panel leía nombres de campo que la API no devuelve. Ahora usa documentos, totalComprasIVA, retIVA y creditoFiscalNac.",
     "Guardar documentos, abrir Documentos y comparar con el Dashboard y GET /api/compras/documentos/resumen."],
    ["H-04\nALTA", "Banner 'Todo cuadrado' con asientos descuadrados",
     "El banner se deriva de los asientos reales: si alguno descuadra muestra 'N asiento(s) descuadrados'.",
     "Abrir Contabilizar: hoy aparece '3 asiento(s) descuadrados' (dato real de producción)."],
    ["H-05\nALTA", "Credencial fija consultor/consultor123",
     "La cuenta consultor ya no se siembra con clave fija en producción (solo con DUALLEDGER_CONSULTOR_PASSWORD) y se deshabilitó en la BD.",
     "consultor/consultor123 debe responder 401. Crear usuarios desde Configuración → Usuarios."],
    ["H-08\nMEDIA", "Mojibake en textos de la interfaz (ExtraÃ­dos...)",
     "Se repararon 7 archivos con texto doblemente codificado.",
     "Revisar 'Datos Extraídos', 'Artículos', 'imágenes' en pantalla."],
    ["H-10\nMEDIA", "Filtro de período ocultaba todos los asientos",
     "Al entrar ya no se filtra por el mes actual.",
     "Abrir Contabilizar: debe mostrar '18 de 18 asientos'."],
    ["H-14\nBAJA", "Rutas inválidas caían al Dashboard sin aviso",
     "Nueva página 404 con enlace al Dashboard.",
     "Abrir #/ruta-que-no-existe."],
    ["H-15(a)\nBAJA", "'Importar cuentas' dejaba 1 solo artículo",
     "Los artículos generados van sin uid único y se sobrescribían en IndexedDB. Ahora cada cuenta tiene su uid.",
     "Importar cuentas y comprobar que el contador sube (185)."],
    ["Extra", "Nota de crédito con Ret IVA positiva a pesar del resto negativo",
     "Al clasificar como Nota de Crédito todos los montos (incluida Ret IVA) quedan negativos; volver a Factura los normaliza.",
     "Crear registro, clasificar como NC y revisar los montos."],
]
story.append(TABLA([[Paragraph(str(c).replace("\n", "<br/>"), tc if i else th) for i, c in enumerate(fila)]
                    for fila in CORREGIDOS],
                   [1.7 * cm, 4.4 * cm, 5.9 * cm, 5.0 * cm], colores_sev=True))
story.append(PageBreak())

# ===================== PENDIENTES =====================
story.append(P("2. Hallazgos pendientes", h1))
PENDIENTES = [
    ["ID", "Severidad", "Hallazgo", "Estado / recomendación"],
    ["H-01", "ALTA", "Preprocesamiento OCR con excepción en las 10 imágenes",
     "Pendiente de reproducir con las imágenes de ejemplo. Ya se limitó el consumo de memoria del escalado. Recomendación: capturar dimensiones y archivo en el error, y no depender del fallback."],
    ["H-03", "-", "Resto del guardado de registros inválidos",
     "El botón masivo ya excluye registros con errores. Falta: el guardado individual (icono) y la validación obligatoria en POST /compras/documentos/sync."],
    ["H-06", "MEDIA", "Sin detección de duplicados",
     "Recomendación: hash SHA-256 del archivo + clave fiscal (RIF, tipo, número, control, fecha, total) con confirmación antes de guardar."],
    ["H-07", "MEDIA", "Gemini extrae mal, inventa campos y no es determinista",
     "Depende del modelo/prompt. Mitigado porque el total descuadrado ya no se guarda en masa. Recomendación: temperatura 0, prohibir inferir campos y usar las 10 imágenes como regresión."],
    ["H-09", "MEDIA", "Verificar SENIAT sin feedback",
     "El botón manual muestra error/cancelación; la consulta automática al guardar es silenciosa a propósito. Falta reproducir el caso y mostrar estado (cargando / encontrado / sin coincidencia)."],
    ["H-11", "MEDIA", "Excel del Libro con placeholders y valores no normalizados",
     "Pendiente: sustituir '__/__/__', mapear Tipo de Transacción a códigos SENIAT, importes a 2 decimales y deduplicar antes de exportar."],
    ["H-12", "MEDIA", "Clave de IA en localStorage en claro",
     "Pendiente por arquitectura: moverla al servidor (cifrada) o a sessionStorage con aviso."],
    ["H-13", "BAJA", "401 en consola y login poco informativo",
     "Pendiente: revisar el rate limit del login y manejar el 401 sin error de recurso en consola."],
    ["H-15", "BAJA", "Inconsistencias (b-f): totales de Compras diarias, eje negativo, editor",
     "Pendiente: unificar la fuente de totales, escalar el eje con valores negativos y revisar el editor que borra la razón social."],
]
story.append(TABLA([[Paragraph(str(c).replace("\n", "<br/>"), tc if i else th) for i, c in enumerate(fila)]
                    for fila in PENDIENTES],
                   [1.3 * cm, 1.7 * cm, 4.6 * cm, 9.4 * cm], colores_sev=True))
story.append(Spacer(1, 0.3 * cm))
story.append(P("Nota: el documento que se guardó pese a la advertencia 'El total no coincide…' es el origen de los 3 asientos descuadrados. "
               "Al bloquear el guardado masivo se evita que se sigan generando; los existentes hay que corregirlos o eliminarlos.", nota))
story.append(PageBreak())

# ===================== NOTAS PARA TESTING =====================
story.append(P("3. Notas para el equipo de testing", h1))

story.append(P("3.1 Accesos", h2))
story.append(TABLA([
    [Paragraph("Item", th), Paragraph("Valor", th)],
    [Paragraph("Front", tc), Paragraph("https://dualledger.munii.workers.dev", tc)],
    [Paragraph("API", tc), Paragraph("https://dualledger-api.munii.workers.dev/api", tc)],
    [Paragraph("Usuario admin", tc), Paragraph("admin / la contraseña vigente del equipo", tc)],
    [Paragraph("Usuario consultor", tc), Paragraph("DESHABILITADO en la base. Crear uno nuevo desde Configuración → Usuarios (rol Consultor).", tc)],
    [Paragraph("Empresa", tc), Paragraph("'Empresa matriz y de prueba' (emp-1)", tc)],
], [4 * cm, 13 * cm], colores_sev=False))

story.append(P("3.2 Notas para la próxima ronda", h2))
for t in [
    "<b>Forzar la versión nueva</b> de la PWA al empezar: cerrar todas las pestañas y abrir una vez (o borrar los datos del sitio). Si no, el navegador puede servir una versión anterior.",
    "Los registros con errores ya no se guardan con el botón masivo: para el resto (individual) sigue permitido y está en la lista de pendientes.",
    "El período de pruebas de contabilidad arranca sin filtro: si se elige un mes, el contador muestra cuántos asientos quedan fuera.",
]:
    story.append(Paragraph("• " + t, body))

story.append(P("3.3 Versiones desplegadas al escribir este informe", h2))
story.append(TABLA([
    [Paragraph("Componente", th), Paragraph("Versión / commit", th)],
    [Paragraph("Front", tc), Paragraph("deploy 020a40ec · rama develop", tc)],
    [Paragraph("API", tc), Paragraph("deploy e14d2d1a · commit 8df6897 (sin credencial fija de consultor)", tc)],
    [Paragraph("BD", tc), Paragraph("Neon (producción), esquema 14 migraciones", tc)],
], [4 * cm, 13 * cm], colores_sev=False))
story.append(Spacer(1, 0.6 * cm))
story.append(P("Fin del informe.", pie))

doc.build(story, onFirstPage=footer, onLaterPages=footer)
print("PDF generado:", SALIDA)
