#!/usr/bin/env python3
"""Gestión de los prospectos para los agentes (y para ti desde la terminal).

Los datos viven en Supabase, la misma base del panel https://www.tallerzur.cl/panel
(ver scripts/nube.py). Antes era data/prospectos.csv; la interfaz no cambió.

Uso:
  python3 scripts/prospectos.py agregar '<json>'      # agrega con deduplicación (o una lista JSON)
  python3 scripts/prospectos.py existe "Empresa" [--dominio empresa.cl]
  python3 scripts/prospectos.py estado Z-0001 aprobado
  python3 scripts/prospectos.py set Z-0001 borrador=2026-12-07_empresa.md
  python3 scripts/prospectos.py listar [--prioridad alta|media|baja] [--estado nuevo] [--segmento turismo]
  python3 scripts/prospectos.py resumen               # genera OPORTUNIDADES.md (y lo sube al panel)
  python3 scripts/prospectos.py ver Z-0001            # la fila completa, en JSON
  python3 scripts/prospectos.py auditoria dominio.cl  # baja la revisión a data/auditorias/ si no está

Columnas compartidas con lib/panel/datos.ts y supabase/esquema.sql: si cambias una, cambia las otras.
"""
import fcntl
import json
import os
import re
import sys
import unicodedata
from datetime import date, datetime

import nube

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ARCHIVO = os.path.join(RAIZ, "data", "prospectos")  # solo para el candado local
CLIENTES = "clientes"
RESUMEN = os.path.join(RAIZ, "OPORTUNIDADES.md")

COLUMNAS = [
    "id", "segmento", "empresa", "rubro", "comuna", "sitio", "problemas", "fuente", "fecha_revision",
    "contacto", "dominio", "servicio_sugerido", "puntaje", "prioridad", "estado",
    "fecha_ultimo_contacto", "borrador", "notas", "creado",
]
ESTADOS = ["nuevo", "borrador_listo", "aprobado", "enviado", "respondió", "descartado", "cliente_actual"]
SEGMENTOS = ["turismo", "comercio", "servicios", "organismos"]
SERVICIOS = ["desarrollo", "mantencion", "digitales"]
COMUNAS = ["Guaitecas", "Cisnes", "Lago Verde", "Aysén", "Coyhaique", "Río Ibáñez", "Chile Chico", "Cochrane", "O'Higgins", "Tortel"]
PUNTOS = {"alta": "🔴", "media": "🟠", "baja": "⚪"}
DIAS_ESPERA = 90
PREFIJO = "Z"

SUFIJOS = r"\b(empresas?|sociedad|soc|spa|s\.?\s?a\.?|ltda\.?|limitada|eirl|e\.i\.r\.l\.?|cia\.?|compania|y cia|chile|de|del|la|las|los|el|y)\b"


def normalizar(nombre: str) -> str:
    t = unicodedata.normalize("NFKD", nombre or "").encode("ascii", "ignore").decode().lower()
    t = re.sub(SUFIJOS, " ", t)
    return re.sub(r"[^a-z0-9]", "", t)


def normalizar_dominio(d: str) -> str:
    d = (d or "").strip().lower()
    d = re.sub(r"^https?://", "", d).split("/")[0]
    return d.removeprefix("www.")


def prioridad(puntaje) -> str:
    p = int(float(puntaje or 0))
    return "alta" if p >= 70 else "media" if p >= 40 else "baja"


# Lo último que se leyó de la base, para subir solo lo que cambió.
_LEIDO = {}


def _a_texto(fila):
    return {k: ("" if v is None else str(v)) for k, v in fila.items()}


def leer(ruta=ARCHIVO):
    if ruta == CLIENTES:
        return [_a_texto(c) for c in nube.leer_clientes()]
    filas = [_a_texto(f) for f in nube.leer_prospectos(COLUMNAS)]
    _LEIDO.clear()
    _LEIDO.update({f["id"]: dict(f) for f in filas})
    return filas


def _para_base(fila, columnas):
    datos = {c: fila.get(c, "") for c in columnas}
    if "puntaje" in datos:
        datos["puntaje"] = int(float(datos["puntaje"] or 0))
    return datos


def guardar(filas):
    """Sube a Supabase las filas nuevas y los campos que cambiaron."""
    columnas = COLUMNAS + ["borrador_md"]
    for fila in filas:
        antes = _LEIDO.get(fila["id"])
        if antes is None:
            for _ in range(5):
                try:
                    nube.insertar_prospecto(_para_base(fila, [c for c in columnas if c in fila or c in COLUMNAS]))
                    break
                except nube.Conflicto:
                    # Otro agente tomó ese ID al mismo tiempo: se pide el siguiente.
                    fila["id"] = siguiente_id(leer() + [f for f in filas if f is not fila])
            else:
                sys.exit("ERROR: no se pudo asignar un ID libre")
            _LEIDO[fila["id"]] = dict(fila)
            continue
        cambios = [c for c in columnas if c in fila and fila.get(c, "") != antes.get(c, "")]
        if cambios:
            nube.actualizar_prospecto(fila["id"], {**_para_base(fila, cambios), "actualizado": datetime.now().astimezone().isoformat()})
            _LEIDO[fila["id"]] = dict(fila)


def coincide(fila, nombre_n, dominio_n):
    if nombre_n and normalizar(fila.get("empresa", "")) == nombre_n:
        return True
    # Las redes sociales no sirven para deduplicar por dominio.
    if dominio_n and re.search(r"(facebook|instagram|wix|blogspot|wordpress)\.com$", dominio_n):
        return False
    return bool(dominio_n) and normalizar_dominio(fila.get("dominio", "")) == dominio_n


def buscar(nombre, dominio=""):
    n, d = normalizar(nombre), normalizar_dominio(dominio)
    cliente = next((c for c in leer(CLIENTES) if coincide(c, n, d)), None)
    prospecto = next((p for p in leer() if coincide(p, n, d)), None)
    return cliente, prospecto


def dias_desde(fecha: str) -> int:
    try:
        return (date.today() - datetime.strptime(fecha[:10], "%Y-%m-%d").date()).days
    except ValueError:
        return 10**6


def siguiente_id(filas):
    nums = [int(m.group(1)) for f in filas if (m := re.match(rf"{PREFIJO}-(\d+)", f.get("id", "")))]
    return f"{PREFIJO}-{(max(nums) + 1 if nums else 1):04d}"


def cmd_agregar(datos: dict):
    faltan = [c for c in ("empresa", "segmento", "problemas", "fuente", "puntaje") if not str(datos.get(c, "")).strip()]
    if faltan:
        sys.exit(f"ERROR: faltan campos obligatorios: {', '.join(faltan)}")
    if datos["segmento"] not in SEGMENTOS:
        sys.exit(f"ERROR: segmento debe ser uno de {SEGMENTOS}")
    if datos.get("servicio_sugerido") and datos["servicio_sugerido"] not in SERVICIOS:
        sys.exit(f"ERROR: servicio_sugerido debe ser uno de {SERVICIOS}")
    if not str(datos["fuente"]).startswith("http"):
        sys.exit("ERROR: 'fuente' debe ser una URL verificable")
    if datos.get("comuna") and datos["comuna"] not in COMUNAS:
        print(f"AVISO: comuna '{datos['comuna']}' no es una de las 10 de Aysén ({', '.join(COMUNAS)})")

    filas = leer()
    cliente, existente = buscar(datos["empresa"], datos.get("dominio", ""))
    if existente:  # usar la fila de 'filas' para que los cambios se guarden
        existente = next(f for f in filas if f["id"] == existente["id"])
    datos["dominio"] = normalizar_dominio(datos.get("dominio", ""))
    datos["puntaje"] = str(int(float(datos["puntaje"])))
    datos["prioridad"] = prioridad(datos["puntaje"])
    datos.setdefault("fecha_revision", date.today().isoformat())

    if existente:
        est = existente.get("estado", "")
        if est in ("enviado", "descartado") and dias_desde(existente.get("fecha_ultimo_contacto") or existente.get("creado", "")) < DIAS_ESPERA:
            print(f"OMITIDO {existente['id']}: está '{est}' hace menos de {DIAS_ESPERA} días")
            return
        if est in ("enviado", "descartado"):
            nuevo_estado = "nuevo"
        elif est == "cliente_actual":
            nuevo_estado = "cliente_actual"
        else:
            print(f"DUPLICADO {existente['id']} ({existente['empresa']}, estado {est}). Usa 'set' si quieres actualizar la revisión.")
            return
        for c in ("problemas", "fuente", "fecha_revision", "puntaje", "prioridad", "servicio_sugerido", "sitio"):
            if datos.get(c):
                existente[c] = str(datos[c])
        existente["estado"] = nuevo_estado
        guardar(filas)
        print(f"ACTUALIZADO {existente['id']} -> {nuevo_estado}")
        return

    fila = {c: str(datos.get(c, "") or "") for c in COLUMNAS}
    fila["id"] = siguiente_id(filas)
    fila["creado"] = date.today().isoformat()
    fila["estado"] = "cliente_actual" if cliente else (datos.get("estado") or "nuevo")
    if cliente:
        fila["notas"] = (fila["notas"] + " | " if fila["notas"] else "") + "Ya es cliente: no enviar correo de prospección."
    filas.append(fila)
    guardar(filas)
    print(f"AGREGADO {fila['id']} {PUNTOS[fila['prioridad']]} {fila['puntaje']} {fila['empresa']} ({fila['estado']})")


def cmd_estado(id_, estado):
    if estado not in ESTADOS:
        sys.exit(f"ERROR: estado debe ser uno de {ESTADOS}")
    filas = leer()
    p = next((f for f in filas if f["id"] == id_), None)
    if not p:
        sys.exit(f"ERROR: no existe {id_}")
    p["estado"] = estado
    if estado in ("enviado", "respondió"):
        p["fecha_ultimo_contacto"] = date.today().isoformat()
    guardar(filas)
    print(f"{id_} -> {estado}")


def cmd_set(id_, pares):
    filas = leer()
    p = next((f for f in filas if f["id"] == id_), None)
    if not p:
        sys.exit(f"ERROR: no existe {id_}")
    for par in pares:
        k, _, v = par.partition("=")
        if k not in COLUMNAS or k == "id":
            sys.exit(f"ERROR: columna inválida {k}")
        p[k] = v
        if k == "puntaje":
            p["prioridad"] = prioridad(v)
        if k == "borrador":
            # El panel muestra el contenido: se sube el archivo de borradores/.
            ruta = os.path.join(RAIZ, "borradores", os.path.basename(v))
            if v and not os.path.exists(ruta):
                sys.exit(f"ERROR: no existe borradores/{os.path.basename(v)}")
            p["borrador_md"] = open(ruta, encoding="utf-8").read() if v else ""
    guardar(filas)
    print(f"{id_} actualizado")


def ordenados(filas):
    orden = {"alta": 0, "media": 1, "baja": 2}
    return sorted(filas, key=lambda f: (orden.get(f.get("prioridad"), 3), -int(f.get("puntaje") or 0)))


def cmd_listar(args):
    filas = leer()
    for flag, col in (("--prioridad", "prioridad"), ("--estado", "estado"), ("--segmento", "segmento")):
        if flag in args:
            filas = [f for f in filas if f[col] == args[args.index(flag) + 1]]
    for f in ordenados(filas):
        print(f"{f['id']}  {PUNTOS.get(f['prioridad'], ' ')} {f['puntaje']:>3}  {f['segmento']:<11} {f['estado']:<14} {f['empresa']}  ({f['dominio'] or 'sin sitio'})")
    if not filas:
        print("(sin prospectos)")


def cmd_resumen():
    filas = [f for f in leer() if f["estado"] not in ("descartado",)]
    hoy = date.today().isoformat()
    lineas = [f"# Oportunidades TallerZur — {hoy}", ""]
    tot = {k: sum(1 for f in filas if f["prioridad"] == k) for k in PUNTOS}
    lineas.append(f"**{len(filas)} prospectos activos** · 🔴 {tot['alta']} · 🟠 {tot['media']} · ⚪ {tot['baja']}")
    lineas.append("")
    for k, titulo in (("alta", "🔴 Prioridad alta (avisar de inmediato)"), ("media", "🟠 Prioridad media"), ("baja", "⚪ Prioridad baja (sin correo)")):
        grupo = ordenados([f for f in filas if f["prioridad"] == k])
        if not grupo:
            continue
        lineas += [f"## {titulo}", "", "| ID | Pts | Segmento | Empresa | Comuna | Problemas del sitio | Servicio | Estado |", "|---|---|---|---|---|---|---|---|"]
        for f in grupo:
            prob = f["problemas"].replace("|", "/").replace("\n", " ")
            if len(prob) > 130:
                prob = prob[:127] + "…"
            lineas.append(f"| {f['id']} | {f['puntaje']} | {f['segmento']} | [{f['empresa']}]({f['fuente']}) | {f['comuna']} | {prob} | {f['servicio_sugerido']} | {f['estado']} |")
        lineas.append("")
    with open(RESUMEN, "w", encoding="utf-8") as fh:
        fh.write("\n".join(lineas))
    nube.guardar_documento("OPORTUNIDADES.md", "\n".join(lineas))
    print("\n".join(lineas))
    return tot["alta"]


def main():
    a = sys.argv[1:]
    if not a:
        sys.exit(__doc__)
    # Bloqueo: varios agentes pueden escribir a la vez sin pisarse.
    os.makedirs(os.path.dirname(ARCHIVO), exist_ok=True)
    with open(ARCHIVO + ".lock", "w") as candado:
        fcntl.flock(candado, fcntl.LOCK_EX)
        _main(a)


def _main(a):
    cmd = a[0]
    if cmd == "agregar":
        crudo = a[1] if len(a) > 1 else sys.stdin.read()
        datos = json.loads(crudo)
        for d in datos if isinstance(datos, list) else [datos]:
            cmd_agregar(d)
    elif cmd == "existe":
        dominio = a[a.index("--dominio") + 1] if "--dominio" in a else ""
        cliente, p = buscar(a[1], dominio)
        if cliente:
            print(f"CLIENTE_ACTUAL {cliente['empresa']}")
        if p:
            print(f"EXISTE {p['id']} {p['empresa']} estado={p['estado']} ultimo_contacto={p['fecha_ultimo_contacto'] or '-'}")
        if not cliente and not p:
            print("NO_EXISTE")
    elif cmd == "estado":
        cmd_estado(a[1], a[2])
    elif cmd == "set":
        cmd_set(a[1], a[2:])
    elif cmd == "listar":
        cmd_listar(a[1:])
    elif cmd == "resumen":
        cmd_resumen()
    elif cmd == "ver":
        filas = nube.rest("GET", f"prospectos?id=eq.{nube.q(a[1])}&select=*")
        if not filas:
            sys.exit(f"ERROR: no existe {a[1]}")
        print(json.dumps(filas[0], ensure_ascii=False, indent=2))
    elif cmd == "auditoria":
        dominio = normalizar_dominio(a[1])
        ruta = os.path.join(RAIZ, "data", "auditorias", f"{dominio}.json")
        if os.path.exists(ruta):
            print(f"Ya está en data/auditorias/{dominio}.json")
        else:
            datos = nube.leer_auditoria(dominio)
            if not datos:
                sys.exit(f"Sin revisión guardada para {dominio}: revísalo con scripts/auditar.py {dominio} --guardar")
            os.makedirs(os.path.dirname(ruta), exist_ok=True)
            with open(ruta, "w", encoding="utf-8") as f:
                json.dump(datos, f, ensure_ascii=False, indent=2)
            print(f"Bajada a data/auditorias/{dominio}.json")
    else:
        sys.exit(__doc__)


if __name__ == "__main__":
    main()
