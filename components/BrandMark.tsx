/**
 * Logo de TallerZur: sello redondo con la Z al centro (propuesta E, elegida en dic. 2026).
 * Todo usa currentColor, así hereda el color del encabezado (que usa mix-blend-mode).
 *
 * - <BrandMark />  ícono chico: aro + Z. Es el mismo dibujo que public/favicon.svg.
 * - <BrandSeal />  sello completo, con TALLERZUR arriba y PUERTO CISNES · AYSÉN abajo.
 *                  El texto usa Big Shoulders Display, que ya carga el sitio.
 */

const Z_PATH = "M74 70H128V84L94 118H128V132H72V118L106 84H74Z";

export function BrandMark({ size = 32, className }: { size?: number; className?: string }) {
  return (
    <svg className={className} viewBox="0 0 64 64" width={size} height={size} aria-hidden="true" focusable="false">
      <circle cx="32" cy="32" r="29" fill="none" stroke="currentColor" strokeWidth="4" />
      <path d={Z_PATH} fill="currentColor" transform="translate(32 32) scale(.42) translate(-100 -101)" />
    </svg>
  );
}

export function BrandSeal({ size = 160, className, idPrefix = "sello" }: { size?: number; className?: string; idPrefix?: string }) {
  const top = `${idPrefix}-arriba`;
  const bottom = `${idPrefix}-abajo`;
  return (
    <svg className={className} viewBox="0 0 200 200" width={size} height={size} role="img" aria-label="TallerZur, Puerto Cisnes, Aysén">
      <defs>
        <path id={top} d="M30 100A70 70 0 0 1 170 100" />
        <path id={bottom} d="M24 100A76 76 0 0 0 176 100" />
      </defs>
      <circle cx="100" cy="100" r="96" fill="none" stroke="currentColor" strokeWidth="5" />
      <circle cx="100" cy="100" r="56" fill="none" stroke="currentColor" strokeWidth="4" />
      <text fontFamily="'Big Shoulders Display', 'Arial Narrow', sans-serif" fontWeight="800" fontSize="26" letterSpacing="7" fill="currentColor" textAnchor="middle">
        <textPath href={`#${top}`} startOffset="50%">TALLERZUR</textPath>
      </text>
      <text fontFamily="'Big Shoulders Display', 'Arial Narrow', sans-serif" fontWeight="700" fontSize="17" letterSpacing="3" fill="currentColor" textAnchor="middle">
        <textPath href={`#${bottom}`} startOffset="50%">PUERTO CISNES · AYSÉN</textPath>
      </text>
      <circle cx="25" cy="100" r="3.5" fill="currentColor" />
      <circle cx="175" cy="100" r="3.5" fill="currentColor" />
      <path d={Z_PATH} fill="currentColor" />
    </svg>
  );
}
