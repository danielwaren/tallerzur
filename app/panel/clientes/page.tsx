import { Marco } from "@/components/panel/Marco";
import { Aviso, ErrorDatos, param } from "@/components/panel/Aviso";
import { SEGMENTOS } from "@/lib/panel/constantes";
import { leerClientes, type Cliente } from "@/lib/panel/datos";

export const dynamic = "force-dynamic";
export const metadata = { title: "Clientes actuales" };

export default async function Clientes({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const q = await searchParams;
  let clientes: Cliente[];
  try {
    clientes = await leerClientes();
  } catch (error) {
    return <Marco activo="/panel/clientes"><ErrorDatos error={error} /></Marco>;
  }
  const campo = "rounded-md border border-slate-300 px-2 py-1.5 text-sm";

  return (
    <Marco activo="/panel/clientes">
      <div className="max-w-3xl">
        <h1 className="text-2xl font-bold text-slate-900">Clientes actuales</h1>
        <p className="mt-1 text-sm text-slate-600">
          Los agentes revisan esta lista antes de proponer un prospecto. Si encuentran a uno de estos clientes, lo registran como «Cliente actual» y no preparan un correo de prospección.
        </p>
        <Aviso texto={param(q.aviso)} />

        <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
              <tr><th className="px-3 py-2">Empresa</th><th className="px-3 py-2">Dominio</th><th className="px-3 py-2">Segmento</th><th className="px-3 py-2">Notas</th><th /></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {clientes.map((c) => (
                <tr key={c.id}>
                  <td className="px-3 py-2 font-medium">{c.empresa}</td>
                  <td className="px-3 py-2 text-slate-500">{c.dominio || "—"}</td>
                  <td className="px-3 py-2">{SEGMENTOS[c.segmento] ?? c.segmento}</td>
                  <td className="px-3 py-2 text-slate-500">{c.notas}</td>
                  <td className="px-3 py-2 text-right">
                    <form method="post" action="/api/panel/clientes">
                      <input type="hidden" name="accion" value="eliminar" />
                      <input type="hidden" name="id" value={c.id} />
                      <button className="text-xs text-slate-400 hover:text-red-600">Quitar</button>
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <form method="post" action="/api/panel/clientes" className="mt-6 grid gap-3 rounded-xl border border-slate-200 bg-white p-5 sm:grid-cols-2">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500 sm:col-span-2">Agregar cliente</h2>
          <input type="hidden" name="accion" value="agregar" />
          <input name="empresa" required placeholder="Nombre de la empresa" className={campo} />
          <input name="dominio" placeholder="Sitio web (opcional), ej. empresa.cl" className={campo} />
          <select name="segmento" className={campo}>
            {Object.entries(SEGMENTOS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          <input name="notas" placeholder="Notas" className={campo} />
          <button className="rounded-md bg-green-700 px-4 py-1.5 text-sm font-medium text-white hover:bg-green-800 sm:col-span-2 sm:justify-self-start">Agregar</button>
        </form>
      </div>
    </Marco>
  );
}
