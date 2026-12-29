// Your projects, in the order they appear. This is the only file to edit when you add one.
//
//   title        what it's called
//   kind         Software, Digital media, or 3D printing
//   text         one or two plain sentences
//   link         where it lives, or leave it out
//   image        a file in the images folder, such as 'images/mask.jpg', or leave it out for a glass shape
//   alt          what the picture shows, for people who can't see it
//   shape        0 to 13, to keep one glass shape instead of a new one each visit
//   placeholder  delete this line once the project is real

const projects = [
  {
    title: 'PocketDither PD-1',
    kind: 'Software',
    text: 'A pretend handheld that turns photos into dots. 33 dithering styles, seven cartridges, and it works with the Wi-Fi off.',
  },
  { title: 'Next app', kind: 'Software', text: 'What it does, who it helps, and the one thing it does better than anything else.', placeholder: true },
  { title: 'TouchDesigner piece', kind: 'Digital media', text: 'What it reacts to, and what it was like to stand in front of it.', placeholder: true },
  { title: 'Design or motion piece', kind: 'Digital media', text: 'The idea, the tools, and what changed along the way.', placeholder: true },
  {
    title: 'Kali',
    kind: '3D printing',
    text: 'Milan Design Studio\'s model, my print, with copper and patina on top. Not finished: the crystals come next.',
    link: '#piece',
    image: 'images/figure-4-patina.jpg',
    alt: 'The Kali statue held in a hand, brown copper with blue-green patina in the creases.',
  },
  { title: 'Printed object', kind: '3D printing', text: 'What it is, what it is made of, and how many tries it took.', placeholder: true },
];

const list = document.getElementById('projects');
const add = (parent, tag, text, cls) => {
  const el = document.createElement(tag);
  if (text) el.textContent = text;
  if (cls) el.className = cls;
  return parent.appendChild(el);
};
// Projects without a picture get a glass shape, dealt fresh on every visit.
const deck = Array.from({ length: 13 }, (_, i) => i + 1);
for (let i = deck.length; i--;) { const j = Math.floor(Math.random() * (i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]]; }
let dealt = 0;
projects.forEach((p) => {
  const item = add(list, 'li'), art = add(item, 'div', '', 'art');
  if (p.image) {
    const img = add(art, 'img');
    img.src = p.image; img.alt = p.alt || ''; img.loading = 'lazy';
  } else {
    art.dataset.scene = 'shape'; art.dataset.seed = p.shape ?? deck[dealt++ % deck.length];
    add(art, 'canvas').setAttribute('aria-hidden', 'true');
  }
  if (p.placeholder) add(art, 'span', 'Placeholder', 'tag');
  const title = add(item, 'h3', p.link ? '' : p.title);
  if (p.link) add(title, 'a', p.title).href = p.link;
  add(item, 'p', p.kind, 'kind');
  add(item, 'p', p.text);
});
