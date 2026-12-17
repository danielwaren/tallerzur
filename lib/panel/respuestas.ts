import { requestAutorizado } from "./sesion";

/** Redirección 303 tras un POST de formulario, con un aviso opcional. */
export function volverA(request: Request, ruta: string, aviso?: string): Response {
  const url = new URL(ruta, request.url);
  if (aviso) url.searchParams.set("aviso", aviso);
  return new Response(null, { status: 303, headers: { Location: url.pathname + url.search, "Cache-Control": "no-store" } });
}

/** Segunda barrera (además del proxy): toda ruta de /api/panel exige sesión. */
export async function exigirSesion(request: Request): Promise<Response | null> {
  if (await requestAutorizado(request)) return null;
  return Response.json({ ok: false, message: "Sin sesión" }, { status: 401 });
}

/** Lee un formulario urlencoded o multipart como objeto de strings. */
export async function leerFormulario(request: Request): Promise<Record<string, string>> {
  const form = await request.formData();
  const salida: Record<string, string> = {};
  form.forEach((v, k) => {
    if (typeof v === "string") salida[k] = v;
  });
  return salida;
}
