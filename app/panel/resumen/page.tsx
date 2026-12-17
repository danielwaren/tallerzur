import { Marco } from "@/components/panel/Marco";
import { ErrorDatos } from "@/components/panel/Aviso";
import { leerDocumento } from "@/lib/panel/datos";
import { aHtml } from "@/lib/panel/markdown";

export const dynamic = "force-dynamic";
export const metadata = { title: "Resumen" };

export default async function Resumen() {
  let md: string | null;
  try {
    md = await leerDocumento("OPORTUNIDADES.md");
  } catch (error) {
    return <Marco activo="/panel/resumen"><ErrorDatos error={error} /></Marco>;
  }
  // "| Z-0001 |" en la tabla → enlace a la ficha
  const html = md ? aHtml(md).replace(/<td>(Z-\d{4,})<\/td>/g, '<td><a href="/panel/prospecto/$1">$1</a></td>') : "";
  return (
    <Marco activo="/panel/resumen">
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        {md ? <article className="prosa" dangerouslySetInnerHTML={{ __html: html }} /> : (
          <p className="text-slate-500">Todavía no hay resumen. Se genera al final de cada <code>/buscar</code>, o con <code>/oportunidades</code>.</p>
        )}
      </div>
    </Marco>
  );
}
