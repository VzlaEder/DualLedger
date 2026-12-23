# -*- coding: utf-8 -*-
"""
Repara texto 'mojibake': UTF-8 que fue leído como cp1252 y vuelto a
guardar (ej. 'ExtraÃ­dos' -> 'Extraídos', 'sesiÃ³n' -> 'sesión').

Solo toca las secuencias no-ASCII que se pueden re-decodificar con
seguridad; el resto del archivo queda intacto y se escribe en UTF-8
sin BOM.
"""
import re
import sys
from pathlib import Path

RAIZ = Path(sys.argv[1] if len(sys.argv) > 1 else "src")
PATRONES = ["*.vue", "*.js", "*.mjs"]


def reparar(texto: str) -> str:
    def fix(m):
        s = m.group(0)
        if "Ã" not in s and "Â" not in s:
            return s
        try:
            return s.encode("cp1252").decode("utf-8")
        except (UnicodeEncodeError, UnicodeDecodeError):
            return s

    return re.sub(r"[^\x00-\x7f]+", fix, texto)


def main():
    archivos = sorted({p for pat in PATRONES for p in RAIZ.rglob(pat)})
    tocados = 0
    for p in archivos:
        try:
            original = p.read_text(encoding="utf-8")
        except UnicodeDecodeError:
            print("SALTADO (no es UTF-8):", p)
            continue
        nuevo = reparar(original)
        if nuevo != original:
            p.write_text(nuevo, encoding="utf-8", newline="")
            cambios = sum(
                1 for a, b in zip(original.splitlines(), nuevo.splitlines()) if a != b
            )
            print(f"reparado: {p} ({cambios} linea(s))")
            tocados += 1
    print(f"\n{tocados} archivo(s) reparados de {len(archivos)}")


if __name__ == "__main__":
    main()
