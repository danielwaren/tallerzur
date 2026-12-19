import Link from "next/link";

const ENLACES = [
  { href: "/panel", texto: "Prospectos" },
  { href: "/panel/entrantes", texto: "Mensajes del sitio" },
  { href: "/panel/resumen", texto: "Resumen" },
  { href: "/panel/licitaciones", texto: "Licitaciones" },
  { href: "/panel/clientes", texto: "Clientes actuales" },
  { href: "/panel/ayuda", texto: "Cómo se usa" },
];

/** Encabezado y navegación del panel. `activo` es el href de la sección. */
export function Marco({ activo, sinLeer = 0, children }: { activo: string; sinLeer?: number; children: React.ReactNode }) {
  return (
    <>
      <header className="bg-green-950 text-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-8 gap-y-2 px-4 py-3">
          <Link href="/panel" className="flex items-center gap-2">
            <span className="text-2xl" aria-hidden>🌲</span>
            <span className="leading-tight">
              <span className="block font-semibold">Prospección</span>
              <span className="block text-xs text-green-100">TallerZur · panel privado</span>
            </span>
          </Link>
          <nav className="flex flex-wrap gap-1 text-sm">
            {ENLACES.map((e) => (
              <Link
                key={e.href}
                href={e.href}
                className={`rounded-md px-3 py-1.5 transition ${e.href === activo ? "bg-white/15 font-medium" : "text-green-100 hover:bg-white/10"}`}
              >
                {e.texto}
                {e.href === "/panel/entrantes" && sinLeer > 0 && (
                  <span className="ml-1.5 rounded-full bg-amber-400 px-1.5 text-xs font-semibold text-green-950">{sinLeer}</span>
                )}
              </Link>
            ))}
          </nav>
          <form method="post" action="/api/panel/salir" className="ml-auto">
            <button className="text-xs text-green-100 hover:underline">Salir</button>
          </form>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-6">{children}</main>
    </>
  );
}
