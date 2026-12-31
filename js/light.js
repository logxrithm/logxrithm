// The light. Everything here is black glass in a dark room with three studio lamps. The glass bends each
// color by a different amount, so a lamp's reflection is white in the middle and a spectrum at its edge.
// Blood says where the liquid has carried things. The result is laid down as sand.

const vertex = `#version 300 es
void main(){ gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1., 0, 1); }`;

const fragment = `#version 300 es
precision highp float;
uniform vec2 size;        // picture size, in grains
uniform float time, step_, x, wide, seed;
uniform int scene;        // 0 spiral, 1 liquid, 2 a shape (seed picks which)
uniform vec2 pool, tilt;
uniform sampler2D liquid, sand, photo, glow, lamps;
uniform int pattern;      // which glass the first screen is made of
uniform vec2 arms;        // how many arms the spiral has, each way
uniform float fold, lamp; // kaleidoscope slices, and which way the lamps have been turned
uniform float glowing, hasPhoto, photoShape;
uniform float raw;         // 1: leave the picture smooth and upside down, for Blood to turn into sand
uniform float bare;        // 1: no dimming for the words on top
out vec4 ink;

const float TAU = 6.2831853;
const vec3 VOID = vec3(.039, .039, .047);

/* ---- light ---- */
// One pure wavelength, 0 (red) to 1 (violet), as red, green and blue light.
vec3 wave(float l){
  vec3 c = clamp(1. - abs(vec3(l - .12, l - .47, l - .82)) * vec3(3.1, 3., 3.1), 0., 1.);
  c = c * c * (3. - 2. * c);
  c.r += .45 * smoothstep(.8, 1., l);
  return c;
}

mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
// The room as the glass sees it: u is where a reflected ray points. Working out three lamps in eight colors
// is slow, so bakeRoom() below does it once and keeps the answer as a picture. Left half: light bent once,
// off the front of the glass. Right half: bent harder, through to the back.
vec3 room(vec2 u, float back){
  vec2 at = clamp(rot(lamp) * (u - tilt * .3) / 3.6 + .5, .004, .996);
  return texture(lamps, vec2((at.x + back) * .5, at.y)).rgb;
}
// Black glass, given which way its surface faces. id makes neighbors catch the light differently.
vec3 blackGlass(vec3 n, vec2 id){
  float edge = 1. - clamp(n.z, 0., 1.);
  vec2 off = (id - .5) * .34;
  vec3 c = room(2. * n.z * n.xy + off, 0.);                      // off the front
  c += room(-n.xy * 1.15 - off * 1.4, 1.) * vec3(.55, .8, 1.1) * .3 * (1. - edge);  // through it, off the back, spread wider
  vec3 rim = vec3(smoothstep(.42, .8, edge), smoothstep(.45, .8, edge), smoothstep(.36, .8, edge));
  return c * (1. - .5 * rim) + rim * (.45 + .75 * smoothstep(-.7, .8, dot(n.xy, vec2(-.5, .8))));
}
vec3 film(float k){                          // every hue in a loop, for tinting a poured-in photo
  return .5 + .5 * cos(TAU * (k + vec3(0., .34, .67)));
}
vec2 hash(vec2 c){
  vec3 h = fract(vec3(c.xyx) * vec3(.1031, .1030, .0973)); h += dot(h, h.yxz + 33.33);
  return fract((h.xx + h.yz) * h.zy);
}

/* ---- the liquid ---- */
vec4 smoothPool(vec2 uv){           // bicubic, so the glass has no creases
  vec2 p = uv * pool - .5, f = fract(p); p -= f;
  vec2 a = (1. - f) * (1. - f) * (1. - f) / 6., b = 2. / 3. - f * f * (2. - f) * .5;
  vec2 d = f * f * f / 6., c = 1. - a - b - d, lo = a + b, hi = c + d;
  vec4 at = (vec4(p - 1. + b / lo, p + 1. + d / hi) + .5) / pool.xyxy;
  return (texture(liquid, at.xy) * lo.x + texture(liquid, at.zy) * hi.x) * lo.y
       + (texture(liquid, at.xw) * lo.x + texture(liquid, at.zw) * hi.x) * hi.y;
}

/* ---- the spiral ---- */
vec2 spiralPhase(vec2 p){
  float r = log(length(p) + .004), a = atan(p.y, p.x) / TAU;
  return vec2(r * 1.9 + a * arms.x - step_, r * 1.2 - a * arms.y - time * .045);
}
float dome(vec2 q){
  q = fract(q); vec2 e = q * (1. - q) * 4.;
  return pow(e.x * e.y, .42);
}
// A mirror ball. The tiles wind round it on the same two families of arms as the spiral, and every tile is
// flat, so each one catches its own piece of the room. Off the ball: the spots it throws on the walls.
vec3 disco(vec2 p){
  const float R = .385, AROUND = 34., DOWN = 16.;
  float m = smoothstep(.42, 1., x), r = length(p), turn = time * .16 + step_ * .35;
  if (r > R) {
    vec2 q = vec2((atan(p.y, p.x) - turn * .5) / TAU * 30., log(r) * 5.5 + .35 * sin(time * .2)), c = floor(q);
    c.x = mod(c.x, 30.); vec2 h = hash(c + 5.), f = fract(q) - .5 - (h - .5) * .5;
    if (h.x > .8) return vec3(0);
    vec3 spot = vec3(0);
    for (int i = 0; i < 6; i++) { float l = (float(i) + .5) / 6.; vec2 d = abs(f - vec2(0, (l - .5) * .3)) / vec2(.17 + .1 * m, .2); spot += wave(l) * smoothstep(1., .55, max(d.x, d.y)); }
    return spot / 1.75 * (.16 + .42 * h.y) * smoothstep(1.5, .45, r) * (.6 + .4 * sin(time * 1.3 + h.y * 40.));
  }
  vec3 n = vec3(p / R, sqrt(max(0., 1. - r * r / (R * R))));
  mat2 A = rot(-.62 + tilt.y * .25), B = rot(.3 + tilt.x * .25);
  vec3 q = n; q.yz = A * q.yz; q.xy = B * q.xy;                 // the ball, tipped toward us
  float down = acos(clamp(q.y, -.9999, .9999)), wind = 5. + 8. * x;
  vec2 at = vec2((atan(q.z, q.x) + turn) / TAU * AROUND + wind * down * .6, down / 3.14159 * DOWN), c = floor(at), f = at - c;
  float mid = (c.y + .5) / DOWN * 3.14159, a = (c.x + .5 - wind * mid * .6) / AROUND * TAU - turn;
  vec3 flat_ = vec3(sin(mid) * cos(a), cos(mid), sin(mid) * sin(a));
  vec2 h = hash(vec2(mod(c.x, AROUND), c.y) + 3.) - .5;
  flat_ = normalize(flat_ + .1 * vec3(h.x, h.y, -h.x));          // nobody glues every tile on straight
  flat_.xy = flat_.xy * B; flat_.yz = flat_.yz * A;
  float wide_ = AROUND / TAU / max(sin(down), .1) * .012, tall = DOWN / 3.14159 * .012;   // the gaps, the same width everywhere
  vec2 e = vec2(min(f.x, 1. - f.x) / wide_, min(f.y, 1. - f.y) / tall);
  float cut = smoothstep(.9, 1.5, min(e.x, e.y)), lip = smoothstep(3.4, 1.4, min(e.x, e.y));
  vec3 face = normalize(mix(flat_, n, .3 + .4 * m));
  face.xy += (1. - m) * lip * .5 * (e.x < e.y ? vec2(f.x < .5 ? -1. : 1., 0.) : vec2(0., f.y < .5 ? 1. : -1.));
  return blackGlass(normalize(face), .5 + h * .5 * (1. - m)) * mix(cut, 1., m * .35) * 1.25;
}

vec3 surface(vec2 p){
  if (scene == 1) {                          // one liquid sheet: three waves, and their slopes worked out exactly
    vec2 k = vec2(.5, .87), o = p + vec2(.5, -.3); float r = length(o) + 1e-4;
    float u = p.x * 2.3 + time * .35, v = dot(p, k) * 3.1 - time * .27, w = r * 3.7 - time * .4;
    vec2 da = vec2(2.3, 0) * cos(u) + k * 3.1 * cos(v) + o / r * 3.7 * cos(w);
    return blackGlass(normalize(vec3(-da * .225 * cos((sin(u) + sin(v) + sin(w)) * 1.5), 1.)), vec2(.5 + .4 * sin(seed + p.x), .5));
  }
  // Every pattern has two ends. Logic: separate pieces on a grid. Rhythm: the grid lets go.
  // Each works out its slope exactly, how much of the page the glass covers (inside), and which piece it is (id).
  float r = length(p), m = smoothstep(.42, 1., x), inside = 1.;
  vec2 g = vec2(0), id = vec2(0);
  if (pattern == 7) return disco(p);
  float mirror = 1., spin = 0.;
  if (fold > .5) {                           // kaleidoscope: one slice, reflected all the way round
    float w = TAU / fold, a = atan(p.y, p.x) + time * .03, k = floor(a / w + .5); a -= k * w;
    mirror = a < 0. ? -1. : 1.; spin = k * w - time * .03;
    p = r * vec2(cos(a), abs(sin(a))) + (pattern == 0 ? vec2(0) : vec2(.13, .07));
  }
  if (pattern == 1) {                        // honeycomb, loosening into river stones
    vec2 q = p * 4.6 + vec2(time * .05, step_ * .4), n = floor(q); vec2 near_ = vec2(0), who = near_; float best = 9.;
    float free_ = .42 * smoothstep(.1, .9, x);
    mat2 sway = rot(time * .35) * 1.7 * free_;   // every stone wobbles about its spot, all sharing one turn
    for (int j = -1; j < 2; j++) for (int i = -1; i < 2; i++) {
      vec2 c = n + vec2(i, j), at = c + vec2(.25 + .5 * mod(c.y, 2.), .5) + sway * (hash(c + 9.) - .5) - q;
      float d = dot(at, at); if (d < best) { best = d; near_ = at; who = c; }
    }
    float sum = 0., soft_ = mix(34., 9., x); vec2 pull = vec2(0);
    for (int j = -2; j < 3; j++) for (int i = -2; i < 3; i++) {   // its walls, softened where they meet
      if (abs(i) + abs(j) == 4 || (i == 0 && j == 0)) continue;
      vec2 c = who + vec2(i, j), at = c + vec2(.25 + .5 * mod(c.y, 2.), .5) + sway * (hash(c + 9.) - .5) - q, way = at - near_;
      float far = dot(at, at) - best, w2 = dot(way, way);
      if (far * far > w2 * 1.6) continue;                         // too far off to touch it
      way *= inversesqrt(w2);
      float w = exp(-soft_ * .5 * far * inversesqrt(w2)); sum += w; pull += way * w;
    }
    float d = clamp(1. - (-log(sum) / soft_ - .035) * 2.5, 0., 1.4);
    g = pull / sum * d / sqrt(max(1. - d * d, .02)) * .9; id = who;
    inside = smoothstep(1.03, .97, d);
  } else if (pattern == 2) {                 // rings on water, each a fixed ratio wider than the last
    float a = atan(p.y, p.x), sway = m * .5 + .12 * x, q = log(r + .01) * 2.7 - step_ * .8 + sway * sin(a * 5. + time * .4) * .5 + sway * sin(a * 3. - r * 4. - time * .3) * .4;
    float f = (fract(q) * 2. - 1.) / .93, s_ = f / sqrt(max(1. - f * f, .03));
    vec2 out_ = p / (r + .01), round_ = vec2(-p.y, p.x) / (r + .01);
    g = s_ * (out_ + round_ * (sway * 5. * cos(a * 5. + time * .4) * .5 + sway * 3. * cos(a * 3. - r * 4. - time * .3) * .4) * .37) * mix(1., .7, m);
    inside = mix(smoothstep(1.02, .97, abs(f)), 1., smoothstep(.3, .8, m)); id = vec2(floor(q), 1.);
  } else if (pattern == 3) {                 // crystals: flat faces at every angle, then a sheet of ice
    vec2 q = rot(.3) * p * 3.5 + vec2(step_ * .25, time * .03); q += .22 * x * sin(q.yx * 1.7 + time * vec2(.3, .23));
    float s_ = (q.x + q.y) * .366; vec2 c = floor(q + s_), f = q + s_ - c; float up = step(f.x, f.y);
    id = c * 2. + vec2(up, 0.); vec2 h = hash(id + 31.) - .5;
    float near_ = min(min(f.x, f.y), min(1. - max(f.x, f.y), abs(f.x - f.y))), edge = smoothstep(.05, .012, near_);
    vec2 wave_ = vec2(cos(q.x * 2.1 + q.y + time * .4), cos(q.y * 2.4 - q.x * .8 - time * .3));
    g = mix(h * 2.6 + .5 * sin(time * .25 + TAU * h.yx) + (f - .5) * .8, wave_ * 1.1, m) + edge * (1. - m) * normalize(h + .01) * 2.2;
  } else if (pattern == 4) {                 // glass tubes, laid straight, then let go like hair in water
    vec2 q = rot(-.5) * p; float loose_ = .1 * x + .55 * m;
    float bend = loose_ * (sin(q.y * 2.6 + time * .35) + .5 * sin(q.y * 5.1 - q.x * 2. - time * .28)), dy = loose_ * (2.6 * cos(q.y * 2.6 + time * .35) + 2.55 * cos(q.y * 5.1 - q.x * 2. - time * .28)), dx = 1. - loose_ * cos(q.y * 5.1 - q.x * 2. - time * .28);
    float k = (q.x + bend) * 5.2 + step_ * .5, f = (fract(k) * 2. - 1.) / .94;
    id = vec2(floor(k), 3.); float lump = .35 * sin(q.y * 7. + hash(id).x * TAU + step_ * 3.);
    g = f / sqrt(max(1. - f * f, .03)) * vec2(dx, dy); g = g * rot(-.5) + vec2(0, lump);
    inside = smoothstep(1.02, .96, abs(f));
  } else if (pattern == 5) {                 // halftone dots, floating off as bubbles
    inside = 0.; vec2 q = p * 5.4;
    for (int l = 0; l < 3; l++) {
      float size_ = l == 0 ? 1. : l == 1 ? .55 : 1.9; vec2 o = q / size_ + float(l) * 7.3 + x * vec2(sin(time * .1), -time * .12 * (1. + float(l) * .4)), c = floor(o);
      if (l > 0 && m <= 0. && x < .2) continue;
      vec2 h = hash(c + float(l) * 19.), f = fract(o) - .5 - (h - .5) * .45 * x;
      float dot_ = .5 * (.42 + .5 * smoothstep(1.5, .1, length(p + vec2(.1, -.05)))) + .07 * sin(time * .8 + (c.x + c.y) * .9);
      float R = l == 0 ? mix(dot_, .16 + .24 * h.x, x) : (h.y < .55 * x ? .12 + .26 * h.x : 0.), d = length(f) / max(R, .001);
      if (d < 1. && R > 0.) { g = f / R / sqrt(max(1. - d * d, .02)); inside = smoothstep(1., .95, d); id = c + float(l) * 19.; break; }
    }
  } else if (pattern == 6) {                 // waves crossing from seven sides: a crystal that never repeats
    vec2 q = p * 17.; float drift_ = time * .22 * (.4 + x);
    for (int i = 0; i < 7; i++) { float a = float(i) * TAU / 7.; vec2 k = vec2(cos(a), sin(a)); g -= k * sin(dot(q, k) * (1. - .35 * m * hash(vec2(i, 2)).x) + drift_ * (i % 2 == 0 ? 1. : -1.) + step_ * .6); }
    g *= mix(.5, .36, m); id = vec2(.5);
  } else {                                   // the spiral: stones on two families of arms
    vec2 q = spiralPhase(p), slope = vec2(0);
    if (m < 1.) {
      vec2 f = fract(q) * 2. - 1., g_ = abs(f), h = g_ * g_ * sqrt(g_);
      float sum = h.x + h.y + 1e-5, d = pow(sum, .4) / .95;   // 0 at the middle of a stone, 1 at its edge
      slope = -2. * d * d / sum * g_ * sqrt(g_) * sign(f) / sqrt(max(1. - d * d, .02)) * .17 * (1. - m);
      inside = mix(smoothstep(1.02, .97, d), 1., smoothstep(.3, .8, m));
    }
    if (m > 0.) slope += .27 * m * TAU * (vec2(.31, .19) * sin(TAU * q) + .2 * cos(TAU * (q.x + q.y) + time * .4));
    // From the arms back to the page: how fast each one turns as you move.
    vec2 out_ = p / (r + .004), round_ = vec2(-p.y, p.x) / (r * TAU);
    g = -(slope.x * (1.9 * out_ + arms.x * round_) + slope.y * (1.2 * out_ - arms.y * round_)) * 8. / arms.x;
    id = floor(q);
    id += vec2(-arms.x, arms.y) * floor(id.x / arms.x);   // the arms meet themselves once round
  }
  if (inside < .004) return vec3(0);
  if (fold > .5) { g.y *= mirror; float c = cos(spin), s_ = sin(spin); g = vec2(c * g.x - s_ * g.y, s_ * g.x + c * g.y); }
  vec2 lean_ = pattern == 6 ? vec2(.5) : mix(hash(id + 71.), vec2(.5), smoothstep(.05, .35, m) * (pattern == 0 || pattern == 2 || pattern == 3 ? 1. : .3));
  return blackGlass(normalize(vec3(g, 1.)), lean_) * inside;
}

/* ---- shapes ---- */
float blend(float a, float b, float k){ float h = max(k - abs(a - b), 0.) / k; return min(a, b) - h * h * k * .25; }
float rod(vec3 p, vec3 a, vec3 b, float r){ vec3 q = p - a, d = b - a; return length(q - d * clamp(dot(q, d) / dot(d, d), 0., 1.)) - r; }
float shape(vec3 p, int kind){
  if (kind == 0) {                           // the x
    vec3 a = vec3(.56, .66, 0.);
    return blend(rod(p, a, -a, .19), rod(p, a * vec3(-1, 1, 1), a * vec3(1, -1, 1), .19), .16);
  }
  if (kind == 1) {                           // drops finding each other
    float d = 9.;
    for (int i = 0; i < 5; i++) { float k = float(i) * 1.7; d = blend(d, length(p - .47 * vec3(sin(time * .5 + k), cos(time * .37 + k * 1.9), sin(time * .43 + k * 2.6))) - .27 - .03 * float(i % 3), .3); }
    return d;
  }
  if (kind == 2) {                           // a gyroid: one endless surface that never crosses itself
    vec3 q = p * 5.2;
    return max((abs(dot(sin(q), cos(q.yzx))) - .32) / 6.4, length(p) - .88);
  }
  if (kind == 3) {                           // rings, each a fixed ratio smaller than the last: a log scale
    float d = 9., r = .78, y = -.52;
    for (int i = 0; i < 6; i++) { d = blend(d, length(vec2(length(p.xz) - r * .72, p.y - y)) - r * .25, .03); y += r * .43; r *= .76; }
    return d * .9;
  }
  if (kind == 4) {                           // a coil
    float a = atan(p.z, p.x), y = p.y + a / TAU * .42;
    y -= .42 * clamp(floor(y / .42 + .5), -1., 2.);
    return (length(vec2(length(p.xz) - .5, y)) - .125) * .8;
  }
  if (kind == 5) {                           // a rounded crystal
    vec3 q = abs(p);
    return max((q.x + q.y + q.z - .92) * .577, length(p) - .84) - .07;
  }
  if (kind == 6) {                           // a frame: all grid
    vec3 q = abs(p) - .5, w = abs(q + .07) - .07;
    return min(min(length(max(vec3(q.x, w.y, w.z), 0.)), length(max(vec3(w.x, q.y, w.z), 0.))), length(max(vec3(w.x, w.y, q.z), 0.))) - .035;
  }
  if (kind == 7) {                           // two loops of different lengths, caught in each other
    vec3 a = p + vec3(.24, 0, 0), b = p - vec3(.34, 0, 0);
    return min(length(vec2(length(a.xy) - .5, a.z)), length(vec2(length(b.xz) - .36, b.y))) - .125;
  }
  if (kind == 8) {                           // everything leaving at once
    vec3 q = abs(p); if (q.y > q.x) q.xy = q.yx; if (q.z > q.x) q.xz = q.zx;
    float a = length(q.yz) - .15 * (1. - q.x / .95), b = length(q - vec3(.577) * clamp(dot(q, vec3(.577)), 0., .85)) - .13 * (1. - dot(q, vec3(.577)) / .92);
    return max(blend(a, b, .14), length(p) - .95) * .8;
  }
  if (kind == 10) {                          // a knot: one tube, over and under itself
    float a = atan(p.z, p.x); vec2 q = rot(a * 1.5) * vec2(length(p.xz) - .52, p.y); q.y = abs(q.y) - .2;
    return (length(q) - .115) * .6;
  }
  if (kind == 11) return (length(p) - .74 - .055 * sin(p.y * 23.)) * .55;   // a ball, turned on a lathe
  if (kind == 12) {                          // a cube with a ball taken out of it
    vec3 q = abs(p) - .5; return max(length(max(q, 0.)) + min(max(q.x, max(q.y, q.z)), 0.) - .05, .69 - length(p));
  }
  if (kind == 13) {                          // a mirror ball
    float r = length(p), down = acos(clamp(p.y / r, -.999, .999));
    vec2 f = abs(fract(vec2(atan(p.z, p.x) / TAU * 20. + down * 1.6, down / 3.14159 * 10.)) - .5);
    return (r - .76 - .035 * smoothstep(.5, .38, f.y) * smoothstep(.5, .5 - .12 / max(sin(down), .25), f.x)) * .6;
  }
  float d = length(p) - .2;                  // a flower: 13 petals outside, 8 inside, like the spiral
  for (int i = 0; i < 2; i++) {
    float n = i == 0 ? 13. : 8., a = atan(p.z, p.x) + float(i) * .3, w = TAU / n; a = (fract(a / w) - .5) * w;
    vec2 o = length(p.xz) * vec2(cos(a), sin(a));
    float up = i == 0 ? .25 : .95; vec2 k = rot(up) * (vec2(o.x, p.y) - vec2(.08, 0.));
    vec3 e = i == 0 ? vec3(.4, .1, .115) : vec3(.29, .1, .14), v = vec3(k.x - (i == 0 ? .48 : .36), k.y, o.y);
    float m = length(v / e); d = min(d, (m - 1.) * m / length(v / (e * e)));
  }
  return d * .62;
}
// One shape, turning. melt is how far it has gone soft.
vec3 object(vec2 p, int kind, float turn, float melt){
  if (dot(p, p) > 1.35) return vec3(0);
  mat2 A = rot(time * .32 + turn + tilt.x * .7), B = rot((kind == 0 ? .28 : kind == 9 ? .95 : .55) + .18 * sin(time * .4) - tilt.y * .5);
  if (kind == 0) A = rot(sin(time * .45) * .75 + tilt.x * .7);   // the x sways, so it always reads as an x
  if (kind == 7) A = rot(.5 + sin(time * .3) * .5 + tilt.x * .7);
  float deep = sqrt(1.36 - dot(p, p)), t = 1.25 - deep, d = 1., slow = 1. - melt * .35; vec3 o = vec3(p, 1.25), q;
  for (int i = 0; i < 64; i++) {
    q = o - vec3(0, 0, t); q.yz = B * q.yz; q.xz = A * q.xz;
    d = shape(q, kind) + melt * .05 * sin(q.x * 5. + time) * sin(q.y * 4.3 - time * .8) * sin(q.z * 5.2 + 1.);
    t += d * slow;
    if (d < .002 || t > 1.25 + deep) break;
  }
  if (d > .012) return vec3(0);
  vec2 e = vec2(.004, -.004); vec3 n = vec3(0);
  for (int i = 0; i < 4; i++) {
    vec3 k = i == 0 ? e.xyy : i == 1 ? e.yyx : i == 2 ? e.yxy : e.xxx, v = q + k;
    n += k * (shape(v, kind) + melt * .05 * sin(v.x * 5. + time) * sin(v.y * 4.3 - time * .8) * sin(v.z * 5.2 + 1.));
  }
  n = normalize(n);
  n.xz = n.xz * A; n.yz = n.yz * B;          // back out of the turn
  return blackGlass(n, .5 + .35 * sin(q.xy * 2.2)) * mix(.55, 1., smoothstep(2.3, .5, t));
}

void main(){
  vec2 at = gl_FragCoord.xy; if (raw > .5) at.y = size.y - at.y;
  vec2 uv = at / size;
  float half_ = min(size.x, size.y) * .5, light_ = 1.;
  vec3 c;
  if (scene == 2) c = object((at - size * .5) / half_ * 1.24, int(mod(seed, 14.)), seed, 0.);
  else if (scene == 1) c = surface((at - size * .5) / half_ + seed * 2.7);
  else {
    vec4 flow = smoothPool(vec2(uv.x, 1. - uv.y));
    vec2 push = vec2(flow.x, -flow.y) / pool.y * mix(.1, 1., smoothstep(0., .75, x));  // in screen heights
    vec2 center = wide > .5 ? vec2(.66, .62) : vec2(.56, .69);
    float unit = wide > .5 ? min(size.x, size.y * 1.15) : min(size.x, size.y * .62);
    vec2 here = (at - center * size) / unit, p = here + push * size.y / unit * (pattern == 7 ? mix(.16, .75, smoothstep(.6, 1., x)) : 1.);   // a mirror ball holds its shape longer
    float words = 1. - .95 * smoothstep(.6, wide > .5 ? .24 : .4, uv.y);
    float nav = smoothstep(1.03, .84, uv.y) * .8 + .2;
    float rim = smoothstep(1.12, .35, length(here) * (pattern == 0 ? wide > .5 ? .92 : .8 : pattern == 7 ? .5 : .62));
    if (bare > .5) { words = 1.; nav = 1.; rim = 1.; }
    float shade = (pattern == 0 || pattern == 2 ? smoothstep(.012, .07, length(p)) : 1.) * (.12 + .88 * rim) * words * nav;
    if (hasPhoto > .5) {
      // The photo hangs in the open space above the words, whole if it can be. Only the liquid bends it.
      float floor_ = wide > .5 ? .3 : .4, room_ = 1. - floor_;                       // where the words stop
      float across = size.x / size.y, tall = min(max(across / photoShape, room_), room_ * 1.25);   // its height, in screens
      vec2 span = vec2(tall * photoShape / across, tall);
      vec2 bend = push * vec2(1. / across, 1.) * mix(.3, 1., smoothstep(.55, 1., x));   // holds together until there's a lot of rhythm
      vec2 q = (uv + bend - vec2(.5, floor_ + room_ * .5)) / span + .5;
      float pulled = smoothstep(.02, .16, length(bend));
      vec2 split = (vec2(flow.z, -flow.w) * .0004 + (uv - vec2(.5, .7)) * .05 * pulled) * (.3 + .7 * pulled);
      vec3 sum = vec3(0), all = vec3(0);
      for (int i = 0; i < 8; i++) {
        float l = (float(i) + .5) / 8.; vec3 w = wave(l);
        vec2 s = q + split * (l - .5);
        sum += texture(photo, vec2(s.x, 1. - s.y)).rgb * w; all += w;
      }
      c = sum / all;
      float lum = dot(c, vec3(.3, .59, .11));
      c = mix(c, film(lum * .9 + length(bend) * 2. + time * .02) * lum * 1.4, .22 * pulled);
      // Past its edge there's nothing, and the edge itself is glass.
      vec2 near = min(q, 1. - q) * span * vec2(across, 1.); float edge = min(near.x, near.y);
      c *= smoothstep(-.001, .003, edge);
      vec3 rimlight = (film(q.y * 1.5 + q.x + time * .03) * smoothstep(.022, 0., edge) * .75 + vec3(smoothstep(.005, .001, abs(edge - .003)) * .35)) * step(0., edge);
      float hush = 1. - .94 * smoothstep(floor_ + .1, floor_ - .12, uv.y);
      c = -log(1. - min(c * hush + rimlight * max(hush, .8), .985)) / 1.75 * (.5 + .5 * nav);                   // undo the glass's exposure, so it looks like your photo
      words = hush * .3;
    } else c = shade < .012 ? vec3(0) : surface(p) * shade;
    light_ = .1 + .9 * words;
  }
  if (glowing > .5) {                        // glow, from a tiny blurred copy of the last frame, colors slightly apart
    vec2 o = (uv - .55) * .035;
    c += max(vec3(texture(glow, uv - o).r, texture(glow, uv).g, texture(glow, uv + o).b) - .16, 0.) * .32 * light_;
  }
  c = 1. - exp(-max(c, 0.) * 1.75);
  float lum = dot(c, vec3(.3, .59, .11));
  c = clamp(mix(vec3(lum), c, 1.12), 0., 1.);
  if (raw > .5) { ink = vec4(c, 1.); return; }

  // Where there's color, each color gets its own sand. Where the light is white, so is the sand.
  ivec2 cell = ivec2(at);
  vec3 grid = texelFetch(sand, cell & 63, 0).rgb, loose = texelFetch(sand, (cell & 63) + ivec2(64, 0), 0).rgb;
  vec3 t = mix(grid, loose, smoothstep(.1, .9, x));
  float top = max(c.r, max(c.g, c.b)), low = min(c.r, min(c.g, c.b));
  t = mix(vec3(t.r), t, smoothstep(.12, .45, (top - low) / (top + .02)));
  const float STEPS = 6.;
  c = floor(c * STEPS + mix(vec3(.5), t, .96)) / STEPS;
  ink = vec4(max(c, VOID), 1.);
}`;

// What every reflection looks up: three soft lamps and a little indigo, in eight wavelengths. See room() above.
function bakeRoom(n = 128) {
  const step = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  const wave = (l) => [.12, .47, .82].map((c, i) => { let v = Math.min(1, Math.max(0, 1 - Math.abs(l - c) * [3.1, 3, 3.1][i])); v = v * v * (3 - 2 * v); return i ? v : v + .45 * step(.8, 1, l); });
  const waves = Array.from({ length: 8 }, (_, i) => wave((i + .5) / 8)), white = [2.35 / .9, 2.25 / .92, 2.15 / 1.12];
  // turn, x, y, half width, half height, bend, strength
  const lamps = [[.55, -.46, .46, .25, .55, .36, 1.3], [-.3, .6, -.05, .075, .62, .25, 1.15], [1.25, -.12, -.62, .06, .5, .3, .8]];
  const out = new Float32Array(n * 2 * n * 4);
  for (let half = 0; half < 2; half++) for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const ux = ((i + .5) / n - .5) * 3.6, uy = ((j + .5) / n - .5) * 3.6, bend = half ? 1.35 : 1, c = [0, 0, 0];
    for (const [a, x, y, w, h, spread, power] of lamps) {
      const co = Math.cos(a), si = Math.sin(a), px = co * (ux - x) + si * (uy - y), py = -si * (ux - x) + co * (uy - y);
      const tall = step(.22, -.2, Math.abs(py) - h) * power;
      if (tall) waves.forEach((v, l) => { const lit = step(.075, -.05, Math.abs(px - bend * (l + .5) / 8 * spread) - w) * tall; if (lit) for (let k = 0; k < 3; k++) c[k] += v[k] * lit; });
    }
    const dark = Math.exp(-((ux - .22) ** 2 + (uy + .3) ** 2) * 4.5) * .55, at = (j * n * 2 + half * n + i) * 4;
    for (let k = 0; k < 3; k++) out[at + k] = c[k] / white[k] + [.17, .05, .85][k] * dark;
  }
  return out;
}

// The sand, as one picture. Left: a strict Bayer grid, for Logic. Right: Blood's evenly scattered dots, for Rhythm.
// Red, green and blue each get their own shifted copy, so their grains land in different places.
function packSand(dots) {
  const out = new Uint8Array(128 * 64 * 4);
  const bayer = (x, y) => { let v = 0; for (let b = 0; b < 3; b++) v = v * 4 + ((((x ^ y) >> b) & 1) * 2 + ((y >> b) & 1)); return v * 4 + 2; };
  [[0, 0, 0, 0], [3, 1, 23, 41], [1, 4, 47, 11]].forEach(([gx, gy, sx, sy], k) => {
    for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
      out[(y * 128 + x) * 4 + k] = bayer(x + gx, y + gy);
      out[(y * 128 + x + 64) * 4 + k] = dots[((y + sy) & 63) * 64 + ((x + sx) & 63)];
    }
  });
  return out;
}

export function makeLight(canvas, dots) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance', preserveDrawingBuffer: true });
  if (!gl) return null;
  const program = gl.createProgram();
  for (const [kind, text] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const s = gl.createShader(kind);
    gl.shaderSource(s, text); gl.compileShader(s); gl.attachShader(program, s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) console.error(gl.getShaderInfoLog(s));
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  gl.bindVertexArray(gl.createVertexArray());
  const u = (name) => gl.getUniformLocation(program, name);
  const at = Object.fromEntries(['size', 'time', 'step_', 'x', 'wide', 'seed', 'scene', 'pool', 'tilt', 'liquid', 'sand', 'photo', 'glow', 'glowing', 'lamps', 'raw', 'bare', 'pattern', 'arms', 'fold', 'lamp', 'hasPhoto', 'photoShape'].map((n) => [n, u(n)]));
  const texture = (unit, filter, wrap) => {
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    return unit;
  };
  texture(0, gl.LINEAR, gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, 1, 1, 0, gl.RGBA, gl.FLOAT, new Float32Array(4));
  texture(1, gl.NEAREST, gl.REPEAT);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 128, 64, 0, gl.RGBA, gl.UNSIGNED_BYTE, packSand(dots));
  texture(2, gl.LINEAR, gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
  texture(3, gl.LINEAR, gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
  texture(4, gl.LINEAR, gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, 256, 128, 0, gl.RGBA, gl.FLOAT, bakeRoom());
  gl.uniform1i(at.lamps, 4); gl.uniform1i(at.glow, 3); gl.uniform1i(at.liquid, 0); gl.uniform1i(at.sand, 1); gl.uniform1i(at.photo, 2);
  let pool = [1, 1], shape = 0, lit = 0;
  return {
    lost: () => gl.isContextLost(),
    // Hands back what was just drawn. Asking is instant; taking it a frame later saves waiting for the graphics chip.
    reader() {
      const box = gl.createBuffer(); let size = 0;
      return {
        waiting: () => size,
        ask(w, h) { gl.bindBuffer(gl.PIXEL_PACK_BUFFER, box); gl.bufferData(gl.PIXEL_PACK_BUFFER, size = w * h * 4, gl.STREAM_READ); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, 0); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); },
        take(into) { gl.bindBuffer(gl.PIXEL_PACK_BUFFER, box); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, into); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); size = 0; },
      };
    },
    liquid(data, w, h) {
      gl.activeTexture(gl.TEXTURE0);
      if (pool[0] !== w || pool[1] !== h) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.FLOAT, data);
      else gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, gl.RGBA, gl.FLOAT, data);
      pool = [w, h];
    },
    // A tiny copy of the last frame. Shrinking it is what blurs it.
    glow(small) {
      gl.activeTexture(gl.TEXTURE3);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, small);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      lit = 1;
    },
    photo(image) {
      shape = image ? image.width / image.height : 0;
      if (!image) return;
      gl.activeTexture(gl.TEXTURE2);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    },
    draw({ w, h, scene, time, step, x, wide = 0, seed = 0, tilt = [0, 0], look = {}, raw = 0, bare = 0 }) {
      if (canvas.width < w || canvas.height < h) { canvas.width = Math.max(canvas.width, w); canvas.height = Math.max(canvas.height, h); }
      gl.viewport(0, 0, w, h);
      gl.uniform2f(at.size, w, h); gl.uniform1f(at.time, time); gl.uniform1f(at.step_, step);
      gl.uniform1f(at.x, x); gl.uniform1f(at.wide, wide); gl.uniform1f(at.seed, seed); gl.uniform1i(at.scene, scene); gl.uniform2f(at.pool, pool[0], pool[1]); gl.uniform2f(at.tilt, tilt[0], tilt[1]);
      const { pattern = 0, arms = [8, 13], fold = 0, lamp = 0 } = look;
      gl.uniform1f(at.raw, raw); gl.uniform1f(at.bare, bare); gl.uniform1i(at.pattern, pattern); gl.uniform2f(at.arms, arms[0], arms[1]); gl.uniform1f(at.fold, scene ? 0 : fold); gl.uniform1f(at.lamp, lamp);
      gl.uniform1f(at.glowing, scene === 0 ? lit : 0); gl.uniform1f(at.hasPhoto, shape && scene === 0 ? 1 : 0); gl.uniform1f(at.photoShape, shape || 1);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}
