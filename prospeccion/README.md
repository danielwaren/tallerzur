# Prospección B2B · TallerZur

Agentes que buscan sitios web descuidados de empresas de Aysén, los revisan con evidencia y preparan un correo personalizado. **Nada se envía solo.**

Todo se revisa en el panel privado del sitio: **https://www.tallerzur.cl/panel** (contraseña en `PANEL_PASSWORD`). Los datos viven en Supabase (`supabase/esquema.sql` en la raíz del repo).

## Cada semana

1. **Buscar** (en tu computador): en una terminal, dentro de esta carpeta `prospeccion/`, ejecuta `claude` y escribe `/buscar todos` (o `/buscar turismo Cisnes`).
2. **Revisar**: abre el panel, desde el computador o el celular. Empieza por prioridad alta.
3. **Comprobar**: abre tú el sitio del prospecto. Los sitios cambian.
4. **Aprobar y enviar**: *Aprobar* → *Abrir en mi correo* (o copiar). Envías tú. Después, *Ya lo envié*.
5. **Seguimiento**: si escriben por el formulario de tallerzur.cl, aparecen en *Mensajes del sitio* y quedan como *Respondió*.

Comandos en Claude Code: `/buscar`, `/licitaciones`, `/auditar dominio.cl`, `/oportunidades`, `/redactar Z-0001`, `/aprobar Z-0001`, `/marcar Z-0001 enviado`.

## Licitaciones web en Mercado Público (todo Chile)

`/licitaciones` (o `/licitaciones 60` para mirar 60 días atrás) busca en la API oficial de ChileCompra las licitaciones de sitios web **declaradas desiertas** y las **abiertas**, en todo Chile. Deja la lista en `LICITACIONES.md` y en el panel (**https://www.tallerzur.cl/panel/licitaciones**), marca las desiertas que el organismo ya volvió a licitar y anota por qué quedó desierta cada una.

Sin Claude: `python3 scripts/licitaciones.py buscar --dias 30`.

**Sin ticket** también funciona, pero parcial: el agente busca códigos en mercadopublico.cl y los revisa con la API pública OCDS (`python3 scripts/licitaciones.py revisar 1234-56-LE26 ...`). Con el ticket la búsqueda recorre todo Chile.

Necesita `MERCADOPUBLICO_TICKET` en el `.env.local` de la raíz del sitio: es gratis, uno por persona, y se pide con Clave Única en https://api.mercadopublico.cl/modules/IniciarSesion.aspx (llega por correo). La API permite 10.000 consultas al día; una búsqueda de 30 días usa unas 30 a 60.

## Requisitos

- Python 3 (sin paquetes extra) y el Firefox de snap con geckodriver para la prueba en celular de `auditar.py`.
- `SUPABASE_URL` y `SUPABASE_SECRET_KEY` en el `.env.local` de la raíz del sitio.

## Archivos

| Archivo | Qué es |
|---|---|
| `scripts/prospectos.py` | Agrega, deduplica y actualiza prospectos en Supabase |
| `scripts/auditar.py` | Revisa un sitio; con `--guardar` deja la revisión en `data/auditorias/` y la sube al panel |
| `scripts/nube.py` | Conexión con Supabase |
| `scripts/licitaciones.py` | Licitaciones web en Mercado Público (desiertas y abiertas, todo Chile) |
| `borradores/`, `data/` | Copias de trabajo locales (no van a GitHub) |
| `CLAUDE.md` | Datos de TallerZur y reglas para los agentes |
