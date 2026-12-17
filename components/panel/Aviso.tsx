import { SinSupabase } from "@/lib/panel/supabase";

export function Aviso({ texto }: { texto?: string }) {
  if (!texto) return null;
  return <div className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm text-emerald-800">{texto}</div>;
}

/** Lo que se muestra si Supabase no está conectado o falla. */
export function ErrorDatos({ error }: { error: unknown }) {
  const sinConfig = error instanceof SinSupabase;
  if (!sinConfig) console.error("[panel]", error);
  return (
    <div className="rounded-xl border border-amber-300 bg-amber-50 p-6 text-sm text-amber-900">
      <p className="font-semibold">{sinConfig ? "Falta conectar la base de datos" : "No se pudo leer la base de datos"}</p>
      <p className="mt-1">
        {sinConfig
          ? "Agrega SUPABASE_URL y SUPABASE_SECRET_KEY a las variables de entorno (en tu computador, en .env.local; en Vercel, en Settings → Environment Variables)."
          : "Supabase respondió con un error. Revisa que hayas corrido supabase/esquema.sql y que la clave secreta sea la correcta."}
      </p>
    </div>
  );
}

export function param(v: string | string[] | undefined): string {
  return (Array.isArray(v) ? v[0] : v) ?? "";
}
