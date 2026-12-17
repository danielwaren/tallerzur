import { Marco } from "@/components/panel/Marco";

export const metadata = { title: "Cómo se usa" };

const PASOS = [
  ["Buscar", "En tu computador, en una terminal dentro de la carpeta del sitio, ejecuta claude y escribe /buscar todos (o /buscar turismo, comercio, servicios, organismos; puedes agregar una comuna: /buscar turismo Cisnes). Los agentes buscan sitios descuidados, los revisan, puntúan, redactan los borradores y los suben a este panel."],
  ["Revisar", "Abre este panel, desde el computador o el celular. Empieza por las tarjetas rojas (prioridad alta). Lee los problemas del sitio, la evidencia (ábrelo tú también: ¿se ve igual?) y el borrador."],
  ["Aprobar", "Si el correo está bien, pulsa «Aprobar». Si quieres cambios, en Claude Code: /redactar Z-0001 y explica qué cambiar."],
  ["Enviar tú", "Pulsa «Abrir en mi correo» o copia destinatario, asunto y texto con sus botones. Revisa y envía desde tu correo. Luego pulsa «Ya lo envié» para que no reciban un segundo correo."],
  ["Seguimiento", "Si el prospecto escribe por el formulario de tallerzur.cl, aparece en «Mensajes del sitio» y queda como «Respondió». Si contesta por correo o WhatsApp, márcalo tú y anota en Notas lo que piden."],
] as const;

const COMANDOS = [
  ["/buscar [turismo|comercio|servicios|organismos|todos]", "Busca sitios descuidados en Aysén y actualiza la lista"],
  ["/auditar dominio.cl", "Revisa un sitio puntual y, si sirve, lo agrega con su borrador"],
  ["/oportunidades", "Rehace el resumen"],
  ["/redactar Z-0001", "Rehace el borrador de un prospecto"],
  ["/aprobar Z-0001", "Marca como aprobado"],
  ["/marcar Z-0001 enviado", "Cambia el estado (enviado, respondió, descartado…)"],
] as const;

export default function Ayuda() {
  return (
    <Marco activo="/panel/ayuda">
      <div className="max-w-3xl space-y-6">
        <h1 className="text-2xl font-bold text-slate-900">Cómo se usa cada semana</h1>
        <ol className="space-y-3">
          {PASOS.map(([t, d], i) => (
            <li key={t} className="flex gap-4 rounded-xl border border-slate-200 bg-white p-4">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-green-700 font-bold text-white">{i + 1}</span>
              <div><div className="font-semibold">{t}</div><p className="text-sm text-slate-600">{d}</p></div>
            </li>
          ))}
        </ol>
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="font-semibold">Comandos en Claude Code</h2>
          <dl className="mt-3 space-y-2 text-sm">
            {COMANDOS.map(([c, d]) => (
              <div key={c} className="flex flex-wrap gap-x-3"><dt><code>{c}</code></dt><dd className="text-slate-600">{d}</dd></div>
            ))}
          </dl>
        </section>
        <section className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
          <h2 className="font-semibold">Reglas</h2>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            <li>Nada se envía automáticamente: ni correos, ni WhatsApp, ni formularios.</li>
            <li>Cada problema que se menciona en un correo tiene su evidencia (URL y fecha). Nunca un tono ofensivo con el sitio de nadie.</li>
            <li>Con una licitación abierta de desarrollo web no se escribe al organismo comprador.</li>
            <li>Se respeta robots.txt: solo se revisa la portada y sus enlaces, sin rastrear sitios completos.</li>
            <li>Solo correos corporativos publicados. Cada dato lleva su fuente.</li>
          </ul>
        </section>
      </div>
    </Marco>
  );
}
