// The last line on the page. Blood draws it (written.blood); this file sets the type and says when to run.
// Without it, or before it's ready, it's plain red words and the same link.
const link = document.querySelector('.written'), calm = matchMedia('(prefers-reduced-motion: reduce)');
const WORDS = 'WRITTEN IN BLOOD', RED = 0xdc1f3a, FONT = 'Anton, Impact, sans-serif';   // their red, their type

async function write() {
  const e = (await WebAssembly.instantiate(await (await fetch(new URL('written.wasm', import.meta.url))).arrayBuffer(), {})).instance.exports;
  e.__wasm_call_ctors?.();
  let mine = [];
  const room = (n, list = mine) => { const at = e.blood_alloc(n, 16) >>> 0; if (!at) throw new Error('out of memory'); new Uint8Array(e.memory.buffer, at, n).fill(0); list.push([at, n]); return at; };
  await Promise.race([document.fonts.load('40px Anton', WORDS), new Promise((r) => setTimeout(r, 2500))]);

  const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d'), page = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  canvas.setAttribute('aria-hidden', 'true');
  const seed = 1 + (Math.random() * 9999 | 0), EDGE = 10;
  let w = 0, h = 0, line = 0, scale = 1, g = null, time = 40 + Math.random() * 60, open = calm.matches ? 1 : 0, fresh = 0, want = 0, seen = false, asked = 0, last = 0;
  function fit() {
    const px = parseFloat(getComputedStyle(link).fontSize), dpr = devicePixelRatio || 1, dot = Math.max(1, Math.round(px / 110 * dpr)) / dpr, size = px / dot;   // sharp, but never more dots than it needs
    const font = `400 ${size}px ${FONT}`, air = `${size * 0.02}px`; page.font = font; if ('letterSpacing' in page) page.letterSpacing = air;
    const nw = Math.ceil(page.measureText(WORDS).width) + EDGE * 2, nh = Math.ceil(size * 1.95);
    if (nw === w && nh === h) return;
    for (const m of mine) e.blood_free(...m);
    mine = []; w = nw; h = nh; line = Math.round(size * 1.0); scale = size / 38;
    page.canvas.width = w; page.canvas.height = h; page.font = font; if ('letterSpacing' in page) page.letterSpacing = air; page.fillStyle = '#fff'; page.fillText(WORDS, EDGE, line);
    const type = page.getImageData(0, 0, w, h).data;
    g = { ink: room(w * h), field: room(w * h * 8), depth: room(w * h * 4), pix: room(w * h * 4) };
    const ink = new Uint8Array(e.memory.buffer, g.ink, w * h); for (let i = 0; i < ink.length; i++) ink[i] = type[i * 4 + 3];
    e.written_measure(g.ink, w * h, g.field, w * h * 2, w, h, scale * 0.6, seed);   // small type, small tears
    canvas.width = w; canvas.height = h;
    canvas.style.cssText = `left:${-EDGE * dot}px;width:${w * dot}px;height:${h * dot}px`;
    draw();
  }
  function draw() {
    e.written_bleed(g.pix, w * h * 4, g.field, w * h * 2, g.depth, w * h, w, h, line, open, fresh, time, seed, scale, RED);
    ctx.putImageData(new ImageData(new Uint8ClampedArray(e.memory.buffer, g.pix, w * h * 4).slice(), w, h), 0, 0);
  }
  const wake = () => { if (!asked && seen && !calm.matches && !document.hidden) { last = 0; asked = requestAnimationFrame(tick); } };
  function tick(now) {
    asked = 0; if (!seen || calm.matches || document.hidden) return;
    asked = requestAnimationFrame(tick);
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60; last = now;
    time += dt; open = Math.min(1, open + dt / 4); fresh += (want - fresh) * (1 - Math.exp(-dt * (want > fresh ? 2.2 : 0.9)));
    draw();
  }
  fit(); link.append(canvas); link.classList.add('running');
  for (const [on, v] of [['pointerenter', 1], ['focus', 1], ['pointerleave', 0], ['blur', 0]]) link.addEventListener(on, () => { want = v; });
  new IntersectionObserver(([v]) => { seen = v.isIntersecting; wake(); }).observe(link);
  document.addEventListener('visibilitychange', wake);
  calm.addEventListener('change', () => { open = 1; draw(); wake(); });
  let settle = 0; addEventListener('resize', () => { clearTimeout(settle); settle = setTimeout(fit, 150); });
}
if (link) new IntersectionObserver((v, eye) => { if (v.some((i) => i.isIntersecting)) { eye.disconnect(); write().catch((why) => console.info('Blood engine unavailable:', why.message)); } }, { rootMargin: '400px' }).observe(link);
