/**
 * Datos del panel de prospección, guardados en Supabase.
 * Antes vivían en data/*.csv del proyecto local prospeccion-tallerzur.
 */
import { rest } from "./supabase";

export type Prospecto = {
  id: string;
  segmento: string;
  empresa: string;
  rubro: string;
  comuna: string;
  sitio: string;
  problemas: string;
  fuente: string;
  fecha_revision: string;
  contacto: string;
  dominio: string;
  servicio_sugerido: string;
  puntaje: number;
  prioridad: string;
  estado: string;
  fecha_ultimo_contacto: string;
  borrador: string;
  borrador_md: string;
  notas: string;
  creado: string;
};

export type Cliente = { id: number; empresa: string; dominio: string; segmento: string; notas: string };

export type Entrante = {
  id: number;
  creado: string;
  nombre: string;
  negocio: string;
  comuna: string;
  rubro: string;
  sitio: string;
  correo: string;
  telefono: string;
  servicio: string;
  mensaje: string;
  ref: string;
  prospecto_id: string | null;
  leido: boolean;
};

export interface Hallazgo {
  severidad: "alta" | "media" | "baja"; codigo: string; categoria?: string; texto: string; url: string;
  /** Lo mismo, contado al cliente sin palabras técnicas (lenguaje_cliente.py). */
  cliente?: string; tema?: string; generico?: boolean; segun_rubro?: string;
}
export interface Celular {
  ancho_dibujo?: number; escala?: number; ancho_contenido?: number; texto_chico?: number; textos?: number;
  carga_s?: number | null; captura?: string; nota?: string; error?: string;
}
export interface Auditoria {
  dominio: string; fecha: string; resultado: string; url_final?: string; tiempo_s?: number;
  titulo?: string; cms?: string; generador?: string; anio_copyright?: number;
  certificado?: { valido: boolean; vence?: string; dias?: number; error?: string };
  dominio_vence?: { vence?: string; dias?: number; fuente?: string; error?: string };
  enlaces_probados?: number; rotos?: { url: string; estado: string | number }[];
  peso_imagenes_kb?: number; gravedad_sugerida?: number; hallazgos: Hallazgo[];
  celular?: Celular; descripcion?: string; sitemap?: boolean;
  fortalezas?: string[]; para_correo?: { tema: string; codigo: string; texto: string }[];
}

const COLUMNAS_LISTA =
  "id,segmento,empresa,rubro,comuna,sitio,problemas,fuente,fecha_revision,contacto,dominio,servicio_sugerido,puntaje,prioridad,estado,fecha_ultimo_contacto,borrador,notas,creado";

/** Fecha de hoy en Chile, AAAA-MM-DD. */
export const hoy = () => new Date().toLocaleDateString("sv-SE", { timeZone: "America/Santiago" });

export function diasDesde(fecha: string) {
  if (!fecha) return Infinity;
  return Math.floor((Date.parse(hoy()) - Date.parse(fecha.slice(0, 10))) / 86_400_000);
}

export async function leerProspectos(): Promise<Prospecto[]> {
  const filas = await rest<Omit<Prospecto, "borrador_md">[]>(`prospectos?select=${COLUMNAS_LISTA}&order=id`);
  return filas.map((f) => ({ ...f, borrador_md: "" }));
}

export async function obtenerProspecto(id: string): Promise<Prospecto | null> {
  const filas = await rest<Prospecto[]>(`prospectos?id=eq.${encodeURIComponent(id)}&select=*`);
  return filas[0] ?? null;
}

const EDITABLES = ["estado", "notas", "fecha_ultimo_contacto"] as const;
export type CambioProspecto = Partial<Pick<Prospecto, (typeof EDITABLES)[number]>>;

export async function actualizarProspecto(id: string, cambios: CambioProspecto): Promise<void> {
  const limpio = Object.fromEntries(Object.entries(cambios).filter(([k]) => (EDITABLES as readonly string[]).includes(k)));
  await rest(`prospectos?id=eq.${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: { ...limpio, actualizado: new Date().toISOString() },
  });
}

export async function leerAuditoria(dominio: string): Promise<Auditoria | null> {
  if (!dominio) return null;
  const filas = await rest<{ datos: Auditoria }[]>(`auditorias?dominio=eq.${encodeURIComponent(dominio)}&select=datos`);
  return filas[0]?.datos ?? null;
}

export async function leerClientes(): Promise<Cliente[]> {
  return rest<Cliente[]>("clientes?select=*&order=empresa");
}

export async function agregarCliente(c: Omit<Cliente, "id">): Promise<void> {
  await rest("clientes?on_conflict=empresa", { method: "POST", body: c, prefer: "resolution=merge-duplicates" });
}

export async function eliminarCliente(id: number): Promise<void> {
  await rest(`clientes?id=eq.${id}`, { method: "DELETE" });
}

export async function leerEntrantes(): Promise<Entrante[]> {
  return rest<Entrante[]>("entrantes?select=*&order=creado.desc&limit=200");
}

export async function contarEntrantesSinLeer(): Promise<number> {
  const filas = await rest<{ id: number }[]>("entrantes?select=id&leido=eq.false");
  return filas.length;
}

export async function marcarEntrante(id: number, leido: boolean): Promise<void> {
  await rest(`entrantes?id=eq.${id}`, { method: "PATCH", body: { leido } });
}

export async function leerDocumento(nombre: string): Promise<string | null> {
  const filas = await rest<{ contenido: string }[]>(`documentos?nombre=eq.${encodeURIComponent(nombre)}&select=contenido`);
  return filas[0]?.contenido ?? null;
}

/* ------------------------------------------------------------------ */
/* Borradores: frontmatter simple + secciones "## Título"              */

export interface Borrador {
  meta: Record<string, string>;
  secciones: Record<string, string>;
  crudo: string;
}

export function parsearBorrador(crudo: string): Borrador | null {
  if (!crudo.trim()) return null;
  const meta: Record<string, string> = {};
  let cuerpo = crudo;
  const fm = crudo.match(/^---\n([\s\S]*?)\n---\n?/);
  if (fm) {
    for (const linea of fm[1].split("\n")) {
      const m = linea.match(/^([\w_]+):\s*(.*)$/);
      if (m) meta[m[1]] = m[2].replace(/^["']|["']$/g, "");
    }
    cuerpo = crudo.slice(fm[0].length);
  }
  const secciones: Record<string, string> = {};
  for (const bloque of cuerpo.split(/^## /m).slice(1)) {
    const [titulo, ...resto] = bloque.split("\n");
    secciones[titulo.trim().toLowerCase()] = resto.join("\n").trim();
  }
  return { meta, secciones, crudo };
}

/* ------------------------------------------------------------------ */
/* Contacto entrante desde el formulario del sitio                     */

const normDominio = (s: string) =>
  s.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").split(/[/?#]/)[0];

/**
 * Busca a qué prospecto corresponde un mensaje del formulario: primero por el
 * código del enlace (?ref=Z-0001), después por dominio y por correo.
 */
export async function buscarProspectoDeEntrante(e: { ref: string; sitio: string; correo: string }): Promise<string | null> {
  if (/^Z-\d{4,}$/.test(e.ref)) {
    const p = await rest<{ id: string }[]>(`prospectos?id=eq.${e.ref}&select=id`);
    if (p[0]) return p[0].id;
  }
  const dominio = normDominio(e.sitio);
  if (dominio && /^[a-z0-9.-]+\.[a-z]{2,}$/.test(dominio)) {
    const p = await rest<{ id: string }[]>(`prospectos?dominio=eq.${encodeURIComponent(dominio)}&select=id`);
    if (p[0]) return p[0].id;
  }
  const correo = e.correo.trim().toLowerCase();
  if (correo.includes("@")) {
    const p = await rest<{ id: string }[]>(`prospectos?contacto=ilike.${encodeURIComponent(`*${correo}*`)}&select=id`);
    if (p[0]) return p[0].id;
  }
  return null;
}

export async function guardarEntrante(e: Omit<Entrante, "id" | "creado" | "prospecto_id" | "leido">): Promise<void> {
  const prospecto_id = await buscarProspectoDeEntrante(e).catch(() => null);
  await rest("entrantes", { method: "POST", body: { ...e, prospecto_id } });
  if (prospecto_id) {
    // Si le habíamos escrito, ahora respondió.
    await rest(`prospectos?id=eq.${prospecto_id}&estado=in.(enviado,aprobado,borrador_listo,nuevo)`, {
      method: "PATCH",
      body: { estado: "respondió", fecha_ultimo_contacto: hoy(), actualizado: new Date().toISOString() },
    });
  }
}
