# -*- coding: utf-8 -*-
"""Genera Rommy 500 - Reglas en PDF y DOCX."""

INTEGRANTES = [
    ("Gabriel Hernández", "31.366.893"),
    ("Juan Abreu", "31.319.306"),
    ("Abraham Virgüez", "31.467.069"),
    ("Alberth Ojeda", "31.039.351"),
    ("Caren Romero", "28.113.260"),
    ("Daniel Vivas", "30.759.219"),
    ("Daniela Infante", "31.366.551"),
    ("Francheska Mujica", "31.877.005"),
    ("Jailer Villegas", "31.765.554"),
    ("Ronaldo Perdomo", "31.007.731"),
    ("Tomás Catarí", "31.401.176"),
    ("Paola Medina", "30.803.408"),
    ("Wilfredo Alvarado", "24.418.004"),
    ("Yeremy Colmenarez", "30.129.631"),
]

UNIVERSIDAD = [
    "REPÚBLICA BOLIVARIANA DE VENEZUELA",
    "UNIVERSIDAD CENTROCENTRAL «LISANDRO ALVARADO»",
    "DECANATO DE CIENCIAS Y TECNOLOGÍA",
    "PROGRAMA DE INGENIERÍA EN INFORMÁTICA — CÁTEDRA DE PROGRAMACIÓN III",
]

PRESENTACION = (
    "Este documento reúne las reglas de Rommy 500 para jugar en grupo: el objetivo de cada "
    "ronda, los roles, la forma de armar tríos y seguidillas, el valor de las cartas y cómo "
    "se desarrolla la partida. La idea es tener todo a mano durante el juego, sin complicaciones."
)

SECCIONES = [
    ("¿Cómo jugar Rommy 500?", [
        ("p", "El objetivo principal es reunir el patrón de cartas que toca en cada ronda y evitar "
              "sumar 500 puntos, porque quien alcanza esa cifra queda eliminado. En general gana quien "
              "termine con menos puntos: al final de cada ronda se cuentan los puntos y quien se quede "
              "con más cartas en la mano sale perjudicado. Una ronda la gana el jugador que arma la "
              "combinación correcta y se queda sin cartas."),
        ("p", "Se juegan cuatro rondas, con estos objetivos:"),
        ("b", "Ronda 1: un trío y una seguidilla (mínimo 7 cartas)."),
        ("b", "Ronda 2: dos seguidillas (mínimo 8 cartas)."),
        ("b", "Ronda 3: tres tríos (mínimo 9 cartas)."),
        ("b", "Ronda 4: “Rommy en mano”, con dos tríos y una seguidilla (9 cartas). Se baja todo de una vez, sin descarte final."),
    ]),
    ("Roles del juego", [
        ("p", "Mano: es el jugador principal y se identifica por sacar la carta de mayor puntaje."),
        ("p", "Porra: es el jugador ubicado a la izquierda del Mano y se encarga de repartir las cartas."),
    ]),
    ("Antes de empezar", [
        ("p", "Cada jugador toma una carta al azar del mazo para definir su rol según el mayor "
              "puntaje. A medida que terminan las rondas, los roles van cambiando en sentido "
              "antihorario."),
    ]),
    ("Comodines", [
        ("p", "Trío: se arman con un mínimo de tres cartas del mismo valor, sin importar el palo. "
              "Por ejemplo, tres reyes, tres ases o tres 6. Se permite como máximo un mono por trío, "
              "y siempre debe haber al menos dos cartas naturales del mismo número, con el mono "
              "intercalado. No vale un trío de puros monos."),
        ("p", "Seguidilla: también llamada escalera, se arma con un mínimo de cuatro cartas "
              "consecutivas del mismo palo. Por ejemplo, 3, 4, 5 y 6 de picas; A, 2, 3 y 4 de "
              "corazones; o J, Q, K y A de diamantes (el As puede ir al principio o al final). Solo se "
              "permite un mono por cada cuatro cartas: uno en seguidillas de 4 a 7 cartas y hasta dos "
              "en las de 8 a 11. Cuando hay dos monos no pueden ir pegados: debe quedar al menos una "
              "carta natural entre ellos (por ejemplo, mono–carta–mono). Tampoco se coloca un mono "
              "antes del As ni fuera de los límites de la secuencia."),
    ]),
    ("Valor de las cartas", [
        ("p", "Al final de cada ronda se suman los puntos de las cartas que quedaron en la mano:"),
        ("b", "Del 2 al 9: 5 puntos."),
        ("b", "10, J, Q, K: 10 puntos."),
        ("b", "As: 15 puntos."),
        ("b", "Joker (mono): 25 puntos."),
    ]),
    ("Iniciando la partida de Rommy 500", [
        ("p", "La cantidad de mazos con jokers depende del número de jugadores (hasta 11): tres mazos "
              "para 3 jugadores, cuatro para 4 a 6, cinco para 7 a 9 y seis para 10 u 11. Quien "
              "reparte entrega 10 cartas a cada jugador, deja el mazo y voltea la primera carta del "
              "descarte. Si esa carta es un joker, se la queda el jugador con el primer turno, que es "
              "el que está a la derecha del repartidor."),
        ("p", "En cada turno siempre se toma una carta y se descarta otra. Se puede descartar la misma "
              "carta que se tomó del mazo si conviene, pero no se puede descartar en ese turno la "
              "carta exacta que se acaba de levantar del descarte."),
        ("p", "El jugador puede tomar del mazo o la carta que descartó el jugador a su izquierda, si "
              "le sirve. Al tomar una y descartar otra, termina el turno."),
        ("p", "También se puede comprar una carta: si alguien quiere una carta que descartó otro "
              "jugador fuera de su turno, puede pedir permiso a quienes juegan antes que él. Si se la "
              "dan, además de esa carta toma una de castigo del mazo, así que suma dos cartas a la "
              "mano (por ejemplo, pasa de 10 a 12)."),
        ("p", "Cuando un jugador ya tiene el patrón de la ronda y es su turno, puede bajarse con esas "
              "cartas y descartar una. Conviene hacerlo, porque si otro cierra la ronda no se queda "
              "con todo ese juego en la mano sumando puntos. Esto se permite en todas las rondas "
              "menos en la última, que es “Rommy en mano”."),
        ("p", "Bajarse no termina la partida: todavía hay que salir de las cartas que quedan. En su "
              "turno, el jugador puede pegar cartas de su mano en los grupos que ya bajaron los "
              "demás. Por ejemplo, si alguien bajó un trío de 5 y otro tiene un 5, puede añadirlo. "
              "También puede completar seguidillas. Cuando se queda sin cartas, gana la ronda."),
    ]),
    ("Las rondas", [
        ("h3", "Ronda 1 – Un trío y una seguidilla"),
        ("p", "El jugador debe bajar un mínimo de 7 cartas: 3 del mismo valor (trío) más 4 "
              "consecutivas del mismo palo (seguidilla)."),
        ("tip", "Prioriza armar primero la seguidilla, ya que tiene menos flexibilidad de cartas "
                "que un trío."),
        ("h3", "Ronda 2 – Dos seguidillas"),
        ("p", "El jugador debe bajar un mínimo de 8 cartas divididas en dos escaleras del mismo palo "
              "(pueden ser incluso del mismo palo si no son consecutivas entre sí)."),
        ("tip", "Evita comprar cartas fuera de turno a menos que cierren inmediatamente una de tus "
                "escaleras, para no acumular puntos de castigo."),
        ("h3", "Ronda 3 – Tres tríos"),
        ("p", "El jugador debe bajar un mínimo de 9 cartas agrupadas en tres tríos."),
        ("tip", "Es la ronda más rápida; baja tus combinaciones apenas las tengas para poder pegar "
                "tus cartas sobrantes en los tríos de los demás."),
        ("h3", "Ronda 4 – Rommy 500"),
        ("p", "El objetivo son dos tríos y una seguidilla (9 cartas). En esta ronda no está permitido "
              "bajarse por partes ni realizar un descarte final; la carta que se roba debe completar "
              "las 9 cartas para cerrar la mano de una sola vez."),
        ("tip", "Descarta tus Ases y figuras si notas que otro jugador está cerca de cerrar."),
    ]),
    ("Eliminación y fase final", [
        ("p", "Los jugadores que alcancen o superen los 500 puntos acumulados quedan eliminados de la "
              "partida. Si se completan las cuatro rondas reglamentarias y aún quedan más de dos "
              "jugadores por debajo de ese límite, el ciclo de rondas se repite."),
        ("p", "En el momento en que queden únicamente dos jugadores con menos de 500 puntos en mesa, se "
              "activa la fase final: a partir de ese instante, todas las rondas siguientes se jugarán "
              "bajo la modalidad “Rommy en mano” (dos tríos y una seguidilla, bajando todas las cartas "
              "de golpe sin descarte final), hasta que uno de los dos supere los 500 puntos y se defina "
              "al ganador."),
    ]),
]

# ---------------------------------------------------------------- PDF
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import cm
from reportlab.lib import colors
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.enums import TA_CENTER, TA_JUSTIFY
from reportlab.platypus import (SimpleDocTemplate, Paragraph, Spacer, PageBreak,
                                Table, TableStyle, HRFlowable)

VERDE = colors.HexColor("#1f4d3a")
GRIS = colors.HexColor("#444444")

st_uni = ParagraphStyle("uni", fontName="Helvetica-Bold", fontSize=9.5, leading=13,
                        alignment=TA_CENTER, textColor=GRIS, spaceAfter=2)
st_title = ParagraphStyle("title", fontName="Helvetica-Bold", fontSize=38, leading=44,
                          alignment=TA_CENTER, textColor=VERDE, spaceBefore=10)
st_sub = ParagraphStyle("sub", fontName="Helvetica", fontSize=15, leading=20,
                        alignment=TA_CENTER, textColor=GRIS, spaceAfter=6)
st_body = ParagraphStyle("body", fontName="Helvetica", fontSize=10.5, leading=15.5,
                         alignment=TA_JUSTIFY, spaceAfter=7)
st_h = ParagraphStyle("h", fontName="Helvetica-Bold", fontSize=14, leading=18,
                      textColor=VERDE, spaceBefore=16, spaceAfter=6)
st_h3 = ParagraphStyle("h3", fontName="Helvetica-Bold", fontSize=11.5, leading=15,
                       textColor=GRIS, spaceBefore=10, spaceAfter=4)
st_tip = ParagraphStyle("tip", fontName="Helvetica-Oblique", fontSize=10, leading=14,
                        textColor=VERDE, leftIndent=12, spaceBefore=2, spaceAfter=9)
st_bullet = ParagraphStyle("bul", parent=st_body, leftIndent=14, bulletIndent=4,
                           spaceAfter=3, alignment=TA_JUSTIFY)
st_center = ParagraphStyle("center", parent=st_body, alignment=TA_CENTER)
st_small = ParagraphStyle("small", fontName="Helvetica", fontSize=9, leading=12,
                          alignment=TA_CENTER, textColor=colors.HexColor("#777777"))


def pie(canvas, doc):
    canvas.saveState()
    canvas.setFont("Helvetica", 8.5)
    canvas.setFillColor(colors.HexColor("#888888"))
    canvas.drawRightString(A4[0] - 2.2 * cm, 1.4 * cm, "Rommy 500 · Reglas del juego")
    canvas.drawString(2.2 * cm, 1.4 * cm, "Página %d" % doc.page)
    canvas.restoreState()


def construir_pdf(ruta):
    doc = SimpleDocTemplate(ruta, pagesize=A4, leftMargin=2.2 * cm, rightMargin=2.2 * cm,
                            topMargin=2.2 * cm, bottomMargin=2.2 * cm,
                            title="Rommy 500 - Reglas del juego", author="Equipo Rommy 500")
    h = []
    # Portada
    h.append(Spacer(1, 2.2 * cm))
    for linea in UNIVERSIDAD:
        h.append(Paragraph(linea, st_uni))
    h.append(Spacer(1, 2.4 * cm))
    h.append(Paragraph("ROMMY 500", st_title))
    h.append(Paragraph("Reglas del juego", st_sub))
    h.append(Spacer(1, 0.6 * cm))
    h.append(HRFlowable(width="55%", thickness=1, color=VERDE, hAlign="CENTER"))
    h.append(Spacer(1, 1.6 * cm))
    h.append(Paragraph("Presentación", ParagraphStyle(
        "ph", parent=st_body, fontName="Helvetica-Bold", fontSize=11.5, alignment=TA_CENTER)))
    h.append(Paragraph(PRESENTACION, ParagraphStyle("pc", parent=st_body, leftIndent=30, rightIndent=30)))
    h.append(Spacer(1, 2.6 * cm))
    h.append(Paragraph("Versión 1.0 · Noviembre de 2026", st_center))
    h.append(Paragraph("Cátedra de Programación III · Ingeniería en Informática", st_small))
    h.append(PageBreak())

    # Integrantes
    h.append(Paragraph("Integrantes del equipo", st_h))
    h.append(Spacer(1, 0.3 * cm))
    datos = [["N°", "Nombre y apellido", "Cédula"]]
    for i, (nombre, cedula) in enumerate(INTEGRANTES, 1):
        datos.append([str(i), nombre, cedula])
    tabla = Table(datos, colWidths=[1.6 * cm, 9.2 * cm, 4.2 * cm], hAlign="CENTER")
    tabla.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), VERDE),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("FONTNAME", (0, 1), (-1, -1), "Helvetica"),
        ("FONTSIZE", (0, 0), (-1, -1), 10.5),
        ("ALIGN", (0, 0), (0, -1), "CENTER"),
        ("ALIGN", (2, 0), (2, -1), "CENTER"),
        ("TOPPADDING", (0, 0), (-1, -1), 6),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
        ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#b9b9b9")),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#f2f5f3")]),
    ]))
    h.append(tabla)
    h.append(PageBreak())

    # Contenido
    for titulo, bloques in SECCIONES:
        if titulo.startswith("Ronda"):
            h.append(PageBreak())
        h.append(Paragraph(titulo, st_h))
        for tipo, texto in bloques:
            if tipo == "p":
                h.append(Paragraph(texto, st_body))
            elif tipo == "h3":
                h.append(Paragraph(texto, st_h3))
            elif tipo == "bs":
                lead, rest = texto
                h.append(Paragraph("<b>%s:</b> %s" % (lead, rest), st_bullet, bulletText="•"))
            elif tipo == "tip":
                h.append(Paragraph("<b>Tip:</b> <i>%s</i>" % texto, st_tip))
            else:
                h.append(Paragraph(texto, st_bullet, bulletText="•"))

    doc.build(h, onFirstPage=lambda c, d: None, onLaterPages=pie)


# ---------------------------------------------------------------- DOCX
from docx import Document
from docx.shared import Pt, Cm, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_BREAK
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.oxml.ns import qn
from docx.oxml import OxmlElement

VERDE_RGB = RGBColor(0x1F, 0x4D, 0x3A)
GRIS_RGB = RGBColor(0x44, 0x44, 0x44)


def shade(cell, hexcolor):
    tcPr = cell._tc.get_or_add_tcPr()
    shd = OxmlElement("w:shd")
    shd.set(qn("w:val"), "clear")
    shd.set(qn("w:color"), "auto")
    shd.set(qn("w:fill"), hexcolor)
    tcPr.append(shd)


def construir_docx(ruta):
    doc = Document()
    sec = doc.sections[0]
    sec.top_margin = Cm(2.2)
    sec.bottom_margin = Cm(2.2)
    sec.left_margin = Cm(2.4)
    sec.right_margin = Cm(2.4)

    normal = doc.styles["Normal"]
    normal.font.name = "Georgia"
    normal.font.size = Pt(11)
    normal.element.rPr.rFonts.set(qn("w:eastAsia"), "Georgia")

    def par(texto, size=11, bold=False, color=None, align=WD_ALIGN_PARAGRAPH.JUSTIFY,
            space_after=8, italic=False):
        p = doc.add_paragraph()
        p.alignment = align
        p.paragraph_format.space_after = Pt(space_after)
        r = p.add_run(texto)
        r.font.size = Pt(size)
        r.bold = bold
        r.italic = italic
        if color is not None:
            r.font.color.rgb = color
        return p

    # Portada
    for i in range(2):
        doc.add_paragraph()
    for linea in UNIVERSIDAD:
        par(linea, size=9.5, bold=True, color=GRIS_RGB, align=WD_ALIGN_PARAGRAPH.CENTER, space_after=3)
    for _ in range(4):
        doc.add_paragraph()
    par("ROMMY 500", size=36, bold=True, color=VERDE_RGB, align=WD_ALIGN_PARAGRAPH.CENTER, space_after=2)
    par("Reglas del juego", size=15, color=GRIS_RGB, align=WD_ALIGN_PARAGRAPH.CENTER, space_after=18)
    par("Presentación", size=11.5, bold=True, align=WD_ALIGN_PARAGRAPH.CENTER, space_after=8)
    p = par(PRESENTACION)
    p.paragraph_format.left_indent = Cm(1.5)
    p.paragraph_format.right_indent = Cm(1.5)
    for _ in range(6):
        doc.add_paragraph()
    par("Versión 1.0 · Noviembre de 2026", align=WD_ALIGN_PARAGRAPH.CENTER, space_after=3)
    par("Cátedra de Programación III · Ingeniería en Informática", size=9,
        color=GRIS_RGB, align=WD_ALIGN_PARAGRAPH.CENTER)

    doc.add_page_break()

    # Integrantes
    par("Integrantes del equipo", size=15, bold=True, color=VERDE_RGB,
        align=WD_ALIGN_PARAGRAPH.LEFT, space_after=10)
    tabla = doc.add_table(rows=1, cols=3)
    tabla.style = "Table Grid"
    tabla.alignment = WD_TABLE_ALIGNMENT.CENTER
    encabezados = ["N°", "Nombre y apellido", "Cédula"]
    for i, txt in enumerate(encabezados):
        c = tabla.rows[0].cells[i]
        c.text = ""
        r = c.paragraphs[0].add_run(txt)
        r.bold = True
        r.font.size = Pt(10.5)
        r.font.color.rgb = RGBColor(0xFF, 0xFF, 0xFF)
        c.paragraphs[0].alignment = WD_ALIGN_PARAGRAPH.CENTER
        shade(c, "1F4D3A")
    for n, (nombre, cedula) in enumerate(INTEGRANTES, 1):
        fila = tabla.add_row().cells
        for i, txt in enumerate([str(n), nombre, cedula]):
            fila[i].text = ""
            r = fila[i].paragraphs[0].add_run(txt)
            r.font.size = Pt(10.5)
            fila[i].paragraphs[0].alignment = WD_ALIGN_PARAGRAPH.CENTER if i != 1 else WD_ALIGN_PARAGRAPH.LEFT
    for fila in tabla.rows:
        fila.cells[0].width = Cm(1.4)
        fila.cells[1].width = Cm(9.4)
        fila.cells[2].width = Cm(4.2)

    doc.add_page_break()

    # Contenido
    for titulo, bloques in SECCIONES:
        if titulo.startswith("Ronda"):
            doc.add_page_break()
        par(titulo, size=14, bold=True, color=VERDE_RGB,
            align=WD_ALIGN_PARAGRAPH.LEFT, space_after=6)
        for tipo, texto in bloques:
            if tipo == "p":
                par(texto)
            elif tipo == "h3":
                par(texto, size=11.5, bold=True, color=GRIS_RGB,
                    align=WD_ALIGN_PARAGRAPH.LEFT, space_after=4)
            elif tipo == "bs":
                lead, rest = texto
                p = doc.add_paragraph(style="List Bullet")
                p.paragraph_format.space_after = Pt(4)
                r1 = p.add_run(lead + ": ")
                r1.bold = True
                r1.font.size = Pt(11)
                r2 = p.add_run(rest)
                r2.font.size = Pt(11)
            elif tipo == "tip":
                p = doc.add_paragraph()
                p.paragraph_format.left_indent = Cm(0.6)
                p.paragraph_format.space_after = Pt(8)
                r1 = p.add_run("Tip: ")
                r1.bold = True
                r1.italic = True
                r1.font.size = Pt(10.5)
                r1.font.color.rgb = VERDE_RGB
                r2 = p.add_run(texto)
                r2.italic = True
                r2.font.size = Pt(10.5)
                r2.font.color.rgb = VERDE_RGB
            else:
                p = doc.add_paragraph(style="List Bullet")
                p.paragraph_format.space_after = Pt(4)
                r = p.add_run(texto)
                r.font.size = Pt(11)

    doc.save(ruta)


if __name__ == "__main__":
    pdf = r"C:\Users\PC\Desktop\Rommy 500 - Reglas.pdf"
    docx = r"C:\Users\PC\Desktop\Rommy 500 - Reglas.docx"
    construir_pdf(pdf)
    construir_docx(docx)
    print("OK")
    print(pdf)
    print(docx)
