# -*- coding: utf-8 -*-
"""
Genera el MANUAL DE MÓDULOS en PDF (DualLedger).

Cubre TODO lo implementado que NO está en el commit subido
(origin/develop @ 38c8502): vistas, servicios, tests y migraciones
nuevas del roadmap completo.

    py generar_manual_modulos.py

Salida: ../pdf/Reportes/MANUAL-MODULOS-DualLedger.pdf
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
                                       "MANUAL-MODULOS-DualLedger.pdf"))
ANCHO_IMG = 16.5 * cm

# ------------------------------------------------------------
# Estilos (mismos que los demás manuales)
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
    return Paragraph(t, body, bulletText='•')


def NUEVO(t):
    return Paragraph("<b>✨ NUEVO</b> " + t, nuevo)


def MEJORA(t):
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
                      "DualLedger - Manual de Modulos - TRABAJO LOCAL SIN SUBIR (visto bueno pendiente)")
    canvas.drawRightString(A4[0] - 2 * cm, 1.1 * cm, "Pagina %d" % doc.page)
    canvas.setStrokeColor(AZUL)
    canvas.setLineWidth(0.5)
    canvas.line(2 * cm, 1.5 * cm, A4[0] - 2 * cm, 1.5 * cm)
    canvas.restoreState()


doc = SimpleDocTemplate(
    SALIDA, pagesize=A4,
    leftMargin=2 * cm, rightMargin=2 * cm, topMargin=1.8 * cm, bottomMargin=2 * cm,
    title="Manual de Modulos DualLedger", author="DualLedger")

story = []

# ============================================================
# PORTADA
# ============================================================
story.append(Spacer(1, 1.6 * cm))
story.append(P("MANUAL DE MÓDULOS 2026", title_style))
story.append(P("DualLedger · Todo lo implementado que AÚN NO está subido", subtitle_style))
story.append(Spacer(1, 0.4 * cm))
story.append(P("<b>Versión:</b> 2026.12 — trabajo local (sin publicar)",
               ParagraphStyle('V', parent=subtitle_style, fontSize=11, textColor=VERDE)))
story.append(Spacer(1, 0.6 * cm))
portada = [
    [P("<b>Referencia de subida:</b>", tc),
     P("<font face='Courier'>origin/develop @ 38c8502</font> («lee la URL de la "
       "API en runtime»). Todo lo de este manual está en el working tree local "
       "y en los commits locales de <font face='Courier'>Develop</font>, NO en "
       "el remoto.", tc)],
    [P("<b>Cifras del alcance:</b>", tc),
     P("62 archivos nuevos sin rastrear (53 de código/docs, ≈17.300 líneas) · "
       "73 archivos rastreados distintos al subido (+11.262 / −876 líneas) · "
       "8 vistas, 9 servicios, 4 utilidades, 11 archivos de tests y 4 "
       "migraciones SQL nuevas", tc)],
    [P("<b>Módulos:</b>", tc),
     P("Multiempresa · Plan de Cuentas · Artículos · Proveedores · Compras con "
       "motor de reglas · ISLR y alícuotas · Nómina · Contabilizar · "
       "Exportación · Retenciones (Trabajadores) · Roles/permisos · "
       "Comprobantes de retención", tc)],
    [P("<b>Verificación:</b>", tc),
     P("ESLint 0 · 479/479 tests (244 en archivos nuevos) · build Vite + PWA "
       "OK · 13 capturas de la aplicación real", tc)],
    [P("<b>Política:</b>", tc),
     P("<b>NO se sube nada</b> (ni commit, ni push, ni PR) hasta que el "
       "usuario lo indique y dé el visto bueno.", tc)],
]
story.append(tabla(portada, [3.8 * cm, 12.8 * cm], hc='#db2777'))
story.append(Spacer(1, 0.8 * cm))
story.append(P(
    "Complementa el MANUAL-USUARIO (flujo general), el MANUAL-NOVEDADES "
    "(Plan de Cuentas, Artículos, Proveedores, Compras) y el "
    "MANUAL-NUEVOS-MODULOS (Multiempresa, Nómina, Contabilizar, Exportación). "
    "Este documento se centra en el INVENTARIO de lo pendiente de subir: qué "
    "archivos existen, qué hace cada módulo y cómo verificarlo.", nota))
story.append(PageBreak())

# ============================================================
# 1. ESTADO DEL REPOSITORIO
# ============================================================
story.append(P("1. Estado del repositorio — subido vs. local", h1))
story.append(P(
    "El remoto <font face='Courier'>origin/develop</font> y la rama local "
    "<font face='Courier'>Develop</font> han divergido: el remoto avanzó por "
    "un lado (separación del backend, configuración de API en runtime, "
    "Swagger) y el local contiene todo el roadmap de esta fase.", body))

estado = [
    [P("<b>Está SUBIDO (origin/develop)</b>", th_verde), P("<b>Está LOCAL (sin subir)</b>", th_rosa)],
    [P("Separación del backend al repo DualLedger-API (server/, worker/ y "
       "shared/ ya no viajan aquí) · api-config.json en runtime · Swagger "
       "OpenAPI · fixes de admin/build · Historial previo (PWA, SENIAT, "
       "OCR, compras, activos fijos…)", tc),
     P("TODO el roadmap de esta fase: 8 vistas, 9 servicios, 4 utilidades, "
       "1 store, 11 archivos de tests, 4 migraciones (0007–0010), "
       "semillas, herramientas de captura, 13 generadores PDF y las "
       "correcciones sobre archivos ya existentes (35 modificados)", tc)],
]
story.append(tabla(estado, [8.3 * cm, 8.3 * cm], hc='#1a56db'))

story.append(P("1.1 Advertencia antes de subir", h2))
story.append(P(
    "⚠ El remoto <b>eliminó</b> <font face='Courier'>server/</font>, "
    "<font face='Courier'>worker/</font> y <font face='Courier'>shared/</font> "
    "al separar el backend, pero el working tree local <b>los conserva</b> "
    "(y añade migraciones 0007–0010 ahí). Al momento de subir hay que:", body))
story.append(paso_n("Reconciliar historiales (rebase/merge) sin revertir la "
                    "separación del backend."))
story.append(paso_n("Decidir el destino de las migraciones "
                    "<font face='Courier'>0007_multiempresa</font>, "
                    "<font face='Courier'>0008_plan_cuentas</font>, "
                    "<font face='Courier'>0009_conceptos_islr</font> y "
                    "<font face='Courier'>0010_alicuotas_iva</font>: deben "
                    "quedar en DualLedger-API-back si ese es el repo del "
                    "back."))
story.append(paso_n("No commitear archivos de trabajo internos: "
                    "<font face='Courier'>__pycache__/</font>, "
                    "<font face='Courier'>debug_*.mjs</font>, "
                    "<font face='Courier'>Rommy500_Reglas.html</font>, "
                    "<font face='Courier'>extraer_pdf.py</font> y el .pptx."))
story.append(P(
    "<b>Hasta nuevo aviso, no se ejecuta ningún commit, push ni PR.</b> "
    "El visto bueno lo da el usuario de forma explícita.", aviso))
story.append(PageBreak())

# ============================================================
# 2. MULTIEMPRESA
# ============================================================
story.append(P("2. Multiempresa", h1))
story.append(NUEVO(
    "Varias empresas en una app, con datos aislados por empresa en IndexedDB."))
arch = [
    [P("<b>Archivo</b>", th), P("<b>Función</b>", th)],
    [P("src/utils/empresa.js", tc),
     P("localStorage: lista de empresas y empresa activa "
       "(<font face='Courier'>dualledger.empresas.v1</font>, "
       "<font face='Courier'>dualledger.empresaActiva.v1</font>).", tc)],
    [P("src/components/EmpresaSelector.vue", tc),
     P("Pantalla pública /empresa: crear, elegir y gestionar empresas.", tc)],
    [P("src/components/EmpresaSwitcher.vue", tc),
     P("Pill en el header con menú de cambio rápido, «⚙ Gestionar empresas» "
       "y «← Volver al dashboard».", tc)],
    [P("src/stores/maestrosDb.js (v8)", tc),
     P("Base por empresa "
       "<font face='Courier'>dualledger-maestros__emp-{id}</font>, migración "
       "del legado y store nuevo estadosContables.", tc)],
    [P("tests/empresa.test.mjs", tc), P("17 tests de aislamiento de bases.", tc)],
]
story.append(tabla(arch, [5.6 * cm, 11.0 * cm]))
story.append(captura("10-empresa-selector.png",
                     "Figura 1 — Selector de empresas (/empresa)."))
story.append(captura("11-empresa-switcher.png",
                     "Figura 2 — Menú del switcher en el header."))
story.append(P(
    "Reglas: cambiar de empresa <b>no</b> cierra la sesión; cada base tiene "
    "el mismo esquema (DB_VERSION 9); la BD legado se migra a la primera "
    "empresa que se abre; el guard del router deja /empresa accesible "
    "logueado.", nota))
story.append(PageBreak())

# ============================================================
# 3. PLAN DE CUENTAS
# ============================================================
story.append(P("3. Plan de Cuentas", h1))
story.append(NUEVO(
    "Árbol de cuentas universal con semilla Tier 2, búsqueda, exportación "
    "CSV/XLSX y sugerencia de cuenta al capturar compras."))
arch = [
    [P("<b>Archivo</b>", th), P("<b>Función</b>", th)],
    [P("src/components/PlanCuentasView.vue", tc),
     P("Vista completa: árbol, niveles, estados, crear/editar/eliminar, "
       "importar y exportar. Menú «Contabilidad» (Admin+Consultor, 📚 "
       "#0f766e).", tc)],
    [P("src/services/planCuentas.js", tc),
     P("Lógica pura: alta por código (DEC-1: el código ES la identidad, "
       "columna orden), filtrado, exportarCsv (BOM + «;») y exportarXlsx.", tc)],
    [P("src/components/SugerenciaCuenta.vue", tc),
     P("Sugiere la cuenta contable más probable según el concepto del "
       "documento.", tc)],
    [P("scripts/generar-semilla-plan.mjs", tc),
     P("Genera la semilla de 185 cuentas (Tier 2).", tc)],
    [P("server/migrations/0008_plan_cuentas.sql", tc),
     P("Esquema del plan en el back (pendiente de llevar al repo del API).", tc)],
    [P("tests/planCuentas.test.mjs", tc), P("55 tests (semilla, filtros, "
       "exportación, erratas Tier 1).", tc)],
]
story.append(tabla(arch, [5.6 * cm, 11.0 * cm]))
story.append(captura("01-plan-cuentas.png",
                     "Figura 3 — Plan de Cuentas con las 185 cuentas de la semilla."))
story.append(captura("02-plan-cuentas-nueva.png",
                     "Figura 4 — Alta de cuenta nueva (código = identidad)."))
story.append(PageBreak())

# ============================================================
# 4. ARTÍCULOS
# ============================================================
story.append(P("4. Artículos (con herencia)", h1))
story.append(MEJORA(
    "Módulo de artículos con jerarquía: los hijos heredan atributos del "
    "padre (unidad, alícuota, categoría) y solo guardan lo que se "
    "diferencia."))
arch = [
    [P("<b>Archivo</b>", tc), P("<b>Cambios locales</b>", tc)],
    [P("src/services/articulos.js", tc),
     P("Lógica de herencia, búsqueda y validaciones; offline-first.", tc)],
    [P("src/stores/articulosDb.js", tc),
     P("Capa IndexedDB por empresa con índices por código y categoría.", tc)],
    [P("src/components/ArticulosView.vue", tc),
     P("Vista con árbol de herencia y edición en línea.", tc)],
    [P("tests/articulos.test.mjs", tc),
     P("Herencia resuelta, ciclos evitados y exportación.", tc)],
]
story.append(tabla(arch, [5.6 * cm, 11.0 * cm]))
story.append(captura("04-articulos-herencia.png",
                     "Figura 5 — Artículos: atributos heredados del padre."))

# ============================================================
# 5. PROVEEDORES
# ============================================================
story.append(P("5. Proveedores", h1))
story.append(MEJORA(
    "Ficha completa con RIF validado, cuenta contable por defecto para "
    "los asientos y datos de contacto/bancarios."))
arch = [
    [P("<b>Archivo</b>", tc), P("<b>Cambios locales</b>", tc)],
    [P("src/services/proveedores.js", tc),
     P("CRUD offline-first, validación de RIF y cuenta contable "
       "(alimenta a Contabilizar).", tc)],
    [P("src/components/ProveedoresView.vue", tc),
     P("Tabla + ficha lateral con AccountSelector.", tc)],
    [P("tests/proveedores.test.mjs", tc),
     P("RIF, duplicados y defaults de cuenta.", tc)],
]
story.append(tabla(arch, [5.6 * cm, 11.0 * cm]))
story.append(captura("03-proveedores-cuenta.png",
                     "Figura 6 — Proveedores con cuenta contable por defecto."))

# ============================================================
# 6. COMPRAS + MOTOR DE REGLAS
# ============================================================
story.append(P("6. Compras Diarias y motor de reglas", h1))
story.append(NUEVO(
    "Motor de aprendizaje: aprende qué cuenta contable usar por tipo de "
    "gasto y la sugiere en la próxima captura."))
arch = [
    [P("<b>Archivo</b>", tc), P("<b>Función</b>", tc)],
    [P("src/services/motorReglas.js", tc),
     P("Reglas por concepto/proveedor → cuenta sugerida, con confianza.", tc)],
    [P("src/stores/reglasCuentasDb.js", tc),
     P("Persistencia de reglas aprendidas (offline-first).", tc)],
    [P("src/services/comprasDiarias.js", tc),
     P("Documento real { origenModulo, factura, totales, retenciones } que "
       "alimentan Contabilizar y Exportación.", tc)],
    [P("tests/motorReglas.test.mjs", tc), P("15 tests.", tc)],
]
story.append(tabla(arch, [5.6 * cm, 11.0 * cm]))
story.append(captura("05-compras-sugerencia.png",
                     "Figura 7 — Sugerencia de cuenta al capturar una compra."))
story.append(PageBreak())

# ============================================================
# 7. ISLR Y ALÍCUOTAS
# ============================================================
story.append(P("7. ISLR y alícuotas de IVA", h1))
story.append(NUEVO(
    "Catálogo ISLR del SENIAT y catálogo de alícuotas con vigencia "
    "histórica, ambos offline (DEC-4)."))
isl = [
    [P("<b>Elemento</b>", th_naranja), P("<b>Detalle</b>", th_naranja)],
    [P("Catálogo ISLR", tc),
     P("7 códigos SENIAT: 001, 002, 004, 053, 055, 063, 072 — con porcentaje "
       "y sustraendo. Mapeo del legacy: HON-PRO→002, ARR-ACT→0…", tc)],
    [P("Alícuotas IVA", tc),
     P("Catálogo fijo [0, 8, 16, 31]: <b>A = 16 %</b> y <b>B = 8 %</b> desde "
       "14/03/2009; <b>C = 31 %</b> inactiva (no se usa desde "
       "05/08/2025).", tc)],
    [P("Archivos", tc),
     P("src/services/conceptosIslr.js · conceptosSeniat.js · "
       "alicuotasIva.js · migraciones 0009 y 0010", tc)],
    [P("Tests", tc),
     P("tests/alicuotasIva.test.mjs (9) + tests de ISLR en maestros", tc)],
]
story.append(tabla(isl, [3.6 * cm, 13.0 * cm], hc='#ea580c'))
story.append(captura("06-maestros-islr.png",
                     "Figura 8 — Maestros: catálogo ISLR con códigos SENIAT."))
story.append(PageBreak())

# ============================================================
# 8. NÓMINA
# ============================================================
story.append(P("8. Nómina", h1))
story.append(NUEVO(
    "Módulo completo en 4 pestañas: Empleados, Conceptos, Nóminas y "
    "Detalle Cálculo."))
arch = [
    [P("<b>Archivo</b>", tc), P("<b>Función</b>", tc)],
    [P("src/components/NominaView.vue", tc),
     P("Las 4 pestañas, con cédula validada (V-20111222-5), fecha de "
       "ingreso tipo mes/año y botones Calcular/Detalle.", tc)],
    [P("src/services/nomina.js", tc),
     P("Lógica pura: asignaciones, deducciones y aportes patronales "
       "(IVSS 12 + FAOV 2 + INCES 2 %).", tc)],
    [P("stores (empleados, conceptosNomina, nominas, nominaLineas)", tc),
     P("Cabecera y líneas por empleado en IndexedDB por empresa.", tc)],
    [P("server/migrations (nómina en maestros)", tc),
     P("Tablas equivalentes en el back (pendientes de migrar).", tc)],
    [P("tests/nomina.test.mjs", tc), P("40 tests de cálculo.", tc)],
]
story.append(tabla(arch, [5.6 * cm, 11.0 * cm]))
story.append(captura("12-nomina-calculo.png",
                     "Figura 9 — Detalle de cálculo: ANA GARCÍA — "
                     "525,00 − 82,50 = 442,50."))
story.append(P(
    "Fórmulas: salario integral 30 %, bono antigüedad 5 %, IVSS trabajador "
    "4 %, FAOV 1 %, INCES 0,5 % (sobre base imponible); el asiento "
    "contable usa además los aportes patronales del 16 %.", nota))
story.append(PageBreak())

# ============================================================
# 9. CONTABILIZAR
# ============================================================
story.append(P("9. Contabilizar", h1))
story.append(NUEVO(
    "Genera asientos de compras, retenciones IVA/ISLR y nómina, con "
    "validación de cuentas y estados persistidos."))
arch = [
    [P("<b>Archivo</b>", tc), P("<b>Función</b>", tc)],
    [P("src/components/ContabilizarView.vue", tc),
     P("Panel de validación («Faltan cuentas»), tabla de asientos con "
       "cuadre, botones Contabilizar/Anular y exportación TXT/CSV.", tc)],
    [P("src/services/contabilizar.js", tc),
     P("generarAsientoFactura / RetencionIVA / RetencionISLR / Nomina / "
       "Periodo (normalizarFactura acepta forma cruda y fusionada), "
       "validarCuentasRequeridas y exportarAsientosTXT/CSV.", tc)],
    [P("stores/maestrosDb.js (v8)", tc),
     P("Store estadosContables: contabilizado/anulado sobreviven a "
       "recargas (uid <font face='Courier'>tipo:númeroDocumento</font>).", tc)],
    [P("tests/contabilizar.test.mjs", tc), P("25 tests (cuadre FC/NC, "
       "retenciones, nómina plana/agrupada, período, TXT/CSV).", tc)],
]
story.append(tabla(arch, [5.6 * cm, 11.0 * cm]))
story.append(captura("13-contabilizar.png",
                     "Figura 10 — Contabilizar: validación y generación de asientos."))
story.append(P(
    "Ejemplo: FC-000123 → Debe gasto 1.000 + IVA 160 = 1.160 · Haber ret. IVA "
    "120 + ret. ISLR 60 + proveedor 980 = 1.160 (cuadrado).", nota))
story.append(PageBreak())

# ============================================================
# 10. EXPORTACIÓN
# ============================================================
story.append(P("10. Exportación", h1))
story.append(NUEVO(
    "10 secciones de generación de documentos en TXT, CSV, XML y HTML."))
exp = [
    [P("<b>Sección</b>", th), P("<b>Formato</b>", th), P("<b>Contenido</b>", th)],
    [P("Libro de Compras", tc), P("TXT · CSV", tc),
     P("19 columnas de la providencia SENIAT.", tc)],
    [P("Libro Mayor / Balance", tc), P("TXT", tc),
     P("Partidas con nombre de cuenta; balance agrupado con totales "
       "cuadrados.", tc)],
    [P("Retenciones IVA / ISLR", tc), P("TXT", tc),
     P("9 y 10 columnas; ISLR principal + adicionales por fila.", tc)],
    [P("XML IVA / ISLR", tc), P("XML", tc),
     P("ISO-8859-1 con escape de caracteres y período AAAAMM.", tc)],
    [P("Comprobantes", tc), P("HTML", tc),
     P("Imprimibles con firma y sello (@media print).", tc)],
]
story.append(tabla(exp, [4.2 * cm, 2.6 * cm, 9.8 * cm], hc='#ea580c'))
story.append(captura("14-exportacion.png",
                     "Figura 11 — Exportación: 10 secciones de generación."))
story.append(P(
    "Archivos: src/components/ExportacionView.vue · src/services/"
    "exportacion.js · src/utils/comprobanteRetencion.js · "
    "comprobanteLayout.js · tests/exportacion.test.mjs (21) · "
    "tests/comprobanteRetencion.test.mjs (16).", nota))
story.append(PageBreak())

# ============================================================
# 11. RETENCIONES (TRABAJADORES)
# ============================================================
story.append(P("11. Retenciones (Trabajadores)", h1))
story.append(NUEVO(
    "Registro central de pagos a personas con retención de ISLR "
    "(trabajadores, profesionales y arrendadores), con cálculo en vivo, "
    "comprobante oficial e importes a TXT/CSV."))
arch = [
    [P("<b>Archivo</b>", th), P("<b>Función</b>", th)],
    [P("src/services/retencionesTrabajadores.js", tc),
     P("Lógica pura: cálculo <b>base × % − (sustraendo × UT)</b> con el "
       "catálogo §14.2, validación de cédula (V-/E-) y RIF (módulo 11), "
       "creación normalizada, filtros/resumen y exportaciones TXT (11 "
       "columnas con «|») y CSV (BOM + «;»).", tc)],
    [P("src/components/RetencionesTrabajadoresView.vue", tc),
     P("Vista con ReportHeader, tarjetas, filtros (rango, concepto, "
       "búsqueda), tabla con Editar/Imprimir/Eliminar, modal con cálculo "
       "en vivo e impresión del comprobante ISLR oficial.", tc)],
    [P("src/stores/maestrosDb.js (v9)", tc),
     P("Store retencionesTrabajadores (keyPath uid; índices fechaPago, "
       "documento y concepto) con get/save/borrar.", tc)],
    [P("tests/retencionesTrabajadores.test.mjs", tc),
     P("28 tests: cálculo con UT, base mínima, documento/persona, "
       "creación, comprobante, filtros, resumen y exportaciones.", tc)],
]
story.append(tabla(arch, [5.6 * cm, 11.0 * cm]))
story.append(captura("15-retenciones-modal.png",
                     "Figura 12 — Modal de nueva retención: Honorarios "
                     "002, 3 % sobre 12.000 = Bs 360,00 (cálculo en vivo)."))
story.append(captura("16-retenciones-listado.png",
                     "Figura 13 — Listado con el registro, tarjetas de "
                     "resumen y totales del filtro."))
story.append(P(
    "<b>No duplica montos:</b> la nómina ya genera la retención del "
    "trabajador en su período (concepto ISLR_EMPL) y Compras Diarias "
    "permite ISLR manual sobre facturas; este módulo registra los pagos "
    "avulsos (fuera de ambos) y usa el layout oficial del comprobante de "
    "ISLR (utils/comprobanteRetencion.js).", nota))
story.append(PageBreak())

# ============================================================
# 12. TRANSVERSAL
# ============================================================
story.append(P("12. Funcionalidades transversales", h1))
trans = [
    [P("<b>Función</b>", th_verde), P("<b>Archivos</b>", th_verde),
     P("<b>Detalle</b>", th_verde)],
    [P("Roles y permisos", tc), P("src/utils/roles.js + tests/roles.test.mjs",
                                  tc),
     P("14 acciones (empresa_crear/editar/eliminar solo Administrador; "
       "empresa_ver/seleccionar ambos). 9 tests.", tc)],
    [P("Aislamiento del servidor", tc),
     P("src/services/aislamientoServidor.js + tests (9)", tc),
     P("Las vistas cargan primero en local y degradan con aviso «Servidor no "
       "disponible…» si el back no responde.", tc)],
    [P("Sesión server-side", tc), P("src/utils/auth.js · utils/api.js", tc),
     P("Login contra POST /auth/login con JWT; header X-Empresa-Id por "
       "empresa; evento de sesión expirada.", tc)],
    [P("Cola de sincronización", tc), P("src/services/sync.js + tests/sync",
                                        tc),
     P("syncQueue con timeout: los cambios hechos sin back se reenvían al "
       "volver.", tc)],
    [P("Comprobantes de retención", tc),
     P("comprobanteRetencion.js · comprobanteLayout.js · tests (16)", tc),
     P("HTML imprimible IVA/ISLR con firma y sello.", tc)],
]
story.append(tabla(trans, [3.4 * cm, 5.6 * cm, 7.6 * cm], hc='#0f766e'))

# ============================================================
# 13. TESTS
# ============================================================
story.append(P("13. Tests nuevos (sin subir)", h1))
story.append(P(
    "<b>479 tests en verde</b> en total. De ellos, <b>244 están en 11 "
    "archivos nuevos</b> que aún no se han subido:", body))
tests = [
    [P("<b>Archivo</b>", th_verde), P("<b>Tests</b>", th_verde),
     P("<b>Archivo</b>", th_verde), P("<b>Tests</b>", th_verde)],
    [P("planCuentas.test.mjs", tc), P("55", tc),
     P("exportacion.test.mjs", tc), P("21", tc)],
    [P("nomina.test.mjs", tc), P("40", tc),
     P("retencionesTrabajadores.test.mjs", tc), P("28", tc)],
    [P("contabilizar.test.mjs", tc), P("25", tc),
     P("comprobanteRetencion.test.mjs", tc), P("16", tc)],
    [P("empresa.test.mjs", tc), P("17", tc),
     P("roles.test.mjs", tc), P("9", tc)],
    [P("motorReglas.test.mjs", tc), P("15", tc),
     P("aislamiento.test.mjs", tc), P("9", tc)],
    [P("alicuotasIva.test.mjs", tc), P("9", tc),
     P("", tc), P("", tc)],
    [P("<b>Total archivos nuevos</b>", tc), P("<b>244</b>", tc),
     P("<b>Resto (existentes, 6 modificados)</b>", tc), P("<b>235</b>", tc)],
]
story.append(tabla(tests, [5.6 * cm, 2.4 * cm, 6.0 * cm, 2.6 * cm]))
story.append(P(
    "Los 6 archivos existentes modificados localmente: articulos, "
    "importAccounts, maestros, proveedores, seniatArchivos y sync.", pie))
story.append(PageBreak())

# ============================================================
# 14. INVENTARIO
# ============================================================
story.append(P("14. Inventario completo de lo pendiente de subir", h1))
inv = [
    [P("<b>Categoría</b>", th_rosa), P("<b>Cantidad</b>", th_rosa),
     P("<b>Detalle</b>", th_rosa)],
    [P("Vistas nuevas (.vue)", tc), P("8", tc),
     P("ContabilizarView, EmpresaSelector, EmpresaSwitcher, ExportacionView, "
       "NominaView, PlanCuentasView, RetencionesTrabajadoresView, "
       "SugerenciaCuenta", tc)],
    [P("Servicios nuevos (.js)", tc), P("9", tc),
     P("contabilizar, exportacion, nomina, planCuentas, retencionesTrabajadores, "
       "alicuotasIva, aislamientoServidor, motorReglas, conceptosSeniat", tc)],
    [P("Utilidades nuevas", tc), P("4", tc),
     P("empresa, roles, comprobanteRetencion, comprobanteLayout", tc)],
    [P("Stores nuevos/modificados", tc), P("1 + 1", tc),
     P("reglasCuentasDb (nuevo); maestrosDb (multiempresa + "
       "estadosContables + retencionesTrabajadores, v9)", tc)],
    [P("Tests nuevos", tc), P("11", tc), P("244 tests (tabla anterior)", tc)],
    [P("Migraciones SQL", tc), P("4", tc),
     P("0007_multiempresa, 0008_plan_cuentas, 0009_conceptos_islr, "
       "0010_alicuotas_iva (en server/ — llevar al repo del back)", tc)],
    [P("Datos y herramientas", tc), P("varios", tc),
     P("src/data/ (semillas), tools/ (capturas headless), "
       "scripts/generar-semilla-plan.mjs", tc)],
    [P("Generadores PDF (.py)", tc), P("13", tc),
     P("manuales (usuario, novedades, nuevos módulos, módulos) e informes "
       "(análisis, brechas, precio, requisitos…)", tc)],
    [P("Archivos rastreados modificados", tc), P("34", tc),
     P("Vistas y servicios existentes adaptados al roadmap + eslint.config, "
       "vite.config, README…", tc)],
]
story.append(tabla(inv, [4.4 * cm, 2.2 * cm, 10.0 * cm], hc='#db2777'))
story.append(P(
    "Totales: 62 archivos nuevos sin rastrear (≈17.300 líneas) y 73 "
    "archivos rastreados distintos al commit subido (+11.262 / −876 "
    "líneas).", pie))

# ============================================================
# 15. VERIFICACIÓN
# ============================================================
story.append(P("15. Verificación de esta fase", h1))
ver = [
    [P("<b>Comprobación</b>", th_verde), P("<b>Resultado</b>", th_verde)],
    [P("ESLint"), P("0 errores, 0 avisos (npm run lint)")],
    [P("Tests"), P("479/479 en verde, 34 suites (npm test)")],
    [P("Build"), P("Vite OK + PWA con service worker, 19 entries en precache "
                   "(npm run build)")],
    [P("Capturas"), P("13 imágenes de la aplicación real (01–06 y 10–16) con "
                      "Chrome headless y datos de GRUPO HIERROCA")],
    [P("Módulo nuevo"), P("Retenciones (Trabajadores) probado en el navegador: "
                          "alta, cálculo en vivo, persistencia tras recarga, "
                          "edición, eliminación, comprobante oficial, TXT y "
                          "CSV")],
    [P("Manuales"), P("MANUAL-USUARIO (13 pág), MANUAL-NOVEDADES (10 pág), "
                      "MANUAL-NUEVOS-MODULOS (10 pág) y este MANUAL-MODULOS")],
]
story.append(tabla(ver, [4.0 * cm, 12.6 * cm]))
story.append(P(
    "<b>Política de publicación:</b> mientras el backend esté en entorno de "
    "pruebas y hasta que el usuario lo indique y dé el visto nuevo, "
    "<b>no se sube nada</b>: sin commit, sin push, sin PR. Todo queda en el "
    "working tree local de <font face='Courier'>DualLedger-front</font>.", aviso))

# ============================================================
# 16. PENDIENTES
# ============================================================
story.append(P("16. Pendientes", h1))
story.append(paso_n("Visto bueno del usuario para subir (reconciliar "
                    "historiales y revisar la separación del backend)."))
story.append(paso_n("Llevar las migraciones 0007–0010 al repo "
                    "DualLedger-API-back."))
story.append(paso_n("API completa (PostgreSQL/Docker) y cola de "
                    "sincronización en vivo."))
story.append(paso_n("Fase 8 (saldos), H-9 Obras y drag &amp; Drop en el "
                    "Plan de Cuentas."))
story.append(paso_n("Hallazgo JWT secret del back (documentado en "
                    "pdf/Reportes/HALLAZGO-JWT-SECRET.pdf)."))
story.append(Spacer(1, 0.6 * cm))
story.append(P(
    "Manual generado con reportlab a partir del estado real del repositorio "
    "(git status/log contra origin/develop). Capturas tomadas con Chrome "
    "headless sobre la aplicación real.", pie))

doc.build(story, onFirstPage=footer, onLaterPages=footer)
print("Manual de modulos generado:", SALIDA)
