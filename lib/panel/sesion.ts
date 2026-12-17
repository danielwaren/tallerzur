/**
 * Sesión del panel: una sola contraseña (PANEL_PASSWORD) y una cookie
 * firmada con HMAC-SHA256. La llave de firma se deriva de la contraseña, así
 * que cambiar la contraseña cierra todas las sesiones abiertas.
 *
 * Solo usa Web Crypto: corre igual en el proxy, en Node y en workerd.
 */
import { readEnv } from "./env";

export const COOKIE_SESION = "tz_panel";
export const DURACION_SESION_S = 60 * 60 * 24 * 30; // 30 días

const enc = new TextEncoder();

function aHex(buf: ArrayBuffer): string {
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function llave(password: string): Promise<CryptoKey> {
  const material = await crypto.subtle.digest("SHA-256", enc.encode(`tallerzur-panel:${password}`));
  return crypto.subtle.importKey("raw", material, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
}

async function firmar(password: string, texto: string): Promise<string> {
  return aHex(await crypto.subtle.sign("HMAC", await llave(password), enc.encode(texto)));
}

/** Compara sin cortar en la primera diferencia. */
function iguales(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function passwordPanel(): Promise<string | undefined> {
  const p = await readEnv("PANEL_PASSWORD");
  return p && p.length >= 8 ? p : undefined;
}

export async function passwordCorrecta(intento: string): Promise<boolean> {
  const real = await passwordPanel();
  if (!real) return false;
  // Se comparan las firmas (largo fijo) para no filtrar el largo de la clave.
  return iguales(await firmar(real, `pw:${intento}`), await firmar(real, `pw:${real}`));
}

export async function crearSesion(): Promise<string | null> {
  const password = await passwordPanel();
  if (!password) return null;
  const vence = Math.floor(Date.now() / 1000) + DURACION_SESION_S;
  return `${vence}.${await firmar(password, `sesion:${vence}`)}`;
}

export async function sesionValida(valor: string | undefined | null): Promise<boolean> {
  if (!valor) return false;
  const password = await passwordPanel();
  if (!password) return false;
  const [venceTxt, firma] = valor.split(".");
  const vence = Number(venceTxt);
  if (!Number.isFinite(vence) || vence < Date.now() / 1000 || !firma) return false;
  return iguales(firma, await firmar(password, `sesion:${vence}`));
}

/** Lee la cookie de sesión de un Request (route handlers). */
export function cookieDe(request: Request, nombre: string): string | undefined {
  const header = request.headers.get("cookie") ?? "";
  for (const parte of header.split(";")) {
    const [k, ...v] = parte.trim().split("=");
    if (k === nombre) return decodeURIComponent(v.join("="));
  }
  return undefined;
}

export async function requestAutorizado(request: Request): Promise<boolean> {
  return sesionValida(cookieDe(request, COOKIE_SESION));
}
