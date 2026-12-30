// The giants beyond home: cloud to a great depth, in bands that a planet's number
// colors and counts, with a few storms in them that have lasted. The ship flies
// into it as into Storm Anchorage's. What each part means: web/shaders/world.js.
import { NUMBERS, palettes } from './7_strange.js';

// the bands' pale and dark, a third that comes between them, and the storms
const BANDS = [['e8d8bc', 'a8683e', 'c89a64', 'f4ece0'], ['c8dce4', '3c6a94', '7ea6c0', 'f0f6f6'], ['d8e0c0', '5c7c50', 'a0ae70', 'f6ecc4'], ['ecc8c4', '8a3c4c', 'c47c70', 'fae6d0'],
  ['d4ccea', '54468c', '9486c0', 'f0d8e8'], ['f0dca0', 'b07c1c', 'd8b050', 'fff4d6'], ['a8d8d0', '14606a', '4c9c98', 'e6f4e0'], ['c0bcc0', '4c464e', '868088', 'e8c4a0']];

export default {
  air: [0.7, 0.7, 0.7], night: [0.09, 0.09, 0.14], thick: 0.9,
  // inside, its own dark band is all there is
  murkAt: 'BANDS[choice(1., 8.) * 4 + 1] * .5 + .07', murky: 0.045,

  // the same sum as strange_swell in the Blood
  wave: /* glsl */ `
float wave(vec3 q) { return 1.5 * sin(dot(q, vec3(.031, .017, .024)) + .06 * time) + 1.1 * sin(dot(q, vec3(-.019, .047, .033)) - .05 * time) + .7 * sin(dot(q, vec3(.071, -.029, .052)) + .08 * time); }`,

  begins: /* glsl */ `
${NUMBERS}
${palettes('BANDS', BANDS)}
void begins() { AIR = mix(vec3(.62), BANDS[choice(1., 8.) * 4 + 2], .7); }`,

  // far down, something that glows, seen by whoever goes to look for it
  surface: /* glsl */ `
void surface(in Site s, inout Skin k) {
  float slow = drift_(s.q + vec3(0., time * .2, 0.), .05), vein = pow(1. - abs(2. * grain(s.q * .09 + slow * 2.) - 1.), 5.);
  vec3 tone = BANDS[choice(1., 8.) * 4 + 1];
  k.color = tone * .12;
  k.glow = mix(tone * .25, mix(vec3(1.3, .5, .16), tone * 2., .35), vein * .8 + .3 * smoothstep(.5, .8, slow)) * .8;
}`,

  flood: /* glsl */ `
// how high the clouds stand here, 0..1: swells, and heads on them, round above and
// creased where they meet, smaller ones on larger
float heads(vec3 q, float grainy) {
  vec3 w = stirred(q * vec3(1., 1.4, 1.), .03, 9.);
  float h = .16 + .52 * drift_(w, .036);
  h += .34 * mix(.4, abs(2. * grain(w * .085) - 1.), seen(5., grainy));
  h += .20 * mix(.4, abs(2. * grain(w * .21 + 9.) - 1.), seen(2., grainy));
  return h + .11 * mix(.4, abs(2. * grain(w * .55 + 23.) - 1.), seen(.8, grainy)) + .05 * (mix(.5, grain(w * 1.7), seen(.3, grainy)) - .5);
}
vec4 flood(in Site s, vec3 n, vec3 ray, float deep) {
  int set = choice(1., 8.) * 4;
  float y = s.up.y, many = 3.5 + 7. * number(2.), storm = 0.;
  vec3 q = s.up * stretch, at = q;
  // the storms, each an oval that turns what is near it
  for (int i = 0; i < 4; i++) {
    float k = float(i) * 7., lat = (number(k + 11.) - .5) * 1.3, lon = number(k + 12.) * 6.2832 + time * .0015 * (number(k + 13.) - .5), size = mix(.05, .21, pow(number(k + 14.), 2.));
    vec3 c = vec3(cos(lat) * sin(lon), sin(lat), cos(lat) * cos(lon)), east = normalize(vec3(c.z, 0., -c.x));
    if (dot(c, s.up) < .7) continue;
    vec2 o = vec2(dot(s.up, east) / 1.9, y - c.y) / size;
    float r = length(o), a = (lat > 0. ? 1. : -1.) * 5.5 * exp(-r * r * 1.4);
    vec2 to = vec2(cos(a) * o.x - sin(a) * o.y, sin(a) * o.x + cos(a) * o.y) - o;
    at += (east * to.x * 1.9 + vec3(0., to.y, 0.)) * size * stretch;
    float edge = drift_(at, .02) - .5;
    storm = max(storm, (1. - smoothstep(.55, 1.05, r + edge * .7)) * (.75 + .25 * cos(r * 17. + edge * 9.)));
  }
  // bands round it, frayed where two run past each other
  y = at.y / stretch;
  vec3 drawn = at * vec3(.45, 2.4, .45);
  float fray = drift_(drawn, .011) - .5, curl = drift_(stirred(at, .012, 26.) * vec3(.7, 1.5, .7), .028) - .5;
  float x = y * many + .34 * fray + .16 * curl, one = grain(vec3(x, 3.5, number(3.) * 90.)), two = grain(vec3(x * 2.7 + 9., 7.5, number(4.) * 90.));
  vec3 c = mix(BANDS[set + 1], BANDS[set], smoothstep(.40, .60, one + .25 * fray));
  c = mix(c, BANDS[set + 2], smoothstep(.52, .66, two + .4 * curl) * .85);
  c *= .55 + .75 * drift_(drawn + 300., .05) + .25 * drift_(drawn * 2.3, .05);
  // the poles are duller, and broken
  c = mix(c, mix(BANDS[set + 1], BANDS[set + 2], .5 + curl), smoothstep(.72, .97, abs(y)) * .7);
  c = mix(c, BANDS[set + 3], storm * .85);
  // its clouds have a sunny and a shady side
  vec3 up = mat3(model) * s.up, to = transpose(mat3(model)) * (sun - up * dot(sun, up)) * max(1.5, s.grainy * 2.);
  float h = heads(q, s.grainy), rise = heads(q + to, s.grainy) - h, high = dot(up, sun), day = dayAt(up) * sunlight();
  // (from orbit that is a fur of specks, and is left to the bands)
  float shape = mix(clamp(.40 + .85 * h - rise * 1.9, .25, 1.35), .88 + .25 * (h - .5), smoothstep(.8, 4., s.grainy));
  c = mix(c * mix(vec3(1.), BANDS[set + 1] * 1.2, .5), c, smoothstep(.25, .6, h));
  vec3 lit_ = c * (mix(vec3(1.05, .62, .40), vec3(1.06, 1.02, .96), smoothstep(.0, .45, high)) * day * (.35 + .75 * max(0., high)) * shape + NIGHT * 1.5 * shape);
  // lightning, somewhere, now and then
  vec3 cell_ = floor(q * .006);
  float spark = pow(max(0., sin(time * .9 + hash(dot(cell_, vec3(1., 57., 113.))) * 400.)), 220.) * (.6 + .4 * sin(time * 41.));
  lit_ += vec3(.55, .6, 1.) * spark * (1. - day) * (.2 + h) * exp(-dot(fract(q * .006) - .5, fract(q * .006) - .5) * 22.);
  return vec4(lit_, 1.);
}`,
};
