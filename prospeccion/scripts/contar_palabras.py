#!/usr/bin/env python3
"""Revisa un borrador: palabras del correo (del saludo al número de WhatsApp, sin URL),
PENDIENTES, línea de baja, palabras que no deben ir (técnicas u ofensivas) y viñetas que se
repiten con otros borradores (si dos correos dicen lo mismo, alguno no está personalizado).

Uso: python3 scripts/contar_palabras.py borradores/2026-12-07_empresa.md [más archivos…]
"""
import re
import sys

PROHIBIDAS = ["horrible", "abandonado", "mala impresión", "pésimo", "feo", "desastre", "perdiendo clientes",
              "soluciones integrales", "transformación digital", "potenciar", "líder",
              # técnicas (decisión de Daniel 2026-12-18: el cliente no tiene por qué saberlas)
              "viewport", "jquery", "ssl", "cms", "responsive", "certificado", "https", "http", "plugin", "plugins",
              "h1", "alt", "texto alternativo", "metadatos", "meta descripción", "sitemap", "mapa del sitio",
              "datos estructurados", "indexar", "indexa", "servidor", "código", "px", "doctype", "html"]
BAJA = 'Si no desean recibir más comunicaciones comerciales, pueden responder indicando "No".'


def revisar(ruta):
    t = open(ruta, encoding="utf-8").read()
    m = re.search(r"^## Correo\n([\s\S]*?)(?=^## |\Z)", t, re.M)
    if not m:
        return f"{ruta}: sin sección ## Correo"
    correo = m.group(1)
    cuerpo = correo.split("+56 9 4006 8228")[0]
    sin_url = re.sub(r"https?://\S+", "", cuerpo)
    n = len(re.findall(r"[\wáéíóúñü©]+(?:[.\-][\wáéíóúñü]+)*", sin_url, re.I))
    avisos = []
    if not 110 <= n <= 190:
        avisos.append(f"{n} palabras (objetivo 110–190)")
    if "Daniel Guzmán" not in correo:
        avisos.append("falta la firma (Daniel Guzmán)")
    if BAJA not in correo:
        avisos.append("falta la línea de baja exacta")
    pend = re.findall(r"\[PENDIENTE[^\]]*\]", t)
    if pend:
        avisos.append(f"{len(pend)} PENDIENTE(s): {', '.join(sorted(set(pend)))}")
    malas = [p for p in PROHIBIDAS if re.search(rf"\b{re.escape(p)}\b", re.sub(r"https?://\S+", "", cuerpo), re.I)]
    if malas:
        avisos.append(f"palabras a evitar: {', '.join(malas)}")
    vinetas = VINETAS.get(ruta, set())
    repetidas = [(v, otro) for otro, vs in VINETAS.items() if otro != ruta for v in vinetas & vs]
    if repetidas:
        avisos.append("viñeta igual a otro borrador: " + "; ".join(f"«{v[:60]}…» ({o})" for v, o in repetidas[:3]))
    return f"{ruta}: {n} palabras" + ("" if not avisos else " · ⚠ " + " · ".join(avisos))


def vinetas_de(ruta):
    """Viñetas normalizadas, sin la etiqueta ni números, para comparar entre borradores."""
    t = open(ruta, encoding="utf-8").read()
    out = set()
    for v in re.findall(r"^\* [^:]+:\s*(.+)$", t, re.M):
        v = re.sub(r"\d+([.,]\d+)?", "N", v.lower())
        v = re.sub(r"\s+", " ", re.sub(r"https?://\S+|[^\w\s]", "", v)).strip()
        if len(v) > 25:
            out.add(v)
    return out


VINETAS = {}


if __name__ == "__main__":
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    import glob
    import os
    # Compara con los borradores de la carpeta (además de los indicados).
    carpeta = os.path.dirname(sys.argv[1]) or "."
    for r in {os.path.normpath(x) for x in sys.argv[1:] + glob.glob(os.path.join(carpeta, "*.md"))}:
        try:
            VINETAS[r] = vinetas_de(r)
        except OSError:
            pass
    for r in sys.argv[1:]:
        print(revisar(os.path.normpath(r)))
