import { COOKIE_SESION } from "@/lib/panel/sesion";

export async function POST(): Promise<Response> {
  return new Response(null, {
    status: 303,
    headers: {
      Location: "/panel/entrar",
      "Set-Cookie": `${COOKIE_SESION}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax`,
      "Cache-Control": "no-store",
    },
  });
}
