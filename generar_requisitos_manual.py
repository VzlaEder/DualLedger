# -*- coding: utf-8 -*-
"""Genera el PDF de Requerimientos Funcionales del MANUAL de Compras."""
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import cm
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, PageBreak, ListFlowable, ListItem
from reportlab.lib.enums import TA_CENTER, TA_JUSTIFY

styles = getSampleStyleSheet()
title_style = ParagraphStyle('T', parent=styles['Title'], fontSize=20, spaceAfter=14, alignment=TA_CENTER, textColor=colors.HexColor('#1a56db'))
subtitle_style = ParagraphStyle('S', parent=styles['Normal'], fontSize=11, alignment=TA_CENTER, textColor=colors.HexColor('#555'), spaceAfter=10)
h1 = ParagraphStyle('H1', parent=styles['Heading1'], fontSize=14, spaceBefore=16, spaceAfter=8, textColor=colors.HexColor('#1a56db'))
h2 = ParagraphStyle('H2', parent=styles['Heading2'], fontSize=12, spaceBefore=10, spaceAfter=6, textColor=colors.HexColor('#2563eb'))
body = ParagraphStyle('B', parent=styles['Normal'], fontSize=9.5, leading=13, alignment=TA_JUSTIFY, spaceAfter=6)
bullet = ParagraphStyle('Bu', parent=styles['Normal'], fontSize=9.5, leading=12.5, leftIndent=14, bulletIndent=4, spaceAfter=3)
tc = ParagraphStyle('TC', parent=styles['Normal'], fontSize=8, leading=10)
th = ParagraphStyle('TH', parent=styles['Normal'], fontSize=8.5, leading=10, textColor=colors.white, fontName='Helvetica-Bold')

def P(t, s=body): return Paragraph(t, s)
def B(t): return Paragraph(t, bullet)

def footer(canvas, doc):
    canvas.saveState()
    canvas.setFont('Helvetica', 7.5)
    canvas.setFillColor(colors.grey)
    canvas.drawString(2*cm, 1.2*cm, "DualLedger - Requerimientos Funcionales - MANUAL de Compras")
    canvas.drawRightString(A4[0]-2*cm, 1.2*cm, f"Pagina {doc.page}")
    canvas.setStrokeColor(colors.HexColor('#1a56db'))
    canvas.setLineWidth(0.5)
    canvas.line(2*cm, 1.6*cm, A4[0]-2*cm, 1.6*cm)
    canvas.restoreState()

def mt(data, cw, hc='#1a56db'):
    t = Table(data, colWidths=cw, repeatRows=1)
    t.setStyle(TableStyle([
        ('GRID', (0,0), (-1,-1), 0.4, colors.HexColor('#cbd5e1')),
        ('BACKGROUND', (0,0), (-1,0), colors.HexColor(hc)),
        ('VALIGN', (0,0), (-1,-1), 'TOP'),
        ('LEFTPADDING', (0,0), (-1,-1), 5), ('RIGHTPADDING', (0,0), (-1,-1), 5),
        ('TOPPADDING', (0,0), (-1,-1), 4), ('BOTTOMPADDING', (0,0), (-1,-1), 4),
        ('ROWBACKGROUNDS', (0,1), (-1,-1), [colors.white, colors.HexColor('#f8fafc')]),
    ]))
    return t

doc = SimpleDocTemplate("REQUERIMIENTOS-FUNCIONALES-MANUAL-Compras.pdf", pagesize=A4,
    leftMargin=2*cm, rightMargin=2*cm, topMargin=2*cm, bottomMargin=2.2*cm,
    title="Requerimientos Funcionales - MANUAL de Compras", author="Analisis")

story = []

# PORTADA
story.append(Spacer(1, 2*cm))
story.append(P("REQUERIMIENTOS FUNCIONALES", title_style))
story.append(P("Fuente: MANUAL DE PROCEDIMIENTO MÓDULO COMPRAS", subtitle_style))
story.append(Spacer(1, 0.5*cm))
info = [
    [P("<b>Documento:</b>", tc), P("Requerimientos funcionales extraídos del manual de procedimiento", tc)],
    [P("<b>Fuente:</b>", tc), P("MANUAL DE PROCEDIMIENTO MODULO COMPRAS.pdf (15 páginas)", tc)],
    [P("<b>Secciones:</b>", tc), P("1.1 Artículos · 1.2 Proveedores · 1.3 Compras Diarias · 1.4 Reportes", tc)],
    [P("<b>Total RF:</b>", tc), P("17 requerimientos funcionales identificados", tc)],
    [P("<b>Fecha:</b>", tc), P("06 de diciembre de 2026", tc)],
]
story.append(mt(info, [3.5*cm, 13*cm]))
story.append(PageBreak())

# 1. RESUMEN
story.append(P("1. Resumen del Manual", h1))
story.append(P(
    "El manual documenta <b>4 secciones</b> del módulo de compras de un sistema contable venezolano. "
    "Describe un <b>flujo transaccional con tres salidas fiscales obligatorias</b>: Libro de Compras (Excel), "
    "Retenciones IVA (TXT) y Retenciones ISLR (XML), todos con destino al portal del SENIAT.", body))

res = [
    [P("<b>Sección</b>", th), P("<b>Contenido</b>", th), P("<b>Naturaleza</b>", th)],
    [P("1.1 Artículos", tc), P("Cuentas contables seleccionadas según concepto de factura", tc), P("Maestro", tc)],
    [P("1.2 Proveedores", tc), P("Maestro con validación SENIAT, Ret IVA, Ret ISLR", tc), P("Maestro", tc)],
    [P("1.3 Compras Diarias", tc), P("Registro de facturas con generación automática de retenciones", tc), P("Transacción", tc)],
    [P("1.4 Reportes", tc), P("Libro Compras (Excel), Ret IVA (TXT), Ret ISLR (XML)", tc), P("Salida fiscal", tc)],
]
story.append(mt(res, [3*cm, 10*cm, 3*cm]))
story.append(PageBreak())

# 2. RF DETALLADOS
story.append(P("2. Requerimientos Funcionales Detallados", h1))

# 1.1 ARTICULOS
story.append(P("2.1 Sección 1.1 — ARTÍCULOS", h2))
story.append(P("<i>\"Comprende las cuentas contables que serán seleccionadas de acuerdo al concepto de la factura a registrar.\"</i>", body))
rf1 = [
    [P("<b>RF</b>", th), P("<b>Requerimiento</b>", th), P("<b>Detalle</b>", th)],
    [P("RF-01", tc), P("CRUD de artículos/cuentas contables", tc), P("Botón NUEVO → despliega ficha para llenar los datos. Si no existe la cuenta o se debe corregir una existente.", tc)],
    [P("RF-02", tc), P("Ficha de artículo", tc), P("Campos: código, descripción, tipo, IVA, precios, stocks, centros de costo (C.C Compra / C.C Venta).", tc)],
]
story.append(mt(rf1, [1.5*cm, 4.5*cm, 10*cm]))

# 1.2 PROVEEDORES
story.append(P("2.2 Sección 1.2 — PROVEEDORES", h2))
story.append(P("<i>\"En esta sección se encontrará el registro de todos proveedores que estén agregados.\"</i>", body))
rf2 = [
    [P("<b>RF</b>", th), P("<b>Requerimiento</b>", th), P("<b>Detalle</b>", th)],
    [P("RF-03", tc), P("CRUD de proveedores", tc), P("Botón NUEVO → despliega ficha. Registro de todos los proveedores.", tc)],
    [P("RF-04", tc), P("Validación RIF en SENIAT", tc), P("1.2.1.1: Botón \"Consultar\" vinculado al portal del SENIAT para validar los RIF suministrados.", tc)],
    [P("RF-05", tc), P("Retención IVA 75% o 100%", tc), P("1.2.1.2: Desplegable \"Ret IVA\" → 75% o 100% según información que proporciona el SENIAT al consultar.", tc)],
    [P("RF-06", tc), P("Retención ISLR por concepto", tc), P("1.2.1.3: Desplegable \"Ret ISLR\" → conceptos aplicables (tabla de Retenciones ISLR) según concepto de factura.", tc)],
    [P("RF-07", tc), P("Ficha de proveedor", tc), P("Campos: RIF, nombre, dirección, clasificación, días crédito, cuenta contable, condición SENIAT, crédito fiscal no deducible.", tc)],
]
story.append(mt(rf2, [1.5*cm, 4.5*cm, 10*cm]))

# 1.3 COMPRAS DIARIAS
story.append(P("2.3 Sección 1.3 — COMPRAS DIARIAS", h2))
story.append(P("<i>\"Donde se realiza el registro de las facturas de compras.\"</i>", body))
rf3 = [
    [P("<b>RF</b>", th), P("<b>Requerimiento</b>", th), P("<b>Detalle</b>", th)],
    [P("RF-08", tc), P("Registro de facturas de compra", tc), P("1.3.1: Botón NUEVO → despliega ficha para registrar/modificar facturas.", tc)],
    [P("RF-09", tc), P("Selección de proveedor", tc), P("1.3.1.1: Por nombre, RIF o desplegable pulsando \"proveedor\".", tc)],
    [P("RF-10", tc), P("Ficha de factura", tc), P("1.3.1.3: Nro. Factura, Nro. Control, Fecha Emisión, Fecha Declaración, cuenta contable, base imponible.", tc)],
    [P("RF-11", tc), P("Fecha de Declaración = Fecha retenciones", tc), P("1.3.1.3: La fecha de declaración debe ser igual a la fecha de las retenciones de IVA e ISLR.", tc)],
    [P("RF-12", tc), P("Generación automática de retenciones", tc), P("1.3.1.4: Al guardar, se generan automáticamente las Retenciones de IVA e ISLR.", tc)],
    [P("RF-13", tc), P("Impresión de comprobante Ret ISLR", tc), P("1.3.1.4: Imprimir retención ISLR.", tc)],
    [P("RF-14", tc), P("Impresión de comprobante Ret IVA", tc), P("1.3.1.4: Imprimir retención IVA. Proceso Completado.", tc)],
]
story.append(mt(rf3, [1.5*cm, 4.5*cm, 10*cm]))

# 1.4 REPORTES
story.append(P("2.4 Sección 1.4 — REPORTES", h2))
rf4 = [
    [P("<b>RF</b>", th), P("<b>Requerimiento</b>", th), P("<b>Detalle</b>", th)],
    [P("RF-15", tc), P("Libro de Compra (Nacional)", tc), P("1.4.1: Intervalo de fechas (ej. 01/09/2026 hasta 15/09/2026) → Excel.", tc)],
    [P("RF-16", tc), P("Retenciones IVA → TXT SENIAT", tc), P("1.4.2.1: Intervalo de fechas → botón \"generar\" → archivo TXT para cargar en el portal del SENIAT.", tc)],
    [P("RF-17", tc), P("Comprobante Ret IVA → PDF/Excel", tc), P("1.4.2.2: Pulsando el número de comprobante → imprime o guarda en PDF o EXCEL.", tc)],
    [P("RF-18", tc), P("Retenciones ISLR → XML SENIAT", tc), P("1.4.3.1: Intervalo de fechas → botón \"generar\" → archivo XML para cargar en el portal del SENIAT.", tc)],
    [P("RF-19", tc), P("Comprobante Ret ISLR → PDF/Excel", tc), P("1.4.3.2: Pulsando el número de comprobante → imprime o guarda en PDF o EXCEL.", tc)],
]
story.append(mt(rf4, [1.5*cm, 4.5*cm, 10*cm]))

story.append(PageBreak())

# 3. REGLAS DE NEGOCIO
story.append(P("3. Reglas de Negocio Clave del Manual", h1))

story.append(P("3.1 Retención de IVA", h2))
iva_rules = [
    [P("<b>Condición SENIAT</b>", th), P("<b>% Retención</b>", th), P("<b>Cálculo</b>", th)],
    [P("Contribuyente Ordinario del IVA y Agente de Retención", tc), P("75%", tc), P("retenido = IVA_pagado × 0.75", tc)],
    [P("Contribuyente Especial", tc), P("100%", tc), P("retenido = IVA_pagado × 1.00", tc)],
    [P("Sin condición de agente", tc), P("0%", tc), P("retenido = 0", tc)],
]
story.append(mt(iva_rules, [7*cm, 3*cm, 6*cm]))
story.append(P("Donde: IVA_pagado = base_imponible × 16%", body))

story.append(P("3.2 Retención de ISLR", h2))
story.append(P("Fórmula: <font face='Courier'>monto_retenido = max(0, (base_imponible × porcentaje / 100) − (sustraendo × UT))</font>", body))
story.append(P("Donde UT = Unidad Tributaria. Aplica si la base supera la base mínima en UT.", body))

story.append(P("3.3 IGTF", h2))
story.append(P("3% sobre pagos de fletes/seguros — aplicable solo a documentos marcados como tales.", body))

story.append(P("3.4 Correlativos de comprobante", h2))
story.append(P("Formato: <font face='Courier'>AAAAMM + 8 dígitos</font> (ej. 20260900004134).", body))

story.append(P("3.5 Fecha de Declaración", h2))
story.append(P("Una sola fecha que gobierna tanto la retención de IVA como la de ISLR. Deben coincidir.", body))

story.append(PageBreak())

# 4. FORMATOS DE SALIDA
story.append(P("4. Formatos de Salida Exigidos por el SENIAT", h1))

story.append(P("4.1 Libro de Compras → Excel", h2))
story.append(P("25 columnas: Nro., Fecha, Rif, Nombre/Razón Social, Nro. Factura, Nro. Control, Nro. Nota Débito, Nro. Nota Crédito, Tipo Transacción, Nro. Factura Afectada, Total Compras, No Gravadas, Base Imponible Nac., Alícuota Nac., Crédito Fiscal Nac., Base Imponible Imp., Alícuota Imp., Crédito Fiscal Imp., Nro. Expediente, Nro. Planilla, Fecha Planilla, Ret IVA, Comprobante IVA, Fecha IVA, (3%) IGTF.", body))

story.append(P("4.2 Retenciones IVA → TXT", h2))
story.append(P("Una línea por comprobante, campos separados por <font face='Courier'>|</font>. Formato: <font face='Courier'>AAAAMM|COMPROBANTE|RIF|CEDULA|NOMBRE|BASE|IVA|RETENCION|FECHA</font>", body))

story.append(P("4.3 Retenciones ISLR → XML", h2))
story.append(P("Estructura: <font face='Courier'>&lt;RetencionesISLR&gt;</font> con <font face='Courier'>&lt;Cabecera&gt;</font> (RifRetenedor, NombreRetenedor, Periodo, FechaGeneracion) y <font face='Courier'>&lt;Comprobantes&gt;</font> con cada <font face='Courier'>&lt;Comprobante&gt;</font> (14 campos).", body))

story.append(P("4.4 Comprobantes imprimibles", h2))
story.append(P("Retención IVA: RIF, Razón Social, Ejercicio, Mes, Fecha emisión, Tipo/Nro. documento, Nro. comprobante, Monto total, Base imponible, IVA, %, Retención IVA, Total a pagar.", body))
story.append(P("Retención ISLR: Nro. Comprobante, Nro. Control, Monto Contrapartida, Código de concepto, Nombre del concepto.", body))

story.append(PageBreak())

# 5. TABLA RESUMEN
story.append(P("5. Tabla Resumen de Todos los Requerimientos Funcionales", h1))
todos = [
    [P("<b>RF</b>", th), P("<b>Sección</b>", th), P("<b>Requerimiento</b>", th), P("<b>Prioridad</b>", th)],
    [P("RF-01", tc), P("1.1", tc), P("CRUD artículos/cuentas (NUEVO → ficha)", tc), P("Alta", tc)],
    [P("RF-02", tc), P("1.1", tc), P("Ficha de artículo con todos los campos", tc), P("Alta", tc)],
    [P("RF-03", tc), P("1.2", tc), P("CRUD proveedores (NUEVO → ficha)", tc), P("Alta", tc)],
    [P("RF-04", tc), P("1.2", tc), P("Validación RIF en SENIAT (botón Consultar)", tc), P("<b>Crítica</b>", tc)],
    [P("RF-05", tc), P("1.2", tc), P("Ret IVA: 75% o 100% según SENIAT", tc), P("<b>Crítica</b>", tc)],
    [P("RF-06", tc), P("1.2", tc), P("Ret ISLR: conceptos según tipo de factura", tc), P("<b>Crítica</b>", tc)],
    [P("RF-07", tc), P("1.2", tc), P("Ficha completa de proveedor", tc), P("Alta", tc)],
    [P("RF-08", tc), P("1.3", tc), P("Registro de facturas de compra", tc), P("Alta", tc)],
    [P("RF-09", tc), P("1.3", tc), P("Selección de proveedor (nombre/RIF/desplegable)", tc), P("Alta", tc)],
    [P("RF-10", tc), P("1.3", tc), P("Ficha de factura (Nro, fechas, cuenta, base)", tc), P("<b>Crítica</b>", tc)],
    [P("RF-11", tc), P("1.3", tc), P("Fecha Declaración = Fecha retenciones IVA = ISLR", tc), P("<b>Crítica</b>", tc)],
    [P("RF-12", tc), P("1.3", tc), P("Generación automática de retenciones al guardar", tc), P("<b>Crítica</b>", tc)],
    [P("RF-13", tc), P("1.3", tc), P("Impresión comprobante Ret ISLR", tc), P("Alta", tc)],
    [P("RF-14", tc), P("1.3", tc), P("Impresión comprobante Ret IVA", tc), P("Alta", tc)],
    [P("RF-15", tc), P("1.4", tc), P("Libro de Compras → Excel (25 columnas)", tc), P("Alta", tc)],
    [P("RF-16", tc), P("1.4", tc), P("Retenciones IVA → TXT para SENIAT", tc), P("<b>Crítica</b>", tc)],
    [P("RF-17", tc), P("1.4", tc), P("Comprobante Ret IVA → PDF/Excel", tc), P("Alta", tc)],
    [P("RF-18", tc), P("1.4", tc), P("Retenciones ISLR → XML para SENIAT", tc), P("<b>Crítica</b>", tc)],
    [P("RF-19", tc), P("1.4", tc), P("Comprobante Ret ISLR → PDF/Excel", tc), P("Alta", tc)],
]
story.append(mt(todos, [1.5*cm, 1.5*cm, 10*cm, 3*cm], hc='#dc2626'))

story.append(Spacer(1, 0.8*cm))
story.append(P("<b>Total: 19 requerimientos funcionales</b> — 8 críticos, 11 altos.", body))

doc.build(story, onFirstPage=footer, onLaterPages=footer)
print("PDF de requisitos del manual generado.")