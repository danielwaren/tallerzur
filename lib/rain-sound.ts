/**
 * Interruptor único del sonido de lluvia, compartido por la intro y el
 * header. La lluvia viene ENCENDIDA por defecto; si la persona la apaga, se
 * recuerda para la próxima visita.
 *
 * Los navegadores no dejan sonar audio antes del primer gesto del usuario
 * (toque, clic o tecla; el scroll con rueda no cuenta). Por eso el motor se
 * prepara al cargar y queda "esperando": suena con el primer toque en
 * cualquier parte de la página, sin que la persona tenga que buscar el botón.
 */
import type { RainAudio } from "@/lib/rain-audio";

export type SoundState = "off" | "waiting" | "on";

const KEY = "tz-sonido";
let engine: RainAudio | null = null;
let state: SoundState = "off";
const listeners = new Set<() => void>();

const set = (next: SoundState) => { state = next; listeners.forEach((fn) => fn()); };

/** Encendida salvo que la persona la haya apagado antes. */
export function soundPreferred(): boolean {
  try { return localStorage.getItem(KEY) !== "0"; } catch { return true; }
}

/** Para useSyncExternalStore. */
export const soundStore = {
  subscribe: (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; },
  get: () => state,
  getServer: (): SoundState => "off",
};

async function ensureEngine() {
  if (!engine) {
    const { createRainAudio } = await import("@/lib/rain-audio");
    engine = createRainAudio((audible) => {
      if (state !== "off") set(audible ? "on" : "waiting");
    });
  }
  return engine;
}

const GESTURES = ["pointerdown", "keydown", "touchend", "click"] as const;
const unlock = () => engine?.unlock();
function listenForGesture(active: boolean) {
  for (const g of GESTURES) {
    if (active) window.addEventListener(g, unlock, { capture: true, passive: true });
    else window.removeEventListener(g, unlock, { capture: true });
  }
}

export async function setSound(next: boolean) {
  try { localStorage.setItem(KEY, next ? "1" : "0"); } catch { /* modo privado */ }
  if (!next) {
    set("off");
    listenForGesture(false);
    engine?.stop();
    return;
  }
  set("waiting");
  const e = await ensureEngine();
  if (state === "off") return;
  e.start();
  e.unlock();
  if (e.audible) set("on");
  else listenForGesture(true);
}

/** Al cargar la página: enciende la lluvia salvo que la persona la apagó. */
let booted = false;
export function bootSound() {
  if (booted || !soundPreferred()) return;
  booted = true;
  // Sin reduced-motion no hay razón para callar; con datos reducidos, sí.
  const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
  if (saveData) return;
  void setSound(true);
}
