"use client";

import { useEffect, useSyncExternalStore } from "react";
import { bootSound, setSound, soundStore } from "@/lib/rain-sound";

/**
 * Botón del header para la lluvia que suena. Viene encendida; mientras el
 * navegador espera el primer toque para dejarla sonar, el ícono parpadea.
 */
export default function SoundToggle() {
  const state = useSyncExternalStore(soundStore.subscribe, soundStore.get, soundStore.getServer);

  useEffect(() => { bootSound(); }, []);

  const on = state === "on";
  return (
    <button
      className={`sound-toggle is-${state}`}
      type="button"
      aria-pressed={state !== "off"}
      aria-label={on ? "Apagar el sonido de lluvia" : "Encender el sonido de lluvia"}
      title={on ? "Apagar lluvia" : "Escuchar la lluvia"}
      // Encendida pero esperando un gesto: este clic es el gesto, la deja sonar.
      onClick={() => void setSound(!on)}
    >
      <i aria-hidden="true" className={state === "off" ? "" : "is-on"}><span /><span /><span /><span /></i>
      <span className="sound-toggle-label">{state === "off" ? "sonido" : "lluvia"}</span>
    </button>
  );
}
