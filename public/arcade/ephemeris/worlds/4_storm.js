// Storm Anchorage. What each part means: web/shaders/world.js.

// The shape of the deck, for every stage that needs it: the sums of
// storm_wave and all it calls in src/worlds/4_storm.blood.
const shape = /* glsl */ `
#ifndef SHAPE
#define SHAPE
const float WIDE[5] = float[5](3.2, 2.6, 2.3, 6., 2.8);
const float SPIN[5] = float[5](1., 1., -1., -1., 1.);
const float DECK = 2.2, FOOT = -13., WAIST = 9.;
// the five tornadoes, then the three docks
vec3 moored(int i) { return vec3(signals[i * 3], signals[i * 3 + 1], signals[i * 3 + 2]); }
// two of the great ovals: the eye the town came to rest in, with north and east
// there, and the one with the lightning house
const vec3 EYE = vec3(.622193, .301205, .7226), HOUSE = vec3(.119692, .328372, -.936934);
const vec3 EYE_N = normalize(vec3(0., 1., 0.) - EYE * EYE.y), EYE_E = cross(EYE_N, EYE);
// everything that is moored is in one corner of the world
bool anchorage(vec3 d) { return dot(d, moored(0)) > .96; }
float wellAt(vec3 d, float size) {
  float w = 0.;
  if (!anchorage(d)) return w;
  for (int i = 0; i < 5; i++) w = max(w, 1. - smoothstep(WIDE[i] * 1.7, WIDE[i] * 1.7 + 9., size * distance(d, moored(i))));
  return w;
}
bool clearOf(vec3 d) {
  float r = 9.;
  for (int i = 0; i < 5; i++) r = min(r, distance(d, moored(i)) - WIDE[i] * .00205);
  return r > .023;
}
// radians the storm has gone since it passed: below zero before
float sinceAt(vec3 d) { return tide * .0261799 - mod(atan(d.x, d.z) - 2.5587, 6.2831853); }
float rentOf(vec3 q, vec3 d, float since) {
  if (since < .12) return 0.;
  float most = smoothstep(.12, 1.3, since) * smoothstep(0., .3, tide * .0261799 - since);
  vec3 p = q + 30. * sin(q.yzx * .017 + 2.) + 12. * sin(q.zxy * .043 + 5.);
  float v = .5 * sin(.038 * p.y + .8 * sin(dot(p.xz, vec2(.011, .013))) + 4.45) + .25 * sin(dot(p.xz, vec2(.021, -.017)) + 3.94) + .25 * sin(dot(p, vec3(.0083, .0061, -.0097)) + 6.07);
  v += .055 * sin(dot(p.xz, vec2(.17, -.11)) + 1.) * sin(dot(p.yx, vec2(.13, .09))) + .03 * sin(dot(p.zy, vec2(.37, .21))) * sin(dot(p.xy, vec2(.33, -.29)) + 2.);
  return smoothstep(1.02 - .50 * most, 1.14 - .42 * most, v) * smoothstep(17., 32., length(q) * distance(d, vec3(-.512401, -.111403, .851490)));
}
float calmAt(vec3 d, float size) {
  if (!anchorage(d)) return max(1. - smoothstep(20., 50., size * distance(d, EYE)), 1. - smoothstep(26., 52., size * distance(d, HOUSE)));
  float calm = 0.;
  for (int i = 5; i < 8; i++) calm = max(calm, 1. - smoothstep(14., 46., size * distance(d, moored(i))));
  return calm;
}
// the wall of cloud round the great eye, and the hole in the middle of it
float eyewall(vec3 d, float size) {
  if (dot(d, EYE) < .9964) return 0.;
  float r = size * distance(d, EYE), a = atan(dot(d, EYE_N), dot(d, EYE_E));
  float arms = .5 + .5 * sin(3. * a + .13 * r - .03 * time), gap = smoothstep(.93, .985, -cos(a + .010 * (r - 24.)));
  return smoothstep(18.5, 27., r) * (1. - smoothstep(29., 38. + 26. * arms, r)) * (9. + 4. * arms) * (1. - .94 * gap) - 4. * (1. - smoothstep(14., 23., r));
}
float holeAt(vec3 d, float size) { return 1. - smoothstep(8., 14., size * distance(d, EYE)); }
float openOf(vec3 d, float size, float since, float calm) { return max(max(wellAt(d, size), holeAt(d, size)), (1. - calm) * rentOf(d * size, d, since)); }
// how open the deck is: in the wells, and where the storm has torn it
float openAt(vec3 d, float size) { return openOf(d, size, sinceAt(d), calmAt(d, size)); }
// (both ways round: the storm is bent, and a part of it is over the line where a tide turns first)
float round_(float since) { return since < -3.1415927 ? since + 6.2831853 : since > 3.1415927 ? since - 6.2831853 : since; }
// the storm at a place: how long it is past, now that it is bent like a bow, and winds;
// and how much of it there is. It comes to where something is moored on time, and whole
vec2 stormOf(float since, float y) {
  float x = round_(since), wild = smoothstep(.07, .24, abs(y + .145)) * smoothstep(.03, .18, abs(y - .314));
  vec4 w = sin(vec4(6.1, 15., 41., 23.) * y + vec4(1., 2., 0., .5));
  return vec2(x + wild * (.4 * (.313 - y) * (y + .14) + dot(w.xyz, vec3(.075, .035, .014))), (1. - smoothstep(.36, .9, abs(y))) * (1. - wild * (.35 + .35 * w.w)));
}
float wallIn(vec2 s) { return smoothstep(-.026, .004, s.x) * (1. - smoothstep(.02, .17, s.x)) * s.y; }
float wallOf(float since, float y) { return wallIn(stormOf(since, y)); }
float wallAt(vec3 d) { return wallOf(sinceAt(d), d.y); }
// the dark that comes ahead of it, and lies under it
float gloomIn(vec2 s) { return smoothstep(-.13, -.02, s.x) * (1. - smoothstep(.06, .2, s.x)) * s.y; }
float gloomAt(vec3 d) { return gloomIn(stormOf(sinceAt(d), d.y)); }
// whether the deck is surely whole here, and for ten km round
bool wholeAt(vec3 d) { return sinceAt(d) < .1 && dot(d, EYE) < .9994 && (!anchorage(d) || clearOf(d)); }
float wave(vec3 q) {
  float size = length(q);
  vec3 d = q / size;
  float a = time * .035, since = sinceAt(d), calm = calmAt(d, size);
  vec3 p = q + 6. * sin(q.yzx * .047 + 1.);
  // two swells: big, then small
  vec4 s = sin(vec4(dot(p, vec3(.121, .043, .067)) + a, dot(p, vec3(-.052, .117, .071)) - 1.3 * a, dot(p, vec3(.31, -.12, .19)) + 2. * a, dot(p, vec3(.09, .29, -.2)) - 2.4 * a));
  float h = 1.1 * sin(dot(q, vec3(.019, .023, -.015)) + .6 * a) + 1.4 * s.x * s.y + .5 * s.z * s.w;
  return mix(h * (1. - .85 * calm) + eyewall(d, size), -7., openOf(d, size, since, calm)) + 22. * wallOf(since, d.y);
}
#endif
`;

// The great ovals: where, and km across half of one.
const OVALS = [[.62, .30, .72, 95], [-.86, .28, .42, 120], [.30, -.42, .86, 110], [-.20, .52, .83, 80], [-.35, -.55, -.76, 130], [.80, -.12, -.58, 105], [-.90, -.30, -.30, 85], [.12, .33, -.94, 140]];

// The thunderheads of STORM_STACKS in the Blood file: where, and how wide.
const STACKS = [
  [-0.59546, -0.14962, 0.78933, 12], [-0.5033, -0.01766, 0.86393, 26], [-0.63987, -0.19472, 0.74341, 19], [-0.42932, -0.21124, 0.8781, 16],
  [-0.50913, -0.24642, 0.82466, 11], [-0.66046, -0.09942, 0.74425, 21], [0.24219, 0.9649, 0.10152, 41.9], [-0.13833, 0.86006, -0.49108, 38.7],
  [-0.14542, 0.86458, 0.48099, 42.8], [0.52075, 0.77442, -0.3593, 32.8], [-0.68227, 0.72611, -0.08527, 42], [0.49312, 0.56318, 0.66307, 33.8],
  [0.04868, 0.5442, -0.83754, 44.4], [-0.68464, 0.49372, 0.5362, 36.7], [0.85893, 0.51074, -0.03715, 46.3], [-0.59388, 0.53669, -0.59939, 29.3],
  [0.02254, 0.34584, 0.93802, 44.6], [0.51799, 0.36447, -0.77385, 36.9], [-0.97758, 0.15657, 0.1408, 44.1], [0.80379, 0.32628, 0.49746, 26.7],
  [-0.19966, 0.25108, -0.94715, 40.7], [0.95608, 0.14329, -0.25571, 50.3], [-0.93665, -0.03405, -0.34862, 35.9], [0.2835, -0.16102, 0.94536, 40.8],
  [0.26804, -0.16162, -0.94975, 25.1], [-0.77556, -0.27989, 0.56583, 33.4], [0.91227, -0.26325, 0.3138, 39], [-0.46603, -0.45884, -0.75649, 49.3],
  [-0.0192, -0.4645, 0.88537, 37.2], [0.71339, -0.39172, -0.58106, 52], [-0.81346, -0.55897, -0.16075, 24.2], [0.6344, -0.62866, 0.4498, 46.1],
  [0.04417, -0.70674, -0.7061, 30.9], [-0.56612, -0.63202, 0.5292, 48.1], [0.66794, -0.72128, -0.18336, 34.5], [-0.50426, -0.75775, -0.41416, 43.7],
  [-0.03127, -0.85367, 0.51988, 29], [0.11627, -0.93413, -0.33746, 46.1], [-0.28838, -0.9504, 0.11648, 33.2], [0.0967, 0.38121, -0.91942, 22],
  [0.08595, 0.28779, -0.95383, 18], [0.18368, 0.31913, -0.92974, 25],
];

// What the clouds look like, for every fragment that shows some.
const look = (way) => /* glsl */ `
${shape}
#ifndef LOOK
#define LOOK
uniform vec3 eyeAt;
const vec3 CREAM = vec3(1., .90, .76), ROSE = vec3(.96, .66, .66), VIOLET = vec3(.56, .43, .70), THUNDER = vec3(.38, .37, .50), BOLT = vec3(.74, .76, 1.);
float high() { return length(anchor + eyeAt) - stretch; }
vec3 rolled(vec3 q, vec3 axis, float a) { return q * cos(a) + cross(axis, q) * sin(a) + axis * dot(axis, q) * (1. - cos(a)); }
// a point, wound round the tornado it is near
vec3 wound(vec3 q) {
  float size = length(q);
  if (!anchorage(q / size)) return q;
  for (int i = 0; i < 5; i++) {
    float r = distance(q, moored(i) * size) / WIDE[i];
    if (r < 26.) q = rolled(q, moored(i), -SPIN[i] * 3.2 * exp(-r * .24) * (1. - smoothstep(18., 26., r)));
  }
  return q;
}
// as drift_, but no finer than what the billows show for themselves
float combed(vec3 q) {
  vec3 p = q * vec3(.0082, .036, .0082), p2 = TURN * p * 2.07 + 13., p3 = TURN * p2 * 2.03;
  return .54 * grain(p) + .28 * mix(.5, grain(p2), seen(20., pixel_)) + .18 * mix(.5, grain(p3), seen(10., pixel_));
}
// bands round the world, from the south pole to the north: \`f\` is 0..14
const vec3 BANDS[15] = vec3[15](THUNDER, VIOLET, ROSE, CREAM, VIOLET, ROSE, CREAM, vec3(1., .82, .68), ROSE, THUNDER, CREAM, vec3(.93, .74, .66), ROSE, VIOLET, THUNDER);
vec3 banded(float f) {
  int k = int(f);
  return mix(BANDS[k], BANDS[k + 1], smoothstep(.3, .7, fract(f)));
}
const vec4 OVALS[8] = vec4[8](${OVALS.map(([x, y, z, wide]) => `vec4(${[x, y, z].map((v) => (v / Math.hypot(x, y, z)).toFixed(4))}, ${wide}.)`).join(', ')});
// one of the great ovals: turns what is near it about its middle
void curl(inout vec3 q, vec3 at, float wide, float way_, float red, inout float eye_, inout float ring) {
  vec3 off = q - at * length(q);
  off.y *= 1.5;
  float r = length(off) / wide;
  if (r > 2.2) return;
  q = rolled(q, at, way_ * 3.1 * exp(-r * r * 1.5));
  eye_ = max(eye_, (1. - smoothstep(.72, 1.05, r)) * red);
  ring = max(ring, smoothstep(.7, .95, r) * (1. - smoothstep(1., 1.35, r)));
}
// the color of the cloud over a spot, which is moved to where the wind brought it
// from; \`streak\` is how it is combed, 0..1
vec3 tintAt(inout vec3 q, out float streak) {
  float size = length(q), eye_ = 0., ring = 0.;
  vec3 at = q / size;
  // (they keep clear of each other: a place is near one at most)
  for (int i = 0; i < 8; i++) if (dot(at, OVALS[i].xyz) > .92) curl(q, OVALS[i].xyz, OVALS[i].w, (i & 1) == 1 ? -1. : 1., i % 3 == 0 ? 1. : .55, eye_, ring);
  q = wound(q);
  streak = combed(q);
  float y = q.y / size + .045 * (grain(q * .0065) - .5) + .025 * (grain(q * .0141 + 9.) - .5) + .035 * (streak - .5);
  float f = clamp(y * .5 + .5, 0., .9999) * 14.;
  vec3 color = banded(f);
  // thin dark seams where two winds pass each other
  color = mix(color, VIOLET * .8, .45 * (1. - smoothstep(.0, .13, abs(fract(f) - .5))) * smoothstep(.4, .65, streak));
  color = mix(color, vec3(.86, .47, .42), eye_ * .7);
  color = mix(color, CREAM * 1.04, ring * .8);
  // the eye the town is in has a sky of its own, and is gold inside
  if (dot(at, EYE) > .998) color = mix(color, vec3(1., .80, .60), .75 * (1. - smoothstep(14., 40., distance(at, EYE) * stretch)));
  return color * (.86 + .28 * streak);
}
// Billows: round heads crowded together, with a soft crease where one meets the
// next, 0..1. About one to a unit. They keep to the middle of their cubes, so eight
// are enough to look at: four reads of the noise's own table, and four sums at once.
// The cubes are bent, or they would show as rows. \`rise\` is how much higher the
// cloud stands a step \`on\` from here: as good as looking there as well, for nothing
float heads(vec3 p, vec3 on, out float rise) {
  p += (grain(p * .43 + 11.) - .5) * vec3(1.9, -1.5, 1.7);
  vec3 at = floor(p - .5), f = p - at - .5;
  ivec2 c = ivec2(at.xy + vec2(37., 17.) * at.z);
  vec2 k0 = texelFetch(atlas, c & 255, 0).rg, k1 = texelFetch(atlas, (c + ivec2(1, 0)) & 255, 0).rg;
  vec2 k2 = texelFetch(atlas, (c + ivec2(0, 1)) & 255, 0).rg, k3 = texelFetch(atlas, (c + 1) & 255, 0).rg;
  // each one's own number, spread to three
  vec4 lo = vec4(k0.r, k1.r, k2.r, k3.r) * 255., hi = vec4(k0.g, k1.g, k2.g, k3.g) * 255.;
  vec4 x0 = vec4(0., 1., 0., 1.) - f.x - .27 + .54 * fract(lo * .8191725), x1 = vec4(0., 1., 0., 1.) - f.x - .27 + .54 * fract(hi * .8191725);
  vec4 y0 = vec4(0., 0., 1., 1.) - f.y - .27 + .54 * fract(lo * .6710436), y1 = vec4(0., 0., 1., 1.) - f.y - .27 + .54 * fract(hi * .6710436);
  vec4 z0 = -f.z - .27 + .54 * fract(lo * .5497005), z1 = .73 - f.z + .54 * fract(hi * .5497005);
  vec4 w0 = exp2(-13. * (x0 * x0 + y0 * y0 + z0 * z0)), w1 = exp2(-13. * (x1 * x1 + y1 * y1 + z1 * z1));
  float sum = dot(w0 + w1, vec4(1.)) + 1e-6, near = log2(sum) * -.0769;
  vec3 to = vec3(dot(w0, x0) + dot(w1, x1), dot(w0, y0) + dot(w1, y1), dot(w0, z0) + dot(w1, z1)) / sum;
  // (a long step leaves a small head behind, and then says nothing of its slope)
  rise = 3.1 * dot(to, on) * min(1., .36 / max(length(on), 1e-3));
  return 1. - clamp(near * 1.55, 0., 1.);
}
float heads(vec3 p) { float rise; return heads(p, vec3(0.), rise); }
// Four sizes of them on the deck, each turned against the last, and none that is finer
// than a pixel. \`w\` is \`q\` wound: only what is large follows the tornadoes. The
// largest are rolls that lie east and west, as the wind combs them
const mat3 TURN2 = TURN * TURN;
const vec3 LONG = vec3(.034, .062, .034), BROAD = vec3(.13, .20, .13);
float swells(vec3 w, float grainy) { return .34 * mix(.5, smoothstep(.2, .8, grain(TURN * (w * LONG) * 1.5 + 2.)), seen(13., grainy)) - .04; }
float broad(vec3 w, float grainy) { float k = seen(5., grainy); return k > 0. ? mix(.5, heads(TURN2 * (w * BROAD) + 7.), k) : .5; }
// all of it, and how much higher it stands a step \`on\` away; \`swell\` is known already
float billow(vec3 w, vec3 q, float swell, vec3 on, float grainy, out float rise) {
  float h = swell + .17 + .16, k = seen(5., grainy), r, high_ = .5;
  rise = 0.;
  if (k > 0.) { high_ = mix(.5, heads(TURN2 * (w * BROAD) + 7., TURN2 * (on * BROAD), r), k); h += .40 * (high_ - .5); rise += .40 * k * r; }
  // the small ones crowd on the crowns of the large, and leave the hollows smooth
  high_ = .25 + 1.3 * high_ * high_ + swell;
  k = seen(1.7, grainy) * high_;
  if (k > 0.) { h += .26 * k * (heads(TURN * w * .37 + vec3(0., time * .01, 0.), TURN * on * .37, r) - .5); rise += .24 * k * r; }
  k = seen(1., grainy) * high_;
  if (k > 0.) { h += .13 * k * (heads(TURN2 * q * 1.13 - vec3(time * .02, 0., 0.), TURN2 * on * 1.13, r) - .4); rise += .13 * k * r; }
  return h;
}
float billow(vec3 w, vec3 q, float grainy) { float rise; return billow(w, q, swells(w, grainy), vec3(0.), grainy, rise); }
// Light on a cloud. A sun straight overhead would leave it flat: this one is
// never higher than about fifty degrees.
vec3 key(vec3 up) {
  vec3 east = normalize(vec3(up.z, .25, -up.x));
  return normalize(sun + mat3(model) * east * .8 * pow(max(0., dot(mat3(model) * up, sun)), 2.) / unit);
}
// lightning inside the cloud at a spot: the two strokes the world sends, and far sheets of it
float flashes(vec3 q) {
  float size = length(q), f = 0.;
  for (int i = 0; i < 2; i++) {
    vec3 at = vec3(signals[24 + i * 4], signals[25 + i * 4], signals[26 + i * 4]) * size;
    float wide = i == 0 ? 17. : 46.;
    f += signals[27 + i * 4] * exp(-dot(q - at, q - at) / (wide * wide));
  }
  vec3 cell = floor(q / 120.);
  float id = hash(dot(cell, vec3(1., 37.3, 91.7))), beat = time * .45 + id * 17.;
  if (hash(floor(beat) + id * 53.) > .5) {
    vec3 in_ = fract(q / 120.) - .5 - .24 * (vec3(id, fract(id * 7.), fract(id * 13.)) - .5);
    f += exp(-fract(beat) * 7.) * (.6 + .4 * cos(beat * 60.)) * exp(-dot(in_, in_) * 26.);
  }
  return f;
}
// a cloud in the light: \`top\` is 1 on its heads and 0 in its creases
vec3 cloudy(vec3 tint, float top, float side, vec3 n, vec3 up, vec3 key_) {
  float day = dayAt(up), height_ = max(0., dot(up, sun));
  float light = clamp((.22 + .78 * clamp(dot(n, key_) * 1.2 - .15, 0., 1.)) * (.25 + .8 * smoothstep(.2, .8, top)) + side, 0., 1.2);
  vec3 dim = vec3(.37, .335, .62) * (.5 + .5 * tint), bright = tint * vec3(1.14, 1.06, 1.) * mix(vec3(1.05, .62, .42), vec3(1.), smoothstep(0., .4, height_));
  vec3 night = (tint * .6 + .4) * NIGHT * (1.15 + 3.4 * top + 2.2 * max(0., side));
  return mix(night, mix(dim, bright, light), day);
}
// the way this pixel looks
vec3 way() { return normalize(${way}); }
// how clean the air is here: 1 once the storm is well past
float washed() { return smoothstep(.12, .9, sinceAt(normalize(anchor + eyeAt))); }
// the air over the deck: apricot toward the sun, lilac away from it
vec3 glowing(vec3 ray) {
  float day = dayAt(skyUp), toward = dot(ray, sun);
  float dusk = (1. - smoothstep(.04, .5, abs(dot(skyUp, sun))));
  vec3 c = mix(vec3(.60, .52, .74), vec3(1., .79, .62), smoothstep(-.35, .85, toward));
  // washed clean behind the storm: straw and sea-green
  c = mix(c, mix(vec3(.42, .66, .72), vec3(1., .87, .60), smoothstep(-.3, .8, toward)), .8 * washed());
  c = mix(c, vec3(.36, .36, .47), .8 * gloomAt(normalize(anchor + eyeAt)));
  return mix(NIGHT * 1.15, c * .94, day) + dusk * vec3(.95, .36, .2) * (.12 + .7 * max(0., toward));
}
#define horizon glowing
// the air of the gulf: a dim band of light between two dark decks
vec3 murkAt() {
  float h = dot(way(), skyUp), day = dayAt(skyUp);
  vec3 band = mix(NIGHT * 1.1 + vec3(.0, .01, .05), vec3(.37, .33, .58), day), low = mix(vec3(.05, .03, .085), vec3(.145, .095, .215), day);
  vec3 c = mix(low, band, exp(-abs(h - .03) * (h < .03 ? 5. : 3.2)));
  // far lightning comes through it as a glow with no edge
  float far_ = signals[31] * max(0., dot(normalize(vec3(way().x, 0., way().z)), normalize(vec3(signals[28], 0., signals[30])))) + .5 * signals[27];
  return c + BOLT * far_ * .16 * exp(-abs(h) * 5.);
}
// km under the deck: in a well, where it dips away, by height alone
float sunk() { return max(under, -high() - 1.); }
// how deep in the white of the deck the eye is
float blind() {
  if (under <= 0.) return 0.;
  vec3 eye_ = anchor + eyeAt;
  float over = 22. * wallAt(normalize(eye_));
  return smoothstep(.05, .8, under) * (1. - smoothstep(DECK, DECK + .9, under - over)) * (1. - openAt(normalize(eye_), stretch));
}
// light in the wall of storm, which never quite goes out
float flicker(float at) { return pow(max(0., sin(time * 2.1 + at) * sin(time * 5.3 + at * .4)), 10.); }
vec3 white() {
  float day = dayAt(skyUp), wall = wallAt(normalize(anchor + eyeAt));
  vec3 c = mix(NIGHT * 2.1, mix(vec3(.86, .74, .74), vec3(.42, .36, .50), smoothstep(.2, 3., under)), day);
  return c * (1. - .45 * wall) + BOLT * (flashes(anchor + eyeAt) * .8 + wall * flicker(0.) * .5);
}
// in place of the shared \`veil\` and \`sink\`: the gulf fades in under the deck, the deck itself blinds
float airy(float range) { return veil(range) * (1. - smoothstep(0., 2.2, sunk())); }
float airy(float range, vec3 ray) { return veil(range, ray) * (1. - smoothstep(0., 2.2, sunk())); }
vec3 fogged(vec3 color, float range) {
  float deep_ = sunk();
  if (deep_ <= 0.) return color;
  color = mix(color, murkAt(), (1. - exp(-range * MURKY)) * smoothstep(0., 2.2, deep_));
  return mix(color, white(), blind() * (1. - exp(-range * .9)));
}
#define veil airy
#define sink fogged
#endif
`;

export default {
  yields: true,
  air: [0.84, 0.62, 0.7], night: [0.1, 0.082, 0.17], thick: 0.75,
  murk: [0.2, 0.17, 0.31], murky: 0.021, small: true, deepens: true,

  wave: shape,

  surface: /* glsl */ `
${look('-eye')}
void surface(in Site s, inout Skin k) {
  k.color = vec3(0.);
  float stands = max(s.height, length(local) / unit - stretch), eye_ = high();
  vec3 up = mat3(model) * s.up, look_ = transpose(mat3(model)) * way();
  // under a whole deck: nobody will see it
  if (tiled > .5 && under <= 0. && stands < -2.6 && (eye_ > 1. || eye_ > -2. && wholeAt(normalize(anchor + eyeAt)))) {
    vec3 way_ = look_ * s.range / (eye_ - stands);
    // (in a hollow of the deck the eye itself is lower than the roof)
    vec3 roof = normalize(s.q + way_ * (stands - min(eye_, 0.)));
    if (wholeAt(roof)) return;
    if (openAt(roof, stretch) < .002 && openAt(normalize(s.q + way_ * min(0., stands + 5.5)), stretch) < .002) return;
  }
  float day = dayAt(up), low_ = 1. - smoothstep(-4., 1.5, stands) * (1. - smoothstep(0., 2., sunk()));
  vec3 w = wound(s.q), c = vec3(0.);
  float h = low_ < 1. ? billow(w, s.q, s.grainy) : swells(w, s.grainy) + .20 + .60 * mix(.5, smoothstep(.1, .8, abs(2. * grain(TURN2 * (w * BROAD) * .8 + 7.) - 1.)), seen(6., s.grainy)) + .30 * (mix(.5, grain(TURN * w * .55), seen(2., s.grainy)) - .5) + (s.range < 45. ? .34 * (.6 * grain(TURN2 * s.q * .8) + .4 * grain(TURN * s.q * 1.9) - .5) * (1. - smoothstep(20., 45., s.range)) : 0.);
  if (tiled > .5 && s.range < 400. && s.matter > .2 && s.matter < .95) {
    // a pillar of the gulf ends in its roof
    if (stands > -9. && stands > wave(s.up * stretch) - .4) discard;
    // its flanks are frayed where they turn out of sight; a floor is not
    float fluff = s.flat_ > .72 ? 0. : mist(s.q * .8 + time * .01) * (1. - smoothstep(.5, .72, s.flat_));
    if (fluff > .34 && abs(dot(mat3(model) * s.n, way())) < .9 * (fluff - .34) * seen(1.2, s.grainy)) discard;
  }
  if (low_ < 1.) {
    // heads of cloud that stand in the sun
    vec3 key_ = key(s.up), to = transpose(mat3(model)) * key_ * 1.1, q = s.up * stretch;
    float rise, streak;
    billow(w, s.q, 0., to, s.grainy, rise);
    vec3 tint = mix(tintAt(q, streak), CREAM * 1.05, .5), n = normalize(mix(mat3(model) * s.n, up, .3));
    float top = h + .3 * (mix(.5, mist(s.q * 1.9), seen(.5, s.grainy)) - .5);
    c = cloudy(tint, .25 + .75 * top, -rise * .7 + .12, n, up, key_);
  }
  if (low_ > 0.) {
    // the gulf's floor, in its own dusk; from afar it is smooth
    float plain_ = h * (.35 + .65 * s.flat_);
    if (s.grainy > 1.) plain_ = mix(plain_, .15 + .5 * drift_(s.q, .02), smoothstep(1., 4., s.grainy));
    vec3 low = mix(vec3(.115, .09, .20), vec3(.37, .295, .49), smoothstep(.12, .85, plain_)) * (.4 + .7 * day);
    // the tops of its towers have a little of the light that comes through the roof
    low += vec3(.21, .17, .30) * (.05 + 1.25 * h * h) * smoothstep(-17., -3., stands) * (.12 + day);
    // and under a funnel the day falls straight on it
    if (stands > -16.) low += vec3(.34, .23, .24) * h * h * day * wellAt(s.up, stretch) * smoothstep(-16., -8., stands);
    low += BOLT * flashes(s.q) * (.35 + 1.6 * h);
    if (s.wear > .02) {
      // the metal, where it is torn
      float slow = drift_(s.q + vec3(0., time * .06, 0.), .11), melt = smoothstep(.55, .95, s.wear + .25 * (slow - .5));
      vec3 metal = mix(vec3(.05, .012, .03), vec3(1.25, .36, .1), pow(smoothstep(.36, .74, slow), 2.)) * (.7 + .3 * sin(time * .2 + slow * 9.));
      // under the town it lies open, and lights the whole of the shaft
      float bare = dot(s.up, EYE) > .9995 ? 2.2 : 1.;
      low = mix(low, metal * bare, melt) + vec3(.7, .16, .06) * smoothstep(.1, .8, s.wear) * (1. - melt) * .35 * bare;
    }
    c = mix(c, low, low_);
  }
  // seen from over the deck, the gulf's air is already in the way
  if (under <= 0. && stands < 0.) c = mix(c, murkAt(), 1. - exp(-s.range * min(1., -stands / max(.1, eye_ - stands)) * MURKY * (dot(s.up, EYE) > .999 ? .35 : 1.)));
  k.glow = c;
}`,

  slopes: true,
  flood: /* glsl */ `
${look('-eye')}
const vec4 STACKS[${STACKS.length}] = vec4[${STACKS.length}](${STACKS.map((v) => `vec4(${v.map((x) => x.toFixed(5)).join(', ')})`).join(', ')});
// the thunderheads, for when they are too far off to be drawn for themselves: round
// white heads lit from one side, each with its shadow on the deck
vec3 crowned(vec3 c, vec3 up, vec3 key_, vec3 sunward, float day) {
  vec3 slant = sunward - up * dot(sunward, up);
  float head = 0., lit_ = 0., shade_ = 0.;
  for (int i = 0; i < STACKS.length(); i++) {
    if (dot(up, STACKS[i].xyz) < .985) continue;
    vec3 off = (up - normalize(STACKS[i].xyz)) * stretch / STACKS[i].w;
    float lump = .5 * (grain(up * stretch * .055 + float(i)) - .5) + .3 * (grain(up * stretch * .13) - .5);
    float r = length(off) + lump;
    shade_ = max(shade_, 1. - smoothstep(.75, 1.5, length(off + slant * 1.1) + .5 * lump));
    float h = 1. - smoothstep(.86, 1.02, r);
    if (h > head) { head = h; lit_ = .55 + .55 * dot(off, slant) / max(length(slant), .2) + .9 * lump + .25 * (1. - r); }
  }
  c *= 1. - .5 * shade_ * day;
  return mix(c, cloudy(CREAM, .75, lit_ - .55, up, up, key_), head);
}
vec4 flood(in Site s, vec3 n, vec3 ray, float deep) {
  mat3 turn = mat3(model);
  vec3 look_ = transpose(turn) * ray;
  // the far side of the world, behind all this
  if (tiled > .5 && dot(look_, s.up) > 0. && s.range > 500.) discard;
  vec3 up = turn * s.up, key_ = key(s.up), sunward = transpose(turn) * key_;
  float since = sinceAt(s.up), open = openOf(s.up, stretch, since, calmAt(s.up, stretch));
  vec2 storm = stormOf(since, s.up.y);
  float wall = wallIn(storm);
  vec3 q = s.up * stretch, w0 = tiled > .5 ? wound(s.q) : wound(q), from_ = q;
  // the billows lose their depth first, and then the wind's combing is all there is
  float far_ = tiled < .5 ? 1. : smoothstep(70., 180., s.range), day = dayAt(up), streak, ahead;
  float grainy = s.grainy * (1. + 4. * smoothstep(60., 140., s.range));
  // from afar the light takes it for level: its slope is asked for near by, and where it wears thin
  if (tiled > .5 && (far_ < 1. || open > 0.)) {
    float e = max(.02, s.grainy * 1.5), h = deep + s.height - level;
    vec3 a = normalize(cross(s.up, abs(s.up.y) < .9 ? vec3(0., 1., 0.) : vec3(1., 0., 0.))), b = cross(s.up, a);
    s.n = normalize(s.up - a * (wave(q + a * e) - h) / e - b * (wave(q + b * e) - h) / e);
    n = normalize(turn * s.n);
  }
  // the face of the wall of storm: dark, streaked with rain, and lit from inside
  float gloom = gloomIn(storm), face = wall < .001 ? 0. : wall * (1. - wallIn(storm - vec2(.03 / max(.1, sqrt(1. - s.up.y * s.up.y)), 0.))) + .4 * wall;
  // a hole has no rim to it: the deck wears thin over kilometres, its creases first,
  // and the last of it hangs on in rags
  float ragged = open, thin = 1.;
  if (open > 0.) {
    float rim = smoothstep(0., .22, open) * (1. - smoothstep(.75, 1., open)), by = smoothstep(40., 160., s.range);
    if (rim > 0. && by < 1.) ragged += rim * (1. - by) * (.95 * (.5 - drift_(w0 + vec3(0., time * .05, 0.), .19)) + .5 * (.5 - heads(q * .52)) * seen(1.8, s.grainy));
    if (rim > 0. && by > 0.) ragged += rim * by * 1.5 * (.5 - drift_(q, .038));
    thin = 1. - smoothstep(.22, .88, ragged);
    thin *= mix(1., smoothstep(.02, .3, abs(dot(look_, s.n))), smoothstep(.05, .3, open));
    if (thin < .02) discard;
  }
  vec3 tint = tintAt(from_, streak), c = vec3(0.);
  tint = mix(tint, THUNDER * .8, wall * .85 * (tiled < .5 ? 0. : 1. - smoothstep(120., 420., altitude / unit)));
  if (far_ > 0.) {
    // weather hundreds of km across
    ahead = combed(from_ + sunward * 11.);
    c = cloudy(tint, .4 + .6 * smoothstep(.3, .7, streak), (streak - ahead) * 1.5, normalize(mix(n, up, smoothstep(.0, .5, far_))), up, key_);
    c += BOLT * flashes(q) * (.5 + streak) * mix(1.2, .5, day);
    // from high up the storm is a line of thunderheads in the sun, crowded and torn, with
    // their shadow on the deck ahead of them
    float above = tiled < .5 ? 1. : smoothstep(120., 420., altitude / unit), heap = 0., side_ = 0., lit_ = 0.;
    if (above > 0. && storm.y > 0. && storm.x > -.2 && storm.x < .3) {
      vec3 b = q * .034;
      // (its smallest heads are the wind's combing, which is known already)
      // (plain noise, here and a step toward the sun, and once finer: heads() would cost a millisecond)
      float here_ = grain(b * 1.5 + time * .002), rise1 = grain(b * 1.5 + time * .002 + sunward * .42) - here_, big = smoothstep(.12, .82, here_), small_ = mix(.5, grain(TURN * b * 4.6 + 3.), seen(6., s.grainy)), torn = (grain(q * .021) - .5) * .16;
      vec2 at = vec2(storm.x + torn, storm.y);
      gloom = mix(gloom, gloomIn(at) * (.55 + .45 * smoothstep(.2, .7, streak)), above);
      heap = above * smoothstep(.16, .42, wallIn(vec2(at.x * .8, at.y)) * (.40 + .6 * big + .35 * streak + .3 * small_));
      side_ = .34 * big + .50 * small_ + .25 * streak - .22 - 1.5 * rise1 * seen(29., s.grainy);
      lit_ = flicker(q.y * .02 + 4. * here_);
    }
    c = mix(c, THUNDER * vec3(.42, .42, .5) * (.25 + .9 * day) * (.6 + .8 * streak), .85 * min(1., face) * (1. - above));
    // the walls of a rent go down into the dark
    c = mix(c, mix(VIOLET * .5, vec3(.13, .09, .20), smoothstep(.3, .8, ragged)) * (.25 + .85 * day), smoothstep(.02, .5, ragged) * .92);
    float crowns = smoothstep(560., 760., altitude / unit);
    if (crowns > 0.) c = mix(c, crowned(c, s.up, key_, sunward, day), crowns);
    c *= mix(vec3(1.), vec3(.4, .4, .5), gloom * (1. - .4 * above));
    if (heap > 0.) c = mix(c, cloudy(mix(CREAM, THUNDER, .22), .72, side_, up, up, key_) + BOLT * lit_ * .35 * (1. - .6 * day), heap);
    if (crowns > 0. && dot(s.up, HOUSE) > .985) {
      // the lightning house, for whoever is out in space: a spark that grows for nine
      // beats, and a flash on the tenth
      float beat = mod(time / 2.4, 10.), r = distance(s.up, HOUSE) * stretch, on = beat > 9. ? exp(-(beat - 9.) * 3.) : 0.;
      c += vec3(.50, .68, 1.) * crowns * (1. - .8 * day) * ((.5 + .06 * floor(min(beat, 9.)) + .5 * exp(-fract(beat) * 9.)) * exp(-r * r / 160.) + on * (1.6 * exp(-r * r / 700.) + .35 * exp(-r * .03)));
    }
    if (far_ == 1.) return vec4(c, thin);
  }
  if (under > 0. || (dot(look_, s.n) > .02 && high() < -.5)) {
    // the roof of the gulf, seen at the foot of the deck
    float past = under > 0. ? clamp((under - DECK) / under, .15, 1.) : 1.;
    vec3 at = s.q + look_ * s.range * (past - 1.);
    vec3 w = wound(at);
    // it hangs in bags, and is too dim for anything finer
    float h = swells(w, s.grainy) + .16 + .42 * broad(w, s.grainy) + .30 * (mix(.5, grain(TURN * at * .7), seen(1.6, s.grainy)) - .5), hang = heads(w * .11 + 3.);
    c = mix(vec3(.10, .08, .15), mix(tint, VIOLET, .5) * .52, h * .55 + .45 * hang) * (.25 + .85 * day);
    // daylight comes round the edges of the wells, and through where it is thin
    c += vec3(1., .76, .66) * (.3 + .9 * hang) * day * pow(smoothstep(.0, .75, max(open, ragged)), 2.) + BOLT * flashes(q) * (.2 + h);
    // the torn edge goes to the color of the air behind it
    c = mix(horizon(ray), c, smoothstep(0., 3., sunk() + 8. * dot(look_, s.up)));
    return vec4(c, thin);
  }
  // down among the heads of cloud, a step at a time; how the wind has wound
  // them is worked out at the ends of the way, and evened out between
  const float D = 3.;
  float near = 1. - smoothstep(35., 90., s.range), tilt = max(.1, -dot(look_, s.n)), path = min(D / tilt, 9.), t = 0.;
  vec3 at = s.q, down_ = near > 0. ? (wound(s.q + look_ * path) - w0) / path : vec3(0.);
  float h = 0., swell = swells(w0, grainy);
  if (near > 0. && s.range > .3) {
    // always as many steps: a number that changed with the view would be seen as an edge.
    // So would a head that one ray meets and the next just misses: the nearer a miss, the
    // more of the ray ends there. The smaller heads are too low to stand in each other's way
    path /= 3.;
    float was = 0., left = 1., far = 0.;
    for (int i = 0; i < 3; i++) {
      // (over a hollow no head can reach the first step, nor the ray a head by the second)
      float over = i == 0 && swell < .13 ? 1. : (.83 - swell - .36 * broad(w0 + down_ * t, grainy)) * D - t * tilt;
      if (over < 0.) { t += path * over / max(was - over, .001); break; }
      float met = 1. - smoothstep(0., .8, over);
      far += left * met * t;
      left *= 1. - met;
      was = over;
      t += path;
    }
    t = far + left * t;
    t *= near;
    at = s.q + look_ * t;
    gl_FragDepth = depthAt((reach - 1.) * (1. + t / max(s.range, .01)));
  }
  vec3 w = w0 + down_ * t, on = sunward * mix(.9, 3.2, smoothstep(10., 50., s.range));
  float rise;
  h = billow(w, at, swell, on, grainy, rise);
  // from high up they are many and small, and must not outshout the bands
  float calm_ = 1. - .5 * smoothstep(25., 100., s.range);
  h = .55 + (h - .55) * calm_;
  rise *= calm_;
  if (s.grainy < .5) h += .17 * (grain(q * 1.9 + time * .01) + .6 * grain(q * 4.3) - .8) * seen(.5, s.grainy);
  float flash = flashes(q);
  vec3 close = cloudy(tint, h * 1.06, -rise * 1.5, n, up, key_) * mix(vec3(1.), vec3(.34, .35, .46), gloom) + BOLT * flash * (.25 + h) * mix(1., .5, day);
  if (day < 1. && anchorage(s.up)) {
    // the docks light the cloud they lie on
    for (int i = 5; i < 8; i++) close += vec3(.34, .19, .09) * (.25 + h) * (1. - day) * exp(-dot(q - moored(i) * stretch, q - moored(i) * stretch) / 190.);
  }
  if (wall > .001) {
    // curtains of rain down the face of the storm, and light behind them
    float rain = mist(vec3(dot(s.q, normalize(vec3(s.up.z, 0., -s.up.x))) * .1, s.q.y * .7, wall * 1.3 + time * .5));
    float face_ = min(1., face) * smoothstep(0., 3., wall * 22.);
    close = mix(close, THUNDER * vec3(.40, .41, .5) * (.2 + .95 * day) * (.35 + .75 * h + .7 * (rain - .4)), .88 * face_);
    close += BOLT * face_ * (flash * 1.4 + flicker(s.q.y * .05) * .9 * smoothstep(.3, .9, h));
  }
  // where it wears thin the light comes through it, and it has no shaded side
  close = mix(close, close * .6 + horizon(ray) * .5, smoothstep(.15, .7, ragged));
  return vec4(mix(close, c, far_), thin);
}`,

  // What things are made of is told by their glow: below zero it is a kind of
  // stuff, from STORM_ROPE on in the Blood file, and then their color may be
  // where on it a point is.
  scenery: /* glsl */ `
${look('from')}
vec3 litAs(vec3 color, vec3 n, vec3 up, float shine, vec3 from, float sunny) {
  // the sun does not reach under the deck; over it, the cloud lights things from below
  vec3 skyAt = normalize(anchor + eyeAt);
  float at = high() + dot(from, up) / unit, below = smoothstep(-.6, -3., at), day = dayAt(up);
  vec3 c = lit(color, n, up, shine, from, sunny * (1. - .92 * below)) * (1. - .45 * below * day);
  c += color * vec3(.62, .46, .50) * day * (1. - below) * (.18 + .5 * max(0., -dot(n, up)));
  // at night the lamps light what is near the deck, and the cloud glows a little
  c += color * (1. - day) * (vec3(.10, .09, .17) + vec3(.46, .25, .10) * exp(-max(0., at - .6) * .45) * (.45 + .55 * max(0., n.x * up.x + n.y * up.y + n.z * up.z)) * (1. - below));
  // and so does the metal at the bottom of the gulf, on the town
  if (dot(skyAt, EYE) > .998) c += color * vec3(1., .34, .12) * .42 * max(0., -dot(n, up)) * exp(-max(0., at) * .09);
  if (dot(skyAt, HOUSE) > .994) {
    // the lens and the jars of the lightning house light all that stands round it:
    // more with each stroke (storm_collect in the Blood file), and then all at once
    vec3 to = mat3(model) * (HOUSE * (stretch + 13.) - anchor - eyeAt) - from / unit;
    float beat = time / 2.4, n_ = mod(floor(beat), 10.), s_ = fract(beat) * 2.4, r2 = dot(to, to);
    float held = n_ > 8.5 ? 8. * (1. - smoothstep(.1, .5, s_)) : n_ + smoothstep(0., .2, s_), flash = n_ > 8.5 ? smoothstep(0., .06, s_) * (1. - smoothstep(.35, 1.9, s_)) : .8 * exp(-s_ * 4.5);
    c += color * vec3(.52, .72, 1.) * (.5 + .16 * held + 3.2 * flash) * (.3 + .7 * max(0., dot(n, to / sqrt(r2)))) / (1. + r2 / 190.) * (1. - .8 * day);
  }
  c *= mix(vec3(1.), vec3(.42, .42, .54), gloomAt(skyAt) * day);
  return c + color * BOLT * flashes(anchor + eyeAt) * (.5 + 1.2 * below);
}
#define lit litAs
void scenery(vec3 from, inout vec3 color, inout float glow) {
  vec3 q = transpose(mat3(model)) * (from - model[3].xyz) / (unit * unit);
  float grainy = length(fwidth(from)) / unit, tall = length(from / unit + eyeUp() * (stretch + high())) - stretch;
  bool hung = glow < -5.5;
  if (hung && tall > -2.) discard;
  // (the town hangs its cut lines through a hole of its own)
  if (under > 0. || (tall < -2. && dot(normalize(anchor + eyeAt), EYE) < .99 && (hung || sinceAt(eyeUp()) > 0.))) {
    vec3 at = transpose(mat3(model)) * (from - model[3].xyz) / (unit * unit);
    // (a place is drawn in a frame of its own, near its middle)
    float size = length(at);
    if (size > 100.) {
      float open = openAt(at / size, size), foot = wave(at) - (hung ? 3.4 : 2.2);
      // from below, the deck hides what floats on it
      if (hung || under > 0.) { if (size - stretch > foot && (hung || open < .3)) discard; }
      if (tall < -2. && open > .1) discard;
    }
  }
  if (glow > -.5) {
    // a lamp breathes, and is brighter where it faces you
    if (glow > .05) glow *= (.9 + .1 * sin(time * 1.7 + color.r * 30. + q.x)) * (.55 + .6 * abs(dot(normalize(cross(dFdx(from), dFdy(from))), normalize(from))));
    else color *= .74 + .52 * mix(.5, mist(q * vec3(3., 1.1, 3.)), seen(.4, grainy));
    return;
  }
  float kind = floor(-glow + .5);
  glow = 0.;
  if (kind < 2.5) {
    // rope: three strands laid together
    color *= .55 + .6 * mix(.5, .5 + .5 * sin((q.y * 1.4 + q.x + q.z) * 34.), seen(.18, grainy)) + .15 * mist(q * 2.);
  } else if (kind < 3.5) {
    // sailcloth: seams, stains, and the sun coming through it
    float seam = mix(.1, smoothstep(.9, 1., .5 + .5 * cos(q.y * 9.)), seen(.6, grainy));
    color *= (.74 + .5 * mist(q * 1.3 + 4.)) * (1. - .3 * seam);
    glow = .22 * dayAt(skyUp) * smoothstep(-3., 0., high() + dot(from, eyeUp()) / unit);
  } else if (kind < 4.5) {
    // iron lattice: red and green are how far along and across, in bays
    vec2 bay = color.rg, f = fract(bay), w = max(fwidth(bay), 1e-4);
    float edge = min(min(f.x, 1. - f.x) , min(f.y, 1. - f.y) * 1.4), cross_ = min(abs(f.x - f.y), abs(f.x + f.y - 1.)) * .75;
    float bar = max(1. - smoothstep(.055, .055 + w.x + w.y, edge), 1. - smoothstep(.04, .04 + w.x + w.y, cross_));
    // too far to see through: a haze of iron
    if (bar < .5 && max(w.x, w.y) < .45) discard;
    color = mix(vec3(.30, .25, .34), vec3(.62, .36, .30), color.b * mist(q * 2.)) * (.7 + .4 * edge);
  } else if (kind > 5.5) {
    color *= .7 + .6 * mist(q * 3.);
  } else {
    // planks: red and green run along and across them
    vec2 p = color.rg;
    float w = fwidth(p.x), row = floor(p.x), gap = mix(1., smoothstep(0., .1, min(fract(p.x), 1. - fract(p.x))), 1. - smoothstep(.2, .6, w));
    color = mix(vec3(.42, .31, .29), vec3(.80, .62, .50), .35 + .5 * mix(.5, hash(row + color.b * 71.), 1. - smoothstep(.3, .9, w)) + .4 * (mist(q * vec3(1.5, 1., 1.5)) - .5)) * (.45 + .55 * gap);
  }
}`,

  // scraps of cloud over the deck, embers of static under it, rain in the wall
  motes: {
    count: 700, size: .006, drift: [.5, -.06, .22],
    glsl: /* glsl */ `
vec4 mote(float id, float day) {
  if (under > 2.5) return vec4(mix(vec3(.55, .6, 1.), vec3(1., .75, .5), step(.8, id)), .35 * (.5 + .5 * sin(time * 1.6 + id * 60.)));
  return vec4(vec3(1., .93, .9) * (.2 + .8 * day), .2 * step(.45, id));
}`,
  },

  // the sky is effect 1, drawn before the funnels so that they stand in front
  // of it: the shared dome, which is drawn after them, is left clear
  heaven: /* glsl */ `
vec3 heaven(vec3 ray, vec3 up, float day) { return vec3(0.); }
#define under 0.
#define pressure() 0.`,

  effects: [
    { // 1: the sky
      over: true, vertex: 'vec3 shaped(vec3 p) { return p * 3000.; }',
      fragment: /* glsl */ `
${look('-eye')}
void main() {
  writeDepth();
  vec3 ray = -normalize(eye);
  if (under > 0. && dot(ray, skyUp) > .004) {
    // under a whole roof there is no sky
    vec3 to = anchor + eyeAt + transpose(mat3(model)) * ray / unit * min(under / dot(ray, skyUp), 400.);
    if (openAt(normalize(to), stretch) < .002) { pixel = vec4(murkAt(), 1.); return; }
  }
  float h = dot(ray, skyUp), day = dayAt(skyUp), up = overEdge(ray);
  vec3 zenith = mix(NIGHT * .5, mix(vec3(.17, .165, .43), vec3(.07, .20, .42), washed()), day), low = horizon(ray);
  vec3 c = mix(low, mix(zenith, mix(vec3(.66, .42, .60), vec3(.40, .55, .64), washed()) * day + NIGHT * .7, exp(-up * 5.)), smoothstep(0., .22, up));
  // thin ice, high up, combed one way: none of it is as low as this, and at night it is dark
  if (up > .165 && day > 0.) {
    vec3 p = ray / (up + .12);
    float ice = mist(vec3(p.x * 1.1 + time * .004, p.y * .6, p.z * 3.2) + 5.) * smoothstep(.03, .3, up);
    c += vec3(1., .82, .78) * smoothstep(.5, .85, ice) * .3 * day;
  }
  // the wall of storm carries its own dark over it
  vec3 toward = normalize(anchor + eyeAt), out_ = transpose(mat3(model)) * ray / unit;
  float gloom = 0.;
  if (abs(round_(sinceAt(toward))) < .7) for (int i = 0; i < 4; i++) gloom = max(gloom, gloomAt(normalize(toward + (out_ - toward * dot(out_, toward)) * (.02 + .05 * float(i)))) * (1. - .16 * float(i)));
  c = mix(c, mix(THUNDER * .34, NIGHT, 1. - day), gloom * .9 * exp(-up * 1.6));
  float solid = mix(.25 + .68 * day, 1., 1. - smoothstep(.015, .28, up));
  if (sunk() > 0.) {
    // through a well it is still the sky, behind the gulf's own air
    c = mix(c, murkAt(), h <= 0. ? 1. : 1. - exp(-sunk() / max(h, .01) * MURKY * 1.4));
    c = mix(c, white(), blind());
    solid = mix(solid, 1., smoothstep(0., 1., sunk()));
  } else {
    pixel = sunned(c, solid, ray) * (1. - smoothstep(9., 152., altitude / unit));
    return;
  }
  pixel = vec4(c * solid, solid) * (1. - smoothstep(9., 152., altitude / unit));
}`,
    },
    { // 2: a tornado, marched through a hull that is always larger than it
      soft: true, reach: ([wide, top]) => Math.hypot(5.4 * wide, Math.max(15, top + 4)),
      vary: 'hull = at;',
      vertex: /* glsl */ `
out vec3 hull;
vec3 shaped(vec3 p) {
  float h = mix(-15., params[1] + 4., .5 + .5 * p.y), side = length(p.xz);
  return vec3(p.xz / max(side, 1e-4) * min(1., side * 3.) * params[0] * mix(3.2, 5.4, .5 + .5 * p.y), h).xzy;
}`,
      fragment: /* glsl */ `
${look('-eye')}
in vec3 hull;
float girth(float h) {
  float u = clamp((h - FOOT) / (params[1] - FOOT), 0., 1.), flare = smoothstep(.55, 1., u);
  return params[0] * (.92 + .8 * exp(-(h - FOOT) / 2.6) + 2.1 * flare * flare);
}
vec2 lean(float h) {
  float a = params[3] * 1.7;
  return params[0] * .8 * smoothstep(0., 26., abs(h - WAIST)) * vec2(sin(h * .11 + time * .5 + a), cos(h * .09 + time * .41 + 2. * a));
}
void main() {
  vec3 from = transpose(mat3(model)) * -model[3].xyz / (unit * unit);
  float top = params[1], wide = params[0] * mix(3.2, 5.4, clamp((from.y + 15.) / (top + 19.), 0., 1.));
  bool inside = from.y > -15. && from.y < top + 4. && length(from.xz) < wide;
  if (inside == gl_FrontFacing) discard;
  vec3 ray = normalize(hull - from);
  float day = dayAt(skyUp);
  // how far inside it the eye is: there the wall shuts out the world, and all
  // the light there is falls from the open top
  // where the ray comes nearest the axis, and in and out of a pipe a little wider than the wall there
  float a_ = max(dot(ray.xz, ray.xz), 1e-5), mid = -dot(from.xz, ray.xz) / a_;
  // (a ray along the axis is nearest to it anywhere, now here, now there: for that one the
  // funnel is taken to lean as it does where the eye is)
  float across_ = smoothstep(.15, .5, a_), at_ = clamp(from.y, FOOT, top);
  for (int i = 0; i < 2; i++) mid = clamp(-dot(from.xz - mix(lean(at_), lean(from.y + ray.y * mid), across_), ray.xz) / a_, -200., 700.);
  float out_ = distance(from.xz, lean(from.y)) / girth(clamp(from.y, FOOT, top)), within = inside ? 1. - smoothstep(1.25, 1.9, out_) : 0.;
  // (high up the camera trails far behind: it goes by the ship, if this one has hold of it)
  within = max(within, params[6] * (1. - smoothstep(2.2, 3.6, out_)));
  // and in the eye itself, where nothing moves, that light fills the air
  float still_ = within * (1. - smoothstep(.45, .75, out_));
  float level_ = mix(at_, clamp(from.y + ray.y * mid, FOOT, top), across_), w0 = girth(level_), pipe = w0 * (1.6 + .7 * within);
  vec2 o0 = from.xz - lean(level_);
  float b_ = dot(o0, ray.xz), c_ = dot(o0, o0), root = b_ * b_ - a_ * (c_ - pipe * pipe), off = c_ - b_ * b_ / a_;
  float start = 1e4, far = -1.;
  if (root > 0.) { start = (-b_ - sqrt(root)) / a_; far = (-b_ + sqrt(root)) / a_; }
  // the eye is empty: the near wall (part 1) ends at it, the far wall (0) begins there
  float still = w0 * .58, root2 = b_ * b_ - a_ * (c_ - still * still), hole = sqrt(max(0., root2)) / a_;
  if (params[5] == 0.) start = max(start, -b_ / a_ + hole);
  if (params[5] == 1.) far = min(far, -b_ / a_ - hole);
  start = max(start, params[4]);
  if (ray.y > .001) { start = max(start, (FOOT - from.y) / ray.y); far = min(far, (top - from.y) / ray.y); }
  if (ray.y < -.001) { start = max(start, (from.y - top) / -ray.y); far = min(far, (from.y - FOOT) / -ray.y); }
  float wall_ = room();
  far = min(min(far, start + 60.), wall_);
  // daylight falls down the well with it
  float shaft = pow(max(0., 1. - off / (7.3 * w0 * w0)), 1.5) * smoothstep(1., -4., from.y + ray.y * max(mid, 0.)) * smoothstep(-14., -8., from.y + ray.y * max(mid, 0.)) * .22 * day * smoothstep(-2.7 * w0, 2.7 * w0, mid) * float(params[5] != 1.) * (1. - within);
  if (far <= start) {
    if (shaft < .004 || wall_ < mid) discard;
    pixel = vec4(vec3(1., .80, .72), shaft * exp(-max(mid, 0.) * MURKY));
    return;
  }
  vec3 sunL = normalize(transpose(mat3(model)) * key(moored(int(params[3]))));
  int steps = params[5] == 2. ? 16 : within > .5 ? 14 : 11;
  float step_ = (far - start) / float(steps), pace = 5.7 / params[0], twist = 1.05 / params[0];
  float t = start + step_ * mix(1., .4, within) * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
  vec3 sum = vec3(0.);
  float left = 1., spark = flicker(params[3] * 5.) + .7 * flashes(moored(int(params[3])) * stretch);
  for (int i = 0; i < steps && left > .03; i++) {
    // from inside the steps are short at first, and long where only the pipe goes on
    float long_ = step_ * mix(1., .25 + 1.5 * float(i) / float(steps - 1), within);
    vec3 p = from + ray * t;
    t += long_;
    vec2 o = p.xz - lean(p.y);
    float r = length(o), w = girth(p.y), x = (r - w) / w;
    float wall = exp(-x * x * (x < 0. ? 22. : mix(9., 2.6, within)));
    if (wall < .02) continue;
    // streaks wound round it, that climb as they turn the way it turns
    float a = params[2] * (time * pace - p.y * twist);
    vec2 m = mat2(cos(a), sin(a), -sin(a), cos(a)) * o / w;
    float n = grain(vec3(m * 1.9, p.y * .09 - time * .25)) * .55 + grain(vec3(m * 5.2, p.y * .28 - time * .6)) * .45;
    // streaks shorter than a step would only be a weave
    if (within > 0.) n = mix(n, .5, within * smoothstep(1.2, 4.5, long_ * abs(ray.y)));
    float u = (p.y - FOOT) / (top - FOOT);
    float body = wall * mix(smoothstep(.34, .72, n + .12 * wall), .42 + .58 * smoothstep(.3, .7, n), within) * (1. - smoothstep(mix(.72, .86, within), 1., u)) * smoothstep(0., .06, u);
    if (body < .004) continue;
    // thin right before the eye, or nothing else could be seen
    body *= mix(.25, .10, within) + mix(.75, .90, within) * smoothstep(0., mix(7., 1.3, within), t - long_ - params[4]);
    float thick = 1. - exp(-body * long_ * 2.6 * (3. / params[0]) * (1. + 1.4 * within));
    float side = .5 + .5 * dot(o / max(r, .01), normalize(sunL.xz + .001)) * length(sunL.xz);
    float light = clamp(-.05 + .95 * side + 1.1 * (n - .48) + .2 * u, 0., 1.1);
    vec3 c = mix(NIGHT * (.8 + 1.4 * n), mix(vec3(.31, .25, .47), vec3(1.08, .95, .87), light), day);
    c = mix(murkAt() * (.55 + .9 * n), c, smoothstep(-9., 2., p.y));
    if (within > 0.) {
      // from inside: slate, darker toward the foot, each streak with an edge of the light from above
      float down = smoothstep(.22, 1.05, u + .12 * (n - .5));
      vec3 in_ = mix(vec3(.048, .040, .082), mix(vec3(.15, .14, .26), vec3(.72, .58, .62), day), mix(down * down, .22 + .78 * down, still_)) * (.30 + 1.45 * smoothstep(.34, .74, n));
      in_ += BOLT * spark * (.06 + .5 * smoothstep(.45, .7, n)) * .8;
      c = mix(c, in_, within * .94);
    }
    sum += left * thick * c;
    left *= 1. - thick;
  }
  sum += left * shaft * vec3(1., .80, .72);
  left *= 1. - shaft;
  // the shaft of day down the middle of the eye
  if (still_ > 0.) {
    float air = still_ * (.10 + .34 * smoothstep(-.2, .95, ray.y)) * mix(.35, 1., day);
    sum = mix(sum, mix(vec3(.22, .24, .42), vec3(.92, .82, .90), day), air);
    left *= 1. - air;
  }
  float cover_ = 1. - left;
  if (cover_ < .004) discard;
  vec3 c = sum / cover_ + BOLT * flashes(moored(int(params[3])) * stretch) * .4;
  float range = start;
  c = mix(c, horizon(normalize(-eye)), veil(range, normalize(-eye)));
  pixel = vec4(sink(c, range), cover_ * (1. - smoothstep(660., 825., altitude / unit)));
}`,
    },
    { // 3: a stroke of lightning, 21 km from the roof of the gulf to its floor, or
      // params[2] km through open air to what it was aimed at
      add: true,
      vary: 'uv = position.xy;',
      vertex: /* glsl */ `
out vec2 uv;
vec3 shaped(vec3 p) { return vec3((p.x - .5) * 16., -p.y * (params[2] > 0. ? params[2] : 21.), 0.); }`,
      fragment: /* glsl */ `
in vec2 uv;
float strays(float v, float seed_) {
  float y = v * 9. + seed_ * 7.3;
  return (grain(vec3(y, seed_ + .5, .5)) - .5) * .30 + (grain(vec3(y * 3.1, seed_ + 3.5, .5)) - .5) * .12 + (grain(vec3(y * 9., seed_ + 6.5, .5)) - .5) * .035;
}
// the stroke itself, which ends where it was aimed if it was
float trunk(float v) { return strays(v, params[0]) * (params[3] > 0. ? min(1., 5. * (1. - v)) : 1.); }
// it, or a branch that leaves it at \`from\`
float fork(float seed_, float from, float drift) {
  if (uv.y < from) return 0.;
  float x = from > 0. ? trunk(from) + strays(uv.y, seed_) - strays(from, seed_) : trunk(uv.y);
  float off = abs(uv.x - .5 - x - drift * (uv.y - from));
  return .0011 / (off * off * 60. + .0011) + .05 * exp(-off * 14.);
}
void main() {
  writeDepth();
  float s = params[0];
  float light = fork(s, 0., 0.) + .5 * fork(s + 11., .28, .5) * step(uv.y, .8) + .4 * fork(s + 23., .45, -.6) * step(uv.y, .92);
  float ends = smoothstep(0., .04, uv.x) * smoothstep(1., .96, uv.x) * (params[3] > 0. ? smoothstep(0., .1, uv.y) : smoothstep(1., .9, uv.y));
  float seen_ = under > 0. ? exp(-length(eye) / unit * .014) : params[3];
  pixel = vec4(vec3(.80, .80, 1.) * light * params[1] * 1.6, ends * seen_);
}`,
    },
    { // 4: a thunderhead, marched like the tornadoes
      soft: true, reach: ([wide, top]) => Math.hypot(1.75 * wide, 1.16 * top + 5),
      vary: 'hull = at;',
      vertex: /* glsl */ `
out vec3 hull;
vec3 shaped(vec3 p) {
  float side = length(p.xz);
  return vec3(p.xz / max(side, 1e-4) * min(1., side * 1.9) * params[0] * 1.75, (.5 + .5 * p.y) * (params[1] * 1.16 + 9.) - 5.).xzy;
}`,
      fragment: /* glsl */ `
${look('-eye')}
in vec3 hull;
// its heads: where, across and up, and how large, for one a unit wide
const vec4 HEADS[11] = vec4[11](vec4(.52, .02, .10, .50), vec4(-.46, .06, .38, .48), vec4(-.12, .04, -.52, .50), vec4(.30, .27, .34, .42), vec4(-.42, .32, -.16, .43),
  vec4(.34, .40, -.26, .40), vec4(-.06, .52, .26, .42), vec4(-.20, .66, -.14, .38), vec4(.20, .74, .02, .36), vec4(-.04, .86, .10, .34), vec4(.04, .97, -.04, .30));
// km to its skin, and which way that faces. One head swells out of the next: where
// two meet they run together, and there is no fold between them
vec3 head(int i) { return vec3(HEADS[i].x * params[0], -2. + HEADS[i].y * (params[1] - params[0] * .2), HEADS[i].z * params[0]); }
int met = 0;
float mass(vec3 p, out vec3 n) {
  float near = 1e4, wide = params[0], top = params[1], k = wide * .17;
  n = vec3(0., 1., 0.);
  for (int i = 0; i < 11; i++) {
    // (only those the ray comes near: reach_ has looked)
    if ((met & (1 << i)) == 0) continue;
    vec3 c = p - head(i);
    float l = length(c), d = l - HEADS[i].w * wide;
    if (d > near + k) continue;
    float h = clamp(.5 + .5 * (near - d) / k, 0., 1.);
    near = mix(near, d, h) - k * .5 * h * (1. - h);
    n = mix(n, c / max(l, .01), h);
  }
  // the tall ones reach the roof of the sky and spread along it
  if (top > 24. && (met & 2048) != 0) {
    vec3 c = (p - vec3(wide * .3, top * .97 + .06 * length(p.xz), 0.)) * vec3(.8, 4.4, 1.);
    float l = length(c), d = (l - wide * .96) * .42;
    if (d < near + k) {
      float h = clamp(.5 + .5 * (near - d) / k, 0., 1.);
      near = mix(near, d, h) - k * .5 * h * (1. - h);
      n = mix(n, normalize(c * vec3(1., 3., 1.)), h);
    }
  }
  n = normalize(n);
  return max(near, -.4 - p.y);
}
// where the ray first comes near any of it, and last: nothing if the second is less
vec2 reach_(vec3 o, vec3 r) {
  vec2 s = vec2(1e5, -1.);
  for (int i = 0; i < 12; i++) {
    if (i == 11 && params[1] <= 24.) break;
    vec3 c = o - (i < 11 ? head(i) : vec3(params[0] * .3, params[1] * .97 + 1.5, 0.)), d = r;
    float R_ = (i < 11 ? HEADS[i].w * params[0] : params[0] * .96) + 2.6 + .06 * params[0];
    if (i == 11) { c *= vec3(.8, 2.6, 1.); d *= vec3(.8, 2.6, 1.); }
    float a = dot(d, d), b = dot(c, d), h = b * b - a * (dot(c, c) - R_ * R_);
    if (h > 0.) { h = sqrt(h); if (h > b) { met |= 1 << i; s = vec2(min(s.x, (-b - h) / a), max(s.y, (h - b) / a)); } }
  }
  return s;
}
void main() {
  float a = params[2];
  mat3 spin = mat3(cos(a), 0., sin(a), 0., 1., 0., -sin(a), 0., cos(a));
  // the masts have small ones of their own: \`size\` is planet km to one of its units
  float size = length(model[0].xyz), small = size / unit;
  vec3 from = transpose(mat3(model)) * -model[3].xyz / (size * size);
  bool inside = from.y > -5. && from.y < params[1] * 1.16 + 4. && length(from.xz) < params[0] * 1.75;
  if (inside == gl_FrontFacing) discard;
  vec3 ray = normalize(hull - from);
  float t = inside ? params[4] : distance(hull, from), far = inside ? distance(hull, from) : t + params[0] * 3.6, first = -1.;
  vec3 key_ = key(normalize(anchor + eyeAt)), sum = vec3(0.), up = mat3(model)[1] / size, n;
  float left = 1., grainy = t * fwidth(ray.y) + .001;
  vec3 o = spin * from, r = spin * ray;
  vec2 span = reach_(o, r);
  t = max(t, span.x);
  far = min(min(far, span.y), room() / small);
  if (far <= t) discard;
  vec3 toward = spin * normalize(transpose(mat3(model)) * key_) * 2.2, slow = vec3(0., -time * .02, 0.);
  // far off, a step is as long as a pixel is wide: finer ones find nothing
  float least = max(.42, grainy * 1.25), fine_ = seen(2.6, grainy), broad_ = .35 + .65 * seen(8., grainy);
  for (int i = 0; i < 44 && left > .06 && t < far; i++) {
    vec3 p = o + r * t;
    float d = mass(p, n), skin = d;
    if (d > 2.6) { t += d - 2.2; continue; }
    // its skin is heads upon heads
    float rise, h = mix(.5, heads(p * .125 + 3., toward * .125, rise), broad_), k = .5;
    d += 2.3 - 2.9 * h;
    // no smaller head reaches this far out
    if (d > 1.5) { t += max(least, d - 1.1); continue; }
    if (fine_ > 0.) k = mix(.5, heads(TURN * p * .31 + slow), fine_);
    d -= 1.5 * k;
    if (t < 70. && d < .7) d -= .75 * (heads(TURN2 * p * .85 + 9.) - .5) * (1. - smoothstep(35., 70., t));
    // (a ray that only grazes it hurries on, to reach what is behind)
    if (d > 0.) { t += max(least * (1. + .09 * float(i)), d * .75); continue; }
    if (first < 0.) {
      first = t;
      // no feet through the roof of the gulf
      vec3 q = transpose(spin) * p + vec3(0., stretch, 0.);
      if (sunk() > 0. && small > .9 && length(q) - stretch < 1.5) discard;
    }
    float step_ = least * 1.35, thick = 1. - exp(d * step_ * 4.6);
    vec3 out_ = normalize(mat3(model) * (transpose(spin) * n));
    // a head is bright on the side where the cloud falls away toward the sun
    float side = -.42 * broad_ * rise + .045 * clamp(skin + dot(n, toward) + .3, -2., 5.);
    vec3 c = cloudy(mix(CREAM, vec3(1., .95, .92), .3), .16 + .5 * h + .42 * k, side + .06, out_, up, key_);
    if (params[5] > 0.) c += BOLT * params[5] * (.25 + h * k * 1.6);
    // it stands in its own shade, and in the light the deck throws back
    c *= mix(.66, 1., smoothstep(-2., params[1] * .5, p.y));
    sum += left * thick * c;
    left *= 1. - thick;
    t += step_;
  }
  float cover_ = 1. - left;
  if (cover_ < .02) discard;
  vec3 c = sum / cover_;
  c = mix(c, horizon(normalize(-eye)), veil(first * small, normalize(-eye)));
  pixel = vec4(sink(c, first * small), cover_ * (1. - smoothstep(660., 825., altitude / unit)) * (1. - smoothstep(1000., 1290., length(model[3].xyz) / unit)));
}`,
    },
    { // 5: inside the deck: torn scraps of it, near and far, going by
      soft: true,
      vertex: 'vec3 shaped(vec3 p) { return p * 40.; }',
      fragment: /* glsl */ `
${look('-eye')}
void main() {
  // and the dust of a tornado's wall, params[5] of it, dark and much faster
  float in_ = blind(), dust = params[5];
  if (in_ + dust <= 0. || room() < params[4]) discard;
  vec3 eye_ = anchor + eyeAt, dir = transpose(mat3(model)) * way() / unit, wind = vec3(time * 2.5, time * .3, time * 1.1);
  float wall = wallAt(normalize(eye_)), scraps = 0., d = .6;
  for (int i = 0; i < 5; i++, d *= 1.9) scraps += (mist((eyeAt + dir * d + wind * (1. + 3. * wall)) * 1.3 / d + float(i) * 7.) - .47) * (1. - .1 * float(i));
  vec4 cloud_ = vec4(white() * clamp(1. + 1.9 * scraps + .35 * dot(way(), skyUp), .3, 1.7), in_ * .92);
  if (dust > 0.) {
    // torn past along the way the wind goes, params[6..8]
    vec3 blow = vec3(params[6], params[7], params[8]), off = dir - blow * dot(dir, blow);
    float out_ = max(length(off), .02), along = dot(dir, blow) / out_, day = dayAt(skyUp);
    off /= out_;
    float shred = grain(vec3(off * 4.3 + blow * (along * .5 - time * 3.))) * .55 + grain(vec3(off * 10. + blow * (along * .9 - time * 5.))) * .45;
    dust *= smoothstep(.04, .4, out_);
    vec4 grit = vec4(mix(vec3(.07, .06, .11), vec3(.36, .30, .38), day) * (.4 + 1.4 * smoothstep(.4, .75, shred)), dust * smoothstep(.38, .72, shred) * .75);
    float a = grit.a + cloud_.a * (1. - grit.a);
    cloud_ = vec4((grit.rgb * grit.a + cloud_.rgb * cloud_.a * (1. - grit.a)) / max(a, .001), a);
  }
  pixel = cloud_;
}`,
    },
    { // 6: the great flash, going up from the mast until it is out of the air
      add: true,
      vary: 'uv = position.xy;',
      vertex: /* glsl */ `
out vec2 uv;
vec3 shaped(vec3 p) { return vec3((p.x - .5) * 60., (p.y - .06) * 330., 0.); }`,
      fragment: /* glsl */ `
in vec2 uv;
void main() {
  writeDepth();
  float x = (uv.x - .5) * 60., y = (uv.y - .06) * 330., on = params[1];
  // no thinner than a pixel, so that it is a line from orbit and not a row of dots
  float px = max(length(dFdx(eye)), length(dFdy(eye))) / unit, wide = .35 + .004 * max(y, 0.) + px;
  float beam = on * exp(-x * x / (wide * wide)) * smoothstep(-1., 2., y) * exp(-max(y, 0.) / 95.) * min(1.6, 1.2 + 2. * px);
  float r = length(vec2(x, y));
  // what the jars hold shows from far off as a glow, a little more with each
  float glow = (.035 * params[2] + 1.3 * on + .5 * params[3]) * exp(-r * .33) + .16 * on * exp(-r * .07);
  float edge = smoothstep(.0, .12, uv.x) * smoothstep(1., .88, uv.x) * smoothstep(0., .02, uv.y) * smoothstep(1., .6, uv.y);
  pixel = vec4((vec3(.72, .84, 1.) * beam * 1.8 + vec3(.42, .60, 1.) * glow) * edge, 1.);
}`,
    },
    { // 7: what the lightning house lights: the deck round it, and the three lines that lead in
      add: true,
      vary: 'at_ = position.xy;',
      vertex: /* glsl */ `
out vec2 at_;
vec3 shaped(vec3 p) {
  float r = p.y * p.y * params[0], a = p.x * 6.2831853;
  return vec3(sin(a) * r, 1.1 - r * r / 1662., -cos(a) * r);
}`,
      fragment: /* glsl */ `
in vec2 at_;
void main() {
  writeDepth();
  float r = at_.y * at_.y * params[0], a = at_.x * 6.2831853, px = max(length(dFdx(eye)), length(dFdy(eye))) / unit;
  vec2 q = vec2(sin(a), cos(a)) * r;
  // each stroke that comes in sends a pulse home along the lines
  float lines = 0.;
  for (int i = 0; i < 3; i++) {
    float b = 1.4 + 2.09 * float(i);
    vec2 along = vec2(sin(b), cos(b));
    float u = dot(q, along), v = dot(q, vec2(along.y, -along.x)), w = .5 + px * .7;
    float ahead = r - (58. - 34. * params[4]);
    float pulse = exp(-ahead * ahead * .05) * step(params[4], 1.4) + .22;
    lines += step(0., u) * exp(-v * v / (w * w)) * pulse * smoothstep(17., 21., r) * (1. - smoothstep(54., 60., r));
  }
  float puff = .45 + 1.1 * mix(.5, grain(vec3(q * .33, 1.5)), seen(3., px));
  float pool = exp(-r * r / 260.) * (.05 + .022 * params[2]) + .5 * params[3] * exp(-r * r / 700.) + params[1] * (.55 * exp(-r * r / 700.) + .10 * exp(-r * .05));
  float night_ = 1. - .75 * dayAt(skyUp);
  pixel = vec4((vec3(.45, .62, 1.) * pool * puff + vec3(.42, .72, 1.) * lines * .8) * night_ * smoothstep(1., .8, at_.y), under > 0. ? 0. : 1.);
}`,
    },
  ],
};
