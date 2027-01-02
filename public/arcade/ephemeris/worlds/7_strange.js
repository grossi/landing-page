// The bare planets beyond home. What sort one is, its colors and how its ground is
// marked are chosen in src/worlds/7_strange.blood, as its land is, and come in
// `signals`: nothing is chosen here, or two programs, or two chips, might not agree.
// What each part means: web/shaders/world.js.

const rgb = (hex) => `vec3(${[16, 8, 0].map((k) => (((parseInt(hex, 16) >> k) & 255) / 255).toFixed(3)).join(', ')})`;
/** Sets of colors, as GLSL, for 8_giant.js: \`name[set * n + i]\`. */
export const palettes = (name, sets) => `const vec3 ${name}[${sets.flat().length}] = vec3[](${sets.flat().map(rgb).join(', ')});`;

// the sorts that have something of their own here, as src/worlds/7_strange.blood numbers them
const SORTS = { STRUCK: 0, FROZEN: 1, BURNING: 2, LAYERED: 3, SALT: 4, ARCHES: 6, CANYONS: 7, SPRINGS: 9, SPLASHED: 10, SLABS: 11, SINKS: 12, COLUMNS: 13, BALLS: 14, GLACIERS: 15 };

export default {
  air: [0.6, 0.6, 0.6], night: [0.17, 0.18, 0.23], thick: 0.8, steep: true, leans: true, rounds: true, tinted: true, thins: 'thinned()', fuller: 18, meets: 7,

  // How far in the patch of its lowest ground a place is (`toPatch`). Near by, 10 and how much of that color is there: most of what one sees
  // from low down is done with that. The noise that its edge is torn by is finer than the corners of wide tiles, and would leap where they are traded
  slowly: /* glsl */ `float slowly(vec3 q, float apart) {
  if (!bodied() || (signals[18] > .5 && (int(signals[18]) & 15) != 0)) return -9.;
  float in_ = toPatch(normalize(q));
  if (apart > 13.) return in_;
  // (\`lumps\` of .011, with the planet's own place in the noise)
  q *= .011;
  vec3 own = mod(seed * vec3(37., 61., 89.), 256.);
  const mat3 TURN = mat3(0., .8, .6, -.8, .36, -.48, -.6, -.48, .64);
  return 10. + patched(in_, .64 * grain(q + own) + .36 * grain(TURN * q * 2.3 + 13. + own));
}`,

  // The body of a planet that has one, by three axes of its own: the same sums as `Ground.lie` in
  // src/worlds/7_body.blood.
  lies: /* glsl */ `
// what tells of a landmark tells of the body under it as well, in one number: its kind + 16 x that of the body
// + 256 x how this lies to it, and how it is turned, a share of a circle (\`body_under\`)
#ifdef PLAIN
// (the ground of a planet without a landmark is drawn by programs of its own: signals[18] is 0 there)
bool bodied() { return signals[22] > .5; }
int body_() { return int(signals[22] + .5); }
float deep_() { return signals[23]; }
vec3 axis_() { return vec3(signals[19], signals[20], signals[21]); }
#else
bool bodied() { return signals[18] < .5 ? signals[22] > .5 : signals[18] > 15.5; }
int body_() { return signals[18] < .5 ? int(signals[22] + .5) : int(signals[18]) >> 4 & 15; }
float deep_() {
  if (signals[18] < .5) return signals[23];
  int k = body_();
  return k == 1 ? .15 : k == 2 ? .17 : k == 3 ? .16 : k == 5 ? .2401643 : k == 6 ? .23 : k == 8 ? .28 : .27;
}
// its first axis
vec3 axis_() {
  vec3 at = vec3(signals[19], signals[20], signals[21]);
  if (signals[18] < .5) return at;
  int how = int(signals[18]) >> 8;
  if (how < 2) return how == 0 ? at : -at;
  float w = 6.283185307 * fract(signals[18]), leans = how == 3 ? .57735027 : how == 4 ? -.57735027 : 0.;
  vec3 side = normalize(cross(at, abs(at.y) < .8 ? vec3(0., 1., 0.) : vec3(1., 0., 0.)));
  return normalize(at * leans + (cross(at, side) * sin(w) + side * cos(w)) * sqrt(1. - leans * leans));
}
#endif
// where on it a way up is, along its axes
vec3 upon(vec3 d) {
  vec3 a = axis_();
  float side = a.z < 0. ? -1. : 1., k = -1. / (side + a.z), m = a.x * a.y * k;
  return vec3(dot(d, a), dot(d, vec3(1. + side * a.x * a.x * k, side * m, -side * a.x)), dot(d, vec3(m, side + a.y * a.y * k, -a.y)));
}
float halved(vec3 p) { return p.x + .10 * sin(3. * p.y + 1.) + .06 * sin(7. * p.z); }
// 0 where it is highest and 1 where it is lowest
float low_(vec3 p) {
  float x = p.x, y = p.y, z = p.z;
  int kind = body_();
  if (kind == 1) return smoothstep(-.22, .26, halved(p));
  if (kind == 2) return sqrt(x * x + .0004);
  if (kind == 4) return .30 * (1. - x * x) + .70 * (1. - smoothstep(0., .75, abs(x)));
  if (kind == 7) return 1. - x * x;
  if (kind == 8) return smoothstep(.20, .98, x);
  if (kind == 5) { vec3 q = p * p; return (1. - 1. / (sqrt(sqrt(dot(q, q))) * 1.3160740)) / .2401643; }
  if (kind == 6) { vec4 q = exp(2.8867513 * vec4(x + y + z, x - y - z, y - x - z, z - x - y)); return clamp((1.0007572 - .2 * log(q.x + q.y + q.z + q.w)) / .4469, 0., 1.); }
  vec4 near_ = max(vec4(0.), vec4(x + .1 * y, -.45 * x + .9 * y + .15 * z, -.35 * x - .5 * y + .85 * z, -.3 * x - .45 * y - .8 * z));
  near_ *= near_;
  return 1. - min(1., dot(near_ * near_, vec4(1., .8, .9, .7)));
}
// The color of its lowest ground is a patch on one side, never the half of what one sees of a planet: src/worlds/7_body.blood has a
// test for that. Where it begins, and where it is whole
vec2 patch_(int kind) {
  return kind == 1 ? vec2(.60, .90) : kind == 2 ? vec2(.66, .90) : kind == 3 ? vec2(.72, .95) : kind == 4 ? vec2(.95, 1.) : kind == 7 ? vec2(.965, 1.) : kind == 8 ? vec2(.84, 1.) : kind == 6 ? vec2(.66, .96) : vec2(.80, 1.);
}
// how far in it a place is: from 0 to 1, but for the edge, and that is torn by less than .5
float toPatch(vec3 d) {
  int kind = body_();
  vec2 from = patch_(kind);
  vec3 p = upon(d);
  return ((kind == 1 ? halved(p) : low_(p)) - from.x) / (from.y - from.x);
}
// and how much of the color is there (\`torn\` is noise of some 90 km)
float patched(float in_, float torn) {
  int kind = body_();
  vec2 from = patch_(kind);
  return .7 * smoothstep(0., 1., in_ + (kind == 4 || kind == 7 ? .03 : .16) / (from.y - from.x) * (torn - .5));
}
float lie(vec3 d) {
  if (!bodied()) return 0.;
  float low = low_(upon(d));
  // (a tower stands level: under it the body is all as it is in the middle)
#if !defined(PLAIN) && !defined(MEETS)
  if ((int(signals[18]) & 15) == 6) {
    vec3 at = vec3(signals[19], signals[20], signals[21]);
    float far_ = distance(d, at) / signals[22];
    if (far_ < 3.2) low = mix(low_(upon(at)), low, smoothstep(1.2, 3.2, far_));
  }
#endif
  return -stretch * deep_() * low;
}`,

  beside: true,
  begins: /* glsl */ `
${Object.entries(SORTS).map(([name, n]) => `const int ${name} = ${n};`).join(' ')}
const int BASIN = 1, RIFT = 2, PEAK = 3, HALF = 4, TOWER = 6;
int sort_() { return int(signals[0] + .5); }
// (whole as it is: half of one more is more than such a number holds, and white would be black)
vec3 unpacked(float c) { int v = int(c); return vec3(ivec3(v >> 16, v >> 8, v) & 255) / 255.; }
vec3 tone(int i) { return unpacked(signals[2 + i]); }
// most of the ground, what else there is of it, its marks, its stone, and what glows
vec3 MOST, ELSE_, MARKS, STONE, FIRE;
// by how much more a light in glass has to shine where that is nearly white: beside blue glass its own light is gray, and tells one less
float pale_() { return 1. + .5 * smoothstep(.4, .8, dot(MARKS, vec3(.3, .6, .1))); }
uniform vec3 eyeAt;
#ifdef MEETS
// A planet of two lands: its ground is drawn once for each (gl.js), with the signals of that land,
// and what is the other's is left out. \`whose\` says which this is, -1 or 1; \`across\` is the color of
// most of the other, and what glows on the first
uniform float whose;
uniform vec2 across;
#endif
// its landmark, and its weather: src/worlds/7_marks.blood
int mark_() { return int(signals[18]) & 15; }
vec3 markAt() { return vec3(signals[19], signals[20], signals[21]); }
// where the eye is in the planet's frame, for whoever is at it (\`eyeAt\` counts from \`anchor\`)
vec3 eyeHere() { return anchor + eyeAt; }
float eyeHigh() { return length(eyeHere()) - stretch; }
uniform vec3 nightTone;
void begins() {
  // (not in an array: a chip keeps one in memory, and writes it for every pixel)
  MOST = tone(0); ELSE_ = tone(1); MARKS = tone(2); STONE = tone(3); FIRE = tone(4); AIR = tone(5);
  // (dust that hangs in the air is paler than what it was blown from)
  CLOUD = unpacked(signals[26]);
  CLOUD = mix(CLOUD, vec3(dot(CLOUD, vec3(.36))), .28) * vec3(.86, .84, .82);
  AIRS = signals[1];
  // Its night has a color of its own (nights.js). A great moon has the light of its planet instead
  // (its light on the ground may be strong, for stone has to be seen there: its sky and its clouds are in that color too, and as dark as all nights are)
  if (signals[28] >= 0.) { NIGHT = .182 * nightTone; GLOOM = NIGHT * min(.182 / dot(NIGHT, vec3(.3, .6, .1)), .28 / max(NIGHT.r, max(NIGHT.g, NIGHT.b))); NEBULA = .6 * nightTone; OWN = .22 * nightTone * AIRS; HUES = .85; }
}
// what glows low down is one large figure from afar: the same light in the same place, and only brighter, by night, the higher one is
float figure() { return smoothstep(30., 800., altitude / unit); }
// what the planet of a moon throws on it, in its own color (\`tell_planet\`): the more the more of its lit side is turned here, and that is most by night. It is so
// wide that its light comes round an edge, and goes down by and by
vec3 beside(vec3 n, vec3 up, vec3 shone) {
  if (signals[28] >= 0.) return vec3(0.);
  vec3 to = vec3(signals[29], signals[30], signals[31]);
  vec3 tone_ = unpacked(signals[26]);
  // (by day the sun outdoes it. And no air softens that: a little of it is taken back, and some of what the sky gives, or pale ground would burn out)
  float day = smoothstep(-.05, .2, dot(up, sun));
  return tone_ * sqrt(tone_) * 1.7 * mix(1., .15, day) * (.5 - .5 * dot(sun, to)) * smoothstep(-.29, .29, dot(up, to)) * max(0., (dot(n, to) + .29) / 1.29)
    - .12 * shone
    - day * vec3(.07, .08, .12) * max(0., .4 + .6 * dot(n, vec3(-.79, .6, .13)));
}
// What lies lowest on the body of its planet has more of the color that is least like most of its ground: \`much\` of it (\`patched\`)
vec3 lowest(vec3 color, float much) {
  vec3 to = distance(MARKS, MOST) > distance(ELSE_, MOST) ? MARKS : ELSE_, light = vec3(.35, .5, .15);
  return mix(color, to * clamp(dot(color, light) / max(.05, dot(MOST, light)), .3, 1.5), much);
}
// on a mountain that stands out of the air there is less of it: by how high that is over the body (\`lies\` comes after this)
bool bodied(); float lie(vec3 d);
float thinned() { return 1. - .8 * smoothstep(14., 40., eyeHigh() - (mark_() > 0 && bodied() ? lie(normalize(eyeHere())) : 0.) - altitude / unit) * (1. - smoothstep(30., 90., altitude / unit)); }
// three numbers for a whole place, the same on every chip (\`three\`); and its two steps, of which the first goes by each of the axes alone
vec3 mixed(uvec3 v) {
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  v ^= v >> 16u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  return vec3(v >> 8u) / 16777216.;
}
uvec3 sown(ivec3 g) { return uvec3(g & 255) * 1664525u + 1013904223u; }
vec3 three(vec3 g) { return mixed(sown(ivec3(g))); }
// What a lamp that goes along the long thing of a planet (src/worlds/7_long.blood) does to what is at \`q\`, local km from the middle of
// that: how brightly it is lit. Where there is one says \`tell_lamp\`
float lamplight(vec3 q) {
  if (signals[12] >= 0. || signals[16] >= 0.) return 0.;
  float c = cos(signals[13]);
  vec3 off = q - vec3(c * sin(signals[9]), sin(signals[13]), c * cos(signals[9])) * (stretch - 4000. - signals[12]);
  float d = dot(off, off);
  return -signals[16] / (1. + d / 34.) * (1. - smoothstep(900., 3600., d));
}
// how far a point is from the edge of the plate it is on, in plates
float brink(vec3 p) {
  vec3 c = floor(p - .5);
  float one = 9., two = 9.;
  for (int i = 0; i < 8; i++) {
    vec3 g = c + vec3(i & 1, (i >> 1) & 1, i >> 2), o = g + .5 + .62 * (three(g) - .5) - p;
    float d = dot(o, o);
    if (d < one) { two = one; one = d; } else two = min(two, d);
  }
  return sqrt(two) - sqrt(one);
}
// thin beds in thick ones, none like the next: \`h\` is the height, in thick ones
// (the finer half of them is gone first, or from some way off they are rows of dots; \`w\` is how much the height changes across a pixel)
float thin(float h, vec3 q, float w) { return .6 * mix(.5, grain(vec3(h * 3.1, q.xz * .06)), 1. - smoothstep(.08, .3, w)) + .4 * mix(.5, grain(vec3(h * 7.7, q.zy * .09 + 40.)), 1. - smoothstep(.04, .13, w)); }`,

  surface: /* glsl */ `
// a small crater: how high the ground is for it, in cells, \`off\` from the middle of its own (in w, and before that its slope; there are \`f\` to a km)
vec4 pit(uvec3 cell, vec3 off, float f) {
  vec3 a = mixed(cell), to = off - (a.zyx - .5) * .6;
  float r = .10 + .30 * a.x * a.x, x = length(to) / r, rim = (x - 1.) / .24;
  if (x >= 1.7) return vec4(0.);
  // (its wall ends at the rim, and at its floor: within a pixel, and not at a stroke)
  float w = across_(to * (f / max(x * r * r, 1e-5))), wall = clamp((1. - x) / w + .5, 0., 1.) * clamp((x - .5477) / w + .5, 0., 1.), lip = .12 * exp(-rim * rim);
  return vec4((.60 * x * wall - 8.3333 * rim * lip) * to / max(x * r, 1e-5), r * ((x < 1. ? max(x * x - 1., -.7) * .30 : 0.) + lip));
}
// such craters, one to a cell; \`on\` is how many whole cells \`p\` leaves out. (They are most of what such ground costs. What the eight cells about a point have in common is worked out once; and both loops have their
// length for good, for one that ends sooner here and there is dearer than all eight)
vec4 pits(vec3 p, vec3 on, float f) {
  vec3 c = floor(p - .5), off = p - c - .5;
  ivec3 at = ivec3(c + on);
  uvec3 low = sown(at), top = sown(at + 1);
  vec4 h = vec4(0.);
  for (int i = 0; i < 4; i++) { bvec2 far = bvec2(i & 1, i >> 1); h += pit(uvec3(far.x ? top.x : low.x, far.y ? top.y : low.y, low.z), off - vec3(far, 0.), f); }
  // the larger one is, the higher it lies in its cell: none of the upper four reaches farther down than .47
  if (off.z > .53) for (int i = 0; i < 4; i++) { bvec2 far = bvec2(i & 1, i >> 1); h += pit(uvec3(far.x ? top.x : low.x, far.y ? top.y : low.y, top.z), off - vec3(far, 1.), f); }
  return h;
}
// cracks between plates, \`f\` of them to a km: how dark one is here. It goes into the relief, \`deep\` km
float cracks(vec3 q, float f, float deep, float grainy, inout Skin k) {
  float there = seen(.6 / f, grainy);
  if (there <= 0.) return 0.;
  vec4 bend = sloping(q * f * 1.5, 1.);
  vec3 p = q * f + .35 * bend.w, c = floor(p - .5), one = vec3(9.), two = one;
  // (the two plates that are nearest)
  for (int i = 0; i < 8; i++) {
    vec3 g = c + vec3(i & 1, (i >> 1) & 1, i >> 2), o = g + .5 + .62 * (three(g) - .5) - p;
    float l = dot(o, o);
    if (l < dot(one, one)) { two = one; one = o; } else if (l < dot(two, two)) two = o;
  }
  float d = length(two) - length(one), down = exp(-d * d * 500.) * seen(.08 / f, grainy);
  vec3 away = normalize(one) - normalize(two);
  k.leans += deep * down * 1000. * d * f * (away + dot(away, vec3(1.)) * .525 * bend.xyz);
  return (1. - smoothstep(.02, .07 + grainy * f * 1.5, d)) * there;
}
// How much of a bed of \`bed\` km a pixel is high, by where the ground is: what two by two pixels make of its height goes up and
// down from one block to the next
float wide(in Site s, float bed) { return across_(s.up) / (.7 * bed); }
// \`thin\`, in beds of \`bed\` km, and they go into the relief, \`high\` km
float bedded(in Site s, float bed, float high, inout Skin k) {
  float h = s.height / bed, w = wide(s, bed);
  vec2 thick_ = alongX(vec3(h * 3.1, s.q.xz * .06), 1. - smoothstep(.08, .3, w)), less = alongX(vec3(h * 7.7, s.q.zy * .09 + 40.), 1. - smoothstep(.04, .13, w));
  k.leans += high / bed * (1.86 * thick_.x + 3.08 * less.x) * s.up;
  return .6 * thick_.y + .4 * less.y;
}

void struck(in Site s, inout Skin k) {
  float rough = drift_(s.q, .11), broad = drift_(s.q + 300., .012);
  k.color = mix(MOST, ELSE_, smoothstep(.12, .92, s.wear + (rough - .5) * .9)) * (.42 + .45 * rough + .45 * broad);
  // what was thrown out lies in streaks away from where it was struck
  float streak = drift_(s.q * 1.7 + 90., .16);
  k.color = mix(k.color, MARKS, smoothstep(.25, 1.05, s.matter * (.45 + 1.1 * streak)) * .75);
  if (tiled > .5 && s.range < 70.) {
    float near_ = 1. - smoothstep(30., 70., s.range), h = 0.;
    for (int i = 0; i < 3; i++) {
      float f = i == 0 ? .14 : i == 1 ? .5 : 2., there = seen(.4 / f, s.grainy);
      // (from the eye, and not from the middle of the planet: that is good to 6 cm)
      if (there > 0.) { vec4 pit = pits(s.p * f + (i == 0 ? fract(anchor * f) : vec3(float(i) * 19.)), i == 0 ? floor(anchor * f) : vec3(0.), f) * there; h += pit.w / f; k.leans += pit.xyz * near_; }
    }
    leant(s, k, 8., .010);
    k.color *= 1. + near_ * (clamp(h * 1.6, -.35, .25) + .22 * (fine(s, 4.) - .5) + .22 * (leant(s, k, 32., .003) - .5));
  }
}
void frozen(in Site s, inout Skin k) {
  float broad = drift_(s.q, .010), grit = drift_(s.q + 70., .22);
  vec3 ice = MOST, line = ELSE_, raft = MARKS;
  // cracks between the great ones, finer and finer, and all of them old
  float web = max(.8 * cracks(s.q, .050, .22, s.grainy, k), .55 * cracks(s.q + 500., .19, .10, s.grainy, k));
  k.color = mix(ice * (.42 + .52 * broad + .16 * grit), raft * (.5 + .6 * grit), s.matter * .75);
  float stain = smoothstep(.12, .9, s.wear * (.75 + .5 * grit));
  k.color = mix(k.color, line, clamp(stain * .85 + web * .55, 0., .95));
  // where a plate was driven up its edge shows, and what light goes through it
  k.color = mix(k.color, mix(raft, FIRE, .3), .55 * (1. - smoothstep(.55, .9, s.flat_)));
  k.shine = .5 * (1. - stain) * (1. - .7 * s.matter);
  leant(s, k, 4., .02);
  float grain_ = leant(s, k, 16., .006);
  if (tiled > .5 && s.range < 60.) {
    float left = 1. - smoothstep(25., 60., s.range);
    k.color = mix(k.color, line * .8 + ice * .1, cracks(s.p, 1., .018 * left, s.grainy, k) * left * .35);
    k.color *= .9 + .2 * grain_;
  }
  // the sea under it is not quite dark, and by night it shows where the lid is thin
  float dark_ = 1. - dayAt(normalize(mat3(model) * s.up));
  // (its cracks, that is: where there are many they are a field of light from afar. A great moon keeps the night it had)
  if (signals[28] < 0.) k.glow += mix(raft, FIRE, .6) * (stain * .22 + web * .12) * dark_;
  else k.glow += mix(raft, FIRE, .8) * (stain * .38 + web * .15) * dark_ * (1. + .3 * figure());
}
void burning(in Site s, inout Skin k) {
  float broad = drift_(s.q, .013), patch_ = drift_(s.q + 210., .045), grit = drift_(s.q + 30., .3);
  vec3 fire = FIRE;
  k.color = mix(MOST, ELSE_, smoothstep(.40, .64, broad + .6 * (patch_ - .5))) * (.45 + .5 * grit);
  k.color = mix(k.color, MARKS * (.7 + .6 * grit), smoothstep(.12, .8, s.matter + .8 * (patch_ - .5)) * .9);
  // black round the fire
  k.color = mix(k.color, vec3(.03, .026, .03), smoothstep(.02, .25, s.wear));
  float lake = smoothstep(.45, .72, s.wear);
  if (lake > 0.) {
    // a crust that drifts on it, bright where it parts and along the shore
    vec3 p = s.q + vec3(time * .05, 0., time * .03);
    float part = pow(1. - abs(2. * grain(p * .35 + 2. * grain(p * .16)) - 1.), 5.) * .8 + .5 * pow(1. - abs(2. * grain(p * 1.3 + 7.) - 1.), 7.) * seen(.7, s.grainy);
    float hot = mix(.32, .10 + part, seen(2., s.grainy)) + .75 * smoothstep(.98, .72, s.wear);
    k.glow += fire * lake * (.35 + 1.5 * hot) + vec3(.5, .45, .3) * lake * pow(min(1., hot), 4.);
  }
  // it lights the walls and the air about it
  k.glow += fire * .30 * smoothstep(.0, .5, s.wear) * (1. - lake) + fire * .10 * s.matter * s.matter * (1. - .8 * dayAt(normalize(mat3(model) * s.up)));
  leant(s, k, 2., .03 * (1. - lake)); leant(s, k, 8., .012); leant(s, k, 32., .004);
}
void layered(in Site s, inout Skin k) {
  // each bed has a color, and they come in no order; from too far off to tell them
  // apart there is what they come to together
  float x = s.height / 1.7 + .30 * (drift_(s.q, .05) - .5), w = clamp(wide(s, 1.7), 1e-3, 4.), i = floor(x);
  int a = int(three(vec3(i + 128., 3., 5.)).x * 4.), b = int(three(vec3(i + 129., 3., 5.)).x * 4.);
  vec3 bed = mix(tone(a), tone(b), smoothstep(1. - min(.9, .12 + w), 1., fract(x)));
  vec3 all_ = .25 * (MOST + ELSE_ + MARKS + STONE);
  k.color = mix(bed, all_, smoothstep(.7, 2.5, w));
  // thin ones show where they are cut
  float cut = 1. - smoothstep(.80, .97, s.flat_), grit = drift_(s.q + 30., .3);
  float fine_ = cut > 0. ? bedded(s, 1.7, .10 * cut, k) : .5;
  k.color *= 1. - cut * (.28 - .9 * (fine_ - .5));
  k.color = mix(k.color, MARKS * .95, s.matter * .55 * (1. - cut) * smoothstep(.3, .7, grit));
  k.color *= .52 + .5 * grit;
  leant(s, k, 4., .02); leant(s, k, 16., .006); leant(s, k, 64., .002);
  k.shine = .10 * (1. - cut);
}
// noise of two octaves, where five are too dear
float lumps(vec3 q, float f) { return .64 * mix(.5, grain(q * f), seen(1. / f, pixel_)) + .36 * mix(.5, grain(TURN * q * f * 2.3 + 13.), seen(.43 / f, pixel_)); }
// and of three, for grit
float gritty(vec3 q) { vec3 p = q * .3, p2 = TURN * p * 2.07 + 13.; return .045 + .51 * mix(.5, grain(p), seen(3.3, pixel_)) + .26 * mix(.5, grain(p2), seen(1.6, pixel_)) + .14 * mix(.5, grain(TURN * p2 * 2.03), seen(.8, pixel_)); }
// the others are made of the same few things, each in its own measure: STRANGE_SKIN
void common_(in Site s, int sort, inout Skin k) {
  float broad = lumps(s.q, .012), patch_ = lumps(s.q + 210., .06), grit = gritty(s.q + 30.), wall = 1. - smoothstep(.70, .94, s.flat_);
  bool wet = sort == SPRINGS || sort == SINKS;
  float much = wet ? .1 : .5, other = smoothstep(.2, .8, s.wear + (patch_ - .5) * much), marked = smoothstep(.2, .8, s.matter + (grit - .5) * much);
  vec3 dry = mix(MOST * (.78 + .44 * broad), STONE, wall * .85);
  float bed = signals[8];
  if (bed > 0.) {
    // beds, where they are cut: some paler, some darker, and thin ones in them
    float x = s.height / bed + .35 * (patch_ - .5), w = clamp(wide(s, bed), 1e-3, 4.), i = floor(x), a = three(vec3(i + 128., 7., 5.)).x, b = three(vec3(i + 129., 7., 5.)).x;
    float tone_ = mix(mix(a, b, smoothstep(1. - min(.9, .15 + w), 1., fract(x))), .5, smoothstep(.7, 2.5, w));
    float cut = signals[9] * (1. - smoothstep(.86, .985, s.flat_));
    if (cut > 0.) dry *= 1. + cut * ((tone_ - .5) * 1.1 + .9 * (bedded(s, bed, .10 * cut, k) - .5));
    dry = mix(dry, MARKS, cut * smoothstep(.66, .8, tone_) * .5);
  }
  vec3 color = mix(dry, ELSE_, other);
  color = mix(color, MARKS, marked * (sort == SINKS ? 0. : 1.) * (1. - wall * .6));
  color *= .58 + .52 * grit + .30 * (patch_ - .5);
  float shine = signals[14], rough = signals[15], still_ = 1.;
  if (sort == SPRINGS || sort == SINKS || sort == SALT) {
    // water: clear where it is shallow, and as smooth as can be
    float pool = sort == SALT ? marked : smoothstep(.25, .6, s.wear);
    vec3 deep = sort == SALT ? MARKS : ELSE_;
    float slow = grain(s.q * .5 + vec3(0., time * .05, 0.));
    color = mix(color, deep * (.75 + .25 * slow), pool);
    shine = mix(shine, mix(.45, .95, seen(1.2, s.grainy)), pool);
    rough *= 1. - pool;
    float dark_ = 1. - dayAt(normalize(mat3(model) * s.up));
    k.glow += FIRE * pool * (sort == SINKS ? .10 + .20 * smoothstep(.5, 1., s.wear) : .05) * (.45 + .55 * dark_)
      + FIRE * dark_ * (sort == SINKS ? 1.1 * figure() * mix(pool, smoothstep(.03, .32, s.wear), smoothstep(.4, 2., s.grainy)) : sort == SPRINGS ? pool * (.08 + .34 * figure()) : 0.);
    // (the brine of a vein has a light in it: there alone a place is both, wet and salt)
    if (sort == SALT && signals[12] < 0.) {
      // (its edge as wide as it can be: the ground is drawn on a grid, and where the brine goes down a step a sharper one has teeth)
      float vein = smoothstep(.22, 1., min(s.matter, s.wear)), lit_ = lamplight(s.q);
      k.glow += FIRE * vein * (.10 + .34 * dark_ + .30 * slow * dark_) + FIRE * (lit_ * (.25 + .75 * dark_) * (.8 * vein + 1.3 * color) + color * .30 * dark_ * smoothstep(.02, .16, s.matter) * s.wear);
      still_ = 1. - vein;
    }
    // (a pan is lit along its rim, and hardly in the middle: a net of light. From so far that the two are no more to be told apart there is what they come to. A vein
    // has its own: in a pan what is wet and what is rim come to 1 at most, by a vein to more. And a great moon keeps the night it had)
    if (sort == SALT && signals[28] >= 0.) k.glow += FIRE * dark_ * (1. - smoothstep(1.03, 1.13, s.matter + s.wear)) * mix(.24 * marked, marked * (.06 + 2.2 * (1. - marked)), seen(7., s.grainy)) * (1. + .9 * figure());
    // (and by night the lake lights the walls of its shaft)
    if (sort == SINKS) k.glow += FIRE * color * (.10 + .55 * dark_) * smoothstep(.1, .8, s.matter) * (1. - pool);
  }
  if (signals[11] > 0.) {
    float where_ = sort == GLACIERS ? other : still_, one = cracks(s.q, signals[10], .10 * signals[11] * where_ / (1. + signals[10] * 4.), s.grainy, k);
    color *= 1. - signals[11] * where_ * one * .45;
    if (sort == GLACIERS) { shine *= other; color = mix(color, FIRE * .8, one * other * .35); }
  }
  if (sort == GLACIERS) { float snow = smoothstep(2.5, 6., s.height - lie(s.up) + 3. * (patch_ - .5)) * smoothstep(.62, .84, s.flat_); color = mix(color, ELSE_ * (.8 + .25 * grit), snow); }
  if (signals[12] > 0. && s.grainy < .2) {
    // ripples in what is loose
    // (from so near every step there is in a number is an edge: not the card's own noise, which goes in 256 of them, and not
    // from the middle of the planet, for that is good to 6 cm)
    const vec3 ACROSS = vec3(1.9, 1.1, -1.5);
    vec4 bend = sloping(s.q * .8, 1.);
    float x = dot(s.p, ACROSS) + fract(dot(anchor, ACROSS)) + 1.5 * bend.w, at = fract(x), wave_ = abs(2. * at - 1.), there = seen(.17, s.grainy) * signals[12] * (sort == 6 ? s.matter : 1. - .5 * s.wear) * (1. - wall);
    // (its crest is as wide as a pixel, or it is a dotted line)
    vec3 way = ACROSS + 1.2 * bend.xyz;
    k.leans += .14 * there * (2. * at - 1.) * clamp(min(at, 1. - at) / across_(way), 0., 1.) * way;
    color *= 1. + .13 * there * (wave_ - .5);
  }
  if (sort == SPLASHED) {
    // it is as black as it is deep, and the rings are thin enough for light to go through
    color = mix(MOST * (.7 + .5 * broad), ELSE_, s.wear * .8);
    color = mix(color, MARKS, s.matter * s.matter * .55 * (signals[12] < 0. ? mix(.3, 1., smoothstep(.12, 1.1, s.grainy)) : 1.));
    float dark_ = 1. - dayAt(normalize(mat3(model) * s.up));
    k.glow += FIRE * (.10 * s.matter * s.matter + .05 * s.wear) * (.35 + .65 * dark_) + FIRE * .6 * s.wear * dark_ * figure();
    // where a stone skipped it is hotter from crown to crown, and the stone lights all about it (src/worlds/7_skips.blood)
    if (signals[12] < 0.) {
      float heat = smoothstep(.5, 1., s.matter), wake = smoothstep(.46, 1., s.wear);
      // (and its rings are brighter than those of all other crowns: from orbit they are one wake)
      // (from low down they are waves with light on them, and little more)
      wake *= mix(.22, 1., smoothstep(.12, 1.1, s.grainy));
      // (on black ground they are lighter than its clouds, or one would take them for those)
      float black_ = 1. - smoothstep(.03, .10, dot(MOST, vec3(.35, .5, .15)));
      color = mix(color, mix(MARKS, vec3(1.), .6 * black_) * (.8 + .4 * broad), wake * mix(.85, 1., black_));
      k.glow += (FIRE * (.07 + .17 * dark_) + .16 * black_ * (1. - dark_)) * wake;
      // (by night the floor of a crown has a little of the light in its foot, so wide and weak that it has no edge: its bowl was a hole. The other crowns' have it
      // too, for they are of the same glass, but not from far off, where the wake is to be seen and not they)
      k.glow += FIRE * dark_ * pale_() * .26 * s.matter * s.matter * (1. - .5 * heat) * (1. - smoothstep(.12, 1.1, s.grainy)) * (.6 + .8 * broad);
      k.glow += FIRE * (heat * heat * .34 * (.35 + .65 * dark_) + lamplight(s.q) * (.10 + 1.1 * color) * (.35 + .65 * dark_));
    }
  }
  // (each read once, for what it colors and for how high it stands)
  leant(s, k, 2., .03 * rough);
  float mid_ = leant(s, k, 6., .012 * rough), small_ = leant(s, k, 28., .0035 * rough);
  // (the joints between columns are in the land itself)
  if (sort == COLUMNS) color *= 1. - .55 * s.wear;
  k.color = color * (1. + rough * (.18 * (mid_ - .5) + .22 * (small_ - .5)));
  k.shine = shine;
}
void sorted(in Site s, int sort, inout Skin k) {
  if (sort == STRUCK) struck(s, k); else if (sort == FROZEN) frozen(s, k); else if (sort == BURNING) burning(s, k); else if (sort == LAYERED) layered(s, k); else common_(s, sort, k);
}
#ifdef MEETS
// On which side of the border of two lands a way up is, in radii: the same sum as \`border\` in
// src/worlds/7_meets.blood
float border(vec3 d) {
  float n = signals[22];
  vec3 b = d.yzx + .11 * sin(vec3(7. * d.z + n, 6. * d.x + 1.7 * n, 8. * d.y + 2.3 * n));
  return dot(d, markAt()) + .085 * sin(4.1 * b.x + n) + .045 * sin(11.3 * b.y + 2.1 * n) + .017 * sin(27. * b.z + 3.3 * n) + .007 * sin(61. * b.x + n) + .0025 * sin(147. * b.y);
}
#endif
#ifdef FULLER
// the colors of its landmark. Where it is comes with the planet, and what part of it this is
// from how high the ground stands, so that the two cannot come apart
// The one of its colors that is least like most of its ground, and farther from that yet: a
// landmark of the stone that is all round it is a faint spot from space
vec3 bold() {
  const vec3 LIGHT_ = vec3(.35, .5, .15);
  float ground = dot(MOST, LIGHT_), a = dot(STONE, LIGHT_) - ground, b = dot(MARKS, LIGHT_) - ground, c = dot(ELSE_, LIGHT_) - ground;
  vec3 far_ = STONE;
  float most = a;
  if (abs(b) > abs(most) + .01) { far_ = MARKS; most = b; }
  if (abs(c) > abs(most) + .01) { far_ = ELSE_; most = c; }
  return most > 0. ? mix(far_, vec3(1.), .25) * 1.15 : far_ * .55;
}
void landmark(Site s, int sort, inout Skin k) {
  int mark = mark_();
  vec3 at = markAt();
  // (counted from the body, where the planet has one)
  if (bodied()) s.height -= lie(s.up);
  float tall = signals[23], x = mark == RIFT ? 1. : distance(s.up, at) / signals[22];
  // (most of the planet is not it)
  // Its colors go by how high the ground is, and other ground is as high: they end before it does
  float there = 1.;
  if (mark == RIFT) {
    vec3 a = normalize(cross(at, abs(at.y) < .8 ? vec3(0., 1., 0.) : vec3(1., 0., 0.))), b = cross(at, a);
    there = smoothstep(.0, .14, dot(s.up, a * cos(signals[22]) + b * sin(signals[22]))) * (1. - smoothstep(.17, .29, abs(dot(s.up, at))));
  } else if (mark == PEAK) there = 1. - smoothstep(.72, .98, x);
  else if (mark > HALF) there = 1. - smoothstep(1.15, 1.48, x);
  if (there <= 0. || (mark == HALF && s.height > -tall + 1.6) || (mark == BASIN && x > 3.2)) return;
  Skin was = k;
  float wall = 1. - smoothstep(.70, .94, s.flat_), grit = gritty(s.q + 30.);
  float dark_ = 1. - dayAt(normalize(mat3(model) * s.up));
  bool hot = FIRE.r + FIRE.g + FIRE.b < 2.9;
  if (mark == BASIN) {
    // rays of what was thrown out, and a floor that filled up again
    vec3 way = normalize(s.up - at * dot(s.up, at));
    float ray = smoothstep(.46, .74, grain(way * 9.) * .6 + .4 * grain(way * 31.)) * smoothstep(.95, 1.1, x) * (1. - smoothstep(1.3, 3.2, x));
    k.color = mix(k.color, MARKS * (.62 + .5 * grit), ray * .75);
    float bed = (1. - smoothstep(.66, .80, x)) * (1. - smoothstep(-.96 * tall + 1., -.96 * tall + 5., s.height)) * smoothstep(.55, .9, s.flat_);
    k.color = mix(k.color, ELSE_ * (.55 + .5 * grit), bed * .8);
    k.color = mix(k.color, STONE * (.6 + .5 * grit), wall * (1. - smoothstep(1., 1.2, x)) * .6);
  } else if (mark == RIFT) {
    float down = smoothstep(-.12 * tall, -.55 * tall, s.height), bed = smoothstep(-.80 * tall, -.97 * tall, s.height);
    k.color = mix(k.color, STONE * (.45 + .6 * grit), down * .7);
    // (beds in its walls)
    float layer = s.height / 1.9, w = s.grainy / 1.9;
    k.color *= 1. + down * wall * .5 * (mix(.5, three(vec3(floor(layer) + 128., 9., 5.)).x, 1. - smoothstep(.4, 1.2, w)) - .5);
    if (hot) {
      vec3 p = s.q + vec3(time * .05, 0., time * .03);
      float part = pow(1. - abs(2. * grain(p * .35 + 2. * grain(p * .16)) - 1.), 5.) * .8 + .5 * pow(1. - abs(2. * grain(p * 1.3 + 7.) - 1.), 7.) * seen(.7, s.grainy);
      float river = smoothstep(-.985 * tall - .2, -tall - .75, s.height);
      k.color = mix(k.color, vec3(.03, .026, .03), bed * .85);
      k.glow += FIRE * river * (.45 + 1.5 * mix(.34, part, seen(2., s.grainy))) + FIRE * down * (1. - river) * (.10 + .26 * bed) * (.45 + .55 * dark_);
    } else k.color = mix(k.color, ELSE_ * (.5 + .5 * grit), bed * .8);
  } else if (mark == PEAK) {
    float high = s.height + 5. * (grit - .5);
    k.color = mix(k.color, STONE * (.55 + .6 * grit), smoothstep(4., 14., high) * .8);
    // snow, or ash, or the bare rock of a world with no air
    float cap = smoothstep(.40 * tall, .55 * tall, high) * smoothstep(.45, .75, s.flat_) * step(.2, signals[1]);
    if (sort != BURNING && sort != LAYERED) k.color = mix(k.color, vec3(.86, .90, .95) * (.75 + .3 * grit), cap * .92);
    if (sort != BURNING && sort != LAYERED) k.shine *= 1. - cap;
    if (sort == BURNING) {
      // pale with ash from half way up, and fire comes down from the top of it in a few streams, wide enough to be seen from space
      vec3 way = normalize(s.up - at * dot(s.up, at));
      float bend = grain(s.q * .05), run = abs(grain(way * 3.1 + 40. + .35 * bend) - .5), long_ = .35 + .5 * grain(way * 2.3 + 9.);
      k.color = mix(k.color, mix(MOST, vec3(.62, .58, .55), .6) * (.5 + .7 * grit), smoothstep(.16 * tall, .5 * tall, high) * .85);
      float stream = (1. - smoothstep(.012, .045, run)) * (1. - smoothstep(long_ - .12, long_, x)), mouth = 1. - smoothstep(.045, .062, x);
      k.color = mix(k.color, vec3(.03, .026, .03), max(stream, mouth) * .9);
      k.glow += FIRE * (max(stream * (.55 + .6 * grit), mouth * 1.3) + .16 * (1. - smoothstep(.0, .22, x)));
    } else if (sort == LAYERED) k.color = mix(k.color, bold() * (.55 + .55 * grit), smoothstep(.45 * tall, .6 * tall, high) * .7);
  } else if (mark == HALF) {
    // a sea that set
    float sea = smoothstep(-tall + 1.6, -tall + .7, s.height);
    float vein = pow(1. - abs(2. * lumps(s.q, .022) - 1.), 9.), slow = lumps(s.q + 90., .008);
    vec3 glass = mix(ELSE_ * .30, MARKS * .42, smoothstep(.35, .7, slow));
    k.color = mix(k.color, mix(glass, MARKS, .35 * vein), sea);
    k.shine = mix(k.shine, 1., sea);
    k.leans *= 1. - .9 * sea;
    if (hot) k.glow += FIRE * sea * (.05 + .16 * vein) * (.25 + .75 * dark_);
  } else {
    float high = smoothstep(.15 * tall, .5 * tall, s.height + 3. * (grit - .5));
    k.color = mix(k.color, STONE * (.5 + .65 * grit), max(high, wall * step(x, 1.2)) * .75);
    if (mark == TOWER) {
      // its top is of what was laid down last, and what fell from it lies round its foot
      k.color = mix(k.color, bold() * (.6 + .45 * grit), smoothstep(.72 * tall, .84 * tall, s.height) * smoothstep(.6, .85, s.flat_) * .85);
      k.color = mix(k.color, STONE * (.35 + .35 * grit), smoothstep(.96, 1.04, x) * (1. - smoothstep(1.15, 1.42, x + .2 * (grit - .5))) * .7);
    } else k.color = mix(k.color, bold() * (.55 + .5 * grit), high * (1. - wall) * .6);
    // the flat top is of what the plain was made of, and its walls show their beds
    float layer = s.height / 2.3, w = s.grainy / 2.3;
    k.color *= 1. + wall * step(x, 1.3) * .5 * (mix(.5, three(vec3(floor(layer) + 128., 9., 5.)).x, 1. - smoothstep(.4, 1.2, w)) - .5);
  }
  // (over a moon no air softens the sun, and the edges of a wall would shine)
  if (signals[28] < 0. && mark > HALF) {
    k.shine *= .25;
    if (mark != TOWER) {
      // the ring is laid down in beds, some hard and some soft, no two as thick, that wander; water never cut it, so it stands in folds; and its foot is dark
      vec3 a = normalize(cross(at, abs(at.y) < .8 ? vec3(0., 1., 0.) : vec3(1., 0., 0.))), b = cross(at, a);
      float ring = smoothstep(.45, .75, x) * (1. - smoothstep(1.25, 1.5, x)), along = atan(dot(s.up, b), dot(s.up, a)) * signals[22] * length(s.q);
      float rise = s.height / 3.1 + 1.6 * grain(vec3(along * .035, 5., 2.)) + .9 * grain(vec3(s.height * .21, 9., 40.)), part = fract(rise), there_ = ring * smoothstep(.1, .4, wall) * seen(2.2, s.grainy); vec3 lot = three(vec3(floor(rise) + 128., 3., 7.));
      float edge = smoothstep(0., .16, part) * (1. - .5 * smoothstep(.80, 1., part)), fold = smoothstep(.25, .7, grain(vec3(along * .16, s.height * .03, 21.)) * .7 + .3 * grain(vec3(along * .43, s.height * .06, 33.)));
      // (one in three is of what lies open on the floor in places)
      k.color = mix(k.color, MARKS * (.7 + .5 * grit), there_ * step(.64, lot.y) * .75);
      k.color *= mix(1., mix(.62, 1.25, lot.x) * mix(.42, 1., edge), there_);
      k.color *= mix(1., mix(.72, 1.1, fold) * (.62 + .38 * smoothstep(.04 * tall, .45 * tall, s.height)), ring * smoothstep(.0, .3, wall + .3 * smoothstep(.7, 1., x)));
    }
  }
  k.color = mix(was.color, k.color, there); k.glow = mix(was.glow, k.glow, there); k.shine = mix(was.shine, k.shine, there);
}
#endif
void surface(in Site s, inout Skin k) {
  int sort = sort_();
#ifdef MEETS
  // (they reach a little into each other)
  float off = border(s.up) * stretch, edge = off + 1.6 * (gritty(s.q + 30.) - .5);
  if ((edge > 0.) != (whose > 0.)) discard;
  Site here = s;
  // (each counts its height from where it stands)
  if (whose > 0.) here.height -= signals[23];
  sorted(here, sort, k);
  // the cliff between them is bare stone, in beds
  float wall = (1. - smoothstep(.72, .93, s.flat_)) * (1. - smoothstep(5., 7.5, abs(off))), layer = s.height / 1.3, w = s.grainy / 1.3;
  vec3 stone = STONE * (.42 + .5 * gritty(s.q)) * (1. + .6 * (mix(.5, three(vec3(floor(layer) + 128., 9., 5.)).x, 1. - smoothstep(.4, 1.2, w)) - .5));
  k.color = mix(k.color, stone, wall * .85);
  k.glow *= 1. - wall * .85;
  k.shine *= 1. - wall;
  // from far off the border is a line between two pixels: both come half way to each other there
  k.color = mix(k.color, .5 * k.color + .45 * unpacked(across.x), 1. - smoothstep(0., 1.3 * s.grainy, abs(edge)));
#else
  sorted(s, sort, k);
#endif
#ifdef FULLER
  landmark(s, sort, k);
#else
  if (slow_ > -.5 && slow_ != 10.) k.color = lowest(k.color, slow_ > 9. ? slow_ - 10. : patched(slow_, lumps(s.q, .011)));
#endif
}`,

  // Mist that lies in what is low, and that all else stands out of. The sum of it along a
  // straight line to a point \`from\` the eye; it is the same from orbit and from within.
  mist: /* glsl */ `
// It is a layer: some way under its top the air is clear again, or one would see nothing of a
// rift from over it, and nothing at all from within.
// (Over shafts it lies like a lid, and is thin: they are no wider than it is thick, and would be full of it.)
float above(float h) {
  bool lid = sort_() == SINKS;
  float x = h - signals[27], deep = lid ? .5 : 2.2, off = lid ? .3 : 1.1, low = min(0., x + deep);
  return x > 0. ? signals[28] * exp(-x / signals[28]) : signals[28] - max(x, -deep) + off * (1. - exp(low / off));
}
// (And in the dust between the beds, and between the columns, one must still see what stands there.)
float misty(vec3 q) { int sort = sort_(); return (sort == SINKS ? .15 : sort == LAYERED ? .07 : sort == COLUMNS ? .12 : .42) * smoothstep(.36, .62, grain(q * .011 + vec3(0., time * .002, 0.))); }
vec3 mistColor(vec3 up) { float day = dayAt(up); return mix(GLOOM * 1.15 + AIR * .05, (AIR * .30 + vec3(.52)) * sunColor(day), day); }
vec3 misted(vec3 color, vec3 from) {
  if (signals[28] <= 0.) return color;
  mat3 back = transpose(mat3(model));
  vec3 eye_ = -(back * model[3].xyz) / unit, q = eye_ + back * from / unit;
  float r = length(q), h0 = length(eye_) - stretch, h1 = r - stretch;
  if (bodied()) { h0 -= lie(normalize(eye_)); h1 -= lie(q / r); }
  if (min(h0, h1) > signals[27] + 5. * signals[28]) return color;
  float d = length(from) / unit, rise = h0 - h1, all_ = abs(rise) < .02 ? d * clamp(10. * (above(h1 - .05) - above(h1 + .05)), 0., 1.) : d * (above(h1) - above(h0)) / rise;
  return mix(color, mistColor(mat3(model) * (q / r)), .96 * (1. - exp(-all_ * misty(q))));
}
// and how much of the sky it hides
float mistOver(vec3 ray) { return signals[28] <= 0. ? 0. : .96 * (1. - exp(-above(eyeHigh() - lie(normalize(eyeHere()))) * misty(eyeHere()) / max(.04, dot(ray, skyUp)))); }

// Light in the air round its magnetic poles, where the ice and the glass are. \`d\` is a way
// up on the planet: the same from under it and from space.
// (not over a moon: it has no air that could, and those numbers say where its planet is)
// (\`polar_lights\` in src/worlds/7_marks.blood: a quarter more than the number of its clouds. Of two lands each has its own sort here, and this is one for both)
bool lit_() { return signals[28] >= 0. && fract(signals[24]) > .1; }
// (one light over all of a planet, whichever land is under it)
#ifdef MEETS
vec3 tint_() { return unpacked(across.y); }
#else
vec3 tint_() { return FIRE; }
#endif
vec3 aurora(vec3 d) {
  d = normalize(d);
  float off = acos(clamp(abs(dot(d, vec3(signals[29], signals[30], signals[31]))), 0., 1.));
  if (off > .85) return vec3(0.);
  off += .16 * (grain(d * 7. + vec3(0., time * .012, 0.)) - .5) + .05 * (grain(d * 24. - vec3(time * .02, 0., 0.)) - .5);
  float a = (off - .42) / .035, b = (off - .55) / .018;
  float fold = .35 + .9 * grain(d * 60. + vec3(time * .06, 0., time * .04)) * grain(d * 11. + 5.);
  return fold * (exp(-a * a) * mix(tint_(), vec3(.25, 1., .6), .45) + .7 * exp(-b * b) * mix(tint_(), vec3(.7, .35, 1.), .5));
}
vec3 lights(vec3 d, vec3 up) { return lit_() ? aurora(d) * (1. - dayAt(up)) * .55 : vec3(0.); }`,

  // Its clouds are of one of seven kinds. All of them drift as slowly as they are large.
  clouds: /* glsl */ `
float cover(vec3 q) {
  int kind = int(signals[24] + .5);
  if (kind == 0) return 0.;
  float much = signals[25], thin_ = (much - .5) * .5;
  vec3 wind = vec3(signals[29], signals[30], signals[31]), p = q - wind * time * .10;
  if (kind == 1 || kind == 6) {
    // combed out along the wind; or smoke, in fewer and broader trails
    vec3 w = p + 34. * (vec3(grain(p * .007), grain(p * .007 + 9.), grain(p * .007 + 23.)) - .5);
    w -= wind * dot(w, wind) * .90;
    float n = kind == 1 ? drift_(w, .034) : drift_(w, .019), where_ = grain(p * .0052 + 40.);
    return smoothstep(.50, .78, n + thin_ + .5 * (where_ - .5)) * (kind == 1 ? .72 : .82) * (.6 + .4 * drift_(p, .06));
  }
  if (kind == 2) {
    // in streets, across the wind
    vec3 side = normalize(vec3(wind.z, wind.x, -wind.y) - wind * dot(vec3(wind.z, wind.x, -wind.y), wind));
    float x = dot(p, side) * .0105 + 1.7 * grain(p * .0042) + .5 * grain(p * .013), row = mix(.5 + .5 * cos(6.2832 * x), .5, smoothstep(.2, .55, pixel_ * .02)), n = drift_(p, .030), where_ = grain(p * .0036 + 7.);
    return smoothstep(.42, .64, where_ + thin_) * smoothstep(.40, .82, .34 * row + .70 * n) * (.6 + .4 * smoothstep(.35, .65, mix(.5, grain(p * .09), seen(11., pixel_))));
  }
  if (kind == 3) {
    // heaped up in fields hundreds of km across, with clear air between them
    float where_ = smoothstep(.40 - thin_, .66 - thin_, grain(p * .0044) * .62 + .38 * grain(p * .0125 + 3.));
    if (where_ <= 0.) return 0.;
    vec3 w = p + 16. * (vec3(grain(p * .021), grain(p * .021 + 9.), grain(p * .021 + 23.)) - .5);
    return where_ * smoothstep(.40, .74, drift_(w, .030)) * (.55 + .45 * smoothstep(.35, .65, mix(.5, grain(w * .085), seen(11., pixel_))));
  }
  if (kind == 4) {
    // great wheels, each with an eye, and the rest is drawn into them
    vec3 d = normalize(q);
    float arms = 0., eye = 0.;
    for (int i = 0; i < 4; i++) {
      vec3 c = normalize(three(vec3(float(i) * 7. + 31. * fract(signals[29] * 9.), 11., 60.)) - .5);
      float r = distance(d, c) / (.30 + .10 * float(i & 1));
      if (r > 2.) continue;
      float in_ = exp(-r * r * 1.6), a = 5.2 * in_, s = sin(a), o = cos(a);
      d = d * o + cross(c, d) * s + c * dot(c, d) * (1. - o);
      arms += in_ * smoothstep(.0, .12, r);
      eye = max(eye, 1. - smoothstep(.05, .11, r));
    }
    // (the wheels stand, and the clouds go through them: what is wound up more and more ends as rings)
    d = d * length(q) - wind * time * .10;
    float n = drift_(d * vec3(.8, 1.5, .8), .0085) * .75 + .25 * drift_(d, .045);
    return smoothstep(.45, .74, n + thin_ + .15 * arms) * (1. - eye) * .95;
  }
  if (kind == 5) {
    // a wall of dust that comes over the world: steep in front, and a long way back
    float x = dot(q, wind) / stretch * 1.15 - time * .0004 + .26 * (grain(q * .0065) - .5) + .10 * (drift_(q, .022) - .5) + fract(signals[31] * 7.), f = fract(x);
    float front = smoothstep(.0, .07, f + .05 * (drift_(p, .05) - .5)) * (1. - smoothstep(.10 + .5 * much, .30 + .6 * much, f));
    return front * smoothstep(.22, .60, drift_(p, .017) + .25 * front * (1. - f)) * .93;
  }
  // like lace: open cells, each with a thin edge
  float where_ = grain(p * .0055 + 11.), edge_ = brink(p * .021 + .8 * grain(p * .02));
  return (1. - smoothstep(.03, .20 + .3 * much, edge_ + .20 * (drift_(p, .09) - .5))) * smoothstep(.34, .60, where_ + thin_) * .86;
}`,

  heaven: /* glsl */ `
vec3 heaven(vec3 ray, vec3 up, float day) {
  float h = max(0., dot(up, ray));
  vec3 noon = AIR * vec3(.32, .52, .7) + vec3(.016, .036, .089);
  vec3 c = mix(horizon(ray), mix(GLOOM * .5 + vec3(.004, .008, .03), noon, day), pow(h, .58));
  int sort = sort_();
  float low = dot(sun, up), off = acos(clamp(dot(ray, sun), -1., 1.));
  if (sort == SALT || sort == FROZEN || sort == GLACIERS) {
    // salt, or ice, in the air: a ring round the sun, and a false one on either side
    float ring = off - .384, level_ = dot(ray, up) - low;
    vec3 tint = mix(vec3(1., .6, .4), vec3(.7, .9, 1.), smoothstep(-.012, .02, ring));
    c += tint * exp(-ring * ring * (ring < 0. ? 6000. : 500.)) * (.10 + .6 * exp(-level_ * level_ * 700.)) * smoothstep(-.05, .1, low) * day;
  } else if (sort == SPRINGS || sort == SINKS) {
    // and a bow where there is steam, across from a sun that is not high
    float bow = (3.1416 - off - .733) / .022;
    vec3 tint = exp(-vec3((bow - 1.) * (bow - 1.), bow * bow, (bow + 1.) * (bow + 1.)) * 1.3);
    c += tint * .20 * smoothstep(.02, .12, low) * (1. - smoothstep(.55, .75, low)) * smoothstep(.0, .08, h) * day * smoothstep(.35, .6, grain(ray * 2.3 + 4.));
  }
  if (lit_() && day < 1.) {
    // what hangs over the poles, at three heights
    mat3 back = transpose(mat3(model));
    vec3 q = eyeHere(), way = normalize(back * ray);
    float b = dot(q, way), r2 = dot(q, q);
    vec3 sum = vec3(0.);
    for (int i = 0; i < 3; i++) { float r = stretch + 62. + 15. * float(i), t = -b + sqrt(max(0., b * b + r * r - r2)); sum += aurora(normalize(q + way * t)) * (i == 0 ? .45 : i == 1 ? .30 : .18); }
    c += sum * (1. - day) * smoothstep(.0, .06, h);
  }
  return mix(c, mistColor(up), mistOver(ray));
}`,

  // What the wind carries near the ground: sand along it, snow, and ash with sparks in it
  motes: {
    count: (sort) => ({ 2: 700, 6: 500, 8: 1300, 15: 1500, 1: 500, 9: 300 })[sort] ?? 0,
    size: (sort) => ({ 2: 0.0042, 6: 0.0030, 8: 0.0030, 15: 0.0062, 1: 0.0040, 9: 0.0060 })[sort] ?? 0.004,
    // [along the wind, up], km a second
    drift: (sort) => ({ 2: [0.16, 0.10], 6: [0.9, 0.02], 8: [1.5, 0.03], 15: [0.22, -0.16], 1: [0.12, -0.05], 9: [0.05, 0.14] })[sort] ?? [0, 0],
    glsl: /* glsl */ `
vec4 mote(float id, float day) {
  if (signals[28] < 0.) return vec4(0.); // (a moon: nothing hangs where there is no air)
  int sort = sort_();
  float light = .22 + .78 * day, low = 1. - smoothstep(4., 14., altitude / unit);
  if (sort == BURNING) { float hot = step(.72, id); return vec4(mix(vec3(.20, .17, .17) * (.4 + .6 * day), FIRE, hot), low * mix(.42, .9 * (.5 + .5 * sin(time * 5. + id * 90.)), hot)); }
  if (sort == GLACIERS) return vec4(vec3(.92, .95, 1.) * light, .62 * low);
  if (sort == FROZEN) return vec4(vec3(.85, .95, 1.) * light, low * .55 * pow(.5 + .5 * sin(time * 2.2 + id * 70.), 6.));
  if (sort == SPRINGS) return vec4(vec3(.95) * light, .10 * low);
  return vec4(mix(MOST, AIR, .5) * (light + .1), .34 * low);
}`,
  },

  // What stands there is of the stone it stands on. White in a model is that, and blue what
  // else it is made of: src/worlds/7_things.blood
  scenery: /* glsl */ `
uniform float params[16];
vec3 round_ = vec3(0.);
vec4 clear_ = vec4(0.);
// what is about a thing of glass, as it would mirror it: sky over the horizon, and the ground under it
vec3 about(vec3 ray, float day, float soft) {
  float up = dot(ray, skyUp);
  vec3 ground_ = mix(MOST, ELSE_, .35) * (.05 + .55 * day) * (.55 + .45 * smoothstep(-.9, -.05, up));
  // (bright along the horizon alone: over that there are the stars, and glass is as dark as they are)
  vec3 sky_ = horizon(normalize(ray + skyUp * max(0., .02 - up))) * mix(1.15, .10, smoothstep(0., .42 + soft, up));
  return mix(ground_, sky_, smoothstep(-soft, soft, up));
}
// What the stone left that skipped (src/worlds/7_skips.blood): \`faces\` is the way a corner faces, and its light how thin the glass is there, or 1.5 and 2.5
// for the plates of the stone and what is hot under them. \`addGlow\` is how hot this one is still: it comes on top of \`glow\`, and is taken off here
// (\`faces\` below 0: one of the other crowns of such a planet, which has the faces that it is drawn with, and no heat of its own)
void glassy(vec3 from_, vec3 faces, vec3 q, float px, inout vec3 color, inout float glow) {
  bool near_ = params[2] > .5, other_ = faces.x < 0.;
  vec3 m, eye = -normalize(from_);
  if (other_ || (!near_ && glow > 1.2)) m = normalize(cross(dFdx(from_), dFdy(from_)));
  else {
    m = faces * 2. - 1.;
    // (in the list of those far off each is turned in its own way: straight up, and toward the stone, for all of them lie on one line with that)
    if (!near_) {
      float c = cos(signals[13]);
      vec3 up_ = normalize(q), stone_ = vec3(c * sin(signals[9]), sin(signals[13]), c * cos(signals[9])), on_ = normalize(stone_ - up_ * dot(stone_, up_) + 1e-5);
      m = cross(up_, on_) * m.x + up_ * m.y + on_ * m.z;
    }
    m = normalize(mat3(model) * m);
  }
  if (dot(m, eye) < 0.) m = -m;
  round_ = m;
  float night_ = 1. - dayAt(skyUp), on = clamp(dot(m, eye), 0., 1.), edge = pow(1. - on, 3.), lamp_ = lamplight(q);
  if (glow > 1.2) {
    // (the edge between its plates and what is hot under them wanders, or one would see the corners that it goes along: so little that nothing comes off it.
    // And it is as soft as a pixel)
    glow += max(0., 1. - 2.2 * abs(glow - 2.)) * (.13 * (grain(q * .8 + 3.) - .45) + .20 * (mix(.5, grain(q * 1.9 + 9.), seen(.53, px)) - .45) + .08 * (mix(.5, grain(q * 5.3), seen(.19, px)) - .5));
    float hot_ = clamp((glow - 2.) / max(fwidth(glow), 1e-4) + .5, 0., 1.), lit_ = glow;
    color = vec3(0.); glow = 0.;
    if (hot_ > 0.) {
      // hottest in threads that wind about, duller between them and toward its edges
      float a = 1. - abs(2. * grain(q * .55 + 1.4 * grain(q * .9) + vec3(0., time * .02, 0.)) - 1.), b = 1. - abs(2. * grain(q * 1.7 + 30.) - 1.);
      float heat = clamp(.18 + .75 * pow(a, 3.) + .35 * pow(b, 4.) - .35 * edge, 0., 1.);
      color = mix(mix(FIRE * FIRE * .35, FIRE, smoothstep(.1, .55, heat)), mix(FIRE, vec3(1., .96, .86), .8), smoothstep(.55, 1., heat)) * hot_;
      glow = (.55 + 1.1 * heat) * hot_;
    }
    if (hot_ < 1.) {
      vec3 plate_ = STONE * (.35 + .5 * grain(q * 1.1) + .3 * (mix(.5, grain(q * 4.7), seen(.2, px)) - .5));
      // (what is hot below lights their sides toward the cracks, and shows in finer ones that run on across some of them)
      float crack_ = 1. - abs(2. * grain(q * .42 + .5 * grain(q * 1.3) + 70.) - 1.), fine_ = smoothstep(.90 - .5 * px, .985, crack_) * smoothstep(.42, .62, grain(q * .23 + 20.)) * seen(.4, px);
      color += mix(plate_, FIRE, fine_ * .8) * (1. - hot_);
      glow += (.33 * smoothstep(1.75, 2., lit_) * (.3 + .7 * night_) * grain(q * .8) + 1.1 * fine_) * (1. - hot_);
    }
    return;
  }
  float thin_ = clamp(glow, 0., 1.), heat = other_ ? 0. : near_ ? params[0] : lot_ < 1. ? .02 + .34 * lot_ * lot_ : 0., day = dayAt(skyUp), sunlit = smoothstep(-.1, .15, dot(skyUp, sun));
  // what it mirrors, more toward its edges
  float mirror = .05 + .95 * pow(1. - on, 4.);
  vec3 seen_ = about(reflect(-eye, m), day, .03);
  // and what comes through, bent: the deeper the glass, the more of it is lost, the light colors last
  vec3 tint = mix(MARKS, vec3(1.), .18), left_ = exp(-(1.06 - tint) * mix(9., .9, smoothstep(.1, 1., thin_)) * (.55 + .45 / (on + .3))), through_ = about(normalize(mix(-eye, -m, .45)), day, .16) * left_;
  // the sun in it: some that is scattered within, all that one sees through a thin edge against it, and a sharp point
  float wrap = .5 + .5 * dot(m, sun), against = pow(max(0., dot(-eye, sun)), 4.), glint = max(0., dot(reflect(-sun, m), eye));
  vec3 sun_ = vec3(1.18, 1.10, .98) * sunlit, within = mix(MOST, tint, .15 + .85 * thin_) * mix(.035, .12, thin_ * thin_) * (wrap * wrap * sun_ + .10 * (1. - .6 * night_));
  vec3 all_ = mix(through_ + within, seen_ * 1.25, mirror) + sun_ * (pow(glint, 500.) * 8. + .35 * pow(glint, 50.)) + tint * sun_ * against * thin_ * (.25 + .9 * (1. - on));
  // its own heat, which shows along its edges and where it is thin, and the light of the stone
  float rim_ = (1. - on) * (1. - on), own = heat * (.25 + .75 * night_) * (.12 + 2.3 * rim_ + .45 * thin_ * thin_);
  all_ += FIRE * own * 1.5 + FIRE * tint * min(lamp_, 3.) * (.015 + .13 * rim_ + .05 * thin_ * thin_) * (.4 + .6 * night_);
  // (and by night a faint edge of light on every one, so that the next is found from the one before)
  all_ += mix(FIRE, tint, .5) * night_ * (other_ ? .3 : 1.) * (.42 * rim_ + .17 * thin_ * thin_);
  // and by night each drop on its rim is a small lamp (with its thread and the tip of its stem: nothing else is as thin), and its foot has a light in it, far
  // fainter: more so the more heat it has kept. (Where the glass is nearly white a lamp as bright as that would be a white disc)
  if (!other_) all_ += FIRE * night_ * (.6 + 1.4 * heat) * (smoothstep(.97, 1., thin_) * (2. - pale_()) * (.7 + 1.5 * on * on) + .75 * pale_() * exp(-7. * thin_) * (.6 + .8 * grain(q * .21)));
  clear_ = vec4(all_, 1.);
  color = tint; glow = near_ ? -params[0] : 0.;
}
void scenery(vec3 from_, inout vec3 color, inout float glow) {
  int sort = sort_();
  vec3 q = transpose(mat3(model)) * (from_ - model[3].xyz) / unit;
  // (what stands along a long thing is drawn by itself near by, and says where it is: \`stands_where\` in src/scatter.blood)
  if ((signals[12] < 0. || sort == ARCHES || sort == SLABS || sort == LAYERED || sort == CANYONS) && params[2] > .5) q = vec3(params[4], params[5], params[6]) * spot.x + vec3(params[7], params[8], params[9]) * spot.y + vec3(params[10], params[11], params[12]) * spot.z + vec3(params[13], params[14], params[15]);
  float px = max(length(dFdx(from_)), length(dFdy(from_))) / unit, other, pale;
  if (glow > 3.5) { glow -= 4.; glassy(from_, own_.x > 0. ? color / own_ : color, q, px, color, glow); return; }
  // (each thing has a tint of its own by now)
  vec3 made = color / max(own_, .01);
  other = step(.25, made.b - made.r);
  // (where a stone skipped the other crowns are of the same glass)
  if (sort == SPLASHED && signals[12] < 0.) { glow = mix(.15, .6, other * made.b); glassy(from_, vec3(-1.), q, px, color, glow); return; }
  pale = other > .5 ? color.b : color.g;
  float n = .5 * mix(.5, grain(q * 1.3), seen(.77, px)) + .3 * mix(.5, grain(q * 5.1), seen(.2, px)) + .2 * mix(.5, grain(q * 19.), seen(.05, px));
  // for whoever stops beside it: its grain, and cracks in it, down to a few metres
  if (px < .012) {
    float close = 1. - smoothstep(.004, .012, px), vein = 1. - abs(2. * grain(q * 3.3 + 1.5 * grain(q * 7.) + 50.) - 1.);
    n += close * (.42 * (mix(.5, grain(q * 57.), seen(.018, px)) - .5) + .34 * (mix(.5, grain(q * 171.), seen(.006, px)) - .5) - .16 * smoothstep(.955 - 2. * px, .995, vein));
  }
  vec3 stone = STONE;
  float bed = signals[16];
  if (bed > 0.) {
    float x = (length(q) - stretch) / bed + .5 * grain(q * .4), w = clamp(fwidth(x), 1e-3, 4.), i = floor(x), a = three(vec3(i + 128., 7., 5.)).x, b = three(vec3(i + 129., 7., 5.)).x;
    float t = mix(mix(a, b, smoothstep(1. - min(.9, .15 + w), 1., fract(x))), .5, smoothstep(.7, 2.5, w));
    stone = mix(stone, sort == LAYERED ? MOST : MARKS, smoothstep(.55, .85, t) * .6) * (.72 + .56 * t) * (.62 + .76 * thin((length(q) - stretch) / bed, q, fwidth(length(q)) / bed));
  }
  // the crystals of a wall or a covered way (src/worlds/7_wall.blood) shine by night alone, each group in its own measure, and along some stretches, now on one side
  // and now on the other, hardly at all: so the same piece of it is never the same twice. (The crust that they grow out of glows less, and is far fainter yet.)
  // They shine in the strongest of the planet's colors, each face in its own measure, or they would be holes cut in the dark
  vec3 face_ = cross(dFdx(from_), dFdy(from_));
  float rise_ = fwidth(length(q));
  bool crystal = glow > .02 && (sort == ARCHES || sort == SLABS || sort == LAYERED || sort == CANYONS);
  float night_ = 0.;
  vec3 tint = MARKS;
  if (crystal) {
    vec3 up_ = normalize(from_ - model[3].xyz), m = normalize(face_);
    if (dot(m, from_) > 0.) m = -m;
    night_ = 1. - smoothstep(.02, .5, dayAt(up_));
    glow *= night_ * (.07 + .93 * smoothstep(.27, .42, grain(q * .12 + 90.))) * smoothstep(.18, .62, grain(q * 1.1)) * min(1.9, glow * glow * 1.5);
    float side = dot(m, normalize(cross(up_, vec3(.36, .48, .8)))), high = dot(m, up_);
    float facet = pow(.5 + .38 * side + .12 * high, 1.5);
    glow = min(glow, 1.4) * (.14 + 1.2 * facet);
    float most = 0.;
    for (int i = 0; i < 4; i++) { vec3 c = tone(i); float top = max(c.r, max(c.g, c.b)), much = (top - min(c.r, min(c.g, c.b))) / max(top, .01) + .01; if (much > most) { most = much; tint = c / max(top, .01); } }
    // (paler where it is bright, as what shines is)
    tint = mix(tint * tint, vec3(1.), .10 + .30 * facet);
  }
  // what is left of a plain over a covered way (src/worlds/7_cover.blood), green in the model, looks as that does beside it: the same sums as in \`layered\` and \`common_\`
  bool sandy = (sort == LAYERED || sort == CANYONS) && made.g - max(made.r, made.b) > .25;
  if (sandy) {
    pixel_ = px;
    vec3 d = normalize(q), p = (q + 30.) * .3, p2 = TURN * p * 2.07 + 13.;
    if (sort == LAYERED) {
      float x = (length(q) - stretch) / 1.7 + .30 * (drift_(q, .05) - .5), w = clamp(rise_ / 1.7, 1e-3, 4.), i = floor(x), grit = drift_(q + 30., .3);
      int a = int(three(vec3(i + 128., 3., 5.)).x * 4.), b = int(three(vec3(i + 129., 3., 5.)).x * 4.);
      stone = mix(mix(tone(a), tone(b), smoothstep(1. - min(.9, .12 + w), 1., fract(x))), .25 * (MOST + ELSE_ + MARKS + STONE), smoothstep(.7, 2.5, w));
      stone = mix(stone, MARKS * .95, .55 * smoothstep(.3, .7, grit)) * (.52 + .5 * grit);
    } else {
      float grit = .045 + .51 * mix(.5, grain(p), seen(3.3, px)) + .26 * mix(.5, grain(p2), seen(1.6, px)) + .14 * mix(.5, grain(TURN * p2 * 2.03), seen(.8, px));
      vec3 l = (q + 210.) * .06;
      float patch_ = .64 * mix(.5, grain(l), seen(16.7, px)) + .36 * mix(.5, grain(TURN * l * 2.3 + 13.), seen(7.2, px));
      stone = MARKS * (.58 + .52 * grit + .30 * (patch_ - .5));
    }
    // (and the grain that the ground has near by, which is relief there and is only painted here)
    stone *= 1. + .20 * (mix(.5, grain(TURN * q * 2.), seen(.5, px)) - .5) + .26 * (mix(.5, grain(q * 6.), seen(.167, px)) - .5) + .26 * (mix(.5, grain(TURN * q * 28.), seen(.036, px)) - .5);
    vec3 o = q * .011;
    if (bodied()) stone = lowest(stone, patched(toPatch(d), .64 * mix(.5, grain(o), seen(91., px)) + .36 * mix(.5, grain(TURN * o * 2.3 + 13.), seen(39., px))));
  }
  // (and what has a light in it, in the halls of src/worlds/7_halls.blood; or is stone that such a light falls on: by day that is hardly seen)
  vec3 second = glow > .02 && sort == SINKS && glow < .5 ? mix(STONE, FIRE, mix(.85, .16, dayAt(normalize(from_ - model[3].xyz)))) : glow > .02 && (sort == SINKS || sort == GLACIERS) ? FIRE : glow > .02 && sort == COLUMNS ? MARKS * 1.5 : sort == GLACIERS ? ELSE_ : sort == SPRINGS ? ELSE_ : sort == SPLASHED ? MARKS : sort == FROZEN || sort == SALT ? mix(STONE, FIRE, .45) : sort == BURNING || sort == BALLS ? FIRE : mix(MARKS, tint, night_);
  color = sandy ? stone : mix(stone, second, other) * pale * max(.12, .55 + .9 * n);
  float shine = signals[17];
  if (shine > 0. && glow < .5) {
    vec3 m = normalize(cross(dFdx(from_), dFdy(from_))), eye = -normalize(from_);
    if (dot(m, eye) < 0.) m = -m;
    float edge = pow(1. - max(0., dot(m, eye)), 3.), glint = pow(max(0., dot(reflect(-sun, m), eye)), 40.);
    color = mix(color, horizon(reflect(-eye, m)), edge * shine * .55) + glint * shine * .8;
    // light goes through what is ice, or salt, or glass
    if (sort == FROZEN || sort == SALT || sort == SPLASHED || sort == GLACIERS) glow += (.10 + .35 * other) * shine * (sort == GLACIERS ? 3. * other : 1.) * (.3 + .7 * pow(max(0., dot(-eye, sun)), 2.));
  }
  if (signals[12] < 0.) glow += lamplight(q) * (.7 + 1.1 * (1. - dayAt(skyUp)));
}`,
};
