import { descargarObjeto } from "@/lib/panel/supabase";
import { exigirSesion } from "@/lib/panel/respuestas";

/** Sirve una captura privada del bucket "capturas" de Supabase (solo PNG). */
export async function GET(request: Request, { params }: { params: Promise<{ archivo: string }> }): Promise<Response> {
  const bloqueo = await exigirSesion(request);
  if (bloqueo) return bloqueo;
  const { archivo } = await params;
  const nombre = decodeURIComponent(archivo);
  if (!/^[\w.-]+\.png$/.test(nombre)) return new Response("No existe", { status: 404 });
  const res = await descargarObjeto("capturas", nombre).catch(() => null);
  if (!res) return new Response("No existe", { status: 404 });
  return new Response(res.body, { headers: { "Content-Type": "image/png", "Cache-Control": "private, max-age=3600" } });
}
