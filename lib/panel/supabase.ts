/**
 * Acceso a Supabase solo desde el servidor, con la clave secreta, por la API
 * REST (PostgREST y Storage) con `fetch`: sin SDK, corre en Vercel y en
 * workerd. Las tablas tienen RLS sin políticas: la clave pública no ve nada.
 */
import { readEnv } from "./env";

export class SinSupabase extends Error {
  constructor() {
    super("Falta SUPABASE_URL o SUPABASE_SECRET_KEY");
  }
}

async function config() {
  const url = (await readEnv("SUPABASE_URL"))?.replace(/\/+$/, "").replace(/\/rest\/v1$/, "");
  const key = await readEnv("SUPABASE_SECRET_KEY");
  if (!url || !key) throw new SinSupabase();
  return { url, key };
}

export async function supabaseConfigurado(): Promise<boolean> {
  try {
    await config();
    return true;
  } catch {
    return false;
  }
}

function headers(key: string, extra: Record<string, string> = {}) {
  return { apikey: key, Authorization: `Bearer ${key}`, ...extra };
}

/** GET/POST/PATCH/DELETE a /rest/v1/<ruta>. Devuelve el JSON (o null). */
export async function rest<T = unknown>(
  ruta: string,
  init: { method?: string; body?: unknown; prefer?: string } = {},
): Promise<T> {
  const { url, key } = await config();
  const res = await fetch(`${url}/rest/v1/${ruta}`, {
    method: init.method ?? "GET",
    headers: headers(key, {
      "Content-Type": "application/json",
      ...(init.prefer ? { Prefer: init.prefer } : {}),
    }),
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    cache: "no-store",
  });
  if (!res.ok) {
    throw new Error(`Supabase ${init.method ?? "GET"} ${ruta.split("?")[0]}: ${res.status} ${await res.text().catch(() => "")}`);
  }
  const texto = await res.text();
  return (texto ? JSON.parse(texto) : null) as T;
}

/** Descarga un objeto privado de Storage (para servir capturas). */
export async function descargarObjeto(bucket: string, ruta: string): Promise<Response | null> {
  const { url, key } = await config();
  const res = await fetch(`${url}/storage/v1/object/${bucket}/${ruta.split("/").map(encodeURIComponent).join("/")}`, {
    headers: headers(key),
    cache: "no-store",
  });
  return res.ok ? res : null;
}
