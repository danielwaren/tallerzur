/** Etiquetas y colores del panel. Las mismas claves que usan los scripts. */

export const ESTADOS: Record<string, { etiqueta: string; clase: string }> = {
  nuevo: { etiqueta: "Nuevo", clase: "bg-slate-100 text-slate-700" },
  borrador_listo: { etiqueta: "Borrador listo", clase: "bg-sky-100 text-sky-800" },
  aprobado: { etiqueta: "Aprobado", clase: "bg-violet-100 text-violet-800" },
  enviado: { etiqueta: "Enviado", clase: "bg-amber-100 text-amber-800" },
  "respondió": { etiqueta: "Respondió", clase: "bg-emerald-100 text-emerald-800" },
  descartado: { etiqueta: "Descartado", clase: "bg-slate-200 text-slate-500 line-through" },
  cliente_actual: { etiqueta: "Cliente actual", clase: "bg-teal-100 text-teal-800" },
};

export const SEGMENTOS: Record<string, string> = {
  turismo: "Turismo y alojamiento",
  comercio: "Comercio",
  servicios: "Servicios",
  organismos: "Organismos",
};

export const SERVICIOS: Record<string, { etiqueta: string; clase: string }> = {
  desarrollo: { etiqueta: "Desarrollo web", clase: "bg-green-100 text-green-900" },
  mantencion: { etiqueta: "Mantención", clase: "bg-amber-100 text-amber-900" },
  digitales: { etiqueta: "Servicios digitales", clase: "bg-indigo-100 text-indigo-900" },
};

export const PRIORIDADES: Record<string, { etiqueta: string; punto: string; clase: string }> = {
  alta: { etiqueta: "Alta", punto: "🔴", clase: "text-red-700" },
  media: { etiqueta: "Media", punto: "🟠", clase: "text-orange-600" },
  baja: { etiqueta: "Baja", punto: "⚪", clase: "text-slate-500" },
};
