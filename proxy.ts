import { NextResponse, type NextRequest } from "next/server";
import { COOKIE_SESION, sesionValida } from "@/lib/panel/sesion";

/**
 * Dos trabajos:
 * 1. /panel y /api/panel solo con sesión (salvo la página de entrada).
 * 2. Si alguien llega desde un correo de prospección (https://www.tallerzur.cl/?ref=Z-0001),
 *    se guarda el código en una cookie para reconocerlo si después escribe
 *    por el formulario.
 */
export async function proxy(request: NextRequest) {
  const { pathname, searchParams } = request.nextUrl;

  if (pathname.startsWith("/panel") || pathname.startsWith("/api/panel")) {
    const libre = pathname === "/panel/entrar" || pathname === "/api/panel/entrar";
    if (!libre && !(await sesionValida(request.cookies.get(COOKIE_SESION)?.value))) {
      if (pathname.startsWith("/api/")) {
        return NextResponse.json({ ok: false, message: "Sin sesión" }, { status: 401 });
      }
      const destino = new URL("/panel/entrar", request.url);
      if (pathname !== "/panel") destino.searchParams.set("volver", pathname);
      return NextResponse.redirect(destino, 303);
    }
    const res = NextResponse.next();
    res.headers.set("X-Robots-Tag", "noindex, nofollow");
    res.headers.set("Cache-Control", "private, no-store");
    return res;
  }

  const ref = searchParams.get("ref");
  if (ref && /^Z-\d{4,}$/.test(ref)) {
    const res = NextResponse.next();
    res.cookies.set("tz_ref", ref, { maxAge: 60 * 60 * 24 * 60, path: "/", sameSite: "lax", httpOnly: true, secure: request.nextUrl.protocol === "https:" });
    return res;
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/", "/panel", "/panel/:path*", "/api/panel/:path*"],
};
