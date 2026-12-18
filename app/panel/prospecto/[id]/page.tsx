import Link from "next/link";
import { Marco } from "@/components/panel/Marco";
import { Aviso, ErrorDatos, param } from "@/components/panel/Aviso";
import { Copiar } from "@/components/panel/Copiar";
import { Estado, Prioridad } from "@/components/panel/Insignias";
import { SEGMENTOS, SERVICIOS } from "@/lib/panel/constantes";
import {
  diasDesde, leerAuditoria, obtenerProspecto, parsearBorrador,
  type Auditoria, type Prospecto,
} from "@/lib/panel/datos";
import { aHtml } from "@/lib/panel/markdown";

export const dynamic = "force-dynamic";
export const metadata = { title: "Prospecto" };

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

/** Los enlaces a tallerzur.cl del borrador llevan el código del prospecto. */
function conRef(texto: string, id: string) {
  return texto.replace(/https:\/\/(?:www\.)?tallerzur\.cl\/?(#[\w-]+)?(?![\w/?])/g, (_m, hash = "") => `https://www.tallerzur.cl/?ref=${id}${hash}`);
}

const ACCIONES = [
  { estado: "aprobado", texto: "✓ Aprobar", clase: "bg-violet-600 hover:bg-violet-700 text-white" },
  { estado: "enviado", texto: "📨 Ya lo envié", clase: "bg-amber-500 hover:bg-amber-600 text-white" },
  { estado: "respondió", texto: "💬 Respondió", clase: "bg-emerald-600 hover:bg-emerald-700 text-white" },
  { estado: "descartado", texto: "Descartar", clase: "bg-white border border-slate-300 hover:bg-slate-100" },
];
const SEV: Record<string, string> = { alta: "bg-red-100 text-red-800", media: "bg-orange-100 text-orange-800", baja: "bg-slate-100 text-slate-600" };
const tarjeta = "rounded-xl border border-slate-200 bg-white p-5";
const subtitulo = "text-sm font-semibold uppercase tracking-wide text-slate-500";

export default async function FichaProspecto({ params, searchParams }: Props) {
  const { id } = await params;
  const q = await searchParams;

  let p: Prospecto | null;
  let auditoria: Auditoria | null = null;
  try {
    p = await obtenerProspecto(id);
    if (p) auditoria = await leerAuditoria(p.dominio);
  } catch (error) {
    return <Marco activo="/panel"><ErrorDatos error={error} /></Marco>;
  }
  if (!p) {
    return (
      <Marco activo="/panel">
        <p>No existe el prospecto {id}. <Link href="/panel" className="text-green-800 underline">Volver</Link></p>
      </Marco>
    );
  }

  const b = parsearBorrador(p.borrador_md);
  const correo = conRef(b?.secciones["correo"] ?? "", p.id);
  const whatsapp = conRef(b?.secciones["whatsapp"] ?? "", p.id);
  const revision = b?.secciones["revisión del sitio"] ?? b?.secciones["revision del sitio"] ?? "";
  const porQue = b?.secciones["por qué esta oportunidad"] ?? b?.secciones["por que esta oportunidad"] ?? "";
  const pendientes = [...new Set(b?.crudo.match(/\[PENDIENTE[^\]]*\]/g) ?? [])];
  const revisionVieja = diasDesde(p.fecha_revision) > 30;
  const para = b?.meta.para ?? "";
  const puedeEnviar = p.estado === "aprobado" && para.includes("@") && pendientes.length === 0;
  const mailto = puedeEnviar
    ? `mailto:${para}?subject=${encodeURIComponent(b?.meta.asunto ?? "")}&body=${encodeURIComponent(correo)}`
    : "";
  const celularMal = auditoria?.hallazgos?.some((h) => h.categoria === "celular" && h.severidad === "alta");
  const captura = auditoria?.celular?.captura?.split("/").pop();

  const campos: [string, string][] = [
    ["Segmento", SEGMENTOS[p.segmento] ?? p.segmento],
    ["Rubro", p.rubro],
    ["Comuna", p.comuna],
    ["Servicio sugerido", SERVICIOS[p.servicio_sugerido]?.etiqueta ?? p.servicio_sugerido],
    ["Contacto", p.contacto],
    ["Dominio", p.dominio],
    ["Revisado el", p.fecha_revision],
    ["Último contacto", p.fecha_ultimo_contacto],
    ["Creado", p.creado],
  ];

  return (
    <Marco activo="/panel">
      <Link href="/panel" className="text-sm text-green-800 hover:underline">← Volver a prospectos</Link>
      <Aviso texto={param(q.aviso)} />

      <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="text-xs text-slate-400">{p.id}</div>
          <h1 className="text-2xl font-bold text-slate-900">{p.empresa}</h1>
          <div className="mt-1 flex flex-wrap items-center gap-3 text-sm">
            <Prioridad prioridad={p.prioridad} puntaje={p.puntaje} />
            <Estado estado={p.estado} />
            {(p.sitio || p.fuente) && (
              <a href={p.sitio || p.fuente} target="_blank" rel="noopener noreferrer" className="text-green-800 underline">
                {p.dominio || "Ver en redes"} ↗
              </a>
            )}
          </div>
        </div>
        <form method="post" action={`/api/panel/prospecto/${p.id}`} className="flex flex-wrap gap-2">
          <input type="hidden" name="accion" value="estado" />
          {ACCIONES.filter((a) => a.estado !== p.estado).map((a) => (
            <button key={a.estado} name="estado" value={a.estado} className={`rounded-md px-3 py-1.5 text-sm font-medium ${a.clase}`}>{a.texto}</button>
          ))}
        </form>
      </div>

      {p.estado === "cliente_actual" && (
        <div className="mt-4 rounded-xl border border-teal-300 bg-teal-50 p-4 text-sm text-teal-900">Ya es cliente de TallerZur. No es para un correo de prospección.</div>
      )}
      {pendientes.length > 0 && p.estado !== "cliente_actual" && (
        <div className="mt-4 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          <p className="font-semibold">El borrador tiene datos pendientes</p>
          <p className="mt-1">Complétalos y rehaz el borrador con <code>/redactar {p.id}</code>: {pendientes.join(" · ")}</p>
        </div>
      )}
      {revisionVieja && p.estado !== "enviado" && (
        <div className="mt-4 rounded-xl border border-slate-300 bg-slate-50 p-4 text-sm text-slate-700">
          La revisión del sitio tiene más de 30 días. Puede que ya lo hayan arreglado: vuelve a revisarlo con <code>/auditar {p.dominio}</code> antes de enviar.
        </div>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <section className={tarjeta}>
            <h2 className={subtitulo}>Problemas del sitio</h2>
            <p className="mt-2 leading-relaxed">{p.problemas}</p>
            {p.fuente && <a href={p.fuente} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block break-all text-sm text-green-800 underline">{p.fuente}</a>}
          </section>

          {b ? (
            <section className={tarjeta}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className={subtitulo}>Borrador de correo</h2>
                <div className="flex gap-2">
                  <Copiar clave="correo" className="rounded-md border border-slate-300 px-3 py-1 text-sm hover:bg-slate-100">Copiar texto del correo</Copiar>
                  {mailto && <a href={mailto} className="rounded-md bg-green-700 px-3 py-1 text-sm font-medium text-white hover:bg-green-800">Abrir en mi correo</a>}
                </div>
              </div>
              <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
                <dt className="text-slate-500">Para</dt>
                <dd className="flex flex-wrap items-center gap-2 font-medium">
                  <span data-texto="para">{para || "— (sin correo publicado: usa la versión WhatsApp)"}</span>
                  {para && <Copiar clave="para" className="rounded border border-slate-300 px-2 py-0.5 text-xs font-normal hover:bg-slate-100">Copiar</Copiar>}
                </dd>
                <dt className="text-slate-500">Asunto</dt>
                <dd className="flex flex-wrap items-center gap-2 font-medium">
                  <span data-texto="asunto">{b.meta.asunto}</span>
                  <Copiar clave="asunto" className="rounded border border-slate-300 px-2 py-0.5 text-xs font-normal hover:bg-slate-100">Copiar</Copiar>
                </dd>
              </dl>
              <pre data-texto="correo" className="mt-3 whitespace-pre-wrap rounded-lg bg-slate-50 p-4 font-sans text-[15px] leading-relaxed">{correo}</pre>
              {!puedeEnviar && p.estado !== "enviado" && (
                <p className="mt-2 text-xs text-slate-500">Apruébalo (y sin datos pendientes) para que aparezca «Abrir en mi correo». Nada se envía solo: tú decides.</p>
              )}
              <p className="mt-1 text-xs text-slate-500">Los enlaces a tallerzur.cl llevan <code>?ref={p.id}</code>: si después escribe por el formulario, el panel lo reconoce.</p>
            </section>
          ) : p.estado !== "cliente_actual" ? (
            <section className="rounded-xl border border-dashed border-slate-300 bg-white p-5 text-sm text-slate-500">
              Sin borrador todavía. En Claude Code: <code>/redactar {p.id}</code>
            </section>
          ) : null}

          {whatsapp && (
            <section className={tarjeta}>
              <div className="flex items-center justify-between">
                <h2 className={subtitulo}>Versión WhatsApp</h2>
                <Copiar clave="whatsapp" className="rounded-md border border-slate-300 px-3 py-1 text-sm hover:bg-slate-100">Copiar</Copiar>
              </div>
              <pre data-texto="whatsapp" className="mt-3 whitespace-pre-wrap rounded-lg bg-emerald-50 p-4 font-sans text-[15px] leading-relaxed">{whatsapp}</pre>
            </section>
          )}

          {revision && (
            <section className={tarjeta}>
              <h2 className={subtitulo}>Revisión del sitio (evidencia del correo)</h2>
              <div className="prosa mt-2 text-sm" dangerouslySetInnerHTML={{ __html: aHtml(revision) }} />
            </section>
          )}

          {porQue && (
            <section className={tarjeta}>
              <h2 className={subtitulo}>Por qué esta oportunidad</h2>
              <div className="prosa mt-2 text-sm" dangerouslySetInnerHTML={{ __html: aHtml(porQue) }} />
            </section>
          )}
        </div>

        <aside className="space-y-6">
          <section className={tarjeta}>
            <h2 className={subtitulo}>Datos</h2>
            <dl className="mt-3 space-y-2 text-sm">
              {campos.filter(([, v]) => v).map(([k, v]) => (
                <div key={k}><dt className="text-xs text-slate-500">{k}</dt><dd className="break-words">{v}</dd></div>
              ))}
            </dl>
          </section>

          {auditoria?.celular && (
            <section className={tarjeta}>
              <h2 className={subtitulo}>📱 Así se ve en el celular</h2>
              {auditoria.celular.error ? <p className="mt-2 text-sm text-slate-500">{auditoria.celular.error}</p> : (
                <>
                  {captura && (
                    <a href={`/api/panel/captura/${encodeURIComponent(captura)}`} target="_blank" rel="noopener">
                      {/* eslint-disable-next-line @next/next/no-img-element -- captura privada servida por la API del panel */}
                      <img src={`/api/panel/captura/${encodeURIComponent(captura)}`} alt={`Portada de ${p.dominio} en un celular`}
                        className="mx-auto mt-3 max-h-[480px] rounded-lg border border-slate-200 shadow-sm" loading="lazy" />
                    </a>
                  )}
                  <p className={`mt-3 text-sm font-medium ${celularMal ? "text-red-700" : "text-emerald-700"}`}>
                    {celularMal ? "No se ve bien en el celular" : "Se adapta al celular"}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Ancho {auditoria.celular.ancho_dibujo} px · escala {auditoria.celular.escala} · texto chico {auditoria.celular.texto_chico}/{auditoria.celular.textos}
                    {auditoria.celular.carga_s ? ` · cargó en ${auditoria.celular.carga_s} s` : ""}
                  </p>
                  {auditoria.celular.nota && <p className="mt-1 text-xs text-slate-400">{auditoria.celular.nota}</p>}
                </>
              )}
            </section>
          )}

          {auditoria && (
            <section className={tarjeta}>
              <h2 className={subtitulo}>Revisión automática</h2>
              <p className="mt-1 text-xs text-slate-400">auditar.py · {auditoria.fecha}</p>
              <dl className="mt-3 space-y-1 text-sm">
                {auditoria.tiempo_s !== undefined && <Fila k="Respuesta" v={`${auditoria.tiempo_s} s`} />}
                {auditoria.cms && <Fila k="Plataforma" v={auditoria.generador ?? auditoria.cms} />}
                {auditoria.anio_copyright && <Fila k="©" v={String(auditoria.anio_copyright)} />}
                {auditoria.certificado && <Fila k="Certificado" v={auditoria.certificado.valido ? `vence ${auditoria.certificado.vence}` : "inválido"} />}
                {auditoria.dominio_vence?.vence && <Fila k="Dominio vence" v={auditoria.dominio_vence.vence} />}
                {auditoria.enlaces_probados !== undefined && <Fila k="Enlaces rotos" v={`${auditoria.rotos?.length ?? 0} de ${auditoria.enlaces_probados}`} />}
                {auditoria.peso_imagenes_kb !== undefined && <Fila k="Imágenes portada" v={`${(auditoria.peso_imagenes_kb / 1024).toFixed(1)} MB`} />}
              </dl>
              {!!auditoria.para_correo?.length && (
                <div className="mt-3 rounded-lg bg-sky-50 p-3 text-sm">
                  <p className="font-medium text-sky-900">Para el correo, en simple</p>
                  <ul className="mt-1 space-y-1 text-sky-900">
                    {auditoria.para_correo.map((c, i) => <li key={i}><strong>{c.tema}:</strong> {c.texto}</li>)}
                  </ul>
                  <p className="mt-2 text-xs text-sky-700">Base sugerida: agrégale algo que hayas visto en este sitio.</p>
                </div>
              )}
              {!!auditoria.fortalezas?.length && (
                <p className="mt-2 text-sm text-emerald-800"><strong>Está bien:</strong> {auditoria.fortalezas.join(" · ")}</p>
              )}
              <ul className="mt-3 space-y-2 text-sm">
                {(auditoria.hallazgos ?? []).map((h, i) => (
                  <li key={i}>
                    <span className={`mr-1 rounded px-1.5 py-0.5 text-xs font-medium ${SEV[h.severidad] ?? ""}`}>{h.categoria ?? h.severidad}</span>
                    {h.generico && <span className="mr-1 rounded bg-slate-100 px-1.5 py-0.5 text-xs text-slate-500">genérico</span>}
                    {h.segun_rubro && <span className="mr-1 rounded bg-amber-50 px-1.5 py-0.5 text-xs text-amber-700" title={`Solo si es ${h.segun_rubro}`}>según rubro</span>}
                    {h.texto}
                    {h.cliente && <span className="mt-0.5 block text-slate-500">→ {h.cliente}</span>}
                  </li>
                ))}
              </ul>
            </section>
          )}

          <form method="post" action={`/api/panel/prospecto/${p.id}`} className={tarjeta}>
            <input type="hidden" name="accion" value="notas" />
            <h2 className={subtitulo}>Notas</h2>
            <textarea name="notas" rows={6} defaultValue={p.notas} className="mt-2 w-full rounded-md border border-slate-300 p-2 text-sm" placeholder="Llamé el lunes, quieren cotizar la mantención…" />
            <button className="mt-2 rounded-md bg-slate-800 px-3 py-1.5 text-sm font-medium text-white hover:bg-slate-900">Guardar notas</button>
          </form>
        </aside>
      </div>
    </Marco>
  );
}

function Fila({ k, v }: { k: string; v: string }) {
  return <div className="flex justify-between gap-2"><dt className="text-slate-500">{k}</dt><dd className="text-right">{v}</dd></div>;
}
