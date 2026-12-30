// The bare planets beyond home. What sort one is, its colors and how its ground is
// marked are chosen in src/worlds/7_strange.blood, as its land is, and come in
// `signals`: nothing is chosen here, or two programs, or two chips, might not agree.
// What each part means: web/shaders/world.js.

const rgb = (hex) => `vec3(${[16, 8, 0].map((k) => (((parseInt(hex, 16) >> k) & 255) / 255).toFixed(3)).join(', ')})`;
/** Sets of colors, as GLSL, for 8_giant.js: \`name[set * n + i]\`. */
export const palettes = (name, sets) => `const vec3 ${name}[${sets.flat().length}] = vec3[](${sets.flat().map(rgb).join(', ')});`;

// the sorts that have something of their own here, as src/worlds/7_strange.blood numbers them
const SORTS = { STRUCK: 0, FROZEN: 1, BURNING: 2, LAYERED: 3, SALT: 4, SPRINGS: 9, SPLASHED: 10, SINKS: 12, BALLS: 14, GLACIERS: 15 };

export default {
  air: [0.6, 0.6, 0.6], night: [0.17, 0.18, 0.23], thick: 0.8, steep: true,

  begins: /* glsl */ `
${Object.entries(SORTS).map(([name, n]) => `const int ${name} = ${n};`).join(' ')}
int sort_() { return int(signals[0] + .5); }
vec3 tone(int i) { return vec3(signals[2 + i * 3], signals[3 + i * 3], signals[4 + i * 3]); }
// most of the ground, what else there is of it, its marks, its stone, and what glows
#define MOST tone(0)
#define ELSE_ tone(1)
#define MARKS tone(2)
#define STONE tone(3)
#define FIRE tone(4)
uniform vec3 eyeAt;
void begins() { AIR = tone(5); AIRS = signals[1]; }
// three numbers for a whole place, the same on every chip
vec3 three(vec3 g) {
  uvec3 v = uvec3(ivec3(g) & 255) * 1664525u + 1013904223u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  v ^= v >> 16u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  return vec3(v >> 8u) / 16777216.;
}
// thin beds in thick ones, none like the next: \`h\` is the height, in thick ones
float thin(float h, vec3 q) { float w = fwidth(h); return mix(.5, .6 * grain(vec3(h * 3.1, q.xz * .06)) + .4 * grain(vec3(h * 7.7, q.zy * .09 + 40.)), 1. - smoothstep(.08, .3, w)); }`,

  surface: /* glsl */ `
// small craters, one to a cell: how high the ground is for them, in cells
float pits(vec3 p) {
  vec3 c = floor(p - .5);
  float h = 0.;
  for (int i = 0; i < 8; i++) {
    vec3 g = c + vec3(i & 1, (i >> 1) & 1, i >> 2), a = three(g);
    float r = .10 + .30 * a.x * a.x, x = length(p - g - .5 - (a.zyx - .5) * .6) / r, rim = (x - 1.) / .24;
    if (x < 1.7) h += r * ((x < 1. ? max(x * x - 1., -.7) * .30 : 0.) + .12 * exp(-rim * rim));
  }
  return h;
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
// cracks between plates, \`f\` of them to a km: how dark, and how deep, one is here
vec2 cracks(vec3 q, float f, float grainy) {
  float there = seen(.6 / f, grainy);
  if (there <= 0.) return vec2(0.);
  float d = brink(q * f + .35 * grain(q * f * 1.5));
  return vec2((1. - smoothstep(.02, .07 + grainy * f * 1.5, d)) * there, exp(-d * d * 500.) * seen(.08 / f, grainy));
}

void struck(in Site s, inout Skin k) {
  float rough = drift_(s.q, .11), broad = drift_(s.q + 300., .012);
  k.color = mix(MOST, ELSE_, smoothstep(.12, .92, s.wear + (rough - .5) * .9)) * (.42 + .45 * rough + .45 * broad);
  // what was thrown out lies in streaks away from where it was struck
  float streak = drift_(s.q * 1.7 + 90., .16);
  k.color = mix(k.color, MARKS, smoothstep(.25, 1.05, s.matter * (.45 + 1.1 * streak)) * .75);
  if (s.range < 70.) {
    float near_ = 1. - smoothstep(30., 70., s.range), h = 0.;
    for (int i = 0; i < 3; i++) { float f = i == 0 ? .14 : i == 1 ? .5 : 2., there = seen(.4 / f, s.grainy); if (there > 0.) h += pits((i == 0 ? s.q : s.p) * f + float(i) * 19.) / f * there; }
    k.bump += h * near_ + .010 * fine(s, 8.) + .003 * fine(s, 32.);
    k.color *= 1. + near_ * (clamp(h * 1.6, -.35, .25) + .22 * (fine(s, 4.) - .5) + .22 * (fine(s, 32.) - .5));
  }
}
void frozen(in Site s, inout Skin k) {
  float broad = drift_(s.q, .010), grit = drift_(s.q + 70., .22);
  vec3 ice = MOST, line = ELSE_, raft = MARKS;
  // cracks between the great ones, finer and finer, and all of them old
  vec2 one = cracks(s.q, .050, s.grainy), two = cracks(s.q + 500., .19, s.grainy);
  float web = max(.8 * one.x, .55 * two.x);
  k.color = mix(ice * (.42 + .52 * broad + .16 * grit), raft * (.5 + .6 * grit), s.matter * .75);
  float stain = smoothstep(.12, .9, s.wear * (.75 + .5 * grit));
  k.color = mix(k.color, line, clamp(stain * .85 + web * .55, 0., .95));
  // where a plate was driven up its edge shows, and what light goes through it
  k.color = mix(k.color, mix(raft, FIRE, .3), .55 * (1. - smoothstep(.55, .9, s.flat_)));
  k.shine = .5 * (1. - stain) * (1. - .7 * s.matter);
  k.bump += .02 * fine(s, 4.) + .006 * fine(s, 16.) - .22 * one.y - .10 * two.y;
  if (s.range < 60.) {
    vec2 hair = cracks(s.p, 1., s.grainy) * (1. - smoothstep(25., 60., s.range));
    k.color = mix(k.color, line * .8 + ice * .1, hair.x * .35);
    k.color *= .9 + .2 * fine(s, 16.);
    k.bump -= .018 * hair.y;
  }
  // the sea under it is not quite dark, and by night it shows where the lid is thin
  float dark_ = 1. - dayAt(normalize(mat3(model) * s.up));
  k.glow += mix(raft, FIRE, .6) * (stain * .22 + web * .12) * dark_;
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
  k.bump += .03 * fine(s, 2.) * (1. - lake) + .012 * fine(s, 8.) + .004 * fine(s, 32.);
}
void layered(in Site s, inout Skin k) {
  // each bed has a color, and they come in no order; from too far off to tell them
  // apart there is what they come to together
  float x = s.height / 1.7 + .30 * (drift_(s.q, .05) - .5), w = clamp(fwidth(x), 1e-3, 4.), i = floor(x);
  int a = int(three(vec3(i + 128., 3., 5.)).x * 4.), b = int(three(vec3(i + 129., 3., 5.)).x * 4.);
  vec3 bed = mix(tone(a), tone(b), smoothstep(1. - min(.9, .12 + w), 1., fract(x)));
  vec3 all_ = .25 * (MOST + ELSE_ + MARKS + STONE);
  k.color = mix(bed, all_, smoothstep(.7, 2.5, w));
  // thin ones show where they are cut
  float cut = 1. - smoothstep(.80, .97, s.flat_), grit = drift_(s.q + 30., .3);
  float fine_ = thin(s.height / 1.7, s.q);
  k.color *= 1. - cut * (.28 - .9 * (fine_ - .5));
  k.color = mix(k.color, MARKS * .95, s.matter * .55 * (1. - cut) * smoothstep(.3, .7, grit));
  k.color *= .52 + .5 * grit;
  k.bump += .10 * fine_ * cut + .02 * fine(s, 4.) + .006 * fine(s, 16.) + .002 * fine(s, 64.);
  k.shine = .10 * (1. - cut);
}
// noise of two octaves, where five are too dear
float lumps(vec3 q, float f) { return .64 * mix(.5, grain(q * f), seen(1. / f, pixel_)) + .36 * mix(.5, grain(TURN * q * f * 2.3 + 13.), seen(.43 / f, pixel_)); }
// the others are made of the same few things, each in its own measure: STRANGE_SKIN
void common_(in Site s, int sort, inout Skin k) {
  float broad = lumps(s.q, .012), patch_ = lumps(s.q + 210., .06), grit = drift_(s.q + 30., .3), wall = 1. - smoothstep(.70, .94, s.flat_);
  bool wet = sort == SPRINGS || sort == SINKS;
  float much = wet ? .1 : .5, other = smoothstep(.2, .8, s.wear + (patch_ - .5) * much), marked = smoothstep(.2, .8, s.matter + (grit - .5) * much);
  vec3 dry = mix(MOST * (.78 + .44 * broad), STONE, wall * .85);
  float bed = signals[20];
  if (bed > 0.) {
    // beds, where they are cut: some paler, some darker, and thin ones in them
    float x = s.height / bed + .35 * (patch_ - .5), w = clamp(fwidth(x), 1e-3, 4.), i = floor(x), a = three(vec3(i + 128., 7., 5.)).x, b = three(vec3(i + 129., 7., 5.)).x;
    float tone_ = mix(mix(a, b, smoothstep(1. - min(.9, .15 + w), 1., fract(x))), .5, smoothstep(.7, 2.5, w));
    float cut = signals[21] * (1. - smoothstep(.86, .985, s.flat_));
    dry *= 1. + cut * ((tone_ - .5) * 1.1 + .9 * (thin(s.height / bed, s.q) - .5));
    dry = mix(dry, MARKS, cut * smoothstep(.66, .8, tone_) * .5);
    k.bump += .10 * cut * thin(s.height / bed, s.q);
  }
  vec3 color = mix(dry, ELSE_, other);
  color = mix(color, MARKS, marked * (sort == SINKS ? 0. : 1.) * (1. - wall * .6));
  color *= .58 + .52 * grit + .30 * (patch_ - .5);
  float shine = signals[26], rough = signals[27];
  if (sort == SPRINGS || sort == SINKS || sort == SALT) {
    // water: clear where it is shallow, and as smooth as can be
    float pool = sort == SALT ? marked : smoothstep(.25, .6, s.wear);
    vec3 deep = sort == SALT ? MARKS : ELSE_;
    float slow = grain(s.q * .5 + vec3(0., time * .05, 0.));
    color = mix(color, deep * (.75 + .25 * slow), pool);
    shine = mix(shine, mix(.45, .95, seen(1.2, s.grainy)), pool);
    rough *= 1. - pool;
    k.glow += FIRE * pool * (sort == SINKS ? .10 + .20 * smoothstep(.5, 1., s.wear) : .05) * (1. - .55 * dayAt(normalize(mat3(model) * s.up)));
  }
  if (signals[23] > 0.) {
    vec2 one = cracks(s.q, signals[22], s.grainy);
    float where_ = sort == GLACIERS ? other : 1.;
    color *= 1. - signals[23] * where_ * one.x * .45;
    k.bump -= .10 * signals[23] * where_ * one.y / (1. + signals[22] * 4.);
    if (sort == GLACIERS) { shine *= other; color = mix(color, FIRE * .8, one.x * other * .35); }
  }
  if (sort == GLACIERS) { float snow = smoothstep(2.5, 6., s.height + 3. * (patch_ - .5)) * smoothstep(.62, .84, s.flat_); color = mix(color, ELSE_ * (.8 + .25 * grit), snow); }
  if (signals[24] > 0. && s.grainy < .2) {
    // ripples in what is loose
    float x = dot(s.q, vec3(1.9, 1.1, -1.5)) + 1.5 * grain(s.q * .8), wave_ = abs(2. * fract(x) - 1.), there = seen(.17, s.grainy) * signals[24] * (sort == 6 ? s.matter : 1. - .5 * s.wear) * (1. - wall);
    k.bump += .035 * there * wave_ * wave_;
    color *= 1. + .13 * there * (wave_ - .5);
  }
  if (sort == SPLASHED) {
    // it is as black as it is deep, and the rings are thin enough for light to go through
    color = mix(MOST * (.7 + .5 * broad), ELSE_, s.wear * .8);
    color = mix(color, MARKS, s.matter * s.matter * .55);
    k.glow += FIRE * (.10 * s.matter * s.matter + .05 * s.wear) * (.35 + .65 * (1. - dayAt(normalize(mat3(model) * s.up))));
  }
  k.color = color * (1. + rough * (.18 * (fine(s, 4.) - .5) + .22 * (fine(s, 24.) - .5)));
  k.shine = shine;
  k.bump += rough * (.03 * fine(s, 2.) + .010 * fine(s, 8.) + .003 * fine(s, 32.));
}
void surface(in Site s, inout Skin k) {
  int sort = sort_();
  if (sort == STRUCK) struck(s, k); else if (sort == FROZEN) frozen(s, k); else if (sort == BURNING) burning(s, k); else if (sort == LAYERED) layered(s, k); else common_(s, sort, k);
}`,

  // What stands there is of the stone it stands on. White in a model is that, and blue what
  // else it is made of: src/worlds/7_things.blood
  scenery: /* glsl */ `
void scenery(vec3 from_, inout vec3 color, inout float glow) {
  int sort = sort_();
  vec3 q = transpose(mat3(model)) * (from_ - model[3].xyz) / unit;
  float px = max(length(dFdx(from_)), length(dFdy(from_))) / unit, other, pale;
  // (each thing has a tint of its own by now)
  vec3 made = color / max(own_, .01);
  other = step(.25, made.b - made.r); pale = other > .5 ? color.b : color.g;
  float n = .5 * mix(.5, grain(q * 1.3), seen(.77, px)) + .3 * mix(.5, grain(q * 5.1), seen(.2, px)) + .2 * mix(.5, grain(q * 19.), seen(.05, px));
  // for whoever stops beside it: its grain, and cracks in it, down to a few metres
  if (px < .012) {
    float close = 1. - smoothstep(.004, .012, px), vein = 1. - abs(2. * grain(q * 3.3 + 1.5 * grain(q * 7.) + 50.) - 1.);
    n += close * (.42 * (mix(.5, grain(q * 57.), seen(.018, px)) - .5) + .34 * (mix(.5, grain(q * 171.), seen(.006, px)) - .5) - .16 * smoothstep(.955 - 2. * px, .995, vein));
  }
  vec3 stone = STONE;
  float bed = signals[28];
  if (bed > 0.) {
    float x = (length(q) - stretch) / bed + .5 * grain(q * .4), w = clamp(fwidth(x), 1e-3, 4.), i = floor(x), a = three(vec3(i + 128., 7., 5.)).x, b = three(vec3(i + 129., 7., 5.)).x;
    float t = mix(mix(a, b, smoothstep(1. - min(.9, .15 + w), 1., fract(x))), .5, smoothstep(.7, 2.5, w));
    stone = mix(stone, sort == LAYERED ? MOST : MARKS, smoothstep(.55, .85, t) * .6) * (.72 + .56 * t) * (.62 + .76 * thin((length(q) - stretch) / bed, q));
  }
  vec3 second = sort == GLACIERS ? ELSE_ : sort == SPRINGS ? ELSE_ : sort == SPLASHED ? MARKS : sort == FROZEN || sort == SALT ? mix(STONE, FIRE, .45) : sort == BURNING || sort == BALLS ? FIRE : MARKS;
  color = mix(stone, second, other) * pale * max(.12, .55 + .9 * n);
  float shine = signals[29];
  if (shine > 0. && glow < .5) {
    vec3 m = normalize(cross(dFdx(from_), dFdy(from_))), eye = -normalize(from_);
    if (dot(m, eye) < 0.) m = -m;
    float edge = pow(1. - max(0., dot(m, eye)), 3.), glint = pow(max(0., dot(reflect(-sun, m), eye)), 40.);
    color = mix(color, horizon(reflect(-eye, m)), edge * shine * .55) + glint * shine * .8;
    // light goes through what is ice, or salt, or glass
    if (sort == FROZEN || sort == SALT || sort == SPLASHED || sort == GLACIERS) glow += (.10 + .35 * other) * shine * (sort == GLACIERS ? 3. * other : 1.) * (.3 + .7 * pow(max(0., dot(-eye, sun)), 2.));
  }
}`,
};
