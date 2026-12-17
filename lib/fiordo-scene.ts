/**
 * Escena three.js de la propuesta A: un fiordo de Aysén hecho de puntos.
 *
 * Terreno procedural (sin datos ni texturas que descargar): montañas con
 * ruido, un canal serpenteante que entra entre ellas y Puerto Cisnes en la
 * orilla. La cámara recorre cuatro paradas, una por razón, según el avance
 * del scroll:
 *
 *   0 · el pueblo        → un faro que late sobre Puerto Cisnes
 *   1 · WhatsApp         → un mensaje viaja en arco hasta "ti" y vuelve
 *   2 · menos de 24 h    → un anillo-reloj se completa alrededor del pueblo
 *   3 · mala señal       → ondas de señal cruzan el canal; el sitio llega igual
 */
import * as THREE from "three";

type Stop = { pos: THREE.Vector3; look: THREE.Vector3 };

const TOWN = new THREE.Vector3(-1.2, 0.05, 0.6);
const YOU = new THREE.Vector3(5.2, 0.9, -3.6);

function hash(x: number, y: number) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}
function noise(x: number, y: number) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x: number, y: number) {
  let sum = 0, amp = 0.55, f = 1;
  for (let i = 0; i < 5; i++) { sum += amp * noise(x * f, y * f); f *= 2.03; amp *= 0.5; }
  return sum;
}
/** Centro del canal en x para una profundidad z: serpentea. */
const channelX = (z: number) => Math.sin(z * 0.42) * 1.6 - 0.2 + Math.sin(z * 1.1) * 0.35;

function height(x: number, z: number) {
  const dist = Math.abs(x - channelX(z));
  const valley = Math.min(1, Math.max(0, (dist - 0.55) / 2.2));
  const ridge = Math.pow(fbm(x * 0.38 + 7, z * 0.38 + 3), 1.6) * 3.4;
  return valley * valley * (0.35 + ridge) - 0.12;
}

export type FiordoScene = {
  setProgress(p: number): void;
  setPointer(x: number, y: number): void;
  resize(): void;
  start(): void;
  stop(): void;
  dispose(): void;
};

export function createFiordoScene(canvas: HTMLCanvasElement): FiordoScene {
  TOWN.y = Math.max(0, height(TOWN.x, TOWN.z)) + 0.02;
  YOU.y = Math.max(0, height(YOU.x, YOU.z)) + 0.25;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "low-power" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x090b08, 7, 19);
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 60);

  // ── Terreno de puntos ────────────────────────────────────────────────
  const cols = 190, rows = 150, w = 18, d = 15;
  const positions = new Float32Array(cols * rows * 3);
  const colors = new Float32Array(cols * rows * 3);
  const water: number[] = [];
  const low = new THREE.Color(0x2c3a33), high = new THREE.Color(0xdfe4d8), sea = new THREE.Color(0x5f7c7a);
  const tmp = new THREE.Color();
  let i = 0;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = (c / (cols - 1) - 0.5) * w + (hash(c, r) - 0.5) * 0.05;
      const z = (r / (rows - 1) - 0.5) * d + (hash(r, c) - 0.5) * 0.05;
      let y = height(x, z);
      if (y < 0) { y = 0; water.push(i); tmp.copy(sea); }
      else tmp.copy(low).lerp(high, Math.min(1, y / 2.6));
      positions.set([x, y, z], i * 3);
      colors.set([tmp.r, tmp.g, tmp.b], i * 3);
      i++;
    }
  }
  const terrainGeo = new THREE.BufferGeometry();
  terrainGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  terrainGeo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  const terrainMat = new THREE.PointsMaterial({
    size: 0.036, vertexColors: true, transparent: true, opacity: 0.92, sizeAttenuation: true, depthWrite: false,
  });
  const terrain = new THREE.Points(terrainGeo, terrainMat);
  scene.add(terrain);
  const waterIdx = Uint32Array.from(water);

  // ── Puerto Cisnes: faro ──────────────────────────────────────────────
  const beaconMat = new THREE.MeshBasicMaterial({ color: 0xf1e6c8, transparent: true });
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.07, 16, 12), beaconMat);
  beacon.position.copy(TOWN).add(new THREE.Vector3(0, 0.08, 0));
  scene.add(beacon);
  const stemGeo = new THREE.BufferGeometry().setFromPoints([TOWN.clone(), TOWN.clone().add(new THREE.Vector3(0, 1.1, 0))]);
  const stem = new THREE.Line(stemGeo, new THREE.LineBasicMaterial({ color: 0xf1e6c8, transparent: true, opacity: 0.55 }));
  scene.add(stem);
  const pulses = [0, 1, 2].map(() => {
    const m = new THREE.Mesh(
      new THREE.RingGeometry(0.98, 1, 64),
      new THREE.MeshBasicMaterial({ color: 0xf1e6c8, transparent: true, side: THREE.DoubleSide, depthWrite: false }),
    );
    m.rotation.x = -Math.PI / 2;
    m.position.copy(TOWN).add(new THREE.Vector3(0, 0.02, 0));
    scene.add(m);
    return m;
  });

  // ── Paso 1: arco del mensaje ─────────────────────────────────────────
  const mid = TOWN.clone().lerp(YOU, 0.5).add(new THREE.Vector3(0, 2.6, 0));
  const curve = new THREE.QuadraticBezierCurve3(TOWN.clone().add(new THREE.Vector3(0, 0.1, 0)), mid, YOU);
  const arcGeo = new THREE.BufferGeometry().setFromPoints(curve.getPoints(120));
  const arcMat = new THREE.LineDashedMaterial({ color: 0x9fd8b4, dashSize: 0.08, gapSize: 0.06, transparent: true, opacity: 0 });
  const arc = new THREE.Line(arcGeo, arcMat);
  arc.computeLineDistances();
  scene.add(arc);
  const msgMat = new THREE.MeshBasicMaterial({ color: 0x9fd8b4, transparent: true, opacity: 0 });
  const msg = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 10), msgMat);
  scene.add(msg);
  const youMat = new THREE.MeshBasicMaterial({ color: 0xe9ece3, transparent: true, opacity: 0 });
  const you = new THREE.Mesh(new THREE.OctahedronGeometry(0.11), youMat);
  you.position.copy(YOU);
  scene.add(you);

  // ── Paso 2: anillo-reloj ─────────────────────────────────────────────
  const clockMat = new THREE.MeshBasicMaterial({ color: 0xf1e6c8, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
  const clock = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.68, 96, 1, 0, 0.001), clockMat);
  clock.rotation.x = -Math.PI / 2;
  clock.position.copy(TOWN).add(new THREE.Vector3(0, 0.04, 0));
  scene.add(clock);
  const ticks: THREE.Mesh[] = [];
  for (let h = 0; h < 24; h++) {
    const a = (h / 24) * Math.PI * 2;
    const t = new THREE.Mesh(new THREE.PlaneGeometry(0.012, h % 6 === 0 ? 0.12 : 0.06), clockMat);
    t.rotation.x = -Math.PI / 2;
    t.rotation.z = -a;
    t.position.copy(TOWN).add(new THREE.Vector3(Math.sin(a) * 0.8, 0.04, -Math.cos(a) * 0.8));
    scene.add(t);
    ticks.push(t);
  }
  let clockSweep = 0.001;

  // ── Paso 3: ondas de señal ───────────────────────────────────────────
  const antenna = new THREE.Vector3(2.4, 1.6, 2.2);
  const waves = [0, 1, 2, 3, 4].map(() => {
    const m = new THREE.Mesh(
      new THREE.TorusGeometry(1, 0.006, 6, 96),
      new THREE.MeshBasicMaterial({ color: 0xb9d6e0, transparent: true, opacity: 0, depthWrite: false }),
    );
    m.rotation.x = -Math.PI / 2;
    m.position.copy(antenna);
    scene.add(m);
    return m;
  });
  const mast = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints([antenna.clone().setY(height(antenna.x, antenna.z)), antenna.clone()]),
    new THREE.LineBasicMaterial({ color: 0xb9d6e0, transparent: true, opacity: 0 }),
  );
  scene.add(mast);

  // ── Cámara por paradas ───────────────────────────────────────────────
  const stops: Stop[] = [
    { pos: new THREE.Vector3(-2.2, 4.6, 7.2), look: TOWN.clone() },
    { pos: new THREE.Vector3(-4.6, 4.6, 5.6), look: TOWN.clone().lerp(YOU, 0.55).setY(0.8) },
    { pos: new THREE.Vector3(-1.9, 3.6, 3.9), look: TOWN.clone() },
    { pos: new THREE.Vector3(5.4, 4.4, 6.8), look: new THREE.Vector3(0.6, 0.3, 0.6) },
  ];
  const camPos = stops[0].pos.clone();
  const camLook = stops[0].look.clone();
  const wantPos = new THREE.Vector3();
  const wantLook = new THREE.Vector3();
  let progress = 0;
  let portrait = false;
  const pointer = { x: 0, y: 0, sx: 0, sy: 0 };

  const smooth = (t: number) => t * t * (3 - 2 * t);
  const stepWeight = (p: number, k: number) => {
    // 1 cuando el scroll está en la parada k, 0 lejos de ella.
    const center = (k + 0.5) / stops.length;
    return Math.max(0, 1 - Math.abs(p - center) * stops.length * 1.15);
  };

  function cameraFor(p: number) {
    const f = Math.min(stops.length - 1.0001, Math.max(0, p * stops.length - 0.5));
    const k = Math.floor(f);
    const t = smooth(f - k);
    const a = stops[k], b = stops[Math.min(k + 1, stops.length - 1)];
    wantPos.copy(a.pos).lerp(b.pos, t);
    wantLook.copy(a.look).lerp(b.look, t);
    // En pantallas verticales la cámara se aleja: entra más fiordo a lo ancho.
    if (portrait) wantPos.sub(wantLook).multiplyScalar(1.3).add(wantLook);
  }

  function resize() {
    const { clientWidth: cw, clientHeight: ch } = canvas;
    if (!cw || !ch) return;
    renderer.setSize(cw, ch, false);
    camera.aspect = cw / ch;
    // En pantallas angostas se abre el ángulo para que entre el fiordo.
    portrait = cw < ch;
    camera.fov = portrait ? 56 : 42;
    terrainMat.size = portrait ? 0.03 : 0.036;
    camera.updateProjectionMatrix();
  }

  let frame = 0;
  let last = performance.now();
  const clockGeoFor = (sweep: number) => new THREE.RingGeometry(0.62, 0.68, 96, 1, Math.PI / 2, -sweep);

  function render(now: number) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const t = now / 1000;

    cameraFor(progress);
    pointer.sx += (pointer.x - pointer.sx) * 0.05;
    pointer.sy += (pointer.y - pointer.sy) * 0.05;
    wantPos.x += pointer.sx * 0.5;
    wantPos.y += pointer.sy * 0.3;
    const k = 1 - Math.pow(0.02, dt);
    camPos.lerp(wantPos, k);
    camLook.lerp(wantLook, k);
    camera.position.copy(camPos);
    camera.lookAt(camLook);

    // Agua: un leve vaivén de los puntos del canal.
    const pos = terrainGeo.attributes.position as THREE.BufferAttribute;
    for (let j = 0; j < waterIdx.length; j++) {
      const idx = waterIdx[j];
      const x = positions[idx * 3], z = positions[idx * 3 + 2];
      pos.array[idx * 3 + 1] = Math.sin(x * 2.1 + t * 1.3) * Math.cos(z * 1.7 + t) * 0.025;
    }
    pos.needsUpdate = true;

    const w0 = stepWeight(progress, 0), w1 = stepWeight(progress, 1), w2 = stepWeight(progress, 2), w3 = stepWeight(progress, 3);

    // Faro
    beaconMat.opacity = 0.75 + Math.sin(t * 3) * 0.25;
    pulses.forEach((m, n) => {
      const phase = ((t * 0.45 + n / 3) % 1);
      m.scale.setScalar(0.15 + phase * 1.6);
      (m.material as THREE.MeshBasicMaterial).opacity = (1 - phase) * (0.25 + w0 * 0.6);
    });

    // Mensaje
    arcMat.opacity = w1 * 0.9;
    youMat.opacity = w1;
    msgMat.opacity = w1;
    you.rotation.y += dt * 1.2;
    const trip = (t * 0.32) % 1;
    const along = trip < 0.5 ? trip * 2 : 2 - trip * 2;
    msg.position.copy(curve.getPoint(smooth(along)));

    // Reloj: se llena mientras se está en la parada 2.
    const wantSweep = Math.max(0.001, Math.min(1, w2 * 1.4)) * Math.PI * 2 * 0.98;
    if (Math.abs(wantSweep - clockSweep) > 0.01) {
      clockSweep += (wantSweep - clockSweep) * 0.12;
      clock.geometry.dispose();
      clock.geometry = clockGeoFor(clockSweep);
    }
    clockMat.opacity = Math.min(1, w2 * 1.5) * 0.9;

    // Señal
    (mast.material as THREE.LineBasicMaterial).opacity = w3;
    waves.forEach((m, n) => {
      const phase = ((t * 0.28 + n / waves.length) % 1);
      m.scale.setScalar(0.2 + phase * 5.5);
      (m.material as THREE.MeshBasicMaterial).opacity = (1 - phase) * w3 * 0.8;
    });

    renderer.render(scene, camera);
    frame = requestAnimationFrame(render);
  }

  resize();
  cameraFor(0);
  camPos.copy(wantPos);
  camLook.copy(wantLook);

  return {
    setProgress(p) { progress = p; },
    setPointer(x, y) { pointer.x = x; pointer.y = y; },
    resize,
    start() { if (!frame) { last = performance.now(); frame = requestAnimationFrame(render); } },
    stop() { cancelAnimationFrame(frame); frame = 0; },
    dispose() {
      cancelAnimationFrame(frame);
      frame = 0;
      scene.traverse((o) => {
        const mesh = o as THREE.Mesh;
        mesh.geometry?.dispose();
        const mat = mesh.material as THREE.Material | THREE.Material[] | undefined;
        if (Array.isArray(mat)) mat.forEach((m) => m.dispose()); else mat?.dispose();
      });
      renderer.dispose();
    },
  };
}
