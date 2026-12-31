// Makes every cursor we've tried, a + and an x of each, in saved/. Run: node make.mjs
// With a folder after it, makes PD-1's + and hand there instead, one pair for each cartridge: node make.mjs ../../pd/site/site/cursor
import fs from 'fs'; import zlib from 'zlib';
const e = (await WebAssembly.instantiate(fs.readFileSync(new URL('cursor.wasm', import.meta.url)), {})).instance.exports; e.__wasm_call_ctors?.();
const room = (b) => { const a = e.blood_alloc(b, 16) >>> 0; new Uint8Array(e.memory.buffer, a, b).fill(0); return a; };
const dots = room(4096), crowd = room(32768), SIDE = 32;   // any bigger and browsers drop it near the edge of the window
 e.bridge_sand(dots, 4096, crowd, 8192, 64);
const crc = (b) => zlib.crc32(b) >>> 0;
const chunk = (t, d) => { const b = Buffer.concat([Buffer.from(t), d]), o = Buffer.alloc(b.length + 8); o.writeUInt32BE(d.length); b.copy(o, 4); o.writeUInt32BE(crc(b), b.length + 4); return o; };
const png = (px, n, by) => { const N = n * by, raw = Buffer.alloc((N * 4 + 1) * N); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) px.copy(raw, y * (N * 4 + 1) + 1 + x * 4, ((y / by | 0) * n + (x / by | 0)) * 4, ((y / by | 0) * n + (x / by | 0)) * 4 + 4); const h = Buffer.alloc(13); h.writeUInt32BE(N, 0); h.writeUInt32BE(N, 4); h[8] = 8; h[9] = 6; return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', h), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]); };
const out = process.argv[2];
if (out) {
  // Accent, light and outline for each cartridge, from the colors in site.css.
  const CARTS = { STD: [0xff5a1f, 0xffd9b8, 0x1a0b04], ZIN: [0xd3331f, 0xffffff, 0x121212], HND: [0x9c2a6a, 0xeceed9, 0x1d2116], SIG: [0x1fd1c1, 0xd8fffb, 0x032220], TRM: [0x33ff66, 0xe2ffe9, 0x031a08], RSO: [0xd6146f, 0xffe3ee, 0x2a1420], H16: [0x4a3aa8, 0xd9d2ff, 0x1d1650] };
  fs.mkdirSync(out, { recursive: true });
  const bolts = process.argv[3] === 'bolts';   // the ones it had before
  for (const [cart, [ink, light, dark]] of Object.entries(CARTS)) for (const hand of [0, 1]) {
    const n = SIDE * SIDE * 4, p = room(n);
    if (bolts) e.cursor_bolt(p, n, SIDE, hand, 6, ink, light, dark);
    else { if (hand) e.cursor_hand(p, n, dots, 4096, SIDE, 5, 2); else e.cursor_hair(p, n, dots, 4096, SIDE, 0, 13, 2, 0); e.cursor_cartridge(p, n, SIDE, ink, light, dark); }
    const px = Buffer.from(new Uint8Array(e.memory.buffer, p, n));
    for (const x of [1, 2]) fs.writeFileSync(`${out}/${cart}${hand ? '-hand' : ''}${x === 2 ? '-2x' : ''}.png`, png(px, SIDE, x));
  }
} else {
  // Saved: the rainbow + and x. Then the black ones: glass, hairline and tips.
  const put = (name, turned, does) => { const p = room(SIDE * SIDE * 4); does(p); const px = Buffer.from(new Uint8Array(e.memory.buffer, p, SIDE * SIDE * 4)); fs.mkdirSync(new URL('saved/', import.meta.url), { recursive: true }); for (const x of [1, 2]) fs.writeFileSync(new URL(`saved/${name}-${turned ? 'x' : 'plus'}${x === 2 ? '-2x' : ''}.png`, import.meta.url), png(px, SIDE, x)); };
  for (const t of [0, 1]) {
    put('rainbow', t, (p) => e.cursor_draw(p, SIDE * SIDE * 4, dots, 4096, SIDE, t, t ? 18.2 : 16, t ? 3.3 : 3));
    put('glass', t, (p) => e.cursor_hair(p, SIDE * SIDE * 4, dots, 4096, SIDE, t, t ? 15 : 13, t ? 3.6 : 4, 0));
    put('hairline', t, (p) => e.cursor_hair(p, SIDE * SIDE * 4, dots, 4096, SIDE, t, t ? 15 : 13, 2, 0));
    put('tips', t, (p) => e.cursor_hair(p, SIDE * SIDE * 4, dots, 4096, SIDE, t, t ? 15 : 13, 2, 1));
  }
  // In use on the site: the hairline + and its hand.
  for (const [name, does] of [['plus', (p) => e.cursor_hair(p, SIDE * SIDE * 4, dots, 4096, SIDE, 0, 13, 2, 0)], ['hand', (p) => e.cursor_hand(p, SIDE * SIDE * 4, dots, 4096, SIDE, 5, 2)]]) {
    const p = room(SIDE * SIDE * 4); does(p); const px = Buffer.from(new Uint8Array(e.memory.buffer, p, SIDE * SIDE * 4));
    for (const x of [1, 2]) fs.writeFileSync(new URL(`${name}${x === 2 ? '-2x' : ''}.png`, import.meta.url), png(px, SIDE, x));
  }
}
