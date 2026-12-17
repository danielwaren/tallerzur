import { Marked } from "marked";

const escapar = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/**
 * Markdown → HTML para borradores y resúmenes. El HTML crudo dentro del
 * markdown se muestra como texto (los borradores citan sitios ajenos).
 */
const md = new Marked({
  gfm: true,
  renderer: {
    html({ text }) {
      return escapar(text);
    },
  },
});

export function aHtml(texto: string): string {
  return md.parse(texto, { async: false }) as string;
}
