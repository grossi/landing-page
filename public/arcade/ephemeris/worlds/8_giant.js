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
  // its deck is shaped, and a tile takes that shape up from its parent's bit by bit
  eases: true,
  wave: /* glsl */ `
#ifndef RELIEF
#define RELIEF
float bent_(vec3 q) {
  float b = sin(dot(q, vec3(.0083, -.0061, .0072)) + 1.3), c = sin(dot(q, vec3(.0119, .0171, -.0143)) + 1.5 * b);
  return sin(dot(q, vec3(-.0094, .0127, .0109)) + 1.7 * b + .8 * c);
}
// how its deck is shaped, by its form: giant_relief in the Blood
float relief(vec3 q) {
  vec3 d = q / stretch;
  int form = int(signals[29] + .5);
  float own = signals[2];
  q *= form == 0 || form == 7 ? .75 : form == 4 || form == 5 ? .7 : 1.;
  if (form == 0) {
    float b = sin(dot(q, vec3(.0123, 0., .0088)) + own), c = sin(dot(q, vec3(-.0083, .0094, 0.)) + .8 * b), w = .5 + .5 * sin(dot(q, vec3(.041, .017, -.027)) + 1.5 * c) * sin(dot(q, vec3(0., .049, .021)) + 1.2 * b + own);
    return 24. * w * w * smoothstep(-.7, .5, b + .7 * c) - 6.;
  }
  if (form == 1) return 25. * smoothstep(-.85, .85, sin(.0019 * q.y * signals[1] + own + .9 * sin(d.x * 5. + d.z * 3.))) - 20.;
  if (form == 2) {
    // (the lesser eye lies right over against the great one: only that of this side is asked about)
    float lat = signals[4], lon = signals[5] + time * signals[6];
    vec3 c = vec3(cos(lat) * sin(lon), sin(lat), cos(lat) * cos(lon));
    float over = dot(c, d), size = over < 0. ? signals[11] : signals[7];
    if (over < 0.) c = -c;
    vec2 o = vec2(dot(d, normalize(vec3(c.z, 0., -c.x))) / mix(1.9, 1.15, smoothstep(.2, .36, size)), d.y - c.y) / size;
    float r = length(o), w = (r - .27) / .10, arm = .5 + .5 * cos((c.y > 0. ? 2. : -2.) * atan(o.y, o.x) + 18. * r);
    return max(22. * arm * smoothstep(.16, .42, r) * smoothstep(0., .16, abs(over)) + 9. * exp(-w * w) - 48. * (1. - smoothstep(.05, .21, r)) - 10., -39.);
  }
  if (form == 3) {
    float part = 6.2831853 / signals[25], far = length(d.xz), wide = signals[24], k = mod(atan(d.x, far > 0. ? d.z : 1.) + .004 * time, part) - .5 * part, north = step(0., d.y);
    float side = far * mix(1., mix(cos(k) / cos(.5 * part), 1., smoothstep(.75, 1.25, far / wide)), north) / wide, w = (side - 1.03) / .035;
    float in_ = north * (1. - smoothstep(.955, 1., side)), s = fract(8.5 * side + .16 * sin(dot(q.xz, vec2(.021, .017))));
    return north * 7. * exp(-w * w) - 36. * in_ + (1. - in_) * (27. * (s - smoothstep(.68, 1., s)) - 9.);
  }
  if (form == 4) { float a = bent_(q), b = 1. - sqrt(a * a + .15); return 30. * b * b - 4.; }
  if (form == 5) return -34. * (1. - smoothstep(0., .75, abs(bent_(q))));
  if (form == 6) return -39. * smoothstep(.30, .80, sin(dot(q, vec3(.0131, .0052, 0.)) + own) * sin(dot(q, vec3(0., .0127, -.0061)) + 2. * own) * sin(dot(q, vec3(-.0047, 0., .0139)) + 3. * own));
  float t = smoothstep(.7, 2.5, sin(dot(q, vec3(.041, .023, 0.)) + own) + sin(dot(q, vec3(0., .047, -.019)) + 2. * own) + sin(dot(q, vec3(-.021, 0., .044)) + 3. * own));
  return 32. * t * (.82 + .18 * sin(.09 * q.x + .06 * q.z + 1.3 * sin(.043 * q.y + own)) * sin(.08 * q.y - .07 * q.x + 1.1 * sin(.039 * q.z - own))) - 2.;
}
// a pixel asks for its spot more than once: the first answer is kept
vec3 shapedAt_ = vec3(1e9); float shapedBy_ = 0.;
float shaped_(vec3 q) { if (q != shapedAt_) { shapedAt_ = q; shapedBy_ = relief(q); } return shapedBy_; }
#endif
float wave(vec3 q) { return shaped_(q) - signals[20] * q.y * q.y / stretch + 1.5 * sin(dot(q, vec3(.031, .017, .024)) + .06 * time) + 1.1 * sin(dot(q, vec3(-.019, .047, .033)) - .05 * time) + .7 * sin(dot(q, vec3(.071, -.029, .052)) + .08 * time); }`,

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
  // how far down this is, and the slope of what its deck is shaped like. (From space each pixel looks a step
  // aside for that. The pixels beside it know it for less, but by twos: there a wall had a comb for an edge)
  float rel = shaped_(q);
  vec3 lean = bumped(normalize(mat3(model) * s.up), -eye / unit, rel);
  if (tiled < .5) {
    mat2x3 aside; aside[0] = normalize(abs(s.up.y) < .9 ? vec3(s.up.z, 0., -s.up.x) : vec3(0., -s.up.z, s.up.y)); aside[1] = cross(s.up, aside[0]);
    vec3 slope = s.up;
    for (int i = 0; i < 2; i++) slope -= aside[i] * (relief(q + aside[i] * s.grainy) - rel) / s.grainy;
    lean = normalize(mat3(model) * slope);
  }
  float low_ = smoothstep(-6., -40., rel), dent = smoothstep(4., -16., rel);
  // (from space what is a few pixels wide is only hinted at; and where it is rows upon rows, left to the bands)
  float rows = signals[29] < .5 || abs(signals[29] - 2.) < .5 ? smoothstep(1.2, 4.5, s.grainy) * smoothstep(-30., -22., rel) : .55 * smoothstep(3., 11., s.grainy);
  lean = normalize(mix(lean, normalize(mat3(model) * s.up), rows));
  dent *= 1. - rows;
  // its clouds have a sunny and a shady side
  vec3 up = mat3(model) * s.up, to = transpose(mat3(model)) * (sun - up * dot(sun, up)) * max(1.5, s.grainy * 2.);
  float h = heads(q, s.grainy), rise = heads(q + to, s.grainy) - h, high = dot(up, sun), day = dayAt(up);
  // (from orbit that is a fur of specks, and is left to the bands)
  float shape = mix(clamp(.40 + .85 * h - rise * 1.9, .25, 1.35), .88 + .25 * (h - .5), smoothstep(.6, 2.4, s.grainy));
  c = mix(c * mix(vec3(1.), BANDS[set + 1] * 1.2, .5), c, max(smoothstep(.25, .6, h), smoothstep(.4, 1.6, s.grainy)));
  vec3 lit_ = c * (mix(vec3(1.05, .62, .40), vec3(1.06, 1.02, .96), smoothstep(.0, .45, high)) * day * (.35 + .75 * max(0., high) + 1.3 * (max(0., dot(lean, sun)) - max(0., high))) * shape * (1. - .16 * dent - .6 * low_) + NIGHT * 1.5 * shape);
  // (far down there is a glow under it)
  lit_ += mix(BANDS[set + 1] * vec3(1.5, .8, .5), LIGHTS[set / 4], dark) * low_ * (.10 + .5 * dark) * (.6 + .8 * h);
  lit_ += LIGHTS[set / 4] * (LIGHTS[set / 4] * .75 + .25) * seam * dark * 1.8;
  // lightning, somewhere, now and then
  vec3 cell_ = floor(q * .006);
  float spark = pow(max(0., sin(time * .9 + hash(dot(cell_, vec3(1., 57., 113.))) * 400.)), 220.) * (.6 + .4 * sin(time * 41.));
  lit_ += vec3(.55, .6, 1.) * spark * max(1. - day, dark) * (1. + 2. * dark) * (.2 + h) * exp(-dot(fract(q * .006) - .5, fract(q * .006) - .5) * 22.);
  return vec4(lit_, 1.);
}`,
};
