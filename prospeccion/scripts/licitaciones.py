#!/usr/bin/env python3
"""Busca en Mercado Público (API oficial de ChileCompra) licitaciones de sitios web en todo Chile.

Dos listas:
  * DESIERTAS: licitaciones de web declaradas desiertas en los últimos N días. El organismo
    sigue necesitando el sitio: suele volver a licitar o, si no hubo ofertas, la ley le permite
    otro mecanismo (licitación privada o trato directo, según el caso). Es la oportunidad que busca Daniel.
  * ABIERTAS: licitaciones de web publicadas hoy, para postular.

Cubre todo Chile (no solo Aysén). Solo usa la API oficial; nunca agregadores.

Necesita un ticket de la API (gratis, uno por persona, se pide con Clave Única en
https://api.mercadopublico.cl/modules/IniciarSesion.aspx). Guárdalo como
MERCADOPUBLICO_TICKET=... en el .env.local de la raíz del sitio. El ticket nunca se imprime.

Sin ticket: `revisar CODIGO ...` usa la API pública OCDS de ChileCompra (no pide ticket) para
leer una licitación por su código, ver si está desierta y guardarla. No sirve para listar todo
Chile de una vez: los códigos los encuentra el agente buscando en mercadopublico.cl.

Uso:
  python3 scripts/licitaciones.py revisar 1234-56-LE26 [2345-1-L126 ...]   # sin ticket (OCDS)
  python3 scripts/licitaciones.py buscar [--dias 30] [--sin-abiertas] [--sin-detalle]
  python3 scripts/licitaciones.py ver 1234-56-LE26        # ficha completa de una licitación, en JSON
  python3 scripts/licitaciones.py resumen                 # rehace LICITACIONES.md desde data/licitaciones.json
  python3 scripts/licitaciones.py subir                   # vuelve a subir la lista al panel /panel/licitaciones

Resultados: data/licitaciones.json (copia local, se acumula entre búsquedas) y LICITACIONES.md.
Cada búsqueda también los sube al panel: https://www.tallerzur.cl/panel/licitaciones (Supabase, tabla documentos).
"""
import argparse
import json
import os
import re
import sys
import time
import unicodedata
import urllib.error
import urllib.parse
import urllib.request
from datetime import date, datetime, timedelta

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAIZ_SITIO = os.path.dirname(RAIZ)
DATOS = os.path.join(RAIZ, "data", "licitaciones.json")
RESUMEN = os.path.join(RAIZ, "LICITACIONES.md")

API = "https://api.mercadopublico.cl/servicios/v1/publico/licitaciones.json"
FICHA = "https://www.mercadopublico.cl/Procurement/Modules/RFB/DetailsAcquisition.aspx?idlicitacion={}"
OCDS = "https://api.mercadopublico.cl/APISOCDS/OCDS/tender/{}"
PAUSA = 1.2  # segundos entre consultas: la API corta las peticiones seguidas

# Frases que casi siempre son un sitio o una plataforma web.
FUERTES = [
    r"sitio(s)? web", r"pagina(s)? web", r"portal(es)? web", r"portal (institucional|municipal|de transparencia|ciudadano|de turismo|turistico)",
    r"sitio (institucional|municipal|corporativo|turistico)", r"desarrollo web", r"diseno web", r"diseno y desarrollo (de|del) (un |una )?(sitio|portal|pagina|plataforma)",
    r"plataforma web", r"aplicacion(es)? web", r"web institucional", r"web municipal", r"mantencion (del |de la |de )?(sitio|pagina|portal)",
    r"mantenimiento (del |de la |de )?(sitio|pagina|portal)", r"hosting", r"hospedaje web", r"alojamiento web", r"wordpress",
    r"landing page", r"rediseno (del |de la |de )?(sitio|pagina|portal|web)", r"e-?commerce", r"tienda (online|virtual|en linea)",
]
# "web" suelto vale menos y tiene falsos positivos (cámaras web, webinar).
DEBILES = [r"\bweb\b", r"\bportal\b", r"\bplataforma digital\b", r"\bsitio\b"]
EXCLUIR = [r"camara(s)? web", r"webcam", r"webinar", r"\bweb ?service", r"pagina de (aviso|diario)", r"sitio (eriazo|de memoria|arqueologico)",
           r"portal(es)? (de acceso|metalico|vehicular|peatonal)", r"plataforma (elevadora|de carga|hidraulica|salvaescaleras|de trabajo)"]
# UNSPSC 811121xx = servicios de internet (diseño de sitios, hosting, etc.).
CATEGORIA_WEB = "811121"

ESTADOS = {5: "publicada", 6: "cerrada", 7: "desierta", 8: "adjudicada", 18: "revocada", 19: "suspendida"}


def sin_tildes(t):
    return unicodedata.normalize("NFKD", t or "").encode("ascii", "ignore").decode().lower()


def puntaje_web(texto):
    """0 = no es web, 1 = dudoso (solo 'web' suelto), 2 = claramente web."""
    t = sin_tildes(texto)
    if any(re.search(p, t) for p in EXCLUIR) and not any(re.search(p, t) for p in FUERTES):
        return 0
    if any(re.search(p, t) for p in FUERTES):
        return 2
    if re.search(DEBILES[0], t):
        return 1
    return 0


def _ticket():
    t = os.environ.get("MERCADOPUBLICO_TICKET")
    if t:
        return t.strip()
    for nombre in (".env.local", ".env"):
        ruta = os.path.join(RAIZ_SITIO, nombre)
        if os.path.exists(ruta):
            with open(ruta, encoding="utf-8") as f:
                for linea in f:
                    k, _, v = linea.strip().partition("=")
                    if k.strip() == "MERCADOPUBLICO_TICKET" and v.strip():
                        return v.strip().strip("'\"")
    raise SystemExit(
        "ERROR: falta MERCADOPUBLICO_TICKET en el .env.local del sitio.\n"
        "Pídelo gratis con tu Clave Única en https://api.mercadopublico.cl/modules/IniciarSesion.aspx"
    )


def consultar(**params):
    params["ticket"] = _ticket()
    url = API + "?" + urllib.parse.urlencode(params)
    for intento in range(4):
        time.sleep(PAUSA * (intento + 1))
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "tallerzur-licitaciones/1.0"}), timeout=60) as r:
                datos = json.loads(r.read().decode("utf-8-sig"))
        except urllib.error.HTTPError as e:
            cuerpo = e.read().decode("utf-8", "ignore")[:300]
            if e.code in (429, 500, 502, 503) and intento < 3:
                continue
            raise SystemExit(f"ERROR {e.code} de la API: {cuerpo.replace(params['ticket'], '***')}")
        except (urllib.error.URLError, TimeoutError) as e:
            if intento < 3:
                continue
            raise SystemExit(f"ERROR de conexión con la API: {e}")
        # La API responde 200 con un mensaje cuando hay peticiones simultáneas o el ticket falla.
        if "Listado" not in datos:
            msg = str(datos.get("Mensaje") or datos)[:300]
            if "simult" in sin_tildes(msg) and intento < 3:
                continue
            raise SystemExit(f"La API respondió: {msg}")
        return datos.get("Listado") or []
    return []


def _get_json(url):
    for intento in range(4):
        time.sleep(PAUSA * (intento + 1))
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "tallerzur-licitaciones/1.0"}), timeout=60) as r:
                return json.loads(r.read().decode("utf-8-sig"))
        except urllib.error.HTTPError as e:
            if e.code == 404:
                return None
            if intento == 3:
                raise SystemExit(f"ERROR {e.code} en {url}")
        except (urllib.error.URLError, TimeoutError) as e:
            if intento == 3:
                raise SystemExit(f"ERROR de conexión con {url}: {e}")


def desde_ocds(codigo, datos):
    """Ficha a partir de la API pública OCDS (sin ticket). Usa la última versión publicada."""
    if not datos or not datos.get("releases"):
        return None
    rel = sorted(datos["releases"], key=lambda r: r.get("date") or "")[-1]
    t = rel.get("tender") or {}
    comprador = next((p for p in rel.get("parties") or [] if "buyer" in (p.get("roles") or [])), {})
    dir_ = comprador.get("address") or {}
    det = (t.get("statusDetails") or "").strip()
    n = re.match(r"(\d+)", det)
    estado = ESTADOS.get(int(n.group(1))) if n else (det or t.get("status") or "")
    items = t.get("items") or []
    categorias = sorted({str((i.get("classification") or {}).get("id") or "") for i in items} - {""})
    texto = " ".join([t.get("title") or "", t.get("description") or ""] + [i.get("description") or "" for i in items])
    nivel = 2 if any(c.startswith(CATEGORIA_WEB) for c in categorias) else puntaje_web(texto)
    ofertas = (rel.get("bids") or {}).get("details")
    valor = (t.get("value") or {})
    return {
        "codigo": codigo,
        "nombre": (t.get("title") or "").strip(),
        "estado": estado,
        "web": nivel,
        "organismo": (t.get("procuringEntity") or {}).get("name") or comprador.get("name", ""),
        "unidad": comprador.get("name", ""),
        "comuna": dir_.get("locality", ""),
        "region": (dir_.get("region") or "").strip(),
        "tipo": t.get("procurementMethodDetails", ""),
        "monto_estimado": valor.get("amount"),
        "moneda": valor.get("currency", ""),
        "publicada": _fecha((t.get("tenderPeriod") or {}).get("startDate")),
        "cierre": _fecha((t.get("tenderPeriod") or {}).get("endDate")),
        "fecha_estado": _fecha(rel.get("date")) if estado == "desierta" else "",
        "oferentes": len(ofertas) if isinstance(ofertas, list) else None,
        "acta": "",
        "contacto": "",
        "descripcion": re.sub(r"\s+", " ", t.get("description") or "")[:600],
        "categorias": categorias,
        "ficha": FICHA.format(urllib.parse.quote(codigo)),
        "fuente": "ocds",
    }


def revisar(codigos):
    datos = leer_datos()
    hoy = date.today().isoformat()
    for codigo in codigos:
        ficha = desde_ocds(codigo, _get_json(OCDS.format(urllib.parse.quote(codigo))))
        if not ficha:
            print(f"{codigo}: no aparece en la API pública", file=sys.stderr)
            continue
        previo = datos["licitaciones"].get(codigo) or {}
        ficha["visto"] = previo.get("visto") or hoy
        ficha["nota"] = previo.get("nota", "")
        datos["licitaciones"][codigo] = ficha
        print(f"{codigo}: {ficha['estado']} · {'web' if ficha['web'] else 'NO parece web'} · {ficha['nombre'][:70]} · {ficha['organismo']} · {ficha['region']}")
    marcar_relicitadas(datos["licitaciones"])
    datos["actualizado"] = datetime.now().isoformat(timespec="minutes")
    guardar_datos(datos)
    escribir_resumen(datos)


def _fecha(v):
    return (v or "")[:10]


def resumir(det, base):
    """Ficha compacta a partir del detalle de la API (o del listado si no hay detalle)."""
    comprador = det.get("Comprador") or {}
    fechas = det.get("Fechas") or {}
    adj = det.get("Adjudicacion") or {}
    items = ((det.get("Items") or {}).get("Listado")) or []
    categorias = sorted({str(i.get("CodigoCategoria") or i.get("CodigoProducto") or "") for i in items} - {""})
    texto = " ".join([det.get("Nombre") or "", det.get("Descripcion") or ""] + [f"{i.get('NombreProducto','')} {i.get('Descripcion','')}" for i in items])
    nivel = puntaje_web(texto)
    if any(str(c).startswith(CATEGORIA_WEB) for c in categorias):
        nivel = 2
    codigo = det.get("CodigoExterno") or base.get("CodigoExterno")
    return {
        "codigo": codigo,
        "nombre": (det.get("Nombre") or base.get("Nombre") or "").strip(),
        "estado": ESTADOS.get(det.get("CodigoEstado") or base.get("CodigoEstado"), det.get("Estado") or ""),
        "web": nivel,
        "organismo": comprador.get("NombreOrganismo", ""),
        "unidad": comprador.get("NombreUnidad", ""),
        "comuna": comprador.get("ComunaUnidad", ""),
        "region": (comprador.get("RegionUnidad") or "").strip(),
        "tipo": det.get("Tipo", ""),
        "monto_estimado": det.get("MontoEstimado"),
        "moneda": det.get("Moneda", ""),
        "publicada": _fecha(fechas.get("FechaPublicacion")),
        "cierre": _fecha(fechas.get("FechaCierre") or det.get("FechaCierre") or base.get("FechaCierre")),
        "fecha_estado": _fecha(fechas.get("FechaAdjudicacion")),
        "oferentes": adj.get("NumeroOferentes"),
        "acta": adj.get("UrlActa") or "",
        "contacto": det.get("EmailResponsableContrato") or "",
        "descripcion": re.sub(r"\s+", " ", det.get("Descripcion") or "")[:600],
        "categorias": categorias,
        "ficha": FICHA.format(urllib.parse.quote(codigo or "")),
    }


def leer_datos():
    if os.path.exists(DATOS):
        with open(DATOS, encoding="utf-8") as f:
            return json.load(f)
    return {"actualizado": "", "licitaciones": {}}


def guardar_datos(d, subir=True):
    os.makedirs(os.path.dirname(DATOS), exist_ok=True)
    tmp = DATOS + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(d, f, ensure_ascii=False, indent=1)
    os.replace(tmp, DATOS)
    if subir:
        subir_al_panel(d)


def subir_al_panel(d):
    """Deja la lista en el panel (https://www.tallerzur.cl/panel/licitaciones), tabla documentos de Supabase."""
    try:
        sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
        import nube
        nube.guardar_documento("licitaciones.json", json.dumps(d, ensure_ascii=False))
        print("Subido al panel: https://www.tallerzur.cl/panel/licitaciones", file=sys.stderr)
    except SystemExit as e:  # nube.py sale con SystemExit si faltan claves o Supabase falla
        print(f"AVISO: no se pudo subir al panel ({e}). Queda solo en {DATOS}", file=sys.stderr)


def buscar(dias, abiertas=True, detalle=True):
    datos = leer_datos()
    vistos = datos["licitaciones"]
    candidatos = {}  # codigo -> (fila del listado, origen)

    hoy = date.today()
    print(f"Desiertas de los últimos {dias} días…", file=sys.stderr)
    for n in range(dias):
        dia = hoy - timedelta(days=n)
        for fila in consultar(fecha=dia.strftime("%d%m%Y"), estado="desierta"):
            if puntaje_web(fila.get("Nombre")) > 0:
                candidatos[fila["CodigoExterno"]] = (fila, "desierta", dia.isoformat())
    if abiertas:
        print("Abiertas hoy…", file=sys.stderr)
        for fila in consultar(estado="activas"):
            if puntaje_web(fila.get("Nombre")) > 0:
                candidatos.setdefault(fila["CodigoExterno"], (fila, "abierta", hoy.isoformat()))

    print(f"{len(candidatos)} candidatas por el nombre; revisando el detalle…", file=sys.stderr)
    nuevas = 0
    for codigo, (fila, origen, dia) in candidatos.items():
        previo = vistos.get(codigo)
        if detalle and not (previo and previo.get("estado") == ESTADOS.get(fila.get("CodigoEstado"))):
            det = consultar(codigo=codigo)
            ficha = resumir(det[0] if det else fila, fila)
        elif previo:
            ficha = previo
        else:
            ficha = resumir(fila, fila)
        if origen == "desierta":
            ficha["estado"] = "desierta"
            ficha["fecha_estado"] = ficha.get("fecha_estado") or dia
        if ficha["web"] == 0:
            continue
        ficha["visto"] = (previo or {}).get("visto") or hoy.isoformat()
        ficha["nota"] = (previo or {}).get("nota", "")
        nuevas += previo is None
        vistos[codigo] = ficha

    marcar_relicitadas(vistos)
    datos["actualizado"] = datetime.now().isoformat(timespec="minutes")
    guardar_datos(datos)
    escribir_resumen(datos)
    print(f"Listo: {nuevas} nuevas, {len(vistos)} en total. Ver {os.path.relpath(RESUMEN)}", file=sys.stderr)


def _clave(nombre):
    palabras = [p for p in re.findall(r"[a-z]{4,}", sin_tildes(nombre)) if p not in {"para", "servicio", "servicios", "contratacion", "adquisicion", "licitacion", "publica"}]
    return set(palabras)


def marcar_relicitadas(vistos):
    """Si el mismo organismo tiene una abierta con nombre parecido a una desierta, es probable que la esté volviendo a licitar."""
    abiertas = [v for v in vistos.values() if v["estado"] == "publicada"]
    for d in vistos.values():
        d.pop("relicitada", None)
        if d["estado"] != "desierta":
            continue
        for a in abiertas:
            if a["organismo"] and a["organismo"] == d["organismo"]:
                k1, k2 = _clave(d["nombre"]), _clave(a["nombre"])
                if k1 and len(k1 & k2) / len(k1 | k2) >= 0.4:
                    d["relicitada"] = a["codigo"]


def _monto(f):
    m = f.get("monto_estimado")
    if not m:
        return "s/i"
    try:
        return f"${int(float(m)):,}".replace(",", ".") + ("" if f.get("moneda") in ("", "CLP") else f" {f['moneda']}")
    except (TypeError, ValueError):
        return str(m)


def _oferentes(f):
    o = f.get("oferentes")
    if o in (None, ""):
        return "s/i"
    return "ninguna oferta" if int(o) == 0 else f"{o} oferta(s), ninguna aceptada"


def escribir_resumen(datos):
    filas = list(datos["licitaciones"].values())
    hoy = date.today().isoformat()
    desiertas = [f for f in filas if f["estado"] == "desierta"]
    desiertas.sort(key=lambda f: (f["web"], f.get("fecha_estado") or ""), reverse=True)
    abiertas = sorted([f for f in filas if f["estado"] == "publicada" and (f.get("cierre") or "9") >= hoy], key=lambda f: (-f["web"], f.get("cierre") or ""))

    l = [f"# Licitaciones web en Mercado Público (todo Chile)", "",
         f"Actualizado: {datos.get('actualizado','')}. Fuente: API oficial de ChileCompra. "
         "«Seguro» = el nombre, la descripción o la categoría dicen que es web; «revisar» = solo dice «web» suelto.", "",
         f"## Desiertas ({len(desiertas)})", "",
         "El organismo no compró y sigue necesitando el sitio. Si no hubo ofertas puede volver a licitar o comprar por otra vía que permita la ley; "
         "si hubo ofertas, ver en el acta por qué se rechazaron (suele ser papeleo o precio). "
         "**Si ya la está volviendo a licitar, no se le escribe: se postula.**", ""]
    for f in desiertas:
        l += _bloque(f, desierta=True)
    l += [f"## Abiertas para postular ({len(abiertas)})", "", "Mientras está abierta, cualquier pregunta va por el foro de la ficha, nunca por correo.", ""]
    for f in abiertas:
        l += _bloque(f, desierta=False)
    with open(RESUMEN, "w", encoding="utf-8") as fh:
        fh.write("\n".join(l) + "\n")


def _bloque(f, desierta):
    lugar = ", ".join(x for x in [f.get("comuna"), f.get("region")] if x) or "s/i"
    l = [f"### {f['nombre']}", "",
         f"- **{f['codigo']}** · {'seguro' if f['web'] == 2 else 'revisar'} · {f.get('organismo') or 's/i'} · {lugar}",
         f"- Monto estimado: {_monto(f)} · tipo {f.get('tipo') or 's/i'}"]
    if desierta:
        l.append(f"- Desierta: {f.get('fecha_estado') or 's/i'} · {_oferentes(f)}" + (f" · [acta]({f['acta']})" if f.get("acta") else ""))
        if f.get("relicitada"):
            l.append(f"- ⚠️ Parece re-licitada como **{f['relicitada']}** ({FICHA.format(f['relicitada'])}): postular, no escribir.")
    else:
        l.append(f"- Cierra: {f.get('cierre') or 's/i'}")
    if f.get("contacto"):
        l.append(f"- Responsable del contrato: {f['contacto']}")
    if f.get("nota"):
        l.append(f"- Nota: {f['nota']}")
    l += [f"- Ficha: {f['ficha']}", ""]
    if f.get("descripcion"):
        l += [f"> {f['descripcion'][:300]}", ""]
    return l


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = p.add_subparsers(dest="cmd", required=True)
    b = sub.add_parser("buscar")
    b.add_argument("--dias", type=int, default=30)
    b.add_argument("--sin-abiertas", action="store_true")
    b.add_argument("--sin-detalle", action="store_true")
    v = sub.add_parser("ver")
    v.add_argument("codigo")
    n = sub.add_parser("nota")
    n.add_argument("codigo")
    n.add_argument("texto")
    r = sub.add_parser("revisar")
    r.add_argument("codigos", nargs="+")
    sub.add_parser("resumen")
    sub.add_parser("subir")
    a = p.parse_args()
    if a.cmd == "buscar":
        buscar(a.dias, abiertas=not a.sin_abiertas, detalle=not a.sin_detalle)
    elif a.cmd == "revisar":
        revisar(a.codigos)
    elif a.cmd == "ver":
        print(json.dumps(consultar(codigo=a.codigo), ensure_ascii=False, indent=1))
    elif a.cmd == "nota":
        d = leer_datos()
        if a.codigo not in d["licitaciones"]:
            raise SystemExit(f"No está en {DATOS}")
        d["licitaciones"][a.codigo]["nota"] = a.texto
        guardar_datos(d)
        escribir_resumen(d)
    elif a.cmd == "subir":
        subir_al_panel(leer_datos())
    else:
        escribir_resumen(leer_datos())


if __name__ == "__main__":
    main()
