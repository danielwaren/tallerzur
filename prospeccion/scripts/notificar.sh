#!/usr/bin/env bash
# Muestra un aviso de escritorio (Ubuntu) si hay oportunidades de prioridad alta nuevas.
# Uso: scripts/notificar.sh
cd "$(dirname "$0")/.." || exit 1
ALTAS=$(cd scripts && python3 - <<'PY'
import nube
filas = [r for r in nube.leer_prospectos(["empresa", "puntaje", "dominio", "prioridad", "estado"])
         if r["prioridad"] == "alta" and r["estado"] in ("nuevo", "borrador_listo")]
print(len(filas))
for r in filas[:5]:
    print(f"• {r['empresa']} ({r['puntaje']}) — {r['dominio'] or 'sin sitio'}")
PY
)
N=$(echo "$ALTAS" | head -1)
if [ "${N:-0}" -gt 0 ]; then
  if command -v notify-send >/dev/null; then
    notify-send -u critical -a "TallerZur" "🔴 $N sitio(s) con prioridad alta" "$(echo "$ALTAS" | tail -n +2)
Abre https://www.tallerzur.cl/panel"
  fi
  echo "Aviso enviado: $N oportunidades de prioridad alta."
  echo "$ALTAS" | tail -n +2
else
  echo "Sin oportunidades nuevas de prioridad alta."
fi
