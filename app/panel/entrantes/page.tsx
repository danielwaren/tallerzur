import Link from "next/link";
import { Marco } from "@/components/panel/Marco";
import { ErrorDatos } from "@/components/panel/Aviso";
import { leerEntrantes, type Entrante } from "@/lib/panel/datos";

export const dynamic = "force-dynamic";
export const metadata = { title: "Mensajes del sitio" };

const fecha = (iso: string) =>
  new Date(iso).toLocaleString("es-CL", { timeZone: "America/Santiago", dateStyle: "medium", timeStyle: "short" });

export default async function Entrantes() {
  let lista: Entrante[];
  try {
    lista = await leerEntrantes();
  } catch (error) {
    return <Marco activo="/panel/entrantes"><ErrorDatos error={error} /></Marco>;
  }
  const sinLeer = lista.filter((e) => !e.leido).length;

  return (
    <Marco activo="/panel/entrantes" sinLeer={sinLeer}>
      <h1 className="text-2xl font-bold text-slate-900">Mensajes del sitio</h1>
      <p className="mt-1 text-sm text-slate-600">
        Lo que la gente escribe en el formulario de tallerzur.cl. También te llega por correo. Si el mensaje viene de un prospecto, queda enlazado y su estado pasa a «Respondió».
      </p>

      {lista.length === 0 ? (
        <div className="mt-4 rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-slate-500">Todavía no llegan mensajes por el formulario.</div>
      ) : (
        <ul className="mt-4 space-y-3">
          {lista.map((e) => (
            <li key={e.id} className={`rounded-xl border bg-white p-5 ${e.leido ? "border-slate-200" : "border-amber-300 shadow-sm"}`}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-semibold text-slate-900">
                    {e.negocio || e.nombre}
                    {e.negocio && <span className="font-normal text-slate-500"> · {e.nombre}</span>}
                    {!e.leido && <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">Nuevo</span>}
                  </p>
                  <p className="text-xs text-slate-500">{[fecha(e.creado), e.comuna, e.rubro].filter(Boolean).join(" · ")}</p>
                </div>
                <form method="post" action={`/api/panel/entrantes/${e.id}`}>
                  <input type="hidden" name="leido" value={e.leido ? "0" : "1"} />
                  <button className="rounded-md border border-slate-300 px-3 py-1 text-xs hover:bg-slate-100">{e.leido ? "Marcar como nuevo" : "Marcar como leído"}</button>
                </form>
              </div>
              <p className="mt-3 whitespace-pre-wrap text-[15px] leading-relaxed">{e.mensaje}</p>
              <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-sm">
                {e.correo && <div><dt className="inline text-slate-500">Correo: </dt><dd className="inline"><a className="text-green-800 underline" href={`mailto:${e.correo}`}>{e.correo}</a></dd></div>}
                {e.telefono && <div><dt className="inline text-slate-500">Teléfono: </dt><dd className="inline">{e.telefono}</dd></div>}
                {e.sitio && <div><dt className="inline text-slate-500">Sitio: </dt><dd className="inline">{e.sitio}</dd></div>}
                {e.servicio && <div><dt className="inline text-slate-500">Interés: </dt><dd className="inline">{e.servicio}</dd></div>}
                {e.prospecto_id && (
                  <div><dt className="inline text-slate-500">Prospecto: </dt><dd className="inline"><Link className="font-medium text-green-800 underline" href={`/panel/prospecto/${e.prospecto_id}`}>{e.prospecto_id}</Link></dd></div>
                )}
              </dl>
            </li>
          ))}
        </ul>
      )}
    </Marco>
  );
}
