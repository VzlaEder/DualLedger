# -*- coding: utf-8 -*-
"""
REPORTE PARA EL CLIENTE - Funciones actuales de DualLedger.
Sin lenguaje tecnico: que puede hacer hoy la persona que usa la app.
Capturas reales del sistema.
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
from reportlab.lib.utils import ImageReader

# ------------------------------------------------------------
# Rutas
# ------------------------------------------------------------
BASE = os.path.dirname(os.path.abspath(__file__))
CAPTURAS = os.path.normpath(os.path.join(BASE, "..", "pdf", "capturas"))
CAPTURAS_NUEVAS = os.path.normpath(os.path.join(BASE, "..", "pdf", "capturas-nuevas"))
SALIDA = os.path.normpath(os.path.join(
    BASE, "..", "pdf", "Reportes", "REPORTE-FUNCIONES-DualLedger.pdf"))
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
h1 = ParagraphStyle('H1', parent=styles['Heading1'], fontSize=17, spaceBefore=16,
                    spaceAfter=10, textColor=AZUL)
h2 = ParagraphStyle('H2', parent=styles['Heading2'], fontSize=13, spaceBefore=12,
                    spaceAfter=5, textColor=AZUL2)
body = ParagraphStyle('B', parent=styles['Normal'], fontSize=10.5, leading=15,
                      alignment=TA_JUSTIFY, spaceAfter=6)
nota = ParagraphStyle('N', parent=styles['Normal'], fontSize=10, leading=14,
                      alignment=TA_JUSTIFY, leftIndent=12, rightIndent=12,
                      spaceBefore=4, spaceAfter=8, backColor=colors.HexColor('#eff6ff'),
                      borderPadding=8, borderWidth=0.5, borderColor=AZUL2)
punto = ParagraphStyle('PS', parent=styles['Normal'], fontSize=10.5, leading=15,
                       leftIndent=18, spaceBefore=2, spaceAfter=2)
pie = ParagraphStyle('PI', parent=styles['Normal'], fontSize=8.5, leading=11,
                     alignment=TA_CENTER, textColor=GRIS, spaceBefore=2, spaceAfter=10)
tc = ParagraphStyle('TC', parent=styles['Normal'], fontSize=10, leading=13)
th = ParagraphStyle('TH', parent=styles['Normal'], fontSize=10, leading=13,
                    textColor=colors.white, fontName='Helvetica-Bold')


def P(t, s=body):
    return Paragraph(t, s)


def DESTACADO(t):
    return Paragraph(t, nota)


def LISTA(items):
    return [Paragraph("• " + t, punto) for t in items]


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
    iw, ih = ImageReader(ruta).getSize()
    alto = ANCHO_IMG * ih / iw
    return KeepTogether([Image(ruta, width=ANCHO_IMG, height=alto), P(leyenda, pie)])


def footer(canvas, doc):
    canvas.saveState()
    canvas.setFont('Helvetica', 7.5)
    canvas.setFillColor(colors.grey)
    canvas.drawString(2 * cm, 1.1 * cm, "DualLedger - Reporte de funciones")
    canvas.drawRightString(A4[0] - 2 * cm, 1.1 * cm, "Página %d" % doc.page)
    canvas.setStrokeColor(AZUL)
    canvas.setLineWidth(0.5)
    canvas.line(2 * cm, 1.5 * cm, A4[0] - 2 * cm, 1.5 * cm)
    canvas.restoreState()


doc = SimpleDocTemplate(
    SALIDA, pagesize=A4,
    leftMargin=2 * cm, rightMargin=2 * cm, topMargin=1.8 * cm, bottomMargin=2 * cm,
    title="Reporte de funciones DualLedger", author="DualLedger")

story = []

# ============================================================
# PORTADA
# ============================================================
story.append(Spacer(1, 2.2 * cm))
story.append(P("DualLedger", title_style))
story.append(P("Reporte de funciones de la aplicación", subtitle_style))
story.append(Spacer(1, 0.8 * cm))
story.append(P("DualLedger es el programa con el que llevas el libro de compras y la contabilidad "
               "de tus clientes. Estas páginas muestran lo que ya puedes hacer con él hoy: desde "
               "cargar una factura y que se lea sola, hasta sacar los archivos que pide el SENIAT, "
               "pagar la nómina o pasar todo a la contabilidad."))
story.append(Spacer(1, 0.8 * cm))
story.append(TABLA([
    [Paragraph("Área", th), Paragraph("Página", th)],
    [Paragraph("1. Entrar a la aplicación y manejar varias empresas", tc), Paragraph("3", tc)],
    [Paragraph("2. Cargar y leer facturas (Libro de Compras)", tc), Paragraph("5", tc)],
    [Paragraph("3. Verificar el RIF en el SENIAT", tc), Paragraph("7", tc)],
    [Paragraph("4. Plan de Cuentas", tc), Paragraph("8", tc)],
    [Paragraph("5. Artículos y Proveedores", tc), Paragraph("10", tc)],
    [Paragraph("6. Otras pantallas de compras y gastos", tc), Paragraph("12", tc)],
    [Paragraph("7. Retenciones (IVA e ISLR)", tc), Paragraph("13", tc)],
    [Paragraph("8. Nómina", tc), Paragraph("15", tc)],
    [Paragraph("9. Contabilidad: contabilizar, libro diario y exportar", tc), Paragraph("16", tc)],
    [Paragraph("10. Empresa matriz (estandarizar), respaldo y funcionamiento sin internet", tc), Paragraph("18", tc)],
], [14 * cm, 2.5 * cm]))
story.append(Spacer(1, 0.8 * cm))
story.append(P("Diciembre 2026", subtitle_style))
story.append(PageBreak())

# ============================================================
# 1. ENTRAR Y MULTIEMPRESA
# ============================================================
story.append(P("1. Entrar a la aplicación y manejar varias empresas", h1))
story.append(P("Se entra con usuario y contraseña. Hay dos tipos de usuario: <b>Administrador</b> "
               "(puede hacer todo) y <b>Consultor</b> (trabaja y consulta, pero no crea ni elimina "
               "empresas)."))
story.append(CAPTURA("00-login.png", "Pantalla de acceso con usuario y contraseña."))
story.append(P("Trabajo con varios clientes a la vez", h2))
story.append(P("Puedes tener <b>varias empresas o clientes</b> cargados al mismo tiempo. Cada una "
               "guarda lo suyo por separado: lo de un cliente no se mezcla con lo de otro."))
for t in [
    "Cambia de empresa en segundos desde el botón de arriba, <b>sin cerrar sesión</b>.",
    "Cada empresa tiene su propio plan de cuentas, proveedores, facturas, empleados y nóminas.",
    "Al registrar una empresa se piden <b>nombre, RIF, firma digital y sello</b>, y su período de trabajo (del 01/01 al 31/12 por defecto).",
    "Solo el Administrador puede crear, editar o eliminar empresas.",
]:
    story.append(Paragraph("• " + t, punto))
story.append(Spacer(1, 0.2 * cm))
story.append(CAPTURA("10-empresa-selector.png",
                     "Pantalla de empresas: se elige el cliente con el que se va a trabajar."))
story.append(CAPTURA("11-empresa-switcher.png",
                     "Cambio de empresa desde el encabezado, sin cerrar sesión."))
story.append(PageBreak())

# ============================================================
# 2. LIBRO DE COMPRAS
# ============================================================
story.append(P("2. Cargar y leer facturas (Libro de Compras)", h1))
story.append(P("Aquí se suben las facturas de compra y la aplicación <b>lee los datos sola</b> "
               "(fecha, RIF, montos, IVA...). Tú solo revisas y corriges lo que haga falta."))
story.append(P("Cargar documentos", h2))
for t in [
    "Se pueden subir <b>imágenes (JPG, PNG) o PDF</b>, de una en una o varias a la vez.",
    "Si el PDF tiene varias páginas, cada página se procesa por separado.",
    "Se aceptan facturas, reportes Z y notas de crédito o débito.",
    "Se puede indicar si el lote son facturas normales o de <b>exportación</b>.",
]:
    story.append(Paragraph("• " + t, punto))
story.append(P("Revisar lo leído", h2))
for t in [
    "Cada registro muestra la <b>miniatura de la factura</b> (se puede ampliar haciendo clic) y los datos leídos.",
    "Todo se puede <b>editar</b>: fecha, RIF, nombre, porcentajes, montos, números de factura y control, retenciones...",
    "Mientras editas, la aplicación <b>calcula sola</b> el crédito fiscal y el total, y <b>avisa</b> si algo no cuadra (por ejemplo, si el total no coincide con la suma).",
    "Soporta <b>varias alícuotas de IVA</b> en una misma factura (nacional, importación y una tercera adicional) = “triple IVA”.",
    "Las <b>notas de crédito</b> se manejan con signo negativo (restan en el libro).",
    "Se admite el <b>signo negativo</b> en los montos que correspondan.",
]:
    story.append(Paragraph("• " + t, punto))
story.append(P("Tipos de documento", h2))
for t in [
    "Factura, Nota de Crédito, Nota de Débito, Factura de Exportación y Reporte Z.",
    "Cada tipo ajusta sus valores por defecto (la exportación, por ejemplo, no lleva IVA nacional).",
]:
    story.append(Paragraph("• " + t, punto))
story.append(PageBreak())
story.append(P("Retenciones en la misma factura", h2))
for t in [
    "<b>Ret IVA</b>: se calcula y se muestra el monto de la retención.",
    "<b>Ret ISLR 1 y 2</b> con sus montos e I.S.L.R., más <b>Total retenido</b> y <b>Total a pagar</b>.",
    "El % de contribución del proveedor se completa solo al verificar su RIF en el SENIAT.",
]:
    story.append(Paragraph("• " + t, punto))
story.append(CAPTURA("05-compras-sugerencia.png",
                     "Al procesar una compra, la aplicación sugiere la cuenta contable."))
story.append(DESTACADO("La app aprende: mientras más la uses, mejor te sugiere la cuenta "
                       "contable de cada proveedor y artículo, porque toma en cuenta los "
                       "registros anteriores."))

# ============================================================
# 3. SENIAT
# ============================================================
story.append(P("3. Verificar el RIF en el SENIAT", h1))
story.append(P("Con un solo botón se consulta el RIF del proveedor en el SENIAT y se rellenan "
               "solos la <b>razón social, el % de contribución y la condición</b> del contribuyente."))
for t in [
    "Se escribe un código de verificación (captcha) que muestra el SENIAT.",
    "Si ese RIF ya se consultó antes, se reutiliza el resultado (sin captcha) para ahorrar tiempo.",
    "Se acepta el RIF con o sin guiones.",
]:
    story.append(Paragraph("• " + t, punto))
story.append(CAPTURA("n1_seniat_config.png",
                     "Configuración del SENIAT: solo se define la dirección del servicio; el resto se arma solo.",
                     CAPTURAS_NUEVAS))
story.append(CAPTURA("captcha_seniat.jpg",
                     "Ejemplo del código de verificación que pide el SENIAT.",
                     CAPTURAS_NUEVAS))
story.append(PageBreak())

# ============================================================
# 4. PLAN DE CUENTAS
# ============================================================
story.append(P("4. Plan de Cuentas", h1))
story.append(P("Es la estructura contable de la empresa, con sus niveles (Activo, Pasivo, "
               "Patrimonio, Ingresos, Costos, Egresos...). La aplicación ya trae cargado el "
               "<b>plan de cuentas real de la empresa</b> (185 cuentas)."))
for t in [
    "<b>Crear, editar y eliminar</b> cuentas, con sus códigos y nombres.",
    "<b>Reordenar la jerarquía</b> a gusto del contador (por ejemplo, mover una cuenta de Pasivo a Capital).",
    "<b>Importar</b> el plan desde un archivo de Excel o <b>exportar</b> a CSV/Excel.",
    "Hacer clic en un código <b>filtra su rama</b>: al pulsar “1” se ven todas sus cuentas hasta la 1.2.",
    "Los cambios se aplican completos: si algo falla, no queda a medias.",
    "Al borrar una cuenta, avisa si tiene sub-cuentas o si algo la está usando.",
]:
    story.append(Paragraph("• " + t, punto))
story.append(CAPTURA("01-plan-cuentas.png", "Árbol del plan de cuentas con toda la jerarquía."))
story.append(CAPTURA("02-plan-cuentas-nueva.png", "Alta de una cuenta nueva."))
story.append(PageBreak())

# ============================================================
# 5. ARTICULOS Y PROVEEDORES
# ============================================================
story.append(P("5. Artículos y Proveedores", h1))
story.append(P("Artículos", h2))
story.append(P("El catálogo de artículos está conectado con la contabilidad: cada artículo "
               "puede tener su cuenta contable de compra y de venta."))
for t in [
    "Se hereda la configuración del plan de cuentas al crear el artículo.",
    "Al eliminarlo, se borra de verdad (no queda basura).",
    "“Importar cuentas” crea un artículo por cada cuenta del plan (185 en el plan actual).",
    "Filtros por grupo, medida, almacén, marca y búsqueda libre; clic en un código para ver su rama.",
]:
    story.append(Paragraph("• " + t, punto))
story.append(CAPTURA("04-articulos-herencia.png",
                     "Artículo con las cuentas contables heredadas del plan."))
story.append(P("Proveedores", h2))
for t in [
    "Ficha con datos fiscales: RIF, razón social, dirección fiscal, teléfono.",
    "<b>Cuenta contable predeterminada</b>, días de crédito y concepto de ISLR.",
    "Esos datos se aprovechan solos al cargar una factura de ese proveedor.",
]:
    story.append(Paragraph("• " + t, punto))
story.append(CAPTURA("03-proveedores-cuenta.png", "Proveedor con su cuenta contable predeterminada."))
story.append(PageBreak())

# ============================================================
# 6. OTRAS PANTALLAS
# ============================================================
story.append(P("6. Otras pantallas de compras y gastos", h1))
for t in [
    "<b>Compras diarias</b>: registrar una factura completa del día con sus líneas, retenciones y totales.",
    "<b>Relación de gastos</b>: ver y agrupar los gastos del período.",
    "<b>CxP (cuentas por pagar)</b>: lo que se debe a proveedores.",
    "<b>Activos fijos</b>: registrar un activo, su depreciación y sus cuentas contables.",
    "<b>Documentos no fiscales</b>: notas de entrega y otros documentos que no son factura, guardados aparte.",
    "<b>Historial</b>: todos los documentos procesados antes.",
    "<b>Maestros</b>: conceptos ISLR, alícuotas de IVA y demás catálogos base.",
]:
    story.append(Paragraph("• " + t, punto))
story.append(CAPTURA("06-maestros-islr.png", "Maestro de conceptos de retención de ISLR."))
story.append(PageBreak())

# ============================================================
# 7. RETENCIONES
# ============================================================
story.append(P("7. Retenciones (IVA e ISLR)", h1))
story.append(P("Genera los archivos que pide el portal del SENIAT y los comprobantes en PDF."))
for t in [
    "<b>TXT de Retenciones de IVA</b> (formato oficial, con el RIF del agente).",
    "<b>XML de Retenciones de ISLR</b> (formato oficial).",
    "<b>Comprobante de retención en PDF</b> para imprimir o guardar.",
    "Se elige el rango de fechas y se generan del período.",
    "<b>Retenciones a trabajadores</b>: pagos a personas fuera de la nómina, con su comprobante y exportación.",
]:
    story.append(Paragraph("• " + t, punto))
story.append(CAPTURA("15-retenciones-modal.png", "Detalle del comprobante de retención."))
story.append(CAPTURA("16-retenciones-listado.png", "Listado de retenciones del período."))
story.append(PageBreak())

# ============================================================
# 8. NOMINA
# ============================================================
story.append(P("8. Nómina", h1))
story.append(P("Todo el ciclo de pago del personal."))
for t in [
    "<b>Empleados</b>: cédula, nombre, cargo, departamento, fecha de ingreso, salario base e integral, banco, retención de ISLR...",
    "<b>Conceptos</b> de asignación y deducción totalmente editables (fijos, porcentuales o por fórmula).",
    "<b>Cálculo por período</b> con totales de asignaciones, deducciones, ISLR y <b>neto a pagar</b>.",
    "Estados: borrador, calculada, pagada o anulada.",
    "<b>Retención de ISLR</b> de los trabajadores, con posibilidad de ajuste manual.",
]:
    story.append(Paragraph("• " + t, punto))
story.append(CAPTURA("12-nomina-calculo.png", "Cálculo de una nómina con sus totales."))
story.append(PageBreak())

# ============================================================
# 9. CONTABILIDAD
# ============================================================
story.append(P("9. Contabilidad: contabilizar, libro diario y exportar", h1))
story.append(P("Contabilizar", h2))
story.append(P("Genera los asientos contables a partir de las compras, las retenciones y la "
               "nómina, y permite marcarlos como contabilizados o anulados."))
story.append(CAPTURA("13-contabilizar.png", "Vista de Contabilizar con los asientos generados."))
story.append(P("Exportar", h2))
story.append(P("Se descargan los reportes, libros y comprobantes en <b>Excel (.xlsx), PDF, TXT y "
               "XML</b>, listos para las declaraciones fiscales."))
story.append(CAPTURA("14-exportacion.png", "Centro de exportación con los formatos disponibles."))
story.append(PageBreak())

# ============================================================
# 10. MATRIZ, RESPALDO
# ============================================================
story.append(P("10. Empresa matriz, respaldo y trabajo sin internet", h1))
story.append(P("Empresa matriz (estandarizar)", h2))
for t in [
    "Una empresa se marca como <b>matriz</b> (modelo) y el Administrador la edita con normalidad.",
    "Las empresas creadas desde ella <b>heredan</b> su plan de cuentas, artículos, conceptos ISLR, reglas y parámetros.",
    "Si la matriz cambia, se aplica a todas sus hijas con un botón y <b>confirmación</b> por empresa.",
    "Solo se actualizan las empresas creadas desde esa matriz; las demás no se tocan.",
]:
    story.append(Paragraph("• " + t, punto))
story.append(P("Respaldo y sin internet", h2))
for t in [
    "La información se guarda en el equipo y se sincroniza con la nube: si se cae la conexión, se sigue trabajando.",
    "Al volver la conexión, lo pendiente se envía solo.",
    "Cada empresa tiene su propio espacio de datos, aislado de las demás.",
]:
    story.append(Paragraph("• " + t, punto))
story.append(Spacer(1, 0.8 * cm))
story.append(DESTACADO("Lo que viene: procesar ventas (el módulo de Ventas todavía está en "
                       "construcción) y pasar los datos del sistema anterior de forma automática."))
story.append(Spacer(1, 1.0 * cm))
story.append(P("DualLedger · Libro de Compras y módulos contables", subtitle_style))

doc.build(story, onFirstPage=footer, onLaterPages=footer)
print("PDF generado:", SALIDA)
