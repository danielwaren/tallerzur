"use client";

import { useEffect, useState, type RefObject } from "react";

/**
 * Progreso 0..1 del scroll a través de una "pista" alta con un hijo sticky:
 * 0 cuando la pista llega arriba, 1 cuando su final llega abajo. Solo
 * escucha el scroll mientras la pista está cerca de la pantalla.
 */
export function useTrackProgress(ref: RefObject<HTMLElement | null>, onProgress: (p: number) => void) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let frame = 0;
    let active = false;
    const measure = () => {
      frame = 0;
      const rect = el.getBoundingClientRect();
      const total = rect.height - window.innerHeight;
      const p = total > 0 ? Math.min(1, Math.max(0, -rect.top / total)) : 0;
      onProgress(p);
    };
    const onScroll = () => { if (active && !frame) frame = requestAnimationFrame(measure); };
    const io = new IntersectionObserver(([entry]) => {
      active = entry.isIntersecting;
      if (active) measure();
    }, { rootMargin: "20% 0px" });
    io.observe(el);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      io.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ref]);
}

/** true la primera vez que el elemento entra en pantalla (y se queda así). */
export function useSeen(ref: RefObject<HTMLElement | null>, margin = "0px") {
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || seen) return;
    const io = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { setSeen(true); io.disconnect(); }
    }, { rootMargin: margin });
    io.observe(el);
    return () => io.disconnect();
  }, [ref, margin, seen]);
  return seen;
}

export const reducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
