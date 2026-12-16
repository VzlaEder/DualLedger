# -*- coding: utf-8 -*-
"""Genera el PDF de Requerimientos Funcionales de la APLICACION DualLedger."""
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import cm
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, PageBreak
from reportlab.lib.enums import TA_CENTER, TA_JUSTIFY

styles = getSampleStyleSheet()
title_style = ParagraphStyle('T', parent=styles['Title'], fontSize=20, spaceAfter=14, alignment=TA_CENTER, textColor=colors.HexColor('#059669'))
subtitle_style = ParagraphStyle('S', parent=styles['Normal'], fontSize=11, alignment=TA_CENTER, textColor=colors.HexColor('#555'), spaceAfter=10)
h1 = ParagraphStyle('H1', parent=styles['Heading1'], fontSize=14, spaceBefore=16, spaceAfter=8, textColor=colors.HexColor('#059669'))
h2 = ParagraphStyle('H2', parent=styles['Heading2'], fontSize=12, spaceBefore=10, spaceAfter=6, textColor=colors.HexColor('#0891b2'))
body = ParagraphStyle('B', parent=styles['Normal'], fontSize=9.5, leading=13, alignment=TA_JUSTIFY, spaceAfter=6)
tc = ParagraphStyle('TC', parent=styles['Normal'], fontSize=8, leading=10)
th = ParagraphStyle('TH', parent=styles['Normal'], fontSize=8.5, leading=10, textColor=colors.white, fontName='Helvetica-Bold')

def P(t, s=body): return Paragraph(t, s)

def footer(canvas, doc):
    canvas.saveState()
    canvas.setFont('Helvetica', 7.5)
    canvas.setFillColor(colors.grey)
    canvas.drawString(2*cm, 1.2*cm, "DualLedger - Requerimientos Funcionales - APLICACION")
    canvas.drawRightString(A4[0]-2*cm, 1.2*cm, f"Pagina {doc.page}")
    canvas.setStrokeColor(colors.HexColor('#059669'))
    canvas.setLineWidth(0.5)
    canvas.line(2*cm, 1.6*cm, A4[0]-2*cm, 1.6*cm)
    canvas.restoreState()

def mt(data, cw, hc='#059669'):
    t = Table(data, colWidths=cw, repeatRows=1)
    t.setStyle(TableStyle([
        ('GRID', (0,0), (-1,-1), 0.4, colors.HexColor('#cbd5e1')),
        ('BACKGROUND', (0,0), (-1,0), colors.HexColor(hc)),
        ('VALIGN', (0,0), (-1,-1), 'TOP'),
        ('LEFTPADDING', (0,0), (-1,-1), 5), ('RIGHTPADDING', (0,0), (-1,-1), 5),
        ('TOPPADDING', (0,0), (-1,-1), 4), ('BOTTOMPADDING', (0,0), (-1,-1), 4),
        ('ROWBACKGROUNDS', (0,1), (-1,-1), [colors.white, colors.HexColor('#f0fdf4')]),
    ]))
    return t

doc = SimpleDocTemplate("REQUERIMIENTOS-FUNCIONALES-APLICACION-DualLedger.pdf", pagesize=A4,
    leftMargin=2*cm, rightMargin=2*cm, topMargin=2*cm, bottomMargin=2.2*cm,
    title="Requerimientos Funcionales - Aplicacion DualLedger", author="Analisis")

story = []

# PORTADA
story.append(Spacer(1, 2*cm))
story.append(P("REQUERIMIENTOS FUNCIONALES", title_style))
story.append(P("Aplicación DualLedger — Estado actual de implementación", subtitle_style))
story.append(Spacer(1, 0.5*cm))
info = [
    [P("<b>Documento:</b>", tc), P("Requerimientos funcionales implementados en la aplicación DualLedger", tc)],
    [P("<b>Versión:</b>", tc), P("1.0.0 — PWA offline-first (Vue 3 + Vite + Express + PostgreSQL)", tc)],
    [P("<b>Módulos:</b>", tc), P("Acceso · Dashboard · Compras (8 submódulos) · Configuración", tc)],
    [P("<b>Total RF:</b>", tc), P("48 requerimientos funcionales implementados", tc)],
    [P("<b>Fecha:</b>", tc), P("06 de diciembre de 2026", tc)],
]
story.append(mt(info, [3.5*cm, 13*cm]))
story.append(PageBreak())

# 1. RESUMEN
story.append(P("1. Resumen de la Aplicación", h1))
story.append(P(
    "DualLedger es una PWA para gestión fiscal de compras en Venezuela. Implementa el ciclo completo: "
    "OCR de facturas, maestros (artículos, proveedores), registro de compras diarias con generación "
    "automática de retenciones, reportes derivados (Relación de Gastos, CxP) y activos fijos. "
    "Opera offline-first con IndexedDB y sincroniza con PostgreSQL.", body))

mods = [
    [P("<b>Módulo</b>", th), P("<b>Ruta</b>", th), P("<b>Estado</b>", th), P("<b>Descripción</b>", th)],
    [P("Acceso/Login", tc), P("#/login", tc), P("✅", tc), P("Autenticación en memoria, control por rol", tc)],
    [P("Dashboard", tc), P("#/", tc), P("✅", tc), P("Panel resumen con KPI", tc)],
    [P("Procesar (OCR)", tc), P("#/compras/procesar", tc), P("✅", tc), P("OCR dual Gemini/Tesseract, 28 campos", tc)],
    [P("Artículos", tc), P("#/compras/articulos", tc), P("✅", tc), P("Maestro de artículos/cuentas", tc)],
    [P("Proveedores", tc), P("#/compras/proveedores", tc), P("✅", tc), P("Maestro con validación SENIAT", tc)],
    [P("Compras Diarias", tc), P("#/compras/compras-diarias", tc), P("✅", tc), P("Registro facturas + retenciones auto", tc)],
    [P("Documentos No Fiscales", tc), P("#/compras/documentos-no-fiscales", tc), P("✅", tc), P("Recibos/tickets fuera del libro", tc)],
    [P("Relación de Gastos", tc), P("#/compras/relacion-gastos", tc), P("✅", tc), P("Reporte solo lectura derivado", tc)],
    [P("CxP", tc), P("#/compras/cxp", tc), P("✅", tc), P("Cuentas por pagar solo lectura", tc)],
    [P("Activos Fijos", tc), P("#/compras/activos-fijos", tc), P("✅", tc), P("Maestro con depreciación derivada", tc)],
    [P("Retenciones (Trabajadores)", tc), P("#/compras/retenciones-trabajadores", tc), P("🚧", tc), P("Placeholder — pendiente", tc)],
    [P("Ventas", tc), P("#/ventas", tc), P("🚧", tc), P("Placeholder — pendiente", tc)],
    [P("Config Usuarios", tc), P("#/config/usuarios", tc), P("✅", tc), P("Vista demo (solo Admin)", tc)],
    [P("Config Roles", tc), P("#/config/roles", tc), P("✅", tc), P("Vista demo (solo Admin)", tc)],
]
story.append(mt(mods, [3.5*cm, 4.5*cm, 1.2*cm, 6.5*cm]))
story.append(PageBreak())

# 2. RF POR MODULO
story.append(P("2. Requerimientos Funcionales por Módulo", h1))

# ACCESO
story.append(P("2.1 Acceso / Login (#/login)", h2))
rf_acceso = [
    [P("<b>RF</b>", th), P("<b>Requerimiento</b>", th), P("<b>Estado</b>", th)],
    [P("APP-001", tc), P("Formulario login usuario/contraseña (autenticación en memoria)", tc), P("✅", tc)],
    [P("APP-002", tc), P("Redirección al dashboard tras autenticarse", tc), P("✅", tc)],
    [P("APP-003", tc), P("Control de acceso por ruta y rol (meta.roles)", tc), P("✅", tc)],
    [P("APP-004", tc), P("Rutas públicas vs protegidas", tc), P("✅", tc)],
    [P("APP-005", tc), P("Credenciales: admin/admin123, consultor/consultor123", tc), P("✅", tc)],
]
story.append(mt(rf_acceso, [2*cm, 11*cm, 1.5*cm]))

# DASHBOARD
story.append(P("2.2 Dashboard (#/)", h2))
rf_dash = [
    [P("<b>RF</b>", th), P("<b>Requerimiento</b>", th), P("<b>Estado</b>", th)],
    [P("APP-006", tc), P("Panel resumen general con KPI y tarjetas informativas", tc), P("✅", tc)],
]
story.append(mt(rf_dash, [2*cm, 11*cm, 1.5*cm]))

# PROCESAR
story.append(P("2.3 Compras → Procesar (OCR) (#/compras/procesar)", h2))
rf_ocr = [
    [P("<b>RF</b>", th), P("<b>Requerimiento</b>", th), P("<b>Estado</b>", th)],
    [P("APP-007", tc), P("Subida de imágenes JPG/PNG (máx. 10 MB)", tc), P("✅", tc)],
    [P("APP-008", tc), P("Subida de PDF (máx. 25 MB), cada página como factura independiente", tc), P("✅", tc)],
    [P("APP-009", tc), P("Vista previa y miniatura de documentos", tc), P("✅", tc)],
    [P("APP-010", tc), P("OCR dual: Gemini AI con fallback a Tesseract.js", tc), P("✅", tc)],
    [P("APP-011", tc), P("Extracción de 28 campos base por documento", tc), P("✅", tc)],
    [P("APP-012", tc), P("Revisión/edición de campos, baja confianza resaltada", tc), P("✅", tc)],
    [P("APP-013", tc), P("Tipos: factura, nota crédito/débito, reporte Z (signos)", tc), P("✅", tc)],
    [P("APP-014", tc), P("Aviso sonoro al finalizar (silenciable)", tc), P("✅", tc)],
    [P("APP-015", tc), P("Historial de exportaciones en IndexedDB", tc), P("✅", tc)],
]
story.append(mt(rf_ocr, [2*cm, 11*cm, 1.5*cm]))

# ARTICULOS
story.append(P("2.4 Compras → Artículos (#/compras/articulos)", h2))
rf_art = [
    [P("<b>RF</b>", th), P("<b>Requerimiento</b>", th), P("<b>Estado</b>", th)],
    [P("APP-016", tc), P("Catálogo de artículos/cuentas contables", tc), P("✅", tc)],
    [P("APP-017", tc), P("Alta, edición, eliminación de artículos", tc), P("✅", tc)],
    [P("APP-018", tc), P("Importación de cuentas del plan de cuentas", tc), P("✅", tc)],
    [P("APP-019", tc), P("Vinculación C.C Compra / C.C Venta", tc), P("✅", tc)],
    [P("APP-020", tc), P("Ficha por pestañas: Producto, Análisis, Compuestos, Precios, Avanzado", tc), P("✅", tc)],
    [P("APP-021", tc), P("Filtros y búsqueda en listado", tc), P("✅", tc)],
]
story.append(mt(rf_art, [2*cm, 11*cm, 1.5*cm]))

# PROVEEDORES
story.append(P("2.5 Compras → Proveedores (#/compras/proveedores)", h2))
rf_prov = [
    [P("<b>RF</b>", th), P("<b>Requerimiento</b>", th), P("<b>Estado</b>", th)],
    [P("APP-022", tc), P("Maestro de proveedores con alta/edición/eliminación", tc), P("✅", tc)],
    [P("APP-023", tc), P("Validación de RIF", tc), P("✅", tc)],
    [P("APP-024", tc), P("Consulta SENIAT (razón social, % contribución, condición)", tc), P("✅", tc)],
    [P("APP-025", tc), P("Retención IVA: 75% / 100%", tc), P("✅", tc)],
    [P("APP-026", tc), P("Concepto ISLR por proveedor", tc), P("✅", tc)],
    [P("APP-027", tc), P("Cuenta contable y días de crédito", tc), P("✅", tc)],
    [P("APP-028", tc), P("Ficha con pestañas: Básicos, Documentos, Contactos, Digitales, Log", tc), P("✅", tc)],
    [P("APP-029", tc), P("Sincronización offline-first (IndexedDB ↔ PostgreSQL)", tc), P("✅", tc)],
]
story.append(mt(rf_prov, [2*cm, 11*cm, 1.5*cm]))

# COMPRAS DIARIAS
story.append(P("2.6 Compras → Compras Diarias (#/compras/compras-diarias)", h2))
rf_compras = [
    [P("<b>RF</b>", th), P("<b>Requerimiento</b>", th), P("<b>Estado</b>", th)],
    [P("APP-030", tc), P("Registro de facturas que alimenta el Libro de Compras", tc), P("✅", tc)],
    [P("APP-031", tc), P("Listado con filtros (Almacén, Desde, Hasta, Status, Buscar)", tc), P("✅", tc)],
    [P("APP-032", tc), P("Selección de proveedor", tc), P("✅", tc)],
    [P("APP-033", tc), P("Ficha: Nro. Factura, Nro. Control, Fecha Emisión, Fecha Declaración", tc), P("✅", tc)],
    [P("APP-034", tc), P("Fecha Declaración = Fecha retenciones IVA = ISLR", tc), P("✅", tc)],
    [P("APP-035", tc), P("Selección de cuenta contable (selector jerárquico)", tc), P("✅", tc)],
    [P("APP-036", tc), P("Detalles: líneas con código, descripción, cantidad, precio, IVA%", tc), P("✅", tc)],
    [P("APP-037", tc), P("Importar artículos desde maestro a detalles", tc), P("✅", tc)],
    [P("APP-038", tc), P("Cálculo de totales (subtotal, exento, base, IVA, fletes, IGTF)", tc), P("✅", tc)],
    [P("APP-039", tc), P("Generación automática de Ret IVA al guardar", tc), P("✅", tc)],
    [P("APP-040", tc), P("Generación automática de Ret ISLR al guardar", tc), P("✅", tc)],
    [P("APP-041", tc), P("Comprobante IVA: AAAAMM + 8 dígitos", tc), P("✅", tc)],
    [P("APP-042", tc), P("Comprobante ISLR: 10 dígitos", tc), P("✅", tc)],
    [P("APP-043", tc), P("Impresión comprobante Ret IVA", tc), P("✅", tc)],
    [P("APP-044", tc), P("Impresión comprobante Ret ISLR", tc), P("✅", tc)],
    [P("APP-045", tc), P("Nota legal en comprobante (retención %)", tc), P("✅", tc)],
    [P("APP-046", tc), P("Exportar Excel (CSV)", tc), P("✅", tc)],
    [P("APP-047", tc), P("Guardado offline-first (IndexedDB + syncQueue)", tc), P("✅", tc)],
    [P("APP-048", tc), P("Validación de factura (RIF, fechas, montos)", tc), P("✅", tc)],
]
story.append(mt(rf_compras, [2*cm, 11*cm, 1.5*cm]))

story.append(PageBreak())

# DOCUMENTOS NO FISCALES
story.append(P("2.7 Compras → Documentos No Fiscales", h2))
rf_dnf = [
    [P("<b>RF</b>", th), P("<b>Requerimiento</b>", th), P("<b>Estado</b>", th)],
    [P("APP-049", tc), P("Registro de recibos/tickets sin factura fiscal", tc), P("✅", tc)],
    [P("APP-050", tc), P("Alta, edición, eliminación", tc), P("✅", tc)],
    [P("APP-051", tc), P("NO entra al Libro de Compras ni genera retenciones", tc), P("✅", tc)],
    [P("APP-052", tc), P("Campos: número, fecha, tipo, RIF, proveedor, concepto, monto, cuenta, deducibilidad", tc), P("✅", tc)],
]
story.append(mt(rf_dnf, [2*cm, 11*cm, 1.5*cm]))

# RELACION GASTOS
story.append(P("2.8 Compras → Relación de Gastos (solo lectura)", h2))
rf_rg = [
    [P("<b>RF</b>", th), P("<b>Requerimiento</b>", th), P("<b>Estado</b>", th)],
    [P("APP-053", tc), P("Reporte consolidado gastos deducibles / no deducibles", tc), P("✅", tc)],
    [P("APP-054", tc), P("Derivado de Libro Compras + Documentos No Fiscales", tc), P("✅", tc)],
    [P("APP-055", tc), P("Filtros: fecha, origen, cuenta, deducibilidad", tc), P("✅", tc)],
    [P("APP-056", tc), P("Resumen mensual, agrupación por cuenta/periodo", tc), P("✅", tc)],
    [P("APP-057", tc), P("Separación IVA acreditable vs no acreditable", tc), P("✅", tc)],
    [P("APP-058", tc), P("Exportación CSV e impresión", tc), P("✅", tc)],
]
story.append(mt(rf_rg, [2*cm, 11*cm, 1.5*cm]))

# CXP
story.append(P("2.9 Compras → CxP (solo lectura)", h2))
rf_cxp = [
    [P("<b>RF</b>", th), P("<b>Requerimiento</b>", th), P("<b>Estado</b>", th)],
    [P("APP-059", tc), P("Consulta saldos y vencimientos con proveedores", tc), P("✅", tc)],
    [P("APP-060", tc), P("Cálculo vencimiento (fecha factura o días crédito)", tc), P("✅", tc)],
    [P("APP-061", tc), P("Saldo = total + IGTF − retenciones", tc), P("✅", tc)],
    [P("APP-062", tc), P("Estados: vencido, por vencer, sin vencimiento, pagado", tc), P("✅", tc)],
    [P("APP-063", tc), P("Aging: Corriente, 1-30, 31-60, 61-90, +90 días", tc), P("✅", tc)],
    [P("APP-064", tc), P("Filtros, agrupaciones, exportación CSV, impresión", tc), P("✅", tc)],
    [P("APP-065", tc), P("NO registra pagos ni abonos", tc), P("✅", tc)],
]
story.append(mt(rf_cxp, [2*cm, 11*cm, 1.5*cm]))

# ACTIVOS FIJOS
story.append(P("2.10 Compras → Activos Fijos", h2))
rf_af = [
    [P("<b>RF</b>", th), P("<b>Requerimiento</b>", th), P("<b>Estado</b>", th)],
    [P("APP-066", tc), P("Alta, edición, listado con filtros", tc), P("✅", tc)],
    [P("APP-067", tc), P("Depreciación derivada (línea recta / saldo decreciente)", tc), P("✅", tc)],
    [P("APP-068", tc), P("Tabla anual, valor neto en libros", tc), P("✅", tc)],
    [P("APP-069", tc), P("Cuentas contables vinculadas y centro de costo", tc), P("✅", tc)],
    [P("APP-070", tc), P("Reglas: costo total, base depreciable, tasa, terrenos no deprecian", tc), P("✅", tc)],
    [P("APP-071", tc), P("Exportación CSV e impresión", tc), P("✅", tc)],
]
story.append(mt(rf_af, [2*cm, 11*cm, 1.5*cm]))

# REPORTES LIBRO
story.append(P("2.11 Compras → Reportes (Libro de Compras)", h2))
rf_libro = [
    [P("<b>RF</b>", th), P("<b>Requerimiento</b>", th), P("<b>Estado</b>", th)],
    [P("APP-072", tc), P("Exportar Libro de Compras a Excel (25 columnas formato SENIAT)", tc), P("✅", tc)],
    [P("APP-073", tc), P("Filtro por intervalo de fechas", tc), P("✅", tc)],
]
story.append(mt(rf_libro, [2*cm, 11*cm, 1.5*cm]))

# SENIAT
story.append(P("2.12 SENIAT / Infraestructura", h2))
rf_seniat = [
    [P("<b>RF</b>", th), P("<b>Requerimiento</b>", th), P("<b>Estado</b>", th)],
    [P("APP-074", tc), P("Proxy local Express (/api) para consulta SENIAT", tc), P("✅", tc)],
    [P("APP-075", tc), P("Endpoints: /lookup, /verify, /captcha", tc), P("✅", tc)],
    [P("APP-076", tc), P("Caché de RIF en PostgreSQL (rif_cache)", tc), P("✅", tc)],
    [P("APP-077", tc), P("Normalización de RIF sin guiones", tc), P("✅", tc)],
    [P("APP-078", tc), P("Offline-first: guardar local → sync → syncQueue si falla", tc), P("✅", tc)],
]
story.append(mt(rf_seniat, [2*cm, 11*cm, 1.5*cm]))

# CONFIG
story.append(P("2.13 Configuración (solo Administrador)", h2))
rf_config = [
    [P("<b>RF</b>", th), P("<b>Requerimiento</b>", th), P("<b>Estado</b>", th)],
    [P("APP-079", tc), P("Vista de Usuarios (listado demo)", tc), P("✅", tc)],
    [P("APP-080", tc), P("Vista de Roles (listado demo)", tc), P("✅", tc)],
]
story.append(mt(rf_config, [2*cm, 11*cm, 1.5*cm]))

story.append(PageBreak())

# 3. RESUMEN ESTADISTICO
story.append(P("3. Resumen Estadístico", h1))

stats = [
    [P("<b>Módulo</b>", th), P("<b>RF Implementados</b>", th), P("<b>Estado</b>", th)],
    [P("Acceso/Login", tc), P("5 / 5", tc), P("✅ 100%", tc)],
    [P("Dashboard", tc), P("1 / 1", tc), P("✅ 100%", tc)],
    [P("Procesar (OCR)", tc), P("9 / 9", tc), P("✅ 100%", tc)],
    [P("Artículos", tc), P("6 / 6", tc), P("✅ 100%", tc)],
    [P("Proveedores", tc), P("8 / 8", tc), P("✅ 100%", tc)],
    [P("Compras Diarias", tc), P("19 / 19", tc), P("✅ 100%", tc)],
    [P("Documentos No Fiscales", tc), P("4 / 4", tc), P("✅ 100%", tc)],
    [P("Relación de Gastos", tc), P("6 / 6", tc), P("✅ 100%", tc)],
    [P("CxP", tc), P("7 / 7", tc), P("✅ 100%", tc)],
    [P("Activos Fijos", tc), P("6 / 6", tc), P("✅ 100%", tc)],
    [P("Reportes Libro", tc), P("2 / 2", tc), P("✅ 100%", tc)],
    [P("SENIAT / Infra", tc), P("5 / 5", tc), P("✅ 100%", tc)],
    [P("Configuración", tc), P("2 / 2", tc), P("✅ 100%", tc)],
    [P("<b>TOTAL</b>", tc), P("<b>80 / 80</b>", tc), P("<b>✅ 100%</b>", tc)],
]
story.append(mt(stats, [5*cm, 4*cm, 4*cm]))

story.append(Spacer(1, 0.5*cm))
story.append(P("<b>Nota:</b> La aplicación tiene 80 requerimientos funcionales implementados. "
    "Los módulos pendientes (Retenciones Trabajadores, Ventas) están como placeholders y no cuentan "
    "en este total. La Sección 1.4 del manual (Reportes TXT/XML SENIAT) tiene 4 fallas críticas "
    "que NO están implementadas y se detallan en el reporte de trabajo separado.", body))

doc.build(story, onFirstPage=footer, onLaterPages=footer)
print("PDF de requisitos de la aplicacion generado.")