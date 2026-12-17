---
description: Rehace el borrador de un prospecto
argument-hint: "Z-0001 [indicaciones]"
---

Rehace el borrador de **$ARGUMENTS** con el subagente `redactor`. Si la revisión en `data/auditorias/` no está, bájala con `python3 scripts/prospectos.py auditoria dominio.cl`. Si tiene más de 30 días, pide antes al `auditor` que vuelva a revisar el sitio (los sitios cambian). Si después del ID hay indicaciones (por ejemplo, "más corto" o "enfócate en la mantención"), aplícalas. Sobrescribe el archivo de borrador existente, vuelve a registrarlo con `python3 scripts/prospectos.py set ID borrador=archivo.md` (así se actualiza en el panel), deja el estado en `borrador_listo` y muéstrame el resultado.
