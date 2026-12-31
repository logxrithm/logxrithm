// I C U. She cries, and every tear hatches into an eye. All of that is Blood: engine/bawl.blood.
// This file tells her where your finger is, which way is down, how loud you are and, only if you ask, what the camera sees.

const SIDE = 64, DOTS = SIDE * SIDE, STATE = 1216, FACE = 72, DID = 40;
const stage = document.getElementById('icu'), canvas = stage.querySelector('canvas'), ctx = canvas.getContext('2d', { alpha: false });
const keys = document.getElementById('icu-keys'), tile = !keys, calm = matchMedia('(prefers-reduced-motion: reduce)');

const e = await (async () => {
  try {
    const x = (await WebAssembly.instantiate(await (await fetch(new URL('engine/bawl.wasm', import.meta.url))).arrayBuffer(), {})).instance.exports;
    x.__wasm_call_ctors?.();
    return x;
  } catch (why) { console.info('Blood engine unavailable:', why.message); return null; }
})();
if (!e) document.documentElement.classList.add('no-icu');
else {
  const room = (size) => { const at = e.blood_alloc(size, 16) >>> 0; if (!at) throw new Error('out of memory'); new Uint8Array(e.memory.buffer, at, size).fill(0); return at; };
  const dots = room(DOTS), her = room(STATE * 4), hand = room(24), face = room(FACE * FACE);
  { const work = room(DOTS * 8); e.drip_sand(dots, DOTS, work, DOTS * 2, SIDE); e.blood_free(work, DOTS * 8); }
  e.bawl_start(her, STATE, Math.random());
  const state = () => new Float32Array(e.memory.buffer, her, STATE);

  let w = 0, h = 0, pix = 0, depth = 0, most = tile ? 130000 : innerWidth < 700 ? 160000 : 260000;
  function fit() {
    const cw = stage.clientWidth, ch = stage.clientHeight, dpr = devicePixelRatio || 1;
    if (cw < 40 || ch < 40) return false;
    const dot = Math.max(1, Math.round(Math.max(1.5, Math.sqrt(cw * ch / most)) * dpr)) / dpr;   // one dot is a whole number of screen pixels
    const nw = Math.max(48, Math.ceil(cw / dot)), nh = Math.max(48, Math.ceil(ch / dot));
    if (nw === w && nh === h) return false;
    if (pix) { e.blood_free(pix, w * h * 4); e.blood_free(depth, w * h * 4); }
    w = nw; h = nh; pix = room(w * h * 4); depth = room(w * h * 4);
    canvas.width = w; canvas.height = h; canvas.style.width = `${w * dot}px`; canvas.style.height = `${h * dot}px`;
    e.bawl_place(her, STATE, w, h);
    return true;
  }

  // What she can feel. `at`: 0 nobody, 1 passing by, 2 touching.
  let x = 0, y = 0, at = 0, finger = false, up = false, down = { x: 0, y: 1 }, loud = 0, mirror = null;
  const step = (dt) => { new Float32Array(e.memory.buffer, hand, 6).set([x, y, at, down.x, down.y, loud]); e.bawl_live(her, STATE, hand, 6, dt); if (up) { up = false; at = finger ? 0 : 1; } };
  const draw = () => { e.bawl_draw(pix, w * h * 4, depth, w * h, her, STATE, dots, DOTS, face, mirror ? FACE * FACE : 0, w, h); ctx.putImageData(new ImageData(new Uint8ClampedArray(e.memory.buffer, pix, w * h * 4).slice(), w, h), 0, 0); };

  let held = calm.matches, seen = false, asked = 0, last = 0, cost = 0, frames = 0;
  const wake = () => { if (!asked && w && seen && !held && !document.hidden) { last = 0; asked = requestAnimationFrame(tick); } };
  function tick(now) {
    asked = 0;
    if (!seen || held || document.hidden) return;
    asked = requestAnimationFrame(tick);
    const dt = last ? Math.min(0.034, (now - last) / 1000) : 1 / 60, began = performance.now(); last = now;
    if (mirror) reflect();
    step(dt); hear(); draw();
    cost += (performance.now() - began - cost) * 0.06;
    if (++frames > 70 && cost > 17 && most > 45000) { most *= 0.62; frames = 0; fit(); }   // too slow? Bigger dots.
  }
  // Held still, she still answers. Each nudge is a moment of her life.
  const nudge = (seconds = 0) => { if (!held || !w) return; for (let t = 0; t < seconds; t += 1 / 60) step(1 / 60); state()[7] = 0; hear(); draw(); };

  /* ---- sound. Quiet until you touch her, or tap the key. */
  let ears = null, audio = null, noisy = false, chosen = false;
  function note(f, long, vol, to = f * 1.7) {
    if (!noisy || !audio) return;
    const o = audio.createOscillator(), v = audio.createGain(), n = audio.currentTime;
    o.frequency.setValueAtTime(f, n); o.frequency.exponentialRampToValueAtTime(to, n + long);
    v.gain.setValueAtTime(0, n); v.gain.linearRampToValueAtTime(ears ? vol * 0.3 : vol, n + 0.01); v.gain.exponentialRampToValueAtTime(0.001, n + long);
    o.connect(v).connect(audio.destination); o.start(); o.stop(n + long);
  }
  const buzz = (n) => { if (!tile && navigator.userActivation?.hasBeenActive) try { navigator.vibrate?.(n); } catch {} };
  const saw = (words) => { const told = document.getElementById('told'); if (told) told.textContent = words; };
  function hear() {
    const s = state(), [land, pop, stare, melt, open, poke, snap] = s.subarray(DID, DID + 7);
    if (!(land || pop || stare || melt || open || poke || snap)) return;
    s.fill(0, DID, DID + 7);
    if (land) { note(260 + Math.random() * 260, 0.16, 0.2); buzz(6); }
    if (pop) { note(700 + Math.random() * 500, 0.12, 0.2); buzz(12); }
    if (stare) { note(70, 1.6, 0.3); buzz([20, 60, 20]); }
    if (melt) note(120, 0.9, 0.25, 620);
    if (open) { note(330, 0.5, 0.3, 90); buzz(30); }
    if (poke) { note(190, 0.2, 0.3, 90); buzz(18); }
    if (snap) { note(140, 0.35, 0.25, 420); buzz(10); }
  }

  /* ---- you */
  const spot = (ev) => { const b = canvas.getBoundingClientRect(); x = (ev.clientX - b.left) / b.width * w; y = (ev.clientY - b.top) / b.height * h; };
  // Is there something to grab here? If not, a finger on the page just scrolls it.
  const something = () => { const s = state(), size = s[20]; if (Math.hypot((x - s[21]) / 1.15, (y - s[22]) * 1.7) < size) return true; for (let i = 0; i < s[25]; i++) if (Math.hypot(s[96 + i * 10] - x, s[97 + i * 10] - y) < s[100 + i * 10] * 1.4) return true; return false; };
  addEventListener('pointermove', (ev) => { if (at === 2 && !up && !ev.isPrimary) return; spot(ev); if (at !== 2) at = 1; if (held) nudge(1 / 30); }, { passive: true });
  document.addEventListener('pointerleave', () => { if (at === 1) at = 0; });
  if (!tile) {
    canvas.addEventListener('touchstart', (ev) => { const t = ev.touches[0]; spot(t); if (something()) ev.preventDefault(); }, { passive: false });
    canvas.addEventListener('pointerdown', (ev) => { if (!ev.isPrimary || ev.button) return; spot(ev); at = 2; up = false; finger = ev.pointerType !== 'mouse'; if (something()) try { canvas.setPointerCapture(ev.pointerId); } catch {} if (held) nudge(1 / 30); });
    const lift = (ev) => { if (at === 2 && ev.isPrimary) { up = true; if (held) nudge(0.6); } };
    addEventListener('pointerup', lift); addEventListener('pointercancel', lift);
    // Whichever way the phone leans is down.
    const lean = (ev) => { if (ev.gamma == null) return; const g = ev.gamma * Math.PI / 180, b = ev.beta * Math.PI / 180, turn = (screen.orientation?.angle ?? 0) * Math.PI / 180, dx = Math.sin(g) * Math.cos(b) * 1.4, dy = Math.sin(b), c = Math.cos(turn), s = Math.sin(turn); down = { x: dx * c + dy * s, y: dy * c - dx * s }; if (Math.hypot(down.x, down.y) < 0.35) down.y = 0.6; };
    const jolt = (ev) => { const a = ev.acceleration; if (a && a.x != null && Math.hypot(a.x, a.y, a.z) > 13) { e.bawl_shake(her, STATE); } };
    const feel = () => { addEventListener('deviceorientation', lean); addEventListener('devicemotion', jolt); };

    const on = (id, does) => document.getElementById(id).addEventListener('click', does), set = (id, v) => document.getElementById(id).setAttribute('aria-pressed', v);
    on('cry', () => { e.bawl_cry(her, STATE); saw('You monster.'); nudge(1.6); });
    on('shake', () => { e.bawl_shake(her, STATE); saw('Now she’s dizzy.'); nudge(0.25); });

    // Your face in her pupil. The picture is made into dots right here. It isn't saved and it doesn't go anywhere.
    let film = null, asking = false;
    const small = document.createElement('canvas'), sx = small.getContext('2d', { willReadFrequently: true }); small.width = small.height = FACE;
    var reflect = () => {
      const k = Math.min(film.videoWidth, film.videoHeight); if (!k) return;
      sx.drawImage(film, (film.videoWidth - k) / 2, (film.videoHeight - k) / 2, k, k, 0, 0, FACE, FACE);
      const p = sx.getImageData(0, 0, FACE, FACE).data, f = new Uint8Array(e.memory.buffer, face, FACE * FACE);
      for (let i = 0; i < f.length; i++) f[i] = p[i * 4] * 0.3 + p[i * 4 + 1] * 0.59 + p[i * 4 + 2] * 0.11;
    };
    const shutEye = () => { mirror?.getTracks().forEach((t) => t.stop()); mirror = null; set('mirror', false); if (held) draw(); };
    on('mirror', async () => {
      if (mirror) { shutEye(); saw('Camera’s off.'); return; }
      if (asking) return; asking = true;
      try {
        const got = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 320 } } });
        film = document.createElement('video'); film.srcObject = got; film.muted = film.playsInline = true; await film.play();
        mirror = got; set('mirror', true); saw('That’s you in there. It stays on your screen.');
        got.getVideoTracks()[0].addEventListener('ended', shutEye);
        if (held) { reflect(); draw(); }
      } catch (why) { saw(why?.name === 'NotFoundError' ? 'I can’t find a camera.' : 'The camera’s blocked here, so she can’t see you.'); }
      asking = false;
    });

    // Scream. It only measures how loud, nothing is recorded.
    let timer = 0;
    const noise = (v) => { noisy = v; if (v) wakeAudio(); set('sound', v); };
    const wakeAudio = () => { audio ??= new (window.AudioContext || window.webkitAudioContext)(); return audio.resume(); };
    const deaf = () => { ears?.getTracks().forEach((t) => t.stop()); ears = null; clearInterval(timer); loud = 0; document.getElementById('scream').style.removeProperty('--loud'); set('scream', false); };
    on('scream', async () => {
      if (ears) { deaf(); saw('Microphone’s off.'); return; }
      if (asking) return; asking = true;
      try {
        wakeAudio();
        // Left alone, phones and computers clean up a microphone by removing exactly this kind of noise.
        ears = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
        const a = audio.createAnalyser(), d = new Float32Array(a.fftSize = 1024); audio.createMediaStreamSource(ears).connect(a);
        // Every microphone hears differently, so it learns what quiet is in your room, and a scream is anything well above that.
        let quiet = 0.01, first = true;
        timer = setInterval(() => {
          a.getFloatTimeDomainData(d); let m = 0; for (const v of d) m += v * v; const now = Math.sqrt(m / d.length);
          if (first && now > 0) { quiet = Math.min(0.02, now); first = false; }
          quiet += (Math.min(now, 0.03) - quiet) * (now < quiet ? 0.2 : 0.0015);
          const over = Math.log2(Math.max(now, 1e-5) / Math.max(quiet, 0.003));   // how many times louder, in doublings
          const goal = Math.max(0, Math.min(1, (over - 1.8) / 2.4)); loud += (goal - loud) * (goal > loud ? 0.7 : 0.25);
          document.getElementById('scream').style.setProperty('--loud', loud.toFixed(2));
        }, 40);
        set('scream', true); saw('Go on then. Yell.');
      } catch (why) { saw(why?.name === 'NotFoundError' ? 'I can’t find a microphone.' : 'The microphone’s blocked here, so she can’t hear you.'); }
      asking = false;
    });
    on('sound', () => { chosen = true; noise(!noisy); saw(noisy ? 'Sound’s on.' : 'Sound’s off.'); note(300, 0.2, 0.25); });
    // Browsers only allow sound after a real touch, and it counts once the finger lifts.
    canvas.addEventListener('click', () => { if (!chosen && !noisy && something()) noise(true); });
    canvas.addEventListener('pointerup', () => { if (!chosen && !noisy && something()) noise(true); });

    const hold = document.getElementById('hold'), says = () => { hold.dataset.held = held; hold.querySelector('span').textContent = held ? 'Play' : 'Hold'; };
    hold.addEventListener('click', () => { held = !held; says(); wake(); }); says();
    // iPhones ask before they'll share which way they're leaning. Everyone else just tells us.
    let leans = false; addEventListener('deviceorientation', (ev) => { leans ||= ev.gamma != null; }); feel();
    const key = document.getElementById('tilt');
    if (window.DeviceOrientationEvent?.requestPermission && matchMedia('(pointer: coarse)').matches) setTimeout(() => { key.hidden = leans; }, 1200);
    on('tilt', async () => { try { const ok = await DeviceOrientationEvent.requestPermission(); await DeviceMotionEvent.requestPermission?.(); if (ok === 'granted') { key.hidden = true; saw('Tip the phone.'); } else saw('No tilting, then.'); } catch { saw('No tilting, then.'); } });

    const title = document.title;
    document.addEventListener('visibilitychange', () => { document.title = document.hidden ? 'I still C U' : title; if (document.hidden) { if (mirror) shutEye(); if (ears) deaf(); } });
    addEventListener('pagehide', () => { if (mirror) shutEye(); if (ears) deaf(); });
  }

  new IntersectionObserver(([v]) => { seen = v.isIntersecting; wake(); }).observe(stage);
  document.addEventListener('visibilitychange', wake);
  let settle = 0;
  new ResizeObserver(() => { clearTimeout(settle); settle = setTimeout(() => { if (w && fit()) { if (held) nudge(); else draw(); } }, 150); }).observe(stage);
  fit();
  // Don't open on an empty floor.
  for (let i = 0; i < (held ? 1100 : 420); i++) step(1 / 60);
  state().fill(0, DID, DID + 7);
  if (held) nudge(); else draw();
  stage.classList.add('running'); wake();
}
