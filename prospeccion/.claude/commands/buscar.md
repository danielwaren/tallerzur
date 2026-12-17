---
description: Busca sitios web descuidados en Aysén y actualiza los prospectos del panel (turismo | comercio | servicios | organismos | todos)
argument-hint: "[turismo|comercio|servicios|organismos|todos] [comuna opcional]"
---

Pedido: **$ARGUMENTS** (si está vacío, usa `todos`). Si viene una comuna (por ejemplo "turismo Cisnes"), pásala a los exploradores para que se concentren ahí.

1. Lanza los exploradores que correspondan, en paralelo cuando sean varios:
   - `turismo` → `explorador-turismo`
   - `comercio` → `explorador-comercio`
   - `servicios` → `explorador-servicios`
   - `organismos` → `explorador-organismos`
   - `todos` → los cuatro
2. Pasa los resultados de cada uno al `auditor`, que revisa cada sitio, puntúa y lo agrega a los prospectos.
3. Para cada prospecto nuevo con prioridad alta o media (y que no sea `cliente_actual` ni organismo con licitación abierta), lanza al `redactor`.
4. Ejecuta `python3 scripts/prospectos.py resumen` y luego `bash scripts/notificar.sh`.
5. Muéstrame en la terminal el resumen ordenado por prioridad, las 5 mejores oportunidades con su borrador, y las preguntas pendientes para mí. Recuérdame que puedo revisarlas en https://www.tallerzur.cl/panel.

Nunca envíes nada.
