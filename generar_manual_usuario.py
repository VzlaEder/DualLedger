# -*- coding: utf-8 -*-
"""
Genera el MANUAL DE USUARIO en PDF (DualLedger) con capturas.

    python generar_manual_usuario.py

Salida: ../pdf/Reportes/MANUAL-USUARIO-DualLedger.pdf
Capturas: ../pdf/capturas/*.png  (generadas con tools/capturas-manual.mjs)
Estilo: sigue el patrón de generar_requisitos_manual.py (reportlab/platypus).
"""
import os
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import cm
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle,
    PageBreak, Image, KeepTogether, ListFlowable, ListItem
)
from reportlab.lib.enums import TA_CENTER, TA_JUSTIFY

# ------------------------------------------------------------
# Rutas (relativas a este archivo, no al cwd)
# ------------------------------------------------------------
BASE = os.path.dirname(os.path.abspath(__file__))
CAPTURAS = os.path.normpath(os.path.join(BASE, "..", "pdf", "capturas"))
SALIDA = os.path.normpath(os.path.join(BASE, "..", "pdf", "Reportes",
                                       "MANUAL-USUARIO-DualLedger.pdf"))
ANCHO_IMG = 17 * cm          # ancho útil A4 con márgenes de 2 cm

# ------------------------------------------------------------
# Estilos
# ------------------------------------------------------------
styles = getSampleStyleSheet()
AZUL = colors.HexColor('#1a56db')
AZUL2 = colors.HexColor('#2563eb')
VERDE = colors.HexColor('#0f766e')
GRIS = colors.HexColor('#555')

title_style = ParagraphStyle('T', parent=styles['Title'], fontSize=22,
                             spaceAfter=12, alignment=TA_CENTER, textColor=AZUL)
subtitle_style = ParagraphStyle('S', parent=styles['Normal'], fontSize=12,
                                alignment=TA_CENTER, textColor=GRIS, spaceAfter=8)
h1 = ParagraphStyle('H1', parent=styles['Heading1'], fontSize=15, spaceBefore=14,
                    spaceAfter=6, textColor=AZUL)
h2 = ParagraphStyle('H2', parent=styles['Heading2'], fontSize=12, spaceBefore=10,
                    spaceAfter=5, textColor=AZUL2)
h3 = ParagraphStyle('H3', parent=styles['Heading3'], fontSize=11, spaceBefore=8,
                    spaceAfter=4, textColor=VERDE)
body = ParagraphStyle('B', parent=styles['Normal'], fontSize=9.8, leading=13.2,
                      alignment=TA_JUSTIFY, spaceAfter=5)
paso = ParagraphStyle('Pa', parent=styles['Normal'], fontSize=9.8, leading=13.2,
                      alignment=TA_JUSTIFY, leftIndent=16, bulletIndent=4,
                      spaceAfter=3)
nota = ParagraphStyle('N', parent=styles['Normal'], fontSize=9.2, leading=12.5,
                      alignment=TA_JUSTIFY, leftIndent=10, rightIndent=10,
                      spaceBefore=3, spaceAfter=6, backColor=colors.HexColor('#eff6ff'),
                      borderPadding=5)
aviso = ParagraphStyle('A', parent=nota, backColor=colors.HexColor('#fef3c7'))
ejemplo = ParagraphStyle('EJ', parent=nota, backColor=colors.HexColor('#ecfdf5'),
                         borderColor=colors.HexColor('#0f766e'), borderWidth=0.5,
                         borderPadding=5)
pie = ParagraphStyle('PI', parent=styles['Normal'], fontSize=8, leading=10.5,
                     alignment=TA_CENTER, textColor=GRIS, spaceBefore=2, spaceAfter=8)
tc = ParagraphStyle('TC', parent=styles['Normal'], fontSize=8.2, leading=10.5)
th = ParagraphStyle('TH', parent=styles['Normal'], fontSize=8.5, leading=10.5,
                    textColor=colors.white, fontName='Helvetica-Bold')


def P(t, s=body):
    return Paragraph(t, s)


def paso_n(t):
    """Paso numerado del flujo."""
    return Paragraph(t, paso, bulletText='•')


def EJ(t):
    """Bloque de ejemplo práctico (fondo verde)."""
    return Paragraph(t, ejemplo)


def tabla(data, cw, hc='#1a56db'):
    t = Table(data, colWidths=cw, repeatRows=1)
    t.setStyle(TableStyle([
        ('GRID', (0, 0), (-1, -1), 0.35, colors.HexColor('#cbd5e1')),
        ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor(hc)),
        ('VALIGN', (0, 0), (-1, -1), 'TOP'),
        ('LEFTPADDING', (0, 0), (-1, -1), 4), ('RIGHTPADDING', (0, 0), (-1, -1), 4),
        ('TOPPADDING', (0, 0), (-1, -1), 3), ('BOTTOMPADDING', (0, 0), (-1, -1), 3),
        ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, colors.HexColor('#f8fafc')]),
    ]))
    return t


def captura(nombre, leyenda):
    """Imagen + pie de figura, sin romper entre sí."""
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
    canvas.setFont('Helvetica', 7)
    canvas.setFillColor(colors.grey)
    canvas.drawString(2 * cm, 1.1 * cm,
                      "DualLedger - Manual de Usuario - Plan de Cuentas, Maestros y Compras")
    canvas.drawRightString(A4[0] - 2 * cm, 1.1 * cm, "Pagina %d" % doc.page)
    canvas.setStrokeColor(AZUL)
    canvas.setLineWidth(0.4)
    canvas.line(2 * cm, 1.4 * cm, A4[0] - 2 * cm, 1.4 * cm)
    canvas.restoreState()


doc = SimpleDocTemplate(
    SALIDA, pagesize=A4,
    leftMargin=2 * cm, rightMargin=2 * cm, topMargin=1.8 * cm, bottomMargin=2 * cm,
    title="Manual de Usuario - DualLedger", author="DualLedger")

story = []

# ============================================================
# PORTADA
# ============================================================
story.append(Spacer(1, 2 * cm))
story.append(P("MANUAL DE USUARIO", title_style))
story.append(P("DualLedger · Libro de Compras - Extractor de Datos", subtitle_style))
story.append(Spacer(1, 0.5 * cm))
portada = [
    [P("<b>Tema:</b>", tc),
     P("Plan de Cuentas universal, artículos con herencia, proveedores, "
       "compras diarias y motor de aprendizaje de cuentas", tc)],
    [P("<b>Dirigido a:</b>", tc),
     P("Contadores, asistentes administrativos y usuarios del sistema", tc)],
    [P("<b>Nivel:</b>", tc),
     P("Básico a intermedio — no requiere conocimientos técnicos", tc)],
    [P("<b>Empresa de ejemplo:</b>", tc), P("GRUPO HIERROCA, C.A. (RIF J500821484)", tc)],
    [P("<b>Contenido:</b>", tc),
     P("7 capturas reales de la aplicación explicadas paso a paso", tc)],
    [P("<b>Fecha:</b>", tc), P("13 de diciembre de 2026", tc)],
]
story.append(tabla(portada, [3.6 * cm, 12.9 * cm]))
story.append(Spacer(1, 0.8 * cm))
story.append(P(
    "<b>Cómo usar este manual:</b> cada sección indica <b>adónde ir</b> en el menú, "
    "<b>qué hacer</b> paso a paso y <b>qué verás</b> en pantalla (las capturas corresponden "
    "a la aplicación real con datos de GRUPO HIERROCA). Si un botón no aparece, revisa la "
    "sección 9 «Preguntas frecuentes».", nota))

# ============================================================
# 1. ACCESO
# ============================================================
story.append(P("1. Acceso al sistema", h1))
story.append(P(
    "DualLedger se abre en el navegador (Chrome, Edge o Firefox). Lo primero que verás es "
    "la pantalla de acceso. Cada usuario tiene su usuario y contraseña asignados por el "
    "administrador; nadie más puede ver tu contraseña.", body))

story.append(P("Pasos", h3))
story.append(paso_n("Escribe tu <b>usuario</b> (ejemplo: <font face='Courier'>admin</font>)."))
story.append(paso_n("Escribe tu <b>contraseña</b>."))
story.append(paso_n("Pulsa <b>Entrar</b>."))
story.append(paso_n(
    "Si los datos son correctos, aparece el <b>Dashboard</b> con el nombre de la empresa "
    "en la esquina superior derecha (ejemplo: <b>GRUPO HIERROCA</b>)."))

story.append(captura("00-login.png",
                     "Figura 1. Pantalla de acceso. Usuario y contraseña, botón Entrar."))

story.append(P(
    "<b>Si la contraseña no es correcta:</b> el sistema no dirá cuál de los dos datos está "
    "mal, por seguridad. Verifica mayúsculas/minúsculas y vuelve a intentar. "
    "<b>Si olvidaste la contraseña:</b> solo el administrador puede restablecerla.", nota))

story.append(P("La barra superior", h3))
story.append(P(
    "Arriba encontrarás: el <b>selector de empresa</b> ( GRUPO HIERROCA ▾ ), el "
    "<b>encendido/apagado</b> del sistema, el <b>sonido</b> de notificaciones y el "
    "<b>tema</b> (claro/oscuro). Debajo hay una barra opcional de <b>API Gemini</b> para "
    "asistente de IA: si no la usas, simplemente ignórala.", body))

story.append(P("El menú lateral", h3))
men = [
    [P("<b>Menú</b>", th), P("<b>Qué contiene</b>", th)],
    [P("Dashboard", tc), P("Resumen de la actividad: documentos, crédito fiscal, proveedores.", tc)],
    [P("Compras", tc), P("Proveedores, artículos, compras diarias, CxP, retenciones, reportes.", tc)],
    [P("Ventas", tc), P("Documentos de venta.", tc)],
    [P("<b>Contabilidad</b>", tc), P("<b>Plan de Cuentas</b> (el catálogo contable universal).", tc)],
    [P("Configuración", tc), P("Usuarios, roles, empresas y parámetros.", tc)],
]
story.append(tabla(men, [4 * cm, 12.5 * cm]))

# ============================================================
# 2. PLAN DE CUENTAS
# ============================================================
story.append(P("2. Contabilidad → Plan de Cuentas", h1))
story.append(P(
    "El <b>Plan de Cuentas</b> es la lista de todas las cuentas contables de la empresa, "
    "organizada en <b>hasta 5 niveles</b> (por ejemplo 1 → 1.1 → 1.1.1 → 1.1.1.01 → "
    "1.1.1.01.001). Aquí defines de dónde salen las cuentas que el sistema usará en "
    "facturas, artículos y proveedores.", body))
story.append(P("<b>Para llegar:</b> menú lateral <b>Contabilidad → Plan de Cuentas</b>.", body))

story.append(P("2.1 Primera vez: cargar el catálogo", h2))
story.append(P(
    "Si es la primera vez que abres la pantalla en este equipo, verás el mensaje "
    "«No hay plan de cuentas en este dispositivo». En ese caso:", body))
story.append(paso_n("Pulsa el botón <b>Cargar catálogo corregido</b>."))
story.append(paso_n(
    "Aparece una confirmación que indica que se cargarán <b>185 cuentas</b>. "
    "Pulsa <b>Cargar</b>."))
story.append(paso_n(
    "Verás el aviso verde <b>«Catálogo corregido cargado: 185 cuentas»</b> y la tabla "
    "se llena."))

story.append(P("2.2 Ver el catálogo", h2))
story.append(captura("01-plan-cuentas.png",
                     "Figura 2. Plan de Cuentas con las 185 cuentas del catálogo, "
                     "filtros y tarjetas de resumen."))
story.append(P("De arriba hacia abajo:", h3))
story.append(paso_n(
    "<b>Botones de archivo:</b> <b>Importar .xls</b> (trae un plan desde Excel), "
    "<b>Exportar CSV</b> y <b>Exportar XLSX</b> (descargan el plan actual)."))
story.append(paso_n(
    "<b>+ Nueva cuenta</b>: abre el formulario para crear una cuenta (sección 2.3)."))
story.append(paso_n(
    "<b>Buscador:</b> escribe parte del código o del nombre (ejemplo: "
    "<font face='Courier'>Inventario</font>) y la tabla se reduce al instante."))
story.append(paso_n(
    "<b>Filtros:</b> <i>Todos los niveles</i> (Nivel 1, 2, 3…), <i>Todos los grupos</i>, "
    "<b>Solo movimientos</b> (cuentas de detalle que registran movimientos) y "
    "<b>Solo inactivas</b>. A la derecha se muestra el contador <b>185 de 185</b>."))
story.append(paso_n(
    "<b>Tarjetas de resumen:</b> total de <b>cuentas</b>, <b>grupos</b>, "
    "<b>movimientos</b> e <b>inactivas</b>."))
story.append(paso_n(
    "<b>La tabla:</b> CÓDIGO, CUENTA, NIVEL, NATURALEZA (A = Activo, P = Pasivo/Patrimonio, "
    "E = Costo/Gasto, R = Ingreso, C = Contra-activo), MOV. (Sí = es cuenta de movimiento), "
    "ORDEN y ESTADO (Activa/Inactiva)."))

story.append(P("Acciones por fila", h3))
filas = [
    [P("<b>Botón</b>", th), P("<b>Qué hace</b>", th)],
    [P("Editar", tc), P("Abre la ficha de la cuenta para modificarla.", tc)],
    [P("+ Sub", tc), P("Crea una cuenta hija debajo de la seleccionada.", tc)],
    [P("⋮ (menú)", tc), P("Más opciones: inactivar, eliminar u otras acciones de la fila.", tc)],
]
story.append(tabla(filas, [3 * cm, 13.5 * cm]))
story.append(P(
    "<b>Atajo:</b> con el cursor en el buscador escribe el código exacto de la cuenta que "
    "buscas (por ejemplo <font face='Courier'>1.1.2.01.004</font>) y pulsa Editar en la "
    "única fila que queda.", nota))

story.append(P("2.3 Crear una cuenta nueva", h2))
story.append(paso_n("Pulsa <b>+ Nueva cuenta</b> (esquina superior derecha)."))
story.append(paso_n("Completa la ficha (tabla siguiente) y pulsa <b>Guardar</b>. "
                    "Si te arrepientes, pulsa <b>Cancelar</b>."))
story.append(captura("02-plan-cuentas-nueva.png",
                     "Figura 3. Diálogo «Nueva cuenta»: identidad, naturaleza, "
                     "configuración heredable de artículos y saldos informativos."))

campos = [
    [P("<b>Campo</b>", th), P("<b>Qué es / consejo</b>", th)],
    [P("Código *", tc),
     P("Es la <b>identidad</b> de la cuenta: no se repite. Al crear una, el sistema sugiere "
       "el siguiente código (ej. «Sugerido: 8») y puedes cambiarlo. La jerarquía se deduce "
       "de las cifras del código.", tc)],
    [P("Nombre *", tc), P("Texto descriptivo visible en reportes (ej. «Cajas y Bancos»).", tc)],
    [P("Naturaleza", tc),
     P("Activo · Pasivo/Patrimonio · Costo/Gasto · Ingreso · Contra-activo. Se deriva del "
       "código, pero puedes ajustarla si el contador lo requiere.", tc)],
    [P("Estado", tc), P("Activa o Inactiva. Las inactivas no se eligen en facturas nuevas.", tc)],
    [P("Grupo", tc), P("Primera cifra del código (el sistema lo completa solo).", tc)],
    [P("Tipo de movimiento", tc),
     P("<b>Campo automático</b>: muestra «Movimiento (hoja)» si el código tiene 5 niveles "
       "(registra asientos) o «Cabecera (tiene subcuentas)» si tiene menos.", tc)],
    [P("Configuración de artículos", tc),
     P("Bloque <b>«hereda al crear artículos»</b>: Tipo (Producto/Servicio), IVA y Grupo de "
       "artículos. Todo artículo que apunte a esta cuenta tomará esos valores por defecto "
       "(ver sección 4).", tc)],
    [P("Saldos (§9 — informativos)", tc),
     P("Saldo inicial, Debe, Haber y Saldo final. <b>Solo lectura</b> en esta versión: se "
       "muestran como referencia.", tc)],
]
story.append(tabla(campos, [4.2 * cm, 12.3 * cm]))

story.append(EJ(
    "<b>EJEMPLO — Crear la cuenta «Banco Nacional de Crédito».</b> Busca en la tabla la "
    "cuenta <font face='Courier'>1.1.1.01.001</font> «Cajas Y Bancos» y pulsa <b>+ Sub</b> "
    "en su fila: se abre la ficha ya preparada como hija de esa cuenta y el sistema "
    "<b>sugiere el siguiente código libre</b>, <font face='Courier'>1.1.1.01.002</font> "
    "(lo ves escrito en «Sugerido: …»; puedes cambiarlo). Escribe: <b>Nombre</b> = «Banco "
    "Nacional de Crédito» · <b>Naturaleza</b> = Activo (ya viene marcada porque el código "
    "empieza con 1) · <b>Estado</b> = Activa · <b>Grupo</b> = 1 (se completa solo). "
    "<b>Tipo de movimiento</b> no se toca: es un campo automático que mostrará «Movimiento "
    "(hoja)» porque el código tiene 5 niveles, y por eso esta cuenta podrá registrar "
    "facturas. En el bloque <i>Configuración de artículos</i> no marcas nada, porque una "
    "cuenta de bancos no se usa para artículos. Pulsa <b>Guardar</b>: la cuenta aparece en "
    "la tabla con <b>Nivel 5</b>, naturaleza <b>A</b>, Mov. <b>Sí</b> y estado <b>Activa</b>, "
    "justo debajo de «Cajas Y Bancos». Si en su lugar escribieras <font face='Courier'>"
    "1.1.1</font> (3 niveles), sería una cuenta de <b>agrupación</b>: sirve para resumir, "
    "pero no registra facturas."))

story.append(P("2.4 Editar una cuenta", h2))
story.append(paso_n("Busca la cuenta por su código o nombre."))
story.append(paso_n("Pulsa <b>Editar</b> en su fila."))
story.append(paso_n("Modifica lo que necesites y pulsa <b>Guardar</b>."))
story.append(P(
    "<b>Cambiar el código</b> es especial: el enlace «Cambiar código…» avisa que "
    "reapadrina toda la rama y repara las referencias. Hazlo solo si el contador lo pide.", aviso))

story.append(EJ(
    "<b>EJEMPLO — Corregir el nombre y el IVA de una cuenta.</b> En el buscador escribe "
    "<font face='Courier'>1.1.2.01.004</font> → queda una sola fila («Inventario») → pulsa "
    "<b>Editar</b>. En el diálogo cambia <b>Nombre</b> a «Inventario general» y, en el "
    "bloque de artículos, pon <b>Tipo</b> = Producto, <b>IVA</b> = 16% y <b>Grupo de "
    "artículos</b> = Suministros; pulsa <b>Guardar</b>. Esos tres valores son los que "
    "heredarán todos los artículos que apunten a esta cuenta (sección 4). Si en cambio "
    "pulsaras «Cambiar código…» y escribieras <font face='Courier'>1.1.2.01.104</font>, el "
    "sistema renombraría la cuenta <b>y todas sus hijas</b>, además de reparar artículos, "
    "proveedores y documentos que la referencian: es una operación segura, pero solo "
    "necesaria cuando el contador reestructura el plan."))

# ============================================================
# 3. PROVEEDORES
# ============================================================
story.append(P("3. Compras → Proveedores", h1))
story.append(P(
    "Un proveedor guarda sus datos fiscales (RIF, nombre, dirección), sus "
    "<b>retenciones</b> y, de forma opcional, una <b>cuenta contable predeterminada</b> "
    "que el sistema usará al registrar sus facturas.", body))
story.append(P("<b>Para llegar:</b> menú lateral <b>Compras → Proveedores</b>.", body))

story.append(P("3.1 Crear un proveedor", h2))
story.append(paso_n("Pulsa <b>+ Nuevo</b>."))
story.append(paso_n(
    "Escribe el <b>RIF</b> (ej. <font face='Courier'>J-30674829-6</font>) y el "
    "<b>Nombre / Razón social</b> (ej. FERRETERÍA EL TRABAJO, C.A.)."))
story.append(paso_n(
    "Si deseas, elige una <b>Cuenta predeterminada</b>: se abre un selector con el plan "
    "de cuentas; escribe para buscar (ej. «honorarios contadores») y pulsa la cuenta."))
story.append(paso_n(
    "Revisa las <b>Retenciones</b>: <i>Retención de IVA</i> (75% según condición SENIAT) "
    "y <i>Retención ISLR</i> (concepto de la tabla oficial; «— Sin retención —» si no "
    "aplica)."))
story.append(paso_n("Pulsa <b>Guardar</b> y verás el proveedor en el listado."))
story.append(captura("03-proveedores-cuenta.png",
                     "Figura 4. Ficha de proveedor con la cuenta predeterminada "
                     "6.1.1.07.002 Honorarios Contadores."))

story.append(P(
    "<b>¿Para qué sirve la cuenta predeterminada?</b> Tal como indica el propio formulario: "
    "«Si tiene cuenta, Compras diarias la precarga al elegir este proveedor (y puedes "
    "cambiarla antes de guardar)». Es la forma más rápida de que cada factura del proveedor "
    "caiga en la cuenta correcta sin teclear nada.", nota))

story.append(EJ(
    "<b>EJEMPLO — Ficha completa del proveedor FERRETERÍA EL TRABAJO, C.A.</b> "
    "Pulsa <b>+ Nuevo</b> y llena los campos así: "
    "<b>RIF</b> = <font face='Courier'>J-30674829-6</font> · "
    "<b>Nombre / Razón social</b> = «FERRETERÍA EL TRABAJO, C.A.» · "
    "<b>Dirección</b> = Av. Principal, Edificio Faja, Local 3, Maracaibo (opcional) · "
    "<b>Cuenta predeterminada</b> = pulsa el campo, escribe «honorarios contadores» en el "
    "selector y elige <font face='Courier'>6.1.1.07.002 Honorarios Contadores</font> "
    "(es la cuenta que usarán sus facturas; elige la que corresponda a tu caso) · "
    "<b>Retención de IVA</b> = 75% (lo indica el SENIAT para este proveedor) · "
    "<b>Retención ISLR</b> = «— Sin retención —» o el concepto 002 si el pago es por "
    "honorarios. Pulsa <b>Guardar</b>: el proveedor aparece en el listado (el contador "
    "muestra <b>1 de 1</b>). "
    "<b>En la siguiente factura</b>, al elegirlo en el campo Proveedor, el campo "
    "<b>Cuenta contable (C.C Compra)</b> se completará solo con "
    "<font face='Courier'>6.1.1.07.002</font>: ya no tendrás que buscarlo."))

story.append(P("3.2 Campos de la ficha", h2))
prov = [
    [P("<b>Campo</b>", th), P("<b>Detalle</b>", th)],
    [P("Código de validación", tc), P("Opcional; se usa si el SENIAT lo indica.", tc)],
    [P("Nombre / Razón social *", tc), P("Razón social completa del proveedor.", tc)],
    [P("Dirección / Dirección fiscal", tc), P("Domicilio comercial y fiscal.", tc)],
    [P("Condición (SENIAT)", tc), P("Se llena al consultar la condición ante el SENIAT.", tc)],
    [P("Clasificación / Días de crédito", tc), P("Categoría del proveedor y plazo de pago.", tc)],
    [P("Retención de IVA", tc),
     P("75% o 100% según la información que muestra el SENIAT al consultar.", tc)],
    [P("Retención ISLR", tc),
     P("Concepto de retención aplicable (001, 002, 004, 053, 055, 063, 072).", tc)],
    [P("Proveedor extranjero / Crédito fiscal no deducible", tc),
     P("Casillas especiales; márcalas solo si corresponde.", tc)],
]
story.append(tabla(prov, [5 * cm, 11.5 * cm]))

# ============================================================
# 4. ARTÍCULOS
# ============================================================
story.append(P("4. Compras → Artículos (herencia de configuración)", h1))
story.append(P(
    "Un artículo representa lo que se compra o vende (producto o servicio). Su característica "
    "más importante es que <b>hereda la configuración de la cuenta contable</b> a la que "
    "apunta: no tienes que repetir Tipo, IVA ni Grupo en cada artículo.", body))
story.append(P("<b>Para llegar:</b> menú lateral <b>Compras → Artículos</b>.", body))

story.append(P("4.1 Crear un artículo", h2))
story.append(paso_n("Pulsa <b>+ Nuevo</b>."))
story.append(paso_n(
    "Escribe el <b>Código</b> (ej. <font face='Courier'>INV-MAT-01</font>) y el "
    "<b>Artículo</b> (el nombre; ej. «Resma de papel tamaño carta»)."))
story.append(paso_n(
    "En <b>C.C Compra</b> elige la cuenta contable: se abre el selector de cuentas; "
    "escribe «Inventario» y pulsa la cuenta <font face='Courier'>1.1.2.01.004</font>."))
story.append(paso_n(
    "Observa cómo <b>Tipo, IVA y Grupo de artículos se completan solos</b> con lo "
    "configurado en esa cuenta."))
story.append(paso_n("Pulsa <b>Guardar</b>."))
story.append(captura("04-articulos-herencia.png",
                     "Figura 5. Artículo nuevo: el aviso «Configuración definida en "
                     "1.1.2.01.004 Inventario · aplicada a Tipo, IVA, Grupo Artículos» "
                     "confirma la herencia."))

story.append(P(
    "<b>El aviso de herencia</b> (línea con engranaje ⚙ al inicio de la ficha) te dice "
    "de qué cuenta viene la configuración y a qué campos se aplica. Si cambias la cuenta, "
    "los valores vuelven a derivarse de la nueva. Si la configuración está en una cuenta "
    "superior (por ejemplo en <font face='Courier'>1.1.2.01</font>), el aviso dice "
    "«heredada de» en lugar de «definida en».", nota))

story.append(EJ(
    "<b>EJEMPLO — Herencia paso a paso con INV-MAT-01.</b> Antes de crear el artículo, "
    "configuraste en el Plan de Cuentas la cuenta <font face='Courier'>1.1.2.01.004</font> "
    "«Inventario» con <b>Tipo</b> = Producto, <b>IVA</b> = 16% y <b>Grupo Artículos</b> = "
    "Suministros. Ahora, en Artículos, creas el código <font face='Courier'>INV-MAT-01</font> "
    "«Resma de papel tamaño carta» y eliges esa cuenta en <b>C.C Compra</b>. En ese instante:"))
story.append(tabla([
    [P("<b>Campo</b>", th), P("<b>En la cuenta 1.1.2.01.004</b>", th),
     P("<b>En el artículo INV-MAT-01</b>", th)],
    [P("Tipo", tc), P("Producto", tc), P("Producto (completado solo)", tc)],
    [P("IVA", tc), P("16%", tc), P("16% (completado solo)", tc)],
    [P("Grupo Artículos", tc), P("Suministros", tc), P("Suministros (completado solo)", tc)],
    [P("C.C Compra", tc), P("—", tc), P("<font face='Courier'>1.1.2.01.004</font> (elegido por ti)", tc)],
], [3.6 * cm, 6 * cm, 6.9 * cm]))
story.append(EJ(
    "<b>…y si el artículo es exento:</b> el IVA heredado es solo un punto de partida. "
    "Cambia el campo <b>IVA</b> del artículo a <b>0%</b> antes de guardar: el artículo "
    "quedará exento sin tocar la cuenta contable, y el aviso ⚙ seguirá mostrando de dónde "
    "vino el resto de la configuración."))

story.append(P("4.2 ¿Y si quiero un valor distinto?", h2))
story.append(P(
    "Los campos heredados son un <b>punto de partida</b>: puedes sobreescribirlos en el "
    "artículo (por ejemplo, poner IVA 0% en un artículo exento). La herencia ahorra "
    "trabajo, no te obliga.", body))

story.append(P("4.3 Pestañas del artículo", h2))
pest = [
    [P("<b>Pestaña</b>", th), P("<b>Contenido</b>", th)],
    [P("Producto", tc), P("Datos principales: código, nombre, tipo, IVA, grupo, precios, stocks, C.C Venta y C.C Compra.", tc)],
    [P("Análisis", tc), P("Movimientos y estadísticas del artículo.", tc)],
    [P("Productos Compuestos", tc), P("Artículos armados a partir de otros (listas de materiales).", tc)],
    [P("Lista de Precios", tc), P("Precios por escalas o listas.", tc)],
    [P("Avanzado", tc), P("Opciones adicionales para usuarios experimentados.", tc)],
]
story.append(tabla(pest, [4 * cm, 12.5 * cm]))

# ============================================================
# 5. COMPRAS DIARIAS
# ============================================================
story.append(P("5. Compras → Compras diarias", h1))
story.append(P(
    "Aquí se registran las facturas de compra. Es también donde el sistema "
    "<b>aprende</b> en qué cuenta contable poner cada línea (sección 6).", body))
story.append(P("<b>Para llegar:</b> menú lateral <b>Compras → Compras diarias</b>.", body))

story.append(P("5.1 Registrar una factura", h2))
story.append(paso_n("Pulsa <b>+ Nuevo</b>. Se abre la ficha con dos pestañas: "
                    "<b>Encabezado</b> y <b>Detalles</b>."))
story.append(paso_n(
    "En <b>Encabezado</b>: elige el <b>tipo de documento</b> (FC = factura de compra), "
    "escribe el <b>Nro. Factura</b> y elige el <b>Proveedor</b> (se abre un listado; "
    "escribe parte del nombre, por ejemplo FERRETERÍA)."))
story.append(paso_n(
    "Al elegir el proveedor, si tiene <b>cuenta predeterminada</b> el sistema la precarga "
    "en <b>Cuenta contable (C.C Compra)</b>."))
story.append(paso_n(
    "En <b>Detalles</b> pulsa <b>Importar</b>, elige el artículo en el listado "
    "(ej. INV-MAT-01) y escribe el <b>precio</b> de la línea. Repite por cada artículo."))
story.append(paso_n(
    "Pulsa <b>Guardar(F2)</b>. El sistema calcula totales, genera las retenciones de IVA "
    "e ISLR y vuelve al listado («Registro de las facturas»)."))
story.append(P(
    "<b>Si aparece un aviso «Guardado localmente: sincronización pendiente»</b> es "
    "normal: la información quedó guardada en este equipo y se enviará al servidor cuando "
    "éste vuelva a estar disponible.", nota))

story.append(EJ(
    "<b>EJEMPLO — Factura FC-000123, de principio a fin.</b> En <b>+ Nuevo</b> → pestaña "
    "<b>Encabezado</b>: tipo de documento <b>FC</b>, <b>Nro. Factura</b> = "
    "<font face='Courier'>FC-000123</font>, <b>Proveedor</b> = FERRETERÍA EL TRABAJO "
    "(el sistema precarga su cuenta <font face='Courier'>6.1.1.07.002</font>). En "
    "<b>Detalles</b> → <b>Importar</b> → artículo <font face='Courier'>INV-MAT-01</font> y "
    "<b>precio</b> = 250 (la cantidad arranca en 1 y la alícuota en 16%). Al pulsar "
    "<b>Guardar(F2)</b> el sistema calcula solo:"))
story.append(tabla([
    [P("<b>Concepto</b>", th), P("<b>Cálculo</b>", th), P("<b>Resultado</b>", th)],
    [P("Subtotal (base imponible)", tc), P("1 × Bs 250,00", tc), P("Bs 250,00", tc)],
    [P("IVA 16%", tc), P("250,00 × 16 / 100", tc), P("Bs 40,00", tc)],
    [P("Total general", tc), P("250,00 + 40,00", tc), P("<b>Bs 290,00</b>", tc)],
    [P("Retención de IVA (75%)", tc), P("250,00 × 16% × 75%", tc), P("<b>Bs 30,00</b>", tc)],
    [P("Se le paga al proveedor", tc), P("290,00 − 30,00", tc), P("Bs 260,00", tc)],
    [P("Se deposita al SENIAT", tc), P("retención del comprobante", tc), P("Bs 30,00", tc)],
], [5.6 * cm, 6 * cm, 4.9 * cm]))
story.append(EJ(
    "<b>…variar la cantidad cambia todo:</b> si la línea fuera <b>4</b> unidades × Bs 250,00, "
    "el subtotal sería Bs 1.000,00, el IVA Bs 160,00, el total Bs 1.160,00 y la retención "
    "del 75% Bs 120,00 (1.000 × 16% × 75%). Nada de esto se teclea: solo cambias cantidad "
    "o precio y las casillas de totales y retenciones se recalculan al instante."))

story.append(P("5.2 La sugerencia de cuenta", h2))
story.append(P(
    "Al elegir proveedor y artículo, el sistema <b>recuerda</b> qué cuenta usaste antes "
    "para esa combinación y la muestra en un recuadro <b>💡 SUGERENCIA</b>:", body))
story.append(captura("05-compras-sugerencia.png",
                     "Figura 6. Chip de sugerencia: cuenta 6.1.1.07.002 Honorarios "
                     "Contadores, origen «Aprendido», confianza 55%."))
sug = [
    [P("<b>Elemento</b>", th), P("<b>Significado</b>", th)],
    [P("Cuenta sugerida", tc),
     P("Ej. <font face='Courier'>6.1.1.07.002 Honorarios Contadores</font>.", tc)],
    [P("Etiqueta de origen", tc),
     P("<b>Aprendido</b> = viene de facturas anteriores. <b>Configurado</b> = lo definiste "
       "tú en un maestro (y siempre gana).", tc)],
    [P("Confianza (%)", tc),
     P("Cuántas veces se usó esa cuenta. Más registros = mayor porcentaje. "
       "Por debajo de 60% se marca «sugerencia débil».", tc)],
    [P("Explicación", tc),
     P("Ej. «regla: proveedor + artículo — 1 registro(s) previo(s) con este proveedor "
       "y artículo».", tc)],
    [P("Usar", tc), P("Acepta la sugerencia y la copia en el campo de cuenta.", tc)],
    [P("Descartar", tc),
     P("Rechaza la sugerencia para esa combinación: no volverá a proponerse.", tc)],
]
story.append(tabla(sug, [4 * cm, 12.5 * cm]))

story.append(EJ(
    "<b>EJEMPLO — La sugerencia en acción (tal como en la Figura 6).</b> "
    "<b>(1)</b> En la factura <font face='Courier'>FC-000123</font> elegiste el proveedor "
    "FERRETERÍA EL TRABAJO y el artículo <font face='Courier'>INV-MAT-01</font>: al guardar, "
    "el sistema creó la regla «proveedor + artículo» con 1 registro. "
    "<b>(2)</b> Al abrir la factura siguiente y volver a elegir ese mismo proveedor, aparece "
    "el recuadro <b>💡 Sugerencia</b> con la cuenta "
    "<font face='Courier'>6.1.1.07.002</font> «Honorarios Contadores», la etiqueta "
    "<b>Aprendido · 55%</b> y la explicación «regla: proveedor + artículo — 1 registro(s) "
    "previo(s) con este proveedor y artículo». "
    "<b>(3)</b> Pulsa <b>Usar</b> (o el propio código) y la cuenta se copia al campo con el "
    "aviso «Cuenta sugerida aplicada». "
    "<b>(4)</b> Si en cambio eliges otra cuenta y guardas, el sistema la toma como la buena "
    "y la recordará: <b>aprende de tus correcciones</b>. "
    "<b>(5)</b> Si no quieres que vuelva a proponerse, pulsa <b>Descartar</b>."))
story.append(P(
    "<b>Cómo se calcula el porcentaje:</b> 50% base + 5% por cada registro previo, con "
    "tope de 95%. Por eso 1 registro = 55% (se marca «sugerencia débil» por debajo de "
    "60%), 2 registros = 60% y ya 8 registros = 90%. Las reglas que <b>configuraste tú</b> "
    "siempre salen al 100% con la etiqueta «Configurado».", nota))

# ============================================================
# 6. MOTOR DE APRENDIZAJE
# ============================================================
story.append(P("6. Cómo aprende el sistema (motor de cuentas)", h1))
story.append(P(
    "El objetivo es que cada vez teclees menos: el sistema observa qué cuenta usaste en "
    "cada factura y la propone la próxima vez. Funciona con <b>reglas</b> ordenadas de "
    "más específica a más general:", body))

reglas = [
    [P("<b>Prioridad</b>", th), P("<b>Regla</b>", th), P("<b>Ejemplo</b>", th)],
    [P("Configurado", tc), P("Tipo de documento → IVA", tc),
     P("Factura → cuenta de IVA de compra.", tc)],
    [P("Configurado", tc), P("Retención IVA / ISLR → cuenta", tc),
     P("Retención 75% → cuenta de venta/compra.", tc)],
    [P("1", tc), P("Proveedor + artículo", tc),
     P("FERRETERÍA + INV-MAT-01 → la cuenta que usaste la última vez.", tc)],
    [P("2", tc), P("Artículo", tc), P("INV-MAT-01 → cuenta usada habitualmente.", tc)],
    [P("3", tc), P("Proveedor", tc), P("FERRETERÍA → cuenta del proveedor.", tc)],
    [P("4", tc), P("Categoría de artículo", tc), P("Grupo «Suministros» → su cuenta.", tc)],
    [P("5", tc), P("Cuenta del proveedor", tc),
     P("La cuenta predeterminada del proveedor (sección 3).", tc)],
    [P("6", tc), P("Cuenta por defecto", tc), P("Último recurso: la cuenta configurada por defecto.", tc)],
]
story.append(tabla(reglas, [2.6 * cm, 5.4 * cm, 8.5 * cm]))

story.append(P("Reglas que conviene recordar", h3))
story.append(paso_n(
    "<b>Lo que tú configuras siempre gana</b> sobre lo aprendido, sin importar cuántas "
    "veces se haya usado otra cuenta."))
story.append(paso_n(
    "<b>Aprende también de tus correcciones:</b> si ignoras la sugerencia y eliges otra "
    "cuenta, el sistema toma tu decisión como la buena y la recordará."))
story.append(paso_n(
    "<b>Puedes olvidar una regla:</b> el botón <b>Descartar</b> deja de proponer esa "
    "combinación."))
story.append(paso_n(
    "<b>No parte de cero:</b> si aún no hay reglas, el sistema las genera recorriendo las "
    "compras ya registradas."))

story.append(EJ(
    "<b>EJEMPLO VISUAL — Cómo el motor elige la cuenta en 3 pasos.</b> "
    "Supón que estás registrando una factura de FERRETERÍA EL TRABAJO "
    "(RIF <font face='Courier'>J-30674829-6</font>) con el artículo "
    "<font face='Courier'>INV-MAT-01</font> y escribes una cuenta en el campo C.C Compra. "
    "El motor evalúa las reglas en orden y se queda con la primera que coincida:"))
story.append(tabla([
    [P("<b>Orden</b>", th), P("<b>Regla probada</b>", th),
     P("<b>¿Coincide?</b>", th), P("<b>Resultado</b>", th)],
    [P("1", tc), P("Tipo documento → IVA", tc), P("No (no hay cuenta IVA configurada)", tc),
     P("Sigue buscando", tc)],
    [P("2", tc), P("Retención IVA 75%", tc), P("No (no hay cuenta retención)", tc),
     P("Sigue buscando", tc)],
    [P("3", tc), P("Retención ISLR concepto 002", tc), P("No (no hay cuenta ISLR)", tc),
     P("Sigue buscando", tc)],
    [P("4", tc), P("Proveedor + artículo", tc),
     P("<b>Sí: 1 registro previo con este proveedor y artículo</b>", tc),
     P("<b>¡ÉSTA! → 6.1.1.07.002 Honorarios Contadores (Aprendido · 55%)</b>", tc)],
], [1.5 * cm, 6 * cm, 5.5 * cm, 8 * cm]))
story.append(EJ(
    "<b>…y si hubieras configurado una cuenta predeterminada en el proveedor (sección 3),</b> "
    "esa regla (prioridad 50) habría ganado sobre la aprendida (prioridad 10), porque "
    "<b>lo que tú configuras siempre gana</b>, sin importar cuántas veces se haya usado "
    "otra cuenta. Por eso es importante poner la cuenta en la ficha del proveedor cuando "
    "es fija."))

# ============================================================
# 7. MAESTROS / ISLR
# ============================================================
story.append(P("7. Maestros → Conceptos de Retención ISLR", h1))
story.append(P(
    "Los conceptos de retención de impuesto sobre la renta (ISLR) son los "
    "<b>7 códigos oficiales del SENIAT</b>. Se usan al configurar la retención ISLR de un "
    "proveedor (sección 3) y al generar el archivo XML de retenciones.", body))
story.append(P(
    "<b>Para llegar:</b> menú lateral <b>Compras → Procesar</b> y, dentro de la pantalla, "
    "la pestaña <b>Maestros</b> → sección <b>Conceptos de Retención ISLR</b>.", body))

story.append(captura("06-maestros-islr.png",
                     "Figura 7. Conceptos de Retención ISLR con los códigos oficiales "
                     "del SENIAT y parámetros del módulo."))
islr = [
    [P("<b>Código</b>", th), P("<b>Concepto</b>", th), P("<b>%</b>", th),
     P("<b>Se retiene a</b>", th)],
    [P("001", tc), P("Sueldos y Salarios", tc), P("0", tc), P("Natural (V-/E-)", tc)],
    [P("002", tc), P("Honorarios Profesionales no mercantiles PNR", tc), P("3", tc),
     P("Natural (V-/E-)", tc)],
    [P("004", tc), P("Actividades Profesionales no mercantiles PJD", tc), P("5", tc),
     P("Jurídica (J-)", tc)],
    [P("053", tc), P("Pago a empresas contratistas PNR", tc), P("1", tc),
     P("Natural (V-/E-)", tc)],
    [P("055", tc), P("Pago a empresas contratistas PJD", tc), P("2", tc),
     P("Jurídica (J-)", tc)],
    [P("063", tc), P("Canon de Arrendamiento de bienes inmuebles en el país PJD", tc),
     P("5", tc), P("Jurídica (J-)", tc)],
    [P("072", tc), P("Transporte, fletes y gastos de transportación PJD", tc), P("3", tc),
     P("Jurídica (J-)", tc)],
]
story.append(tabla(islr, [2.2 * cm, 8.6 * cm, 1.7 * cm, 4 * cm]))

story.append(P("Qué puedes hacer en esta pantalla", h3))
story.append(paso_n(
    "<b>Editar %, Sustraendo (UT) y Base mínima (UT)</b> de cada concepto; la casilla "
    "<b>Activo</b> permite quitar un concepto de la lista sin borrarlo."))
story.append(paso_n(
    "<b>Auditar (Gemini)</b>: pide a la IA que revise los nombres. "
    "<b>Restaurar valores</b> devuelve la tabla oficial. "
    "<b>Guardar y sincronizar</b> graba los cambios."))
story.append(paso_n(
    "Más abajo están los <b>Parámetros del módulo</b>: razón social (GRUPO HIERROCA, C.A.), "
    "RIF (J500821484), dirección, tasas de IVA/IGTF y unidad tributaria — datos que usan "
    "los comprobantes y las salidas al SENIAT."))

story.append(EJ(
    "<b>EJEMPLO — Cálculo ISLR para honorarios (código 002, 3%).</b> "
    "Pagas <b>Bs 1.000,00</b> a un profesional (persona natural, RIF V-...). "
    "Parámetros actuales (ejemplo): <b>UT = Bs 9,00</b>, <b>sustraendo = 0 UT</b>, "
    "<b>base mínima = 0 UT</b>. Cálculo:"))
story.append(tabla([
    [P("<b>Paso</b>", th), P("<b>Operación</b>", th), P("<b>Resultado</b>", th)],
    [P("1. Base", tc), P("Monto bruto de la factura", tc), P("Bs 1.000,00", tc)],
    [P("2. Aplicar %", tc), P("1.000,00 × 3 / 100", tc), P("Bs 30,00", tc)],
    [P("3. Restar sustraendo", tc), P("30,00 − (0 × 9,00)", tc), P("Bs 30,00", tc)],
    [P("4. Verificar base mínima", tc), P("1.000,00 > 0 UT (0)", tc), P("Sí se retiene", tc)],
    [P("<b>Retención final</b>", tc), P("max(0, 30,00 − 0)", tc), P("<b>Bs 30,00</b>", tc)],
], [5 * cm, 6.5 * cm, 5 * cm]))
story.append(EJ(
    "<b>EJEMPLO — Arrendamiento (código 063, 5%, sustraendo 300 UT).</b> "
    "Pagas <b>Bs 500.000,00</b> de alquiler a una empresa (J-). "
    "Parámetros: <b>UT = Bs 9,00</b>, <b>sustraendo = 300 UT</b> = Bs 2.700,00, "
    "<b>base mínima = 0 UT</b>."))
story.append(tabla([
    [P("<b>Paso</b>", th), P("<b>Operación</b>", th), P("<b>Resultado</b>", th)],
    [P("1. Base", tc), P("Monto bruto del canon", tc), P("Bs 500.000,00", tc)],
    [P("2. Aplicar %", tc), P("500.000,00 × 5 / 100", tc), P("Bs 25.000,00", tc)],
    [P("3. Restar sustraendo", tc), P("25.000,00 − 2.700,00", tc), P("Bs 22.300,00", tc)],
    [P("4. Verificar base mínima", tc), P("500.000,00 > 0", tc), P("Sí se retiene", tc)],
    [P("<b>Retención final</b>", tc), P("max(0, 22.300,00)", tc), P("<b>Bs 22.300,00</b>", tc)],
], [5 * cm, 6.5 * cm, 5 * cm]))
story.append(P(
    "<b>En el XML de retenciones</b> el sistema emite siempre el <b>código SENIAT</b> "
    "(ej. 002, 063, 072), no el nombre del concepto. Si en tu ficha del proveedor "
    "pusiste código 002 (Honorarios), el XML llevará <font face='Courier'>&lt;codigo&gt;002&lt;/codigo&gt;</font>.",
    nota))

# ============================================================
# 8. CONCEPTOS CLAVE
# ============================================================
story.append(P("8. Conceptos clave en lenguaje sencillo", h1))
conceptos = [
    [P("<b>Término</b>", th), P("<b>Significado</b>", th)],
    [P("Cuenta contable", tc),
     P("El «sobre» donde se apunta cada movimiento de dinero (ej. Cajas y Bancos, Inventario).", tc)],
    [P("Nivel", tc),
     P("Profundidad en el árbol: 1 = grupo mayor, 5 = cuenta de movimiento más específica.", tc)],
    [P("Cuenta de movimiento", tc),
     P("Aquí se registran las facturas; las de nivel superior solo agrupan.", tc)],
    [P("Naturaleza", tc),
     P("A = Activo, P = Pasivo/Patrimonio, E = Costo/Gasto, R = Ingreso, "
       "C = Contra-activo.", tc)],
    [P("Herencia", tc),
     P("El artículo toma Tipo/IVA/Grupo de su cuenta contable, sin repetir datos.", tc)],
    [P("Cuenta predeterminada", tc),
     P("Cuenta que el proveedor trae listada al elegirlo en una factura.", tc)],
    [P("Sugerencia / aprendizaje", tc),
     P("El sistema propone la cuenta usada antes para ese proveedor o artículo.", tc)],
    [P("Retención IVA", tc),
     P("Porcentaje que la empresa retiene al pagar (75% o 100% según SENIAT).", tc)],
    [P("Retención ISLR", tc),
     P("Retención sobre honorarios y otros conceptos, con código oficial SENIAT.", tc)],
    [P("Offline / guardado local", tc),
     P("Si el servidor no responde, los cambios se guardan en el equipo y se sincronizan después.", tc)],
]
story.append(tabla(conceptos, [4.4 * cm, 12.1 * cm]))

story.append(EJ(
    "<b>EJEMPLO RÁPIDO — Identificar qué significa cada cosa en la pantalla.</b> "
    "Estás en el Plan de Cuentas y ves una fila: <b>CÓDIGO</b> <font face='Courier'>"
    "1.1.2.01.004</font> · <b>CUENTA</b> Inventario · <b>NIVEL</b> 5 · <b>NATURALEZA</b> A · "
    "<b>MOV.</b> Sí · <b>ORDEN</b> 2 · <b>ESTADO</b> Activa. Traducción: "
    "1) Es <b>Activo</b> (A = Activo), 2) Es de <b>movimiento</b> (se registran facturas), "
    "3) Es <b>nivel 5</b> (la hoja más detallada: 1 → 1.1 → 1.1.2 → 1.1.2.01 → 1.1.2.01.004). "
    "Si el campo <b>MOV.</b> dijera «No», sería una cuenta de <b>agrupación</b> (nivel 1–4) "
    "y no podrías elegirla en una factura."))

# ============================================================
# 9. PREGUNTAS FRECUENTES
# ============================================================
story.append(P("9. Preguntas frecuentes y solución de problemas", h1))
faq = [
    [P("<b>Problema</b>", th), P("<b>Solución</b>", th)],
    [P("«No hay plan de cuentas en este dispositivo»", tc),
     P("Pulsa <b>Cargar catálogo corregido</b> → <b>Cargar</b> (sección 2.1).", tc)],
    [P("«Servidor no disponible: cambios guardados en el dispositivo»", tc),
     P("Es un aviso, no un error: todo quedó guardado en este equipo y se reintentará solo.", tc)],
    [P("No aparece el botón o menú esperado", tc),
     P("Verifica tu <b>rol</b>: el Plan de Cuentas está disponible para Administrador y "
       "Consultor; ciertas acciones son solo de Administrador.", tc)],
    [P("La búsqueda no encuentra la cuenta", tc),
     P("Busca por <b>código</b> (ej. 1.1.2.01.004) o por una sola palabra del nombre; "
       "revisa los filtros de nivel/grupo.", tc)],
    [P("La sugerencia propone una cuenta equivocada", tc),
     P("Pulsa <b>Descartar</b> y elige la correcta: el sistema aprenderá de tu elección.", tc)],
    [P("El artículo no muestra Tipo/IVA correctos", tc),
     P("Revisa la <b>C.C Compra</b> del artículo: de ahí viene la herencia (sección 4).", tc)],
    [P("Se cerró la sesión sin querer", tc),
     P("Vuelve a entrar con tu usuario y contraseña; el sistema recuerda la empresa activa.", tc)],
    [P("¿Puedo borrar una cuenta en uso?", tc),
     P("Prefiere <b>Inactivarla</b>: así no aparece en facturas nuevas pero el historial "
       "se mantiene íntegro.", tc)],
    [P("La retención ISLR sale 0 pero el proveedor sí tiene concepto", tc),
     P("Verifica que la <b>base supera la base mínima en UT</b> y que el <b>sustraendo</b> "
       "no sea mayor al % aplicado (sección 7).", tc)],
    [P("El IVA no coincide con lo que espero", tc),
     P("Revisa la <b>alícuota de la línea</b> (0, 8, 16, 31) y el <b>porcentaje de "
       "contribución</b> del proveedor (75% o 100%).", tc)],
]
story.append(tabla(faq, [6.5 * cm, 10 * cm]))

# ============================================================
# 10. RESUMEN
# ============================================================
story.append(P("10. Resumen del recorrido", h1))
resumen = [
    [P("<b>#</b>", th), P("<b>Acción</b>", th), P("<b>Menú</b>", th), P("<b>Figura</b>", th)],
    [P("1", tc), P("Entrar al sistema", tc), P("Pantalla de acceso", tc), P("1", tc)],
    [P("2", tc), P("Ver el catálogo de 185 cuentas", tc), P("Contabilidad → Plan de Cuentas", tc), P("2", tc)],
    [P("3", tc), P("Crear una cuenta", tc), P("+ Nueva cuenta", tc), P("3", tc)],
    [P("4", tc), P("Dar cuenta a un proveedor", tc), P("Compras → Proveedores", tc), P("4", tc)],
    [P("5", tc), P("Crear artículo con herencia", tc), P("Compras → Artículos", tc), P("5", tc)],
    [P("6", tc), P("Registrar factura y ver sugerencia", tc), P("Compras → Compras diarias", tc), P("6", tc)],
    [P("7", tc), P("Revisar conceptos ISLR", tc), P("Compras → Procesar → Maestros", tc), P("7", tc)],
]
story.append(tabla(resumen, [1 * cm, 6.5 * cm, 6.5 * cm, 2.5 * cm]))

story.append(Spacer(1, 0.5 * cm))
story.append(P(
    "<b>Con esto cubres el flujo completo:</b> defines el plan de cuentas una sola vez, "
    "configuras proveedores y artículos con herencia, registras facturas y el sistema va "
    "aprendiendo a contabilizar por ti — mientras tú solo validas la sugerencia.", nota))
story.append(Spacer(1, 0.4 * cm))
story.append(P(
    "Manual generado el 13 de diciembre de 2026 · Capturas tomadas de la aplicación real "
    "con datos de GRUPO HIERROCA, C.A.", pie))

doc.build(story, onFirstPage=footer, onLaterPages=footer)
print("Manual de usuario generado:", SALIDA)