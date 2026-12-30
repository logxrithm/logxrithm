// Drip. The melting, the light and the sand are all Blood (engine/drip.blood, engine/silt.blood).
// This file hands over the letters, your finger and which way is down.

const WORDS = ['drip', 'melt', 'ooze', 'honey', 'slow down', 'logxrithm']; // what it says until you type something
const PLANES = 10, SIDE = 64, LAST = 14;                                    // seconds before the next word
// On the Labs shelf there are no controls, just the glass. Spare keys nobody sees keep the rest simple.
const tile = !document.getElementById('say'), spare = document.createElement('form');
if (tile) spare.innerHTML = '<input id="say"><input id="runny" type="range" min="0" max="1" step="0.01" value=".45">' + ['turn', 'wipe', 'hold', 'save', 'share', 'told'].map((k) => `<button id="${k}"><span></span></button>`).join('');
const $ = (id) => document.getElementById(id) ?? spare.querySelector(`#${id}`);
const stage = $('stage'), canvas = $('drip'), field = $('say'), thick = $('runny'), holdKey = $('hold');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const ctx = canvas.getContext('2d', { alpha: false });

const e = await (async () => {
  try {
    const bytes = await (await fetch(new URL('engine/drip.wasm', import.meta.url))).arrayBuffer();
    const x = (await WebAssembly.instantiate(bytes, {})).instance.exports;
    x.__wasm_call_ctors?.();
    return x;
  } catch (why) { console.info('Blood engine unavailable:', why.message); return null; }
})();

if (!e) document.documentElement.classList.add('no-blood');
else {
  let mine = [];                       // Blood's memory that belongs to this size of glass
  const room = (bytes, list = mine) => {
    const at = e.blood_alloc(bytes, 16) >>> 0;
    if (!at) throw new Error('out of memory');
    new Uint8Array(e.memory.buffer, at, bytes).fill(0);
    list.push([at, bytes]);
    return at;
  };
  const DOTS = SIDE * SIDE, dots = room(DOTS, []);
  { const work = []; e.drip_sand(dots, DOTS, room(DOTS * 8, work), DOTS * 2, SIDE); e.blood_free(...work[0]); }

  let w = 0, h = 0, sw = 0, sh = 0, n = 0, g = null;
  const fixed = Math.min(400000, +new URLSearchParams(location.search).get('grains') || 0); // ?grains=240000 pins the detail, for testing
  let most = fixed || (tile ? 110000 : innerWidth < 700 ? 150000 : 240000), cost = 0, frames = 0;    // grains we can afford
  let word = '', typed = false, size = 100, age = 0, clear = 0, time = 0, turn = 0, next = 0;
  let quarter = 0, down = [0, 1], tilt = null, way = 0, held = calm.matches, seen = true;
  let lamp = [-0.55, -0.75], aim = [0, 0];

  function fit() {
    const cw = stage.clientWidth, ch = stage.clientHeight, dpr = devicePixelRatio || 1;
    const dot = Math.max(1, Math.round(Math.max(1.5, Math.sqrt(cw * ch / most)) * dpr)) / dpr; // one grain is a whole number of screen pixels
    const nw = Math.max(48, Math.ceil(cw / dot)), nh = Math.max(48, Math.ceil(ch / dot));
    if (nw === w && nh === h) return false;
    for (const [at, bytes] of mine) e.blood_free(at, bytes);
    mine = []; w = nw; h = nh;
    canvas.width = w; canvas.height = h;
    canvas.style.width = `${w * dot}px`; canvas.style.height = `${h * dot}px`;
    const cell = Math.max(1, Math.sqrt(w * h / 64000));          // the liquid is coarser than the sand
    sw = Math.round(w / cell / 4) * 4 + 2; sh = Math.round(h / cell); n = sw * sh; // Blood works on four at once, plus the rim
    g = { s: room(n * PLANES * 4), flow: room(n * 16), look: room(n * 16), shape: room(n * 4), work: room(n * 4), ink: room(n), pix: room(w * h * 4), lit: [room(w * h), room(w * h)], spill: room((w + 2) * 24) };
    e.drip_wipe(g.s, n * PLANES, sw, sh);
    return true;
  }

  // Prints the word flat, as big as it fits, on as many lines as it takes. Blood makes it liquid.
  const page = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  function print(text) {
    page.canvas.width = sw; page.canvas.height = sh;
    const font = (px) => { page.font = `600 ${px}px "Space Grotesk", sans-serif`; if ('letterSpacing' in page) page.letterSpacing = `${px * 0.045}px`; }; // room to swell
    const wrap = (px) => {
      font(px); const lines = [''];
      for (const bit of text.split(/\s+/)) {
        const longer = lines.at(-1) ? `${lines.at(-1)} ${bit}` : bit;
        if (page.measureText(longer).width <= sw * 0.88) lines[lines.length - 1] = longer;
        else if (page.measureText(bit).width > sw * 0.88) return null;
        else lines.push(bit);
      }
      return lines.length * px * 1.05 <= sh * 0.66 ? lines : null;
    };
    let px = Math.min(sh * 0.56, sw * 0.5), lines;
    while (!(lines = wrap(px)) && px > 6) px *= 0.95;
    lines ??= [text];
    page.textAlign = 'center'; page.textBaseline = 'alphabetic'; page.fillStyle = '#fff';
    const tall = lines.length * px * 1.05, top = Math.max(sh * 0.06, sh * 0.4 - tall / 2);
    lines.forEach((line, i) => page.fillText(line, sw / 2, top + px * (0.76 + i * 1.05)));
    const from = page.getImageData(0, 0, sw, sh).data, ink = new Uint8Array(e.memory.buffer, g.ink, n);
    for (let i = 0; i < n; i++) ink[i] = from[i * 4 + 3];
    size = Math.max(24, px);
    e.drip_letters(g.ink, n, g.shape, n, g.work, n, sw, sh, size);
  }
  let seed = 1, grip = 0.97;
  const lanes = () => e.drip_lanes(g.s, n * PLANES, g.shape, n, g.work, n, sw, sh, seed, way, size, grip);

  function say(text, fresh = false) {
    word = text;
    if (!tile) canvas.setAttribute('aria-label', word ? `“${word}” in black glass, dripping.` : 'Clean black glass.');
    if (word) print(word); else new Uint8Array(e.memory.buffer, g.shape, n * 4).fill(0);
    seed = 1 + (Math.random() * 9999 | 0); grip = 0.97; lanes(); age = 0; clear = fresh ? 0 : 0.7;
    if (held) { e.drip_wipe(g.s, n * PLANES, sw, sh); lanes(); clear = 0; for (let i = 0; i < 150; i++) melt(1 / 60); draw(1 / 60); }
  }

  function melt(dt) {
    age += dt; time += dt;
    let runny = 0.32 * 9 ** +thick.value * Math.min(1.3, size / 135);
    if (age < clear) { e.drip_thin(g.s, n * PLANES, sw, sh, Math.exp(-dt * 6)); runny *= 4; } // the old word lets go
    const up = Math.min(1, (age - clear * 0.6) / 0.9);
    if (word && up > 0 && age < clear + 1.7) e.drip_swell(g.s, n * PLANES, g.shape, n, up * up * (3 - 2 * up)); // the new one wells up
    e.drip_melt(g.s, n * PLANES, g.flow, n * 4, g.look, n * 4, sw, sh, dt, down[0], down[1], runny, size);
  }

  function draw(dt) {
    const sway = calm.matches ? 0 : Math.sin(time * 0.3) * 0.16;
    e.drip_shine(g.pix, w * h * 4, g.look, n * 4, w, h, sw, sh, lamp[0] + sway, lamp[1] - sway * 0.6, time);
    turn ^= 1;
    e.logx_silt(g.pix, w * h * 4, g.lit[turn ^ 1], w * h, g.lit[turn], w * h, g.spill, (w + 2) * 6, dots, DOTS, g.flow, n * 4, w, h, sw, sh, 0.6, 1, dt, 0, 4);
    ctx.putImageData(new ImageData(new Uint8ClampedArray(e.memory.buffer, g.pix, w * h * 4).slice(), w, h), 0, 0);
  }

  let last = 0, asked = 0;
  const wake = () => { if (!asked && seen && !held && !document.hidden) { last = 0; asked = requestAnimationFrame(tick); } };
  function tick(now) {
    asked = 0;
    if (!seen || held || document.hidden) return;
    asked = requestAnimationFrame(tick);
    const dt = last ? Math.min(0.033, (now - last) / 1000) : 1 / 60; last = now;
    const began = performance.now();
    // Which way is down eases round, so turning the glass feels heavy.
    const want = tilt ?? [[0, 1], [-1, 0], [0, -1], [1, 0]][quarter], k = 1 - Math.exp(-dt * 5);
    down = [down[0] + (want[0] - down[0]) * k, down[1] + (want[1] - down[1]) * k];
    lamp = [lamp[0] + (-0.55 + aim[0] * 0.3 - lamp[0]) * k, lamp[1] + (-0.75 + aim[1] * 0.3 - lamp[1]) * k];
    const side = Math.abs(down[0]) > Math.abs(down[1]) * (way % 2 ? 0.8 : 1.25), to = side ? (down[0] < 0 ? 1 : 3) : down[1] < 0 ? 2 : 0;
    if (to !== way) { way = to; lanes(); }
    if (finger) pour();
    melt(dt); draw(dt);
    if (age > LAST && !finger) say(typed ? word : WORDS[next = (next + 1) % WORDS.length]);
    // Too slow for this device? Bigger grains.
    cost += (performance.now() - began - cost) * 0.06;
    if (++frames > 70 && cost > 19 && !fixed && most > 45000) { most *= 0.62; frames = 0; if (fit()) say(word, true); }
  }

  // Drawing
  let finger = null;
  const at = (ev) => { const b = canvas.getBoundingClientRect(); return [(ev.clientX - b.left) / b.width * sw, (ev.clientY - b.top) / b.height * sh]; };
  const thickness = () => Math.max(4, Math.min(sw, sh) * 0.05);
  function pour() {
    const { to, was } = finger, far = Math.hypot(to[0] - was[0], to[1] - was[1]), r = thickness();
    const steps = Math.min(60, Math.ceil(far / (r * 0.35)) + 1);
    for (let i = 1; i <= steps; i++) e.drip_pour(g.s, n * PLANES, sw, sh, was[0] + (to[0] - was[0]) * i / steps, was[1] + (to[1] - was[1]) * i / steps, r, 0.34);
    finger.was = to; age = Math.max(age, 2.5); age = Math.min(age, 3); // a drawing gets its full time on the glass
  }
  canvas.addEventListener('pointerdown', (ev) => {
    if (ev.button) return;
    canvas.setPointerCapture(ev.pointerId);
    finger = { id: ev.pointerId, to: at(ev), was: at(ev) };
    if (grip > 0.3) { grip = 0.3; lanes(); }   // your line runs wherever it is
    if (held) { pour(); melt(1 / 60); draw(1 / 60); }
  });
  canvas.addEventListener('pointermove', (ev) => {
    if (ev.pointerType === 'mouse') { const b = canvas.getBoundingClientRect(); aim = [(ev.clientX - b.left) / b.width * 2 - 1, (ev.clientY - b.top) / b.height * 2 - 1]; }
    if (finger?.id !== ev.pointerId) return;
    finger.to = at(ev);
    if (held) { pour(); melt(1 / 60); draw(1 / 60); }
  });
  for (const over of ['pointerup', 'pointercancel']) canvas.addEventListener(over, (ev) => { if (finger?.id === ev.pointerId) { if (!held) pour(); finger = null; } });

  // Typing
  let pause = 0;
  const pourWord = () => { clearTimeout(pause); const t = field.value.trim(); typed = !!t; if (t !== word || age > 2.5) say(t || WORDS[next]); };
  field.addEventListener('input', () => { clearTimeout(pause); pause = setTimeout(pourWord, 420); });
  // Nothing chosen yet? Just start typing, no need to find the box first.
  if (!tile) document.addEventListener('keydown', (ev) => {
    if (document.activeElement === document.body && ev.key.length === 1 && ev.key !== ' ' && !ev.ctrlKey && !ev.metaKey && !ev.altKey) field.focus({ preventScroll: true });
  });
  field.form.addEventListener('submit', (ev) => { ev.preventDefault(); pourWord(); field.blur(); });

  // Keys
  const says = (key, words) => { key.querySelector('span').textContent = words; };
  $('turn').addEventListener('click', (ev) => {
    quarter = (quarter + 1) % 4; tilt = null; tilting = false;
    ev.currentTarget.style.setProperty('--turn', `${quarter * 90}deg`);
    ev.currentTarget.setAttribute('aria-label', `Turn the glass. It runs ${['down', 'left', 'up', 'right'][quarter]} now.`);
    if (held) { down = [[0, 1], [-1, 0], [0, -1], [1, 0]][quarter]; way = quarter; say(word); }
  });
  $('wipe').addEventListener('click', () => {
    field.value = ''; typed = true; word = ''; say('');   // stays clean until you type or draw
    if (held) draw(1 / 60);
  });
  const showHeld = () => { holdKey.dataset.held = held; says(holdKey, held ? 'Play' : 'Hold'); };
  holdKey.addEventListener('click', () => { held = !held; showHeld(); wake(); });
  // The picture, blown up by a whole number so the grains stay square.
  const picture = () => new Promise((done, fail) => {
    const by = Math.max(1, Math.round(2160 / Math.max(w, h))), big = document.createElement('canvas');
    big.width = w * by; big.height = h * by;
    const c = big.getContext('2d'); c.imageSmoothingEnabled = false; c.drawImage(canvas, 0, 0, big.width, big.height);
    big.toBlob((blob) => (blob ? done(new File([blob], `${(word || 'drip').replace(/[^\p{L}\p{N}]+/gu, ' ').trim().replaceAll(' ', '-') || 'drip'}.png`, { type: 'image/png' })) : fail(new Error('no picture'))), 'image/png');
  });
  let hush = 0;
  const tell = (words) => { $('told').textContent = words; clearTimeout(hush); hush = setTimeout(() => { $('told').textContent = ''; }, 6000); };
  async function keep(file) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(file); a.download = file.name; a.hidden = true;
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 120000);   // phones may ask first, so don't pull it away early
  }
  $('save').addEventListener('click', async () => {
    try { const file = await picture(); await keep(file); tell('Saved. Look in your downloads.'); }
    catch { tell('That didn’t save. A screenshot works too.'); }
  });
  // Phones can hand it straight to another app.
  const test = new File([''], 'drip.png', { type: 'image/png' });
  if (!tile && matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [test] })) {
    $('share').hidden = false;
    $('share').addEventListener('click', async () => {
      try { await navigator.share({ files: [await picture()], text: 'https://logxrithm.com/labs/drip' }); }
      catch (why) { if (why.name !== 'AbortError') tell('Sharing didn’t work here. Try Save.'); }
    });
  }
  thick.addEventListener('input', () => thick.setAttribute('aria-valuetext', ['Barely moving', 'Thick', 'Runny', 'Very runny'][Math.min(3, thick.value * 4 | 0)]));

  // Tilt. Upright is down, flat on a table nearly stops, and turning the phone turns the liquid.
  let tilting = true;
  const lean = (ev) => {
    if (ev.beta === null || !tilting || !matchMedia('(pointer: coarse)').matches) return;
    const r = Math.PI / 180, x = Math.sin(ev.gamma * r) * Math.cos(ev.beta * r), y = Math.sin(ev.beta * r);
    const a = -(screen.orientation?.angle ?? 0) * r, rx = x * Math.cos(a) - y * Math.sin(a), ry = x * Math.sin(a) + y * Math.cos(a);
    const hold = (v) => Math.max(-1, Math.min(1, v));
    tilt = [hold(rx * 1.5), hold(ry * 1.6 + 0.2)];
  };
  if (window.DeviceOrientationEvent) {
    if (DeviceOrientationEvent.requestPermission) canvas.addEventListener('pointerup', () => DeviceOrientationEvent.requestPermission().then((ok) => { if (ok === 'granted') addEventListener('deviceorientation', lean); }).catch(() => {}), { once: true });
    else addEventListener('deviceorientation', lean);
  }

  new IntersectionObserver(([v]) => { seen = v.isIntersecting; wake(); }).observe(stage);
  document.addEventListener('visibilitychange', wake);
  let settle = 0;
  new ResizeObserver(() => { clearTimeout(settle); settle = setTimeout(() => { if (g && fit()) say(word, true); }, 150); }).observe(stage);

  await Promise.race([document.fonts.load('600 40px "Space Grotesk"'), new Promise((r) => setTimeout(r, 2500))]);
  fit(); showHeld(); say(field.value.trim() || WORDS[0], true); typed = !!field.value.trim(); wake();
}
