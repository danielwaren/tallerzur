import { COOKIE_SESION, DURACION_SESION_S, crearSesion, passwordCorrecta, passwordPanel } from "@/lib/panel/sesion";
import { leerFormulario, volverA } from "@/lib/panel/respuestas";

export async function POST(request: Request): Promise<Response> {
  const f = await leerFormulario(request).catch(() => ({}) as Record<string, string>);
  const volver = f.volver?.startsWith("/panel") && !f.volver.startsWith("//") ? f.volver : "/panel";

  if (!(await passwordPanel())) return volverA(request, "/panel/entrar?error=config");
  if (!(await passwordCorrecta(f.password ?? ""))) {
    // Frena un poco los intentos a ciegas.
    await new Promise((r) => setTimeout(r, 800));
    const url = new URL("/panel/entrar", request.url);
    url.searchParams.set("error", "1");
    if (volver !== "/panel") url.searchParams.set("volver", volver);
    return volverA(request, url.pathname + url.search);
  }

  const sesion = await crearSesion();
  const seguro = new URL(request.url).protocol === "https:" ? "; Secure" : "";
  return new Response(null, {
    status: 303,
    headers: {
      Location: volver,
      "Set-Cookie": `${COOKIE_SESION}=${sesion}; Path=/; Max-Age=${DURACION_SESION_S}; HttpOnly; SameSite=Lax${seguro}`,
      "Cache-Control": "no-store",
    },
  });
}
