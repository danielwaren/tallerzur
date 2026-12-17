#!/usr/bin/env node
/**
 * Sube a Supabase todo lo del proyecto local de prospección:
 * prospectos (con su borrador), revisiones, clientes, el resumen y las capturas.
 *
 *   node scripts/importar-prospeccion.mjs [carpeta]          # por defecto ../prospeccion-tallerzur
 *   node scripts/importar-prospeccion.mjs [carpeta] --probar # solo cuenta, no sube nada
 *
 * Lee SUPABASE_URL y SUPABASE_SECRET_KEY de .env.local. Se puede correr varias
 * veces: actualiza lo que ya existe (no duplica). OJO: pisa estado y notas con
 * lo que diga el CSV, así que úsalo para la mudanza, no después.
 */
import fs from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const probar = args.includes("--probar");
const carpeta = path.resolve(args.find((a) => !a.startsWith("--")) ?? "../prospeccion-tallerzur");

function leerEnv() {
  const env = { ...process.env };
  for (const archivo of [".env.local", ".env"]) {
    if (!fs.existsSync(archivo)) continue;
    for (const linea of fs.readFileSync(archivo, "utf8").split("\n")) {
      const m = linea.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (m && !env[m[1]]) env[m[1]] = m[2].replace(/^["']|["']$/g, "");
    }
  }
  return env;
}

function parseCSV(texto) {
  const filas = [];
  let fila = [], campo = "", comillas = false;
  const t = texto.replace(/^﻿/, "");
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (comillas) {
      if (c === '"') { if (t[i + 1] === '"') { campo += '"'; i++; } else comillas = false; }
      else campo += c;
    } else if (c === '"') comillas = true;
    else if (c === ",") { fila.push(campo); campo = ""; }
    else if (c === "\n") { fila.push(campo); filas.push(fila); fila = []; campo = ""; }
    else if (c !== "\r") campo += c;
  }
  if (campo !== "" || fila.length) { fila.push(campo); filas.push(fila); }
  const [cab, ...resto] = filas.filter((f) => f.some((x) => x.trim() !== ""));
  return cab ? resto.map((f) => Object.fromEntries(cab.map((k, i) => [k.trim(), f[i] ?? ""]))) : [];
}

const leer = (...p) => { const r = path.join(carpeta, ...p); return fs.existsSync(r) ? fs.readFileSync(r, "utf8") : null; };

const COLUMNAS = ["id", "segmento", "empresa", "rubro", "comuna", "sitio", "problemas", "fuente", "fecha_revision", "contacto", "dominio", "servicio_sugerido", "puntaje", "prioridad", "estado", "fecha_ultimo_contacto", "borrador", "notas", "creado"];

const prospectos = parseCSV(leer("data", "prospectos.csv") ?? "").map((f) => {
  const fila = Object.fromEntries(COLUMNAS.map((c) => [c, f[c] ?? ""]));
  fila.puntaje = Number.parseInt(f.puntaje, 10) || 0;
  fila.borrador_md = f.borrador ? leer("borradores", path.basename(f.borrador)) ?? "" : "";
  return fila;
});
const clientes = parseCSV(leer("data", "clientes_actuales.csv") ?? "").map((c) => ({
  empresa: c.empresa, dominio: c.dominio ?? "", segmento: c.segmento ?? "", notas: c.notas ?? "",
}));
const dirAud = path.join(carpeta, "data", "auditorias");
const auditorias = fs.existsSync(dirAud)
  ? fs.readdirSync(dirAud).filter((n) => n.endsWith(".json")).flatMap((n) => {
      try {
        const datos = JSON.parse(fs.readFileSync(path.join(dirAud, n), "utf8"));
        return [{ dominio: datos.dominio || n.replace(/\.json$/, ""), fecha: datos.fecha ?? "", datos }];
      } catch { console.warn(`  (se salta ${n}: JSON inválido)`); return []; }
    })
  : [];
const dirCap = path.join(carpeta, "data", "capturas");
const capturas = fs.existsSync(dirCap) ? fs.readdirSync(dirCap).filter((n) => /^[\w.-]+\.png$/.test(n)) : [];
const resumen = leer("OPORTUNIDADES.md");

const sinBorrador = prospectos.filter((p) => p.borrador && !p.borrador_md).map((p) => p.id);
console.log(`Carpeta: ${carpeta}`);
console.log(`  ${prospectos.length} prospectos (${prospectos.filter((p) => p.borrador_md).length} con borrador)`);
if (sinBorrador.length) console.log(`  ⚠ borrador no encontrado para: ${sinBorrador.join(", ")}`);
console.log(`  ${auditorias.length} revisiones · ${clientes.length} clientes · ${capturas.length} capturas · resumen: ${resumen ? "sí" : "no"}`);
if (probar) process.exit(0);

const env = leerEnv();
const URL_SB = env.SUPABASE_URL?.replace(/\/+$/, "").replace(/\/rest\/v1$/, "");
const KEY = env.SUPABASE_SECRET_KEY;
if (!URL_SB || !KEY) {
  console.error("Falta SUPABASE_URL o SUPABASE_SECRET_KEY en .env.local");
  process.exit(1);
}
const H = { apikey: KEY, Authorization: `Bearer ${KEY}` };

async function upsert(tabla, filas, conflicto) {
  for (let i = 0; i < filas.length; i += 200) {
    const lote = filas.slice(i, i + 200);
    const res = await fetch(`${URL_SB}/rest/v1/${tabla}?on_conflict=${conflicto}`, {
      method: "POST",
      headers: { ...H, "Content-Type": "application/json", Prefer: "resolution=merge-duplicates,return=minimal" },
      body: JSON.stringify(lote),
    });
    if (!res.ok) throw new Error(`${tabla}: ${res.status} ${await res.text()}`);
  }
  console.log(`✓ ${tabla}: ${filas.length}`);
}

await upsert("prospectos", prospectos, "id");
await upsert("auditorias", auditorias, "dominio");
if (clientes.length) await upsert("clientes", clientes, "empresa");
if (resumen) await upsert("documentos", [{ nombre: "OPORTUNIDADES.md", contenido: resumen }], "nombre");

let subidas = 0;
for (const nombre of capturas) {
  const res = await fetch(`${URL_SB}/storage/v1/object/capturas/${encodeURIComponent(nombre)}`, {
    method: "POST",
    headers: { ...H, "Content-Type": "image/png", "x-upsert": "true" },
    body: fs.readFileSync(path.join(dirCap, nombre)),
  });
  if (!res.ok) console.warn(`  ⚠ ${nombre}: ${res.status} ${await res.text()}`);
  else subidas++;
}
console.log(`✓ capturas: ${subidas} de ${capturas.length}`);
console.log("Listo. Abre /panel para revisarlo.");
