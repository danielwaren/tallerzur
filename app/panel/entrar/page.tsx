import { param } from "@/components/panel/Aviso";

export const dynamic = "force-dynamic";
export const metadata = { title: "Entrar" };

export default async function Entrar({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const q = await searchParams;
  const volver = param(q.volver);
  const error = param(q.error);
  return (
    <main className="grid min-h-screen place-items-center px-4">
      <form method="post" action="/api/panel/entrar" className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <p className="text-3xl" aria-hidden>🌲</p>
        <h1 className="mt-2 text-xl font-bold text-slate-900">Panel de TallerZur</h1>
        <p className="mt-1 text-sm text-slate-500">Acceso privado.</p>
        {error && (
          <p className="mt-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-800">
            {error === "config" ? "El panel no tiene contraseña configurada (PANEL_PASSWORD)." : "Contraseña incorrecta."}
          </p>
        )}
        <input type="hidden" name="volver" value={volver} />
        <label className="mt-4 block text-sm">
          <span className="text-slate-600">Contraseña</span>
          <input type="password" name="password" required autoFocus autoComplete="current-password" className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2" />
        </label>
        <button className="mt-4 w-full rounded-md bg-green-700 px-4 py-2 font-medium text-white hover:bg-green-800">Entrar</button>
      </form>
    </main>
  );
}
