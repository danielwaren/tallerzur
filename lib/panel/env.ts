/**
 * Variables de entorno del panel. Primero `process.env` (Node, Vercel y
 * workerd con nodejs_compat), después los bindings de `cloudflare:workers`
 * (dev local). Mismo criterio que app/api/contacto/route.ts.
 */
export async function readEnv(name: string): Promise<string | undefined> {
  const fromProcess = typeof process !== "undefined" ? process.env?.[name] : undefined;
  if (fromProcess) return fromProcess;
  try {
    const specifier = "cloudflare:workers";
    const mod = (await import(/* @vite-ignore */ specifier)) as { env?: Record<string, unknown> };
    const value = mod.env?.[name];
    return typeof value === "string" && value ? value : undefined;
  } catch {
    return undefined;
  }
}
