#!/usr/bin/env python3
"""Revisa un borrador: palabras del correo (del saludo al número de WhatsApp, sin URL),
PENDIENTES, línea de baja y palabras que no deben ir.

Uso: python3 scripts/contar_palabras.py borradores/2026-12-07_empresa.md [más archivos…]
"""
import re
import sys

PROHIBIDAS = ["horrible", "abandonado", "mala impresión", "pésimo", "feo", "desastre", "perdiendo clientes",
              "soluciones integrales", "transformación digital", "potenciar", "líder", "viewport", "jquery", "ssl", "cms", "responsive"]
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
    malas = [p for p in PROHIBIDAS if re.search(rf"\b{re.escape(p)}\b", cuerpo, re.I)]
    if malas:
        avisos.append(f"palabras a evitar: {', '.join(malas)}")
    return f"{ruta}: {n} palabras" + ("" if not avisos else " · ⚠ " + " · ".join(avisos))


if __name__ == "__main__":
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    for r in sys.argv[1:]:
        print(revisar(r))
