import { ESTADOS } from "@/lib/panel/constantes";
import { actualizarProspecto, hoy, type CambioProspecto } from "@/lib/panel/datos";
import { exigirSesion, leerFormulario, volverA } from "@/lib/panel/respuestas";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  const bloqueo = await exigirSesion(request);
  if (bloqueo) return bloqueo;

  const { id } = await params;
  if (!/^Z-\d{4,}$/.test(id)) return volverA(request, "/panel");
  const f = await leerFormulario(request);
  const ficha = `/panel/prospecto/${id}`;

  try {
    if (f.accion === "estado" && f.estado && f.estado in ESTADOS) {
      const cambios: CambioProspecto = { estado: f.estado };
      if (f.estado === "enviado" || f.estado === "respondió") cambios.fecha_ultimo_contacto = hoy();
      await actualizarProspecto(id, cambios);
      return volverA(request, ficha, `Estado cambiado a «${ESTADOS[f.estado].etiqueta}».`);
    }
    if (f.accion === "notas") {
      await actualizarProspecto(id, { notas: (f.notas ?? "").trim().slice(0, 5000) });
      return volverA(request, ficha, "Notas guardadas.");
    }
  } catch (error) {
    console.error("[panel] no se pudo actualizar", id, error);
    return volverA(request, ficha, "No se pudo guardar. Intenta de nuevo.");
  }
  return volverA(request, ficha);
}
