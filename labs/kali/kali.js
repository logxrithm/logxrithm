// Kali. Drag the slider and each photo dissolves into the next, one dot at a time.
// On the Labs shelf there's no slider, so she works her way from print to patina by herself.
// Every photo is 960 x 1200, with the subject at about the same size and height.

const stages = [
  { name: 'Printed', photo: '../../images/figure-1-printed.jpg', says: 'Fresh off the printer, still wearing its supports.' },
  { name: 'Cleaned', photo: '../../images/figure-2-cleaned.jpg', says: 'Supports off. All six arms made it.' },
  { name: 'Copper', photo: '../../images/figure-3-copper.jpg', says: 'Real copper, photographed outside at night.' },
  { name: 'Patina', photo: '../../images/figure-4-patina.jpg', says: 'Salt, vinegar and one night. This is where she is today.' },
  { name: 'Goal', photo: '../../images/figure-goal-not-real.jpg', says: 'The plan: a quartz crystal in every hand. This picture is a rendition, not a photo.', goal: true },
];
const DOT = 2, W = 960 / DOT, H = 1200 / DOT;

const box = document.getElementById('kali'), tile = !box.querySelector('input'), spare = document.createElement('div');
if (tile) spare.innerHTML = '<input type="range" min="0" max="4" step="0.01" value="3"><output></output><div class="steps"></div><i class="tag"></i>';
const find = (what) => box.querySelector(what) ?? spare.querySelector(what);
const canvas = find('canvas'), slider = find('input'), says = find('output'), steps = find('.steps'), tag = find('.tag');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const show = canvas.getContext('2d');

// When each dot turns over: from the bottom up, as if the piece were being dipped, broken up by a Bayer grid.
const bayer = (x, y) => { let v = 0; for (let b = 0; b < 3; b++) { const p = (x >> b) & 1, q = (y >> b) & 1; v = v * 4 + ((p ^ q) * 2 + q); } return (v + 0.5) / 64; };
const turn = new Float32Array(W * H);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) turn[y * W + x] = (1 - y / H) * 0.6 + bayer(x, y) * 0.4;

const mask = document.createElement('canvas'); mask.width = W; mask.height = H;
const maskPen = mask.getContext('2d'), dots = maskPen.createImageData(W, H), alpha = new Uint32Array(dots.data.buffer);
const layer = document.createElement('canvas'); layer.width = canvas.width; layer.height = canvas.height;
const pen = layer.getContext('2d');

let pictures = [], glide = 0;

function draw() {
  const at = +slider.value, from = Math.min(Math.floor(at), stages.length - 1), part = at - from;
  const near = stages[Math.round(at)];
  says.textContent = near.says;
  slider.setAttribute('aria-valuetext', near.name);
  // The label shows as soon as any of the goal picture does.
  tag.hidden = !(stages[from].goal || (part > 0 && stages[from + 1].goal));
  [...steps.children].forEach((b, i) => b.setAttribute('aria-pressed', i === Math.round(at)));
  if (!pictures.length) return;
  show.drawImage(pictures[from], 0, 0, canvas.width, canvas.height);
  if (!part) return;
  for (let i = 0; i < alpha.length; i++) alpha[i] = turn[i] < part ? 0xffffffff : 0;
  maskPen.putImageData(dots, 0, 0);
  pen.globalCompositeOperation = 'copy'; pen.imageSmoothingEnabled = false;
  pen.drawImage(mask, 0, 0, layer.width, layer.height);
  pen.globalCompositeOperation = 'source-in';
  pen.drawImage(pictures[from + 1], 0, 0, layer.width, layer.height);
  show.drawImage(layer, 0, 0);
}

function go(to) {
  cancelAnimationFrame(glide);
  const start = +slider.value, began = performance.now(), time = calm.matches ? 0 : 500 + 350 * Math.abs(to - start);
  const tick = (now) => {
    const t = time ? Math.min(1, Math.max(0, (now - began) / time)) : 1;
    slider.value = t === 1 ? to : start + (to - start) * t * t * (3 - 2 * t);
    draw();
    if (t < 1) glide = requestAnimationFrame(tick);
  };
  tick(began);
}

stages.forEach((s, i) => {
  const b = steps.appendChild(document.createElement('button'));
  b.type = 'button'; b.textContent = s.name;
  b.addEventListener('click', () => go(i));
});
slider.max = stages.length - 1;
slider.addEventListener('input', () => { cancelAnimationFrame(glide); draw(); });
draw();

// Photos load when the section gets close. The clip plays only while it's on screen.
new IntersectionObserver((seen, eye) => {
  if (!seen.some((e) => e.isIntersecting)) return;
  eye.disconnect();
  Promise.all(stages.map(async (s) => { const p = new Image(); p.src = new URL(s.photo, import.meta.url); await p.decode(); return p; }))
    .then((all) => { pictures = all; canvas.hidden = false; draw(); if (tile) wander(); })
    .catch(() => { if (!tile) find('.bench-controls').hidden = true; tag.hidden = true; });
}, { rootMargin: '800px' }).observe(box);

// Print, copper, patina, and round again. The goal isn't real yet, so it stays off the shelf.
function wander() {
  let there = false, at = 3;
  new IntersectionObserver(([v]) => { there = v.isIntersecting; }).observe(box);
  if (!calm.matches) setInterval(() => {
    if (!there || document.hidden) return;
    go(at = at === 3 ? 0 : at + 1);   // then she rewinds
  }, 2600);
}

const clip = box.querySelector('video');
if (clip) {
  let paused = false, ours = false;
  clip.addEventListener('pause', () => { if (!ours) paused = true; ours = false; });
  clip.addEventListener('play', () => { paused = false; });
  new IntersectionObserver(([e]) => {
    if (e.isIntersecting) { if (!calm.matches && !paused) clip.play().catch(() => {}); }
    else if (!clip.paused) { ours = true; clip.pause(); }
  }, { threshold: 0.4 }).observe(clip);
}
