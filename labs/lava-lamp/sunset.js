// Lava lamp sunset. Needs a <canvas id="sunset"> with a size from CSS.
const SIDE = 32, DOTS = new Float32Array(SIDE * SIDE); // evenly scattered thresholds, 0 to 1
(() => { // void-and-cluster: always light the emptiest spot next
  const n = SIDE * SIDE, crowd = new Float32Array(n), used = new Uint8Array(n);
  for (let k = 0; k < n; k++) {
    let best = -1, low = 1e9;
    for (let i = 0; i < n; i++) if (!used[i] && crowd[i] + Math.random() * 1e-4 < low) { low = crowd[i]; best = i; }
    used[best] = 1; DOTS[best] = (k + 0.5) / n;
    const bx = best % SIDE, by = best / SIDE | 0;
    for (let i = 0; i < n; i++) {
      let dx = Math.abs(i % SIDE - bx), dy = Math.abs((i / SIDE | 0) - by);
      dx = Math.min(dx, SIDE - dx); dy = Math.min(dy, SIDE - dy);
      crowd[i] += Math.exp(-(dx * dx + dy * dy) / 4.5);
    }
  }
})();

// light: brightness per grain, 0 to 1. goneX/goneY: how far away this spot's water came from, in grains.
// runX/runY: how fast it moves, in grains a frame. steps: brightness of each color, 0 to 1, rising.
function silt(w, h, light, goneX, goneY, runX, runY, steps, was, now) {
  let here = new Float32Array(w + 2), below = new Float32Array(w + 2);
  const last = steps.length - 1;
  for (let y = 0; y < h; y++) {
    const dir = y & 1 ? -1 : 1; // every other row runs backward
    for (let s = 0; s < w; s++) {
      const x = dir > 0 ? s : w - 1 - s, i = y * w + x;
      const px = Math.floor(x + goneX[i]) & (SIDE - 1), py = Math.floor(y + goneY[i]) & (SIDE - 1);
      let want = 0.5 + (DOTS[py * SIDE + px] - 0.5) * 0.5;          // 1. the pattern rides the water
      const v = light[i] + here[x + 1];                             // 2. plus what the neighbors owe
      let lo = 0; while (lo + 1 < last && v >= steps[lo + 1]) lo++;
      const ux = Math.round(x - runX[i]), uy = Math.round(y - runY[i]);
      const up = ux >= 0 && uy >= 0 && ux < w && uy < h ? uy * w + ux : i;
      want += was[up] > lo ? -0.13 : 0.13;                          // 3. a grain remembers, upstream
      const tone = (v - steps[lo]) / (steps[lo + 1] - steps[lo]) > want ? lo + 1 : lo;
      now[i] = tone;
      const wrong = Math.max(-1, Math.min(1, v - steps[tone]));
      here[x + 1 + dir] += wrong * 7 / 16; below[x + 1 - dir] += wrong * 3 / 16;
      below[x + 1] += wrong * 5 / 16; below[x + 1 + dir] += wrong / 16;
    }
    [here, below] = [below, here]; below.fill(0);
  }
}

const GW = 48, GH = 80; // a small grid is plenty; grains read between its cells
let A = new Float32Array(GW * GH * 4), B = new Float32Array(GW * GH * 4); // goneX, goneY, speedX, speedY, in cells
function push(x, y, sx, sy, size) {
  for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
    const far = ((i - x) ** 2 + (j - y) ** 2) / (size * size); if (far >= 1) continue;
    const k = (1 - far) ** 3, a = (j * GW + i) * 4; A[a + 2] += sx * k; A[a + 3] += sy * k;
  }
}
const THICK = 110, HEAT = 2.2, HEAL = 6; // how thick, how much it moves by itself, seconds to drift home
function flow(dt) {
  const home = Math.exp(-dt / HEAL), slow = Math.exp(-dt * 1.9), mix = 1 - Math.exp(-dt * THICK);
  for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
    const a = (j * GW + i) * 4;
    const x = Math.min(GW - 1.001, Math.max(0, i - A[a + 2] * dt)), y = Math.min(GH - 1.001, Math.max(0, j - A[a + 3] * dt));
    const l = x | 0, t = y | 0, u = x - l, v = y - t, p = (t * GW + l) * 4, q = p + GW * 4;
    for (let c = 0; c < 4; c++) B[a + c] = (A[p + c] * (1 - u) + A[p + 4 + c] * u) * (1 - v) + (A[q + c] * (1 - u) + A[q + 4 + c] * u) * v;
    B[a + 2] *= slow; B[a + 3] *= slow;
    B[a] = (B[a] - B[a + 2] * dt) * home; B[a + 1] = (B[a + 1] - B[a + 3] * dt) * home;
  }
  [A, B] = [B, A];
  for (let n = 0; n < 4; n++) for (let j = 1; j < GH - 1; j++) for (let i = 1; i < GW - 1; i++) { // thick: neighbors drag each other along
    const a = (j * GW + i) * 4;
    for (let c = a + 2; c < a + 4; c++) A[c] += ((A[c - 4] + A[c + 4] + A[c - GW * 4] + A[c + GW * 4]) / 4 - A[c]) * mix;
  }
  const breath = Math.sin(clock += dt * 0.55); // warm wax: bright parts rise, cool, and sink again
  for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
    const a = (j * GW + i) * 4, heavy = L[(j * H / GH | 0) * W + (i * W / GW | 0)] * dt * 14; // how bright it was here last frame
    A[a + 2] += (leanX + HEAT * 0.4 * Math.sin(clock * 0.7 + j * 0.09)) * heavy; A[a + 3] += (leanY - HEAT * breath) * heavy;
  }
  still();
}
let clock = 0;
// Makes it a real liquid: whatever flows in has to flow out, so it curls instead of ballooning or pinching.
const D = new Float32Array(GW * GH), P = new Float32Array(GW * GH);
function still() {
  for (let j = 1; j < GH - 1; j++) for (let i = 1; i < GW - 1; i++) { const n = j * GW + i, a = n * 4; D[n] = (A[a + 6] - A[a - 2] + A[a + GW * 4 + 3] - A[a - GW * 4 + 3]) * 0.5; }
  for (let k = 0; k < 24; k++) for (let j = 1; j < GH - 1; j++) for (let i = 1; i < GW - 1; i++) {
    const n = j * GW + i, l = i > 1 ? n - 1 : n, r = i < GW - 2 ? n + 1 : n, u = j > 1 ? n - GW : n, d = j < GH - 2 ? n + GW : n;
    P[n] += ((P[l] + P[r] + P[u] + P[d] - D[n]) / 4 - P[n]) * 1.6;
  }
  for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
    const n = j * GW + i, a = n * 4;
    if (!i || !j || i === GW - 1 || j === GH - 1) { A[a + 2] = A[a + 3] = 0; continue; } // the edge of the bowl
    A[a + 2] -= ((i < GW - 2 ? P[n + 1] : P[n]) - (i > 1 ? P[n - 1] : P[n])) * 0.5;
    A[a + 3] -= ((j < GH - 2 ? P[n + GW] : P[n]) - (j > 1 ? P[n - GW] : P[n])) * 0.5;
  }
}

const INKS = ['#160b33', '#43165f', '#8a1f6d', '#cf3a5c', '#f4703c', '#ffb045', '#fff0b8'].map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)));
const steps = INKS.map((_, i) => i / (INKS.length - 1)), HORIZON = 0.6;
let GRAIN = 3, W, H, img, L, gx, gy, rx, ry, was, now, sun = 0.24, rising = false, t = 0, prev = 0, leanX = 0, leanY = 0, hand = null, slowFrames = 0;
const c = document.getElementById('sunset'), ctx = c.getContext('2d');
function size() {
  W = c.width = Math.max(8, Math.ceil(c.clientWidth / GRAIN)); H = c.height = Math.max(8, Math.ceil(c.clientHeight / GRAIN)); img = ctx.createImageData(W, H);
  [L, gx, gy, rx, ry] = [0, 0, 0, 0, 0].map(() => new Float32Array(W * H)); was = new Uint8Array(W * H); now = new Uint8Array(W * H);
}
size(); addEventListener('resize', size);

function sunset(u, v) { // where in the scene, 0 to 1 across and down. Gives brightness, 0 to 1.
  const wide = W / H, sea = v > HORIZON, m = sea ? HORIZON - (v - HORIZON) * 1.35 : v, k = Math.max(0, m / HORIZON);
  const night = Math.min(1, Math.max(0, (sun - 0.5) / 0.26)), d = Math.hypot((u - 0.5) * wide, m - sun);
  let b = 0.02 + (0.42 - 0.34 * night) * k ** 2.2 + 0.5 * Math.exp(-d * 4.6) + 0.05 * k * Math.sin(m * 26 + Math.sin(u * 5 + t * 0.12) * 1.6);
if (!sea && d < 0.12) b = Math.max(b, 0.68 + 0.42 * (1 - (d / 0.12) ** 2)); // a round sun, gold at the rim
  if (sea) { // the sea is the sky upside down, plus a path of light
    const deep = v - HORIZON, path = Math.exp(-(((u - 0.5) * wide) ** 2) / (0.004 + deep * 0.05));
    const glint = 0.5 + 0.5 * Math.sin(deep * 170 / (1 + deep * 3) - t * 1.5 + Math.sin(u * 9 + t * 0.4) * 0.7 + Math.sin(u * 31 - t) * 0.35);
    b = b * 0.55 + path * glint * 0.8 * (1 - 0.8 * night);
  } else if (night > 0.6) { // stars
    const sx = Math.floor(u * 26), sy = Math.floor(v * 46), r = Math.sin(sx * 127.1 + sy * 311.7) * 43758.5, f = r - Math.floor(r);
    if (f > 0.965 && Math.hypot(u * 26 - sx - 0.5, v * 46 - sy - 0.5) < 0.2) b = Math.max(b, (night - 0.6) * 2.5 * (1 - k));
  }
  return Math.max(0, Math.min(1, b));
}

c.onpointerdown = (e) => { hand = null; if (sun > 0.7) rising = true; };
c.onpointermove = (e) => {
  const x = e.offsetX / c.clientWidth * GW, y = e.offsetY / c.clientHeight * GH;
  if (hand) { const dx = x - hand.x, dy = y - hand.y, k = 15 * Math.min(1, 4 / (Math.hypot(dx, dy) || 1)); push(x, y, dx * k, dy * k, 13); }
  hand = { x, y };
};
c.onpointerup = c.onpointerleave = () => { hand = null; };

function frame(ms) {
  const gap = ms - prev, dt = Math.min(0.033, gap / 1000 || 0.016); prev = ms; t += dt;
  if (gap > 45 && gap < 500 && ++slowFrames > 40 && GRAIN < 6) { GRAIN++; slowFrames = 0; size(); } // slow phone: bigger grains
  if (rising) { sun -= dt * 0.3; if (sun <= 0.24) rising = false; } else sun = Math.min(0.78, sun + dt * 0.012);
  if (c.dataset.tile !== undefined && sun >= 0.78) rising = true; // on the Labs shelf nobody can tap it back up
  push(GW * (0.5 + 0.4 * Math.sin(t * 0.21)), GH * (0.3 + 0.2 * Math.cos(t * 0.17)), Math.cos(t * 0.21) * 7 * dt, Math.sin(t * 0.33) * 5 * dt, 16);
  flow(dt);
  const kx = W / GW, ky = H / GH;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, px = Math.min(GW - 1.001, x / kx), py = Math.min(GH - 1.001, y / ky), l = px | 0, r = py | 0, u = px - l, v = py - r, a = (r * GW + l) * 4, b = a + GW * 4;
    const w0 = (1 - u) * (1 - v), w1 = u * (1 - v), w2 = (1 - u) * v, w3 = u * v, at = (k) => A[a + k] * w0 + A[a + 4 + k] * w1 + A[b + k] * w2 + A[b + 4 + k] * w3;
    gx[i] = at(0) * kx; gy[i] = at(1) * ky; rx[i] = at(2) * kx * dt; ry[i] = at(3) * ky * dt;
    const deep = y / H - HORIZON;
    if (deep > 0) { const p = deep * 60 - t * 1.3; gx[i] += Math.sin(p) * 12 * deep; rx[i] += Math.cos(p) * 15.6 * deep * dt; } // waves
const fast = Math.hypot(at(2), at(3)); // moving water catches the light
L[i] = Math.min(1, sunset((x + gx[i]) / W, (y + gy[i]) / H) + Math.min(0.16, fast * 0.006)); // the picture and the grains use the SAME gone
  }
  silt(W, H, L, gx, gy, rx, ry, steps, was, now);
  for (let i = 0, o = 0; i < W * H; i++, o += 4) { const k = INKS[now[i]]; img.data[o] = k[0]; img.data[o + 1] = k[1]; img.data[o + 2] = k[2]; img.data[o + 3] = 255; }
  ctx.putImageData(img, 0, 0); [was, now] = [now, was]; wake();
}
// Only moves while someone can see it. With less motion asked for, only while it's touched.
const calm = matchMedia('(prefers-reduced-motion: reduce)');
let seen = true, asked = 0, shown = 0;
function wake() { if (!asked && seen && (!calm.matches || hand || rising || shown++ < 40)) asked = requestAnimationFrame((ms) => { asked = 0; frame(ms); }); }
new IntersectionObserver(([v]) => { seen = v.isIntersecting; wake(); }).observe(c);
for (const kind of ['pointerdown', 'pointermove']) c.addEventListener(kind, wake);
wake();
