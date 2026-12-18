#!/usr/bin/env python3
"""Revisión técnica puntual de UN sitio web (para el auditor y para ti desde la terminal).

Uso:
  python3 scripts/auditar.py https://www.ejemplo.cl            # muestra el informe
  python3 scripts/auditar.py ejemplo.cl --guardar              # además guarda data/auditorias/ejemplo.cl.json
  python3 scripts/auditar.py ejemplo.cl --json                 # salida JSON (para los agentes)
  python3 scripts/auditar.py ejemplo.cl --max-enlaces 25       # cuántos enlaces/imágenes probar (def. 30)
  python3 scripts/auditar.py ejemplo.cl --sin-celular          # salta la prueba en celular (más rápido)

Qué revisa (solo la portada y, con HEAD, sus enlaces e imágenes; nunca envía formularios):
  robots.txt · HTTPS y certificado · redirección http→https · tiempo de respuesta y peso ·
  viewport (celular) · año del © · años mencionados (temporadas) · generador/CMS y jQuery ·
  Flash, frames, <font>, <marquee>, doctype antiguo · contenido mixto · enlaces e imágenes rotos ·
  formularios (sin enviarlos) · vencimiento del dominio (.cl vía whois.nic.cl, otros vía RDAP) ·
  correos y redes publicados · visibilidad en Google (título, descripción, noindex, sitemap,
  datos estructurados, textos alternativos) · CELULAR: abre la portada en Firefox headless
  emulando un teléfono (viewport activado, user agent Android, ~490 px de ancho), mide si se
  adapta, si hay contenido más ancho que la pantalla, si el texto queda diminuto y cuánto tarda,
  y guarda una captura en data/capturas/<dominio>-celular.png (con --guardar).

Respeta robots.txt: si la portada está bloqueada para robots, no revisa nada más.
Pausa entre peticiones y un tope de enlaces: no es un rastreador.
"""
import json
import base64
import os
import shutil
import subprocess
import re
import socket
import ssl
import sys
import time
import urllib.robotparser
from datetime import date, datetime, timezone
from html import unescape
from urllib.parse import urljoin, urlparse

import requests

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DIR_AUDITORIAS = os.path.join(RAIZ, "data", "auditorias")
DIR_CAPTURAS = os.path.join(RAIZ, "data", "capturas")
PUERTO_GECKO = 4455
UA_MOVIL = "Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36"

# Cada hallazgo lleva una categoría: el redactor la usa como etiqueta en el correo ("Celular: …").
CATEGORIAS = {
    "celular": ["sin_viewport", "no_responsive", "desborde_horizontal", "texto_chico", "ancho_fijo"],
    "seguridad": ["cert_invalido", "cert_por_vencer", "sin_https", "sin_redireccion_https", "contenido_mixto",
                  "wordpress_viejo", "joomla_viejo", "jquery_viejo", "form_inseguro"],
    "funcionamiento": ["caido", "error_http", "rotos", "flash", "frames", "dominio_por_vencer", "solo_redes",
                       "form_mailto", "html_antiguo", "doctype_antiguo"],
    "contenido": ["copyright_viejo", "contenido_viejo"],
    "contacto": ["sin_whatsapp", "tel_no_clicable", "sin_mapa", "sin_reservas"],
    "idiomas": ["sin_ingles"],
    "velocidad": ["lento", "imagenes_pesadas", "lento_celular"],
    "visibilidad": ["noindex", "titulo_generico", "sin_descripcion", "sin_h1", "sin_sitemap", "sin_datos_estructurados", "sin_alt"],
}
CATEGORIA_DE = {c: cat for cat, cods in CATEGORIAS.items() for c in cods}
UA = "Mozilla/5.0 (X11; Linux x86_64) TallerZur-revision/1.0 (+https://www.tallerzur.cl)"
PAUSA = 0.4
TIMEOUT = 20
HOY = date.today()

requests.packages.urllib3.disable_warnings()  # revisamos sitios con certificado vencido a propósito


def normalizar_url(u: str) -> str:
    u = u.strip()
    if not re.match(r"^https?://", u):
        u = "https://" + u
    return u


def dominio_de(u: str) -> str:
    return urlparse(u).hostname.removeprefix("www.") if urlparse(u).hostname else ""


def hallazgo(lista, sev, codigo, texto, url=""):
    lista.append({"severidad": sev, "codigo": codigo, "categoria": CATEGORIA_DE.get(codigo, "otro"), "texto": texto, "url": url})


# ---------------------------------------------------------------- robots.txt
def permitido(url: str):
    p = urlparse(url)
    rp = urllib.robotparser.RobotFileParser()
    robots = f"{p.scheme}://{p.netloc}/robots.txt"
    try:
        r = requests.get(robots, headers={"User-Agent": UA}, timeout=TIMEOUT, verify=False)
        if r.status_code >= 400:
            return True, robots, "sin robots.txt"
        rp.parse(r.text.splitlines())
        return rp.can_fetch(UA, url), robots, "robots.txt leído"
    except requests.RequestException as e:
        return True, robots, f"robots.txt no disponible ({type(e).__name__})"


# ---------------------------------------------------------------- certificado
def certificado(host: str):
    ctx = ssl.create_default_context()
    try:
        with socket.create_connection((host, 443), timeout=TIMEOUT) as s:
            with ctx.wrap_socket(s, server_hostname=host) as ss:
                c = ss.getpeercert()
        vence = datetime.strptime(c["notAfter"], "%b %d %H:%M:%S %Y %Z").replace(tzinfo=timezone.utc)
        emisor = dict(x[0] for x in c.get("issuer", [])).get("organizationName", "")
        return {"valido": True, "vence": vence.date().isoformat(), "dias": (vence.date() - HOY).days, "emisor": emisor}
    except ssl.SSLCertVerificationError as e:
        return {"valido": False, "error": e.verify_message or str(e)}
    except (OSError, ssl.SSLError) as e:
        return {"valido": False, "error": f"{type(e).__name__}: {e}"}


# ---------------------------------------------------------------- dominio
def vencimiento_dominio(dom: str):
    """whois.nic.cl a veces corta la conexión: reintenta con pausa."""
    for intento in range(3):
        d = _vencimiento_dominio(dom)
        if "Network is unreachable" not in d.get("error", "") and "timed out" not in d.get("error", ""):
            return d
        time.sleep(3 + 3 * intento)
    return d


def _vencimiento_dominio(dom: str):
    base = ".".join(dom.split(".")[-2:])
    try:
        if base.endswith(".cl"):
            with socket.create_connection(("whois.nic.cl", 43), timeout=TIMEOUT) as s:
                s.sendall((base + "\r\n").encode())
                datos = b""
                while chunk := s.recv(4096):
                    datos += chunk
            t = datos.decode("utf-8", "ignore")
            m = re.search(r"Expiration date:\s*([\d-]+)", t) or re.search(r"Fecha de expiraci[oó]n:\s*([\d-]+)", t)
            if not m:
                return {"fuente": "whois.nic.cl", "error": "sin fecha en la respuesta"}
            f = m.group(1)[:10]
            return {"fuente": f"https://www.nic.cl/registry/Whois.do?d={base}", "vence": f,
                    "dias": (datetime.strptime(f, "%Y-%m-%d").date() - HOY).days}
        r = requests.get(f"https://rdap.org/domain/{base}", timeout=TIMEOUT, headers={"User-Agent": UA})
        if r.ok:
            for ev in r.json().get("events", []):
                if ev.get("eventAction") == "expiration":
                    f = ev["eventDate"][:10]
                    return {"fuente": f"https://rdap.org/domain/{base}", "vence": f,
                            "dias": (datetime.strptime(f, "%Y-%m-%d").date() - HOY).days}
        return {"fuente": "rdap.org", "error": f"HTTP {r.status_code}"}
    except (OSError, ValueError, requests.RequestException) as e:
        return {"error": f"{type(e).__name__}: {e}"}


# ---------------------------------------------------------------- análisis del HTML
def texto_visible(html: str) -> str:
    h = re.sub(r"<(script|style|noscript)[\s\S]*?</\1>", " ", html, flags=re.I)
    h = re.sub(r"<[^>]+>", " ", h)
    return re.sub(r"\s+", " ", unescape(h))


def analizar_html(html: str, url: str, H: list, info: dict):
    low = html.lower()
    txt = texto_visible(html)
    info["titulo"] = unescape(re.sub(r"\s+", " ", (re.search(r"<title[^>]*>([\s\S]*?)</title>", html, re.I) or [None, ""])[1])).strip()

    # Celular
    if not re.search(r'<meta[^>]+name=["\']?viewport', html, re.I):
        hallazgo(H, "alta", "sin_viewport", "No declara la etiqueta viewport: en el celular se ve como una página de escritorio en miniatura.", url)

    # Año del ©
    anios_c = []
    # Solo en lo visible: fuera de <script>, <style> y comentarios (ahí vive, por ejemplo, la licencia de animate.css).
    visible = re.sub(r"<(script|style)\b[\s\S]*?</\1>|<!--[\s\S]*?-->", " ", html, flags=re.I)
    for m in re.finditer(r"(?:©|&copy;|&#169;|copyright|derechos reservados)([^<]{0,60})", visible, re.I):
        anios_c += [int(a) for a in re.findall(r"(?:19|20)\d{2}", m.group(1))]
    if anios_c:
        info["anio_copyright"] = max(anios_c)
        if max(anios_c) < HOY.year:
            sev = "alta" if HOY.year - max(anios_c) >= 2 else "media"
            hallazgo(H, sev, "copyright_viejo", f"El pie de página dice © {max(anios_c)} (estamos en {HOY.year}): da la impresión de que nadie lo actualiza.", url)

    # Años mencionados en el texto (temporadas, precios, eventos)
    anios = sorted({int(a) for a in re.findall(r"\b(20[0-2]\d)\b", txt) if 2000 <= int(a) <= HOY.year + 1})
    info["anios_en_texto"] = anios
    temporadas = re.findall(r"temporada\s+((?:20)?\d{2}\s*[-–/]\s*(?:20)?\d{2}|20\d{2})", txt, re.I)
    if temporadas:
        info["temporadas"] = sorted(set(t.strip() for t in temporadas))
    if anios and max(anios) < HOY.year - 1:
        hallazgo(H, "media", "contenido_viejo", f"El año más reciente que aparece en el texto es {max(anios)}: puede haber fechas, precios o temporadas desactualizados.", url)

    # Tecnología
    gen = re.search(r'<meta[^>]+name=["\']generator["\'][^>]+content=["\']([^"\']+)', html, re.I) or \
        re.search(r'<meta[^>]+content=["\']([^"\']+)["\'][^>]+name=["\']generator', html, re.I)
    if gen:
        info["generador"] = gen.group(1)
        m = re.match(r"WordPress\s+(\d+)\.(\d+)", gen.group(1))
        if m and (int(m.group(1)), int(m.group(2))) < (6, 4):
            hallazgo(H, "alta", "wordpress_viejo", f"El sitio declara {gen.group(1)}: una versión antigua, sin las actualizaciones de seguridad recientes.", url)
        m = re.match(r"Joomla!?\s*(\d+)", gen.group(1))
        if m and int(m.group(1)) < 4:
            hallazgo(H, "alta", "joomla_viejo", f"El sitio declara {gen.group(1)}: una versión sin soporte.", url)
    for cms, patron in (("WordPress", "/wp-content/"), ("Wix", "wix.com"), ("Joomla", "/media/jui/"), ("Jimdo", "jimdo"),
                        ("Weebly", "weebly"), ("Blogger", "blogger.com"), ("Squarespace", "squarespace"), ("Shopify", "cdn.shopify")):
        if patron in low:
            info.setdefault("cms", cms)
    jq = re.search(r"jquery[.-]?(\d)\.(\d+)(?:\.(\d+))?(?:\.min)?\.js", low) or re.search(r"jquery\.js\?ver=(\d)\.(\d+)", low)
    if jq:
        info["jquery"] = ".".join(x for x in jq.groups() if x)
        if int(jq.group(1)) < 3:
            hallazgo(H, "media", "jquery_viejo", f"Usa jQuery {info['jquery']}, una versión antigua con fallas de seguridad conocidas.", url)
    if re.search(r"\.swf\b|shockwave-flash|<embed[^>]+flash", low):
        hallazgo(H, "alta", "flash", "Usa Flash, que ningún navegador muestra desde 2021: esa parte del sitio aparece en blanco.", url)
    if re.search(r"<frameset|<frame\s", low):
        hallazgo(H, "alta", "frames", "Está armado con frames, una técnica de los 2000 que Google indexa mal y no se adapta al celular.", url)
    if re.search(r"<font\s+(?:face|color|size)=|<marquee|<center>", low):
        hallazgo(H, "media", "html_antiguo", "Usa etiquetas HTML antiguas (<font>, <center> o <marquee>): señal de una plantilla de hace muchos años.", url)
    dt = re.search(r"<!doctype[^>]*>", html[:500], re.I)
    if dt and ("html 4" in dt.group(0).lower() or "xhtml" in dt.group(0).lower()):
        hallazgo(H, "baja", "doctype_antiguo", f"Doctype antiguo ({dt.group(0)[:60]}…).", url)
    if re.search(r"<table[^>]+width=[\"']?\d{3,}", low):
        hallazgo(H, "media", "ancho_fijo", "La página usa tablas de ancho fijo: en el celular obliga a hacer zoom o a desplazarse de lado.", url)

    # Contenido mixto
    if url.startswith("https://"):
        mixto = [m for m in re.findall(r'<(?:img|script|iframe)[^>]+src=["\'](http://[^"\']+)', html, re.I)]
        mixto += re.findall(r'<link[^>]+rel=["\']?stylesheet[^>]+href=["\'](http://[^"\']+)', html, re.I)
        if mixto:
            hallazgo(H, "media", "contenido_mixto", f"Carga {len(mixto)} recurso(s) por http:// dentro de una página https (el navegador los bloquea o marca el sitio como no seguro). Ej.: {mixto[0][:100]}", url)

    # Formularios (no se envían)
    forms = []
    for f in re.finditer(r"<form([^>]*)>([\s\S]*?)</form>", html, re.I):
        attrs = f.group(1)
        action = (re.search(r'action=["\']([^"\']*)', attrs, re.I) or [None, ""])[1]
        metodo = (re.search(r'method=["\']?(\w+)', attrs, re.I) or [None, "get"])[1].lower()
        campos = len(re.findall(r"<(?:input|textarea|select)\b", f.group(2), re.I))
        es_busqueda = 'name="s"' in f.group(2) or "search" in attrs.lower()
        forms.append({"action": action, "metodo": metodo, "campos": campos, "busqueda": es_busqueda})
        if not es_busqueda and action.lower().startswith("mailto:"):
            hallazgo(H, "media", "form_mailto", "El formulario de contacto usa mailto:, que en la mayoría de los celulares no funciona o abre otra app.", url)
        if not es_busqueda and action.startswith("http://") and url.startswith("https://"):
            hallazgo(H, "media", "form_inseguro", "El formulario envía los datos por http:// (sin cifrar).", url)
    info["formularios"] = forms

    # Visibilidad en Google
    titulo = info["titulo"].lower()
    if re.search(r'<meta[^>]+name=["\']robots["\'][^>]+noindex', html, re.I):
        hallazgo(H, "alta", "noindex", "La portada le pide a Google que no la muestre (etiqueta «noindex»): no aparece en las búsquedas.", url)
    if len(titulo) < 8 or titulo in ("home", "inicio", "index", "untitled", "mi sitio", "home page") or "just another wordpress" in titulo:
        hallazgo(H, "media", "titulo_generico", f"El título que muestra Google es «{info['titulo'] or '(vacío)'}»: no dice qué es ni dónde está el negocio.", url)
    desc = re.search(r'<meta[^>]+name=["\']description["\'][^>]+content=["\']([^"\']*)', html, re.I) or \
        re.search(r'<meta[^>]+content=["\']([^"\']*)["\'][^>]+name=["\']description', html, re.I)
    info["descripcion"] = unescape(desc.group(1)).strip() if desc else ""
    if not info["descripcion"]:
        hallazgo(H, "media", "sin_descripcion", "La portada no tiene descripción para Google: el buscador muestra un trozo de texto al azar bajo el nombre del sitio.", url)
    if not re.search(r"<h1[\s>]", html, re.I):
        hallazgo(H, "baja", "sin_h1", "La portada no tiene un título principal (h1) que le diga a Google de qué trata.", url)
    tipos = set(re.findall(r'"@type"\s*:\s*"([A-Za-z]+)"', html))
    info["datos_estructurados"] = sorted(tipos)
    if not tipos & {"LocalBusiness", "Hotel", "LodgingBusiness", "Restaurant", "TravelAgency",
                                               "Organization", "GovernmentOrganization", "Store", "BedAndBreakfast", "Campground"}:
        hallazgo(H, "baja", "sin_datos_estructurados", "No entrega a Google sus datos de negocio en formato estructurado (dirección, teléfono, horario), lo que ayuda a aparecer en el mapa.", url)
    imgs = re.findall(r"<img\b[^>]*>", html, re.I)
    sin_alt = [i for i in imgs if not re.search(r'alt=["\'][^"\']+', i, re.I)]
    if len(imgs) >= 5 and len(sin_alt) / len(imgs) > 0.5:
        hallazgo(H, "baja", "sin_alt", f"{len(sin_alt)} de {len(imgs)} imágenes de la portada no tienen texto alternativo (Google no sabe qué muestran).", url)

    # Contacto publicado y redes
    info["correos"] = sorted({c.lower() for c in re.findall(r"mailto:([\w.+-]+@[\w-]+(?:\.[\w-]+)+)", html, re.I)} |
                             {c.lower() for c in re.findall(r"\b[\w.+-]+@[\w-]+\.(?:cl|com|org|net|gob\.cl)\b", txt)})
    info["telefonos"] = sorted(set(re.findall(r"(?:\+?56\s?)?9\s?\d{4}\s?\d{4}", txt)))[:5]
    info["redes"] = sorted(set(re.findall(r"https?://(?:www\.)?(?:facebook|instagram|tripadvisor|booking)\.com/[\w./-]+", html, re.I)))[:8]
    info["whatsapp"] = bool(re.search(r"wa\.me|api\.whatsapp|whatsapp", low))
    if not info["whatsapp"]:
        hallazgo(H, "baja", "sin_whatsapp", "No tiene botón de WhatsApp, que en Aysén es la forma más común de consultar.", url)

    # Lo que vive el cliente del negocio (no técnico): ¿puede llamar, llegar, reservar, leerlo en inglés?
    info["imagenes"] = len(imgs)
    info["imagenes_sin_alt"] = len(sin_alt)
    info["tel_clicable"] = bool(re.search(r'href=["\']tel:', html, re.I))
    if info["telefonos"] and not info["tel_clicable"] and not info["whatsapp"]:
        hallazgo(H, "baja", "tel_no_clicable", f"Publica el teléfono {info['telefonos'][0]} como texto, sin enlace tel: (en el celular no se puede tocar para llamar).", url)
    info["mapa"] = bool(re.search(r"google\.[a-z.]+/maps|maps\.google|goo\.gl/maps|maps\.app\.goo\.gl|openstreetmap|mapbox", low))
    if not info["mapa"]:
        hallazgo(H, "baja", "sin_mapa", "La portada no tiene mapa ni enlace a Google Maps.", url)
    info["reservas"] = bool(re.search(r"reserv|book(ing)?\b|disponibilidad|cloudbeds|motopress|checkfront|airbnb|simplybook|sirvoy|lobbypms", low))
    if not info["reservas"]:
        hallazgo(H, "baja", "sin_reservas", "La portada no muestra un botón ni un formulario para reservar o consultar disponibilidad.", url)
    info["ingles"] = bool(re.search(r'hreflang=["\']en|href=["\'][^"\']*/en/|lang=en|>\s*(english|en)\s*<|translate\.google|gtranslate|weglot', low))
    if not info["ingles"]:
        hallazgo(H, "baja", "sin_ingles", "No tiene versión en inglés ni selector de idioma.", url)


def probar_enlaces(html: str, base: str, max_enlaces: int, H: list, info: dict, s: requests.Session):
    host = urlparse(base).hostname
    imgs = [urljoin(base, x) for x in re.findall(r'<img[^>]+src=["\']([^"\'>]+)', html, re.I) if not x.startswith("data:")]
    links = [urljoin(base, x) for x in re.findall(r'<a[^>]+href=["\']([^"\'#>]+)', html, re.I)
             if not x.startswith(("mailto:", "tel:", "javascript:", "whatsapp:"))]
    internos = [l for l in links if urlparse(l).hostname == host]
    candidatos = list(dict.fromkeys(imgs))[: max_enlaces // 2] + list(dict.fromkeys(internos))
    candidatos = list(dict.fromkeys(candidatos))[:max_enlaces]
    rotos, peso_img = [], 0
    for u in candidatos:
        time.sleep(PAUSA)
        try:
            r = s.head(u, allow_redirects=True, timeout=TIMEOUT, verify=False)
            if r.status_code in (405, 403, 501):
                r = s.get(u, allow_redirects=True, timeout=TIMEOUT, verify=False, stream=True)
                r.close()
            if r.status_code >= 400:
                rotos.append({"url": u, "estado": r.status_code})
            elif u in imgs:
                peso_img += int(r.headers.get("content-length") or 0)
        except requests.RequestException as e:
            rotos.append({"url": u, "estado": type(e).__name__})
    info["enlaces_probados"] = len(candidatos)
    info["rotos"] = rotos
    info["peso_imagenes_kb"] = round(peso_img / 1024)
    if rotos:
        tipo = "imágenes" if all(x["url"] in imgs for x in rotos) else "enlaces o imágenes"
        hallazgo(H, "alta" if len(rotos) >= 3 else "media", "rotos",
                 f"{len(rotos)} {tipo} de la portada no cargan (de {len(candidatos)} probados). Ej.: {rotos[0]['url']} → {rotos[0]['estado']}", rotos[0]["url"])
    if peso_img > 3 * 1024 * 1024:
        hallazgo(H, "media", "imagenes_pesadas", f"Las imágenes de la portada pesan ~{peso_img // (1024 * 1024)} MB: con señal móvil del sur tarda mucho en cargar.", base)


# ---------------------------------------------------------------- celular (Firefox headless)
JS_CELULAR = """
const d = document.documentElement, s = visualViewport.scale, iw = innerWidth;
let chico = 0, total = 0;
document.querySelectorAll('p,li,a,span,td,h1,h2,h3,label').forEach(e => {
  if (e.offsetParent && e.innerText && e.innerText.trim().length > 3) {
    total++; if (parseFloat(getComputedStyle(e).fontSize) * s < 11) chico++;
  }
});
const nav = performance.getEntriesByType('navigation')[0];
const vp = document.querySelector('meta[name=viewport]');
return {ancho_ventana: outerWidth, ancho_dibujo: iw, escala: Math.round(s * 100) / 100, ancho_contenido: d.scrollWidth,
        texto_chico: chico, textos: total, carga_s: nav ? Math.round(nav.loadEventEnd / 100) / 10 : null,
        viewport: vp ? vp.content : null};
"""


def geckodriver():
    return shutil.which("geckodriver") or ("/snap/bin/geckodriver" if os.path.exists("/snap/bin/geckodriver") else None)


def revisar_celular(url: str, dom: str, H: list, captura: bool):
    """Abre la portada como un teléfono. Devuelve las medidas o un error (sin hallazgos si falla)."""
    gd = geckodriver()
    if not gd:
        return {"error": "No hay geckodriver/Firefox: no se probó en celular."}
    # Un solo geckodriver, siempre en el mismo puerto, que se reutiliza: el de snap no se puede cerrar
    # desde fuera (ni con kill), así que no abrimos uno por revisión.
    base = f"http://127.0.0.1:{PUERTO_GECKO}"
    sid = None
    try:
        try:
            requests.get(base + "/status", timeout=2)
        except requests.RequestException:
            subprocess.Popen([gd, "--port", str(PUERTO_GECKO)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
                             start_new_session=True)
            for _ in range(40):
                try:
                    requests.get(base + "/status", timeout=1)
                    break
                except requests.RequestException:
                    time.sleep(0.25)
        caps = {"capabilities": {"alwaysMatch": {"acceptInsecureCerts": True, "moz:firefoxOptions": {
            "args": ["-headless", "--width=390", "--height=844"],
            "prefs": {"dom.meta-viewport.enabled": True, "general.useragent.override": UA_MOVIL}}}}}
        # geckodriver atiende una sesión a la vez: si hay otra revisión en curso, esperamos el turno.
        for _ in range(90):
            v = requests.post(base + "/session", json=caps, timeout=60).json()["value"]
            if "sessionId" in v:
                sid = v["sessionId"]
                break
            time.sleep(2)
        if not sid:
            return {"error": "geckodriver ocupado: no se probó en celular."}
        requests.post(f"{base}/session/{sid}/window/rect", json={"width": 390, "height": 844}, timeout=20)
        requests.post(f"{base}/session/{sid}/timeouts", json={"pageLoad": 45000}, timeout=20)
        requests.post(f"{base}/session/{sid}/url", json={"url": url}, timeout=60)
        time.sleep(1.5)
        m = requests.post(f"{base}/session/{sid}/execute/sync", json={"script": JS_CELULAR, "args": []}, timeout=30).json()["value"]
        m["nota"] = (f"Emulación en Firefox headless con {m.get('ancho_ventana')} px de ancho (el mínimo de la ventana); "
                     "un celular real mide 360–430 px, así que en el teléfono puede verse un poco peor.")
        if captura:
            os.makedirs(DIR_CAPTURAS, exist_ok=True)
            png = requests.get(f"{base}/session/{sid}/screenshot", timeout=30).json()["value"]
            nombre = f"{dom}-celular.png"
            with open(os.path.join(DIR_CAPTURAS, nombre), "wb") as f:
                f.write(base64.b64decode(png))
            m["captura"] = f"data/capturas/{nombre}"
    except (requests.RequestException, KeyError, ValueError, TypeError) as e:
        return {"error": f"No se pudo abrir en modo celular ({type(e).__name__})."}
    finally:
        if sid:
            try:
                requests.delete(f"{base}/session/{sid}", timeout=20)
            except requests.RequestException:
                pass

    ancho, escala = m.get("ancho_dibujo") or 0, m.get("escala") or 1
    if ancho > 600 or escala < 0.8:
        hallazgo(H, "alta", "no_responsive",
                 f"En el celular la página no se adapta: se dibuja con {ancho} px de ancho y el teléfono la achica al {round(escala * 100)} %, "
                 "así que el texto se ve diminuto y hay que hacer zoom para leer o tocar un botón.", url)
    elif (m.get("ancho_contenido") or 0) > ancho + 8:
        hallazgo(H, "alta", "desborde_horizontal",
                 f"En el celular hay contenido más ancho que la pantalla ({m['ancho_contenido']} px en {ancho} px): la página se corre de lado al leerla.", url)
    if m.get("textos", 0) >= 10 and m["texto_chico"] / m["textos"] > 0.3 and not any(h["codigo"] == "no_responsive" for h in H):
        hallazgo(H, "media", "texto_chico", f"En el celular, {m['texto_chico']} de {m['textos']} textos quedan con letra menor a 11 px: cuesta leerlos.", url)
    if (m.get("carga_s") or 0) > 8:
        hallazgo(H, "media", "lento_celular", f"Abierta como celular, la portada tardó {m['carga_s']} s en terminar de cargar.", url)
    return m


# ---------------------------------------------------------------- principal
def auditar(entrada: str, max_enlaces: int = 30, celular: bool = True, captura: bool = False):
    """Revisa el sitio y agrega, para cada hallazgo, cómo decírselo al cliente (ver lenguaje_cliente.py)."""
    import lenguaje_cliente
    return lenguaje_cliente.anotar(_auditar(entrada, max_enlaces, celular, captura))


def _auditar(entrada: str, max_enlaces: int = 30, celular: bool = True, captura: bool = False):
    url = normalizar_url(entrada)
    dom = dominio_de(url)
    H, info = [], {"entrada": entrada, "dominio": dom, "fecha": HOY.isoformat()}
    s = requests.Session()
    s.headers["User-Agent"] = UA

    ok, robots, nota = permitido(url)
    info["robots"] = {"url": robots, "nota": nota, "permitido": ok}
    if not ok:
        info["resultado"] = "bloqueado_por_robots"
        info["hallazgos"] = []
        return info

    # HTTPS
    r = None
    try:
        t0 = time.time()
        r = s.get(url, timeout=TIMEOUT, allow_redirects=True)
        info["tiempo_s"] = round(time.time() - t0, 2)
    except requests.exceptions.SSLError as e:
        hallazgo(H, "alta", "cert_invalido", f"El certificado de seguridad no es válido: el navegador muestra «La conexión no es privada» ({str(e)[:120]}).", url)
        try:
            t0 = time.time()
            r = s.get(url, timeout=TIMEOUT, allow_redirects=True, verify=False)
            info["tiempo_s"] = round(time.time() - t0, 2)
        except requests.RequestException:
            r = None
    except requests.RequestException as e:
        info["https_error"] = f"{type(e).__name__}"
    if r is None or r.status_code >= 400:
        try:
            http = "http://" + url.split("://", 1)[1]
            t0 = time.time()
            r2 = s.get(http, timeout=TIMEOUT, allow_redirects=True)
            info["tiempo_s"] = round(time.time() - t0, 2)
            if r2.ok:
                if r2.url.startswith("http://"):
                    hallazgo(H, "alta", "sin_https", "El sitio no funciona con https: el navegador lo marca como «No seguro», y más aún si tiene formulario.", r2.url)
                r = r2
        except requests.RequestException as e:
            info["http_error"] = type(e).__name__
    if r is None:
        host = urlparse(url).hostname
        try:
            socket.getaddrinfo(host, 80)
            resuelve = True
        except socket.gaierror:
            resuelve = False
        d = vencimiento_dominio(dom)
        info["dominio_vence"] = d
        if not resuelve and d.get("error"):
            # Ni DNS ni registro: probablemente el dominio no existe (o lo adivinamos mal). No es un hallazgo.
            info["resultado"] = "sin_dns"
            info["hallazgos"] = []
            info["nota"] = "El dominio no resuelve y no aparece registrado: confirma que sea el dominio real del negocio."
            return info
        texto = "El sitio no responde (ni por https ni por http)."
        if not resuelve and d.get("dias") is not None and d["dias"] < 0:
            texto = f"El dominio {dom} venció el {d['vence']} y el sitio ya no carga: quien lo busca no encuentra nada (y el correo con ese dominio tampoco funciona)."
        elif not resuelve:
            texto = f"El dominio {dom} está registrado (vence {d.get('vence', '?')}) pero no apunta a ningún servidor: quien lo busca no encuentra nada."
        hallazgo(H, "alta", "caido", texto, d.get("fuente") or url)
        info["resultado"] = "caido"
        info["hallazgos"] = H
        return info
    if r.status_code >= 400:
        hallazgo(H, "alta", "error_http", f"La portada responde con error HTTP {r.status_code}.", r.url)

    info["url_final"] = r.url
    info["estado_http"] = r.status_code
    info["peso_html_kb"] = round(len(r.content) / 1024)
    info["servidor"] = r.headers.get("server", "")
    if r.headers.get("last-modified"):
        info["last_modified"] = r.headers["last-modified"]
    if urlparse(r.url).hostname and dominio_de(r.url) != dom:
        info["redirige_a_otro_dominio"] = r.url
        if re.search(r"facebook\.com|instagram\.com", r.url):
            hallazgo(H, "alta", "solo_redes", f"El dominio redirige a una red social ({r.url}): no hay sitio propio.", r.url)
    if info.get("tiempo_s", 0) > 4:
        hallazgo(H, "media", "lento", f"La portada tardó {info['tiempo_s']} s en responder desde Chile (lo recomendable es menos de 2 s).", r.url)

    # http → https
    if r.url.startswith("https://"):
        try:
            rr = s.get("http://" + r.url.split("://", 1)[1], timeout=TIMEOUT, allow_redirects=True, verify=False)
            if rr.url.startswith("http://"):
                hallazgo(H, "media", "sin_redireccion_https", "Si alguien escribe la dirección sin https, el sitio se abre sin cifrar (no redirige a https).", rr.url)
        except requests.RequestException:
            pass
        host = urlparse(r.url).hostname
        c = certificado(host)
        info["certificado"] = c
        if c.get("valido") and c["dias"] < 15:
            hallazgo(H, "alta", "cert_por_vencer", f"El certificado de seguridad vence el {c['vence']} (en {c['dias']} días).", r.url)
        elif not c.get("valido") and not any(h["codigo"] == "cert_invalido" for h in H):
            hallazgo(H, "alta", "cert_invalido", f"Certificado inválido: {c.get('error', '')[:120]}", r.url)

    html = r.text
    analizar_html(html, r.url, H, info)
    if len(texto_visible(html)) < 300 and "<script" in html.lower():
        info["nota_js"] = "Portada armada con JavaScript: parte del contenido puede no verse en esta revisión. Ábrela en el navegador antes de afirmar algo."
    probar_enlaces(html, r.url, max_enlaces, H, info, s)

    # Sitemap (visibilidad)
    p = urlparse(r.url)
    hay_sitemap = False
    for ruta in ("/sitemap.xml", "/sitemap_index.xml", "/wp-sitemap.xml"):
        try:
            sm = s.get(f"{p.scheme}://{p.netloc}{ruta}", timeout=TIMEOUT, verify=False)
            if sm.ok and "<urlset" in sm.text[:3000] + sm.text[-500:] or (sm.ok and "<sitemapindex" in sm.text[:3000]):
                hay_sitemap = True
                break
        except requests.RequestException:
            pass
    info["sitemap"] = hay_sitemap
    if not hay_sitemap:
        hallazgo(H, "baja", "sin_sitemap", "No tiene mapa del sitio (sitemap.xml), que ayuda a Google a encontrar todas sus páginas.", r.url)

    # Celular
    if celular:
        info["celular"] = revisar_celular(r.url, dom, H, captura)
        if "error" not in info["celular"]:
            H[:] = [h for h in H if h["codigo"] != "sin_viewport"]  # la prueba real manda sobre la etiqueta

    d = vencimiento_dominio(dom)
    info["dominio_vence"] = d
    if "dominios.cl/comprar" in info.get("url_final", "") or "esta disponible" in info.get("titulo", "").lower():
        info["nota"] = "El dominio muestra una página de venta: no es el sitio de un negocio."
    elif d.get("dias") is not None and d["dias"] < 60:
        hallazgo(H, "alta", "dominio_por_vencer", f"El dominio {dom} vence el {d['vence']} (en {d['dias']} días). Si no se renueva, el sitio y el correo dejan de funcionar.", d.get("fuente", ""))

    orden = {"alta": 0, "media": 1, "baja": 2}
    info["hallazgos"] = sorted(H, key=lambda h: orden[h["severidad"]])
    info["resultado"] = "ok"
    pesos = {"alta": 10, "media": 5, "baja": 1}
    # Lo que se ve mal en el celular pesa más: la mayoría de los viajeros busca desde el teléfono.
    extra = sum(5 for h in H if h["categoria"] == "celular" and h["severidad"] == "alta")
    info["gravedad_sugerida"] = min(35, sum(pesos[h["severidad"]] for h in H) + extra)
    return info


def imprimir(a: dict):
    print(f"# Revisión de {a['dominio']} — {a['fecha']}")
    if a["resultado"] == "sin_dns":
        print(a["nota"])
        return
    if a["resultado"] == "bloqueado_por_robots":
        print(f"robots.txt ({a['robots']['url']}) no permite revisar la portada. No se revisó nada.")
        return
    print(f"URL final: {a.get('url_final', '-')}  ·  HTTP {a.get('estado_http', '-')}  ·  {a.get('tiempo_s', '-')} s  ·  HTML {a.get('peso_html_kb', '-')} KB")
    print(f"Título: {a.get('titulo', '')}")
    for k in ("cms", "generador", "jquery", "anio_copyright", "temporadas", "last_modified"):
        if a.get(k):
            print(f"{k}: {a[k]}")
    if a.get("certificado"):
        print(f"certificado: {a['certificado']}")
    print(f"dominio: {a.get('dominio_vence')}")
    print(f"correos publicados: {', '.join(a.get('correos', [])) or '-'}  ·  teléfonos: {', '.join(a.get('telefonos', [])) or '-'}")
    print(f"redes: {', '.join(a.get('redes', [])) or '-'}  ·  WhatsApp: {'sí' if a.get('whatsapp') else 'no'}")
    print(f"formularios: {a.get('formularios', [])}")
    print(f"enlaces/imágenes probados: {a.get('enlaces_probados', 0)}  ·  rotos: {len(a.get('rotos', []))}")
    for x in a.get("rotos", [])[:8]:
        print(f"   ✗ {x['estado']}  {x['url']}")
    c = a.get("celular")
    if c:
        if c.get("error"):
            print(f"celular: {c['error']}")
        else:
            print(f"celular: dibuja {c.get('ancho_dibujo')} px · escala {c.get('escala')} · contenido {c.get('ancho_contenido')} px · "
                  f"texto chico {c.get('texto_chico')}/{c.get('textos')} · carga {c.get('carga_s')} s" + (f" · captura {c['captura']}" if c.get("captura") else ""))
    print(f"Google: descripción {'sí' if a.get('descripcion') else 'no'} · sitemap {'sí' if a.get('sitemap') else 'no'} · datos estructurados {a.get('datos_estructurados') or '-'}")
    if a.get("nota_js"):
        print("⚠ " + a["nota_js"])
    print(f"\n## Hallazgos ({len(a['hallazgos'])}) · gravedad sugerida {a.get('gravedad_sugerida', 0)}/35")
    for h in a["hallazgos"]:
        marca = " · genérico" if h.get("generico") else (" · según rubro: " + h["segun_rubro"] if h.get("segun_rubro") else "")
        print(f"- [{h['severidad']}{marca}] {h.get('categoria', '')}: {h['texto']}" + (f"  ({h['url']})" if h["url"] else ""))
        if h.get("cliente"):
            print(f"    → al cliente: {h['cliente']}")
    if a.get("fortalezas"):
        print("\n## Lo que está bien (para reconocerlo en el correo)")
        for f in a["fortalezas"]:
            print(f"- {f}")
    if a.get("para_correo"):
        print("\n## Para el correo (lo más concreto primero; reescríbelo con lo que veas en el sitio)")
        for c in a["para_correo"]:
            print(f"* {c['tema']}: {c['texto']}")


def subir_al_panel(res):
    """Sube la revisión y la captura del celular a Supabase (panel tallerzur.cl/panel)."""
    try:
        import nube
        nube.guardar_auditoria(res)
        captura = (res.get("celular") or {}).get("captura")
        if captura and os.path.exists(os.path.join(RAIZ, captura)):
            nube.subir_captura(os.path.join(RAIZ, captura))
        print("Subida al panel.", file=sys.stderr)
    except (SystemExit, Exception) as e:  # sin conexión no se pierde la revisión local
        print(f"AVISO: no se pudo subir al panel ({e}). Quedó en data/auditorias/.", file=sys.stderr)


def main():
    a = sys.argv[1:]
    if not a or a[0].startswith("-"):
        sys.exit(__doc__)
    maxe = int(a[a.index("--max-enlaces") + 1]) if "--max-enlaces" in a else 30
    res = auditar(a[0], maxe, celular="--sin-celular" not in a, captura="--guardar" in a)
    if "--guardar" in a:
        os.makedirs(DIR_AUDITORIAS, exist_ok=True)
        ruta = os.path.join(DIR_AUDITORIAS, f"{res['dominio']}.json")
        with open(ruta, "w", encoding="utf-8") as f:
            json.dump(res, f, ensure_ascii=False, indent=2)
        subir_al_panel(res)
    if "--json" in a:
        print(json.dumps(res, ensure_ascii=False, indent=2))
    else:
        imprimir(res)
        if "--guardar" in a:
            print(f"\nGuardado en data/auditorias/{res['dominio']}.json")


if __name__ == "__main__":
    main()
