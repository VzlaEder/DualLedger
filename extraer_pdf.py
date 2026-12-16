# -*- coding: utf-8 -*-
"""Extrae texto del PDF del manual de compras."""
import sys
sys.stdout.reconfigure(encoding='utf-8')
import pdfplumber

path = r"C:\Users\PC\Documents\MANUAL DE PROCEDIMINETO MODULO COMPRAS (1).pdf"

with pdfplumber.open(path) as pdf:
    total_pages = len(pdf.pages)
    print(f"TOTAL PAGINAS: {total_pages}")
    for i, page in enumerate(pdf.pages):
        text = page.extract_text()
        if text:
            print(f"\n{'='*60}")
            print(f"PAGINA {i+1}")
            print(f"{'='*60}")
            print(text)
        else:
            print(f"\n{'='*60}")
            print(f"PAGINA {i+1}")
            print(f"{'='*60}")
            print("[Sin texto nativo - posible imagen]")
            # Intentar extraer tablas
            tables = page.extract_tables()
            for t_idx, table in enumerate(tables):
                print(f"  Tabla {t_idx+1}:")
                for row in table:
                    print(f"    {row}")