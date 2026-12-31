import { loadEngine } from './engine.js';
import { makeLight } from './light.js';

const $ = (id) => document.getElementById(id);
const SCENES = { visuals: 1, shape: 2 };
const GRAINS = [['dust', 1], ['fine', 1.5], ['coarse', 3]]; // one grain, in CSS pixels
const MOST = 420000; // Blood lays silt up to this many grains. Past that, and for dust, the graphics chip lays plain sand.
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const hero = document.querySelector('.hero'), field = $('field'), knob = $('x'), says = $('says');

const blood = await loadEngine();
const bench = document.createElement('canvas'); // one hidden GPU canvas draws every picture
const light = makeLight(bench, blood ? blood.sand(64) : Uint8Array.from({ length: 4096 }, () => Math.random() * 256));

if (!blood) document.documentElement.classList.add('no-blood');
if (!light) document.documentElement.classList.add('no-light'); // css shows a still picture instead
else {
  let grain = 0, slow = 0, chosen = false;

  let siltCost = 0, tooSlow = false;

  // A visible canvas, sized so that one grain is a whole number of screen pixels.
  const frame = (canvas, box, size = null) => ({
    canvas, box, ctx: canvas.getContext('2d', { alpha: false }), w: 0, h: 0, silt: null, reader: null,
    fit() {
      const dpr = devicePixelRatio || 1, dot = Math.max(1, Math.round((size ?? (grain === 2 && box.clientWidth < 600 ? 2.3 : GRAINS[grain][1])) * dpr)) / dpr;
      const w = Math.max(8, Math.ceil(box.clientWidth / dot)), h = Math.max(8, Math.ceil(box.clientHeight / dot));
      if (w === this.w && h === this.h) return;
      Object.assign(this, { w, h });
      canvas.width = w; canvas.height = h;
      canvas.style.width = `${w * dot}px`; canvas.style.height = `${h * dot}px`;
      this.silt?.free();
      this.silt = blood && (size || grain > 0) && w * h <= MOST ? blood.silt(w, h) : null;
      this.reader = this.silt && (this.reader ?? light.reader());
      if (this.silt && this.reader.waiting()) this.reader.ask(w, h); // forget the old size
      this.fresh = true;
    },
    // Draws, then lets Blood turn it into sand. The sand shown is one frame behind the light; `now` waits for it.
    show(options, { now = false, ...water } = {}) {
      const x = +knob.value, picture = { w: this.w, h: this.h, x, tilt, look, ...options };
      if (!this.silt || tooSlow) {
        light.draw(picture);
        this.ctx.drawImage(bench, 0, bench.height - this.h, this.w, this.h, 0, 0, this.w, this.h); // WebGL counts rows from the bottom
        return;
      }
      const lay = () => {
        this.reader.take(this.silt.picture());
        const began = performance.now();
        this.ctx.putImageData(this.silt.sift(x, water), 0, 0);
        const took = performance.now() - began;
        if (this === big) { siltCost += (took - siltCost) * (siltCost ? 0.05 : 1); if (siltCost > 11 && !now) tooSlow = true; }
      };
      if (!now && !this.fresh) lay();
      light.draw({ ...picture, raw: 1 });
      this.reader.ask(this.w, this.h);
      if (now || this.fresh) { lay(); light.draw({ ...picture, raw: 1 }); this.reader.ask(this.w, this.h); this.fresh = false; }
    },
  });

  /* ------------------------------------------------------------ the roll of the dice */
  // 0 spiral, 1 stones, 2 rings, 3 crystals, 4 tubes, 5 bubbles, 6 weave, 7 mirror ball.
  // Bigger numbers come up more often.
  const ODDS = [5, 2, 2, 2, 2, 2, 2, 4];
  const ARMS = [[8, 13], [8, 13], [5, 8], [13, 21], [3, 5]]; // neighbors in the Fibonacci numbers, as in a sunflower
  const asked_ = new URLSearchParams(location.search), pick = (list) => list[Math.floor(Math.random() * list.length)];
  const look = {};
  let last = null;
  try { last = localStorage.getItem('logxrithm-look'); } catch { /* no storage here: repeats are possible */ }
  // Someone's first visit opens on the mirror ball, ruler-straight. After that it's up to the dice.
  const newHere = last === null && !asked_.has('look');
  function roll() {
    const bag = ODDS.flatMap((n, i) => (String(i) === last ? [] : Array(n).fill(i))); // never the same one twice in a row
    const first = look.pattern === undefined, wanted = first && asked_.has('look') ? +asked_.get('look') : NaN;
    look.pattern = wanted >= 0 && wanted < ODDS.length ? Math.floor(wanted) : pick(bag);
    const set = first && asked_.has('look');
    look.arms = set ? ARMS[0] : pick(ARMS);
    look.fold = first && asked_.has('fold') ? +asked_.get('fold') || 0 : !set && look.pattern !== 7 && Math.random() < 0.2 ? pick([3, 4, 5, 6, 8]) : 0;
    look.lamp = set ? 0 : Math.random() * 6.28;
    if (first && newHere) Object.assign(look, { pattern: 7, arms: ARMS[0], fold: 0, lamp: 1.05 });
    if (first && asked_.has('lamp')) look.lamp = +asked_.get('lamp') || 0;
    last = String(look.pattern);
    try { localStorage.setItem('logxrithm-look', last); } catch { /* fine */ }
  }
  roll();
  knob.value = newHere ? 0 : 0.62;

  /* ------------------------------------------------------------ turning the stone */
  // Iridescence changes color when you turn it. Here the mouse, the scroll and a tilted phone all do the turning.
  const tilt = [0, 0], lean = [0, 0], glint = document.querySelector('.wordmark i');
  let level = null;
  addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') { lean[0] = e.clientX / innerWidth * 2 - 1; lean[1] = 1 - e.clientY / innerHeight * 2; } });
  addEventListener('deviceorientation', (e) => {
    if (e.beta === null || e.gamma === null) return;
    level ??= [e.gamma, e.beta];                       // however they were holding it counts as flat
    lean[0] = Math.max(-1, Math.min(1, (e.gamma - level[0]) / 28)); lean[1] = Math.max(-1, Math.min(1, (level[1] - e.beta) / 28));
  });
  function turn(dt) {
    const ease = 1 - Math.exp(-dt * 5), roll = Math.sin(scrollY / innerHeight * 1.7) * 0.6;
    tilt[0] += (lean[0] - tilt[0]) * ease; tilt[1] += (lean[1] + roll - tilt[1]) * ease;
    if (heroSeen) glint.style.backgroundPosition = `${50 + tilt[0] * 45}% ${50 + tilt[1] * 30}%`;
  }

  /* ------------------------------------------------------------ first screen */
  const big = frame(field, hero);
  // The glow and the rays come from a small copy of the frame before.
  const small = document.createElement('canvas'), tiny = small.getContext('2d', { alpha: false });
  function glow() {
    const w = 96, h = Math.max(32, Math.min(200, Math.round(96 * big.h / big.w)));
    if (small.width !== w || small.height !== h) { small.width = w; small.height = h; tiny.imageSmoothingQuality = 'high'; }
    tiny.globalAlpha = 0.5;                              // half new, half old, so the light swells instead of flickering
    tiny.drawImage(field, 0, 0, w, h);
    light.glow(small);
  }
  let pool = null, cost = 0;
  const LINES = 108; // rows of liquid, whatever the screen size
  function fill() {
    if (!blood) return;
    const h = LINES, w = Math.max(48, Math.min(240, Math.round(h * hero.clientWidth / hero.clientHeight)));
    if (pool?.w === w) return;
    pool?.free();
    pool = blood.pool(w, h);
  }

  let beat = 4; // Logic keeps time: 70 beats a minute

  let finger = null;
  hero.addEventListener('pointermove', (e) => {
    const box = hero.getBoundingClientRect(), x = (e.clientX - box.left) / box.width, y = (e.clientY - box.top) / box.height;
    if (pool && finger && !still) {
      const dx = (x - finger.x) * pool.w, dy = (y - finger.y) * pool.h, len = Math.hypot(dx, dy) || 1, k = Math.min(1, 7 / len) * 11;
      pool.stir(x * pool.w, y * pool.h, dx * k, dy * k, 11);
    }
    finger = { x, y };
  });
  hero.addEventListener('pointerleave', () => { finger = null; });
  hero.addEventListener('pointerdown', (e) => {
    if (!pool || still || e.target.closest('a,button,label,input')) return;
    const box = hero.getBoundingClientRect(), x = (e.clientX - box.left) / box.width * pool.w, y = (e.clientY - box.top) / box.height * pool.h;
    for (let i = 0; i < 10; i++) { const a = i / 10 * 2 * Math.PI; pool.stir(x + Math.cos(a) * 9, y + Math.sin(a) * 9, Math.cos(a + 1.1) * 34, Math.sin(a + 1.1) * 34, 7); }
  });

  // How far the picture follows the liquid. The same sum as push in light.js, so sand and glass move as one.
  const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  let poured = false; // a photo is in the glass
  const melt = () => (0.1 + 0.9 * smooth(0, 0.75, +knob.value)) * (poured ? 0.3 + 0.7 * smooth(0.55, 1, +knob.value) : look.pattern === 7 ? 0.16 + 0.59 * smooth(0.6, 1, +knob.value) : 1);
  let lastStep = 0.016;

  function flow(dt) {
    if (!pool) return;
    const began = performance.now(), x = +knob.value, { w, h } = pool, t = clock;
    // Two slow currents, a little stronger on the beat. Rhythm turns them up.
    const kick = Math.exp(-(beat % 1) * 4), strong = (0.25 + 1.5 * x) * (16 + 20 * kick) * dt;
    for (const s of [0, 1]) {
      const a = t * (0.31 + s * 0.12) + s * 2.6, px = 0.62 + 0.3 * Math.cos(a), py = 0.38 + 0.3 * Math.sin(a * 1.3);
      pool.stir(px * w, py * h, -Math.sin(a) * strong * 2, Math.cos(a * 1.3) * strong * 2, h * 0.24);
    }
    light.liquid(pool.flow(dt, 1.5 - 1.05 * x), w, h);
    const took = performance.now() - began;
    cost += (took - cost) * (cost ? 0.05 : 1);
  }
  // Logic moves in steps, one on every beat. Rhythm never stops.
  function steps() {
    const whole = Math.floor(beat);
    return (whole + 1 - (1 - Math.min(1, (beat - whole) * 2.4)) ** 3) * 0.07;
  }

  /* ------------------------------------------------------------ silt against the classics */
  const demo = Object.assign(frame($('silt'), $('silt').parentElement, 4), { seen: false, kind: 0, pool: null });
  const kinds = [...document.querySelectorAll('[data-sand]')];
  function demoFlow(dt) {
    if (!blood) return;
    demo.pool ??= blood.pool(150, 64);
    const { w, h } = demo.pool, a = clock * 0.7;
    demo.pool.stir((0.5 + 0.34 * Math.cos(a)) * w, (0.5 + 0.3 * Math.sin(a * 1.7)) * h, -Math.sin(a) * 60 * dt, Math.cos(a * 1.7) * 60 * dt, 20);
    demo.pool.flow(dt, 0.35);
  }
  function drawDemo(now) {
    if (!demo.pool) demoFlow(0.016);
    if (!demo.pool || !demo.silt) return;
    const { w, h } = demo.pool;
    light.liquid(demo.pool.flow(0, 0), w, h);
    demo.show({ scene: 0, time: clock * 0.6, step: 0, x: 0.9, wide: 1, bare: 1, look: { pattern: 6, lamp: 0.6 } }, { now, pool: demo.pool, melt: 1, dt: still ? 0 : lastStep, classic: demo.kind, tones: 2 });
    if (pool) light.liquid(pool.flow(0, 0), pool.w, pool.h);
  }
  kinds.forEach((b) => b.addEventListener('click', () => {
    demo.kind = +b.dataset.sand; demo.fresh = true;
    kinds.forEach((k) => k.setAttribute('aria-pressed', k === b));
    if (still) draw(true);
  }));
  let paddle = null;
  $('silt').addEventListener('pointermove', (e) => {
    const box = $('silt').getBoundingClientRect(), x = (e.clientX - box.left) / box.width, y = (e.clientY - box.top) / box.height;
    if (demo.pool && paddle && !still) { const { w, h } = demo.pool; demo.pool.stir(x * w, y * h, (x - paddle.x) * w * 7, (y - paddle.y) * h * 7, 9); }
    paddle = { x, y };
  });
  $('silt').addEventListener('pointerleave', () => { paddle = null; });

  /* ------------------------------------------------------------ the smaller pictures */
  const tiles = [...document.querySelectorAll('[data-scene]')].map((box) => Object.assign(frame(box.querySelector('canvas'), box), { scene: SCENES[box.dataset.scene], seed: +box.dataset.seed || 0, seen: false, last: -1 }));

  /* ------------------------------------------------------------ the clock */
  let still = calm.matches, clock = 3.2, before = 0, heroSeen = true, asked = false, lastFacts = 0;
  function draw(everything) {
    if (heroSeen || everything) for (let i = everything ? 4 : 1; i--;) { // a still picture needs a few passes to light up
      big.show({ scene: 0, time: clock, step: steps(), wide: big.w > big.h ? 1 : 0 }, { now: everything, pool, melt: melt(), dt: still ? 0 : lastStep });
      glow();
    }
    for (const tile of tiles) if (tile.seen && (everything || clock - tile.last > 1 / 40)) { tile.show({ scene: tile.scene, seed: tile.seed, time: clock, step: 0 }, { now: everything }); tile.last = clock; }
    if (demo.seen || (everything && demo.w)) drawDemo(everything);
  }
  function facts() {
    if (!pool) { $('facts').textContent = "This browser couldn't start the Blood engine, so the liquid is holding still."; return; }
    const grains = (big.w * big.h).toLocaleString('en-US'), cells = (pool.w * pool.h).toLocaleString('en-US');
    $('facts').textContent = big.silt && !tooSlow
      ? `Each frame up top, Blood moves ${cells} cells of liquid in ${cost.toFixed(1)} ms and places ${grains} grains in ${siltCost.toFixed(1)} ms.`
      : `Each frame up top, Blood moves ${cells} cells of liquid in ${cost.toFixed(1)} ms, and your graphics chip places ${grains} grains.`;
  }
  function tick(now) {
    asked = false;
    if (still || document.hidden || light.lost()) return;
    const gap = now - before, dt = Math.min(0.033, gap / 1000 || 0);
    clock += dt; beat += dt * 70 / 60;
    before = now;
    // A slower computer gets bigger grains rather than a stutter, unless someone picked the sand.
    slow = gap > 42 && gap < 1000 ? slow + 1 : Math.max(0, slow - 2);
    if (slow > 45 && !chosen && grain < GRAINS.length - 1) setGrain(grain + 1);
    turn(dt);
    lastStep = dt;
    if (heroSeen) flow(dt);
    if (demo.seen) demoFlow(dt);
    draw(false);
    if (now - lastFacts > 1000) { lastFacts = now; facts(); }
    run();
  }
  function run() { if (!asked && !still) { asked = true; requestAnimationFrame(tick); } }
  function setStill(v) {
    still = v;
    document.documentElement.dataset.still = v ? 'yes' : 'no'; // the highway stops too
    $('still').lastElementChild.textContent = v ? 'Play' : 'Hold'; $('still').dataset.held = v;
    before = performance.now();
    run();
  }

  function speak() {
    const x = +knob.value;
    const words = x < 0.12 ? 'All grid. Slide it and watch it melt.'
      : x > 0.88 ? 'All flow. Go on, stir it.'
      : x < 0.42 ? 'Mostly grid, starting to melt.'
      : x > 0.58 ? 'Mostly liquid, still counting. Stir it.'
      : 'Half grid, half liquid.';
    knob.setAttribute('aria-valuetext', `${Math.round(x * 100)}% rhythm`);
    if (says.value !== words) says.value = words; // screen readers only hear it when it changes
  }
  knob.addEventListener('input', () => { speak(); if (still) draw(true); });
  $('still').addEventListener('click', () => setStill(!still));
  document.addEventListener('visibilitychange', () => { before = performance.now(); run(); });
  calm.addEventListener('change', () => setStill(calm.matches));
  function setGrain(n) {
    grain = n; slow = 0; siltCost = 0; tooSlow = false;
    $('grain').lastElementChild.textContent = GRAINS[n][0]; $('grain').dataset.size = n; $('grain').setAttribute('aria-label', `Sand: ${GRAINS[n][0]}`);
    layOut();
  }
  $('grain').addEventListener('click', () => { chosen = true; setGrain((grain + 1) % GRAINS.length); });

  $('photo').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const probe = await createImageBitmap(file), k = Math.min(1, 2048 / Math.max(probe.width, probe.height));
      light.photo(k < 1 ? await createImageBitmap(probe, { resizeWidth: Math.round(probe.width * k), resizeHeight: Math.round(probe.height * k), resizeQuality: 'high' }) : probe);
      poured = true; $('back').hidden = false; $('photo').parentElement.hidden = true;
    } catch { says.value = "That file didn't open as a picture. Try a JPEG or PNG."; }
    e.target.value = '';
    if (still) draw(true);
  });
  $('back').addEventListener('click', () => {
    light.photo(null); poured = false;
    $('back').hidden = true; $('photo').parentElement.hidden = false;
    $('photo').focus();
    if (still) draw(true);
  });

  function layOut() {
    fill(); big.fit();
    for (const tile of tiles) tile.fit();
    demo.fit();
    draw(true);
  }
  const sizes = new ResizeObserver(layOut);
  const sight = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      if (target === hero) heroSeen = isIntersecting;
      else if (target === demo.box) demo.seen = isIntersecting;
      else { const tile = tiles.find((x) => x.box === target); tile.seen = isIntersecting; if (isIntersecting && tile.w) tile.show({ scene: tile.scene, seed: tile.seed, time: clock, step: 0 }, { now: true }); }
    }
  }, { rootMargin: '120px' });

  // Let the liquid run for a moment before anyone sees it, so it opens already moving.
  fill();
  if (pool) for (let i = 0; i < 90; i++) { clock += 0.03; flow(0.03); }
  $('shuffle').addEventListener('click', () => { roll(); draw(true); });
  layOut(); speak(); facts(); setStill(still);
  for (const box of [hero, demo.box, ...tiles.map((x) => x.box)]) { sizes.observe(box); sight.observe(box); }
}
document.documentElement.dataset.engine = blood ? 'Blood' : 'none';
