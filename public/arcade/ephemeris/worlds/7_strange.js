// The bare planets beyond home, of four sorts: struck, frozen, burning and
// layered. Which one a planet is, and its colors, come from its number (`seed`),
// as its ground does in src/worlds/7_strange.blood. What each part means:
// web/shaders/world.js.

/** Numbers of a planet's own, 0..1, and a choice of `n` things. */
export const NUMBERS = /* glsl */ `
float number(float k) { return fract(sin(seed * 12.9898 + k * 78.233) * 43758.5453); }
int choice(float k, float n) { return int(min(n - 1., floor(number(k) * n))); }`;

const rgb = (hex) => `vec3(${[16, 8, 0].map((k) => (((parseInt(hex, 16) >> k) & 255) / 255).toFixed(3)).join(', ')})`;
/** Sets of colors, as GLSL: \`name[set * n + i]\`. */
export const palettes = (name, sets) => `const vec3 ${name}[${sets.flat().length}] = vec3[](${sets.flat().map(rgb).join(', ')});`;

// for each sort, sets of three: what most of it is, what the rest is, its marks
const STRUCK = [['8b8680', '34323a', 'd6d0c4'], ['94694c', '3a2620', 'dcb490'], ['6a7a8c', '232a3a', 'c4d6e6'], ['7c8468', '2c3630', 'd0d6a4'], ['80667e', '2e2338', 'dcc0da']];
const FROZEN = [['dfe9ef', '8a4a30', '9cb2c6'], ['c6e4de', '0e5a62', '74a8a6'], ['ece0d2', '6e1c38', 'c09a98'], ['b6cdf4', '1c2674', '6c82be'], ['e6e8d6', '4a5c16', 'a8aa7a']];
const BURNING = [['c69e3a', 'e2d29c', '8e3a14'], ['5a6266', 'a2a692', '221c22'], ['8a4c38', 'bc8a68', '34141a'], ['b4b8a8', 'dcdccc', '504c2a']];
const FIRES = [['ff5a10', '40ffa0', '5a90ff', 'ffb428']];
const LAYERED = [['dcbc8e', '9e4826', 'cc8840', '4c2c22'], ['1a5c48', '4c9e76', 'b8dcb2', '0a2e2c'], ['223476', '5a76b8', 'dacca0', '12183a'], ['cc8484', '8c3e58', 'ecd2c2', '4c2438'], ['7a708e', '3e3452', 'dca458', 'aea8b8']];

export default {
  air: [0.6, 0.6, 0.6], night: [0.17, 0.18, 0.23], thick: 0.8,

  // how each sort's air is: the struck have none at all. The amounts are those of
  // strange_air in the Blood
  begins: /* glsl */ `
${NUMBERS}
${palettes('STRUCK', STRUCK)} ${palettes('FROZEN', FROZEN)} ${palettes('BURNING', BURNING)} ${palettes('FIRES', FIRES)} ${palettes('LAYERED', LAYERED)}
int sort_() { return int(mod(seed, 4.)); }
void begins() {
  int sort = sort_();
  if (sort == 0) { AIR = vec3(0.); AIRS = 0.; }
  else if (sort == 1) { AIR = mix(vec3(.5, .62, .78), FROZEN[choice(1., 5.) * 3 + 2], .4); AIRS = .35; }
  else if (sort == 2) { AIR = mix(vec3(.4), BURNING[choice(1., 4.) * 3], .7); AIRS = .6; }
  else AIR = mix(vec3(.55), LAYERED[choice(1., 5.) * 4 + 2], .75);
}`,

  surface: /* glsl */ `
vec3 three(vec3 g) { return fract(sin(vec3(dot(g, vec3(127.1, 311.7, 74.7)), dot(g, vec3(269.5, 183.3, 246.1)), dot(g, vec3(113.5, 271.9, 124.6)))) * 43758.5453); }
// small craters, one to a cell: how high the ground is for them, in cells
float pits(vec3 p) {
  vec3 c = floor(p - .5);
  float h = 0.;
  for (int i = 0; i < 8; i++) {
    vec3 g = c + vec3(i & 1, (i >> 1) & 1, i >> 2), a = three(mod(g, 512.));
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
    vec3 g = c + vec3(i & 1, (i >> 1) & 1, i >> 2), o = g + .5 + .62 * (three(mod(g, 512.)) - .5) - p;
    float d = dot(o, o);
    if (d < one) { two = one; one = d; } else two = min(two, d);
  }
  return sqrt(two) - sqrt(one);
}
// cracks between plates, \`f\` of them to a km: how dark, and how deep, one is here
vec2 cracks(vec3 q, float f, float grainy) {
  float there = seen(.6 / f, grainy);
  if (there <= 0.) return vec2(0.);
  float d = brink(q * f + .35 * grain(q * f * 1.7));
  return vec2((1. - smoothstep(.02, .07 + grainy * f * 1.5, d)) * there, exp(-d * d * 500.) * seen(.08 / f, grainy));
}

void struck(in Site s, inout Skin k) {
  int set = choice(1., 5.) * 3;
  float rough = drift_(s.q, .11), broad = drift_(s.q + 300., .012);
  vec3 high = STRUCK[set], low = STRUCK[set + 1], marks = STRUCK[set + 2];
  k.color = mix(high, low, smoothstep(.12, .92, s.wear + (rough - .5) * .9)) * (.42 + .45 * rough + .45 * broad);
  // what was thrown out lies in streaks away from where it was struck
  float streak = drift_(s.q * 1.7 + 90., .16);
  k.color = mix(k.color, marks, smoothstep(.25, 1.05, s.matter * (.45 + 1.1 * streak)) * .75);
  if (s.range < 70.) {
    float near_ = 1. - smoothstep(30., 70., s.range), h = 0.;
    for (int i = 0; i < 3; i++) { float f = vec3(.14, .5, 2.)[i], there = seen(.4 / f, s.grainy); if (there > 0.) h += pits(s.p * f + float(i) * 19.) / f * there; }
    k.bump += h * near_ + .010 * fine(s, 8.) + .003 * fine(s, 32.);
    k.color *= 1. + near_ * (clamp(h * 1.6, -.35, .25) + .22 * (fine(s, 4.) - .5) + .22 * (fine(s, 32.) - .5));
  }
}
void frozen(in Site s, inout Skin k) {
  int set = choice(1., 5.) * 3;
  float broad = drift_(s.q, .010), grit = drift_(s.q + 70., .22);
  vec3 ice = FROZEN[set], line = FROZEN[set + 1], raft = FROZEN[set + 2];
  // cracks between the great ones, finer and finer, and all of them old
  vec2 one = cracks(s.q, .050, s.grainy), two = cracks(s.q + 500., .19, s.grainy);
  float web = max(.8 * one.x, .55 * two.x);
  k.color = mix(ice * (.42 + .52 * broad + .16 * grit), raft * (.5 + .6 * grit), s.matter * .75);
  float stain = smoothstep(.12, .9, s.wear * (.75 + .5 * grit));
  k.color = mix(k.color, line, clamp(stain * .85 + web * .55, 0., .95));
  k.shine = .5 * (1. - stain) * (1. - .7 * s.matter);
  k.bump += .02 * fine(s, 4.) + .006 * fine(s, 16.) - .22 * one.y - .10 * two.y;
  if (s.range < 60.) {
    vec2 hair = cracks(s.p, 1., s.grainy) * (1. - smoothstep(25., 60., s.range));
    k.color = mix(k.color, line * .8 + ice * .1, hair.x * .35);
    k.color *= .9 + .2 * fine(s, 16.);
    k.bump -= .018 * hair.y;
  }
  // the sea under it is not quite dark, and by night it shows where the lid is thin
  float dark_ = 1. - dayAt(normalize(mat3(model) * s.up)) * sunlight();
  k.glow += mix(raft, vec3(.35, .9, 1.), .6) * (stain * .22 + web * .12) * dark_;
}
void burning(in Site s, inout Skin k) {
  int pick_ = choice(1., 4.), set = pick_ * 3;
  float broad = drift_(s.q, .013), patch_ = drift_(s.q + 210., .045), grit = drift_(s.q + 30., .3);
  vec3 fire = FIRES[pick_];
  k.color = mix(BURNING[set], BURNING[set + 1], smoothstep(.40, .64, broad + .6 * (patch_ - .5))) * (.45 + .5 * grit);
  k.color = mix(k.color, BURNING[set + 2] * (.7 + .6 * grit), smoothstep(.12, .8, s.matter + .8 * (patch_ - .5)) * .9);
  // black round the fire
  k.color = mix(k.color, vec3(.03, .026, .03), smoothstep(.02, .25, s.wear));
  float lake = smoothstep(.45, .72, s.wear);
  if (lake > 0.) {
    // a crust that drifts on it, bright where it parts and along the shore
    vec3 p = s.q + vec3(time * .05, 0., time * .03);
    float part = pow(1. - abs(2. * grain(p * .35 + 2. * grain(p * .16)) - 1.), 5.) * .8 + .5 * pow(1. - abs(2. * grain(p * 1.3 + 7.) - 1.), 7.) * seen(.7, s.grainy);
    float hot = mix(.32, .10 + part, seen(2., s.grainy)) + .75 * smoothstep(.98, .72, s.wear);
    k.glow += fire * lake * (.12 + 1.15 * hot) + vec3(.5, .45, .3) * lake * pow(min(1., hot), 4.);
  }
  // it lights the walls and the air about it
  k.glow += fire * .30 * smoothstep(.0, .5, s.wear) * (1. - lake) + fire * .10 * s.matter * s.matter * (1. - .8 * dayAt(normalize(mat3(model) * s.up)));
  k.bump += .03 * fine(s, 2.) * (1. - lake) + .012 * fine(s, 8.) + .004 * fine(s, 32.);
}
void layered(in Site s, inout Skin k) {
  int set = choice(1., 5.) * 4;
  // each bed has a color, and they come in no order; from too far off to tell them
  // apart there is what they come to together
  float x = s.height / 1.7 + .30 * (drift_(s.q, .05) - .5), w = clamp(fwidth(x), 1e-3, 4.), i = floor(x);
  int a = int(mod(floor(hash(i + 40.) * 7. + i), 4.)), b = int(mod(floor(hash(i + 41.) * 7. + i + 1.), 4.));
  vec3 bed = mix(LAYERED[set + a], LAYERED[set + b], smoothstep(1. - min(.9, .12 + w), 1., fract(x)));
  vec3 all_ = .25 * (LAYERED[set] + LAYERED[set + 1] + LAYERED[set + 2] + LAYERED[set + 3]);
  k.color = mix(bed, all_, smoothstep(.7, 2.5, w));
  // thin ones show where they are cut
  float cut = 1. - smoothstep(.80, .97, s.flat_), grit = drift_(s.q + 30., .3);
  k.color *= 1. - .35 * cut * bands(s.height * 3.1) - .2 * cut * bands(s.height * 9.7 + .3);
  k.color = mix(k.color, LAYERED[set + 2] * .95, s.matter * .55 * (1. - cut) * smoothstep(.3, .7, grit));
  k.color *= .52 + .5 * grit;
  k.bump += .05 * bands(s.height * 3.1) * cut + .02 * fine(s, 4.) + .006 * fine(s, 16.) + .002 * fine(s, 64.);
  k.shine = .10 * (1. - cut);
}
void surface(in Site s, inout Skin k) {
  int sort = sort_();
  if (sort == 0) struck(s, k); else if (sort == 1) frozen(s, k); else if (sort == 2) burning(s, k); else layered(s, k);
}`,

  // the rocks are of the ground they lie on
  scenery: /* glsl */ `
void scenery(vec3 q, inout vec3 color, inout float glow) {
  int sort = sort_(), set = choice(1., sort == 2 ? 4. : 5.);
  vec3 stone = sort == 0 ? STRUCK[set * 3] : sort == 1 ? FROZEN[set * 3] * vec3(.86, .94, 1.) : sort == 2 ? mix(BURNING[set * 3 + 2], BURNING[set * 3], .3) : LAYERED[set * 4 + 1];
  color = stone * dot(color, vec3(1. / 3.)) * (.62 + .5 * grain(q / unit * 9.));
}`,
};
