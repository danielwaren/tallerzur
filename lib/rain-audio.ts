/**
 * Lluvia sintetizada con Web Audio, sin archivos (0 KB de descarga).
 *
 * La versión del laboratorio (lab/rain-audio.mjs) sonaba bien pero plana:
 * tres capas con niveles fijos se oyen como un ventilador a los 20 segundos.
 * La lluvia real nunca es igual dos minutos seguidos. Aquí cada capa tiene su
 * propia vida:
 *
 *   1. garúa    — ruido rosa estéreo en agudos, la textura "shhh".
 *   2. cuerpo   — ruido en graves, la lluvia lejana contra el bosque.
 *   3. viento   — banda de ruido que se mueve en frecuencia y de lado a lado
 *                 con las rachas.
 *   4. gotas    — transitorios cortos que llegan en grupos, no en metrónomo.
 *   5. goterones— gotas pesadas que caen de las hojas o del alero: un "plop"
 *                 grave con caída de tono. Suben bajo el dosel (proyectos).
 *   6. trueno   — muy de vez en cuando, lejano y bajo, solo con lluvia fuerte.
 *
 * Encima de todo hay dos procesos lentos: el "oleaje" (la intensidad sube y
 * baja en ciclos de 8 a 25 s, como los chubascos del sur) y las rachas
 * (cada 12 a 35 s el viento aprieta, la garúa se abre y se acerca).
 *
 * El estado del clima llega desde lib/weather-bus: el sonido sigue al
 * capítulo que se ve en pantalla.
 */
import { weatherBus } from "@/lib/weather-bus";

const BASE_VOLUME = 0.06;
const TICK_MS = 90;

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
const rand = (min: number, max: number) => min + Math.random() * (max - min);

function pinkNoise(ctx: AudioContext, seconds: number, channels = 2) {
  const length = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(channels, length, ctx.sampleRate);
  for (let ch = 0; ch < channels; ch++) {
    const data = buffer.getChannelData(ch);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99765 * b0 + white * 0.099046;
      b1 = 0.963 * b1 + white * 0.2965164;
      b2 = 0.57 * b2 + white * 1.0526913;
      data[i] = (b0 + b1 + b2 + white * 0.1848) * 0.22;
    }
  }
  return buffer;
}

function whiteNoise(ctx: AudioContext, seconds: number) {
  const length = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

export type RainAudio = {
  readonly running: boolean;
  /** true solo cuando de verdad suena (el navegador ya lo permitió). */
  readonly audible: boolean;
  start(): void;
  /** Reintenta reanudar el audio: llamar dentro de un gesto del usuario. */
  unlock(): void;
  stop(): void;
};

export function createRainAudio(onAudible?: (audible: boolean) => void): RainAudio {
  let ctx: AudioContext | null = null;
  let running = false;
  let timer = 0;

  // Nodos que se modulan en el tiempo.
  let master: GainNode;
  let room: BiquadFilterNode;        // "detrás del vidrio": baja los agudos
  let hissFilter: BiquadFilterNode;
  let hissGain: GainNode;
  let bodyGain: GainNode;
  let windFilter: BiquadFilterNode;
  let windGain: GainNode;
  let windPan: StereoPannerNode;
  let thunderBus: GainNode;
  let clickBuffer: AudioBuffer;
  let rumbleBuffer: AudioBuffer;

  // Procesos lentos.
  let swell = 1, swellTarget = 1, swellNext = 0;
  let gust = 0, gustTarget = 0, gustNext = 0, gustEnd = 0;
  let cluster = 1, clusterNext = 0;
  let dropAcc = 0, heavyAcc = 0;
  let thunderNext = 0;
  let windCenter = 700;

  function build() {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    ctx = new AC();
    const c = ctx;
    const noise = pinkNoise(c, 4);
    clickBuffer = whiteNoise(c, 0.2);
    rumbleBuffer = pinkNoise(c, 8, 1);

    master = c.createGain();
    master.gain.value = 0;
    room = c.createBiquadFilter();
    room.type = "lowpass";
    room.frequency.value = 16000;
    room.Q.value = 0.4;
    room.connect(master).connect(c.destination);

    // 1 · garúa (estéreo: cada canal es ruido distinto, se oye ancha)
    const hissSrc = c.createBufferSource();
    hissSrc.buffer = noise; hissSrc.loop = true;
    const hp = c.createBiquadFilter();
    hp.type = "highpass"; hp.frequency.value = 850;
    hissFilter = c.createBiquadFilter();
    hissFilter.type = "lowpass"; hissFilter.frequency.value = 3200;
    hissGain = c.createGain(); hissGain.gain.value = 0.4;
    hissSrc.connect(hp).connect(hissFilter).connect(hissGain).connect(room);

    // 2 · cuerpo
    const bodySrc = c.createBufferSource();
    bodySrc.buffer = noise; bodySrc.loop = true;
    bodySrc.playbackRate.value = 0.81;
    const bodyFilter = c.createBiquadFilter();
    bodyFilter.type = "lowpass"; bodyFilter.frequency.value = 380;
    bodyGain = c.createGain(); bodyGain.gain.value = 0.3;
    bodySrc.connect(bodyFilter).connect(bodyGain).connect(room);

    // 3 · viento
    const windSrc = c.createBufferSource();
    windSrc.buffer = noise; windSrc.loop = true;
    windSrc.playbackRate.value = 0.67;
    windFilter = c.createBiquadFilter();
    windFilter.type = "bandpass"; windFilter.frequency.value = windCenter; windFilter.Q.value = 2.2;
    windGain = c.createGain(); windGain.gain.value = 0;
    windPan = c.createStereoPanner();
    windSrc.connect(windFilter).connect(windGain).connect(windPan).connect(room);

    // 6 · trueno (bus propio, sin pasar por el "vidrio": viene de lejos)
    thunderBus = c.createGain();
    thunderBus.gain.value = 1;
    thunderBus.connect(master);

    for (const s of [hissSrc, bodySrc, windSrc]) s.start(0, Math.random() * 3);

    const now = c.currentTime;
    swellNext = now + rand(4, 9);
    gustNext = now + rand(6, 14);
    clusterNext = now + rand(1, 3);
    thunderNext = now + rand(45, 90);
  }

  /** Gota fina: ruido muy corto en una banda al azar. */
  function droplet(at: number, loud: number) {
    const c = ctx!;
    const src = c.createBufferSource();
    src.buffer = clickBuffer;
    const band = c.createBiquadFilter();
    band.type = "bandpass";
    band.frequency.value = rand(700, 4200);
    band.Q.value = rand(3, 10);
    const env = c.createGain();
    const decay = rand(0.025, 0.11);
    const peak = rand(0.06, 0.22) * loud;
    env.gain.setValueAtTime(0, at);
    env.gain.linearRampToValueAtTime(peak, at + 0.002);
    env.gain.exponentialRampToValueAtTime(0.0001, at + decay);
    const pan = c.createStereoPanner();
    pan.pan.value = rand(-0.9, 0.9);
    src.connect(band).connect(env).connect(pan).connect(room);
    src.start(at, Math.random() * 0.05);
    src.stop(at + decay + 0.02);
  }

  /** Goterón: una gota gorda desde una hoja. Tono que cae + chasquido. */
  function heavyDrop(at: number, loud: number) {
    const c = ctx!;
    const osc = c.createOscillator();
    osc.type = "sine";
    const f0 = rand(520, 1100);
    osc.frequency.setValueAtTime(f0, at);
    osc.frequency.exponentialRampToValueAtTime(f0 * rand(0.35, 0.55), at + 0.09);
    const env = c.createGain();
    const peak = rand(0.05, 0.13) * loud;
    env.gain.setValueAtTime(0, at);
    env.gain.linearRampToValueAtTime(peak, at + 0.004);
    env.gain.exponentialRampToValueAtTime(0.0001, at + rand(0.08, 0.16));
    const pan = c.createStereoPanner();
    pan.pan.value = rand(-0.75, 0.75);
    osc.connect(env).connect(pan).connect(room);
    osc.start(at);
    osc.stop(at + 0.2);
    droplet(at, loud * 0.6);
  }

  /** Trueno lejano: ruido muy grave, ataque lento, cola larga. */
  function thunder(at: number, loud: number) {
    const c = ctx!;
    const src = c.createBufferSource();
    src.buffer = rumbleBuffer;
    const lp = c.createBiquadFilter();
    lp.type = "lowpass"; lp.frequency.value = rand(90, 160); lp.Q.value = 0.7;
    const env = c.createGain();
    const dur = rand(4, 7);
    const peak = rand(0.5, 0.9) * loud;
    env.gain.setValueAtTime(0, at);
    env.gain.linearRampToValueAtTime(peak * 0.5, at + 0.35);
    env.gain.linearRampToValueAtTime(peak, at + rand(0.8, 1.4));
    env.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    const pan = c.createStereoPanner();
    pan.pan.value = rand(-0.6, 0.6);
    src.connect(lp).connect(env).connect(pan).connect(thunderBus);
    src.start(at, Math.random() * 2);
    src.stop(at + dur + 0.1);
  }

  function tick() {
    if (!ctx || !running || ctx.state !== "running") return;
    const c = ctx;
    const t = c.currentTime;
    const dt = TICK_MS / 1000;
    const w = weatherBus;
    const rain = w.covered ? 0 : clamp(w.rain, 0, 1);
    const drip = w.covered ? 0 : clamp(w.drip, 0, 1);

    // Oleaje: cada tanto elige un nuevo nivel y se desliza hacia él.
    if (t >= swellNext) {
      swellTarget = rand(0.55, 1.25);
      swellNext = t + rand(8, 25);
    }
    swell += (swellTarget - swell) * (1 - Math.exp(-dt / 4));

    // Rachas.
    if (t >= gustNext) {
      gustTarget = rand(0.55, 1);
      gustEnd = t + rand(3, 7);
      gustNext = t + rand(12, 35);
    }
    if (gustTarget > 0 && t >= gustEnd) gustTarget = 0;
    gust += (gustTarget - gust) * (1 - Math.exp(-dt / (gustTarget > gust ? 1.2 : 2.6)));

    // Grupos de gotas: a ratos caen más juntas.
    if (t >= clusterNext) {
      cluster = Math.random() < 0.3 ? rand(1.6, 2.6) : rand(0.6, 1.2);
      clusterNext = t + rand(0.8, 4);
    }

    const windAmt = clamp(w.wind, 0, 1) * (0.4 + gust * 0.9);
    const level = rain * swell;

    hissFilter.frequency.setTargetAtTime(clamp(2600 + gust * 1900 + Math.abs(w.windX) * 4, 1500, 5200), t, 0.5);
    hissGain.gain.setTargetAtTime(0.42 * clamp(level * (0.85 + gust * 0.35), 0, 1.4), t, 0.6);
    bodyGain.gain.setTargetAtTime(0.32 * clamp(0.25 + level * 0.75, 0, 1.3) * (rain > 0.02 ? 1 : 0.15), t, 0.9);

    windCenter += (rand(380, 1250) - windCenter) * 0.02 + gust * 6;
    windFilter.frequency.setTargetAtTime(clamp(windCenter, 300, 1600), t, 0.8);
    windGain.gain.setTargetAtTime(0.16 * windAmt * (0.4 + rain * 0.6), t, 0.7);
    windPan.pan.setTargetAtTime(clamp(w.windX / 240, -0.8, 0.8), t, 1.2);

    // Nosotros: condensación = estamos adentro, la lluvia suena tras el vidrio.
    room.frequency.setTargetAtTime(16000 - clamp(w.condensation, 0, 1) * 14200, t, 1.2);

    // Gotas finas.
    dropAcc += (4 + 22 * level * cluster) * dt * (rain > 0.02 ? 1 : 0);
    let guard = 0;
    while (dropAcc >= 1 && guard++ < 10) {
      dropAcc -= 1;
      droplet(t + Math.random() * dt, 0.6 + level * 0.5);
    }

    // Goterones: pocos, irregulares; muchos más bajo el dosel.
    heavyAcc += (0.25 + rain * 0.5 + drip * 2.4) * dt * Math.random() * 2;
    if (heavyAcc >= 1) {
      heavyAcc = Math.random() * -0.6;
      heavyDrop(t + Math.random() * dt, 0.6 + drip * 0.6);
    }

    // Trueno: muy de vez en cuando y solo si llueve fuerte.
    if (t >= thunderNext) {
      if (rain > 0.55) thunder(t + 0.05, 0.45 + rain * 0.4);
      thunderNext = t + rand(70, 160);
    }
  }

  function fadeIn() {
    const t = ctx!.currentTime;
    master.gain.cancelScheduledValues(t);
    master.gain.setValueAtTime(master.gain.value, t);
    master.gain.linearRampToValueAtTime(BASE_VOLUME, t + 3);
  }

  const onVisibility = () => {
    if (!ctx) return;
    if (document.hidden) void ctx.suspend();
    else if (running) void ctx.resume();
  };

  return {
    get running() { return running; },

    get audible() { return running && ctx?.state === "running"; },

    /**
     * Enciende la lluvia. Si el navegador todavía no permite audio (no hubo
     * un gesto del usuario), el contexto queda suspendido sin bloquear nada y
     * empieza a sonar —con fundido— en cuanto `unlock()` lo reanuda.
     */
    start() {
      if (running) return;
      running = true;
      if (!ctx) {
        build();
        ctx!.addEventListener("statechange", () => {
          if (ctx!.state === "running" && running) fadeIn();
          onAudible?.(running && ctx!.state === "running");
        });
      }
      window.clearInterval(timer);
      timer = window.setInterval(tick, TICK_MS);
      document.addEventListener("visibilitychange", onVisibility);
      if (ctx!.state === "running") fadeIn();
      else ctx!.resume().catch(() => { /* espera un gesto */ });
      onAudible?.(ctx!.state === "running");
    },

    unlock() {
      if (running && ctx && ctx.state !== "running") ctx.resume().catch(() => {});
    },

    stop() {
      running = false;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibility);
      if (!ctx) return;
      const c = ctx;
      const t = c.currentTime;
      master.gain.cancelScheduledValues(t);
      master.gain.setTargetAtTime(0, t, 0.3);
      window.setTimeout(() => { if (!running) void c.suspend(); }, 1600);
    },
  };
}
