---
description: Cambia el estado de un prospecto (enviado, respondió, descartado…)
argument-hint: "Z-0001 enviado"
---

Ejecuta `python3 scripts/prospectos.py estado $ARGUMENTS`. Los estados válidos son: nuevo, borrador_listo, aprobado, enviado, respondió, descartado, cliente_actual. Si es `respondió`, pregúntame qué dijeron y guárdalo en notas con `python3 scripts/prospectos.py set ID "notas=…"`. Si se convierte en cliente, agrégalo también en el panel, en «Clientes actuales».
