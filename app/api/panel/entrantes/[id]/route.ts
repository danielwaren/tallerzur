import { marcarEntrante } from "@/lib/panel/datos";
import { exigirSesion, leerFormulario, volverA } from "@/lib/panel/respuestas";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  const bloqueo = await exigirSesion(request);
  if (bloqueo) return bloqueo;
  const { id } = await params;
  const f = await leerFormulario(request);
  if (Number(id) > 0) await marcarEntrante(Number(id), f.leido === "1").catch((e) => console.error("[panel] entrante", e));
  return volverA(request, "/panel/entrantes");
}
