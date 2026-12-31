// The giants beyond home: cloud to a great depth, in one of eight forms: in bands, spun flat, with one
// great storm, with a figure about its pole, stirred, dark, smooth, or in cells. The form
// is a row of numbers in src/worlds/8_giant.blood, and all of them are painted by the same sum. The ship flies
// into it as into Storm Anchorage's. What each part means: web/shaders/world.js.
import { palettes } from './7_strange.js';

// the bands' pale and dark, a third that comes between them, and the storms
const BANDS = [['e8d8bc', 'a8683e', 'c89a64', 'f4ece0'], ['c8dce4', '3c6a94', '7ea6c0', 'f0f6f6'], ['d8e0c0', '5c7c50', 'a0ae70', 'f6ecc4'], ['ecc8c4', '8a3c4c', 'c47c70', 'fae6d0'],
  ['d4ccea', '54468c', '9486c0', 'f0d8e8'], ['f0dca0', 'b07c1c', 'd8b050', 'fff4d6'], ['a8d8d0', '14606a', '4c9c98', 'e6f4e0'], ['c0bcc0', '4c464e', '868088', 'e8c4a0']];

// what shines through the clouds of a dark one, a color for each set
const LIGHTS = ['e87838', '4a94e0', '84c860', 'd84a58', '8c62dc', 'e0a438', '3cc4a8', 'b86cc0'].map((hex) => [hex]);

export default {
  air: [0.7, 0.7, 0.7], night: [0.09, 0.09, 0.14], thick: 0.9,
  // inside, its own dark band is all there is
  murkAt: 'BANDS[set_() * 4 + 1] * .5 + .07', murky: 0.045,

  // the same sums as giant_swell and giant_low in the Blood
  slopes: true,
  wave: /* glsl */ `
float wave(vec3 q) { return -signals[20] * q.y * q.y / stretch + 1.5 * sin(dot(q, vec3(.031, .017, .024)) + .06 * time) + 1.1 * sin(dot(q, vec3(-.019, .047, .033)) - .05 * time) + .7 * sin(dot(q, vec3(.071, -.029, .052)) + .08 * time); }`,

  // its numbers are drawn in src/worlds/8_giant.blood, and come as signals
  begins: /* glsl */ `
int set_() { return int(signals[0] + .5); }
${palettes('BANDS', BANDS)}
${palettes('LIGHTS', LIGHTS)}
// (a dark one has its own light in its air)
void begins() { AIR = mix(mix(vec3(.62), BANDS[set_() * 4 + 2], .7), LIGHTS[set_()] * .5 + .06, signals[26] * .8); }`,

  // far down, something that glows, seen by whoever goes to look for it
  surface: /* glsl */ `
void surface(in Site s, inout Skin k) {
  float slow = drift_(s.q + vec3(0., time * .2, 0.), .05), vein = pow(1. - abs(2. * grain(s.q * .09 + slow * 2.) - 1.), 5.);
  vec3 tone = BANDS[set_() * 4 + 1];
  k.color = tone * .12;
  k.glow = mix(tone * .25, mix(vec3(1.3, .5, .16), tone * 2., .35), vein * .8 + .3 * smoothstep(.5, .8, slow)) * .8;
}`,

  flood: /* glsl */ `
// how high the clouds stand here, 0..1: swells, and heads on them, round above and
// creased where they meet, smaller ones on larger
float heads(vec3 q, float grainy) {
  vec3 w = stirred(q * vec3(1., 1.4, 1.), .03, 9.);
  float h = .16 + .52 * drift_(w, .036);
  h += .34 * mix(.4, abs(2. * grain(w * .085) - 1.), seen(1.6, grainy));
  h += .20 * mix(.4, abs(2. * grain(w * .21 + 9.) - 1.), seen(1., grainy));
  return h + .11 * mix(.4, abs(2. * grain(w * .55 + 23.) - 1.), seen(.8, grainy)) + .05 * (mix(.5, grain(w * 1.7), seen(.3, grainy)) - .5);
}
// cells that well up side by side, about \`f\` to a radius: 1 inside one, 0 where they meet; and a number of its own, 0..1
vec2 cells(vec3 d, float f) {
  vec3 c = d * f, b = floor(c - .5);
  float a = 9., z = 9., own = 0.;
  for (int m = 0; m < 8; m++) {
    vec3 i = b + vec3(m & 1, (m >> 1) & 1, m >> 2);
    ivec2 at = (ivec2(i.xy) + ivec2(37, 17) * int(i.z) + int(signals[2] * 7.)) & 255;
    vec2 more = texelFetch(atlas, (at + ivec2(91, 143)) & 255, 0).rg;
    vec3 o = i + .5 + .8 * (vec3(texelFetch(atlas, at, 0).rg, more.x) - .5) - c;
    float far = dot(o, o);
    if (far < a) { z = a; a = far; own = more.y; } else z = min(z, far);
  }
  return vec2(smoothstep(.0, .34, sqrt(z) - sqrt(a)), own);
}
vec4 flood(in Site s, vec3 n, vec3 ray, float deep) {
  int set = set_() * 4;
  float y = s.up.y, many = signals[1], storm = 0., great = 0., arms = 0., dark = signals[26], welled = signals[27], smooth_ = signals[28];
  vec3 q = s.up * stretch, at = q;
  // some are stirred through and through
  if (signals[23] > 0.) {
    float f = 1.7 / stretch, far = signals[23] * stretch;
    at = stirred(stirred(at, f, far), f * 2.6, far * .45);
  }
  // the storms, each an oval that turns what is near it
  for (int i = 0; i < 4; i++) {
    int k = 4 + i * 4;
    float lat = signals[k], lon = signals[k + 1] + time * signals[k + 2], size = signals[k + 3];
    vec3 c = vec3(cos(lat) * sin(lon), sin(lat), cos(lat) * cos(lon)), east = normalize(vec3(c.z, 0., -c.x));
    // (what it turns is let go of before the reach of it ends, or there would be a seam)
    float over = dot(c, s.up), ends = .62 - 2.4 * max(0., size - .2);
    if (size <= 0. || over < ends) continue;
    // (a great one is rounder, or it would reach round the planet)
    float wide = mix(1.9, 1.15, smoothstep(.2, .36, size));
    vec2 o = vec2(dot(s.up, east) / wide, y - c.y) / size;
    float r = length(o), a = (lat > 0. ? 1. : -1.) * 5.5 * exp(-r * r * 1.4) * smoothstep(ends, ends + .22, over);
    vec2 to = vec2(cos(a) * o.x - sin(a) * o.y, sin(a) * o.x + cos(a) * o.y) - o;
    at += (east * to.x * wide + vec3(0., to.y, 0.)) * size * stretch;
    float edge = drift_(at, .02) - .5;
    if (size > .21) {
      // one that a whole planet turns about: two arms wound into a dark eye, and a pale collar
      float hand = lat > 0. ? 1. : -1., there = 1. - smoothstep(.8, 1.15, r + edge * .35);
      if (there > great) {
        great = there;
        arms = (.5 + .5 * cos(2. * hand * atan(o.y, o.x) + 11. * sqrt(r) + edge * 7.)) * smoothstep(.06, .2, r);
        arms = max(arms, smoothstep(.62, .82, r + edge * .3));
      }
      continue;
    }
    storm = max(storm, (1. - smoothstep(.55, 1.05, r + edge * .7)) * (.75 + .25 * cos(r * 17. + edge * 9.)));
  }
  // bands round it, frayed where two run past each other
  y = at.y / stretch;
  // about the pole of some they go round in a figure with straight sides, that turns slowly
  float figure = 0., side = 1., curl_ = grain(at * .02) - .5;
  if (signals[24] > 0. && s.up.y > 0.) {
    float part = 6.2831853 / signals[25], a = atan(s.up.x, s.up.z) + .004 * time, far = length(s.up.xz), k = mod(a, part) - .5 * part;
    side = far * mix(cos(k) / cos(.5 * part), 1., smoothstep(.75, 1.25, far / signals[24]));
    figure = 1. - smoothstep(.96, 1.04, side / signals[24] + .05 * curl_);
    y = sqrt(max(0., 1. - side * side)) + (y - s.up.y);
    side = abs(side / signals[24] - 1.);
  }
  vec3 drawn = at * vec3(.45, 2.4, .45);
  float fray = drift_(drawn, .011) - .5, curl = drift_(stirred(at, .012, 26.) * vec3(.7, 1.5, .7), .028) - .5;
  float x = y * many + signals[21] * fray + signals[22] * curl, one = grain(vec3(x, 3.5, signals[2])), two = grain(vec3(x * 2.7 + 9., 7.5, signals[3]));
  vec3 c = mix(BANDS[set + 1], BANDS[set], smoothstep(.40, .60, one + .25 * fray));
  c = mix(c, BANDS[set + 2], smoothstep(.52, .66, two + .4 * curl) * .85);
  c *= .55 + .75 * drift_(drawn + 300., .05) + .25 * mix(.5, grain(drawn * .115), seen(8.7, s.grainy));
  // the poles are duller, and broken
  if (signals[24] <= 0.) c = mix(c, mix(BANDS[set + 1], BANDS[set + 2], .5 + curl), smoothstep(.72, .97, abs(y)) * .7 * (1. - smooth_));
  // inside the figure it is dark, with a pale rim
  c = mix(c, BANDS[set + 1] * .55, figure * .6);
  if (signals[24] > 0.) c = mix(c, BANDS[set + 3], .8 * smoothstep(.09, .02, side));
  if (welled > 0.) {
    // each wells up in a tone of its own and sinks where it meets the next; torn there, for it is cloud
    vec3 torn = mix(vec3(.5), vec3(grain(at * .06), grain(at.yzx * .06 + 7.3), grain(at.zxy * .06 + 3.1)), seen(16., s.grainy)) - .5;
    vec2 cell = cells(s.up + .05 * vec3(fray, curl, -fray) + .045 * torn, 5.6);
    vec3 own = cell.y < .5 ? mix(BANDS[set + 1], BANDS[set + 2], cell.y * 2.) : mix(BANDS[set + 2], BANDS[set + 3], cell.y * 2. - 1.);
    c = mix(BANDS[set + 1] * .5, mix(own, c, .3), cell.x) * (.8 + .3 * cell.x * cell.x);
    c *= 1. + .3 * curl;
  }
  if (smooth_ > 0.) {
    // a haze over all of it, deeper toward one pole, and a few long white clouds that lie along the wind
    vec3 haze = mix(BANDS[set + 1], BANDS[set], smoothstep(-.75, .35, y + .35 * curl));
    c = mix(c, haze, .86);
    c = mix(c, vec3(1.), .75 * smoothstep(.54, .70, drift_(at * vec3(.5, 3.2, .5), .009)) * smoothstep(.50, .62, drift_(at + 700., .004)));
  }
  c = mix(c, smooth_ > 0. ? BANDS[set + 1] * .35 : BANDS[set + 3], storm * .85);
  c = mix(c, mix(BANDS[set + 1] * .6, BANDS[set + 3], arms) * (.78 + .4 * drift_(at + 900., .03)), great * .92);
  float seam = 0.;
  if (dark > 0.) {
    // black cloud, and a light of its own color far down, seen where it is thin
    float thin = smoothstep(.48, .72, .68 * grain(at * .004 + 1.6) + .32 * grain(at * .0091 + 4.7));
    seam = (pow(1. - abs(2. * drift_(at * vec3(.6, 1.7, .6) + 90., .006) - 1.), 6.) + .16) * thin;
    c = mix(c, c * .13 + .010, dark);
  }
  // its clouds have a sunny and a shady side
  vec3 up = mat3(model) * s.up, to = transpose(mat3(model)) * (sun - up * dot(sun, up)) * max(1.5, s.grainy * 2.);
  float h = heads(q, s.grainy), rise = heads(q + to, s.grainy) - h, high = dot(up, sun), day = dayAt(up);
  // (from orbit that is a fur of specks, and is left to the bands)
  float shape = mix(clamp(.40 + .85 * h - rise * 1.9, .25, 1.35), .88 + .25 * (h - .5), smoothstep(.6, 2.4, s.grainy));
  c = mix(c * mix(vec3(1.), BANDS[set + 1] * 1.2, .5), c, max(smoothstep(.25, .6, h), smoothstep(.4, 1.6, s.grainy)));
  vec3 lit_ = c * (mix(vec3(1.05, .62, .40), vec3(1.06, 1.02, .96), smoothstep(.0, .45, high)) * day * (.35 + .75 * max(0., high)) * shape + NIGHT * 1.5 * shape);
  lit_ += LIGHTS[set / 4] * (LIGHTS[set / 4] * .75 + .25) * seam * dark * 1.8;
  // lightning, somewhere, now and then
  vec3 cell_ = floor(q * .006);
  float spark = pow(max(0., sin(time * .9 + hash(dot(cell_, vec3(1., 57., 113.))) * 400.)), 220.) * (.6 + .4 * sin(time * 41.));
  lit_ += vec3(.55, .6, 1.) * spark * max(1. - day, dark) * (1. + 2. * dark) * (.2 + h) * exp(-dot(fract(q * .006) - .5, fract(q * .006) - .5) * 22.);
  return vec4(lit_, 1.);
}`,
};
