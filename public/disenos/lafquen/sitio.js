(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const EN = document.documentElement.lang === 'en', t = (es, en) => (EN ? en : es);
  const lim = (v, a, b) => Math.min(b, Math.max(a, v)), mezcla = (a, b, k) => a + (b - a) * k;
  const INICIO = document.body.classList.contains('es-inicio'), QUIETO = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const dos = (n) => String(n).padStart(2, '0');
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const color = (a, b, k) => { const A = rgb(a), B = rgb(b); return `rgb(${A.map((v, i) => Math.round(mezcla(v, B[i], k)))})`; };

  /* Sol de Puerto Cisnes. Aysén usa UTC-3 todo el año. */
  const LAT = -44.7317, LON = -72.6823, RAD = Math.PI / 180;
  const ahora = () => new Date(Date.now() - 3 * 36e5);               // sus getUTC* dan la hora local de Aysén
  const minutos = (d) => d.getUTCHours() * 60 + d.getUTCMinutes();
  const hhmm = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(Math.round(m) % 60).padStart(2, '0')}`;
  const solar = (d) => {
    const n = Math.floor((Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - Date.UTC(d.getUTCFullYear(), 0, 0)) / 864e5);
    const g = 2 * Math.PI / 365 * (n - .5);
    const ec = 229.18 * (.000075 + .001868 * Math.cos(g) - .032077 * Math.sin(g) - .014615 * Math.cos(2 * g) - .040849 * Math.sin(2 * g));
    const dec = .006918 - .399912 * Math.cos(g) + .070257 * Math.sin(g) - .006758 * Math.cos(2 * g) + .000907 * Math.sin(2 * g) - .002697 * Math.cos(3 * g) + .00148 * Math.sin(3 * g);
    const mediodia = 720 - 4 * LON - ec - 180;
    const altura = (m) => Math.asin(Math.sin(LAT * RAD) * Math.sin(dec) + Math.cos(LAT * RAD) * Math.cos(dec) * Math.cos((m - mediodia) / 4 * RAD)) / RAD;
    const H = Math.acos(Math.cos(90.833 * RAD) / (Math.cos(LAT * RAD) * Math.cos(dec)) - Math.tan(LAT * RAD) * Math.tan(dec)) / RAD * 4;
    return { altura, sale: mediodia - H, ocaso: mediodia + H };
  };
  const ABRE = 750, cierra = (d) => (d.getUTCDay() === 0 ? 1320 : 1410);

  /* Portada: avanza sola; la foto siguiente se abre desde el sol, como una onda en el agua */
  if (INICIO) {
    const caja = $('.portada'), foco = $('#escenas'), figs = $$('.escena'), ims = figs.map((f) => $('img', f)), lineas = $$('.linea'), textos = $('.lineas');
    const disco = $('.disco'), cta = $('#cuentaEs'), marcha = $('.marcha'), pausa = $('#pausa'), N = figs.length, DUR = 1500;
    let act = 0, b = 1, k = 0, anim = 0, cola = 0, C = [0, 0], enCurso = false;
    const cargar = () => ims.forEach((i) => { if (i.dataset.src) { i.srcset = i.dataset.srcset; i.src = i.dataset.src; delete i.dataset.src; } });
    if (document.readyState === 'complete') cargar(); else addEventListener('load', cargar);

    // Dibujo con WebGL solo mientras dura el cambio. Sin WebGL, el mismo círculo se recorta con CSS.
    const lienzo = document.createElement('canvas'); lienzo.className = 'onda'; lienzo.setAttribute('aria-hidden', 'true'); foco.append(lienzo);
    const onda = QUIETO ? null : (() => {
      const g = lienzo.getContext('webgl', { alpha: false, antialias: false }); if (!g) return null;
      const VS = 'attribute vec2 v;void main(){gl_Position=vec4(v,0.,1.);}';
      const FS = `precision highp float;
uniform sampler2D A,B;uniform vec2 R,C;uniform float K,D;uniform vec4 a,b;
vec3 foto(sampler2D s,vec4 q,vec2 p){vec2 u=(p-q.xy)/q.zw;vec2 d=step(vec2(0.),u)*step(u,vec2(1.));return mix(vec3(.047,.09,.137),texture2D(s,u).rgb,d.x*d.y);}
void main(){
  vec2 p=vec2(gl_FragCoord.x,R.y*D-gl_FragCoord.y)/D,q=p-C;float d=length(q);vec2 n=q/max(d,1.);
  float L=length(max(C,R-C)),F=.2*min(max(R.x,R.y),1100.),r=K*(L+2.*F)-F,vida=sin(3.14159*K);
  float g=atan(q.y,q.x),e=(d-r)/F+.07*vida*(sin(g*5.+K*7.)+.6*sin(g*9.-K*11.));
  float cerca=exp(-e*e*3.5)*vida,ola=sin(e*11.)*cerca;
  vec3 x=foto(A,a,p-n*(ola*34.+cerca*26.));
  vec3 y=foto(B,b,C+(p-C)*(1.-.14*(1.-K)*(1.-K))+n*ola*26.);
  vec3 c=mix(y,x,smoothstep(-.05,.05,e));
  c+=vec3(.97,.52,.16)*exp(-e*e*26.)*vida*.42+ola*.05;
  gl_FragColor=vec4(c,1.);}`;
      const pr = g.createProgram();
      for (const [tipo, txt] of [[g.VERTEX_SHADER, VS], [g.FRAGMENT_SHADER, FS]]) { const s = g.createShader(tipo); g.shaderSource(s, txt); g.compileShader(s); g.attachShader(pr, s); }
      g.linkProgram(pr); if (!g.getProgramParameter(pr, g.LINK_STATUS)) return null;
      g.useProgram(pr); g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW);
      const v = g.getAttribLocation(pr, 'v'); g.enableVertexAttribArray(v); g.vertexAttribPointer(v, 2, g.FLOAT, false, 0, 0);
      const u = (n) => g.getUniformLocation(pr, n), U = { R: u('R'), C: u('C'), K: u('K'), D: u('D'), a: u('a'), b: u('b') };
      g.uniform1i(u('A'), 0); g.uniform1i(u('B'), 1);
      const tex = [], TOPE = g.getParameter(g.MAX_TEXTURE_SIZE);
      const subir = (j) => {                                        // una textura por foto; se rehace si el navegador eligió otro tamaño
        const im = ims[j]; if (tex[j] && tex[j].src === im.currentSrc) return true;
        if (!im.complete || !im.naturalWidth || Math.max(im.naturalWidth, im.naturalHeight) > TOPE) return false;
        const x = tex[j] ? tex[j].x : g.createTexture(); g.activeTexture(g.TEXTURE2); g.bindTexture(g.TEXTURE_2D, x);
        g.texImage2D(g.TEXTURE_2D, 0, g.RGB, g.RGB, g.UNSIGNED_BYTE, im);
        [[g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE], [g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR]].forEach(([q, w]) => g.texParameteri(g.TEXTURE_2D, q, w));
        tex[j] = { x, src: im.currentSrc }; return true;
      };
      const marco = (im) => {                                       // dónde cae la foto completa, igual que object-fit:cover
        const s = getComputedStyle(im), [px, py] = s.objectPosition.split(' ').map((z) => parseFloat(z) / 100), z = parseFloat(s.scale) || 1;
        const w = im.offsetWidth, h = im.offsetHeight, f = Math.max(w / im.naturalWidth, h / im.naturalHeight), iw = im.naturalWidth * f, ih = im.naturalHeight * f;
        const cx = im.offsetLeft + w / 2, cy = im.offsetTop + h / 2;
        return [cx + ((w - iw) * px - w / 2) * z, cy + ((h - ih) * py - h / 2) * z, iw * z, ih * z];
      };
      let viva = true; lienzo.addEventListener('webglcontextlost', () => { viva = false; });
      return {
        subir: (j) => viva && subir(j),
        dibujar() {
          if (!viva || !subir(act) || !subir(b)) return false;
          const w = foco.clientWidth, h = foco.clientHeight, D = Math.min(devicePixelRatio || 1, 1.5), W = Math.round(w * D), H = Math.round(h * D);
          if (lienzo.width !== W || lienzo.height !== H) { lienzo.width = W; lienzo.height = H; } g.viewport(0, 0, W, H);
          g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, tex[act].x); g.activeTexture(g.TEXTURE1); g.bindTexture(g.TEXTURE_2D, tex[b].x);
          g.uniform2f(U.R, w, H / D); g.uniform2f(U.C, C[0], C[1]); g.uniform1f(U.K, k); g.uniform1f(U.D, D);
          g.uniform4fv(U.a, marco(ims[act])); g.uniform4fv(U.b, marco(ims[b])); g.drawArrays(g.TRIANGLES, 0, 3); return true;
        },
      };
    })();

    const enSopa = figs.findIndex((f) => f.classList.contains('escena-sopa-alta'));
    const pintar = () => {
      const cambia = k > 0, gl = cambia && onda && onda.dibujar();
      lienzo.style.visibility = gl ? 'visible' : 'hidden';
      figs.forEach((f, j) => {
        f.style.visibility = j === act || (cambia && j === b) ? 'visible' : 'hidden'; f.style.zIndex = cambia && j === b ? 1 : 0;
        f.style.clipPath = cambia && j === b && !gl ? `circle(${k * Math.hypot(Math.max(C[0], foco.clientWidth - C[0]), Math.max(C[1], foco.clientHeight - C[1]))}px at ${C[0]}px ${C[1]}px)` : 'none';
        f.classList.toggle('viva', j === act || (cambia && j === b));
      });
      foco.style.setProperty('--sopa', act === enSopa ? 1 - k : b === enSopa ? k : 0);
      // el sol cruza el nombre; al volver a la primera foto se pone a la derecha y sale a la izquierda
      const vuelta = cambia && Math.abs(b - act) > 1, p = vuelta ? (k < .5 ? act : b) : act + (b - act) * k;
      disco.style.setProperty('--x', (p / (N - 1)).toFixed(4)); disco.style.setProperty('--y', Math.sin(Math.PI * p / (N - 1)).toFixed(4));
      disco.style.scale = vuelta ? Math.abs(1 - 2 * k).toFixed(3) : '1';
      const n = k > .5 ? b : act; if (+textos.dataset.n !== n) { textos.dataset.n = n; lineas.forEach((l, j) => l.classList.toggle('on', j === n)); cta.textContent = `${dos(n + 1)} / ${dos(N)}`; }
    };
    const preparar = () => { const s = (act + 1) % N; ims[s].decode?.().then(() => { if (!enCurso) onda?.subir(s); }).catch(() => {}); };
    const contar = () => { marcha.classList.remove('va'); void marcha.offsetWidth; marcha.classList.add('va'); };   // reinicia la cuenta
    const abrir = (n) => { b = (n + N) % N; const r = disco.getBoundingClientRect(), q = foco.getBoundingClientRect(); C = [r.left + r.width / 2 - q.left, r.top + r.height / 2 - q.top]; };
    const llevar = (hasta, dur) => {
      const a = k; let t0 = performance.now(), prev = t0; enCurso = true; marcha.classList.remove('va'); cancelAnimationFrame(anim);
      const paso = (ya) => {
        if (ya - prev > 250) t0 += ya - prev - 250; prev = ya;                // un tirón no se come la transición
        const z = lim((ya - t0) / dur, 0, 1); k = mezcla(a, hasta, z < .5 ? 2 * z * z : 1 - (-2 * z + 2) ** 2 / 2);
        if (z < 1) { pintar(); anim = requestAnimationFrame(paso); return; }
        if (hasta) act = b; k = 0; enCurso = false; pintar();
        if (cola) { const d = cola; cola = 0; pasar(d); } else { contar(); preparar(); }
      };
      anim = requestAnimationFrame(paso);
    };
    const pasar = async (d) => {
      if (enCurso) { cola = d; return; }
      cargar(); enCurso = true; marcha.classList.remove('va'); const n = (act + d + N) % N;
      await Promise.race([ims[n].decode?.().catch(() => {}), new Promise((s) => setTimeout(s, 4000))]);
      abrir(n);
      if (QUIETO || document.hidden) { act = b; k = 0; enCurso = false; pintar(); contar(); return; }
      llevar(1, DUR);
    };

    // La cuenta es una animación CSS: se congela al pausar, al arrastrar, con el teclado encima o fuera de pantalla
    let parada = QUIETO, fuera = false;
    const frenar = () => {
      const quieta = parada || fuera || document.hidden || x0 !== null || foco.matches(':focus-visible') || !!textos.querySelector('a:hover,a:focus-visible');
      marcha.style.animationPlayState = quieta ? 'paused' : 'running'; textos.setAttribute('aria-live', parada ? 'polite' : 'off');
      pausa.textContent = parada ? t('Seguir', 'Play') : t('Pausar', 'Pause');
    };
    marcha.addEventListener('animationend', () => pasar(1));
    pausa.addEventListener('click', () => { parada = !parada; frenar(); }); if (QUIETO) pausa.hidden = true;
    new IntersectionObserver(([e]) => { fuera = e.intersectionRatio < .4; caja.classList.toggle('lejos', fuera); frenar(); }, { threshold: [0, .4] }).observe(caja);
    document.addEventListener('visibilitychange', () => frenar());
    ['focusin', 'focusout', 'pointerover', 'pointerout'].forEach((n) => caja.addEventListener(n, () => setTimeout(frenar)));

    $$('[data-es]').forEach((x) => x.addEventListener('click', () => pasar(+x.dataset.es)));
    foco.addEventListener('keydown', (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); pasar(d); } });
    let x0 = null;
    caja.addEventListener('pointerdown', (e) => { if (e.button || enCurso || e.target.closest('a,button')) return; cargar(); x0 = e.clientX; frenar(); });
    addEventListener('pointermove', (e) => {
      if (x0 === null) return; const dx = e.clientX - x0; if (Math.abs(dx) < 6 && !k) return;
      const n = (act + (dx < 0 ? 1 : -1) + N) % N; if (!k || n !== b) { k = 0; pintar(); abrir(n); }
      caja.classList.add('tira'); k = lim(Math.abs(dx) / caja.clientWidth, .001, .98); pintar();
    });
    ['pointerup', 'pointercancel'].forEach((n) => addEventListener(n, (e) => {
      if (x0 === null) return; const dx = e.clientX - x0; x0 = null; caja.classList.remove('tira'); frenar();
      if (k) { const sigue = n === 'pointerup' && Math.abs(dx) > 50; llevar(sigue ? 1 : 0, QUIETO ? 1 : sigue ? 350 + 850 * (1 - k) : 350); }
    }));
    pintar(); frenar();
    const empezar = () => { contar(); setTimeout(preparar, 600); }; if (document.readyState === 'complete') empezar(); else addEventListener('load', empezar);
  }

  /* Estado del local y puesta de sol */
  const notas = () => {
    const d = ahora(), m = minutos(d), c = cierra(d), s = solar(d);
    $('#notaAbierto').textContent = m < ABRE ? t(`Hoy abre a las ${hhmm(ABRE)}`, `Opens today at ${hhmm(ABRE)}`)
      : m < c ? t(`Abierto hasta las ${hhmm(c)}`, `Open until ${hhmm(c)}`) : t('Cerrado. Mañana abre a las 12:30', 'Closed. Opens tomorrow at 12:30');
    $('#diaOcaso').textContent = hhmm(s.ocaso);
  };
  if (INICIO) { notas(); setInterval(notas, 60000); }

  /* Menú: el sol avanza por la línea */
  const nav = $('.horizonte'), navSol = $('.nav-sol'), boton = $('.nav-indice'), RESERVA = $('.nav-reservar');
  const secs = $$('[data-sec]'), enlaces = Object.fromEntries($$('#indice a').map((a) => [a.dataset.s, a]));
  const chico = matchMedia('(max-width:900px)');
  let topes = [], paradas = [];
  const medir = () => {
    topes = secs.map((s) => s.getBoundingClientRect().top + scrollY);
    paradas = secs.map((s) => { const r = (enlaces[s.id] || RESERVA).getBoundingClientRect(); return r.left + r.width / 2; });
  };
  const abrir = (v) => { nav.classList.toggle('abierto', v); boton.setAttribute('aria-expanded', v); boton.textContent = v ? t('Cerrar', 'Close') : t('Índice', 'Index'); };
  boton.addEventListener('click', () => abrir(!nav.classList.contains('abierto')));
  $('#indice').addEventListener('click', (e) => e.target.closest('a') && abrir(false));
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && nav.classList.contains('abierto')) { abrir(false); boton.focus(); } });

  /* El día */
  const dia = $('.dia'), fijo = $('.dia-fijo'), arco = $('.dia-arco path'), dSol = $('.dia-sol');
  const pal = $$('.dia-palabras span'), txt = $$('.dia-textos li'), fts = $$('.dia-fotos img');
  const compacto = matchMedia('(max-width:900px),(max-height:500px)'); let largo = 0;
  const trazo = () => { if (INICIO) { arco.setAttribute('d', compacto.matches ? 'M60 440 C 210 -40, 790 -40, 940 440' : 'M0 330 C 180 -60, 560 -70, 770 400'); largo = arco.getTotalLength(); } };
  trazo(); compacto.addEventListener('change', () => { trazo(); pintarDia(); });
  const F = ['#BCD3DA', '#F09A33', '#0C1723'];
  const pintarDia = () => {
    if (!INICIO) return;
    const r = dia.getBoundingClientRect(), p = lim(-r.top / (r.height - fijo.offsetHeight), 0, 1) * 3;
    if (r.top > innerHeight || r.bottom < 0) return;
    const i = Math.min(2, Math.floor(p)), k = [0, lim((p - .7) / .45, 0, 1), lim((p - 1.7) / .45, 0, 1)];
    const e = k[2] > .5 ? 2 : k[1] > .5 ? 1 : 0;
    [pal, txt].forEach((l) => l.forEach((n, j) => n.classList.toggle('on', j === e)));
    fts.forEach((f, j) => { if (j) f.style.clipPath = `inset(${(1 - k[j]) * 100}% 0 0)`; });
    fijo.style.setProperty('--dbg', k[2] ? color(F[1], F[2], k[2]) : color(F[0], F[1], k[1]));
    fijo.style.setProperty('--dtx', k[2] > .45 ? '#F3F6F4' : '#14283D');
    fijo.style.setProperty('--s1', color('#F7A823', '#E2502B', k[1])); fijo.style.setProperty('--s2', color('#EF7A25', '#B93220', k[1]));
    const q = arco.getPointAtLength(largo * mezcla(chico.matches && innerHeight > 500 ? .05 : .12, 1, p / 3));
    const caja = arco.ownerSVGElement;
    dSol.style.transform = `translate(${q.x / 1000 * caja.clientWidth}px,${q.y / 400 * caja.clientHeight}px)`; dSol.style.opacity = 1 - k[2];
  };

  /* Carta: el sol baja por el índice y la página atardece hacia la barra */
  const rubros = $$('.rubro'), indice = $('.rubros'), rSol = $('.rubros-sol'), cuerpo = $('.carta-cuerpo'), rEnl = $$('.rubros a');
  let enRubro = -1;
  const pintarCarta = () => {
    if (INICIO) return;
    const y = innerHeight * .2; let i = 0;
    rubros.forEach((g, j) => { if (g.getBoundingClientRect().top <= y) i = j; });
    if (i !== enRubro) {
      enRubro = i; cuerpo.dataset.cielo = rubros[i].dataset.cielo;
      rEnl.forEach((a, j) => (j === i ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
      const l = rEnl[i].parentElement, u = l.parentElement;
      if (chico.matches) u.scrollTo({ left: l.offsetLeft - 18, behavior: QUIETO ? 'auto' : 'smooth' });
    }
    if (!chico.matches) {
      const l = rEnl[i].parentElement, r = rubros[i].getBoundingClientRect(), k = lim((y - r.top) / r.height, 0, 1), sig = rEnl[i + 1]?.parentElement;
      rSol.style.transform = `translateY(${mezcla(l.offsetTop, sig ? sig.offsetTop : l.offsetTop, k ** 3) + l.offsetHeight / 2}px)`;
    }
  };

  let pend = false;
  const alMover = () => {
    pend = false;
    const y = scrollY + innerHeight * .4; let i = 0;
    while (i < topes.length - 1 && y >= topes[i + 1]) i++;
    const fin = i < topes.length - 1 ? topes[i + 1] : document.documentElement.scrollHeight;
    const k = lim((y - topes[i]) / (fin - topes[i]), 0, 1);
    const x = chico.matches ? mezcla(16, innerWidth - 16, lim(scrollY / (document.documentElement.scrollHeight - innerHeight), 0, 1))
      : i < paradas.length - 1 ? mezcla(paradas[i], paradas[i + 1], k ** 3) : paradas[i];
    navSol.style.transform = `translateX(${x}px)`;
    const id = secs[i].id, a = enlaces[id];
    if (nav.dataset.en !== id) {
      nav.dataset.en = id; if (INICIO) { Object.values(enlaces).forEach((n) => n.removeAttribute('aria-current')); a?.setAttribute('aria-current', 'true'); }
    }
    pintarDia(); pintarCarta();
  };
  const pedir = () => { if (!pend) { pend = true; requestAnimationFrame(alMover); } };
  const todo = () => { medir(); pedir(); };
  addEventListener('scroll', pedir, { passive: true }); addEventListener('resize', todo); addEventListener('load', todo);
  document.fonts?.ready.then(todo); new ResizeObserver(todo).observe($('main')); todo();

  /* Carruseles: base nativa + arrastre, contador, flechas */
  $$('.carrusel').forEach((c) => {
    const p = $('.pista', c), ls = $$('.lamina', p), cta = $('.cuenta', c);
    const margen = () => parseFloat(getComputedStyle(p).paddingLeft);
    const cual = () => {
      if (p.scrollLeft >= p.scrollWidth - p.clientWidth - 4) return ls.length - 1;
      let m = 0; ls.forEach((l, i) => { if (Math.abs(l.offsetLeft - margen() - p.scrollLeft) < Math.abs(ls[m].offsetLeft - margen() - p.scrollLeft)) m = i; }); return m;
    };
    // Animación propia: con scroll-snap activo, el navegador puede cancelar un scrollTo suave
    let anim = 0;
    const ir = (i) => {
      i = lim(i, 0, ls.length - 1); cancelAnimationFrame(anim);
      const a = p.scrollLeft, b = lim(ls[i].offsetLeft - margen(), 0, p.scrollWidth - p.clientWidth), t0 = performance.now();
      const dur = QUIETO ? 1 : 420;
      p.classList.add('tira');
      const paso = (ahora) => {
        const k = lim((ahora - t0) / dur, 0, 1); p.scrollLeft = mezcla(a, b, 1 - (1 - k) ** 3);
        if (k < 1) anim = requestAnimationFrame(paso); else p.classList.remove('tira');
      };
      anim = requestAnimationFrame(paso);
    };
    p.addEventListener('touchstart', () => { cancelAnimationFrame(anim); p.classList.remove('tira'); }, { passive: true });
    p.addEventListener('scroll', () => { const v = `${dos(cual() + 1)} / ${dos(ls.length)}`; if (cta.textContent !== v) cta.textContent = v; }, { passive: true });
    c.addEventListener('click', (e) => { const b = e.target.closest('[data-ir]'); if (b) ir(cual() + +b.dataset.ir); });
    p.addEventListener('keydown', (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); ir(cual() + d); } });
    let x0 = null, i0 = 0, s0 = 0, ux = 0;
    p.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse' || e.button) return; cancelAnimationFrame(anim); x0 = ux = e.clientX; s0 = p.scrollLeft; i0 = cual(); });
    addEventListener('pointermove', (e) => { if (x0 === null) return; if (Math.abs(e.clientX - x0) > 4) p.classList.add('tira'); ux = e.clientX; p.scrollLeft = s0 - (e.clientX - x0); });
    addEventListener('pointerup', () => { if (x0 === null) return; const movio = p.classList.contains('tira'), dx = ux - x0; x0 = null; if (!movio) return; const i = cual(); ir(i === i0 && Math.abs(dx) > 40 ? i - Math.sign(dx) : i); });
  });

  if (!INICIO) return;

  /* Clima: MET Norway, sin clave. Se guarda 3 horas, el mínimo que piden fuera de los países nórdicos. */
  const TIPO = { clearsky: ['despejado', 'clear sky'], fair: ['casi despejado', 'mostly clear'], partlycloudy: ['nubes y claros', 'partly cloudy'], cloudy: ['nublado', 'cloudy'], fog: ['neblina', 'fog'], lloviznas: ['lluvia suave', 'light rain'], lluvia: ['lluvia', 'rain'], fuerte: ['lluvia fuerte', 'heavy rain'], aguanieve: ['aguanieve', 'sleet'], nieve: ['nieve', 'snow'], tormenta: ['tormenta eléctrica', 'thunderstorm'] };
  const tipo = (c) => { c = c.split('_')[0]; return c.includes('thunder') ? 'tormenta' : c.includes('sleet') ? 'aguanieve' : c.includes('snow') ? 'nieve' : c.includes('rain') ? (c.startsWith('heavy') ? 'fuerte' : c.startsWith('light') ? 'lloviznas' : 'lluvia') : TIPO[c] ? c : 'cloudy'; };
  const nombre = (k) => TIPO[k][EN ? 1 : 0], mm = (v) => v.toLocaleString(EN ? 'en' : 'es-CL', { maximumFractionDigits: v < 10 ? 1 : 0 }) + ' mm';
  const traerClima = async () => {
    try { const g = JSON.parse(localStorage.clima); if (Date.now() - g.t < 108e5 && g.h.length) return g; } catch {}
    const res = await fetch('https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=-44.7317&lon=-72.6823');
    if (!res.ok) throw new Error('clima ' + res.status);
    const ts = (await res.json()).properties.timeseries;
    const g = { t: Date.now(), h: ts.map((e, i) => {                 // hora, grados, viento km/h, lluvia mm, símbolo, duración h
      const d = e.data, n1 = d.next_1_hours, n6 = d.next_6_hours, x = n1 || n6, dur = n1 ? 1 : 6;
      return x && [Date.parse(e.time), d.instant.details.air_temperature, d.instant.details.wind_speed * 3.6, x.details.precipitation_amount || 0, tipo(x.summary.symbol_code), dur, n6 ? tipo(n6.summary.symbol_code) : ''];
    }).filter(Boolean) };
    try { localStorage.clima = JSON.stringify(g); } catch {}
    return g;
  };
  const local = (ms) => new Date(ms - 108e5);
  const pintarClima = ({ t: cuando, h }) => {
    const i0 = Math.max(0, h.findLastIndex((e) => e[0] <= Date.now())), hoy = h.slice(i0), a = hoy[0], g = Math.round(a[1]), llueve = ['lloviznas', 'lluvia', 'fuerte', 'aguanieve', 'nieve', 'tormenta'].includes(a[4]);
    const sigueLuego = hoy.slice(1, 13).find((e) => (e[3] >= .2) !== (a[3] >= .2)), cuandoCambia = sigueLuego && hhmm(minutos(local(sigueLuego[0])));
    const AHORA = { clearsky: ['Está despejado', 'Clear skies'], fair: ['Casi despejado', 'Mostly clear'], partlycloudy: ['Nubes y claros', 'Sun and clouds'], cloudy: ['Está nublado', 'It is cloudy'], fog: ['Hay neblina', 'It is foggy'], lloviznas: ['Llueve suave', 'Light rain'], lluvia: ['Está lloviendo', 'It is raining'], fuerte: ['Llueve fuerte', 'Heavy rain'], aguanieve: ['Cae aguanieve', 'Sleet'], nieve: ['Está nevando', 'It is snowing'], tormenta: ['Hay tormenta', 'Thunderstorm'] };
    $('#notaClima').textContent = `${g}°, ${nombre(a[4])}`;
    $('#climaTitulo').textContent = AHORA[a[4]][EN ? 1 : 0];
    const gr = $('#climaGrados'); gr.hidden = false; gr.textContent = `${g}°`;
    const cambio = !cuandoCambia ? '' : a[3] >= .2 ? t(` Debería parar cerca de las ${cuandoCambia}.`, ` It should ease around ${cuandoCambia}.`) : t(` Podría llover desde las ${cuandoCambia}.`, ` Rain possible from ${cuandoCambia}.`);
    const plato = llueve || g < 12 ? t('Día de caldillo de merluza, a $14.000.', 'A day for hake stew, $14,000.') : t('Día de ceviche, desde $15.000.', 'A day for ceviche, from $15,000.');
    $('#climaFrase').textContent = t(`Ahora en Puerto Cisnes, con viento de ${Math.round(a[2])} km/h.`, `Right now in Puerto Cisnes, with ${Math.round(a[2])} km/h wind.`) + cambio + ' ' + plato;

    // próximas 24 horas: temperatura en puntos, lluvia como rayas que caen
    const d = hoy.filter((e) => e[5] === 1).slice(0, 25);
    if (d.length > 12) {
      const N = d.length - 1, ts = d.map((e) => e[1]), lo = Math.min(...ts), hi = Math.max(...ts), Y = (v) => 235 - (v - lo) / Math.max(4, hi - lo) * 120, X = (i) => i / N * 1000;
      $('#gTemp').setAttribute('d', d.map((e, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)} ${Y(e[1]).toFixed(1)}`).join(''));
      let ll = ''; d.slice(0, N).forEach((e, i) => { if (e[3] < .1) return; const L = 12 + Math.min(1, Math.sqrt(e[3] / 6)) * 210; [.2, .5, .8].forEach((o, q) => { ll += `M${(X(i) + o * 1000 / N).toFixed(1)} 0v${(L * [.78, 1, .62][q]).toFixed(0)}`; }); });
      $('#gLluvia').setAttribute('d', ll);
      const iMax = ts.indexOf(hi), iMin = ts.indexOf(lo), caja = $('#gTextos'); caja.textContent = '';
      const poner = (cl, i, arriba, txt) => { const e = document.createElement('span'); e.className = cl; e.style.left = i / N * 100 + '%'; if (arriba) e.style.top = arriba; if (i < 1) e.dataset.b = 'i'; if (i > N - 1.5) e.dataset.b = 'd'; e.textContent = txt; caja.append(e); };
      d.forEach((e, i) => { const H = local(e[0]).getUTCHours(); if (H % 3 === 0) poner('gh' + (H % 6 ? ' g3' : ''), i, '', `${dos(H)}:00`); });
      [iMax, iMin].forEach((i, q) => i && poner('gt' + (q ? ' ab' : ''), i, Y(ts[i]) / 3 + '%', `${Math.round(ts[i])}°`));
      $('.clima-sol').style.top = Y(ts[0]) / 3 + '%';
      const tot = d.slice(0, N).reduce((q, e) => q + e[3], 0);
      $('#gPie').textContent = tot < .2 ? t('Las próximas 24 horas, sin lluvia. Los puntos son la temperatura.', 'The next 24 hours, no rain. The dots are the temperature.') : t(`Las próximas 24 horas. Los puntos son la temperatura; las rayas, la lluvia: ${mm(tot)} en total.`, `The next 24 hours. The dots are the temperature; the strokes, the rain: ${mm(tot)} in total.`);
      $('#climaDia').hidden = false;
    }
    // próximos días
    const dias = {}; h.forEach((e) => { const l = local(e[0]), k = l.toISOString().slice(0, 10); (dias[k] ||= []).push([l.getUTCHours(), ...e]); });
    const lista = $('#climaDias'); lista.textContent = '';
    Object.entries(dias).filter(([k, v]) => k > local(Date.now()).toISOString().slice(0, 10) && v.length >= 4).slice(0, 5).forEach(([k, v]) => {
      const li = document.createElement('li'), g = v.map((e) => e[2]), agua = v.reduce((q, e) => q + e[4], 0), med = v.reduce((q, e) => (Math.abs(e[0] - 12) < Math.abs(q[0] - 12) ? e : q));
      const fila = [new Date(k + 'T12:00Z').toLocaleDateString(EN ? 'en-GB' : 'es-CL', { weekday: 'long', day: 'numeric', timeZone: 'UTC' }).replace(',', ''), nombre(med[7] || med[5]), agua < .2 ? t('sin lluvia', 'no rain') : mm(agua), `${Math.round(Math.min(...g))}° / ${Math.round(Math.max(...g))}°`];
      fila.forEach((x, i) => { const s = document.createElement(i ? 'span' : 'b'); s.textContent = x; li.append(s); }); lista.append(li);
    });
    lista.hidden = false; $('#climaHora').textContent = t(`Consultado a las ${hhmm(minutos(local(cuando)))}.`, `Checked at ${hhmm(minutos(local(cuando)))}.`);
  };
  // al entrar con enlace directo (p. ej. desde la carta a «Reservar»), el clima crece arriba: se vuelve a apuntar al destino
  let toco = false; ['wheel', 'touchstart', 'pointerdown', 'keydown'].forEach((n) => addEventListener(n, () => { toco = true; }, { once: true, passive: true }));
  const apuntar = () => { const d = location.hash.length > 1 && document.getElementById(location.hash.slice(1)); if (d && !toco) d.scrollIntoView({ behavior: 'instant' }); };
  traerClima().then((g) => { pintarClima(g); apuntar(); }).catch(() => {});                    // si falla, queda el texto con el enlace al pronóstico

  /* Reserva: arrastrar el sol elige la hora */
  const bahia = $('#bahia'), rango = $('#rango'), fecha = $('#fecha'), sol = $('#sol'), X0 = 720, X1 = 1440, HOR = 300;
  const L = EN ? 'en-GB' : 'es-CL';
  const base = ahora(), hoyUTC = Date.UTC(base.getUTCFullYear(), base.getUTCMonth(), base.getUTCDate());
  const tope = (d) => cierra(d) - 60;                                  // última mesa: una hora antes del cierre [por confirmar]
  const desde = minutos(base) + 30 > tope(new Date(hoyUTC)) ? 1 : 0;
  for (let i = desde; i < desde + 21; i++) {
    const d = new Date(hoyUTC + i * 864e5), dic = (o) => d.toLocaleDateString(L, { weekday: 'long', day: 'numeric', timeZone: 'UTC', ...o }).replace(',', ''), n = dic({}), op = new Option('', d.getTime());
    op.textContent = i === 0 ? t(`hoy, ${n}`, `today, ${n}`) : EN ? n : `el ${n}`; op.dataset.largo = (EN ? '' : 'el ') + dic({ month: 'long' }); fecha.add(op);
  }
  // altura solar -> alto en el dibujo (horizonte en y=300; bajo el horizonte se hunde)
  const alto = (a) => (a > 0 ? HOR - 178 * Math.sin(lim(a, 0, 70) / 70 * Math.PI / 2) : HOR - a * 9);
  const CIELO = [[-14, '#0B1522', '#1A3048'], [-6, '#1B2F4C', '#B2605A'], [0, '#3F5680', '#FF7A3C'], [9, '#5C86A8', '#FFC765'], [28, '#4F94B8', '#D6EEF2'], [70, '#3F88B0', '#CBE8EF']];
  let dia0, personas = 2;
  const trazar = () => {
    const d = new Date(+fecha.value); dia0 = solar(d);
    rango.min = +fecha.value === hoyUTC ? Math.max(ABRE, Math.ceil((minutos(ahora()) + 30) / 15) * 15) : ABRE;
    rango.max = tope(d);
    let p = ''; for (let m = X0; m <= Math.min(X1, dia0.ocaso); m += 6) p += `${p ? 'L' : 'M'}${(m - X0) / (X1 - X0) * 1000} ${alto(dia0.altura(m)).toFixed(1)}`;
    $('#arco').setAttribute('d', p);
    const o = $('#ocaso'), x = (dia0.ocaso - X0) / (X1 - X0) * 100;
    o.textContent = t(`se pone el sol, ${hhmm(dia0.ocaso)}`, `sunset, ${hhmm(dia0.ocaso)}`); o.style.left = x + '%'; o.classList.toggle('izq', x > 62);
    mover();
  };
  const mover = () => {
    const m = +rango.value, a = dia0.altura(m), x = (m - X0) / (X1 - X0) * 100;
    sol.style.left = x + '%'; sol.style.top = alto(a) / 300 * 100 + '%';
    let j = 0; while (j < CIELO.length - 2 && a > CIELO[j + 1][0]) j++;
    const A = CIELO[j], B = CIELO[j + 1], k = lim((a - A[0]) / (B[0] - A[0]), 0, 1);
    ['--c1', '--c2'].forEach((v, i) => bahia.style.setProperty(v, color(A[i + 1], B[i + 1], k)));
        const h = $('#hora'), w = bahia.clientWidth, px = lim(x / 100 * w, h.offsetWidth / 2 + 14, w - h.offsetWidth / 2 - 14);
    h.style.left = px + 'px'; h.textContent = $('#horaTexto').textContent = hhmm(m);
    rango.setAttribute('aria-valuetext', hhmm(m) + (a > 0 ? '' : t(', de noche', ', after sunset')));
  };
  // el control nativo cubre 12:00–24:00 del dibujo; se traduce el puntero para que el sol siga al dedo
  const porPuntero = (e) => { const r = bahia.getBoundingClientRect(), m = X0 + (e.clientX - r.left) / r.width * (X1 - X0); rango.value = lim(Math.round(m / 15) * 15, +rango.min, +rango.max); mover(); };
  let arrastra = false;
  rango.addEventListener('pointerdown', (e) => { arrastra = true; if (e.pointerType === 'mouse') { e.preventDefault(); rango.focus({ focusVisible: false }); } rango.setPointerCapture(e.pointerId); porPuntero(e); });
  rango.addEventListener('pointermove', (e) => arrastra && porPuntero(e));
  ['pointerup', 'pointercancel'].forEach((n) => rango.addEventListener(n, () => { arrastra = false; setTimeout(mover); }));
  let ult = null;
  rango.addEventListener('input', () => { if (arrastra) { if (ult !== null) rango.value = ult; } mover(); });
  rango.addEventListener('touchstart', (e) => { ult = null; }, { passive: true });
  ['pointerdown', 'pointermove'].forEach((n) => rango.addEventListener(n, () => { if (arrastra) ult = rango.value; }));
  fecha.addEventListener('change', trazar); addEventListener('resize', mover);
  $('.cuantos').addEventListener('click', (e) => { const b = e.target.closest('[data-p]'); if (b) $('#personas').textContent = personas = lim(personas + +b.dataset.p, 1, 20); });
  $('#nota').addEventListener('submit', (e) => {
    e.preventDefault();
    const n = $('#nombre').value.trim(), f = fecha.selectedOptions[0].dataset.largo, h = hhmm(+rango.value);
    const msg = t(`Hola, Lafquén Antú. ${personas === 1 ? 'Es para una persona' : `Somos ${personas}`} y ${personas === 1 ? 'quiero' : 'queremos'} mesa para ${f} a las ${h}.${n ? ` A nombre de ${n}.` : ''}`,
      `Hello, Lafquén Antú. ${personas === 1 ? 'I' : `We are ${personas} and`} would like a table for ${f} at ${h}.${n ? ` Under the name ${n}.` : ''}`) + ' (Reserva web)'; // marca para buscarlas y contarlas en WhatsApp
    const url = `${e.target.action}?text=${encodeURIComponent(msg)}`; e.target.dataset.url = url; open(url, '_blank', 'noopener');
  });
  trazar();
})();
