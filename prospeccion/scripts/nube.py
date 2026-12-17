"""Conexión con Supabase (la base del panel tallerzur.cl/panel), sin dependencias.

Lee SUPABASE_URL y SUPABASE_SECRET_KEY del .env.local de la raíz del sitio
(o de las variables de entorno). La clave secreta nunca se imprime.
"""
import json
import os
import urllib.error
import urllib.parse
import urllib.request

RAIZ_SITIO = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))


def _env():
    valores = {}
    for nombre in (".env.local", ".env"):
        ruta = os.path.join(RAIZ_SITIO, nombre)
        if not os.path.exists(ruta):
            continue
        with open(ruta, encoding="utf-8") as f:
            for linea in f:
                linea = linea.strip()
                if "=" in linea and not linea.startswith("#"):
                    k, _, v = linea.partition("=")
                    valores.setdefault(k.strip(), v.strip().strip("'\""))
    url = os.environ.get("SUPABASE_URL") or valores.get("SUPABASE_URL")
    key = os.environ.get("SUPABASE_SECRET_KEY") or valores.get("SUPABASE_SECRET_KEY")
    if not url or not key:
        raise SystemExit("ERROR: falta SUPABASE_URL o SUPABASE_SECRET_KEY en el .env.local del sitio")
    return url.rstrip("/").removesuffix("/rest/v1"), key


class Conflicto(Exception):
    pass


def _pedir(metodo, ruta, cuerpo=None, prefer=None, tipo="application/json", crudo=None, extra=None):
    url, key = _env()
    headers = {"apikey": key, "Authorization": f"Bearer {key}", "Content-Type": tipo}
    if prefer:
        headers["Prefer"] = prefer
    headers.update(extra or {})
    datos = crudo if crudo is not None else (json.dumps(cuerpo).encode() if cuerpo is not None else None)
    req = urllib.request.Request(f"{url}/{ruta}", data=datos, method=metodo, headers=headers)
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            texto = r.read().decode() if r.status != 204 else ""
            return json.loads(texto) if texto else None
    except urllib.error.HTTPError as e:
        detalle = e.read().decode(errors="replace")
        if e.code == 409:
            raise Conflicto(detalle)
        raise SystemExit(f"ERROR Supabase {metodo} {ruta.split('?')[0]}: {e.code} {detalle}")


def rest(metodo, ruta, cuerpo=None, prefer=None):
    return _pedir(metodo, f"rest/v1/{ruta}", cuerpo, prefer)


def q(valor):
    return urllib.parse.quote(str(valor), safe="")


# --- prospectos -------------------------------------------------------------

def leer_prospectos(columnas):
    return rest("GET", f"prospectos?select={','.join(columnas)}&order=id")


def insertar_prospecto(fila):
    rest("POST", "prospectos", fila, prefer="return=minimal")


def actualizar_prospecto(id_, cambios):
    rest("PATCH", f"prospectos?id=eq.{q(id_)}", cambios, prefer="return=minimal")


def leer_clientes():
    return rest("GET", "clientes?select=empresa,dominio,segmento,notas&order=empresa")


def guardar_documento(nombre, contenido):
    rest("POST", "documentos?on_conflict=nombre", [{"nombre": nombre, "contenido": contenido}],
         prefer="resolution=merge-duplicates,return=minimal")


# --- revisiones y capturas --------------------------------------------------

def guardar_auditoria(datos):
    rest("POST", "auditorias?on_conflict=dominio",
         [{"dominio": datos["dominio"], "fecha": datos.get("fecha", ""), "datos": datos}],
         prefer="resolution=merge-duplicates,return=minimal")


def leer_auditoria(dominio):
    filas = rest("GET", f"auditorias?dominio=eq.{q(dominio)}&select=datos")
    return filas[0]["datos"] if filas else None


def subir_captura(ruta_local):
    nombre = os.path.basename(ruta_local)
    with open(ruta_local, "rb") as f:
        _pedir("POST", f"storage/v1/object/capturas/{q(nombre)}", tipo="image/png",
               crudo=f.read(), extra={"x-upsert": "true"})
