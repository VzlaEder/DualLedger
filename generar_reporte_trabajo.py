# -*- coding: utf-8 -*-
"""Genera el reporte de trabajo detallado para DualLedger - Seccion 1.4 Reportes."""
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import cm
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, PageBreak, ListFlowable, ListItem
)
from reportlab.lib.enums import TA_CENTER, TA_JUSTIFY, TA_LEFT

styles = getSampleStyleSheet()

title_style = ParagraphStyle('TitleC', parent=styles['Title'], fontSize=20, spaceAfter=14, alignment=TA_CENTER, textColor=colors.HexColor('#1a56db'))
subtitle_style = ParagraphStyle('SubC', parent=styles['Normal'], fontSize=11, alignment=TA_CENTER, textColor=colors.HexColor('#555555'), spaceAfter=10)
h1_style = ParagraphStyle('H1C', parent=styles['Heading1'], fontSize=14, spaceBefore=16, spaceAfter=8, textColor=colors.HexColor('#1a56db'))
h2_style = ParagraphStyle('H2C', parent=styles['Heading2'], fontSize=12, spaceBefore=10, spaceAfter=6, textColor=colors.HexColor('#2563eb'))
h3_style = ParagraphStyle('H3C', parent=styles['Heading3'], fontSize=11, spaceBefore=8, spaceAfter=4, textColor=colors.HexColor('#0891b2'))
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
    canvas.drawString(2*cm, 1.2*cm, "DualLedger - Reporte de Trabajo - Seccion 1.4 Reportes")
    canvas.drawRightString(A4[0]-2*cm, 1.2*cm, f"Pagina {doc.page}")
    canvas.setStrokeColor(colors.HexColor('#1a56db'))
    canvas.setLineWidth(0.5)
    canvas.line(2*cm, 1.6*cm, A4[0]-2*cm, 1.6*cm)
    canvas.restoreState()

def make_table(data, col_widths, header_color='#1a56db', font_size=8):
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
    "REPORTE-TRABAJO-DualLedger-Seccion1.4-Reportes.pdf",
    pagesize=A4, leftMargin=2*cm, rightMargin=2*cm, topMargin=2*cm, bottomMargin=2.2*cm,
    title="Reporte de Trabajo - DualLedger Seccion 1.4 Reportes",
    author="Analisis funcional"
)

story = []

# ============ PORTADA ============
story.append(Spacer(1, 1.5*cm))
story.append(P("REPORTE DE TRABAJO", title_style))
story.append(P("DualLedger — Módulo Compras · Sección 1.4 Reportes", subtitle_style))
story.append(Spacer(1, 0.5*cm))

info = [
    [P("<b>Documento:</b>", table_cell), P("Plan de trabajo detallado — Completar Sección 1.4 (Reportes) del manual", table_cell)],
    [P("<b>Proyecto:</b>", table_cell), P("DualLedger v1.0.0 — PWA offline-first (Vue 3 + Vite)", table_cell)],
    [P("<b>Fuente:</b>", table_cell), P("MANUAL DE PROCEDIMIENTO MODULO COMPRAS (15 páginas)", table_cell)],
    [P("<b>Estado actual:</b>", table_cell), P("90% completo — 4 fallas críticas en Sección 1.4", table_cell)],
    [P("<b>Fecha:</b>", table_cell), P("06 de diciembre de 2026", table_cell)],
]
t = make_table(info, [3.5*cm, 13*cm])
story.append(t)
story.append(Spacer(1, 0.6*cm))

story.append(P(
    "Este reporte detalla las 4 fallas críticas identificadas en la Sección 1.4 (Reportes) del manual de "
    "procedimiento, con especificaciones técnicas exactas, archivos a modificar, código de referencia y "
    "criterios de aceptación para cada tarea. Está diseñado para ser utilizado como guía de trabajo directa.",
    body_style
))

story.append(PageBreak())

# ============ 1. RESUMEN EJECUTIVO ============
story.append(P("1. Resumen Ejecutivo", h1_style))
story.append(P(
    "La aplicación DualLedger implementa exitosamente las secciones 1.1 (Artículos), 1.2 (Proveedores) "
    "y 1.3 (Compras Diarias) del manual de procedimiento. Sin embargo, la <b>Sección 1.4 (Reportes)</b> "
    "tiene 4 fallas críticas que impiden el cumplimiento completo del manual: la generación de archivos "
    "TXT (Retenciones IVA) y XML (Retenciones ISLR) para el portal del SENIAT, la vista de reporte de "
    "retenciones con botón \"generar\", y la visualización de comprobantes desde un listado.",
    body_style
))

resumen_data = [
    [P("<b>#</b>", table_header), P("<b>Falla</b>", table_header), P("<b>Sección</b>", table_header), P("<b>Prioridad</b>", table_header), P("<b>Esfuerzo</b>", table_header)],
    [P("F-01", table_cell), P("No genera archivo TXT de Retenciones IVA para SENIAT", table_cell), P("1.4.2.1", table_cell), P("<b>CRÍTICA</b>", table_cell), P("Medio", table_cell)],
    [P("F-02", table_cell), P("No genera archivo XML de Retenciones ISLR para SENIAT", table_cell), P("1.4.3.1", table_cell), P("<b>CRÍTICA</b>", table_cell), P("Medio", table_cell)],
    [P("F-03", table_cell), P("No existe vista de reporte de retenciones con filtro y botón \"generar\"", table_cell), P("1.4.2, 1.4.3", table_cell), P("<b>CRÍTICA</b>", table_cell), P("Alto", table_cell)],
    [P("F-04", table_cell), P("No se puede ver comprobante haciendo clic en su número desde un listado", table_cell), P("1.4.2.2, 1.4.3.2", table_cell), P("<b>CRÍTICA</b>", table_cell), P("Bajo", table_cell)],
]
story.append(make_table(resumen_data, [1.2*cm, 7.5*cm, 2.2*cm, 2*cm, 1.8*cm], header_color='#dc2626'))

story.append(PageBreak())

# ============ 2. F-01: TXT RET IVA ============
story.append(P("2. F-01 — Generar archivo TXT de Retenciones IVA (SEN IAT)", h1_style))
story.append(P("<b>Requisito del manual (1.4.2.1):</b>", h2_style))
story.append(P(
    "\"Pulsando el botón 'generar', obtenemos el reporte total de retenciones de IVA en formato T.X.T. "
    "que es el que pide el SENIAT para cargar la información en su portal.\"",
    body_style
))

story.append(P("2.1 Especificación técnica", h2_style))
story.append(B("<b>Archivo a crear:</b> <font face='Courier'>src/utils/seniatTxt.js</font>"))
story.append(B("<b>Función principal:</b> <font face='Courier'>generarTxtRetencionesIva(documentos, opciones)</font>"))
story.append(B("<b>Formato de salida:</b> Archivo .txt con una línea por comprobante de retención"))
story.append(B("<b>Separador de campos:</b> <font face='Courier'>|</font> (pipe) — confirmar con cliente/portal SENIAT"))
story.append(B("<b>Encoding:</b> <font face='Courier'>UTF-8</font> o <font face='Courier'>ISO-8859-1</font> — confirmar"))

story.append(P("2.2 Estructura del TXT (propuesta — confirmar con SENIAT)", h2_style))
story.append(P("Cada línea representa un comprobante de retención de IVA:", body_style))

txt_ejemplo = (
    "AAAAMM|COMPROBANTE|RIF_RETENIDO|CEDULA|NOMBRE_RETENIDO|BASE_IMponible|IVA|RETENCION|FECHA_DECLARACION"
)
story.append(P(txt_ejemplo, code_style))
story.append(P(
    "Ejemplo de línea:<br/>"
    "<font face='Courier' size='8'>202609|20260900004134|J310541469||PROVEEDOR EJEMPLO C.A.|1000.00|160.00|120.00|2026-09-15</font>",
    body_style
))

story.append(P("2.3 Campos requeridos por línea", h2_style))
campos_data = [
    [P("<b>#</b>", table_header), P("<b>Campo</b>", table_header), P("<b>Origen</b>", table_header), P("<b>Ejemplo</b>", table_header)],
    [P("1", table_cell), P("Periodo (AAAAMM)", table_cell), P("fechaDeclaracion.slice(0,7)", table_cell), P("202609", table_cell)],
    [P("2", table_cell), P("Nro. Comprobante", table_cell), P("retenciones.comprobanteIVA", table_cell), P("20260900004134", table_cell)],
    [P("3", table_cell), P("RIF Retenido", table_cell), P("doc.rif", table_cell), P("J310541469", table_cell)],
    [P("4", table_cell), P("Cédula", table_cell), P("vacío para RIF jurídico", table_cell), P("", table_cell)],
    [P("5", table_cell), P("Nombre Retenido", table_cell), P("doc.nombreRazon", table_cell), P("PROVEEDOR EJEMPLO C.A.", table_cell)],
    [P("6", table_cell), P("Base Imponible", table_cell), P("retenciones.baseIva", table_cell), P("1000.00", table_cell)],
    [P("7", table_cell), P("IVA", table_cell), P("base × alicuota", table_cell), P("160.00", table_cell)],
    [P("8", table_cell), P("Retención", table_cell), P("retenciones.retIva", table_cell), P("120.00", table_cell)],
    [P("9", table_cell), P("Fecha Declaración", table_cell), P("retenciones.fechaRetencion", table_cell), P("2026-09-15", table_cell)],
]
story.append(make_table(campos_data, [0.8*cm, 3.5*cm, 5.5*cm, 4*cm]))

story.append(P("2.4 Archivos a modificar", h2_style))
story.append(B("<font face='Courier'>src/utils/seniatTxt.js</font> — NUEVO: generarTxtRetencionesIva()"))
story.append(B("<font face='Courier'>src/components/RetencionesView.vue</font> — NUEVO: vista de reporte (ver F-03)"))
story.append(B("<font face='Courier'>src/router/index.js</font> — Agregar ruta <font face='Courier'>compras/retenciones</font>"))

story.append(P("2.5 Código de referencia — función principal", h2_style))
story.append(P(
    "<font face='Courier' size='8'>"
    "export function generarTxtRetencionesIva(documentos, opciones = {}) {<br/>"
    "&nbsp;&nbsp;const lineas = []<br/>"
    "&nbsp;&nbsp;for (const doc of documentos) {<br/>"
    "&nbsp;&nbsp;&nbsp;&nbsp;const r = doc.payload?.retenciones<br/>"
    "&nbsp;&nbsp;&nbsp;&nbsp;if (!r || !r.retIva) continue<br/>"
    "&nbsp;&nbsp;&nbsp;&nbsp;const periodo = (doc.fechaDeclaracion || '').slice(0,7).replace('-','')<br/>"
    "&nbsp;&nbsp;&nbsp;&nbsp;const campos = [<br/>"
    "&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;periodo,<br/>"
    "&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;r.comprobanteIVA,<br/>"
    "&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;doc.rif,<br/>"
    "&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;'',<br/>"
    "&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;doc.nombreRazon,<br/>"
    "&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;r.baseIva.toFixed(2),<br/>"
    "&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;(r.baseIva * r.alicuota / 100).toFixed(2),<br/>"
    "&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;r.retIva.toFixed(2),<br/>"
    "&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;r.fechaRetencion<br/>"
    "&nbsp;&nbsp;&nbsp;&nbsp;]<br/>"
    "&nbsp;&nbsp;&nbsp;&nbsp;lineas.push(campos.join('|'))<br/>"
    "&nbsp;&nbsp;}<br/>"
    "&nbsp;&nbsp;return lineas.join('\\n')<br/>"
    "}"
    "</font>",
    body_style
))

story.append(P("2.6 Criterios de aceptación", h2_style))
story.append(B("El archivo .txt se descarga correctamente con extensión <font face='Courier'>.txt</font>"))
story.append(B("Cada línea tiene el formato <font face='Courier'>campo1|campo2|...|campo9</font>"))
story.append(B("Los montos tienen 2 decimales con punto decimal (ej. <font face='Courier'>120.00</font>)"))
story.append(B("El periodo tiene formato <font face='Courier'>AAAAMM</font> (ej. <font face='Courier'>202609</font>)"))
story.append(B("El comprobante tiene formato <font face='Courier'>AAAAMM + 8 dígitos</font> (ej. <font face='Courier'>20260900004134</font>)"))
story.append(B("Solo se incluyen documentos con retención IVA > 0"))

story.append(PageBreak())

# ============ 3. F-02: XML RET ISLR ============
story.append(P("3. F-02 — Generar archivo XML de Retenciones ISLR (SENIAT)", h1_style))
story.append(P("<b>Requisito del manual (1.4.3.1):</b>", h2_style))
story.append(P(
    "\"Pulsando el botón 'generar', obtenemos el reporte total de retenciones de ISLR en formato X.M.L. "
    "que es el que pide el SENIAT para cargar la información en su portal.\"",
    body_style
))

story.append(P("3.1 Especificación técnica", h2_style))
story.append(B("<b>Archivo a crear:</b> <font face='Courier'>src/utils/seniatXml.js</font>"))
story.append(B("<b>Función principal:</b> <font face='Courier'>generarXmlRetencionesIslr(documentos, opciones)</font>"))
story.append(B("<b>Formato de salida:</b> Archivo .xml con estructura estándar SENIAT"))
story.append(B("<b>Encoding:</b> <font face='Courier'>UTF-8</font>"))

story.append(P("3.2 Estructura XML (estándar SENIAT — confirmar XSD)", h2_style))
xml_ejemplo = """<?xml version="1.0" encoding="UTF-8"?>
<RetencionesISLR>
  <Cabecera>
    <RifRetenedor>J500821484</RifRetenedor>
    <NombreRetenedor>GRUPO HIERROCA, C.A.</NombreRetenedor>
    <Periodo>202609</Periodo>
    <FechaGeneracion>2026-10-01</FechaGeneracion>
  </Cabecera>
  <Comprobantes>
    <Comprobante>
      <RifRetenido>J310541469</RifRetenido>
      <NombreRetenido>PROVEEDOR EJEMPLO C.A.</NombreRetenido>
      <NumeroComprobante>0000000063</NumeroComprobante>
      <NumeroControl>00145</NumeroControl>
      <FechaFactura>2026-09-01</FechaFactura>
      <FechaDeclaracion>2026-09-15</FechaDeclaracion>
      <ConceptoCodigo>HON-PRO</ConceptoCodigo>
      <ConceptoNombre>Honorarios profesionales</ConceptoNombre>
      <BaseImponible>1000.00</BaseImponible>
      <Porcentaje>5.00</Porcentaje>
      <MontoRetenido>50.00</MontoRetenido>
    </Comprobante>
  </Comprobantes>
</RetencionesISLR>"""
story.append(P(xml_ejemplo, code_style))

story.append(P("3.3 Campos XML por comprobante", h2_style))
xml_campos = [
    [P("<b>Campo XML</b>", table_header), P("<b>Origen</b>", table_header), P("<b>Ejemplo</b>", table_header)],
    [P("RifRetenedor", table_cell), P("parametros.empresa.rif", table_cell), P("J500821484", table_cell)],
    [P("NombreRetenedor", table_cell), P("parametros.empresa.razonSocial", table_cell), P("GRUPO HIERROCA, C.A.", table_cell)],
    [P("Periodo", table_cell), P("fechaDeclaracion.slice(0,7)", table_cell), P("202609", table_cell)],
    [P("RifRetenido", table_cell), P("doc.rif", table_cell), P("J310541469", table_cell)],
    [P("NombreRetenido", table_cell), P("doc.nombreRazon", table_cell), P("PROVEEDOR EJEMPLO C.A.", table_cell)],
    [P("NumeroComprobante", table_cell), P("retenciones.comprobanteISLR", table_cell), P("0000000063", table_cell)],
    [P("NumeroControl", table_cell), P("doc.nroControl", table_cell), P("00145", table_cell)],
    [P("FechaFactura", table_cell), P("doc.fechaEmision", table_cell), P("2026-09-01", table_cell)],
    [P("FechaDeclaracion", table_cell), P("retenciones.fechaRetencion", table_cell), P("2026-09-15", table_cell)],
    [P("ConceptoCodigo", table_cell), P("retenciones.conceptoIslr", table_cell), P("HON-PRO", table_cell)],
    [P("ConceptoNombre", table_cell), P("retenciones.detalleIslr.nombre", table_cell), P("Honorarios profesionales", table_cell)],
    [P("BaseImponible", table_cell), P("totales.baseImponible", table_cell), P("1000.00", table_cell)],
    [P("Porcentaje", table_cell), P("retenciones.detalleIslr.porcentaje", table_cell), P("5.00", table_cell)],
    [P("MontoRetenido", table_cell), P("retenciones.retIslr", table_cell), P("50.00", table_cell)],
]
story.append(make_table(xml_campos, [3.5*cm, 5*cm, 5*cm]))

story.append(P("3.4 Archivos a crear/modificar", h2_style))
story.append(B("<font face='Courier'>src/utils/seniatXml.js</font> — NUEVO: generarXmlRetencionesIslr()"))
story.append(B("<font face='Courier'>src/components/RetencionesView.vue</font> — NUEVO: vista de reporte (ver F-03)"))

story.append(P("3.5 Criterios de aceptación", h2_style))
story.append(B("El archivo .xml se descarga correctamente con extensión <font face='Courier'>.xml</font>"))
story.append(B("El XML tiene declaración <font face='Courier'>&lt;?xml version=\"1.0\" encoding=\"UTF-8\"?&gt;</font>"))
story.append(B("La raíz es <font face='Courier'>&lt;RetencionesISLR&gt;</font> con <font face='Courier'>&lt;Cabecera&gt;</font> y <font face='Courier'>&lt;Comprobantes&gt;</font>"))
story.append(B("Cada comprobante tiene todos los 14 campos requeridos"))
story.append(B("Los montos tienen 2 decimales"))
story.append(B("Solo se incluyen documentos con retención ISLR > 0"))

story.append(PageBreak())

# ============ 4. F-03: VISTA RETENCIONES ============
story.append(P("4. F-03 — Vista de Reporte de Retenciones con botón \"generar\"", h1_style))
story.append(P("<b>Requisito del manual (1.4.2 y 1.4.3):</b>", h2_style))
story.append(P(
    "\"Se coloca el intervalo de la fecha a seleccionar... Pulsando el botón 'generar', obtenemos el "
    "reporte total de retenciones de IVA en formato T.X.T... Pulsando el número de comprobante se "
    "despliega la retención de IVA, la cual se imprime o se guarda en formato PDF o EXCEL.\"",
    body_style
))

story.append(P("4.1 Especificación de la vista", h2_style))
story.append(B("<b>Archivo a crear:</b> <font face='Courier'>src/components/RetencionesView.vue</font>"))
story.append(B("<b>Ruta:</b> <font face='Courier'>#/compras/retenciones</font>"))
story.append(B("<b>Nombre de ruta:</b> <font face='Courier'>compras-retenciones</font>"))
story.append(B("<b>Icono:</b> <font face='Courier'>&#128203;</font> (📋)"))
story.append(B("<b>Acento:</b> <font face='Courier'>#7c3aed</font> (violeta)"))

story.append(P("4.2 Estructura de la vista", h2_style))
story.append(P("La vista debe tener las siguientes secciones:", body_style))

story.append(P("4.2.1 Cabecera (ReportHeader)", h3_style))
story.append(B("Título: <b>Retenciones</b>"))
story.append(B("Badge: <b>Reporte · SENIAT</b>"))
story.append(B("Subtítulo: <b>Generación de archivos TXT (IVA) y XML (ISLR) para el portal del SENIAT.</b>"))
story.append(B("Botones: <b>Generar TXT IVA</b>, <b>Generar XML ISLR</b>, <b>Volver</b>"))

story.append(P("4.2.2 Filtros", h3_style))
story.append(B("<b>Desde:</b> input type=date"))
story.append(B("<b>Hasta:</b> input type=date"))
story.append(B("<b>Tipo de retención:</b> select (Todas / IVA / ISLR)"))
story.append(B("<b>Proveedor:</b> input search"))

story.append(P("4.2.3 Listado de retenciones", h3_style))
story.append(P("Tabla con las siguientes columnas:", body_style))

ret_cols = [
    [P("<b>Columna</b>", table_header), P("<b>Origen</b>", table_header), P("<b>Ancho</b>", table_header)],
    [P("Fecha", table_cell), P("doc.fechaEmision", table_cell), P("2 cm", table_cell)],
    [P("Proveedor", table_cell), P("doc.nombreRazon", table_cell), P("3.5 cm", table_cell)],
    [P("RIF", table_cell), P("doc.rif", table_cell), P("2 cm", table_cell)],
    [P("Tipo", table_cell), P("'IVA' o 'ISLR'", table_cell), P("1.2 cm", table_cell)],
    [P("Base", table_cell), P("ret.baseIva / totales.baseImponible", table_cell), P("2 cm", table_cell)],
    [P("Retención", table_cell), P("ret.retIva / ret.retIslr", table_cell), P("2 cm", table_cell)],
    [P("Comprobante", table_cell), P("ret.comprobanteIVA / ret.comprobanteISLR", table_cell), P("3 cm", table_cell)],
    [P("Fecha Decl.", table_cell), P("ret.fechaRetencion", table_cell), P("2 cm", table_cell)],
    [P("Acción", table_cell), P("Botón 'Ver'", table_cell), P("1.5 cm", table_cell)],
]
story.append(make_table(ret_cols, [3*cm, 6*cm, 2*cm]))

story.append(P("4.2.4 Modal de detalle de comprobante", h3_style))
story.append(B("Se abre al hacer clic en el número de comprobante o en el botón \"Ver\""))
story.append(B("Muestra el comprobante completo (mismo HTML que <font face='Courier'>htmlComprobante()</font> en ComprasDiariasView)"))
story.append(B("Botones: <b>Imprimir</b>, <b>Descargar PDF</b>, <b>Descargar Excel</b>, <b>Cerrar</b>"))

story.append(P("4.3 Archivos a crear/modificar", h2_style))
story.append(B("<font face='Courier'>src/components/RetencionesView.vue</font> — NUEVO: vista completa"))
story.append(B("<font face='Courier'>src/router/index.js</font> — Agregar import y ruta"))
story.append(B("<font face='Courier'>src/components/AppShell.vue</font> — Agregar al menú lateral"))

story.append(P("4.4 Código de referencia — registro en router", h2_style))
story.append(P(
    "<font face='Courier' size='8'>"
    "// En src/router/index.js, agregar a comprasSubs:<br/>"
    "{<br/>"
    "&nbsp;&nbsp;path: 'retenciones',<br/>"
    "&nbsp;&nbsp;name: 'compras-retenciones',<br/>"
    "&nbsp;&nbsp;title: 'Retenciones',<br/>"
    "&nbsp;&nbsp;icon: '&#128203;',<br/>"
    "&nbsp;&nbsp;desc: 'Reporte de retenciones IVA e ISLR para el SENIAT.',<br/>"
    "&nbsp;&nbsp;component: RetencionesView<br/>"
    "}"
    "</font>",
    body_style
))

story.append(P("4.5 Criterios de aceptación", h2_style))
story.append(B("La ruta <font face='Courier'>#/compras/retenciones</font> carga la vista correctamente"))
story.append(B("Los filtros de fecha filtran las retenciones mostradas"))
story.append(B("El listado muestra todas las retenciones IVA e ISLR de los documentos filtrados"))
story.append(B("El botón <b>Generar TXT IVA</b> descarga un archivo .txt con las retenciones IVA"))
story.append(B("El botón <b>Generar XML ISLR</b> descarga un archivo .xml con las retenciones ISLR"))
story.append(B("Al hacer clic en un comprobante se abre el modal con el detalle"))
story.append(B("El modal permite imprimir y descargar el comprobante"))

story.append(PageBreak())

# ============ 5. F-04: VER COMPROBANTE DESDE LISTADO ============
story.append(P("5. F-04 — Ver comprobante desde listado (clic en número)", h1_style))
story.append(P("<b>Requisito del manual (1.4.2.2 y 1.4.3.2):</b>", h2_style))
story.append(P(
    "\"Pulsando el número de comprobante se despliega la retención de IVA, la cual se imprime o se "
    "guarda en formato PDF o EXCEL.\"",
    body_style
))

story.append(P("5.1 Especificación", h2_style))
story.append(B("<b>Ubicación:</b> Dentro de la vista RetencionesView (F-03) y/o ComprasDiariasView"))
story.append(B("<b>Interacción:</b> Clic en el número de comprobante → abre modal con detalle"))
story.append(B("<b>Modal:</b> Muestra el comprobante completo con opción de imprimir/descargar"))

story.append(P("5.2 Comportamiento actual vs deseado", h2_style))
comparacion = [
    [P("<b>Aspecto</b>", table_header), P("<b>Actual</b>", table_header), P("<b>Deseado</b>", table_header)],
    [P("Ubicación del botón Imprimir", table_cell), P("Solo en ficha de factura (ComprasDiariasView)", table_cell), P("También desde listado de retenciones", table_cell)],
    [P("Clic en número de comprobante", table_cell), P("No hace nada (es texto plano)", table_cell), P("Abre modal con detalle del comprobante", table_cell)],
    [P("Descarga PDF/Excel", table_cell), P("Solo impresión del navegador", table_cell), P("Impresión + descarga PDF/Excel", table_cell)],
]
story.append(make_table(comparacion, [4*cm, 5.5*cm, 5.5*cm]))

story.append(P("5.3 Criterios de aceptación", h2_style))
story.append(B("Al hacer clic en el número de comprobante en el listado se abre un modal"))
story.append(B("El modal muestra: fecha, proveedor, RIF, factura, control, concepto, base, alícuota, monto, comprobante"))
story.append(B("El modal tiene botón <b>Imprimir</b> que abre ventana de impresión"))
story.append(B("El modal tiene botón <b>Cerrar</b>"))

story.append(PageBreak())

# ============ 6. PLAN DE IMPLEMENTACION ============
story.append(P("6. Plan de Implementación", h1_style))

story.append(P("6.1 Orden de trabajo recomendado", h2_style))
orden = [
    [P("<b>Paso</b>", table_header), P("<b>Tarea</b>", table_header), P("<b>Archivo(s)</b>", table_header), P("<b>Esfuerzo</b>", table_header)],
    [P("1", table_cell), P("Crear <font face='Courier'>src/utils/seniatTxt.js</font> con generarTxtRetencionesIva()", table_cell), P("seniatTxt.js (nuevo)", table_cell), P("2-3 horas", table_cell)],
    [P("2", table_cell), P("Crear <font face='Courier'>src/utils/seniatXml.js</font> con generarXmlRetencionesIslr()", table_cell), P("seniatXml.js (nuevo)", table_cell), P("2-3 horas", table_cell)],
    [P("3", table_cell), P("Crear <font face='Courier'>src/components/RetencionesView.vue</font> con listado y botones generar", table_cell), P("RetencionesView.vue (nuevo)", table_cell), P("4-6 horas", table_cell)],
    [P("4", table_cell), P("Registrar ruta en <font face='Courier'>src/router/index.js</font>", table_cell), P("router/index.js", table_cell), P("30 min", table_cell)],
    [P("5", table_cell), P("Agregar al menú lateral en <font face='Courier'>src/components/AppShell.vue</font>", table_cell), P("AppShell.vue", table_cell), P("30 min", table_cell)],
    [P("6", table_cell), P("Implementar modal de detalle de comprobante en RetencionesView", table_cell), P("RetencionesView.vue", table_cell), P("2 horas", table_cell)],
    [P("7", table_cell), P("Pruebas manuales: generar TXT, generar XML, ver comprobantes", table_cell), P("—", table_cell), P("2 horas", table_cell)],
]
story.append(make_table(orden, [1*cm, 7*cm, 4*cm, 2.5*cm]))

story.append(P("6.2 Estimación total", h2_style))
story.append(P(
    "<b>Esfuerzo total estimado: 13-17 horas de desarrollo.</b> "
    "Se recomienda implementar en el orden indicado, verificando cada paso antes de continuar.",
    body_style
))

story.append(P("6.3 Dependencias externas", h2_style))
story.append(B("<b>Formato exacto del TXT del SENIAT:</b> Confirmar separador, orden de campos y encoding con el cliente o el portal del SENIAT."))
story.append(B("<b>XSD exacto del XML del SENIAT:</b> Confirmar estructura y campos obligatorios con el cliente o el portal del SENIAT."))
story.append(B("<b>Datos de la empresa:</b> Verificar que <font face='Courier'>parametros.empresa</font> tenga rif, razón social y dirección completos."))

story.append(PageBreak())

# ============ 7. EJEMPLO DE USUARIO ============
story.append(P("7. Ejemplo de flujo de usuario esperado", h1_style))

story.append(P("7.1 Flujo para generar TXT de Retenciones IVA", h2_style))
story.append(ListFlowable([
    ListItem(P("1. El usuario navega a <b>Compras → Retenciones</b>", bullet_style), value='1'),
    ListItem(P("2. Selecciona el intervalo de fechas (ej. 01/09/2026 al 15/09/2026)", bullet_style), value='2'),
    ListItem(P("3. El listado muestra todas las retenciones IVA del período", bullet_style), value='3'),
    ListItem(P("4. El usuario pulsa <b>\"Generar TXT IVA\"</b>", bullet_style), value='4'),
    ListItem(P("5. Se descarga el archivo <font face='Courier'>retenciones-iva-202609.txt</font>", bullet_style), value='5'),
    ListItem(P("6. El usuario sube el archivo al portal del SENIAT", bullet_style), value='6'),
], bulletType='1', leftIndent=15, spaceAfter=6))

story.append(P("7.2 Flujo para generar XML de Retenciones ISLR", h2_style))
story.append(ListFlowable([
    ListItem(P("1. El usuario navega a <b>Compras → Retenciones</b>", bullet_style), value='1'),
    ListItem(P("2. Selecciona el intervalo de fechas", bullet_style), value='2'),
    ListItem(P("3. El listado muestra todas las retenciones ISLR del período", bullet_style), value='3'),
    ListItem(P("4. El usuario pulsa <b>\"Generar XML ISLR\"</b>", bullet_style), value='4'),
    ListItem(P("5. Se descarga el archivo <font face='Courier'>retenciones-islr-202609.xml</font>", bullet_style), value='5'),
    ListItem(P("6. El usuario sube el archivo al portal del SENIAT", bullet_style), value='6'),
], bulletType='1', leftIndent=15, spaceAfter=6))

story.append(P("7.3 Flujo para ver un comprobante", h2_style))
story.append(ListFlowable([
    ListItem(P("1. En el listado de retenciones, el usuario hace clic en el número de comprobante", bullet_style), value='1'),
    ListItem(P("2. Se abre un modal con el detalle completo del comprobante", bullet_style), value='2'),
    ListItem(P("3. El usuario puede <b>Imprimir</b> o <b>Cerrar</b>", bullet_style), value='3'),
], bulletType='1', leftIndent=15, spaceAfter=6))

story.append(PageBreak())

# ============ 8. CHECKLIST ============
story.append(P("8. Checklist de verificación", h1_style))

checklist = [
    [P("<b>#</b>", table_header), P("<b>Tarea</b>", table_header), P("<b>✓</b>", table_header)],
    [P("1", table_cell), P("Crear src/utils/seniatTxt.js con generarTxtRetencionesIva()", table_cell), P("☐", table_cell)],
    [P("2", table_cell), P("Crear src/utils/seniatXml.js con generarXmlRetencionesIslr()", table_cell), P("☐", table_cell)],
    [P("3", table_cell), P("Crear src/components/RetencionesView.vue", table_cell), P("☐", table_cell)],
    [P("4", table_cell), P("Registrar ruta compras/retenciones en router/index.js", table_cell), P("☐", table_cell)],
    [P("5", table_cell), P("Agregar al menú lateral en AppShell.vue", table_cell), P("☐", table_cell)],
    [P("6", table_cell), P("Implementar filtros de fecha en RetencionesView", table_cell), P("☐", table_cell)],
    [P("7", table_cell), P("Implementar listado de retenciones IVA e ISLR", table_cell), P("☐", table_cell)],
    [P("8", table_cell), P("Implementar botón Generar TXT IVA", table_cell), P("☐", table_cell)],
    [P("9", table_cell), P("Implementar botón Generar XML ISLR", table_cell), P("☐", table_cell)],
    [P("10", table_cell), P("Implementar modal de detalle de comprobante", table_cell), P("☐", table_cell)],
    [P("11", table_cell), P("Implementar impresión desde modal", table_cell), P("☐", table_cell)],
    [P("12", table_cell), P("Probar generación TXT con datos reales", table_cell), P("☐", table_cell)],
    [P("13", table_cell), P("Probar generación XML con datos reales", table_cell), P("☐", table_cell)],
    [P("14", table_cell), P("Verificar formato del TXT con cliente/SENIAT", table_cell), P("☐", table_cell)],
    [P("15", table_cell), P("Verificar XSD del XML con cliente/SENIAT", table_cell), P("☐", table_cell)],
    [P("16", table_cell), P("Ejecutar npm test y verificar que no se rompe nada", table_cell), P("☐", table_cell)],
    [P("17", table_cell), P("Ejecutar npm run build y verificar build correcto", table_cell), P("☐", table_cell)],
]
story.append(make_table(checklist, [1*cm, 12*cm, 1.5*cm], header_color='#059669'))

story.append(Spacer(1, 1*cm))
story.append(P(
    "<b>Nota:</b> Este reporte está diseñado como guía de trabajo directa. Cada tarea tiene especificación "
    "técnica, archivos a modificar y criterios de aceptación. Al completar todas las tareas del checklist, "
    "la Sección 1.4 del manual estará al 100% implementada.",
    body_style
))

doc.build(story, onFirstPage=footer, onLaterPages=footer)
print("Reporte de trabajo generado correctamente.")