import { agregarCliente, eliminarCliente } from "@/lib/panel/datos";
import { SEGMENTOS } from "@/lib/panel/constantes";
import { exigirSesion, leerFormulario, volverA } from "@/lib/panel/respuestas";

export async function POST(request: Request): Promise<Response> {
  const bloqueo = await exigirSesion(request);
  if (bloqueo) return bloqueo;
  const f = await leerFormulario(request);
  try {
    if (f.accion === "eliminar" && Number(f.id) > 0) {
      await eliminarCliente(Number(f.id));
      return volverA(request, "/panel/clientes", "Cliente quitado.");
    }
    const empresa = (f.empresa ?? "").trim().slice(0, 200);
    if (f.accion === "agregar" && empresa) {
      await agregarCliente({
        empresa,
        dominio: (f.dominio ?? "").trim().toLowerCase().replace(/^https?:\/\/(www\.)?/, "").split("/")[0].slice(0, 200),
        segmento: f.segmento && f.segmento in SEGMENTOS ? f.segmento : "",
        notas: (f.notas ?? "").trim().slice(0, 1000),
      });
      return volverA(request, "/panel/clientes", `Se agregó «${empresa}».`);
    }
  } catch (error) {
    console.error("[panel] clientes", error);
    return volverA(request, "/panel/clientes", "No se pudo guardar. Intenta de nuevo.");
  }
  return volverA(request, "/panel/clientes");
}
