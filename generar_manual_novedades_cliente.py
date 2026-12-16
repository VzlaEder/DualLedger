# -*- coding: utf-8 -*-
"""
Genera el MANUAL PARA EL CLIENTE de las novedades:
  - Multiempresa (cada cliente con sus datos separados)
  - Verificación SENIAT renovada (nuevo portal)
  - Módulos nuevos (Plan de Cuentas, Artículos, Nómina, Contabilizar,
    Exportación, Retenciones, ...)
Capturas reales con datos de GRUPO HIERROCA.
"""

import os
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import cm
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle,
    PageBreak, Image, KeepTogether
)
from reportlab.lib.enums import TA_CENTER, TA_JUSTIFY

# ------------------------------------------------------------
# Rutas
# ------------------------------------------------------------
BASE = os.path.dirname(os.path.abspath(__file__))
CAPTURAS = os.path.normpath(os.path.join(BASE, "..", "pdf", "capturas"))
CAPTURAS_NUEVAS = os.path.normpath(os.path.join(BASE, "..", "pdf", "capturas-nuevas"))
SALIDA = os.path.normpath(os.path.join(
    BASE, "..", "pdf", "Reportes",
    "MANUAL-CLIENTE-Novedades-SENIAT-Multiempresa.pdf"))
ANCHO_IMG = 16.5 * cm

# ------------------------------------------------------------
# Estilos
# ------------------------------------------------------------
styles = getSampleStyleSheet()
AZUL = colors.HexColor('#1a56db')
AZUL2 = colors.HexColor('#2563eb')
VERDE = colors.HexColor('#0f766e')
NARANJA = colors.HexColor('#ea580c')
GRIS = colors.HexColor('#555')
GRIS_CLARO = colors.HexColor('#f8fafc')

title_style = ParagraphStyle('T', parent=styles['Title'], fontSize=26,
                             spaceAfter=12, alignment=TA_CENTER, textColor=AZUL)
subtitle_style = ParagraphStyle('S', parent=styles['Normal'], fontSize=14,
                                alignment=TA_CENTER, textColor=GRIS, spaceAfter=8)
h1 = ParagraphStyle('H1', parent=styles['Heading1'], fontSize=18, spaceBefore=18,
                    spaceAfter=10, textColor=AZUL)
h2 = ParagraphStyle('H2', parent=styles['Heading2'], fontSize=14, spaceBefore=14,
                    spaceAfter=6, textColor=AZUL2)
body = ParagraphStyle('B', parent=styles['Normal'], fontSize=10.5, leading=15,
                      alignment=TA_JUSTIFY, spaceAfter=6)
nota = ParagraphStyle('N', parent=styles['Normal'], fontSize=10, leading=14,
                      alignment=TA_JUSTIFY, leftIndent=12, rightIndent=12,
                      spaceBefore=4, spaceAfter=8, backColor=colors.HexColor('#eff6ff'),
                      borderPadding=8, borderWidth=0.5, borderColor=AZUL2)
paso = ParagraphStyle('PS', parent=styles['Normal'], fontSize=10.5, leading=15,
                      leftIndent=18, spaceBefore=2, spaceAfter=2)
pie = ParagraphStyle('PI', parent=styles['Normal'], fontSize=8.5, leading=11,
                     alignment=TA_CENTER, textColor=GRIS, spaceBefore=2, spaceAfter=10)
tc = ParagraphStyle('TC', parent=styles['Normal'], fontSize=10, leading=13)
th = ParagraphStyle('TH', parent=styles['Normal'], fontSize=10, leading=13,
                    textColor=colors.white, fontName='Helvetica-Bold')


def P(t, s=body):
    return Paragraph(t, s)


def NUEVO(t):
    return Paragraph("<b>✨ NUEVO</b> " + t, nota)


def MEJORA(t):
    return Paragraph("<b>🔧 MEJORADO</b> " + t,
                     ParagraphStyle('MJ', parent=nota,
                                    backColor=colors.HexColor('#ecfdf5'),
                                    borderColor=VERDE))


def TABLA(data, cw, hc='#1a56db'):
    t = Table(data, colWidths=cw, repeatRows=1)
    t.setStyle(TableStyle([
        ('GRID', (0, 0), (-1, -1), 0.4, colors.HexColor('#cbd5e1')),
        ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor(hc)),
        ('VALIGN', (0, 0), (-1, -1), 'TOP'),
        ('LEFTPADDING', (0, 0), (-1, -1), 6), ('RIGHTPADDING', (0, 0), (-1, -1), 6),
        ('TOPPADDING', (0, 0), (-1, -1), 5), ('BOTTOMPADDING', (0, 0), (-1, -1), 5),
        ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, GRIS_CLARO]),
    ]))
    return t


def CAPTURA(nombre, leyenda, carpeta=None):
    ruta = os.path.join(carpeta or CAPTURAS, nombre)
    if not os.path.exists(ruta):
        return P("<i>[Falta la captura %s]</i>" % nombre, pie)
    from reportlab.lib.utils import ImageReader
    ir = ImageReader(ruta)
    iw, ih = ir.getSize()
    alto = ANCHO_IMG * ih / iw
    return KeepTogether([
        Image(ruta, width=ANCHO_IMG, height=alto),
        P(leyenda, pie),
    ])


def footer(canvas, doc):
    canvas.saveState()
    canvas.setFont('Helvetica', 7.5)
    canvas.setFillColor(colors.grey)
    canvas.drawString(2 * cm, 1.1 * cm,
                      "DualLedger - Novedades para el Cliente")
    canvas.drawRightString(A4[0] - 2 * cm, 1.1 * cm, "Página %d" % doc.page)
    canvas.setStrokeColor(AZUL)
    canvas.setLineWidth(0.5)
    canvas.line(2 * cm, 1.5 * cm, A4[0] - 2 * cm, 1.5 * cm)
    canvas.restoreState()


doc = SimpleDocTemplate(
    SALIDA, pagesize=A4,
    leftMargin=2 * cm, rightMargin=2 * cm, topMargin=1.8 * cm, bottomMargin=2 * cm,
    title="Novedades DualLedger", author="DualLedger")

story = []

# ============================================================
# PORTADA
# ============================================================
story.append(Spacer(1, 2.4 * cm))
story.append(P("DualLedger", title_style))
story.append(P("Novedades de la aplicación", subtitle_style))
story.append(P("Multiempresa · Verificación SENIAT · Nuevos módulos", subtitle_style))
story.append(Spacer(1, 1.0 * cm))
story.append(TABLA([
    [Paragraph("Qué encontrarás", th), Paragraph("Página", th)],
    [Paragraph("1. Multiempresa: cada cliente con sus datos separados", tc), Paragraph("2", tc)],
    [Paragraph("2. Verificación de RIF en el SENIAT (portal actualizado)", tc), Paragraph("4", tc)],
    [Paragraph("3. Plan de Cuentas", tc), Paragraph("6", tc)],
    [Paragraph("4. Artículos vinculados a la contabilidad", tc), Paragraph("8", tc)],
    [Paragraph("5. Compras con sugerencia de cuenta", tc), Paragraph("10", tc)],
    [Paragraph("6. Nómina", tc), Paragraph("11", tc)],
    [Paragraph("7. Contabilizar y Exportar", tc), Paragraph("12", tc)],
    [Paragraph("8. Retenciones", tc), Paragraph("14", tc)],
], [14 * cm, 2.5 * cm]))
story.append(Spacer(1, 0.8 * cm))
story.append(P("Documento preparado con capturas reales del sistema, usando datos de "
               "GRUPO HIERROCA, C.A. (RIF J-500821484)."))
story.append(P("Diciembre 2026", subtitle_style))
story.append(PageBreak())

# ============================================================
# 1. MULTIEMPRESA
# ============================================================
story.append(P("1. Multiempresa: cada cliente con sus datos separados", h1))
story.append(NUEVO("La aplicación ahora permite trabajar con <b>varias empresas o clientes</b> "
                   "desde el mismo usuario, <b>sin cerrar sesión</b>."))
story.append(P("Cada empresa tiene su propia <b>base de datos independiente</b>: los artículos, "
               "proveedores, facturas, parámetros, plan de cuentas, empleados y nóminas de un cliente "
               "<b>nunca se mezclan</b> con los de otro. Al cambiar de empresa, la pantalla se recarga "
               "automáticamente con la información del cliente elegido."))
story.append(P("Beneficios", h2))
for t in [
    "Cambio de cliente en <b>2 clics</b>, sin volver a iniciar sesión (a diferencia de otros sistemas que obligan a salir y entrar).",
    "Los datos de cada cliente quedan <b>aislados</b>: si un cliente revisa su información, no ve la de otro.",
    "Cada empresa puede tener su <b>propio</b> login de referencia, su plan de cuentas y su configuración.",
    "Al crear una empresa se registran: <b>nombre, RIF, período fiscal, y opcionalmente logo, firma y sello digital</b>.",
]:
    story.append(Paragraph("• " + t, paso))
story.append(Spacer(1, 0.3 * cm))
story.append(CAPTURA("10-empresa-selector.png",
                     "Selector de empresa: al entrar se elige el cliente con el que se va a trabajar."))
story.append(CAPTURA("11-empresa-switcher.png",
                     "Cambio de empresa desde el encabezado, sin cerrar sesión."))
story.append(PageBreak())

# ============================================================
# 2. SENIAT
# ============================================================
story.append(P("2. Verificación de RIF en el SENIAT (portal actualizado)", h1))
story.append(MEJORA("La consulta de RIF se adaptó al <b>nuevo portal del SENIAT</b>, "
                    "así que vuelve a funcionar: al verificar un RIF se completan automáticamente "
                    "la razón social, el % de contribución y la condición del contribuyente."))
story.append(P("Cómo funciona", h2))
for t in [
    "En cualquier factura o registro, escribe el <b>RIF</b> del proveedor y pulsa <b>🏛 Verificar SENIAT</b>.",
    "La aplicación te muestra un <b>código de verificación (captcha)</b> que debes escribir tal como aparece.",
    "Con el código validado, se consulta el RIF y los datos se rellenan solos en el registro.",
    "Si el RIF ya fue consultado antes, se reutiliza el resultado (sin captcha) para ahorrar tiempo.",
]:
    story.append(Paragraph("• " + t, paso))
story.append(Spacer(1, 0.3 * cm))
story.append(CAPTURA("n1_seniat_config.png",
                     "Configuración del SENIAT: solo se define la URL base del servicio; las demás rutas se arman solas.",
                     CAPTURAS_NUEVAS))
story.append(CAPTURA("captcha_seniat.jpg",
                     "Ejemplo del código de verificación que muestra el SENIAT.",
                     CAPTURAS_NUEVAS))
story.append(P("Resultado real obtenido con el RIF de la empresa (J500821484):", h2))
story.append(TABLA([
    [Paragraph("Campo", th), Paragraph("Valor devuelto por el SENIAT", th)],
    [Paragraph("RIF", tc), Paragraph("J500821484", tc)],
    [Paragraph("Nombre / Razón Social", tc), Paragraph("<b>GRUPO HIERROCA, C.A</b>", tc)],
    [Paragraph("% Contribución", tc), Paragraph("<b>75 %</b>", tc)],
    [Paragraph("Condición", tc), Paragraph("<b>CONTRIBUYENTE ESPECIAL</b>", tc)],
    [Paragraph("Actividad económica", tc), Paragraph("Venta al por mayor de materiales de construcción, artículos de ferretería y equipo y materiales de fontanería y calefacción", tc)],
    [Paragraph("Nota", tc), Paragraph("La condición de este contribuyente requiere la retención del 75 % del impuesto causado.", tc)],
], [5.2 * cm, 11.3 * cm], hc='#0f766e'))
story.append(Spacer(1, 0.2 * cm))
story.append(NUEVO("El RIF se valida antes de consultar: se acepta <b>J500821484</b> o la forma "
                   "oficial <b>J-500821484-4</b> (se descarta el dígito de verificación final)."))
story.append(PageBreak())

# ============================================================
# 3. PLAN DE CUENTAS
# ============================================================
story.append(P("3. Plan de Cuentas", h1))
story.append(NUEVO("El plan de cuentas contable es <b>universal y flexible</b>: se puede crear, "
                   "editar, eliminar, exportar y reordenar la jerarquía a gusto del contador."))
story.append(P("Incluye el <b>plan de cuentas real</b> del cliente cargado de fábrica (185 cuentas), "
               "con sus niveles 1-4 (Activo, Pasivo, Patrimonio, Ingresos, Gastos...), de modo que "
               "no hay que digitarlo a mano."))
for t in [
    "Jerarquía por niveles con <b>reordenamiento</b> (por ejemplo, mover una cuenta de Pasivo a Capital).",
    "Cada cuenta indica si es de <b>movimiento</b> o de agrupación, y si está activa.",
    "Los cambios se aplican en una <b>sola operación</b>: si algo falla, no queda a medias.",
    "Al borrar una cuenta, el sistema avisa si tiene hijas o si otra parte de la aplicación la está usando.",
]:
    story.append(Paragraph("• " + t, paso))
story.append(Spacer(1, 0.3 * cm))
story.append(CAPTURA("01-plan-cuentas.png", "Árbol del plan de cuentas con la jerarquía completa."))
story.append(CAPTURA("02-plan-cuentas-nueva.png", "Alta de una cuenta nueva indicando padre, nivel y datos."))
story.append(PageBreak())

# ============================================================
# 4. ARTÍCULOS
# ============================================================
story.append(P("4. Artículos vinculados a la contabilidad", h1))
story.append(NUEVO("Los artículos ahora se conectan con el <b>plan de cuentas</b>: al crear un artículo "
                   "se hereda la configuración genérica del plan universal y se define su cuenta contable."))
for t in [
    "Cada artículo puede tener sus <b>cuentas de compra y venta</b> asociadas.",
    "Al eliminar un artículo se hace un <b>borrado físico completo</b> (no queda basura en la base).",
    "Los proveedores también aceptan una <b>cuenta contable predeterminada</b>.",
    "El sistema <b>aprende</b> de los registros anteriores: sugiere la cuenta según la relación proveedor / artículo.",
]:
    story.append(Paragraph("• " + t, paso))
story.append(Spacer(1, 0.3 * cm))
story.append(CAPTURA("04-articulos-herencia.png",
                     "Artículo con las cuentas contables heredadas del plan universal."))
story.append(CAPTURA("03-proveedores-cuenta.png",
                     "Proveedor con su cuenta contable predeterminada."))
story.append(PageBreak())

# ============================================================
# 5. COMPRAS
# ============================================================
story.append(P("5. Compras con sugerencia de cuenta", h1))
story.append(NUEVO("Al registrar una factura de compra, el sistema <b>sugiere la cuenta contable</b> "
                   "del proveedor o del artículo según lo que se eligió otras veces."))
for t in [
    "Miniatura de la imagen o escaneo de cada factura procesada.",
    "Signo negativo ( - ) para los montos que corresponden, según el tipo de documento.",
    "Campo de <b>dirección fiscal</b> del proveedor y edición de la <b>fecha del comprobante</b>.",
    "Validación automática de IVA, crédito fiscal y totales mientras se edita.",
    "Soporte de varias alícuotas de IVA en una misma factura (base nacional, importación y no gravadas).",
    "Tipos de documento: factura, nota de crédito y nota de débito.",
]:
    story.append(Paragraph("• " + t, paso))
story.append(Spacer(1, 0.3 * cm))
story.append(CAPTURA("05-compras-sugerencia.png",
                     "Sugerencia de cuenta contable al procesar una compra."))
story.append(PageBreak())

# ============================================================
# 6. NÓMINA
# ============================================================
story.append(P("6. Nómina", h1))
story.append(NUEVO("Módulo completo de nómina: gestión de empleados, conceptos editables y cálculo "
                   "por período, con la retención de ISLR de los trabajadores."))
for t in [
    "Ficha de empleado: cédula, nombre, cargo, departamento, fecha de ingreso, salario base e integral, banco y datos de ISLR.",
    "Conceptos de asignación y deducción <b>totalmente editables</b> (fijos, porcentuales o por fórmula).",
    "Cálculo por período con totales de asignaciones, deducciones, ISLR y <b>neto a pagar</b>.",
    "Estados de la nómina: borrador, calculada, pagada o anulada.",
]:
    story.append(Paragraph("• " + t, paso))
story.append(Spacer(1, 0.3 * cm))
story.append(CAPTURA("12-nomina-calculo.png", "Cálculo de una nómina con sus totales."))
story.append(PageBreak())

# ============================================================
# 7. CONTABILIZAR Y EXPORTAR
# ============================================================
story.append(P("7. Contabilizar y Exportar", h1))
story.append(NUEVO("Módulo <b>Contabilizar</b>: genera los asientos contables a partir de las compras, "
                   "las retenciones y la nómina, con su ciclo de vida (contabilizado / anulado)."))
story.append(NUEVO("Exportación multiformato: reportes, libros y comprobantes en "
                   "<b>Excel (.xlsx), PDF, TXT y XML</b>, listos para las declaraciones fiscales."))
story.append(Spacer(1, 0.3 * cm))
story.append(CAPTURA("13-contabilizar.png", "Vista de Contabilizar con los asientos generados."))
story.append(CAPTURA("14-exportacion.png", "Centro de exportación con los formatos disponibles."))
story.append(PageBreak())

# ============================================================
# 8. RETENCIONES
# ============================================================
story.append(P("8. Retenciones", h1))
story.append(NUEVO("Generación de archivos para el portal del SENIAT: <b>TXT de IVA</b> y "
                   "<b>XML de ISLR</b>, más los comprobantes en PDF."))
for t in [
    "Se elige el intervalo de fechas y se generan los archivos del período.",
    "Comprobante de retención imprimible / guardable en PDF con los datos del proveedor.",
    "Módulo aparte de <b>Retenciones a Trabajadores</b> para pagos a personas fuera de la nómina.",
]:
    story.append(Paragraph("• " + t, paso))
story.append(Spacer(1, 0.3 * cm))
story.append(CAPTURA("15-retenciones-modal.png", "Detalle del comprobante de retención."))
story.append(CAPTURA("16-retenciones-listado.png", "Listado de retenciones del período."))
story.append(CAPTURA("06-maestros-islr.png", "Maestro de conceptos de retención ISLR."))
story.append(PageBreak())

# ============================================================
# CIERRE
# ============================================================
story.append(P("Recomendaciones de uso", h1))
for t in [
    "Trabaja siempre con la <b>empresa correcta seleccionada</b> (se ve el nombre en el encabezado).",
    "Si la API o la base de datos no responde, la aplicación <b>guarda en cola</b> y sincroniza sola al volver la conexión.",
    "Haz copia de seguridad periódica de la carpeta de datos.",
    "Ante un RIF que no se puede verificar, espera unos minutos: el SENIAT limita consultas seguidas.",
]:
    story.append(Paragraph("• " + t, paso))
story.append(Spacer(1, 0.5 * cm))
story.append(NUEVO("En camino: la <b>empresa matriz</b>, que permitirá crear empresas nuevas con datos "
                   "predeterminados y actualizarlos en todas sus hijas de una vez."))
story.append(Spacer(1, 1.2 * cm))
story.append(P("DualLedger · Libro de Compras y módulos contables", subtitle_style))

doc.build(story, onFirstPage=footer, onLaterPages=footer)
print("PDF generado:", SALIDA)
