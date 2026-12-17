import Link from "next/link";
import { Marco } from "@/components/panel/Marco";
import { Aviso, ErrorDatos, param } from "@/components/panel/Aviso";
import { Estado, Prioridad } from "@/components/panel/Insignias";
import { ESTADOS, PRIORIDADES, SEGMENTOS, SERVICIOS } from "@/lib/panel/constantes";
import { contarEntrantesSinLeer, leerProspectos, type Prospecto } from "@/lib/panel/datos";

export const dynamic = "force-dynamic";
export const metadata = { title: "Prospectos" };

type Busqueda = Promise<Record<string, string | string[] | undefined>>;

export default async function PanelProspectos({ searchParams }: { searchParams: Busqueda }) {
  const q = await searchParams;
  const f = {
    seg: param(q.seg),
    prio: param(q.prio),
    estado: param(q.estado),
    texto: param(q.q).trim().toLowerCase(),
  };

  let todos: Prospecto[];
  let sinLeer = 0;
  try {
    [todos, sinLeer] = await Promise.all([leerProspectos(), contarEntrantesSinLeer()]);
  } catch (error) {
    return <Marco activo="/panel"><ErrorDatos error={error} /></Marco>;
  }

  const orden: Record<string, number> = { alta: 0, media: 1, baja: 2 };
  const lista = todos
    .filter((p) => !f.seg || p.segmento === f.seg)
    .filter((p) => !f.prio || p.prioridad === f.prio)
    .filter((p) => (f.estado ? p.estado === f.estado : p.estado !== "descartado"))
    .filter((p) => !f.texto || `${p.empresa} ${p.problemas} ${p.comuna} ${p.rubro} ${p.dominio} ${p.id}`.toLowerCase().includes(f.texto))
    .sort((a, b) => (orden[a.prioridad] ?? 3) - (orden[b.prioridad] ?? 3) || b.puntaje - a.puntaje);

  const activos = todos.filter((p) => p.estado !== "descartado");
  const tarjetas = [
    { titulo: "Prioridad alta por revisar", valor: activos.filter((p) => p.prioridad === "alta" && ["nuevo", "borrador_listo"].includes(p.estado)).length, clase: "border-red-200 bg-red-50 text-red-800", href: "/panel?prio=alta" },
    { titulo: "Borradores listos", valor: activos.filter((p) => p.estado === "borrador_listo").length, clase: "border-sky-200 bg-sky-50 text-sky-800", href: "/panel?estado=borrador_listo" },
    { titulo: "Aprobados por enviar", valor: activos.filter((p) => p.estado === "aprobado").length, clase: "border-violet-200 bg-violet-50 text-violet-800", href: "/panel?estado=aprobado" },
    { titulo: "Esperando respuesta", valor: activos.filter((p) => p.estado === "enviado").length, clase: "border-amber-200 bg-amber-50 text-amber-800", href: "/panel?estado=enviado" },
    { titulo: "Respondieron", valor: activos.filter((p) => p.estado === "respondió").length, clase: "border-emerald-200 bg-emerald-50 text-emerald-800", href: "/panel?estado=respondió" },
  ];
  const porSegmento = Object.entries(SEGMENTOS).map(([k, v]) => ({ k, v, n: activos.filter((p) => p.segmento === k).length }));
  const chip = (activo: boolean) =>
    `rounded-full border px-3 py-1 ${activo ? "border-green-700 bg-green-700 text-white" : "border-slate-300 bg-white hover:bg-slate-100"}`;

  return (
    <Marco activo="/panel" sinLeer={sinLeer}>
      <Aviso texto={param(q.aviso)} />
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {tarjetas.map((t) => (
          <Link key={t.titulo} href={t.href} className={`rounded-xl border p-4 transition hover:shadow-sm ${t.clase}`}>
            <div className="text-3xl font-bold tabular-nums">{t.valor}</div>
            <div className="text-sm">{t.titulo}</div>
          </Link>
        ))}
      </section>

      <section className="mt-4 flex flex-wrap gap-2 text-sm">
        <Link href="/panel" className={chip(!f.seg)}>
          Todos <span className="opacity-70">{activos.length}</span>
        </Link>
        {porSegmento.map((s) => (
          <Link key={s.k} href={`/panel?seg=${s.k}`} className={chip(f.seg === s.k)}>
            {s.v} <span className="opacity-70">{s.n}</span>
          </Link>
        ))}
      </section>

      <form method="get" action="/panel" className="mt-4 flex flex-wrap items-end gap-3 rounded-xl border border-slate-200 bg-white p-3 text-sm">
        {f.seg && <input type="hidden" name="seg" value={f.seg} />}
        <label className="flex flex-col gap-1">
          <span className="text-xs text-slate-500">Buscar</span>
          <input name="q" defaultValue={param(q.q)} placeholder="Empresa, problema, comuna…" className="w-64 max-w-full rounded-md border border-slate-300 px-2 py-1.5" />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-xs text-slate-500">Prioridad</span>
          <select name="prio" defaultValue={f.prio} className="rounded-md border border-slate-300 px-2 py-1.5">
            <option value="">Todas</option>
            {Object.entries(PRIORIDADES).map(([k, v]) => <option key={k} value={k}>{v.punto} {v.etiqueta}</option>)}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-xs text-slate-500">Estado</span>
          <select name="estado" defaultValue={f.estado} className="rounded-md border border-slate-300 px-2 py-1.5">
            <option value="">Todos (sin descartados)</option>
            {Object.entries(ESTADOS).map(([k, v]) => <option key={k} value={k}>{v.etiqueta}</option>)}
          </select>
        </label>
        <button className="rounded-md bg-green-700 px-4 py-1.5 font-medium text-white hover:bg-green-800">Filtrar</button>
        <Link href="/panel" className="py-1.5 text-slate-500 hover:underline">Limpiar</Link>
      </form>

      <section className="mt-4 overflow-hidden rounded-xl border border-slate-200 bg-white">
        {lista.length === 0 ? (
          <div className="p-10 text-center text-slate-500">
            {todos.length === 0 ? (
              <>
                <p className="text-lg font-medium text-slate-700">Aún no hay prospectos</p>
                <p className="mt-1">En tu computador, dentro de la carpeta del sitio, ejecuta <code>claude</code> y escribe <code>/buscar todos</code>.</p>
              </>
            ) : <p>Ningún prospecto coincide con los filtros.</p>}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-3 py-2">Puntaje</th>
                  <th className="px-3 py-2">Empresa</th>
                  <th className="px-3 py-2">Segmento</th>
                  <th className="px-3 py-2">Problemas del sitio</th>
                  <th className="px-3 py-2">Servicio</th>
                  <th className="px-3 py-2">Estado</th>
                  <th className="px-3 py-2">Revisado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {lista.map((p) => (
                  <tr key={p.id} className="hover:bg-green-50/60">
                    <td className="px-3 py-2"><Prioridad prioridad={p.prioridad} puntaje={p.puntaje} /></td>
                    <td className="px-3 py-2">
                      <Link href={`/panel/prospecto/${p.id}`} className="font-medium text-green-800 hover:underline">{p.empresa}</Link>
                      <div className="text-xs text-slate-400">{p.id}{p.comuna && ` · ${p.comuna}`}{p.dominio ? ` · ${p.dominio}` : " · sin sitio"}</div>
                    </td>
                    <td className="whitespace-nowrap px-3 py-2">{SEGMENTOS[p.segmento] ?? p.segmento}<div className="text-xs text-slate-400">{p.rubro}</div></td>
                    <td className="max-w-md px-3 py-2 text-slate-600"><span className="line-clamp-2">{p.problemas}</span></td>
                    <td className="px-3 py-2">
                      {p.servicio_sugerido && (
                        <span className={`inline-block whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${SERVICIOS[p.servicio_sugerido]?.clase ?? "bg-slate-100"}`}>
                          {SERVICIOS[p.servicio_sugerido]?.etiqueta ?? p.servicio_sugerido}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2"><Estado estado={p.estado} /></td>
                    <td className="whitespace-nowrap px-3 py-2 text-slate-500">{p.fecha_revision}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </Marco>
  );
}
