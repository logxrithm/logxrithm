// Molten Kali. Copper wells up in her, drips off her hands and turns green where it rests. All of that is Blood
// (engine/molten.blood, drip.blood, silt.blood). This file hands over her shape, your finger and the lamp.
//
//   <div data-molten><img ...><canvas></canvas></div>     the picture shows until the copper is ready, or if it never is
//   data-molten="touch"                                   people can pour on her too

const PLANES = 10, SIDE = 64, DOTS = SIDE * SIDE, HER = [480, 490], FACE = [262, 186, 38];
const EVERY = 15, WASH = 4.6;   // seconds between fresh coats, and how long one takes to run down her
const calm = matchMedia('(prefers-reduced-motion: reduce)');

async function molten(box) {
  const canvas = box.querySelector('canvas'), ctx = canvas.getContext('2d', { alpha: false });
  const her = new Image(); her.src = new URL('kali-map.png', import.meta.url);
  const [bytes] = await Promise.all([fetch(new URL('engine/molten.wasm', import.meta.url)).then((r) => r.arrayBuffer()), her.decode()]);
  const e = (await WebAssembly.instantiate(bytes, {})).instance.exports;
  e.__wasm_call_ctors?.();

  let mine = [];
  const room = (size, list = mine) => {
    const at = e.blood_alloc(size, 16) >>> 0;
    if (!at) throw new Error('out of memory');
    new Uint8Array(e.memory.buffer, at, size).fill(0);
    list.push([at, size]);
    return at;
  };
  const dots = room(DOTS, []);
  { const work = []; e.drip_sand(dots, DOTS, room(DOTS * 8, work), DOTS * 2, SIDE); e.blood_free(...work[0]); }

  let w = 0, h = 0, sw = 0, sh = 0, n = 0, g = null, face = [0, 0, 1], size = 70, most = innerWidth < 700 ? 90000 : 150000;
  let time = 0, coat = 0, turn = 0, cost = 0, frames = 0, seen = false, asked = 0, last = 0, finger = null;
  let lamp = [-0.55, -0.75], aim = [0, 0];

  // Her outline, carving and patina, drawn at any size. Red, green and blue.
  const pen = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  function trace(tw, th) {
    const k = Math.min(th * 0.86 / HER[1], tw * 0.94 / HER[0]), x = (tw - HER[0] * k) / 2, y = Math.max(th * 0.025, th * 0.42 - HER[1] * k / 2);
    pen.canvas.width = tw; pen.canvas.height = th;
    pen.fillStyle = '#000'; pen.fillRect(0, 0, tw, th); pen.imageSmoothingQuality = 'high';
    pen.drawImage(her, x, y, HER[0] * k, HER[1] * k);
    return { data: pen.getImageData(0, 0, tw, th).data, x, y, k };
  }

  // Where the copper likes to run. New ones for every coat, so the drips never land in the same place twice.
  const paths = () => e.molten_channels(g.s, n * PLANES, g.shape, n, g.relief, n, sw, sh, size, 1 + (Math.random() * 9999 | 0), ...face);

  function fit() {
    const cw = box.clientWidth, ch = box.clientHeight, dpr = devicePixelRatio || 1;
    if (cw < 40 || ch < 40) return;
    const dot = Math.max(1, Math.round(Math.max(1.5, Math.sqrt(cw * ch / most)) * dpr)) / dpr; // one grain is a whole number of screen pixels
    const nw = Math.max(48, Math.ceil(cw / dot)), nh = Math.max(48, Math.ceil(ch / dot));
    if (nw === w && nh === h) return;
    for (const [at, bytes] of mine) e.blood_free(at, bytes);
    mine = []; w = nw; h = nh;
    canvas.width = w; canvas.height = h;
    canvas.style.width = `${w * dot}px`; canvas.style.height = `${h * dot}px`;
    const cell = Math.max(1.5, Math.sqrt(w * h / 60000));
    sw = Math.round(w / cell / 4) * 4 + 2; sh = Math.round(h / cell); n = sw * sh;
    g = { s: room(n * PLANES * 4), flow: room(n * 16), look: room(n * 16), shape: room(n * 4), relief: room(n * 4), pix: room(w * h * 4), skin: room(w * h * 4), age: room(w * h * 4), lit: [room(w * h), room(w * h)], spill: room((w + 2) * 24) };
    const small = trace(sw, sh), shape = new Float32Array(e.memory.buffer, g.shape, n), relief = new Float32Array(e.memory.buffer, g.relief, n);
    for (let i = 0; i < n; i++) { shape[i] = small.data[i * 4] / 255; relief[i] = small.data[i * 4 + 1] / 255; }
    new Uint8Array(e.memory.buffer, g.skin, w * h * 4).set(trace(w, h).data);
    size = small.k * 137;
    e.drip_wipe(g.s, n * PLANES, sw, sh);
    face = [small.x + FACE[0] * small.k, small.y + FACE[1] * small.k, FACE[2] * small.k]; paths();
    time = 0; coat = 0;
  }

  function step(dt) {
    time += dt; coat += dt;
    if (coat > EVERY) { coat = 1; paths(); }
    if (finger) pour();
    e.molten_feed(g.s, n * PLANES, g.shape, n, 0.62 * Math.min(1, time * 1.2 + 0.1), Math.exp(-dt * (coat < 8 ? 0.3 : 1.1)));
    e.drip_melt(g.s, n * PLANES, g.flow, n * 4, g.look, n * 4, sw, sh, dt, 0, 1, 0.5, size);
    e.molten_metal(g.pix, w * h * 4, g.age, w * h, g.skin, w * h * 4, g.look, n * 4, g.flow, n * 4, w, h, sw, sh, lamp[0], lamp[1], coat < 1 ? 9 : (coat - 1) / WASH, dt / 8);
    turn ^= 1;
    e.logx_silt(g.pix, w * h * 4, g.lit[turn ^ 1], w * h, g.lit[turn], w * h, g.spill, (w + 2) * 6, dots, DOTS, g.flow, n * 4, w, h, sw, sh, 0.6, 1, dt, 0, 5);
    ctx.putImageData(new ImageData(new Uint8ClampedArray(e.memory.buffer, g.pix, w * h * 4).slice(), w, h), 0, 0);
  }

  const wake = () => { if (!asked && g && seen && !document.hidden && !calm.matches) { last = 0; asked = requestAnimationFrame(tick); } };
  function tick(now) {
    asked = 0;
    if (!seen || document.hidden || calm.matches) return;
    asked = requestAnimationFrame(tick);
    const dt = last ? Math.min(0.033, (now - last) / 1000) : 1 / 60, k = 1 - Math.exp(-dt * 4), began = performance.now();
    last = now;
    lamp = [lamp[0] + (-0.55 + aim[0] * 0.45 + Math.sin(time * 0.3) * 0.12 - lamp[0]) * k, lamp[1] + (-0.75 + aim[1] * 0.35 - lamp[1]) * k];
    step(dt);
    cost += (performance.now() - began - cost) * 0.06;
    if (++frames > 70 && cost > 17 && most > 40000) { most *= 0.62; frames = 0; fit(); }   // too slow? Bigger grains.
  }

  const at = (ev) => { const b = canvas.getBoundingClientRect(); return [(ev.clientX - b.left) / b.width * sw, (ev.clientY - b.top) / b.height * sh]; };
  function pour() {
    const { to, was } = finger, r = Math.max(4, size * 0.11), steps = Math.min(40, Math.ceil(Math.hypot(to[0] - was[0], to[1] - was[1]) / (r * 0.35)) + 1);
    for (let i = 1; i <= steps; i++) e.drip_pour(g.s, n * PLANES, sw, sh, was[0] + (to[0] - was[0]) * i / steps, was[1] + (to[1] - was[1]) * i / steps, r, 0.3);
    finger.was = to;
  }
  addEventListener('pointermove', (ev) => { if (seen && ev.pointerType === 'mouse') { const b = canvas.getBoundingClientRect(); aim = [Math.max(-1, Math.min(1, (ev.clientX - b.left) / b.width * 2 - 1)), Math.max(-1, Math.min(1, (ev.clientY - b.top) / b.height * 2 - 1))]; } }, { passive: true });
  if (box.dataset.molten === 'touch') {
    canvas.addEventListener('pointerdown', (ev) => { if (!ev.button) finger = { id: ev.pointerId, to: at(ev), was: at(ev) }; });
    addEventListener('pointermove', (ev) => { if (finger?.id === ev.pointerId) finger.to = at(ev); }, { passive: true });
    for (const over of ['pointerup', 'pointercancel']) addEventListener(over, (ev) => { if (finger?.id === ev.pointerId) finger = null; });
  }

  fit(); if (!g) return;
  const start = () => { if (calm.matches) { box.classList.remove('running'); return; } if (!box.classList.contains('running')) { step(1 / 60); box.classList.add('running'); } wake(); };
  new IntersectionObserver(([v]) => { seen = v.isIntersecting; if (seen) start(); }).observe(box);
  document.addEventListener('visibilitychange', wake);
  calm.addEventListener('change', start);
  let settle = 0;
  new ResizeObserver(() => { clearTimeout(settle); settle = setTimeout(fit, 150); }).observe(box);
}

for (const box of document.querySelectorAll('[data-molten]')) {
  new IntersectionObserver((seen, eye) => {
    if (!seen.some((v) => v.isIntersecting)) return;
    eye.disconnect();
    molten(box).catch((why) => console.info('Blood engine unavailable:', why.message));
  }, { rootMargin: '600px' }).observe(box);
}
