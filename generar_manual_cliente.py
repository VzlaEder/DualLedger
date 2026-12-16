# -*- coding: utf-8 -*-
"""
Genera el MANUAL DE USUARIO - NUEVAS FUNCIONALIDADES (DualLedger).
Enfoque: qué puede HACER el cliente hoy que no hacía ayer.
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
from reportlab.lib.enums import TA_CENTER, TA_JUSTIFY, TA_LEFT

# ------------------------------------------------------------
# Rutas
# ------------------------------------------------------------
BASE = os.path.dirname(os.path.abspath(__file__))
CAPTURAS = os.path.normpath(os.path.join(BASE, "..", "pdf", "capturas"))
SALIDA = os.path.normpath(os.path.join(BASE, "..", "pdf", "Reportes",
                                       "MANUAL-CLIENTE-Novedades-DualLedger.pdf"))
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
ROSA = colors.HexColor('#db2777')

title_style = ParagraphStyle('T', parent=styles['Title'], fontSize=26,
                             spaceAfter=12, alignment=TA_CENTER, textColor=AZUL)
subtitle_style = ParagraphStyle('S', parent=styles['Normal'], fontSize=14,
                                alignment=TA_CENTER, textColor=GRIS, spaceAfter=8)
h1 = ParagraphStyle('H1', parent=styles['Heading1'], fontSize=18, spaceBefore=18,
                    spaceAfter=10, textColor=AZUL, borderWidth=0,
                    borderPadding=0, borderColor=AZUL)
h2 = ParagraphStyle('H2', parent=styles['Heading2'], fontSize=14, spaceBefore=14,
                    spaceAfter=6, textColor=AZUL2)
h3 = ParagraphStyle('H3', parent=styles['Heading3'], fontSize=12, spaceBefore=10,
                    spaceAfter=4, textColor=VERDE)
body = ParagraphStyle('B', parent=styles['Normal'], fontSize=10.5, leading=15,
                      alignment=TA_JUSTIFY, spaceAfter=6)
nota = ParagraphStyle('N', parent=styles['Normal'], fontSize=10, leading=14,
                      alignment=TA_JUSTIFY, leftIndent=12, rightIndent=12,
                      spaceBefore=4, spaceAfter=8, backColor=colors.HexColor('#eff6ff'),
                      borderPadding=8, borderWidth=0.5, borderColor=AZUL2)
paso = ParagraphStyle('PS', parent=styles['Normal'], fontSize=10.5, leading=15,
                      leftIndent=18, spaceBefore=2, spaceAfter=2,
                      bulletFontName='Helvetica', bulletFontSize=10,
                      bulletIndent=6)
pantalla = ParagraphStyle('PANT', parent=styles['Normal'], fontSize=10, leading=14,
                          leftIndent=12, rightIndent=12, spaceBefore=4, spaceAfter=6,
                          backColor=colors.HexColor('#f0fdf4'), borderPadding=6,
                          borderWidth=0.5, borderColor=VERDE)
pie = ParagraphStyle('PI', parent=styles['Normal'], fontSize=8.5, leading=11,
                     alignment=TA_CENTER, textColor=GRIS, spaceBefore=2, spaceAfter=10)
tc = ParagraphStyle('TC', parent=styles['Normal'], fontSize=10, leading=13)
th = ParagraphStyle('TH', parent=styles['Normal'], fontSize=10, leading=13,
                    textColor=colors.white, fontName='Helvetica-Bold')
th_azul = ParagraphStyle('THA', parent=th, backColor=AZUL)
th_verde = ParagraphStyle('THV', parent=th, backColor=VERDE)
th_naranja = ParagraphStyle('THN', parent=th, backColor=NARANJA)
th_rosa = ParagraphStyle('THR', parent=th, backColor=ROSA)

def P(t, s=body):
    return Paragraph(t, s)

def NUEVO(t):
    return Paragraph("<b>✨ NUEVO</b> " + t, nota)

def MEJORA(t):
    return Paragraph("<b>🔧 MEJORADO</b> " + t, ParagraphStyle('MJ', parent=nota,
                        backColor=colors.HexColor('#ecfdf5'), borderColor=VERDE))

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

def CAPTURA(nombre, leyenda):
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
                      "DualLedger - Manual de Novedades para el Cliente")
    canvas.drawRightString(A4[0] - 2 * cm, 1.1 * cm, "Página %d" % doc.page)
    canvas.setStrokeColor(AZUL)
    canvas.setLineWidth(0.5)
    canvas.line(2 * cm, 1.5 * cm, A4[0] - 2 * cm, 1.5 * cm)
    canvas.restoreState()


doc = SimpleDocTemplate(
    SALIDA, pagesize=A4,
    leftMargin=2 * cm, rightMargin=2 * cm, topMargin=1.8 * cm, bottomMargin=2 * cm,
    title="Manual de Novedades DualLedger", author="DualLedger")

story = []

# ============================================================
# PORTADA
# ============================================================
story.append(Spacer(1, 1.8 * cm))
story.append(P("Novedades DualLedger", title_style))
story.append(P("Nuevas herramientas para tu día a día", subtitle_style))
story.append(Spacer(1, 0.6 * cm))
story.append(P("<b>Versión:</b> 2026.12 — Actualización funcional",
               ParagraphStyle('V', parent=subtitle_style, fontSize=12, textColor=VERDE)))
story.append(Spacer(1, 0.8 * cm))

portada = [
    [P("<b>Empresa:</b>", tc), P("GRUPO HIERROCA, C.A.", tc)],
    [P("<b>RIF:</b>", tc), P("J-500821484", tc)],
    [P("<b>Dirigido a:</b>", tc), P("Usuarios de Compras, Contabilidad, Nómina y Gerencia", tc)],
    [P("<b>Qué cambia:</b>", tc),
     P("6 nuevos módulos + mejoras en los que ya usas — todo probado con tus datos reales", tc)],
]
story.append(TABLA(portada, [4 * cm, 12.6 * cm], hc='#1a56db'))
story.append(Spacer(1, 1 * cm))
story.append(P(
    "Este manual te enseña <b>paso a paso</b> las nuevas pantallas y botones "
    "que verás al entrar a DualLedger. Cada sección tiene capturas de la "
    "aplicación real con datos de GRUPO HIERROCA.", nota))
story.append(PageBreak())

# ============================================================
# 1. RESUMEN EJECUTIVO
# ============================================================
story.append(P("1. En una página: qué tienes nuevo", h1))
story.append(P(
    "DualLedger creció mucho. Aquí está lo que <b>tú y tu equipo</b> podéis "
    "hacer a partir de hoy:", body))

resumen = [
    [P("<b>Área</b>", th_azul), P("<b>Novedad</b>", th_azul), P("<b>Para qué sirve</b>", th_azul)],
    [P("🏢 Empresas", tc), P("Varias empresas en una app", tc),
     P("Cambias de empresa en 2 clics sin cerrar sesión. Cada una con sus datos aislados.", tc)],
    [P("📊 Plan de Cuentas", tc), P("185 cuentas predefinidas + árbol", tc),
     P("Cuentas universales Tier 2. Buscas, creas, exportas a Excel y el sistema te sugiere la cuenta al facturar.", tc)],
    [P("📦 Artículos", tc), P("Herencia de atributos", tc),
     P("Un artículo hijo hereda unidad, alícuota y categoría del padre; solo cambias lo distinto.", tc)],
    [P("🏭 Proveedores", tc), P("Ficha completa con cuenta contable", tc),
     P("RIF validado, cuenta por defecto para asientos, datos bancarios y de contacto.", tc)],
    [P("🛒 Compras", tc), P("Motor de reglas que aprende", tc),
     P("El sistema recuerda qué cuenta usaste para cada proveedor/concepto y te la sugiere la próxima vez.", tc)],
    [P("💰 ISLR / IVA", tc), P("Catálogos oficiales SENIAT", tc),
     P("7 códigos ISLR reales + alícuotas IVA con vigencia histórica (A=16%, B=8%, C=31% inactiva).", tc)],
    [P("👥 Nómina", tc), P("Módulo completo 4 pestañas", tc),
     P("Empleados (cédula validada), Conceptos, Nóminas por período y Detalle de cálculo con fórmulas venezolanas.", tc)],
    [P("📋 Contabilizar", tc), P("Asientos automáticos + validación", tc),
     P("Genera asientos de compras, retenciones y nómina. Te avisa si faltan cuentas antes de contabilizar.", tc)],
    [P("💾 Exportación", tc), P("10 formatos en un clic", tc),
     P("Libro de Compras, Mayor, Balance, Retenciones IVA/ISLR (TXT/XML), Comprobantes HTML — listos para el SENIAT.", tc)],
    [P("🧾 Retenciones (Trabajadores)", tc), P("Pagos a personas con ISLR", tc),
     P("Registras pagos a profesionales, arrendadores o trabajadores sueltos. Calcula la retención en vivo, imprime el comprobante oficial y exporta TXT/CSV.", tc)],
]
story.append(TABLA(resumen, [3 * cm, 4 * cm, 9.6 * cm]))
story.append(Spacer(1, 0.6 * cm))
story.append(P(
    "<b>Todo funciona sin internet</b> (guarda en tu navegador) y se sincroniza "
    "cuando hay conexión. Tus datos de GRUPO HIERROCA ya están cargados y listos.", pantalla))
story.append(PageBreak())

# ============================================================
# 2. MULTIEMPRESA
# ============================================================
story.append(P("2. Varias empresas, una sola aplicación", h1))
story.append(NUEVO(
    "Ahora DualLedger soporta varias empresas. Cambias de una a otra "
    "desde el menú superior (la pastilla azul con el nombre) sin "
    "tener que cerrar sesión ni abrir otro navegador."))

story.append(P("2.1 Selector de empresas (pantalla inicial)", h2))
story.append(CAPTURA("10-empresa-selector.png",
                     "Figura 1 — Pantalla /empresa: ves todas tus empresas, creas nuevas y eliges cuál abrir."))
story.append(P("Al entrar, si tienes más de una empresa, ves esta pantalla. "
               "Pulsa una fila para activarla o el botón <b>+ Nueva empresa</b> "
               "(solo Administrador).", body))

story.append(P("2.2 Cambio rápido desde el header", h2))
story.append(CAPTURA("11-empresa-switcher.png",
                     "Figura 2 — Menú del switcher en la cabecera: eliges empresa, vas a gestionar o vuelves al Dashboard."))
story.append(P("En cualquier momento, clic en la pastilla azul del header → "
               "se abre el menú. Eliges otra empresa y la app recarga "
               "con los datos de esa empresa (compras, proveedores, nómina, todo).", body))
story.append(P("💡 <b>Regla importante:</b> al cambiar de empresa NO se cierra tu sesión. "
               "Sigues siendo el mismo usuario con el mismo rol; solo cambia "
               "dónde se guardan los nuevos registros.", nota))

story.append(PageBreak())

# ============================================================
# 3. PLAN DE CUENTAS
# ============================================================
story.append(P("3. Plan de Cuentas universal (185 cuentas Tier 2)", h1))
story.append(NUEVO(
    "Un árbol de cuentas completo, predefinido con el estándar Tier 2 "
    "(185 cuentas). Ya no empiezas de cero."))

story.append(CAPTURA("01-plan-cuentas.png",
                     "Figura 3 — Plan de Cuentas: árbol con 185 cuentas, niveles, naturaleza y estado."))
story.append(P("Acceso: Menú <b>Contabilidad ▸ Plan de Cuentas</b> (roles Administrador y Consultor).", body))

story.append(P("3.1 Qué puedes hacer", h2))
acciones_pc = [
    [P("<b>Acción</b>", th_verde), P("<b>Cómo</b>", th_verde)],
    [P("Buscar cuenta", tc), P("Escribes código o nombre en la caja de búsqueda; filtra al instante.", tc)],
    [P("Crear cuenta nueva", tc), P("Botón <b>+ Nueva cuenta</b> → eliges padre, código, nombre, naturaleza (Deudora/Acreedora).", tc)],
    [P("Editar / Eliminar", tc), P("Clic en la fila → botones Editar / Eliminar (si no tiene hijos ni movimientos).", tc)],
    [P("Exportar a Excel", tc), P("Botón <b>Exportar Excel</b> → CSV con BOM y separador «;» (abre directo en Excel).", tc)],
    [P("Importar desde Excel", tc), P("Botón <b>Importar</b> → plantilla CSV con las mismas columnas.", tc)],
]
story.append(TABLA(acciones_pc, [5 * cm, 11.6 * cm]))
story.append(CAPTURA("02-plan-cuentas-nueva.png",
                     "Figura 4 — Alta de cuenta: el código ES la identidad (DEC-1), el orden numérico define la jerarquía."))
story.append(P("💡 <b>Truco:</b> el sistema te sugiere la cuenta contable más probable "
               "al capturar una factura en Compras (ver §6).", pantalla))
story.append(PageBreak())

# ============================================================
# 4. ARTÍCULOS CON HERENCIA
# ============================================================
story.append(P("4. Artículos: herencia de atributos", h1))
story.append(MEJORA(
    "Los artículos ahora tienen jerarquía. Un artículo <b>hijo</b> hereda "
    "del <b>padre</b> la unidad, la alícuota IVA y la categoría; solo "
    "guardas lo que cambias (precio, descripción, código)."))

story.append(CAPTURA("04-articulos-herencia.png",
                     "Figura 5 — Artículos: el hijo muestra atributos heredados en gris y solo editas lo tuyo."))
story.append(P("Acceso: Menú <b>Compras ▸ Artículos</b>.", body))
story.append(P("Si creas un artículo y le asignas un <b>Padre</b>, verás en la ficha "
               "qué campos vienen de arriba (señalados) y cuáles son tuyos. "
               "Esto evita repetir datos y mantiene consistencia.", body))
story.append(PageBreak())

# ============================================================
# 5. PROVEEDORES CON CUENTA CONTABLE
# ============================================================
story.append(P("5. Proveedores: ficha completa + cuenta por defecto", h1))
story.append(MEJORA(
    "Cada proveedor tiene ahora su <b>cuenta contable por defecto</b>. "
    "Cuando contabilices una factura, el sistema usa esa cuenta "
    "automáticamente (o la que sugiere el motor de reglas)."))

story.append(CAPTURA("03-proveedores-cuenta.png",
                     "Figura 6 — Proveedores: ficha lateral con RIF validado, cuenta contable y datos bancarios."))
story.append(P("Acceso: Menú <b>Compras ▸ Proveedores</b>.", body))
story.append(P("Campos clave:", body))
prov_campos = [
    [P("<b>Campo</b>", th), P("<b>Qué hace</b>", th)],
    [P("RIF", tc), P("Validación módulo 11 SENIAT (te avisa si el dígito no cuadra).", tc)],
    [P("Cuenta contable", tc), P("Cuenta por defecto para el asiento de la factura (AccountSelector).", tc)],
    [P("Datos bancarios", tc), P("Banco, tipo de cuenta, número — para futuras transferencias.", tc)],
    [P("Contacto", tc), P("Persona, teléfono, email, dirección fiscal.", tc)],
]
story.append(TABLA(prov_campos, [4.5 * cm, 12.1 * cm]))
story.append(PageBreak())

# ============================================================
# 6. COMPRAS + MOTOR DE REGLAS
# ============================================================
story.append(P("6. Compras Diarias: el motor que aprende", h1))
story.append(NUEVO(
    "Cada vez que capturas una factura y eliges una cuenta contable, "
    "el sistema <b>aprende</b>. La próxima vez que venga el mismo "
    "proveedor o concepto, te sugiere esa cuenta."))

story.append(CAPTURA("05-compras-sugerencia.png",
                     "Figura 7 — Compras: al seleccionar proveedor/concepto aparece la cuenta sugerida (confianza %)."))
story.append(P("Acceso: Menú <b>Compras ▸ Compras Diarias</b>.", body))
story.append(P("Cómo funciona:", body))
pasos_motor = [
    ("1.", "Capturas una factura nueva (proveedor, fecha, número, líneas)."),
    ("2.", "En cada línea eliges la cuenta contable (o aceptas la sugerida)."),
    ("3.", "Al guardar, el sistema crea/actualiza la regla: <b>Proveedor + Concepto → Cuenta</b> con confianza."),
    ("4.", "La próxima factura del mismo proveedor/concepto: la cuenta aparece preseleccionada con su % de confianza."),
    ("5.", "Puedes aceptar (Enter) o cambiar (la regla se reentrena)."),
]
for n, txt in pasos_motor:
    story.append(P(f"<b>{n}</b> {txt}", paso))
story.append(P("💡 Las reglas se guardan por empresa y se exportan/importan.", pantalla))
story.append(PageBreak())

# ============================================================
# 7. ISLR Y ALÍCUOTAS IVA
# ============================================================
story.append(P("7. Catálogos oficiales SENIAT (ISLR + IVA)", h1))
story.append(NUEVO(
    "DualLedger trae los catálogos oficiales precargados y con vigencia histórica. "
    "No tienes que buscar en la web ni escribir a mano."))

story.append(CAPTURA("06-maestros-islr.png",
                     "Figura 8 — Maestros: catálogo ISLR con los 7 códigos SENIAT reales (001, 002, 004, 053, 055, 063, 072)."))
story.append(P("Acceso: Menú <b>Compras ▸ Maestros ISLR</b> (y Alícuotas IVA).", body))

story.append(P("7.1 ISLR — 7 códigos SENIAT (§14.2)", h2))
islr_tabla = [
    [P("<b>Código</b>", th_naranja), P("<b>Concepto</b>", th_naranja), P("<b>%</b>", th_naranja), P("<b>Sustraendo (UT)</b>", th_naranja), P("<b>Para quién</b>", th_naranja)],
    [P("001", tc), P("Sueldos y Salarios", tc), P("0 %", tc), P("0", tc), P("Natural (trabajador)", tc)],
    [P("002", tc), P("Honorarios Profesionales no mercantiles", tc), P("3 %", tc), P("0", tc), P("Natural", tc)],
    [P("004", tc), P("Comisiones", tc), P("3 %", tc), P("0", tc), P("Natural / Jurídica", tc)],
    [P("053", tc), P("Pago a empresas contratistas", tc), P("1 %", tc), P("0", tc), P("Jurídica", tc)],
    [P("055", tc), P("Servicios de transporte", tc), P("1 %", tc), P("0", tc), P("Jurídica", tc)],
    [P("063", tc), P("Arrendamiento de inmuebles", tc), P("2 %", tc), P("40", tc), P("Natural / Jurídica", tc)],
    [P("072", tc), P("Otros ingresos", tc), P("1 %", tc), P("0", tc), P("Natural / Jurídica", tc)],
]
story.append(TABLA(islr_tabla, [1.5 * cm, 5 * cm, 1.2 * cm, 2.5 * cm, 4.5 * cm], hc='#ea580c'))
story.append(P("💡 La retención se calcula: <b>base × % − (sustraendo × UT)</b>. "
               "La UT (Unidad Tributaria) la configuras en Parámetros.", nota))

story.append(P("7.2 IVA — Alícuotas con vigencia", h2))
iva_tabla = [
    [P("<b>Letra</b>", th_naranja), P("<b>%</b>", th_naranja), P("<b>Vigencia desde</b>", th_naranja), P("<b>Estado</b>", th_naranja)],
    [P("A", tc), P("16 %", tc), P("14/03/2009", tc), P("Activa (general)", tc)],
    [P("B", tc), P("8 %", tc), P("14/03/2009", tc), P("Activa (reducida)", tc)],
    [P("C", tc), P("31 %", tc), P("—", tc), P("Inactiva (no se usa desde 05/08/2025)", tc)],
    [P("E", tc), P("0 %", tc), P("—", tc), P("Exenta", tc)],
]
story.append(TABLA(iva_tabla, [1.5 * cm, 1.5 * cm, 4 * cm, 7.6 * cm], hc='#ea580c'))
story.append(PageBreak())

# ============================================================
# 8. NÓMINA COMPLETA
# ============================================================
story.append(P("8. Nómina: 4 pestañas, cálculo venezolano", h1))
story.append(NUEVO(
    "Módulo completo de nómina con pestañas: Empleados, Conceptos, Nóminas y Detalle de Cálculo. "
    "Incluye validación de cédula, fórmulas legales y asiento contable listo."))

story.append(CAPTURA("12-nomina-calculo.png",
                     "Figura 9 — Detalle de cálculo: ANA GARCÍA — Asignaciones 525,00 − Deducciones 82,50 = Neto 442,50."))
story.append(P("Acceso: Menú <b>Nómina ▸ Gestión</b>.", body))

story.append(P("8.1 Pestañas", h2))
nom_tabs = [
    [P("<b>Pestaña</b>", th), P("<b>Qué haces</b>", th)],
    [P("👥 Empleados", tc), P("Altas con cédula validada (V-20111222-5), cargo, fecha ingreso (mes/año), salario base.", tc)],
    [P("⚙ Conceptos", tc), P("Asignaciones, deducciones y aportes patronales configurables (porcentaje, base, tope).", tc)],
    [P("📄 Nóminas", tc), P("Creas nómina por período, eliges empleados, calculas y guardas cabecera + líneas.", tc)],
    [P("🔍 Detalle Cálculo", tc), P("Eliges empleado → Calculas → ves cada fórmula: salario integral 30 %, antigüedad 5 %, IVSS 4 %, FAOV 1 %, INCES 0,5 %.", tc)],
]
story.append(TABLA(nom_tabs, [3.5 * cm, 13.1 * cm]))
story.append(P("Fórmulas clave (base imponible = salario + integrales):", body))
formulas = [
    ("IVSS trabajador:", "4 %"),
    ("FAOV trabajador:", "1 %"),
    ("INCES trabajador:", "0,5 %"),
    ("IVSS patronal:", "12 % (parte del asiento contable)"),
    ("FAOV patronal:", "2 %"),
    ("INCES patronal:", "2 %"),
]
for n, v in formulas:
    story.append(P(f"• <b>{n}</b> {v}", paso))
story.append(P("El asiento contable usa los aportes patronales (16 % total) y queda listo para Contabilizar.", pantalla))
story.append(PageBreak())

# ============================================================
# 9. CONTABILIZAR
# ============================================================
story.append(P("9. Contabilizar: asientos automáticos + validación", h1))
story.append(NUEVO(
    "Genera los asientos de compras, retenciones IVA/ISLR y nómina. "
    "Antes de contabilizar, el sistema <b>valida que existan todas las cuentas</b> "
    "y te muestra exactamente cuáles faltan."))

story.append(CAPTURA("13-contabilizar.png",
                     "Figura 10 — Contabilizar: panel de validación (cuentas faltantes), tabla de asientos con cuadre y botones Contabilizar/Anular."))
story.append(P("Acceso: Menú <b>Contabilidad ▸ Contabilizar</b>.", body))

story.append(P("9.1 Flujo típico", h2))
contab_pasos = [
    ("1.", "Entrar a Contabilizar → pulsa <b>Recargar</b> para traer facturas, retenciones y nóminas del período."),
    ("2.", "Mira el panel <b>Validación</b>: si dice «Faltan cuentas», clic en la lista → te lleva a Plan de Cuentas o Proveedores para crearlas."),
    ("3.", "Cuando dice «Todo cuadrado», pulsas <b>Contabilizar Todos</b> (o uno a uno con el botón de cada fila)."),
    ("4.", "El asiento queda en estado <b>Contabilizado</b> (verde). Si te equivocaste: <b>Anular</b> y se marca anulado (rojo)."),
    ("5.", "Exportas a TXT (formato SENIAT) o CSV (para Excel) con los botones de arriba."),
]
for n, txt in contab_pasos:
    story.append(P(f"<b>{n}</b> {txt}", paso))
story.append(P("Ejemplo de asiento cuadrado (FC-000123):", body))
story.append(P(
    "<b>Debe:</b> Gasto 1.000 + IVA 160 = 1.160 &nbsp; | &nbsp; "
    "<b>Haber:</b> Ret. IVA 120 + Ret. ISLR 60 + Proveedor 980 = 1.160", pantalla))
story.append(PageBreak())

# ============================================================
# 10. EXPORTACIÓN
# ============================================================
story.append(P("10. Exportación: 10 archivos en un clic", h1))
story.append(NUEVO(
    "Una sola pantalla genera todo lo que pide el SENIAT y tu contabilidad. "
    "No hay que ir a módulos distintos."))

story.append(CAPTURA("14-exportacion.png",
                     "Figura 11 — Exportación: 10 secciones con botones individuales + «Exportar TODO (10 archivos)»."))
story.append(P("Acceso: Menú <b>Contabilidad ▸ Exportación</b>.", body))

story.append(P("10.1 Qué genera cada botón", h2))
exp_tabla = [
    [P("<b>Sección</b>", th), P("<b>Formato</b>", th), P("<b>Contenido</b>", th)],
    [P("Libro de Compras", tc), P("TXT · CSV", tc), P("19 columnas providencia SENIAT (fecha, RIF, N° control, base, IVA, retenciones…).", tc)],
    [P("Libro Mayor", tc), P("TXT", tc), P("Todas las partidas con nombre de cuenta, ordenadas por fecha y cuenta.", tc)],
    [P("Balance de Comprobación", tc), P("TXT", tc), P("Cuentas con saldo deudor/acreedor, totales cuadrados.", tc)],
    [P("Retenciones IVA", tc), P("TXT", tc), P("9 columnas: RIF, N° comprobante, fecha, base, % contribución, retenido…", tc)],
    [P("Retenciones ISLR", tc), P("TXT", tc), P("10 columnas: incluye retención principal + adicionales por fila.", tc)],
    [P("XML Retenciones IVA", tc), P("XML", tc), P("ISO-8859-1, escape de caracteres, período AAAAMM — listo para subir al portal.", tc)],
    [P("XML Retenciones ISLR", tc), P("XML", tc), P("Mismo formato oficial, con sustraendo y UT.", tc)],
    [P("Comprobantes IVA", tc), P("HTML", tc), P("Imprimibles con @media print, firma y sello de la empresa.", tc)],
    [P("Comprobantes ISLR", tc), P("HTML", tc), P("Layout oficial Decreto 36203, con datos de agente y beneficiario.", tc)],
]
story.append(TABLA(exp_tabla, [4 * cm, 2.5 * cm, 10.1 * cm], hc='#ea580c'))
story.append(P("💡 Botón <b>⬇ Exportar TODO (10 archivos)</b> descarga todos de golpe. "
               "Cada archivo se guarda en tu carpeta de Descargas con nombre "
               "<code>Nombre_YYYYMMDD.ext</code>.", pantalla))
story.append(PageBreak())

# ============================================================
# 11. RETENCIONES (TRABAJADORES) — MÓDULO NUEVO
# ============================================================
story.append(P("11. Retenciones (Trabajadores): pagos a personas con ISLR", h1))
story.append(NUEVO(
    "Registra pagos sueltos a trabajadores, profesionales, arrendadores u "
    "otras personas naturales/jurídicas que llevan retención de ISLR. "
    "<b>No duplica</b> la nómina (que ya calcula el ISLR del trabajador en su período) "
    "ni las facturas de compra (que tienen su ISLR en Compras). "
    "Aquí guardas los pagos «avulsos» con su comprobante oficial."))

story.append(CAPTURA("15-retenciones-modal.png",
                     "Figura 12 — Modal de nueva retención: Honorarios 002, 3 % sobre 12.000 = Bs 360,00 (cálculo en vivo)."))
story.append(CAPTURA("16-retenciones-listado.png",
                     "Figura 13 — Listado con el registro, tarjetas de resumen y totales del filtro."))
story.append(P("Acceso: Menú <b>Compras ▸ Retenciones (Trabajadores)</b>.", body))

story.append(P("11.1 Paso a paso: registrar una retención", h2))
rt_pasos = [
    ("1.", "Pulsa <b>+ Nueva retención</b> → se abre el modal."),
    ("2.", "Fecha de pago (hoy por defecto) y N° de comprobante (ej. 00000123)."),
    ("3.", "Beneficiario (nombre) y Cédula/RIF (valida al instante: V-20111222-5 o J-500821484)."),
    ("4.", "Concepto SENIAT: eliges de la lista (001 Sueldos, 002 Honorarios, 053 Contratistas, 063 Arrendamiento…). "
           "El % y el sustraendo se rellenan solos."),
    ("5.", "Base imponible (ej. 12.000) → ves <b>en vivo</b> el monto retenido: "
           "«Monto retenido Bs 360,00 — 3,00 % sobre Bs 12.000,00»."),
    ("6.", "Notas opcionales → <b>Registrar</b>. Toast verde: «Retención registrada: Bs 360,00»."),
    ("7.", "En la tabla ves la fila con Editar / Imprimir / Eliminar. Tarjetas arriba: "
           "Registradas, Base total, Retenido total."),
]
for n, txt in rt_pasos:
    story.append(P(f"<b>{n}</b> {txt}", paso))

story.append(P("11.2 Qué más puedes hacer", h2))
rt_mas = [
    [P("<b>Acción</b>", th), P("<b>Cómo</b>", th)],
    [P("Filtrar", tc), P("Por rango de fechas, concepto SENIAT o búsqueda libre (nombre, cédula, comprobante).", tc)],
    [P("Editar", tc), P("Clic en <b>Editar</b> → cambias base, concepto, notas → Guardar cambios → recalcula totales.", tc)],
    [P("Imprimir comprobante", tc), P("Clic en <b>Imprimir</b> → se abre pestaña con el comprobante oficial ISLR (Decreto 36203), listo para firmar y entregar.", tc)],
    [P("Eliminar", tc), P("Clic en <b>Eliminar</b> → confirmación → fila fuera, totales actualizados.", tc)],
    [P("Exportar TXT", tc), P("Botón <b>Exportar TXT</b> → 11 columnas con separador «|» (formato SENIAT).", tc)],
    [P("Exportar CSV", tc), P("Botón <b>Exportar CSV</b> → BOM UTF-8, separador «;», abre directo en Excel.", tc)],
]
story.append(TABLA(rt_mas, [4.5 * cm, 12.1 * cm]))
story.append(P("💡 El comprobante impreso trae: datos de GRUPO HIERROCA (agente), "
               "beneficiario, concepto, base, %, sustraendo, monto retenido y "
               "el texto legal del Decreto 36203.", pantalla))
story.append(PageBreak())

# ============================================================
# 12. TRANSVERSAL: ROLES, SESIÓN, SINCRONIZACIÓN
# ============================================================
story.append(P("12. Lo que no ves pero te ayuda", h1))

story.append(P("12.1 Roles y permisos", h2))
roles_tab = [
    [P("<b>Rol</b>", th_verde), P("<b>Puede</b>", th_verde), P("<b>No puede</b>", th_verde)],
    [P("Administrador", tc),
     P("Todo: empresas (crear/editar/eliminar), usuarios, roles, configuración, contabilizar, exportar.", tc),
     P("—", tc)],
    [P("Consultor", tc),
     P("Ver y operar: Dashboard, Compras, Ventas, Nómina, Contabilizar, Exportar, cambiar de empresa.", tc),
     P("Crear/editar/eliminar empresas, gestionar usuarios/roles, configuración avanzada.", tc)],
]
story.append(TABLA(roles_tab, [3 * cm, 8 * cm, 5.6 * cm], hc='#0f766e'))

story.append(P("12.2 Sesión en el servidor (login real)", h2))
story.append(P(
    "El login ya no usa contraseñas en el navegador. Valida contra el servidor "
    "(POST /auth/login), recibe un JWT firmado y lo guarda en tu sesión local. "
    "Cada petición lleva el token y el <code>X-Empresa-Id</code>. "
    "Si el token expira, la app te avisa y vuelve al login automáticamente.", body))

story.append(P("12.3 Cola de sincronización (offline-first)", h2))
story.append(P(
    "Si trabajas sin internet (o el servidor está caído), DualLedger guarda "
    "todo en tu navegador (IndexedDB). Cuando vuelve la conexión, una cola "
    "interna reenvía los cambios pendientes automáticamente. "
    "Verás un aviso discreto: «Servidor no disponible — cambios guardados localmente».", body))
story.append(PageBreak())

# ============================================================
# 13. VERIFICACIÓN Y CALIDAD
# ============================================================
story.append(P("13. Cómo sabemos que funciona (calidad interna)", h1))
story.append(P(
    "Aunque no lo ves, cada cambio pasa controles automáticos antes de "
    "llegar a tus manos:", body))

calidad = [
    [P("<b>Control</b>", th_azul), P("<b>Resultado</b>", th_azul)],
    [P("ESLint (estilo de código)", tc), P("0 errores, 0 avisos"), tc],
    [P("Tests automatizados", tc), P("479 pruebas en verde (34 suites)"), tc],
    [P("Build de producción", tc), P("Vite + PWA OK, 19 archivos en precache"), tc],
    [P("Capturas reales", tc), P("13 imágenes de la app con datos de GRUPO HIERROCA"), tc],
    [P("Manuales generados", tc), P("4 PDFs: Usuario, Novedades, Módulos, Cliente (este)"), tc],
]
story.append(TABLA(calidad, [6 * cm, 10.6 * cm]))
story.append(PageBreak())

# ============================================================
# 14. PRÓXIMOS PASOS
# ============================================================
story.append(P("14. Qué viene después", h1))
story.append(P(
    "Esta versión cierra el roadmap de la fase actual. Lo siguiente ya está "
    "planificado:", body))

prox = [
    ("☐", "Saldos de cuentas (consulta rápida en Plan de Cuentas)."),
    ("☐", "Módulo H-9 Obras (control de proyectos/obras)."),
    ("☐", "Drag & Drop en el Plan de Cuentas (reordenar árbol visualmente)."),
    ("☐", "API completa con PostgreSQL/Docker (sincronización en vivo real)."),
    ("☐", "Migración del backend a su repositorio propio (DualLedger-API)."),
]
for mark, txt in prox:
    story.append(P(f"<b>{mark}</b> {txt}", paso))

story.append(Spacer(1, 1 * cm))
story.append(P(
    "¿Sugerencias, dudas o algo que no funciona como esperas? "
    "Tu feedback mejora la siguiente versión.", nota))

story.append(Spacer(1, 0.6 * cm))
story.append(P(
    "Manual generado con reportlab a partir del estado real de la aplicación. "
    "Capturas tomadas con Chrome headless sobre DualLedger corriendo en "
    "localhost:3000 con datos de GRUPO HIERROCA.", pie))

doc.build(story, onFirstPage=footer, onLaterPages=footer)
print("Manual CLIENTE generado:", SALIDA)