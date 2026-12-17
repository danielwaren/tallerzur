"use client";

import { useState } from "react";

/** Botón que copia el texto visible del elemento [data-texto=clave]. */
export function Copiar({ clave, children, className }: { clave: string; children: React.ReactNode; className?: string }) {
  const [copiado, setCopiado] = useState(false);
  return (
    <button
      type="button"
      className={className}
      onClick={async () => {
        const texto = (document.querySelector<HTMLElement>(`[data-texto="${clave}"]`)?.innerText ?? "").trim();
        await navigator.clipboard.writeText(texto);
        setCopiado(true);
        setTimeout(() => setCopiado(false), 1500);
      }}
    >
      {copiado ? "¡Copiado!" : children}
    </button>
  );
}
