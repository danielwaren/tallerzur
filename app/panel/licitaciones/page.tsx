import { Marco } from "@/components/panel/Marco";
import { ErrorDatos } from "@/components/panel/Aviso";
import { leerDocumento } from "@/lib/panel/datos";

export const dynamic = "force-dynamic";
export const metadata = { title: "Licitaciones" };

/** Lo que sube prospeccion/scripts/licitaciones.py a documentos("licitaciones.json"). */
type Licitacion = {
  codigo: string;
  nombre: string;
  estado: string;
  web: number;
  organismo?: string;
  comuna?: string;
  region?: string;
  tipo?: string;
  monto_estimado?: number | string | null;
  moneda?: string;
  cierre?: string;
  fecha_estado?: string;
  oferentes?: number | string | null;
  acta?: string;
  contacto?: string;
  descripcion?: string;
  ficha: string;
  relicitada?: string;
  nota?: string;
  visto?: string;
};

const FICHA = "https://www.mercadopublico.cl/Procurement/Modules/RFB/DetailsAcquisition.aspx?idlicitacion=";

function monto(l: Licitacion) {
  const n = Number(l.monto_estimado);
  if (!l.monto_estimado || Number.isNaN(n)) return "sin monto";
  return "$" + Math.round(n).toLocaleString("es-CL") + (l.moneda && l.moneda !== "CLP" ? ` ${l.moneda}` : "");
}

function oferentes(l: Licitacion) {
  if (l.oferentes === null || l.oferentes === undefined || l.oferentes === "") return null;
  return Number(l.oferentes) === 0 ? "ninguna oferta" : `${l.oferentes} oferta(s), ninguna aceptada`;
}

function fecha(f?: string) {
  if (!f) return "";
  const [a, m, d] = f.split("-");
  return d && m && a ? `${d}-${m}-${a}` : f;
}

function Tarjeta({ l, desierta }: { l: Licitacion; desierta: boolean }) {
  const lugar = [l.comuna, l.region].filter(Boolean).join(", ");
  const descartada = /^no es web/i.test(l.nota ?? "");
  return (
    <li className={`rounded-xl border bg-white p-4 ${descartada ? "border-slate-200 opacity-60" : "border-slate-200"}`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h3 className="font-semibold text-slate-900">{l.nombre}</h3>
        <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${l.web === 2 ? "bg-green-100 text-green-900" : "bg-amber-100 text-amber-900"}`}>
          {l.web === 2 ? "web seguro" : "revisar"}
        </span>
      </div>
      <p className="mt-1 text-sm text-slate-600">
        {l.organismo || "Organismo sin dato"}
        {lugar && <> · {lugar}</>}
      </p>
      <p className="mt-2 text-sm">
        <span className="font-mono text-xs text-slate-500">{l.codigo}</span> · {monto(l)}
        {l.tipo && <> · {l.tipo}</>}
        {desierta ? (
          <>
            {l.fecha_estado && <> · desierta el {fecha(l.fecha_estado)}</>}
            {oferentes(l) && <> · {oferentes(l)}</>}
          </>
        ) : (
          l.cierre && <> · <strong>cierra el {fecha(l.cierre)}</strong></>
        )}
      </p>
      {l.relicitada && (
        <p className="mt-2 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">
          Parece que la volvieron a licitar como{" "}
          <a className="font-medium underline" href={FICHA + encodeURIComponent(l.relicitada)} target="_blank" rel="noreferrer">
            {l.relicitada}
          </a>
          : se postula, no se escribe al organismo.
        </p>
      )}
      {l.nota && <p className="mt-2 text-sm text-slate-700"><strong>Nota:</strong> {l.nota}</p>}
      {l.descripcion && <p className="mt-2 line-clamp-3 text-sm text-slate-500">{l.descripcion}</p>}
      <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm">
        <a className="text-green-800 underline" href={l.ficha} target="_blank" rel="noreferrer">Ficha en Mercado Público</a>
        {l.acta && <a className="text-green-800 underline" href={l.acta} target="_blank" rel="noreferrer">Acta</a>}
        {desierta && !l.relicitada && l.contacto && <span className="text-slate-500">Responsable: {l.contacto}</span>}
      </p>
    </li>
  );
}

export default async function Licitaciones() {
  let crudo: string | null;
  try {
    crudo = await leerDocumento("licitaciones.json");
  } catch (error) {
    return <Marco activo="/panel/licitaciones"><ErrorDatos error={error} /></Marco>;
  }
  let datos: { actualizado?: string; licitaciones?: Record<string, Licitacion> } = {};
  try {
    datos = crudo ? JSON.parse(crudo) : {};
  } catch {
    datos = {};
  }
  const todas = Object.values(datos.licitaciones ?? {});
  const hoy = new Date().toISOString().slice(0, 10);
  const desiertas = todas
    .filter((l) => l.estado === "desierta")
    .sort((a, b) => b.web - a.web || (b.fecha_estado ?? "").localeCompare(a.fecha_estado ?? ""));
  const abiertas = todas
    .filter((l) => l.estado === "publicada" && (l.cierre || "9") >= hoy)
    .sort((a, b) => b.web - a.web || (a.cierre ?? "").localeCompare(b.cierre ?? ""));

  return (
    <Marco activo="/panel/licitaciones">
      <div className="mb-6">
        <h1 className="text-xl font-semibold">Licitaciones web en Mercado Público</h1>
        <p className="mt-1 text-sm text-slate-600">
          Todo Chile. Se actualiza con cada <code>/licitaciones</code> en el computador
          {datos.actualizado && <> · última búsqueda: {datos.actualizado.replace("T", " ")}</>}.
        </p>
      </div>
      {!crudo ? (
        <p className="rounded-xl border border-slate-200 bg-white p-6 text-slate-500">
          Todavía no hay licitaciones. Se suben al panel al terminar cada <code>/licitaciones</code>.
        </p>
      ) : (
        <div className="grid gap-8 lg:grid-cols-2">
          <section>
            <h2 className="mb-1 font-semibold">Desiertas ({desiertas.length})</h2>
            <p className="mb-3 text-sm text-slate-600">
              El organismo no compró y sigue necesitando el sitio. Si ya la volvió a licitar, se postula; si no, se le puede ofrecer cotizar.
            </p>
            <ul className="space-y-3">{desiertas.map((l) => <Tarjeta key={l.codigo} l={l} desierta />)}</ul>
          </section>
          <section>
            <h2 className="mb-1 font-semibold">Abiertas para postular ({abiertas.length})</h2>
            <p className="mb-3 text-sm text-slate-600">Mientras está abierta, las preguntas van por el foro de la ficha, nunca por correo.</p>
            <ul className="space-y-3">{abiertas.map((l) => <Tarjeta key={l.codigo} l={l} desierta={false} />)}</ul>
          </section>
        </div>
      )}
    </Marco>
  );
}
