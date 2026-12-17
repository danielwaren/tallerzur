import { ESTADOS, PRIORIDADES } from "@/lib/panel/constantes";

export function Prioridad({ prioridad, puntaje }: { prioridad: string; puntaje: number | string }) {
  const p = PRIORIDADES[prioridad];
  if (!p) return <span className="tabular-nums text-slate-500">{puntaje}</span>;
  return (
    <span className={`inline-flex items-center gap-1 font-semibold tabular-nums ${p.clase}`} title={`Prioridad ${p.etiqueta}`}>
      {p.punto} {puntaje}
    </span>
  );
}

export function Estado({ estado }: { estado: string }) {
  const e = ESTADOS[estado] ?? { etiqueta: estado, clase: "bg-slate-100" };
  return <span className={`inline-block whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${e.clase}`}>{e.etiqueta}</span>;
}
