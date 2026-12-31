// The Labs shelf. Pick a kind and the rest melts away. The choice sits in the address, so it can be shared, and Back works.
import { KINDS } from '../js/kinds.js';
import { hang } from '../js/menu.js';

const shelf = document.querySelector('.shelf'), things = [...shelf.querySelectorAll('li[data-kind]')], keys = document.getElementById('kinds'), count = document.getElementById('count');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const chosen = () => KINDS.find(([id]) => `#${id}` === location.hash) ?? KINDS[0];

const links = KINDS.map(([id, name]) => {
  const a = keys.appendChild(document.createElement('a'));
  a.href = `#${id}`; a.textContent = name;
  return a;
});
const mark = keys.appendChild(document.createElement('span')); mark.className = 'mark-under';
const glass = hang(mark, { hangs: 40, room: 13, rim: 5 });

function under() {
  const a = links[KINDS.indexOf(chosen())];
  Object.assign(mark.style, { left: `${a.offsetLeft}px`, top: `${a.offsetTop + a.offsetHeight - 6}px`, width: `${a.offsetWidth}px` });
}
function sort(told) {
  const [id, name, what] = chosen();
  links.forEach((a, i) => { if (KINDS[i][0] === id) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
  for (const li of things) li.hidden = id !== 'all' && li.dataset.kind !== id;
  const n = things.filter((li) => !li.hidden).length;
  document.getElementById('means').textContent = id === 'all' ? 'Where I try things. They melt, mostly.' : `${what}.`;
  if (told) count.textContent = `${name}: ${n} ${n === 1 ? 'thing' : 'things'}`;
  under();
}
sort(false);
glass.then((g) => g?.set(1));
addEventListener('hashchange', () => {
  if (calm.matches || !document.startViewTransition) return sort(true);
  document.documentElement.classList.add('sorting');
  document.startViewTransition(() => sort(true)).finished.finally(() => document.documentElement.classList.remove('sorting'));
});
new ResizeObserver(under).observe(keys);
document.fonts.ready.then(under);
