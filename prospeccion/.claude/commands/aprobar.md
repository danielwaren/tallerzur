---
description: Marca un prospecto como aprobado (fase 2, borrador en Gmail si hay conector)
argument-hint: "Z-0001"
---

1. Revisa que **$ARGUMENTS** exista, tenga borrador, tenga correo de destino y que el borrador **no** tenga ningún `[PENDIENTE: …]` (por ejemplo, la firma). Si lo tiene, no lo apruebes: dime qué falta.
2. Si la revisión del sitio tiene más de 30 días, avísame: puede que ya lo hayan arreglado.
3. `python3 scripts/prospectos.py estado $ARGUMENTS aprobado`
4. Fase 2: si hay un conector o servidor MCP de Gmail disponible, crea **un borrador** (nunca lo envíes) con el destinatario, el asunto y el cuerpo del archivo de borrador. Si no hay ninguno, dilo y muéstrame el correo listo para copiar. También puedo usar el botón «Abrir en mi correo» de la web.
