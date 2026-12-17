# Prospección B2B · TallerZur

Agentes que buscan sitios web descuidados de empresas de Aysén, los revisan con evidencia y preparan un correo personalizado. **Nada se envía solo.**

Todo se revisa en el panel privado del sitio: **https://www.tallerzur.cl/panel** (contraseña en `PANEL_PASSWORD`). Los datos viven en Supabase (`supabase/esquema.sql` en la raíz del repo).

## Cada semana

1. **Buscar** (en tu computador): en una terminal, dentro de esta carpeta `prospeccion/`, ejecuta `claude` y escribe `/buscar todos` (o `/buscar turismo Cisnes`).
2. **Revisar**: abre el panel, desde el computador o el celular. Empieza por prioridad alta.
3. **Comprobar**: abre tú el sitio del prospecto. Los sitios cambian.
4. **Aprobar y enviar**: *Aprobar* → *Abrir en mi correo* (o copiar). Envías tú. Después, *Ya lo envié*.
5. **Seguimiento**: si escriben por el formulario de tallerzur.cl, aparecen en *Mensajes del sitio* y quedan como *Respondió*.

Comandos en Claude Code: `/buscar`, `/auditar dominio.cl`, `/oportunidades`, `/redactar Z-0001`, `/aprobar Z-0001`, `/marcar Z-0001 enviado`.

## Requisitos

- Python 3 (sin paquetes extra) y el Firefox de snap con geckodriver para la prueba en celular de `auditar.py`.
- `SUPABASE_URL` y `SUPABASE_SECRET_KEY` en el `.env.local` de la raíz del sitio.

## Archivos

| Archivo | Qué es |
|---|---|
| `scripts/prospectos.py` | Agrega, deduplica y actualiza prospectos en Supabase |
| `scripts/auditar.py` | Revisa un sitio; con `--guardar` deja la revisión en `data/auditorias/` y la sube al panel |
| `scripts/nube.py` | Conexión con Supabase |
| `borradores/`, `data/` | Copias de trabajo locales (no van a GitHub) |
| `CLAUDE.md` | Datos de TallerZur y reglas para los agentes |
