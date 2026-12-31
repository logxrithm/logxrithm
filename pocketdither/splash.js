// The same liquid and black glass as the front page, behind PD-1. No controls here: just stir it.
import { loadEngine } from '../js/engine.js';
import { makeLight } from '../js/light.js';

const room = document.getElementById('room'), glass = document.getElementById('glass'), machine = room.querySelector('.machine img');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const blood = await loadEngine();
const bench = document.createElement('canvas');
const light = makeLight(bench, blood ? blood.sand(64) : Uint8Array.from({ length: 4096 }, () => Math.random() * 256));

if (!light) document.documentElement.classList.add('no-light');
else {
  const show = glass.getContext('2d', { alpha: false }), small = document.createElement('canvas'), tiny = small.getContext('2d', { alpha: false });
  const tilt = [0, 0], lean = [0, 0], look = { pattern: +(new URLSearchParams(location.search).get('look') ?? 0), arms: [8, 13], fold: 0, lamp: 1.4 };
  let w = 0, h = 0, pool = null, clock = 6, before = 0, finger = null, slow = 0, grain = 1;

  function fit() {
    const dpr = devicePixelRatio || 1, dot = Math.max(1, Math.round(grain * dpr)) / dpr;
    w = Math.ceil(room.clientWidth / dot); h = Math.ceil(room.clientHeight / dot);
    glass.width = w; glass.height = h; glass.style.width = `${w * dot}px`; glass.style.height = `${h * dot}px`;
    small.width = 96; small.height = Math.max(32, Math.min(200, Math.round(96 * h / w)));
    const wide = Math.max(48, Math.min(240, Math.round(108 * w / h)));
    if (blood && pool?.w !== wide) { pool?.free(); pool = blood.pool(wide, 108); }
    for (let i = 0; i < 4; i++) draw(); // a still picture needs a few passes to light up
  }
  function draw() {
    light.draw({ w, h, scene: 0, time: clock, step: 0.07 * clock, x: 0.55, wide: w > h ? 1 : 0, tilt, look });
    show.drawImage(bench, 0, bench.height - h, w, h, 0, 0, w, h);
    tiny.globalAlpha = 0.5; tiny.drawImage(glass, 0, 0, small.width, small.height); light.glow(small);
  }
  function tick(now) {
    if (calm.matches || document.hidden || light.lost()) { before = 0; return; }
    const gap = before ? now - before : 16, dt = Math.min(0.033, gap / 1000);
    before = now; clock += dt;
    slow = gap > 42 && gap < 1000 ? slow + 1 : Math.max(0, slow - 2);
    if (slow > 45 && grain < 3) { slow = 0; grain += 1; fit(); }
    const ease = 1 - Math.exp(-dt * 5);
    tilt[0] += (lean[0] - tilt[0]) * ease; tilt[1] += (lean[1] - tilt[1]) * ease;
    machine.style.setProperty('--ry', `${tilt[0] * 9}deg`); machine.style.setProperty('--rx', `${tilt[1] * 5}deg`);
    if (pool) {
      const a = clock * 0.35;
      pool.stir((0.5 + 0.36 * Math.cos(a)) * pool.w, (0.5 + 0.34 * Math.sin(a * 1.3)) * pool.h, -Math.sin(a) * 40 * dt, Math.cos(a * 1.3) * 40 * dt, 26);
      light.liquid(pool.flow(dt, 0.9), pool.w, pool.h);
    }
    draw();
    requestAnimationFrame(tick);
  }
  room.addEventListener('pointermove', (e) => {
    const x = e.clientX / innerWidth, y = e.clientY / innerHeight;
    if (e.pointerType === 'mouse') { lean[0] = x * 2 - 1; lean[1] = 1 - y * 2; }
    if (pool && finger) { const dx = (x - finger.x) * pool.w, dy = (y - finger.y) * pool.h, k = Math.min(1, 7 / (Math.hypot(dx, dy) || 1)) * 11; pool.stir(x * pool.w, y * pool.h, dx * k, dy * k, 11); }
    finger = { x, y };
  });
  room.addEventListener('pointerleave', () => { finger = null; });
  const go = () => { before = 0; requestAnimationFrame(tick); };
  document.addEventListener('visibilitychange', () => { if (!document.hidden) go(); });
  calm.addEventListener('change', go);
  new ResizeObserver(fit).observe(room);
  fit(); go();
}
