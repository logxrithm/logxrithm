// Thoughts, driving past. Some fall apart on the way. Tap one in time and it finishes.
// Add your own: the part people see going by, then the whole thing.
// The ones marked 'gold' are about my wife. They shine, and they never fall apart on the way.
const thoughts = [
  ['what if it was made of', 'what if it was made of copper'],
  ['why did I walk in here', 'why did I walk in here, never mind'],
  ['there was something about', 'there was something about light and sand'],
  ['show my wife', 'show my wife first, always', 'gold'],
  ['one more test print', 'one more test print, then sleep'],
  ['wait, that could be an app', 'wait, that could be an app, write it down'],
  ['where did I put the', 'where did I put the crystals'],
  ['it needs more', 'it needs more noise'],
  ['what color would that', 'what color would that sound be'],
  ['seventeen years and', 'seventeen years and still my favorite person', 'gold'],
  ['I was about to', 'I was about to say something'],
  ['start again from', 'start again from the middle'],
  ['if it melts a little it might', 'if it melts a little it might look better'],
  ['no, go back to', 'no, go back to the first one'],
  ['ask my wife', 'ask my wife, she already knows', 'gold'],
];
const SPEEDS = [110, 64, 150, 84]; // pixels a second, one per lane

const road = document.getElementById('road');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const lanes = SPEEDS.map((speed) => ({ speed, el: road.appendChild(Object.assign(document.createElement('div'), { className: 'lane' })), cars: [], gap: 0 }));
let next = 0, width = 0, before = 0, seen = false, running = false;

function send(lane, x) {
  const driving = lanes.flatMap((l) => l.cars.map((c) => c.start));
  while (driving.includes(thoughts[next % thoughts.length][0]) && driving.length < thoughts.length) next++;
  const [start, whole, gold] = thoughts[next++ % thoughts.length];
  const el = document.createElement('button');
  el.type = 'button'; el.textContent = start; if (gold) el.classList.add('gold');
  lane.el.append(el);
  // About half never make it across.
  const car = { el, start, x, long: el.offsetWidth, lost: !gold && Math.random() < 0.5 ? width * (0.1 + Math.random() * 0.45) : -1e4, gone: 0, hold: 0 };
  el.addEventListener('click', () => {
    el.textContent = whole; el.classList.add('caught'); el.style.removeProperty('--dot');
    car.long = el.offsetWidth; car.gone = 0; car.lost = -1e4; car.hold = 3.5;
    car.x = Math.max(12, Math.min(car.x, width - car.long - 12)); // pull over, all of it in view
    place(car);
    // Anything it would have parked on top of takes the exit.
    lane.cars = lane.cars.filter((c) => { const clear = c === car || c.x > car.x + car.long || c.x + c.long < car.x; if (!clear) c.el.remove(); return clear; });
  });
  lane.cars.push(car); lane.gap = 60 + Math.random() * 240;
  place(car);
}
const place = (car) => { car.el.style.transform = `translateX(${car.x}px)`; };

function drive(dt) {
  for (const lane of lanes) {
    const stopped = lane.cars.some((c) => c.hold > 0 || c.el.matches(':focus-visible'));
    for (const car of lane.cars) if (car.hold > 0) car.hold -= dt;
    if (stopped) continue; // one catch holds up the whole lane
    for (const car of lane.cars) {
      car.x -= lane.speed * dt;
      if (car.x < car.lost) { car.gone += dt * 1.6; car.el.style.setProperty('--dot', `${Math.max(0, 3 * (1 - car.gone))}px`); }
      place(car);
    }
    lane.cars = lane.cars.filter((c) => { const keep = c.gone < 1 && c.x + c.long > 0; if (!keep) c.el.remove(); return keep; });
    const last = lane.cars.at(-1);
    if (!last || last.x + last.long + lane.gap < width) send(lane, width);
  }
}
const parked = () => calm.matches || document.documentElement.dataset.still === 'yes';
function tick(now) {
  running = seen && !parked() && !document.hidden;
  if (!running) return;
  drive(Math.min(0.05, (now - before) / 1000));
  before = now;
  requestAnimationFrame(tick);
}
function start() { if (!running && seen && !parked()) { running = true; before = performance.now(); requestAnimationFrame(tick); } }

document.fonts.ready.then(() => {
  new ResizeObserver(() => { width = road.clientWidth; }).observe(road);
  width = road.clientWidth;
  for (let i = 0; i < 260; i++) drive(0.05); // open with traffic already on the road
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; start(); }).observe(road);
  new MutationObserver(start).observe(document.documentElement, { attributeFilter: ['data-still'] });
  calm.addEventListener('change', start);
  document.addEventListener('visibilitychange', start);
});
