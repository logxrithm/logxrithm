# logxrithm.com

Logic × rhythm. A static site: plain HTML, CSS and JavaScript, plus one small engine written in Blood.
There's no build step. What's in this folder is what gets served.

| Where | What |
|---|---|
| `index.html` | Every word on the page |
| `404.html` | What people see when a link is broken. The eye can't find them |
| `css/site.css` | Brand colors at the top, then each section in page order |
| `engine/silt.blood` | **Silt, the dithering made for this site.** The how and why are at the top of the file |
| `labs/index.html` | **The project list. Add a project here first**, then swap it into "Fresh from Labs" in `index.html`. That section always shows the newest one of each kind: Software, Digital media, Physical media |
| `cursor/` | The cursors, drawn in Blood. `plus` and `hand` are in use, `saved/` keeps the others we tried. `node make.mjs` makes them all |
| `js/written/` | "Written in Blood", the last line on every page |
| `js/kinds.js` | Software, Digital media, Physical media: the names the menu and the shelf use |
| `js/menu.js` | The dripping Labs menu |
| `labs/kali/molten.js` | Kali in liquid copper. Her shape is `kali-map.png`, the metal is `engine/molten.blood` |
| `labs/icu/bawl.js` | I C U: where your finger is, which way is down, the camera and the sound. She lives in `engine/bawl.blood` |
| `labs/icu/icu.js` | The first I C U, with fingers. She still works the lost page. The drawing is `engine/icu.blood` |
| `js/thoughts.js` | The thoughts driving past. Add your own |
| `images/` | Project pictures and the turning clip. `figure-goal-not-real.jpg` is a rendition, so keep its label |
| `js/main.js` | The mixer, stirring, the photo button and the clock |
| `js/light.js` | The shader: lamps, black glass, eight patterns, fourteen shapes and the sand |
| `js/engine.js` | Loads the Blood engine |
| `engine/` | The Blood source, its tests and the compiled `logx.wasm` |
| `labs/` | The Labs shelf, with one folder for each piece. `labs.css` is shared |
| `labs/drip/` | Drip. `drip.js` handles the letters, the mouse and the buttons. `engine/drip.blood` does the melting and the light |
| `labs/kali/` | Kali. The slider's photos, stage names and captions are in `kali.js` |
| `labs/lava-lamp/` | Lava lamp sunset, all in `sunset.js` |
| `mark.png`, `favicon.png`, `apple-touch-icon.png` | The glass logo for the corner, for browser tabs and for phone home screens |
| `mark.svg`, `mark-flat.svg` | The older flat logo, in color and in one color, for print or anywhere glass will not work |
| `fonts/` | Space Grotesk and JetBrains Mono, both under the SIL Open Font License |

## See it on your own computer

Opening `index.html` directly won't work, because browsers block modules on `file://`. In this folder run:

    python -m http.server

Then go to http://localhost:8000.

## Pick a look

A first visit always opens on the mirror ball, in dust, with the slider at Logic. After that, every load rolls a pattern, a lamp angle and, now and then, a kaleidoscope. To see one on purpose, add `?look=0` to `?look=7` to the address, and `&fold=6` for the kaleidoscope. `&lamp=2` turns the lamps, anywhere from 0 to 6.28. The odds are in `js/main.js`.

## Rebuild the engine

Only needed after changing `engine/logx.blood`. It uses Blood 0.0.25, Clang and `wasm-ld`:

    cd engine
    blood test
    blood build logx.root --emit cdylib --target wasm32-unknown-unknown -o logx.wasm

Drip has its own engine, built the same way:

    cd labs/drip/engine
    blood test
    blood build drip.root --emit cdylib --target wasm32-unknown-unknown -o drip.wasm

## How a frame is made

1. Blood moves the liquid and records how far each bit of paint has been carried.
2. The shader draws everything as black glass in a dark room with three lamps. Each color of light bends by a different amount, so reflections are white in the middle and a spectrum at the edge. Mouse, scroll and phone tilt move the lamps.
3. Blood takes the finished picture and lays it down as silt: grains that ride the liquid, remember if they were lit, and pass their mistakes on. At Logic it's Bayer's strict grid. Above about 420,000 grains, or on a slow computer, the graphics chip lays plain blue-noise sand instead.

`still.jpg` stands in where a browser has no WebGL 2, and is the picture shown when someone shares the link.

## Credits

Directed by Eli. Code built with Claude.
Goddess Kali statue: 3D model by Milan Design Studio on MakerWorld. Printing, copper and patina by Eli.
