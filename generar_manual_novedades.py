# -*- coding: utf-8 -*-
"""
Genera el MANUAL DE NOVEDADES en PDF (DualLedger) — Qué hay de nuevo.

    python generar_manual_novedades.py

Salida: ../pdf/Reportes/MANUAL-NOVEDADES-DualLedger.pdf
Basado en DISENO-PLAN-CUENTAS.md (Fases 0-7.6 completadas).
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
                                       "MANUAL-NOVEDADES-DualLedger.pdf"))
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
                      "DualLedger - Novedades v2026.12 - Plan de Cuentas, Herencia, Motor de Aprendizaje")
    canvas.drawRightString(A4[0] - 2 * cm, 1.1 * cm, "Pagina %d" % doc.page)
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
story.append(Spacer(1, 2 * cm))
story.append(P("NOVEDADES 2026", title_style))
story.append(P("DualLedger · Libro de Compras - Extractor de Datos", subtitle_style))
story.append(Spacer(1, 0.4 * cm))
story.append(P("<b>Versión:</b> 2026.12 (Fases 0–7.6 completadas)", ParagraphStyle('V', parent=subtitle_style, fontSize=11, textColor=VERDE)))
story.append(Spacer(1, 0.8 * cm))
portada = [
    [P("<b>Áreas principales:</b>", tc),
     P("Plan de Cuentas universal · Artículos con herencia · Proveedores · "
       "Compras Diarias · Motor de aprendizaje · ISLR · Offline-first", tc)],
    [P("<b>Decisiones clave:</b>", tc),
     P("DEC-1: código = identidad (columna orden) · Tier 2 semilla completo · "
       "Menú Contabilidad → Plan de Cuentas (Admin+Consultor, 📚 #0f766e)", tc)],
    [P("<b>Catálogo ISLR:</b>", tc),
     P("7 códigos SENIAT (001,002,004,053,055,063,072) · Mapa legacy HON-PRO→002, ARR-ACT→063", tc)],
    [P("<b>Alícuotas IVA vigentes:</b>", tc),
     P("A=16% · B=8% (desde 14/03/2009) · C=31% (desde 05/08/2025, inactiva)", tc)],
    [P("<b>Estado backend:</b>", tc),
     P("Sin PostgreSQL/Docker en esta máquina → endpoints /api/* dan 500; mitigado con "
       "lógica pura testeada + IndexedDB offline-first (dualledger-maestros__emp-1)", tc)],
    [P("<b>Fecha:</b>", tc), P("13 de diciembre de 2026", tc)],
]
story.append(tabla(portada, [4 * cm, 12.5 * cm]))
story.append(Spacer(1, 1 * cm))
story.append(P(
    "<b>Cómo leer este documento:</b> cada sección usa etiquetas de color: "
    "<b style='color:#db2777'>✨ NUEVO</b> = funcionalidad que no existía; "
    "<b style='color:#0f766e'>🔧 MEJORA</b> = cambio sobre algo previo. "
    "Las capturas son de la aplicación real con datos de GRUPO HIERROCA.", nota))

# ============================================================
# 1. PLAN DE CUENTAS UNIVERSAL
# ============================================================
story.append(P("1. Plan de Cuentas universal", h1))
story.append(NUEVO(
    "Catálogo contable completo, jerárquico (máx. 5 niveles), con identidad por código. "
    "Antes no existía en el frontend; ahora es el núcleo contable."))
story.append(MEJORA(
    "Semilla corregida de 185 cuentas (Tier 1 y Tier 2) importada desde el .xls oficial, "
    "con textos normalizados, naturaleza derivada del código y orden visual por columna "
    "<b>orden</b>."))

story.append(captura("01-plan-cuentas.png",
                     "Figura 1. Plan de Cuentas con 185 cuentas, filtros, buscador y tarjetas de resumen."))

story.append(P("Funcionalidades nuevas:", h3))
story.append(paso_n("<b>Alta, edición y reapadrinamiento en cascada</b>: cambias el código de una cuenta y el sistema renombra la rama completa y repara referencias en artículos, proveedores y documentos."))
story.append(paso_n("<b>Importar .xls / Exportar CSV / XLSX</b>: migración desde Excel legacy y descargas para auditoría."))
story.append(paso_n("<b>Filtros combinados</b>: por nivel (1–5), grupo, solo movimiento, solo inactivas."))
story.append(paso_n("<b>Tarjetas de resumen</b>: cuentas totales, grupos, movimientos, inactivas."))
story.append(paso_n("<b>Acciones por fila</b>: Editar · + Sub (crear hija) · ⋮ Menú (inactivar, eliminar)."))
story.append(paso_n("<b>Configuración heredable por cuenta</b>: Tipo (Producto/Servicio), IVA, Grupo de artículos, check 'Para la Venta'. Estos valores pasan automáticamente a los artículos (sección 3)."))
story.append(paso_n("<b>Saldos informativos (§9)</b>: Saldo inicial, Debe, Haber, Saldo final — solo lectura en esta versión."))

story.append(NUEVO(
    "Nueva sección en el menú lateral: <b>Contabilidad → Plan de Cuentas</b> (icono 📚, color #0f766e), "
    "accesible para roles <b>Administrador</b> y <b>Consultor</b>."))

# ============================================================
# 2. ARTÍCULOS CON HERENCIA
# ============================================================
story.append(P("2. Artículos con herencia de configuración", h1))
story.append(NUEVO(
    "Los artículos ya no repiten Tipo, IVA ni Grupo: <b>heredan de la cuenta contable</b> "
    "apuntada en C.C Compra (o C.C Venta). Cambias la cuenta y los valores se recalculan."))

story.append(captura("04-articulos-herencia.png",
                     "Figura 2. Artículo INV-MAT-01: aviso ⚙ «Configuración definida en 1.1.2.01.004 Inventario · aplicada a Tipo, IVA, Grupo Artículos»."))

story.append(P("Cómo funciona:", h3))
story.append(paso_n("En Plan de Cuentas configuras una cuenta (ej. 1.1.2.01.004 Inventario) con Tipo=Producto, IVA=16%, Grupo=Suministros."))
story.append(paso_n("En Artículos creas un código (ej. INV-MAT-01) y eliges esa cuenta en C.C Compra."))
story.append(paso_n("El sistema completa solo Tipo, IVA y Grupo, y muestra el aviso ⚙ con el origen."))
story.append(paso_n("Si necesitas un valor distinto (ej. IVA 0% para exento), lo sobrescribes en el artículo; la herencia es punto de partida, no obligación."))
story.append(paso_n("La herencia busca en cascada: si la cuenta no tiene config, sube al padre hasta encontrarla."))

story.append(MEJORA(
    "Pestañas reorganizadas: Producto (datos + herencia) · Análisis · Productos Compuestos · "
    "Lista de Precios · Avanzado. El aviso de herencia aparece al tope de la pestaña Producto."))

# ============================================================
# 3. PROVEEDORES CON CUENTA PREDETERMINADA
# ============================================================
story.append(P("3. Proveedores con cuenta predeterminada", h1))
story.append(NUEVO(
    "La ficha de proveedor ahora incluye <b>Cuenta predeterminada</b> (selector con buscador "
    "sobre el Plan de Cuentas). Al elegir el proveedor en Compras Diarias, el sistema "
    "precarga esa cuenta en C.C Compra."))

story.append(captura("03-proveedores-cuenta.png",
                     "Figura 3. Proveedor FERRETERÍA EL TRABAJO con cuenta 6.1.1.07.002 Honorarios Contadores."))

story.append(P("Campos nuevos en la ficha:", h3))
prov = [
    [P("<b>Campo</b>", th), P("<b>Qué cambia</b>", th)],
    [P("Cuenta predeterminada", tc), P("Selector sobre Plan de Cuentas; precarga C.C Compra en facturas.", tc)],
    [P("Retención IVA", tc), P("75% o 100% según condición SENIAT (se consulta online).", tc)],
    [P("Retención ISLR", tc), P("Selector con los 7 códigos SENIAT + «— Sin retención —».", tc)],
    [P("Proveedor extranjero", tc), P("Casilla para importaciones; afecta crédito fiscal.", tc)],
    [P("Crédito fiscal no deducible", tc), P("Marca líneas que no generan crédito fiscal.", tc)],
]
story.append(tabla(prov, [5 * cm, 11.5 * cm]))

story.append(NUEVO(
    "El texto de ayuda en el formulario lo explica claro: "
    "«Si tiene cuenta, Compras diarias la precarga al elegir este proveedor "
    "(y puedes cambiarla antes de guardar)»."))

# ============================================================
# 4. COMPRAS DIARIAS — CÁLCULOS Y RETENCIONES
# ============================================================
story.append(P("4. Compras Diarias — Cálculos automáticos y retenciones", h1))
story.append(MEJORA(
    "La pantalla de factura ahora tiene pestañas <b>Encabezado</b> / <b>Detalles</b> / "
    "<b>Retenciones</b> / <b>ISLR</b> / <b>Inventario</b> con cálculo en tiempo real."))

story.append(captura("05-compras-sugerencia.png",
                     "Figura 4. Factura con chip 💡 SUGERENCIA 6.1.1.07.002 · Aprendido · 55%."))

story.append(P("Cálculos que hace el sistema al pulsar Guardar(F2):", h3))
calc = [
    [P("<b>Concepto</b>", th), P("<b>Fórmula</b>", th)],
    [P("Subtotal por línea", tc), P("cantidad × precio", tc)],
    [P("IVA por línea", tc), P("subtotal × alícuota / 100 (alícuotas: 0, 8, 16, 31)", tc)],
    [P("Total general", tc), P("Σ subtotales + Σ IVA + fletes", tc)],
    [P("Retención IVA", tc), P("base imponible × alícuota / 100 × % contribución (75%/100%)", tc)],
    [P("Retención ISLR", tc), P("max(0, base × % / 100 − sustraendo × UT) si base > base mínima UT", tc)],
    [P("Comprobantes SENIAT", tc), P("IVA: AAAAMM######## · ISLR: ########## (secuencial)", tc)],
]
story.append(tabla(calc, [5.5 * cm, 11 * cm]))

story.append(MEJORA(
    "Panel lateral de retenciones muestra: Subtotal, Exento, IVA, Total General, "
    "Ret. IVA con comprobante, Ret. ISLR con comprobante. "
    "Botón «Actualiza» regenera comprobantes sin guardar."))

story.append(NUEVO(
    "<b>Guardado offline-first</b>: si el servidor no responde, la factura se guarda en "
    "IndexedDB (dualledger-maestros__emp-1) y muestra aviso "
    "«Guardado localmente: sincronización pendiente». Se reintentará automáticamente."))

# ============================================================
# 5. MOTOR DE APRENDIZAJE (REGLAS DE CUENTA)
# ============================================================
story.append(P("5. Motor de aprendizaje de cuentas (reglas)", h1))
story.append(NUEVO(
    "El sistema <b>aprende</b> qué cuenta usaste para cada combinación "
    "proveedor + artículo y la propone en la siguiente factura. "
    "Funciona con <b>reglas priorizadas</b> (configuradas siempre ganan a aprendidas)."))

story.append(captura("05-compras-sugerencia.png",
                     "Figura 5. Chip de sugerencia: cuenta aprendida con % de confianza."))

story.append(P("Jerarquía de reglas (menor prioridad = se evalúa primero):", h3))
reglas = [
    [P("<b>Pri</b>", th_naranja), P("<b>Ámbito</b>", th_naranja), P("<b>Origen</b>", th_naranja),
     P("<b>Condición</b>", th_naranja), P("<b>Ejemplo</b>", th_naranja)],
    [P("5", tc), P("tipo_documento", tc), P("Config", tc), P("tipoDoc + 'iva'", tc),
     P("Factura → cta IVA compra", tc)],
    [P("7", tc), P("retencion_iva", tc), P("Config", tc), P("porcentaje 75/100", tc),
     P("Retención 75% → cta venta/compra", tc)],
    [P("8", tc), P("retencion_islr", tc), P("Config", tc), P("codigoConcepto (002,063,...)", tc),
     P("ISLR concepto 002 → cta", tc)],
    [P("10", tc), P("proveedor_articulo", tc), P("Aprendida", tc), P("rif + codigoArticulo", tc),
     P("FERRETERÍA + INV-MAT-01 → cta", tc)],
    [P("20", tc), P("articulo", tc), P("Aprendida", tc), P("codigoArticulo", tc),
     P("INV-MAT-01 → cta habitual", tc)],
    [P("30", tc), P("proveedor", tc), P("Aprendida", tc), P("rif", tc),
     P("FERRETERÍA → cta del proveedor", tc)],
    [P("40", tc), P("categoria", tc), P("Aprendida", tc), P("grupoArticulos", tc),
     P("Grupo Suministros → cta", tc)],
    [P("45", tc), P("centro_costo", tc), P("Config", tc), P("centroCosto (opcional)", tc),
     P("CC → cta (pendiente §9/H-9)", tc)],
    [P("50", tc), P("cuenta_proveedor", tc), P("Config", tc), P("rif (ficha proveedor)", tc),
     P("Cuenta predeterminada del proveedor", tc)],
    [P("90", tc), P("default", tc), P("Config", tc), P("—", tc),
     P("Cuenta por defecto configurable", tc)],
]
story.append(tabla(reglas, [1 * cm, 3.2 * cm, 2.2 * cm, 4 * cm, 5.1 * cm]))

story.append(P("Detalles del motor:", h3))
story.append(paso_n("<b>Confianza</b>: 50% base + 5% por registro previo, tope 95%. Config = 100%. Por debajo de 60% = «sugerencia débil»."))
story.append(paso_n("<b>Etiquetas</b>: «Aprendido» (viene de histórico) vs «Configurado» (maestro manual). Configurado siempre gana."))
story.append(paso_n("<b>Explicación visible</b>: el chip muestra «regla: proveedor + artículo — 1 registro(s) previo(s)…»."
))
story.append(paso_n("<b>Acciones</b>: <b>Usar</b> copia la cuenta al campo; <b>Descartar</b> olvida esa combinación."))
story.append(paso_n("<b>Aprende de correcciones</b>: si ignoras la sugerencia y eliges otra cuenta, esa decisión se graba como nueva regla."))
story.append(paso_n("<b>Arranque en frío</b>: si no hay reglas, el sistema las genera recorriendo compras ya registradas."))

# ============================================================
# 6. ISLR — 7 CÓDIGOS SENIAT + PARÁMETROS
# ============================================================
story.append(P("6. ISLR — Catálogo oficial SENIAT y parámetros", h1))
story.append(NUEVO(
    "Pestaña <b>Maestros → Conceptos de Retención ISLR</b> dentro de <b>Compras → Procesar</b>. "
    "Tabla editable con los <b>7 códigos oficiales</b>, cada uno con % , sustraendo (UT), "
    "base mínima (UT), persona (natural/jurídica) y check Activo."))

story.append(captura("06-maestros-islr.png",
                     "Figura 6. Conceptos ISLR con códigos SENIAT y parámetros del módulo."))

islr = [
    [P("<b>Cod</b>", th), P("<b>Concepto</b>", th), P("<b>%</b>", th),
     P("<b>Sust (UT)</b>", th), P("<b>Base mín (UT)</b>", th), P("<b>Persona</b>", th)],
    [P("001", tc), P("Sueldos y Salarios", tc), P("0", tc), P("0", tc), P("0", tc), P("Natural", tc)],
    [P("002", tc), P("Honorarios Prof. no mercantiles PNR", tc), P("3", tc), P("0", tc), P("0", tc), P("Natural", tc)],
    [P("004", tc), P("Actividades Prof. no mercantiles PJD", tc), P("5", tc), P("0", tc), P("0", tc), P("Jurídica", tc)],
    [P("053", tc), P("Pago a empresas contratistas PNR", tc), P("1", tc), P("0", tc), P("0", tc), P("Natural", tc)],
    [P("055", tc), P("Pago a empresas contratistas PJD", tc), P("2", tc), P("0", tc), P("0", tc), P("Jurídica", tc)],
    [P("063", tc), P("Canon Arrendamiento inmuebles PJD", tc), P("5", tc), P("300", tc), P("0", tc), P("Jurídica", tc)],
    [P("072", tc), P("Transporte, fletes y transportación PJD", tc), P("3", tc), P("0", tc), P("0", tc), P("Jurídica", tc)],
]
story.append(tabla(islr, [1.5 * cm, 6.5 * cm, 1.2 * cm, 2 * cm, 2.5 * cm, 2.3 * cm]))

story.append(P("Mapa de migración legacy (códigos internos → SENIAT):", h3))
legacy = [
    [P("<b>Legacy</b>", th_rosa), P("<b>SENIAT</b>", th_rosa), P("<b>Descripción</b>", th_rosa)],
    [P("HON-PRO", tc), P("002", tc), P("Honorarios profesionales → 002", tc)],
    [P("ARR-ACT", tc), P("063", tc), P("Arrendamiento inmuebles → 063", tc)],
]
story.append(tabla(legacy, [3 * cm, 2 * cm, 11 * cm]))

story.append(MEJORA(
    "Parámetros del módulo (más abajo): razón social, RIF, dirección, tasas IVA/IGTF, "
    "unidad tributaria (UT). Sirven para comprobantes y XML de retenciones. "
    "Botones: <b>Auditar (Gemini)</b> · <b>Restaurar valores</b> · <b>Guardar y sincronizar</b>."))

story.append(P("Fórmula ISLR:", h3))
story.append(P(
    "<font face='Courier'>monto = max(0, (base × % / 100) − (sustraendo × UT))</font>, "
    "aplicando solo si <font face='Courier'>base > base mínima × UT</font>.", body))
story.append(P("<b>En el XML</b> siempre se emite el <b>código SENIAT</b> (002, 063, 072…), no el nombre.", nota))

# ============================================================
# 7. OFFLINE-FIRST Y ARQUITECTURA
# ============================================================
story.append(P("7. Arquitectura Offline-First y almacenamiento local", h1))
story.append(NUEVO(
    "DualLedger funciona <b>sin conexión</b>. Todos los maestros (cuentas, proveedores, "
    "artículos, reglas, ISLR) y las facturas de compras se guardan en "
    "<b>IndexedDB</b> (base de datos del navegador)."))

story.append(P("Detalles técnicos:", h3))
story.append(paso_n("<b>Store principal</b>: <font face='Courier'>dualledger-maestros__emp-1</font> (una BD por empresa)."))
story.append(paso_n("<b>Tablas</b>: cuentas, proveedores, articulos, reglas, conceptosISLR, parametros, facturasCompras, colaSync."))
story.append(paso_n("<b>Escritura</b>: inmediata en local; encolada para sincronización si hay servidor."))
story.append(paso_n("<b>Lectura</b>: siempre desde local (UI instantánea)."))
story.append(paso_n("<b>Sincronización</b>: cola por tipo (facturas, maestros, reglas); reintento exponencial; "
                    "conflictos resueltos por timestamp + versión."))
story.append(paso_n("<b>Semilla</b>: al abrir Plan de Cuentas vacío, botón «Cargar catálogo corregido» escribe "
                    "las 185 cuentas en IndexedDB de una sola vez."))
story.append(paso_n("<b>Migración legacy</b>: códigos HON-PRO→002, ARR-ACT→063 se traducen al guardar/exportar."))

story.append(MEJORA(
    "Si el backend no está disponible (sin PostgreSQL/Docker), la app muestra avisos "
    "«Servidor no disponible: cambios guardados en el dispositivo; se reintentará» pero "
    "permite seguir trabajando con normalidad."))

# ============================================================
# 8. ALÍCUOTAS IVA Y FECHAS DE VIGENCIA
# ============================================================
story.append(P("8. Alícuotas IVA — Vigencia histórica", h1))
story.append(MEJORA(
    "El sistema usa catálogo fijo de alícuotas <b>[0, 8, 16, 31]</b> con vigencia real:"))
alic = [
    [P("<b>Letra</b>", th_verde), P("<b>%</b>", th_verde), P("<b>Vigente desde</b>", th_verde), P("<b>Estado</b>", th_verde)],
    [P("A", tc), P("16%", tc), P("14/03/2009", tc), P("Activa", tc)],
    [P("B", tc), P("8%", tc), P("14/03/2009", tc), P("Activa", tc)],
    [P("C", tc), P("31%", tc), P("05/08/2025", tc), P("<b>Inactiva</b> (no se usa)", tc)],
]
story.append(tabla(alic, [2 * cm, 2 * cm, 4 * cm, 3 * cm]))
story.append(P(
    "Al crear líneas de factura, la alícuota por defecto es 16% (A). El usuario puede "
    "cambiarla a 0, 8 o 31 según el caso. La alícuota 31% está inactiva por decisión "
    "de negocio (no se factura con ella actualmente).", nota))

# ============================================================
# 9. RESUMEN DE CAMBIOS POR ARCHIVO
# ============================================================
story.append(P("9. Resumen de archivos nuevos y modificados", h1))
story.append(P("<b>Archivos NUEVOS (frontend):</b>", h3))
nuevos = [
    [P("<b>Archivo</b>", th_naranja), P("<b>Qué hace</b>", th_naranja)],
    [P("src/components/PlanCuentasView.vue", tc), P("Vista completa del Plan de Cuentas (tabla, modal, filtros, import/export, siembra).", tc)],
    [P("src/components/SugerenciaCuenta.vue", tc), P("Chip 💡 reutilizable: muestra código, nombre, % confianza, explicación, botones Usar/Descartar.", tc)],
    [P("src/services/planCuentas.js", tc), P("Lógica pura: jerarquía, códigos, naturaleza, reapadrinamiento, reparación de referencias.", tc)],
    [P("src/services/motorReglas.js", tc), P("Motor de aprendizaje: ámbitos, prioridades, confianza, explicación, crear/aplicar/descartar reglas.", tc)],
    [P("src/services/articulos.js", tc), P("Herencia: configDesdePlan(), aplicarConfigAlArticulo(), cascada hacia padres.", tc)],
    [P("src/services/conceptosSeniat.js", tc), P("Catálogo 7 códigos ISLR + mapa legacy HON-PRO/ARR-ACT → SENIAT.", tc)],
    [P("src/stores/maestrosDb.js", tc), P("IndexedDB offline-first: esquema, migraciones, cola de sincronización, semilla 185 cuentas.", tc)],
    [P("tools/capturas-manual.mjs", tc), P("Script Chrome headless + CDP para 7 capturas del manual (ventana fija, datos GRUPO HIERROCA).", tc)],
    [P("generar_manual_usuario.py", tc), P("Genera manual PDF usuario (reportlab) con 10 secciones + 7 figuras + ejemplos.", tc)],
    [P("generar_manual_novedades.py", tc), P("Genera este manual de novedades (reportlab).", tc)],
]
story.append(tabla(nuevos, [5.5 * cm, 11 * cm]))

story.append(P("<b>Archivos MODIFICADOS (frontend):</b>", h3))
mods = [
    [P("<b>Archivo</b>", th_verde), P("<b>Cambio</b>", th_verde)],
    [P("src/components/ComprasDiariasView.vue", tc), P("Pestañas Encabezado/Detalles/Retenciones/ISLR/Inventario; integración SugerenciaCuenta; cálculos totales/retenciones; guardar offline.", tc)],
    [P("src/components/ProveedoresView.vue", tc), P("Campo 'Cuenta predeterminada' (selector Plan Cuentas); retención IVA 75/100; ISLR con 7 códigos SENIAT.", tc)],
    [P("src/components/ArticulosView.vue", tc), P("Herencia de Tipo/IVA/Grupo desde cuenta contable; aviso ⚙; pestañas reorganizadas.", tc)],
    [P("src/router/index.js", tc), P("Nueva ruta /contabilidad/plan-cuentas; menú Contabilidad (Admin+Consultor).", tc)],
    [P("src/components/Layout.vue / App.vue", tc), P("Menú lateral con sección Contabilidad 📚 #0f766e.", tc)],
    [P("eslint.config.js", tc), P("Añadido tools/** al bloque Node globals (capturas-manual.mjs).", tc)],
    [P("src/services/comprasDiarias.js", tc), P("calcularTotales, calcularRetenciones, generarComprobantes, validarFacturaDiaria.", tc)],
    [P("src/services/alicuotasIva.js", tc), P("Catálogo [0,8,16,31] con vigencia desde 2009/2025; alícuota 31 inactiva.", tc)],
]
story.append(tabla(mods, [5.5 * cm, 11 * cm]))

# ============================================================
# 10. TESTS Y VERIFICACIÓN
# ============================================================
story.append(P("10. Tests y verificación continua", h1))
story.append(NUEVO(
    "Cobertura de tests unitarios (Vitest) para toda la lógica pura sin depender del backend:"))
tests = [
    [P("<b>Módulo</b>", th), P("<b>Tests</b>", th), P("<b>Qué cubre</b>", th)],
    [P("planCuentas", tc), P("~45", tc), P("jerarquía, códigos, reapadrinamiento, reparación referencias, naturaleza, orden.", tc)],
    [P("motorReglas", tc), P("~55", tc), P("ámbitos, prioridades, confianza, explicación, crear/aplicar/descartar, precedencia config vs aprendido.", tc)],
    [P("articulos", tc), P("~25", tc), P("herencia cascada, aplicar config, sobrescribir, pestañas.", tc)],
    [P("conceptosSeniat", tc), P("~15", tc), P("7 códigos, mapa legacy, código SENIAT en XML.", tc)],
    [P("comprasDiarias", tc), P("~55", tc), P("totales, IVA, retenciones IVA/ISLR, comprobantes, validación factura.", tc)],
    [P("alicuotasIva", tc), P("~10", tc), P("catálogo, vigencia, alícuota 31 inactiva.", tc)],
    [P("maestrosDb", tc), P("~30", tc), P("IndexedDB: CRUD, migraciones, semilla, cola sync, offline.", tc)],
    [P("sanearCatalogo", tc), P("~25", tc), P("normalización textos, sugerencias de corrección .xls → semilla.", tc)],
    [P("importAccounts", tc), P("~20", tc), P("parseo .xls, mapeo columnas, validación, semilla Tier 1/2.", tc)],
    [P("Componentes Vue", tc), P("~85", tc), P("PlanCuentasView, ComprasDiariasView, ProveedoresView, ArticulosView, SugerenciaCuenta.", tc)],
]
story.append(tabla(tests, [3.5 * cm, 2 * cm, 10.5 * cm]))
story.append(P(
    "<b>Total: 365 tests — todos en verde.</b> Comandos: <font face='Courier'>npm test</font> (365 pass), "
    "<font face='Courier'>npm run lint</font> (0 errores), "
    "<font face='Courier'>npm run build</font> (PWA 19 entries, 183 módulos).", nota))

# ============================================================
# 11. PENDIENTES CONOCIDOS
# ============================================================
story.append(P("11. Pendientes conocidos (no bloquean)", h1))
pend = [
    [P("<b>Área</b>", th_rosa), P("<b>Estado</b>", th_rosa), P("<b>Detalle</b>", th_rosa)],
    [P("Fase 8 — Saldos", tc), P("SIN DEFINIR", tc), P("§9 del diseño: saldos inicial/debe/haber/final solo lectura; motor de asientos pendiente.", tc)],
    [P("H-9 — Obras / Centro de Costo", tc), P("SIN DEFINIR", tc), P("Ámbito 'centro_costo' prioridad 45 existe en motor pero sin UI ni definición funcional.", tc)],
    [P("Drag & Drop en Plan Cuentas", tc), P("PENDIENTE", tc), P("Reordenar cuentas arrastrando; reapadrinamiento visual.", tc)],
    [P("Backend API (/api/*)", tc), P("BLOQUEADO", tc), P("Sin PostgreSQL/Docker en esta máquina → 500 ECONNREFUSED. Solo local para probar front.", tc)],
    [P("PR a Develop", tc), P("PENDIENTE APROBACIÓN", tc), P("Autor Leand24; commits locales sin subir; PR pendiente de revisión.", tc)],
]
story.append(tabla(pend, [4 * cm, 3 * cm, 9.5 * cm]))

story.append(Spacer(1, 0.6 * cm))
story.append(P(
    "<b>Con esto cierran las Fases 0–7.6</b> del diseño: Plan de Cuentas universal + semilla 185, "
    "Artículos con herencia, Proveedores con cuenta predeterminada, Compras Diarias con cálculos "
    "y retenciones, Motor de aprendizaje de cuentas (6 prioridades + config), ISLR 7 códigos SENIAT, "
    "Offline-first IndexedDB, Tests 365/365, Lint 0, Build OK.", nuevo))
story.append(Spacer(1, 0.4 * cm))
story.append(P(
    "Manual de novedades generado el 13 de diciembre de 2026 · Basado en DISENO-PLAN-CUENTAS.md "
    "y capturas de la aplicación real con datos de GRUPO HIERROCA, C.A.", pie))

doc.build(story, onFirstPage=footer, onLaterPages=footer)
print("Manual de novedades generado:", SALIDA)