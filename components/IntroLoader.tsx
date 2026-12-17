"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { setSound, soundStore } from "@/lib/rain-sound";

/** Duración del contador: 2 s (pedido de la persona, antes eran 4). */
const DURATION_MS = 2000;
/** El fundido de salida: largo y suave, la portada aparece debajo. */
const LEAVE_MS = 1400;

/**
 * Intro con contador 000 → 100 y una frase, antes de mostrar el header y la
 * portada. Vuelve del sitio original, con dos cuidados:
 *
 * - Solo aparece si el script del <head> puso `intro-on` en <html> (con JS,
 *   sin reduced-motion y una vez por sesión de pestaña). Sin JS no existe.
 * - La portada ya está pintada debajo: la intro solo la tapa. Si este JS no
 *   llegara, el CSS la retira solo a los ~5 s.
 *
 * Desde aquí se puede encender el sonido de lluvia: ese toque es el gesto que
 * el navegador exige para reproducir audio.
 */
export default function IntroLoader() {
  const countRef = useRef<HTMLElement>(null);
  const lineRef = useRef<HTMLDivElement>(null);
  const sound = useSyncExternalStore(soundStore.subscribe, soundStore.get, soundStore.getServer);

  useEffect(() => {
    const root = document.documentElement;
    if (!root.classList.contains("intro-on")) return;
    let frame = 0;
    const started = performance.now();
    const tick = (now: number) => {
      const linear = Math.min(1, (now - started) / DURATION_MS);
      // Arranca y llega suave (ease-in-out), sin frenazo al final.
      const eased = linear < 0.5 ? 4 * linear ** 3 : 1 - Math.pow(-2 * linear + 2, 3) / 2;
      const value = Math.round(eased * 100);
      if (countRef.current) countRef.current.textContent = String(value).padStart(3, "0");
      lineRef.current?.style.setProperty("transform", `scaleX(${eased})`);
      if (linear < 1) frame = requestAnimationFrame(tick);
      else finish();
    };
    const finish = () => {
      try { sessionStorage.setItem("tz-intro", "1"); } catch { /* privado */ }
      root.classList.add("intro-leaving");
      window.setTimeout(() => {
        root.classList.remove("intro-on", "intro-leaving");
        root.classList.add("intro-done");
      }, LEAVE_MS);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <div className="intro" aria-hidden="true">
      <p className="intro-phrase">
        <span>Escribimos código</span>
        <span>con la lluvia en la ventana.</span>
      </p>
      <span className="intro-coords">44°44′ S · 72°41′ O</span>
      <strong className="intro-count"><b ref={countRef}>000</b><small>/ 100</small></strong>
      <button
        className="intro-sound"
        type="button"
        tabIndex={-1}
        aria-pressed={sound !== "off"}
        onClick={() => void setSound(sound !== "on")}
      >
        <i aria-hidden="true" className={sound === "off" ? "" : "is-on"}><span /><span /><span /><span /></i>
        {sound === "on" ? "lluvia sonando · silenciar" : sound === "waiting" ? "toca para oír la lluvia" : "activar sonido de lluvia"}
      </button>
      <div ref={lineRef} className="intro-line" />
    </div>
  );
}
