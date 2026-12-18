"""Traduce la revisión técnica (auditar.py) a lo que vive el cliente del negocio.

Daniel notó que los correos decían casi lo mismo en cada sitio ("imágenes sin descripción, sin
título principal, sin mapa del sitio") y en un lenguaje muy técnico. Este módulo agrega a cada
revisión:

- en cada hallazgo, `cliente`: la misma observación contada desde quien visita el sitio (qué ve,
  qué no puede hacer, qué le cuesta al negocio), sin palabras técnicas. Hay varias formas de
  decir cada cosa y se elige una según el dominio, para que dos correos no suenen iguales.
- `generico: true` en lo que aparece en casi todos los sitios (descripciones de imágenes, mapa
  del sitio, título h1, datos estructurados…). Sirve de respaldo, no para abrir un correo.
- `segun_rubro` cuando solo vale para ciertos negocios (reservas, inglés): el redactor decide.
- `fortalezas`: lo que el sitio hace bien, en palabras simples, para reconocerlo.
- `para_correo`: 3 a 4 viñetas sugeridas, lo más concreto primero (celular siempre antes),
  con a lo más una genérica y una por tema.

No inventa nada: todo sale de los datos que midió auditar.py.
"""
import hashlib
from datetime import date

MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto",
         "septiembre", "octubre", "noviembre", "diciembre"]

# Etiqueta de la viñeta en el correo, por categoría de auditar.py.
TEMA = {"celular": "Celular", "velocidad": "Velocidad", "seguridad": "Seguridad",
        "funcionamiento": "Funcionamiento", "contenido": "Actualización", "contacto": "Contacto",
        "visibilidad": "Google", "idiomas": "Visitantes extranjeros", "otro": "Sitio"}

# Aparecen en casi todos los sitios revisados: nunca abren un correo y van a lo más una vez.
GENERICOS = {"sin_alt", "sin_sitemap", "sin_h1", "sin_datos_estructurados", "doctype_antiguo",
             "html_antiguo", "sin_redireccion_https", "jquery_viejo", "contenido_mixto",
             "sin_descripcion", "lento"}

# Solo valen para algunos rubros: el redactor decide si aplican.
SEGUN_RUBRO = {"sin_reservas": "alojamiento, turismo o restaurante con reservas",
               "sin_ingles": "turismo que recibe extranjeros",
               "sin_mapa": "negocios a los que el cliente va en persona"}

# Más concreto y más visible para el cliente = antes en el correo.
PRIORIDAD = ["caido", "error_http", "cert_invalido", "noindex", "no_responsive", "desborde_horizontal",
             "sin_viewport", "dominio_por_vencer", "cert_por_vencer", "flash", "frames", "sin_https",
             "rotos", "form_mailto", "texto_chico", "ancho_fijo", "lento_celular", "imagenes_pesadas",
             "copyright_viejo", "contenido_viejo", "wordpress_viejo", "joomla_viejo", "solo_redes",
             "titulo_generico", "tel_no_clicable", "sin_reservas", "sin_whatsapp", "sin_ingles", "sin_mapa",
             "form_inseguro", "sin_descripcion", "lento", "sin_alt", "contenido_mixto", "jquery_viejo",
             "sin_datos_estructurados", "sin_h1", "sin_sitemap", "html_antiguo", "sin_redireccion_https",
             "doctype_antiguo"]


def fecha_larga(iso: str) -> str:
    try:
        d = date.fromisoformat(iso[:10])
    except (TypeError, ValueError):
        return iso or ""
    return f"{d.day} de {MESES[d.month - 1]}" + ("" if d.year == date.today().year else f" de {d.year}")


def mb(kb) -> str:
    v = (kb or 0) / 1024
    return f"{v:.0f}" if v >= 10 else f"{v:.1f}".replace(".", ",")


def cuanto_mas_ancha(c: dict) -> str:
    try:
        r = c["ancho_contenido"] / c["ancho_dibujo"]
    except (KeyError, TypeError, ZeroDivisionError):
        return "más ancha"
    if r >= 1.8:
        return "casi el doble de ancha"
    if r >= 1.3:
        return "bastante más ancha"
    return "un poco más ancha"


def textos(h: dict, a: dict) -> list[str]:
    """Formas de contar cada hallazgo a quien no sabe de páginas web. Solo con datos medidos."""
    c = a.get("celular") or {}
    cod = h["codigo"]
    anio_hoy = date.today().year
    cert = a.get("certificado") or {}
    dom_v = a.get("dominio_vence") or {}
    rotos = a.get("rotos") or []
    tel = (a.get("telefonos") or [""])[0]
    T = {
        "no_responsive": [
            "en el teléfono la página se ve en miniatura, como la versión de computador achicada: para leer hay que hacer zoom con los dedos.",
            "desde un celular hay que agrandar la pantalla con los dedos para leer; la página no se acomoda al tamaño del teléfono.",
        ],
        "sin_viewport": [
            "en el teléfono la página se muestra como en un computador, pero achicada: los textos y botones quedan muy pequeños para tocarlos.",
        ],
        "desborde_horizontal": [
            f"en el celular la página es {cuanto_mas_ancha(c)} que la pantalla, así que se corre hacia el lado al deslizar y parte del texto queda fuera.",
            "en el teléfono parte del contenido queda fuera de la pantalla y la página se mueve de lado al leerla.",
        ],
        "texto_chico": [
            f"en el celular {c.get('texto_chico')} de {c.get('textos')} textos quedan con letra muy chica; cuesta leer horarios, precios o datos de contacto sin acercar la pantalla.",
        ],
        "ancho_fijo": [
            "la página tiene un ancho fijo pensado para computador; en el teléfono obliga a moverse de lado para ver todo.",
        ],
        "lento_celular": [
            f"abierta desde un teléfono, la portada tardó {str(c.get('carga_s', '')).replace('.', ',')} segundos en terminar de cargar; con la señal de la carretera austral puede ser bastante más.",
            f"desde un celular la portada demoró {str(c.get('carga_s', '')).replace('.', ',')} segundos en aparecer completa. Mucha gente se va antes de los 3 segundos.",
        ],
        "imagenes_pesadas": [
            f"las fotos de la portada suman cerca de {mb(a.get('peso_imagenes_kb'))} MB. Con dos barras de señal, eso es mirar una pantalla en blanco mientras cargan.",
            f"solo las imágenes de la portada pesan unos {mb(a.get('peso_imagenes_kb'))} MB, más que muchas aplicaciones completas; se pueden aligerar sin que pierdan calidad a la vista.",
        ],
        "lento": [
            f"el servidor tardó {str(a.get('tiempo_s', '')).replace('.', ',')} segundos solo en empezar a responder, antes de mostrar nada.",
        ],
        "cert_invalido": [
            "al entrar, el navegador muestra un aviso a pantalla completa de «La conexión no es privada». La mayoría de las personas se devuelve ahí mismo.",
        ],
        "cert_por_vencer": [
            f"el candado de seguridad del sitio vence el {fecha_larga(cert.get('vence', ''))}. Desde ese día el navegador mostrará un aviso de «sitio no seguro» antes de dejar entrar.",
            f"el {fecha_larga(cert.get('vence', ''))} vence la protección que hace que el sitio aparezca con candado; si no se renueva, el navegador advertirá a cada visita que el sitio no es seguro.",
        ],
        "sin_https": [
            "el navegador marca el sitio como «No seguro» junto a la dirección, algo que espanta sobre todo a quien va a dejar sus datos o pagar.",
        ],
        "form_inseguro": [
            "los datos que la gente escribe en el formulario viajan sin protección; el navegador puede advertirlo al enviarlo.",
        ],
        "wordpress_viejo": [
            "la plataforma con que está hecho el sitio lleva varias versiones sin actualizarse; las versiones viejas son las que más se usan para meter publicidad o virus en sitios ajenos.",
        ],
        "joomla_viejo": [
            "la plataforma del sitio es una versión que ya no recibe arreglos de seguridad de sus creadores.",
        ],
        "jquery_viejo": ["el sitio usa piezas de programación antiguas que conviene poner al día."],
        "contenido_mixto": ["algunas partes de la página se cargan sin protección y el navegador puede bloquearlas."],
        "caido": [h["texto"]],
        "error_http": ["al entrar a la dirección, en vez de la portada aparece una página de error."],
        "rotos": [
            f"{len(rotos)} de los enlaces o imágenes de la portada no abren" + (f" (por ejemplo {rotos[0]['url']})" if rotos else "") + ": quien hace clic llega a una página vacía o de error.",
            f"probamos los enlaces de la portada y {len(rotos)} llevan a páginas que ya no existen o a imágenes que no cargan.",
        ],
        "flash": ["una parte del sitio está hecha con Flash, que ningún navegador muestra desde 2021: en su lugar aparece un espacio en blanco."],
        "frames": ["el sitio está armado con una técnica de comienzos de los 2000 que no se acomoda al teléfono y que Google lee mal."],
        "dominio_por_vencer": [
            f"la dirección {a.get('dominio', '')} vence el {fecha_larga(dom_v.get('vence', ''))}. Si no se renueva a tiempo, dejan de funcionar el sitio y los correos con ese nombre.",
        ],
        "solo_redes": ["la dirección del sitio lleva directo a una red social: no hay un sitio propio donde el negocio controle lo que se ve."],
        "form_mailto": [
            "el formulario de contacto, en vez de enviarse, intenta abrir un programa de correo; en la mayoría de los teléfonos no pasa nada y la consulta se pierde.",
        ],
        "html_antiguo": ["el sitio está hecho con una plantilla de hace muchos años, que se nota en cómo se ve y se mueve."],
        "doctype_antiguo": ["el código base del sitio es de una época anterior a los teléfonos inteligentes."],
        "copyright_viejo": [
            f"el pie de página todavía dice © {a.get('anio_copyright')}. Para quien visita, es la primera señal de que el sitio podría no estar al día.",
            f"al final de la página aparece el año {a.get('anio_copyright')}; quien lo ve se pregunta si los precios y datos siguen vigentes.",
        ],
        "contenido_viejo": [
            f"el año más reciente que se menciona en la portada es {max(a.get('anios_en_texto') or [0])}; si hay temporadas, tarifas o eventos de entonces, conviene ponerlos al día.",
        ],
        "noindex": ["la portada le pide a Google que no la muestre: aunque alguien busque el nombre exacto del negocio, el sitio no aparece."],
        "titulo_generico": [
            f"en Google el sitio aparece con el nombre «{a.get('titulo') or 'sin título'}», que no dice qué hacen ni dónde están; quien busca en la zona no sabe que es su negocio.",
        ],
        "sin_descripcion": [
            "en Google, bajo el nombre del sitio, aparece un trozo de texto al azar en vez de una frase que invite a entrar.",
        ],
        "sin_h1": ["la portada no tiene un título claro que le diga a Google de qué se trata."],
        "sin_datos_estructurados": ["al sitio le falta la ficha que Google usa para mostrar dirección, horario y teléfono junto al resultado."],
        "sin_alt": [
            f"{a.get('imagenes_sin_alt')} de las {a.get('imagenes')} fotos de la portada no tienen una descripción escrita, así que Google no puede mostrarlas cuando alguien busca imágenes del lugar.",
        ],
        "sin_sitemap": ["Google no tiene una lista de las páginas del sitio y puede dejar algunas sin mostrar."],
        "sin_redireccion_https": ["si alguien escribe la dirección sin «https», entra a una versión sin candado."],
        "sin_whatsapp": [
            "no hay un botón de WhatsApp; para consultar hay que copiar el número a mano, y en Aysén casi todos preguntan por ahí.",
            "no aparece WhatsApp en la portada, que es por donde la mayoría prefiere preguntar disponibilidad o precios.",
        ],
        "tel_no_clicable": [
            f"el teléfono {tel} aparece escrito, pero en el celular no se puede tocar para llamar: hay que memorizarlo o copiarlo.",
        ],
        "sin_mapa": ["no hay un mapa ni un enlace para abrir la ubicación en Google Maps; quien viene en auto tiene que buscar cómo llegar por su cuenta."],
        "sin_reservas": [
            "en la portada no hay un botón para reservar o consultar fechas; quien está decidiendo dónde quedarse tiene que buscar cómo escribirles.",
        ],
        "sin_ingles": [
            "el sitio está solo en español, y buena parte de quienes recorren Aysén en temporada son extranjeros que reservan desde su país.",
        ],
    }
    return T.get(cod) or [h["texto"]]


def elegir(opciones: list[str], semilla: str) -> str:
    n = int(hashlib.sha1(semilla.encode()).hexdigest(), 16)
    return opciones[n % len(opciones)]


def fortalezas(a: dict) -> list[str]:
    codigos = {h["codigo"] for h in a.get("hallazgos", [])}
    c = a.get("celular") or {}
    f = []
    if c and not c.get("error") and not codigos & {"no_responsive", "desborde_horizontal", "sin_viewport", "texto_chico"}:
        f.append("se ve bien en el celular, sin hacer zoom")
    if c.get("carga_s") and c["carga_s"] <= 3:
        f.append(f"carga rápido desde el teléfono ({str(c['carga_s']).replace('.', ',')} s)")
    if a.get("whatsapp"):
        f.append("tiene WhatsApp a mano para consultar")
    if a.get("reservas"):
        f.append("se puede reservar o consultar fechas desde el sitio")
    if a.get("mapa"):
        f.append("muestra cómo llegar en un mapa")
    if a.get("ingles"):
        f.append("tiene versión en inglés")
    if a.get("anio_copyright") and a["anio_copyright"] >= date.today().year:
        f.append("el pie de página está al día")
    if (a.get("certificado") or {}).get("valido") and (a["certificado"].get("dias") or 0) > 30:
        f.append("el sitio abre con candado de seguridad")
    if a.get("enlaces_probados") and not a.get("rotos"):
        f.append(f"los {a['enlaces_probados']} enlaces e imágenes que probamos funcionan")
    return f


def anotar(a: dict) -> dict:
    """Agrega `cliente`, `generico`, `segun_rubro` a cada hallazgo, y `fortalezas` y `para_correo`."""
    H = a.get("hallazgos") or []
    dom = a.get("dominio", "")
    for h in H:
        h["cliente"] = elegir(textos(h, a), dom + h["codigo"])
        h["tema"] = TEMA.get(h.get("categoria", "otro"), "Sitio")
        if h["codigo"] in GENERICOS:
            h["generico"] = True
        if h["codigo"] in SEGUN_RUBRO:
            h["segun_rubro"] = SEGUN_RUBRO[h["codigo"]]
    if a.get("resultado") != "ok" and a.get("resultado") != "caido":
        return a
    a["fortalezas"] = fortalezas(a)

    rango = {c: i for i, c in enumerate(PRIORIDAD)}
    candidatos = sorted(H, key=lambda h: (h.get("categoria") != "celular", rango.get(h["codigo"], 99)))
    elegidos, temas, genericos = [], set(), 0
    for h in candidatos:
        if h.get("segun_rubro"):
            continue  # el redactor los suma si el rubro calza
        if h.get("generico"):
            if genericos or len(elegidos) >= 3:
                continue
        if h["tema"] in temas:
            continue
        elegidos.append(h)
        temas.add(h["tema"])
        genericos += bool(h.get("generico"))
        if len(elegidos) == 4:
            break
    a["para_correo"] = [{"tema": h["tema"], "codigo": h["codigo"], "texto": h["cliente"][0].upper() + h["cliente"][1:]} for h in elegidos]
    return a
