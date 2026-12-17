"use client";

import { useEffect, useRef, useState } from "react";
import { TRUST } from "@/lib/services";
import { reducedMotion, useTrackProgress } from "@/lib/use-track";
import type { FiordoScene } from "@/lib/fiordo-scene";

const DETAIL = [
  { kicker: "44°44′ S · 72°41′ O", note: "Conocemos la temporada, la señal y a quien te busca." },
  { kicker: "un solo número", note: "Escribes y te contesta quien hizo tu sitio. Sin tickets." },
  { kicker: "reloj de temporada", note: "Menos de 24 h siempre. Menos de 4 h hábiles si se cae en enero." },
  { kicker: "dos barras bastan", note: "Sitios livianos: llegan aunque la antena esté al otro lado del canal." },
];

/**
 * Franja "por qué TallerZur" · El fiordo. Un mapa 3D de puntos (three.js) que la cámara
 * recorre con el scroll; cada parada cuenta una de las cuatro razones.
 * three.js (~150 KB gzip) se descarga solo cuando la sección se acerca.
 */
export default function TrustFiordo() {
  const trackRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<FiordoScene | null>(null);
  const [step, setStep] = useState(0);
  const [ready, setReady] = useState(false);

  useTrackProgress(trackRef, (p) => {
    sceneRef.current?.setProgress(p);
    setStep(Math.min(3, Math.floor(p * 4)));
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    const track = trackRef.current;
    if (!canvas || !track || reducedMotion()) return;
    let disposed = false;
    let visible = false;
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible && !sceneRef.current) {
        void import("@/lib/fiordo-scene").then(({ createFiordoScene }) => {
          if (disposed || sceneRef.current) return;
          sceneRef.current = createFiordoScene(canvas);
          setReady(true);
          if (visible) sceneRef.current.start();
        });
      } else if (visible) sceneRef.current?.start();
      else sceneRef.current?.stop();
    }, { rootMargin: "30% 0px" });
    io.observe(track);
    const onResize = () => sceneRef.current?.resize();
    const onMove = (e: PointerEvent) => sceneRef.current?.setPointer(e.clientX / innerWidth - 0.5, e.clientY / innerHeight - 0.5);
    window.addEventListener("resize", onResize);
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      disposed = true;
      io.disconnect();
      window.removeEventListener("resize", onResize);
      window.removeEventListener("pointermove", onMove);
      sceneRef.current?.dispose();
      sceneRef.current = null;
    };
  }, []);

  return (
    <section className="trust-alt alt-fiordo" aria-label="Por qué TallerZur">
      <div ref={trackRef} className="fiordo-track">
        <div className="fiordo-sticky">
          <canvas ref={canvasRef} className={ready ? "fiordo-canvas is-ready" : "fiordo-canvas"} aria-hidden="true" />
          <div className="fiordo-head">
            <p className="section-label">por qué tallerzur</p>
            <p className="fiordo-title">Cuatro razones<br />para trabajar con nosotros.</p>
          </div>
          <ol className="fiordo-steps">
            {TRUST.map((item, index) => (
              <li key={item.title} className={index === step ? "is-active" : index < step ? "is-past" : ""}>
                <small>{String(index + 1).padStart(2, "0")} · {DETAIL[index].kicker}</small>
                <strong>{item.title}</strong>
                <span>{DETAIL[index].note}</span>
              </li>
            ))}
          </ol>
          <div className="fiordo-dots" aria-hidden="true">
            {TRUST.map((item, index) => <i key={item.title} className={index <= step ? "is-on" : ""} />)}
          </div>
        </div>
      </div>
    </section>
  );
}
