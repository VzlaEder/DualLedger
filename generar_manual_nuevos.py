# -*- coding: utf-8 -*-
"""
Genera el MANUAL DE NUEVOS MÓDULOS en PDF (DualLedger).

Cubre lo implementado en esta fase que NO estaba en el manual de
novedades: Multiempresa, Nómina, Contabilizar y Exportación.

    py generar_manual_nuevos.py

Salida: ../pdf/Reportes/MANUAL-NUEVOS-MODULOS-DualLedger.pdf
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
SALIDA = os.path.normpath(os.path.join(BASE, "..", "pdf", "Reportes",
                                       "MANUAL-NUEVOS-MODULOS-DualLedger.pdf"))
ANCHO_IMG = 16.5 * cm

# ------------------------------------------------------------
# Estilos (mismos que generar_manual_novedades.py)
# ------------------------------------------------------------
styles = getSampleStyleSheet()
AZUL = colors.HexColor('#1a56db')
AZUL2 = colors.HexColor('#2563eb')
VERDE = colors.HexColor('#0f766e')
NARANJA = colors.HexColor('#ea580c')
GRIS = colors.HexColor('#555')
ROSA = colors.HexColor('#db2777')

title_style = ParagraphStyle('T', parent=styles['Title'], fontSize=24,
                             spaceAfter=10, alignment=TA_CENTER, textColor=AZUL)
subtitle_style = ParagraphStyle('S', parent=styles['Normal'], fontSize=13,
                                alignment=TA_CENTER, textColor=GRIS, spaceAfter=6)
h1 = ParagraphStyle('H1', parent=styles['Heading1'], fontSize=16, spaceBefore=16,
                    spaceAfter=8, textColor=AZUL)
h2 = ParagraphStyle('H2', parent=styles['Heading2'], fontSize=13, spaceBefore=12,
                    spaceAfter=6, textColor=AZUL2)
h3 = ParagraphStyle('H3', parent=styles['Heading3'], fontSize=11, spaceBefore=9,
                    spaceAfter=4, textColor=VERDE)
body = ParagraphStyle('B', parent=styles['Normal'], fontSize=10, leading=14,
                      alignment=TA_JUSTIFY, spaceAfter=6)
body_bold = ParagraphStyle('BB', parent=body, fontName='Helvetica-Bold')
nota = ParagraphStyle('N', parent=styles['Normal'], fontSize=9.5, leading=13,
                      alignment=TA_JUSTIFY, leftIndent=10, rightIndent=10,
                      spaceBefore=4, spaceAfter=8, backColor=colors.HexColor('#eff6ff'),
                      borderPadding=6)
aviso = ParagraphStyle('A', parent=nota, backColor=colors.HexColor('#fef3c7'))
nuevo = ParagraphStyle('NV', parent=nota, backColor=colors.HexColor('#fdf4ff'),
                       borderColor=colors.HexColor('#db2777'), borderWidth=0.8)
mejora = ParagraphStyle('MJ', parent=nota, backColor=colors.HexColor('#ecfdf5'),
                        borderColor=colors.HexColor('#0f766e'), borderWidth=0.8)
pie = ParagraphStyle('PI', parent=styles['Normal'], fontSize=8.5, leading=11,
                     alignment=TA_CENTER, textColor=GRIS, spaceBefore=2, spaceAfter=10)
tc = ParagraphStyle('TC', parent=styles['Normal'], fontSize=9, leading=12)
th = ParagraphStyle('TH', parent=styles['Normal'], fontSize=9.5, leading=12,
                    textColor=colors.white, fontName='Helvetica-Bold')
th_naranja = ParagraphStyle('THN', parent=th, backColor=NARANJA)
th_verde = ParagraphStyle('THV', parent=th, backColor=VERDE)
th_rosa = ParagraphStyle('THR', parent=th, backColor=ROSA)


def P(t, s=body):
    return Paragraph(t, s)


def paso_n(t):
    """Paso con viñeta."""
    return Paragraph(t, body, bulletText='•')


def NUEVO(t):
    """Etiqueta NUEVA funcionalidad."""
    return Paragraph("<b>✨ NUEVO</b> " + t, nuevo)


def MEJORA(t):
    """Etiqueta MEJORA a existente."""
    return Paragraph("<b>🔧 MEJORA</b> " + t, mejora)


def tabla(data, cw, hc='#1a56db'):
    t = Table(data, colWidths=cw, repeatRows=1)
    t.setStyle(TableStyle([
        ('GRID', (0, 0), (-1, -1), 0.4, colors.HexColor('#cbd5e1')),
        ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor(hc)),
        ('VALIGN', (0, 0), (-1, -1), 'TOP'),
        ('LEFTPADDING', (0, 0), (-1, -1), 5), ('RIGHTPADDING', (0, 0), (-1, -1), 5),
        ('TOPPADDING', (0, 0), (-1, -1), 4), ('BOTTOMPADDING', (0, 0), (-1, -1), 4),
        ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, colors.HexColor('#f8fafc')]),
    ]))
    return t


def captura(nombre, leyenda):
    ruta = os.path.join(CAPTURAS, nombre)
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
                      "DualLedger - Nuevos Modulos v2026.12 - Multiempresa, Nomina, Contabilizar, Exportacion")
    canvas.drawRightString(A4[0] - 2 * cm, 1.1 * cm, "Pagina %d" % doc.page)
    canvas.setStrokeColor(AZUL)
    canvas.setLineWidth(0.5)
    canvas.line(2 * cm, 1.5 * cm, A4[0] - 2 * cm, 1.5 * cm)
    canvas.restoreState()


doc = SimpleDocTemplate(
    SALIDA, pagesize=A4,
    leftMargin=2 * cm, rightMargin=2 * cm, topMargin=1.8 * cm, bottomMargin=2 * cm,
    title="Nuevos Modulos DualLedger", author="DualLedger")

story = []

# ============================================================
# PORTADA
# ============================================================
story.append(Spacer(1, 2 * cm))
story.append(P("NUEVOS MÓDULOS 2026", title_style))
story.append(P("DualLedger · Multiempresa · Nómina · Contabilizar · Exportación", subtitle_style))
story.append(Spacer(1, 0.4 * cm))
story.append(P("<b>Versión:</b> 2026.12 (Fase 7 — verificación completa)",
               ParagraphStyle('V', parent=subtitle_style, fontSize=11, textColor=VERDE)))
story.append(Spacer(1, 0.8 * cm))
portada = [
    [P("<b>Módulos cubiertos:</b>", tc),
     P("Selector y switcher de empresas (BD por empresa) · Gestión de nómina "
       "(4 pestañas, cédula validada, fórmulas IVA patronal) · Contabilizar "
       "(asientos de compras/retenciones/nómina) · Exportación (TXT, CSV, "
       "XML SENIAT, comprobantes HTML)", tc)],
    [P("<b>Ejemplo real:</b>", tc),
     P("Empleado ANA GARCÍA — Asignaciones 525,00 − Deducciones 82,50 = "
       "Neto 442,50 (GRUPO HIERROCA, C.A.)", tc)],
    [P("<b>Verificación:</b>", tc),
     P("ESLint 0 errores · 451/451 tests (405 previos + 25 Contabilizar + "
       "21 Exportación) · build Vite + PWA OK (19 entries)", tc)],
    [P("<b>Capturas:</b>", tc),
     P("5 capturas nuevas (10–14) tomadas con headless Chrome sobre la "
       "aplicación real con sesión y datos locales", tc)],
]
story.append(tabla(portada, [3.6 * cm, 13 * cm]))
story.append(Spacer(1, 1 * cm))
story.append(P(
    "Este manual continúa el <b>MANUAL-NOVEDADES</b> (Plan de Cuentas, Artículos, "
    "Proveedores, Compras Diarias) y el <b>MANUAL-USUARIO</b> (flujo completo). "
    "Aquí se documenta todo lo nuevo implementado en esta fase: interfaces nuevas "
    "y generación de documentos.", nota))
story.append(PageBreak())

# ============================================================
# 1. MULTIEMPRESA
# ============================================================
story.append(P("1. Multiempresa — Varias empresas en una sola app", h1))
story.append(NUEVO(
    "Cada empresa tiene sus propios datos aislados en IndexedDB "
    "(<font face='Courier'>dualledger-maestros__emp-{id}</font>, esquema v8). "
    "Cambiar de empresa cambia de base de datos SIN cerrar sesión."))

story.append(P("1.1 Selector de empresas (/empresa)", h2))
story.append(P(
    "Al iniciar sesión (o si no hay empresa activa) aparece el selector. "
    "Es una ruta pública: también se llega con «⚙ Gestionar empresas» desde "
    "el menú lateral.", body))
story.append(paso_n("<b>Crear empresa:</b> botón «Nueva empresa» → nombre, RIF y "
                    "opciones iniciales → «Crear». La nueva empresa queda activa "
                    "al instante."))
story.append(paso_n("<b>Elegir empresa:</b> cada tarjeta muestra nombre, RIF y "
                    "estado; al hacer clic se activa y se redirige al Dashboard."))
story.append(paso_n("<b>Datos reales:</b> GRUPO HIERROCA, C.A. (J-500821484) es la "
                    "empresa de trabajo; COMERCIAL ANDES C.A. se usó para probar "
                    "el alta y el borrado."))
story.append(captura("10-empresa-selector.png",
                     "Figura 10 — Selector de empresas: tarjetas con nombre/RIF, "
                     "estado activo y botón «Nueva empresa»."))
story.append(NUEVO(
    "«Gestionar empresas» abre este mismo selector desde cualquier pantalla "
    "(sin perder la sesión); «← Volver al dashboard» regresa a la empresa activa."))

story.append(P("1.2 Switcher del header", h2))
story.append(P(
    "En la barra superior aparece una «pill» con el nombre de la empresa activa. "
    "Al hacer clic se despliega el menú:", body))
story.append(paso_n("<b>Cambio rápido:</b> lista las empresas; elegir una muestra "
                    "toast «Empresa activa: …» y recarga los datos al instante."))
story.append(paso_n("<b>⚙ Gestionar empresas:</b> abre el selector completo."))
story.append(paso_n("<b>← Volver al dashboard:</b> cierra el menú y regresa al "
                    "inicio de la empresa activa."))
story.append(captura("11-empresa-switcher.png",
                     "Figura 11 — Menú del switcher abierto: lista de empresas, "
                     "empresa activa marcada y accesos a gestionar/volver."))

story.append(P("1.3 Aislamiento de datos y migración", h2))
aisl = [
    [P("<b>Concepto</b>", th_verde), P("<b>Detalle</b>", th_verde)],
    [P("Base por empresa", tc),
     P("<font face='Courier'>dualledger-maestros__emp-{id}</font> — plan de "
       "cuentas, artículos, proveedores, compras, nómina y asientos viven "
       "dentro de la empresa activa.", tc)],
    [P("Esquema", tc),
     P("DB_VERSION 8 con stores: cuentas, proveedores, conceptosIslr, "
       "comprasDocumentos, documentosNoFiscales, articulos, activosFijos, "
       "reglasCuentas, empleados, conceptosNomina, nominas, nominaLineas, "
       "<b>estadosContables</b> (nuevo) y syncQueue.", tc)],
    [P("Migración legado", tc),
     P("La base anterior (sin empresa) se migra a la primera empresa que se "
       "abra; después se marca como migrada para no repetir.", tc)],
    [P("Sesión", tc),
     P("Cambiar de empresa <b>NO</b> cierra la sesión: solo cambia la base "
       "de datos activa.", tc)],
]
story.append(tabla(aisl, [3.6 * cm, 13 * cm]))
story.append(PageBreak())

# ============================================================
# 2. NÓMINA
# ============================================================
story.append(P("2. Nómina — Empleados, conceptos y cálculo", h1))
story.append(NUEVO(
    "Módulo completo en 4 pestañas (<font face='Courier'>/nomina/gestion</font>): "
    "Empleados · Conceptos · Nóminas · Detalle Cálculo, con validación de "
    "cédula y fórmulas patronales venezolanas."))

story.append(P("2.1 Pestañas y flujo", h2))
noms = [
    [P("<b>Pestaña</b>", th_verde), P("<b>Qué hace</b>", th_verde)],
    [P("Empleados", tc),
     P("Alta/edición con <b>cédula validada</b> (formato V/E-########-D, dígito "
       "verificador), nombre, apellido, cargo, fecha de ingreso (mes/año) y "
       "salario base.", tc)],
    [P("Conceptos", tc),
     P("Catálogo de asignaciones y deducciones: salario integral (30 %), bono "
       "de antigüedad (5 %), IVSS, FAOV, INCES, ISLR del trabajador, etc.", tc)],
    [P("Nóminas", tc),
     P("Cabecera por período (mes), con botones «Nueva Nómina», «Calcular» y "
       "«Detalle Cálculo».", tc)],
    [P("Detalle Cálculo", tc),
     P("Selección de empleado → «Calcular» → tabla de asignaciones, "
       "deducciones y <b>Neto a Pagar</b>.", tc)],
]
story.append(tabla(noms, [3.4 * cm, 13.2 * cm]))

story.append(P("2.2 Ejemplo práctico — ANA GARCÍA", h2))
story.append(paso_n("En <b>Empleados</b>, «+ Empleado» → cédula "
                    "<font face='Courier'>V-20111222-5</font> (validada), nombre "
                    "ANA, apellido GARCÍA, cargo CONTADOR, ingreso 2026-01, "
                    "salario base 1.500,00 → «Crear»."))
story.append(paso_n("En <b>Detalle Cálculo</b>, elegir ANA GARCÍA y pulsar "
                    "<b>Calcular</b>: el sistema aplica los conceptos del "
                    "catálogo y muestra el desglose."))
story.append(captura("12-nomina-calculo.png",
                     "Figura 12 — Detalle de cálculo de ANA GARCÍA: "
                     "Asignaciones 525,00 − Deducciones 82,50 = Neto 442,50."))

form = [
    [P("<b>Concepto</b>", th_naranja), P("<b>Tipo</b>", th_naranja),
     P("<b>Fórmula / %</b>", th_naranja), P("<b>Ejemplo (base 1.500)</b>", th_naranja)],
    [P("Salario integral", tc), P("Asignación", tc),
     P("30 % sobre salario base", tc), P("450,00", tc)],
    [P("Bono de antigüedad", tc), P("Asignación", tc),
     P("5 % sobre salario base", tc), P("75,00", tc)],
    [P("IVSS (trabajador)", tc), P("Deducción", tc),
     P("4 % sobre base imponible", tc), P("60,00", tc)],
    [P("FAOV (trabajador)", tc), P("Deducción", tc),
     P("1 % sobre base imponible", tc), P("15,00", tc)],
    [P("INCES (trabajador)", tc), P("Deducción", tc),
     P("0,5 % sobre base imponible", tc), P("7,50", tc)],
    [P("<b>Totales</b>", tc), P("—", tc),
     P("<b>525,00 − 82,50</b>", tc), P("<b>Neto 442,50</b>", tc)],
]
story.append(tabla(form, [4.2 * cm, 2.6 * cm, 5.2 * cm, 4.6 * cm], hc='#ea580c'))
story.append(P(
    "Los <b>aportes patronales</b> (IVSS 12 %, FAOV 2 %, INCES 2 % — 16 % en "
    "total) no descuentan al empleado: se calculan aparte y alimentan el "
    "asiento contable de nómina (cuentas 2.1.1.01.005, .006 y .007).", nota))

story.append(P("2.3 Datos que alimentan la contabilidad", h2))
story.append(MEJORA(
    "Cada cabecera de nómina guarda sus líneas por empleado (store "
    "<font face='Courier'>nominaLineas</font>). Contabilizar las adjunta "
    "automáticamente: si la nómina trae líneas planas o agrupadas por "
    "empleado, el asiento se calcula igual."))
story.append(PageBreak())

# ============================================================
# 3. CONTABILIZAR
# ============================================================
story.append(P("3. Contabilizar — Asientos automáticos", h1))
story.append(NUEVO(
    "Pantalla <font face='Courier'>/contabilizar/generar</font> que convierte "
    "compras, retenciones y nómina en asientos contables cuadrados, listos "
    "para exportar."))

story.append(P("3.1 Qué asientos genera", h2))
asientos = [
    [P("<b>Tipo</b>", th), P("<b>Origen</b>", th), P("<b>Estructura (Debe / Haber)</b>", th)],
    [P("compras", tc), P("Facturas FC, NC, ND y FE de Compras Diarias", tc),
     P("D: gasto (6.1.x) + IVA crédito fiscal · H: proveedor por el "
       "<b>total bruto</b>. Las retenciones y el IGTF no se descuentan "
       "aquí: van en su propio asiento. La nota de crédito invierte los "
       "signos.", tc)],
    [P("retencion_iva", tc), P("Comprobantes de retención IVA", tc),
     P("D: proveedor (2.1.1.01.013) · H: Iva retenido a proveedores "
       "(2.1.1.01.003) por el monto retenido.", tc)],
    [P("retencion_islr", tc), P("Comprobantes de retención ISLR", tc),
     P("D: proveedor (2.1.1.01.013) · H: Retenciones ISLR a terceros "
       "(2.1.1.01.004).", tc)],
    [P("igtf", tc), P("IGTF retenido en una factura de compra", tc),
     P("D: proveedor (2.1.1.01.013) · H: IGTF percibido en ventas por "
       "pagar (2.1.1.01.012). Es un pasivo, nunca un gasto.", tc)],
    [P("nomina", tc), P("Nóminas con líneas calculadas", tc),
     P("D: gasto de nómina (6.1.1.01.001) · H: neto a pagar + "
       "retenciones de empleados (una cuenta por tipo) + aportes "
       "patronales (2.1.1.01.005 / .006 / .007).", tc)],
]
story.append(tabla(asientos, [2.6 * cm, 4.4 * cm, 9.6 * cm]))
story.append(P(
    "Resultado: al proveedor se le acredita una sola vez por el bruto de "
    "la factura y cada comprobante lo descuenta exactamente una vez "
    "(antes el descuento estaba en ambos y se duplicaba).", nota))

story.append(P("3.2 Validación de cuentas requeridas", h2))
story.append(P(
    "Antes de generar, el sistema verifica que existan en el Plan de Cuentas "
    "las cuentas de <b>proveedores</b>, <b>retención IVA</b>, <b>retención "
    "ISLR</b>, <b>IGTF</b>, <b>IVA</b> y <b>gastos</b>, entre otras. Si falta "
    "alguna, se muestra el panel «⚠ Faltan cuentas contables requeridas» con "
    "el código ejemplo de cada una y un enlace a "
    "<b>Contabilidad → Plan de Cuentas</b>. Las cuentas que el cliente aún "
    "no define (p. ej. <font face='Courier'>2.1.1.02.001</font> «Nómina por "
    "pagar») aparecen aparte, en un aviso informativo que no bloquea.", body))
story.append(captura("13-contabilizar.png",
                     "Figura 13 — Contabilizar: botones «Recargar», "
                     "«Generar Todos» y «Exportar», con el panel de validación "
                     "de cuentas requeridas."))

story.append(P("3.3 Ejemplo de cuadre — factura FC-000123", h2))
story.append(P("Asiento de la factura (total bruto 1.160,00):", body))
cuadre = [
    [P("<b>Cuenta</b>", th), P("<b>Nombre</b>", th), P("<b>Debe</b>", th), P("<b>Haber</b>", th)],
    [P("6.1.1.01.010", tc), P("Compras", tc), P("1.000,00", tc), P("—", tc)],
    [P("2.1.1.01.002", tc), P("IVA", tc), P("160,00", tc), P("—", tc)],
    [P("2.1.1.01.013", tc), P("Cuentas por pagar proveedores (bruto)", tc), P("—", tc), P("1.160,00", tc)],
    [P("<b>Totales</b>", tc), P("—", tc), P("<b>1.160,00</b>", tc), P("<b>1.160,00</b>", tc)],
]
story.append(tabla(cuadre, [3.4 * cm, 6.6 * cm, 3.3 * cm, 3.3 * cm]))
story.append(P("Comprobantes que descuentan al proveedor:", body))
comprobantes = [
    [P("<b>Asiento</b>", th), P("<b>Cuenta</b>", th), P("<b>Debe</b>", th), P("<b>Haber</b>", th)],
    [P("Ret. IVA 00000001", tc), P("2.1.1.01.013 · Proveedores", tc), P("120,00", tc), P("—", tc)],
    [P("Ret. IVA 00000001", tc), P("2.1.1.01.003 · Iva retenido a proveedores", tc), P("—", tc), P("120,00", tc)],
    [P("Ret. ISLR 00000002", tc), P("2.1.1.01.013 · Proveedores", tc), P("60,00", tc), P("—", tc)],
    [P("Ret. ISLR 00000002", tc), P("2.1.1.01.004 · Retenciones ISLR a terceros", tc), P("—", tc), P("60,00", tc)],
]
story.append(tabla(comprobantes, [3.6 * cm, 7.4 * cm, 2.8 * cm, 2.8 * cm]))
story.append(P(
    "Saldo del proveedor: 1.160,00 (bruto) − 120,00 − 60,00 = "
    "<b>980,00</b> por pagar. Cada asiento muestra la columna «Cuadrado» "
    "(SI/NO) y solo se puede contabilizar cuando Debe = Haber.", nota))

story.append(P("3.4 Estados del ciclo de vida (persistidos)", h2))
est = [
    [P("<b>Estado</b>", th_verde), P("<b>Significado</b>", th_verde)],
    [P("Pendiente", tc), P("Asiento recién propuesto, aún no listo.", tc)],
    [P("Generado", tc), P("Estado por defecto tras «Generar Todos».", tc)],
    [P("Contabilizado", tc), P("Botón «Contabilizar»: queda confirmado y se "
                               "GUARDA en IndexedDB (store estadosContables).", tc)],
    [P("Anulado", tc), P("Botón «Anular» con confirmación: también persiste.", tc)],
]
story.append(tabla(est, [3.4 * cm, 13.2 * cm], hc='#0f766e'))
story.append(MEJORA(
    "Los estados sobreviven a recargas y cambios de empresa: cada asiento se "
    "identifica con <font face='Courier'>tipo:númeroDocumento</font> "
    "(p. ej. <font face='Courier'>compras:FC-000123</font>)."))

story.append(P("3.5 Exportar asientos", h2))
story.append(paso_n("<b>TXT:</b> <font face='Courier'>FECHA|TIPO|DOCUMENTO|…</font> "
                    "con una línea por partida y fila de TOTALES con "
                    "«CUADRADO»."))
story.append(paso_n("<b>CSV:</b> columnas entrecomilladas separadas por «;» "
                    "(compatible con Excel en configuración es-VE)."))
story.append(PageBreak())

# ============================================================
# 4. EXPORTACIÓN
# ============================================================
story.append(P("4. Exportación — Libros, XML y comprobantes", h1))
story.append(NUEVO(
    "Pantalla <font face='Courier'>/exportacion/general</font> con "
    "<b>10 secciones</b> de generación de documentos en TXT, CSV, XML y HTML, "
    "todos listos para el SENIAT o para imprimir."))

exp = [
    [P("<b>Sección</b>", th_naranja), P("<b>Formato</b>", th_naranja),
     P("<b>Contenido</b>", th_naranja)],
    [P("Libro de Compras", tc), P("TXT · CSV", tc),
     P("19 columnas de la providencia SENIAT: tipo, número, control, fecha, "
       "RIF, montos, alícuota, crédito fiscal, retenciones e IGTF.", tc)],
    [P("Libro Mayor", tc), P("TXT", tc),
     P("Una línea por partida con cuenta, nombre, debe, haber y concepto.", tc)],
    [P("Balance de Comprobación", tc), P("TXT", tc),
     P("Agrupado por cuenta con totales y columna de saldo.", tc)],
    [P("Retenciones IVA", tc), P("TXT", tc),
     P("9 columnas: comprobante, fecha, RIF, nombre, base, alícuota, % "
       "contribución, monto y factura.", tc)],
    [P("Retenciones ISLR", tc), P("TXT", tc),
     P("10 columnas; principal + adicionales en filas separadas "
       "(códigos SENIAT 001, 002, 004, 053, 055, 063, 072).", tc)],
    [P("XML Retenciones IVA", tc), P("XML (ISO-8859-1)", tc),
     P("&lt;RetencionesIVA&gt; con RIF, período AAAAMM y detalle por "
       "comprobante (carácteres escapados).", tc)],
    [P("XML Retenciones ISLR", tc), P("XML (ISO-8859-1)", tc),
     P("&lt;RetencionesISLR&gt; con código de concepto, porcentaje y "
       "monto retenido.", tc)],
    [P("Comprobantes de retención", tc), P("HTML imprimible", tc),
     P("Comprobante IVA/ISLR con firma y sello del retenedor; hoja de estilos "
       "@media print.", tc)],
]
story.append(tabla(exp, [4.0 * cm, 3.2 * cm, 9.4 * cm], hc='#ea580c'))
story.append(captura("14-exportacion.png",
                     "Figura 14 — Exportación: 10 secciones con selector de "
                     "período y botones de generación por formato."))

story.append(P("4.1 Ejemplo: XML de retención de IVA", h2))
story.append(P(
    "<font face='Courier' size='8'>"
    "&lt;?xml version=\"1.0\" encoding=\"ISO-8859-1\"?&gt;<br/>"
    "&lt;RetencionesIVA&gt;<br/>"
    "&nbsp;&nbsp;&lt;RifRetenido&gt;J500821484&lt;/RifRetenido&gt;<br/>"
    "&nbsp;&nbsp;&lt;Periodo&gt;202603&lt;/Periodo&gt;<br/>"
    "&nbsp;&nbsp;&lt;RazonSocial&gt;GRUPO HIERROCA&lt;/RazonSocial&gt;<br/>"
    "&nbsp;&nbsp;&lt;DetalleRetencion&gt;<br/>"
    "&nbsp;&nbsp;&nbsp;&nbsp;&lt;Comprobante&gt;00000001&lt;/Comprobante&gt;<br/>"
    "&nbsp;&nbsp;&nbsp;&nbsp;&lt;BaseImponible&gt;1000.00&lt;/BaseImponible&gt;<br/>"
    "&nbsp;&nbsp;&nbsp;&nbsp;&lt;Alicuota&gt;16.00&lt;/Alicuota&gt;<br/>"
    "&nbsp;&nbsp;&nbsp;&nbsp;&lt;MontoRetencion&gt;120.00&lt;/MontoRetencion&gt;<br/>"
    "&nbsp;&nbsp;&lt;/DetalleRetencion&gt;<br/>"
    "&lt;/RetencionesIVA&gt;</font>", nota))

story.append(P("4.2 Nota sobre el filtro de documentos", h2))
story.append(MEJORA(
    "Los generadores solo toman documentos de Compras Diarias: si un "
    "documento trae <font face='Courier'>origenModulo</font> distinto, se "
    "omite; si no trae el campo (documentos importados), se incluye."))
story.append(PageBreak())

# ============================================================
# 5. CORRECCIONES DE FASE
# ============================================================
story.append(P("5. Correcciones aplicadas en esta fase", h1))
corr = [
    [P("<b>Corrección</b>", th_rosa), P("<b>Detalle</b>", th_rosa)],
    [P("Filtro origenModulo", tc),
     P("9 condiciones rotas de la forma <font face='Courier'>!x === 'y'</font> "
       "(siempre falsas) en exportación.js y ExportacionView.vue → ahora "
       "solo se omite si el campo existe y es distinto.", tc)],
    [P("Asientos desde payload real", tc),
     P("<font face='Courier'>generarAsientosPeriodo</font> fusiona el "
       "documento con <font face='Courier'>payload.factura</font>; los "
       "generadores aceptan documento crudo o factura fusionada "
       "(normalizarFactura).", tc)],
    [P("Estados persistidos", tc),
     P("«Contabilizar» y «Anular» guardaban solo en memoria → nuevo store "
       "estadosContables (DB v8) y recarga de estados al generar.", tc)],
    [P("Nómina en el período", tc),
     P("Se adjuntan las líneas por empleado a cada cabecera; se aceptan "
       "líneas planas y agrupadas; base patronal desde totalAsignaciones.", tc)],
    [P("Errores en pantalla", tc),
     P("errores y validacionCuentas no existían en data() → el panel de "
       "validación nunca se mostraba.", tc)],
    [P("Router y guard", tc),
     P("createWebHashHistory() sin argumentos; /empresa accesible logueado; "
       "sin auto-redirect en el selector; v-elfe → v-if en el switcher.", tc)],
]
story.append(tabla(corr, [4.0 * cm, 12.6 * cm], hc='#db2777'))

# ============================================================
# 6. VERIFICACIÓN
# ============================================================
story.append(P("6. Verificación de la fase", h1))
ver = [
    [P("<b>Comprobación</b>", th_verde), P("<b>Resultado</b>", th_verde)],
    [P("ESLint", tc), P("0 errores, 0 avisos", tc)],
    [P("Tests (node:test)", tc),
     P("<b>451/451 en verde</b> — 405 previos + 25 de Contabilizar + 21 de "
       "Exportación", tc)],
    [P("Build", tc), P("Vite OK + PWA (service worker, 19 entries en "
                       "precache)", tc)],
    [P("Capturas", tc), P("5 nuevas (10–14) con datos reales de GRUPO "
                          "HIERROCA vía Chrome headless", tc)],
    [P("Pruebas manuales", tc),
     P("Alta/borrado de empresas, creación de cuenta en el Plan, nómina "
       "ANA GARCÍA con cédula validada, panel de cuentas faltantes y las "
       "10 secciones de exportación", tc)],
]
story.append(tabla(ver, [4.0 * cm, 12.6 * cm]))
story.append(P(
    "<b>Nota:</b> la API (PostgreSQL/Docker) no está disponible en este "
    "entorno; los endpoints <font face='Courier'>/api/*</font> responden "
    "500/ECONNREFUSED. La app opera en modo local (IndexedDB) y la sesión "
    "de las capturas se inyecta en el navegador — por eso los datos son "
    "reales pero la persistencia es del dispositivo.", aviso))

# ============================================================
# 7. PENDIENTES
# ============================================================
story.append(P("7. Pendientes conocidos", h1))
story.append(paso_n("<b>API completa:</b> levantar PostgreSQL/Docker para "
                    "sincronización real (cola syncQueue ya integrada)."))
story.append(paso_n("<b>Fase 8:</b> saldos y estados de cuenta por cuenta."))
story.append(paso_n("<b>H-9 Obras</b> y <b>drag &amp; Drop</b> en el Plan de "
                    "Cuentas."))
story.append(paso_n("<b>PRs a Develop</b> con autor Leand24 (pendientes de "
                    "subir; todo queda local)."))
story.append(Spacer(1, 0.6 * cm))
story.append(P(
    "Manual generado con reportlab. Capturas tomadas con Chrome headless "
    "(CDP) sobre la aplicación real con sesión y datos locales de "
    "GRUPO HIERROCA, C.A.", pie))

doc.build(story, onFirstPage=footer, onLaterPages=footer)
print("Manual de nuevos modulos generado:", SALIDA)
