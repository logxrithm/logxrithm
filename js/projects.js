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
    text: 'A pocket machine that turns photos into dots. 33 dithering styles, seven cartridges, and it works with the Wi-Fi off.',
    image: 'images/pd1.jpg',
    alt: 'Three PD-1 machines side by side, black, warm grey and pink, each with a picture made of dots on its screen.',
  },
  {
    title: 'Drip',
    kind: 'Digital media',
    text: 'Type a word and watch it melt. Black glass, real gravity, no two drips the same.',
    link: 'labs/drip/',
    image: 'labs/drip/still.jpg',
    alt: 'The word drip in black glass with rainbow edges, melting down the screen.',
  },
  {
    title: 'Lava lamp sunset',
    kind: 'Digital media',
    text: 'A sunset made of sand. Drag across the sky and it smears like warm wax.',
    link: 'labs/lava-lamp/',
    image: 'labs/lava-lamp/still.png',
    alt: 'A gold sun melting over a purple sea, drawn in dots.',
  },
  {
    title: 'Kali',
    kind: '3D printing',
    text: 'Milan Design Studio\'s model, my print, with copper and patina on top. Not finished: the crystals come next.',
    link: '#piece',
    image: 'images/figure-4-patina.jpg',
    alt: 'The Kali statue held in a hand, brown copper with blue-green patina in the creases.',
  },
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
