// Runs the Blood engine (engine/logx.wasm): a small pool of liquid, and the sand pattern.
// Without it the page still draws, but the liquid holds still.

export async function loadEngine(url = new URL('../engine/logx.wasm', import.meta.url)) {
  let e;
  try {
    const bytes = await (await fetch(url)).arrayBuffer();
    e = (await WebAssembly.instantiate(bytes, {})).instance.exports;
    e.__wasm_call_ctors?.();
  } catch (why) {
    console.info('Blood engine unavailable:', why.message);
    return null;
  }
  const PLANES = 7, SIDE = 64;
  let dots = 0; // the evenly scattered pattern, kept in Blood's memory for silt
  const room = (bytes) => {
    const at = e.blood_alloc(bytes, 16) >>> 0;
    if (!at) throw new Error('out of memory');
    new Uint8Array(e.memory.buffer, at, bytes).fill(0);
    return at;
  };
  const view = (T, at, n) => new T(e.memory.buffer, at, n); // made fresh: memory can grow
  return {
    // side * side bytes. Lower numbers switch on first, evenly spread.
    sand(side) {
      const n = side * side, out = room(n), work = room(n * 8);
      e.logx_sand(out, n, work, n * 2, side);
      const dots = view(Uint8Array, out, n).slice();
      e.blood_free(out, n); e.blood_free(work, n * 8);
      return dots;
    },
    pool(w, h) {
      const n = w * h, state = room(n * PLANES * 4), out = room(n * 16);
      return {
        w, h, out,
        stir: (x, y, fx, fy, size) => e.logx_stir(state, n * PLANES, w, h, x, y, fx, fy, size),
        flow(dt, home) { e.logx_flow(state, n * PLANES, out, n * 4, w, h, dt, home); return view(Float32Array, out, n * 4); },
        free() { e.blood_free(state, n * PLANES * 4); e.blood_free(out, n * 16); },
      };
    },
    // Sand for a picture of w * h grains. See engine/silt.blood.
    silt(w, h) {
      if (!dots) { const work = room(SIDE * SIDE * 8); dots = room(SIDE * SIDE); e.logx_sand(dots, SIDE * SIDE, work, SIDE * SIDE * 2, SIDE); e.blood_free(work, SIDE * SIDE * 8); }
      const n = w * h, picture = room(n * 4), lit = [room(n), room(n)], spill = room((w + 2) * 24), still = room(16);
      let turn = 0;
      return {
        w, h,
        picture: () => view(Uint8Array, picture, n * 4),
        // Turns the picture into sand, in place. pool is the liquid it floats in, or null.
        sift(x, { pool = null, melt = 1, dt = 0.016, classic = 0, tones = 4 } = {}) {
          turn ^= 1;
          e.logx_silt(picture, n * 4, lit[turn ^ 1], n, lit[turn], n, spill, (w + 2) * 6, dots, SIDE * SIDE, pool ? pool.out : still, pool ? pool.w * pool.h * 4 : 4, w, h, pool ? pool.w : 0, pool ? pool.h : 0, x, melt, dt, classic, tones);
          return new ImageData(view(Uint8ClampedArray, picture, n * 4).slice(), w, h);
        },
        free() { e.blood_free(picture, n * 4); lit.forEach((p) => e.blood_free(p, n)); e.blood_free(spill, (w + 2) * 24); e.blood_free(still, 16); },
      };
    },
  };
}
