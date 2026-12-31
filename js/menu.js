// The Labs menu. The word itself is a plain link to everything. The key beside it pours out a panel to pick from.
// The glass is Blood: `curtain` in bridge/bridge.blood. Without it, it's a plain black panel and works the same.
import { blood } from './bridge/bridge.js';
import { KINDS } from './kinds.js';

const calm = matchMedia('(prefers-reduced-motion: reduce)'), DOT = 2, HANG = 76, LOOK = 2;   // LOOK: 0 glow, 1 pearl, 2 prism

// Liquid glass behind `box`, dripping `hangs` pixels below it. A plain strip, or, with `from` (the word it comes out of),
// a pool that pours from there and bulges `out` pixels past the box on both sides.
export async function hang(box, { hangs = HANG, room = 21, rim = 7, from = null, out = 0, look = LOOK } = {}) {
  const engine = await blood;
  if (!engine) return null;
  const canvas = document.createElement('canvas');
  canvas.className = 'curtain'; canvas.setAttribute('aria-hidden', 'true');
  box.prepend(canvas);
  const seed = 1 + (Math.random() * 999 | 0), began = performance.now() - Math.random() * 9000;
  let open = 0, goal = 0, last = 0, asked = 0, then = null;
  const draw = (now) => {
    const dpr = devicePixelRatio || 1, px = Math.max(1, Math.round(DOT * dpr)) / dpr, w = Math.max(8, Math.round((box.clientWidth + out * 2) / px)), reach = box.clientHeight / px, h = Math.ceil(reach + hangs / px);
    if (w < 9) return;
    canvas.style.left = `${-out}px`; canvas.style.width = `${w * px}px`; canvas.style.height = `${h * px}px`;
    const time = (now - began) / 1000;
    if (from) {
      const word = from.getBoundingClientRect(), b = canvas.getBoundingClientRect(), wide = (word.width + 10) / px;
      const neck = Math.max(wide / 2 + 3, Math.min(w - wide / 2 - 3, (word.left + word.width / 2 - b.left) / px));
      engine.paint(canvas, w, h, (e, at, n, dots) => e.bridge_pool(at, n, dots, 4096, w, h, reach, 26 / px, neck, wide, open, time, seed, room, 9, rim, 0x0a0a0c, look));
    } else engine.paint(canvas, w, h, (e, at, n, dots) => e.bridge_curtain(at, n, dots, 4096, w, h, reach, open, time, seed, room, 0, rim, 0, 0x0a0a0c, 0xffffff, look));
  };
  const tick = (now) => {
    asked = 0;
    const dt = last ? Math.min(50, now - last) : 16; last = now;
    open = calm.matches ? goal : goal > open ? Math.min(goal, open + dt / 420) : Math.max(goal, open - dt / 240);   // once it's there, it stays there
    box.style.setProperty('--open', open);
    draw(now);
    if (open === goal && then) { then(); then = null; }
    if ((goal || open) && !calm.matches && !document.hidden) asked = requestAnimationFrame(tick);
  };
  document.addEventListener('visibilitychange', () => { if (!document.hidden && goal && !asked) { last = 0; asked = requestAnimationFrame(tick); } });
  return {
    redraw: () => draw(performance.now()),
    // The first frame is drawn right away, so nothing flashes.
    set(to, after) { goal = to; then = after; if (!asked) { last = 0; tick(performance.now()); } },
  };
}

for (const link of document.querySelectorAll('a[data-labs]')) {
  const wrap = document.createElement('span'); wrap.className = 'labs-menu';
  link.replaceWith(wrap);
  wrap.innerHTML = '<button type="button" aria-expanded="false" aria-controls="labs-panel" aria-label="Choose what to see in Labs"><svg viewBox="0 0 11 13" aria-hidden="true"><path d="M1 1h9v2H9v1H8v5H7v1H5V6H4V5H3V4H2V3H1zM5 11h2v2H5z"/></svg></button><div class="labs-panel" id="labs-panel" hidden><ul></ul></div>';
  wrap.prepend(link);
  const key = wrap.querySelector('button'), panel = wrap.querySelector('div'), list = panel.querySelector('ul');
  for (const [id, name, what] of KINDS) {
    const a = list.appendChild(document.createElement('li')).appendChild(document.createElement('a'));
    a.href = `${link.getAttribute('href').replace(/#.*/, '')}#${id}`; a.innerHTML = `<b>${name}</b><span>${what}</span>`;
  }
  let glass, up = false, wait = 0, hovered = 0;
  const place = () => { panel.style.left = '0'; const b = panel.getBoundingClientRect(), over = b.right - (document.documentElement.clientWidth - 14); panel.style.left = `${Math.min(0, Math.max(-over, 14 - b.left))}px`; };
  async function show(to, focus) {
    clearTimeout(wait);
    if (to === up) return;
    up = to; key.setAttribute('aria-expanded', up);
    if (up) {
      panel.hidden = false; place();
      if (glass === undefined) { glass = hang(panel, { from: wrap, out: 12, room: 24, hangs: 88, rim: 10 }); glass = await glass; panel.classList.toggle('glass', !!glass); }
      else glass = await glass;
      if (up) glass?.set(1);
    } else {
      if (focus) key.focus();
      glass = await glass;
      if (glass && !up) glass.set(0, () => { panel.hidden = !up; }); else panel.hidden = !up;
    }
  }
  key.addEventListener('click', () => { if (performance.now() - hovered > 450) show(!up); });
  // A mouse resting on it is enough. Touch and keyboard use the key.
  wrap.addEventListener('pointerenter', (ev) => { if (ev.pointerType === 'mouse') { clearTimeout(wait); wait = setTimeout(() => { if (!up) { hovered = performance.now(); show(true); } }, 130); } });
  wrap.addEventListener('pointerleave', (ev) => { if (ev.pointerType === 'mouse') { clearTimeout(wait); wait = setTimeout(() => { if (!wrap.contains(document.activeElement) || document.activeElement === key) show(false); }, 320); } });
  wrap.addEventListener('focusout', (ev) => { if (ev.relatedTarget && !wrap.contains(ev.relatedTarget)) show(false); });
  addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && up) show(false, wrap.contains(document.activeElement)); });
  document.addEventListener('pointerdown', (ev) => { if (!wrap.contains(ev.target)) show(false); });
  list.addEventListener('click', () => show(false));
  addEventListener('resize', () => { if (up) place(); });
}
