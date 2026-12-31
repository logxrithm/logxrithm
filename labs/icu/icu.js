// I C U. The eye, the hands, the tears and the sand are all Blood (engine/icu.blood, engine/silt.blood).
// This file hands over the name, where you are, and its nerves: when it blinks, what it looks at, how upset it is.

const SIDE = 64, DOTS = SIDE * SIDE, POSE = 13;
const stage = document.getElementById('icu'), canvas = stage.querySelector('canvas'), ctx = canvas.getContext('2d', { alpha: false });
// On the page for lost visitors it can't find you at first. On the Labs shelf it only watches.
const lost = 'lost' in stage.dataset, word = (stage.dataset.word ?? 'Log,x,rithm').split(',');
const keys = document.getElementById('icu-keys'), tile = !keys && !lost, calm = matchMedia('(prefers-reduced-motion: reduce)');
const mix = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

const e = await (async () => {
  try {
    const x = (await WebAssembly.instantiate(await (await fetch(new URL('engine/icu.wasm', import.meta.url))).arrayBuffer(), {})).instance.exports;
    x.__wasm_call_ctors?.();
    return x;
  } catch (why) { console.info('Blood engine unavailable:', why.message); return null; }
})();
if (!e) document.documentElement.classList.add('no-icu');
else {
  let mine = [];
  const room = (size, list = mine) => {
    const at = e.blood_alloc(size, 16) >>> 0;
    if (!at) throw new Error('out of memory');
    new Uint8Array(e.memory.buffer, at, size).fill(0); list.push([at, size]);
    return at;
  };
  const dots = room(DOTS, []), pose = room(POSE * 4, []), still = room(1024, []);
  { const work = []; e.drip_sand(dots, DOTS, room(DOTS * 8, work), DOTS * 2, SIDE); e.blood_free(...work[0]); }

  let w = 0, h = 0, g = null, eye = { x: 0, y: 0, size: 1 }, most = tile ? 110000 : innerWidth < 700 ? 150000 : 240000;
  const page = document.createElement('canvas').getContext('2d', { willReadFrequently: true });

  // The name goes under the eye, as wide as it fits. The x keeps its rainbow.
  function print() {
    page.canvas.width = w; page.canvas.height = h;
    const px = Math.min(eye.size * 0.82, w * 0.185); page.font = `700 ${px}px "Space Grotesk", sans-serif`; page.textBaseline = 'alphabetic';
    if ('letterSpacing' in page) page.letterSpacing = `${-px * 0.055}px`;
    const parts = word, wide = parts.map((t) => page.measureText(t).width), y = Math.min(h * 0.93, eye.y + eye.size * 1.5);
    let x = eye.x - wide.reduce((a, b) => a + b) / 2;
    parts.forEach((t, i) => {
      if (i === 1) { const s = page.createLinearGradient(x, y - px * 0.5, x + wide[1], y); ['#6a3dff', '#d15cff', '#ff7a6b', '#ffe58a'].forEach((c, k) => s.addColorStop(k / 3, c)); page.fillStyle = s; } else page.fillStyle = '#fff';
      page.fillText(t, x, y); x += wide[i];
    });
    new Uint8Array(e.memory.buffer, g.word, w * h * 4).set(page.getImageData(0, 0, w, h).data);
  }
  function fit() {
    const ch = stage.clientHeight, cw = Math.min(stage.clientWidth, ch * 1.8), dpr = devicePixelRatio || 1;
    if (cw < 40 || ch < 40) return false;
    const dot = Math.max(1, Math.round(Math.max(1.5, Math.sqrt(cw * ch / most)) * dpr)) / dpr; // one grain is a whole number of screen pixels
    const nw = Math.max(48, Math.ceil(cw / dot)), nh = Math.max(48, Math.ceil(ch / dot));
    if (nw === w && nh === h) return false;
    for (const [at, size] of mine) e.blood_free(at, size);
    mine = []; w = nw; h = nh; canvas.width = w; canvas.height = h;
    canvas.style.width = `${w * dot}px`; canvas.style.height = `${h * dot}px`;
    g = { pix: room(w * h * 4), word: room(w * h * 4), depth: room(w * h * 4), lit: [room(w * h), room(w * h)], spill: room((w + 2) * 24) };
    const size = Math.min(h / 2.95, w / 2.75);
    eye = { x: w / 2, y: Math.max(size * 1.32, (h - size * 2.85) / 2 + size * 1.3), size };
    print();
    return true;
  }

  /* ---- nerves */
  let time = 3 + Math.random() * 60, turn = 0, held = calm.matches, seen = false, asked = 0, last = 0, cost = 0, frames = 0;
  let shut = held ? 0 : 1, late = shut, lids = [{ at: 0.7, slow: 0.5, from: 1 }], nextBlink = 4, look = [0, 0], goal = [0, 0], wander = 0, pupil = 0.35, fright = 0, wave = 0, waving = 0, flow = held ? 1 : 0, sad = 0, squint = 0;
  let you = null, near = 0, seenYou = -99, age = 0, found = !lost;
  const blink = (n = 1, gap = 0.26) => { for (let i = 0; i < n; i++) lids.push({ at: age + i * gap }); };
  function live(dt) {
    age += dt; time += dt * (1 + sad * 0.8);
    // It follows you. When you've been gone a while, it looks around by itself.
    if (found && you && age - seenYou < 5) goal = you;
    else if (!found && age > wander) { wander = age + 0.5 + Math.random() * 0.8; goal = [goal[0] > 0 ? -0.5 + Math.random() * 0.2 : 0.5 - Math.random() * 0.2, -0.14 + Math.random() * 0.26]; }   // left, right, left. Nobody
    else if (age > wander) { wander = age + 0.7 + Math.random() * 2.4; goal = Math.random() < 0.4 ? [0, 0.02] : [(Math.random() - 0.5) * 1.1, (Math.random() - 0.45) * 0.36]; if (Math.random() < 0.25) blink(); }
    const k = 1 - Math.exp(-dt * 13);   // eyes jump, they don't glide
    look = [mix(look[0], goal[0], k), mix(look[1], goal[1], k)];
    if (age > nextBlink) { nextBlink = age + 2.4 + Math.random() * 4.6; blink(Math.random() < 0.18 ? 2 : 1); }
    let down = 0;
    lids = lids.filter((b) => {
      const t = age - b.at;
      if (b.from) { if (t < 0) down = 1; else down = Math.max(down, 1 - ease(t / b.slow)); return t < b.slow; }
      if (t > 0) down = Math.max(down, t < 0.085 ? ease(t / 0.085) : t < 0.13 ? 1 : 1 - ease((t - 0.13) / 0.24));
      return t < 0.4;
    });
    fright *= Math.exp(-dt * 1.5); sad *= Math.exp(-dt * 0.35);
    squint = mix(squint, found ? 0 : 0.26, 1 - Math.exp(-dt * 5));
    shut = Math.max(down, 0.05 + squint + look[1] * 0.42 - fright * 0.2);   // lids follow the eye up and down
    late = mix(late, Math.max(0, down), 1 - Math.exp(-dt * 19));
    pupil = mix(pupil, clamp(0.3 + near * 0.45 + Math.sin(time * 0.9) * 0.04 - fright * 0.35 + sad * 0.2, 0.06, 1), 1 - Math.exp(-dt * 4));
    waving = Math.max(0, waving - dt); wave = mix(wave, waving > 0 ? 1 : 0, 1 - Math.exp(-dt * 7));
    if (age > 1.2) flow = Math.min(1, flow + dt / 5);
  }
  function draw(dt) {
    new Float32Array(e.memory.buffer, pose, POSE).set([eye.x, eye.y, eye.size, shut, look[0], look[1], pupil, time, fright, wave, flow, (h - eye.y) / eye.size * (0.86 + sad * 0.13), late]);
    e.icu_draw(g.pix, w * h * 4, g.depth, w * h, g.word, w * h * 4, pose, POSE, w, h);
    turn ^= 1;
    e.logx_silt(g.pix, w * h * 4, g.lit[turn ^ 1], w * h, g.lit[turn], w * h, g.spill, (w + 2) * 6, dots, DOTS, still, 256, w, h, 8, 8, 0.6, 1, dt, 0, 4);
    ctx.putImageData(new ImageData(new Uint8ClampedArray(e.memory.buffer, g.pix, w * h * 4).slice(), w, h), 0, 0);
  }
  const wake = () => { if (!asked && g && seen && !held && !document.hidden) { last = 0; asked = requestAnimationFrame(tick); } };
  function tick(now) {
    asked = 0;
    if (!seen || held || document.hidden) return;
    asked = requestAnimationFrame(tick);
    const dt = last ? Math.min(0.04, (now - last) / 1000) : 1 / 60, began = performance.now(); last = now;
    live(dt); draw(dt);
    cost += (performance.now() - began - cost) * 0.06;
    if (++frames > 70 && cost > 17 && most > 45000) { most *= 0.62; frames = 0; fit(); }   // too slow? Bigger grains.
  }
  // A held picture still answers: it looks, and the keys still work.
  const nudge = () => { if (held && g) { draw(1 / 60); draw(1 / 60); } };

  /* ---- you */
  // Any sign of life will do, once it has looked for a bit.
  const find = () => { if (!found && (held || age > 3.6)) { found = true; fright = 1; waving = 2.2; blink(2, 0.3); stage.dispatchEvent(new Event('found')); } };
  if (lost) for (const sign of ['pointermove', 'pointerdown', 'keydown', 'wheel', 'scroll']) addEventListener(sign, find, { passive: true });
  const spot = (ev) => {
    const b = canvas.getBoundingClientRect(), x = ((ev.clientX - b.left) / b.width * w - eye.x) / eye.size, y = ((ev.clientY - b.top) / b.height * h - eye.y) / eye.size, far = Math.hypot(x, y);
    return { x, y, far, look: [clamp(x / (0.9 + far * 0.42), -0.5, 0.5), clamp(y / (1.5 + far * 1.3), -0.2, 0.15)] };
  };
  addEventListener('pointermove', (ev) => { const p = spot(ev); you = p.look; near = 1 - ease((p.far - 0.3) / 2); seenYou = age; if (held) { look = you; shut = 0.05 + look[1] * 0.42; pupil = 0.3 + near * 0.45; nudge(); } }, { passive: true });
  document.addEventListener('pointerleave', () => { seenYou = -99; near = 0; });
  const poke = () => { blink(2, 0.34); fright = 1; sad = Math.min(1, sad + 0.6); };
  if (!tile) canvas.addEventListener('pointerdown', (ev) => { const p = spot(ev); you = p.look; seenYou = age; near = 1 - ease((p.far - 0.3) / 2); if (Math.abs(p.x) < 1 && Math.abs(p.y) < 0.55) poke(); });
  if (keys) {
    const on = (id, does) => document.getElementById(id).addEventListener('click', does);
    on('blink', () => { if (held) { shut = late = shut > 0.5 ? 0 : 1; nudge(); } else blink(); });
    on('wave', () => { if (held) { wave = wave ? 0 : 1; time += 0.21; nudge(); } else waving = 1.9; });
    on('cry', () => { if (held) { sad = sad ? 0 : 1; nudge(); } else { sad = 1; blink(2, 0.3); } });
    const hold = document.getElementById('hold'), says = () => { hold.dataset.held = held; hold.querySelector('span').textContent = held ? 'Play' : 'Hold'; };
    hold.addEventListener('click', () => { held = !held; says(); wake(); }); says();
    // Go to another tab and it notices.
    const title = document.title;
    document.addEventListener('visibilitychange', () => { document.title = document.hidden ? 'I still C U' : title; if (!document.hidden) { fright = 0.6; waving = 1.4; } });
  }

  new IntersectionObserver(([v]) => { seen = v.isIntersecting; wake(); }).observe(stage);
  document.addEventListener('visibilitychange', wake);
  let settle = 0;
  new ResizeObserver(() => { clearTimeout(settle); settle = setTimeout(() => { if (g && fit()) nudge(); }, 150); }).observe(stage);
  await Promise.race([document.fonts.load('700 40px "Space Grotesk"'), new Promise((r) => setTimeout(r, 2500))]);
  fit(); if (held) nudge();
  stage.classList.add('running'); wake();
}
