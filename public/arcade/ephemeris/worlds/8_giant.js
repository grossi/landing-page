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

// The well of those that have a hall under their clouds. Both the deck and all that is seen in the hall ask for it.
const well = /* glsl */ `
#ifndef WELL
#define WELL
// the well, out of two whole numbers as in 8_hall.blood: where it is, how much longer one way, half how wide, and the three waves of its outline
// (where \`begins\` is, that has seen to it: once, and not at each place that asks)
#ifndef KNOW_WELL
#define KNOW_WELL if (!wellKnown_) wellKnow_();
#endif
bool wellKnown_ = false; vec3 wellAt_, wellA_, wellB_; vec3 wellIs_, wellFrom_;
void wellKnow_() {
  float place = signals[30] - 1., lat = floor(place / 4096.), lon = place - lat * 4096.; int k = int(signals[31]); // (whole as it is: with a half added, a number over 2^23 may round to the next)
  lat *= 1.5707963268 / 2047.; lon *= 6.2831853072 / 4095.;
  wellAt_ = vec3(cos(lat) * sin(lon), sin(lat), cos(lat) * cos(lon));
  vec3 side = vec3(cos(lon), 0., -sin(lon)), over = cross(wellAt_, side); float turn_ = float((k >> 9) & 63) * .0490873852;
  wellA_ = side * cos(turn_) + over * sin(turn_); wellB_ = over * cos(turn_) - side * sin(turn_);
  wellIs_ = vec3(1. + .07 * float((k >> 6) & 7), (65. + 65. * float(k & 63) / 63.) / stretch, .024 + .008 * float((k >> 17) & 7));
  wellFrom_ = vec3(float((k >> 20) & 15) * .3926990817, .61 * float((k >> 9) & 63), .37 * float(k & 63)); wellKnown_ = true;
}
// how far from its middle that is, 1 at the edge of the opening; past 3 it is only known to be far
float wellOff(vec3 d) {
  KNOW_WELL
  float most = 3.1 * wellIs_.x * wellIs_.y;
  if (dot(d, wellAt_) < 1. - .5 * most * most) return 9.;
  vec2 o = vec2(dot(d, wellA_) / wellIs_.x, dot(d, wellB_) * wellIs_.x); float r = length(o) / wellIs_.y;
  if (r > 3.) return r;
  return r * (1. + wellIs_.z * (1. - smoothstep(2., 2.9, r)) * dot(vec3(1.), sin(vec3(3., 4., 5.) * atan(o.y, o.x) + wellFrom_)));
}
float eyeOf(vec3 d) { return signals[30] < .5 ? 0. : 1. - smoothstep(.94, 1.06, wellOff(d)); }
// the light that runs in a dark one (src/worlds/8_dark.blood): how far along its way a place is, how far aside, and how far from its end, km; and how many
// seconds ago the last front came by
const float FUSE_LONG = 560., FUSE_FAST = 12.75, FUSE_EVERY = 20.;
// (the clouds of the others are drawn by a program without all that: it has PLAIN defined)
#ifdef PLAIN
bool fuses() { return false; }
#else
bool fuses() { return signals[24] < -.5; }
#endif
vec3 fuseAt_() { return vec3(signals[24] + 2., signals[30] + 2., signals[25]); }
vec3 fuseAhead_() { return vec3(signals[27], signals[28], signals[31]); }
// (far beside it nothing more is asked)
vec4 fuse_(vec3 d) {
  vec3 at = fuseAt_(), ahead = fuseAhead_();
  float x = stretch * dot(d, cross(at, ahead)); if (abs(x) > 270.) return vec4(-999., x, 999., 0.);
  float s = stretch * atan(dot(d, ahead), dot(d, at));
  return vec4(s, x, length(vec2(s - FUSE_LONG, x)), mod(time - s / FUSE_FAST, FUSE_EVERY));
}
// how many seconds ago the last one came to the end
float fuseEnd_() { return mod(time - FUSE_LONG / FUSE_FAST, FUSE_EVERY); }
#endif
`;

export default {
  air: [0.7, 0.7, 0.7], night: [0.09, 0.09, 0.14], thick: 0.9,
  // inside, its own dark band is all there is
  murkAt: 'BANDS[set_() * 4 + 1] * .5 + .07', murky: 0.045, fogs: 'fuses()',

  // the same sums as giant_swell and giant_low in the Blood
  slopes: true,
  // a dark one has more than the others (which is 1 there, and 0 for all of them): the light that runs in it
  fuller: 26, plain: true,
  // its deck is shaped, and a tile takes that shape up from its parent's bit by bit
  eases: true,
  wave: /* glsl */ `${well}
#ifndef RELIEF
#define RELIEF
float bent_(vec3 q) {
  float b = sin(dot(q, vec3(.0083, -.0061, .0072)) + 1.3), c = sin(dot(q, vec3(.0119, .0171, -.0143)) + b);
  return sin(dot(q, vec3(-.0094, .0127, .0109)) + 1.2 * b + .5 * c);
}
// fuse_relief in the Blood
float fused(vec3 d, float b, float base) {
  if (!fuses()) return base;
  vec4 f = fuse_(d);
  if (abs(f.y) > 130. || f.x < -60. || f.x > 690.) return base;
  float o = max(1. - smoothstep(5.5, 9.5, f.w), smoothstep(FUSE_EVERY - 1.4, FUSE_EVERY, f.w)) * smoothstep(-10., 25., f.x) * (1. - smoothstep(540., 580., f.x)) * (1. - smoothstep(55., 85., abs(f.y))), wide = 1. + 19. * o;
  // (the corners of the mesh lie a seventeenth of their distance apart, and walls that are steeper than that would stand there in shards: as far off as that
  // the light alone tells of it. How far aside it is and how high the eye is over all that counts, and not how deep the eye is: about a ship it is as in the Blood)
  vec3 e = -transpose(mat3(model)) * model[3].xyz / unit; float from_ = length(e);
  float shown = smoothstep(1.2, 3., 14. * wide / max(1., length(vec2(stretch * distance(e / from_, d), max(0., from_ - stretch)))));
  return min(base - 36. * shown * min(1., (wide - 1.) / 15.) * (1. - smoothstep(.2 * wide, wide, abs(b) * 62.)), -72. * (1. - smoothstep(26., 60., f.z)));
}
// how its deck is shaped, by its form: giant_relief in the Blood
float relief_(vec3 q) {
  vec3 d = q / stretch;
#ifdef FULLER
  const int form = 5;
#else
  int form = int(signals[29] + .5);
#endif
  float own = signals[2];
  q *= form == 0 ? .5 : form == 7 ? .75 : form == 4 || form == 5 ? .6 : 1.;
  if (form == 0) {
    float b = sin(dot(q, vec3(.0123, 0., .0088)) + own), c = sin(dot(q, vec3(-.0083, .0094, 0.)) + .8 * b), w = .5 + .5 * sin(dot(q, vec3(.041, .017, -.027)) + 1.5 * c) * sin(dot(q, vec3(0., .049, .021)) + 1.2 * b + own);
    return 20. * w * w * smoothstep(-.1, .9, b + .7 * c) - 4.;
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
#ifndef PLAIN
  if (form == 5) { float b = bent_(q); return fused(d, b, -34. * (1. - smoothstep(0., .75, abs(b)))); }
#endif
  if (form == 6) return -39. * smoothstep(.30, .80, sin(dot(q, vec3(.0131, .0052, 0.)) + own) * sin(dot(q, vec3(0., .0127, -.0061)) + 2. * own) * sin(dot(q, vec3(-.0047, 0., .0139)) + 3. * own));
  float t = smoothstep(.7, 2.5, sin(dot(q, vec3(.041, .023, 0.)) + own) + sin(dot(q, vec3(0., .047, -.019)) + 2. * own) + sin(dot(q, vec3(-.021, 0., .044)) + 3. * own));
  return 32. * t * (.82 + .18 * sin(.09 * q.x + .06 * q.z + 1.3 * sin(.043 * q.y + own)) * sin(.08 * q.y - .07 * q.x + 1.1 * sin(.039 * q.z - own))) - 2.;
}
float relief(vec3 q) {
#ifdef FULLER
  return relief_(q);
#else
  if (signals[30] < .5) return relief_(q);
  float off = wellOff(q / stretch), high = off < 1.9 ? 0. : relief_(q), c = (off - 1.85) / .30;
  return off >= 2.7 ? high : mix(-24. * (1. - smoothstep(1., 1.65, off)) + 13. * exp(-c * c), high, smoothstep(1.9, 2.7, off));
#endif
}
// a pixel asks for its spot more than once: the first answer is kept
vec3 shapedAt_ = vec3(1e9); float shapedBy_ = 0.;
#if defined(WHOLE) && !defined(MESH)
// (a ball wants its slope as well, by a pixel aside this way and that: all three in one loop)
mat2x3 aside_; vec2 beside_;
float shaped_(vec3 q) {
  vec3 u = normalize(q);
  aside_[0] = normalize(abs(u.y) < .9 ? vec3(u.z, 0., -u.x) : vec3(0., -u.z, u.y)); aside_[1] = cross(u, aside_[0]);
  for (int i = 0; i < 3; i++) {
    float high = relief(i == 0 ? q : q + (i == 1 ? aside_[0] : aside_[1]) * pixel_);
    if (i == 0) shapedBy_ = high; else if (i == 1) beside_.x = high; else beside_.y = high;
  }
  return shapedBy_;
}
#else
float shaped_(vec3 q) { if (q != shapedAt_) { shapedAt_ = q; shapedBy_ = relief(q); } return shapedBy_; }
#endif
#endif
float smooth_(vec3 q) { return -signals[20] * q.y * q.y / stretch; }
float wave(vec3 q) { return shaped_(q) - signals[20] * q.y * q.y / stretch + 1.5 * sin(dot(q, vec3(.031, .017, .024)) + .06 * time) + 1.1 * sin(dot(q, vec3(-.019, .047, .033)) - .05 * time) + .7 * sin(dot(q, vec3(.071, -.029, .052)) + .08 * time); }`,

  // its numbers are drawn in src/worlds/8_giant.blood, and come as signals
  begins: /* glsl */ `
int set_() { return int(signals[0] + .5); }
${palettes('BANDS', BANDS)}
${palettes('LIGHTS', LIGHTS)}
#define KNOW_WELL
void wellKnow_();
// (a dark one has its own light in its air)
void begins() { if (signals[30] > .5) wellKnow_(); AIR = mix(mix(vec3(.62), BANDS[set_() * 4 + 2], .7), LIGHTS[set_()] * .5 + .06, signals[26] * .8); }`,

  // (`pillar_rock` in src/worlds/8_hall.blood writes it so)
  faces: true,
  // under the clouds of some it is clear, down to a floor of its own: src/worlds/8_hall.blood
  hall: /* glsl */ `${well}
#define HALL
#ifdef FULLER
bool hall_() { return false; }
#else
bool hall_() { return signals[30] > .5; }
#endif
float above_ = 1.; // how much of the way to a point is over the deck
// (what stands about says itself where it is)
vec3 at_, eye_, sun_, round_ = vec3(0.); float pierces_ = 1.; // (and how much of the mist its light does not get through)
#ifdef THING
vec3 placeOf(vec3 from) { return at_; } vec3 eyePlace() { return eye_; } vec3 sunPlace() { return sun_; }
#elif defined(DOME)
// (its frame is turned as the planet is, but it is as large as it likes, and has the eye in its middle)
vec3 eyePlace() { vec3 d = normalize(transpose(mat3(model)) * skyUp); return d * (stretch - signals[20] * d.y * d.y * stretch - under); }
vec3 placeOf(vec3 from) { return eyePlace() + transpose(mat3(model)) * from / (length(model[0].xyz) * unit); } vec3 sunPlace() { return transpose(mat3(model)) * sun / length(model[0].xyz); }
#else
vec3 placeOf(vec3 from) { return transpose(mat3(model)) * (from - model[3].xyz) / unit; } vec3 eyePlace() { return placeOf(vec3(0.)); } vec3 sunPlace() { return transpose(mat3(model)) * sun; }
#endif
// over the level of the deck, local km
float overDeck(vec3 p) { float r = length(p); return r - stretch + signals[20] * p.y * p.y / (r * r) * stretch; }
// the color of its light: of its bands, and a little of what shines through the clouds of dark ones
vec3 glowing() { int at = set_(); return mix(BANDS[at * 4 + 2], LIGHTS[at], .35); }
// (where lanterns are all the light there is, it is darker)
vec3 hazed(float up) { return glowing() * (.15 + .30 * smoothstep(.30, -.30, up)) * (signals[25] > 2.5 ? .5 : 1.); }
// what a lantern shines with, by where it hangs
vec3 lantern_(vec3 p) { float own = grain(p * .0035 + 3.7); return mix(mix(LIGHTS[set_()], BANDS[set_() * 4 + 2], .3), vec3(1., .58, .22), .15 + .6 * smoothstep(.35, .65, own)); }
// in the clouds themselves nothing is seen but them, up to some km under their top
float clouded() { return under <= 0. ? 0. : (1. - smoothstep(5., 15., under)) * (1. - eyeOf(normalize(eyePlace()))); }
// In the canyon that the light runs in, when it has closed over one: streaks that one goes by, dark over one and lighter under, and light from where the last front went and
// the next one comes
vec3 fogged(vec3 ray) {
  // (what stands about has a frame of its own, and says itself where it is)
#ifdef THING
  vec3 r = normalize(at_ - eye_);
#else
  vec3 r = normalize(transpose(mat3(model)) * ray);
#endif
  vec3 e = eyePlace(), up = normalize(e), on = normalize(cross(cross(fuseAt_(), fuseAhead_()), up)), own = LIGHTS[set_()];
  vec4 f = fuse_(up); float to = dot(r, on), high = dot(r, up), here = smoothstep(-60., 20., f.x) * (1. - smoothstep(600., 680., f.x)) * (1. - smoothstep(60., 120., abs(f.y)));
  vec3 q = e + r * 26., p = e + r * 9.;
  float n = .5 * grain(vec3(dot(q, on) * .05, q.y * .11, dot(q, up) * .16)) + .3 * grain(vec3(dot(p, on) * .12, p.y * .3, dot(p, up) * .42) + 7.) + .2 * grain(q * .23);
  float gone = f.w * FUSE_FAST, come = (FUSE_EVERY - f.w) * FUSE_FAST, light = exp(-under * MURKY * .35) * (.15 + .85 * dayAt(skyUp));
  vec3 c = MURK * (.20 + 1.1 * light) * mix(1.5, .45, smoothstep(-.5, .8, high)) * (.45 + 1.1 * n);
  return c + here * own * (.35 + 1.1 * n) * (.85 * exp(-gone / 90.) * pow(max(0., .5 + .5 * to), 3.) + .75 * exp(-come / 45.) * pow(max(0., .5 - .5 * to), 3.) + .05);
}
vec3 sunk(vec3 color, float range, vec3 ray) {
  if (fuses()) return under <= 0. ? color : mix(color, fogged(ray), 1. - exp(-range * MURKY * 1.3));
  if (!hall_()) return sink(color, range);
  float thick = clouded();
  if (thick <= 0.) return color;
  float light = exp(-under * MURKY * .35) * (.15 + .85 * dayAt(skyUp));
  return mix(color, mix(hazed(dot(ray, skyUp)), MURK * (.12 + 1.1 * light), thick), 1. - exp(-range * MURKY * 2. * thick));
}
// how much of the day gets to a point: a beam through the well, and the light from under for all else
vec3 reaching(vec3 from) {
  if (!hall_()) return vec3(1.);
  vec3 p = placeOf(from); float deep = -overDeck(p);
  if (deep <= 0.) return vec3(1.);
  vec3 d = normalize(p), to = sunPlace(); float high = dot(to, d), beam = high > .03 ? eyeOf(normalize(p + to * deep / max(high, .08))) * smoothstep(.03, .15, high) : 0.;
  return mix(vec3(1.), .45 + 1.4 * glowing() + beam * 1.6, smoothstep(0., 7., deep));
}
// how far from the middle of the planet the deck is about the well: one that is spun flat is much lower there
float wellHigh() { KNOW_WELL return stretch * (1. - signals[20] * wellAt_.y * wellAt_.y); }
// Whether the eye's way to a point far behind goes in through the well: where it comes down to the deck
bool through(vec3 from) {
  vec3 e = eyePlace(), r = placeOf(from) - e; float far = length(r); r /= far; float b = dot(e, r), high = wellHigh() - 18., d = b * b - dot(e, e) + high * high;
  if (d <= 0.) return false;
  float to = max(0., -b - sqrt(d));
  return to < far - 5. && wellOff(normalize(e + r * to)) < 1.5;
}
vec4 halled(vec4 sky, vec3 ray) {
  if (!hall_() || under <= 0.) return sky;
  // There is sky where one looks out through the well. For the rest there is the ceiling, and behind it its color: two tiles of
  // it do not meet to the last bit, and there a line of stars would show
  vec3 e = eyePlace(), to = normalize(placeOf(ray * unit) - e); float b = dot(e, to), high = wellHigh() - 12., d = b * b - dot(e, e) + high * high;
  float out_ = d > 0. && length(e) < high ? 1. - smoothstep(1.45, 1.75, wellOff(normalize(e + to * (sqrt(d) - b)))) : 1. - smoothstep(1.45, 1.75, wellOff(normalize(e)));
  sky = mix(vec4(glowing() * .36 + .02, 1.), sky, max(out_, 1. - smoothstep(0., 3., under)));
  return mix(sky, vec4(sunk(vec3(0.), 1e3, ray), 1.), smoothstep(0., .1, clouded()));
}`,
  // from over the clouds one sees a lantern through the well only: of all that hang elsewhere nothing is drawn
  unseen: /* glsl */ `${well}
bool unseen(vec3 at, vec3 eye) {
  if (signals[25] < 2.5) return false;
  wellKnow_();
  float high = length(eye), y = eye.y / high, deck = stretch * (1. - signals[20] * wellAt_.y * wellAt_.y) - 18.;
  if (high < stretch * (1. - signals[20] * y * y) + 1.) return false;
  vec3 r = normalize(at - eye); float b = dot(eye, r), d = b * b - high * high + deck * deck;
  // (a lantern is some 90 km wide, and that much may be seen past the edge)
  return d <= 0. || wellOff(normalize(eye + r * (-b - sqrt(d)))) > 1.5 + 95. / (wellIs_.y * stretch);
}`,
  mist: /* glsl */ `
vec3 misted(vec3 color, vec3 from) {
  if (!hall_()) return color;
  // as much of the way as is under the deck
  float to = overDeck(placeOf(from)), at = overDeck(eyePlace()), share = to >= 0. ? at >= 0. ? 0. : at / (at - to) : at <= 0. ? 1. : to / (to - at);
  above_ = 1. - share;
  return mix(color, hazed(dot(normalize(from), skyUp)), 1. - exp(-length(from) / unit * share * .0042 * pierces_));
}
float mistOver(vec3 ray) { return 0.; }`,

  // far down, something that glows, seen by whoever goes to look for it
  surface: /* glsl */ `
// how ground leans that has relief of so many km, so many lumps to a km. Its slope is taken over an eighth of a lump, and not from one pixel to the
// next, as the bump of a skin is: a card reads noise in 256 steps a lump, and low over the ground each of those was a row of dots
vec3 leaning(vec3 n, vec3 p, float f, float km) {
  vec3 q = p * f; float h = grain(q);
  vec3 g = (vec3(grain(q + vec3(.125, 0., 0.)), grain(q + vec3(0., .125, 0.)), grain(q + vec3(0., 0., .125))) - h) * 8. * f * km;
  return normalize(n - g + n * dot(g, n));
}
vec3 gravel(in Site s, vec3 n) {
  float near_ = smoothstep(20., 7., s.range);
  if (near_ <= 0.) return n;
  n = leaning(n, s.p, 4., .030 * near_ * seen(.25, s.grainy));
  return s.range < 5. ? leaning(n, s.p, 16., .008 * smoothstep(5., 2., s.range)) : n;
}
bool looked_ = false;
void halls(inout Site s, inout Skin k) {
  // from over the clouds one sees it through the well only: what they hide need not be painted
  if (under <= 0. && !looked_) {
    vec3 way = s.up;
    if (tiled > .5) { vec3 from = eyePlace(); float a = overDeck(from), b = overDeck(s.q); way = normalize(mix(from, s.q, clamp((a + 16.) / max(1., a - b), 0., 1.))); }
    if (wellOff(way) > 1.6) { k.color = vec3(0.); return; }
  }
  if (tiled > .5) s.n = gravel(s, s.n); // (a ball is too far off for it)
  if (signals[25] < 1.5) {
    // The broken core: dark rock in beds, and the light in its gaps, that comes some way up their walls. All of it goes by where the
    // wall itself is: a skin has one height for some hundred meters of ground, and on a wall that is a saw of kilometers
    vec3 at = tiled > .5 ? placeOf(-eye) : s.q;
    float low = length(at) - stretch + signals[20] * s.up.y * s.up.y * stretch + 226.;
    // (the bed ends where a face of the mesh goes up, whatever its corners say: or one that reaches from the floor up the wall would be a bright spike)
    // (near by they are small, and each a little steeper or flatter than the next: there it takes more. And far off they are wider than the gap)
    float wide_ = smoothstep(12., 45., s.range);
    float upright = 1. - smoothstep(.55, .85, s.flat_), bed_ = smoothstep(9., 2., low) * (1. - upright) * (looked_ ? 1. : max(smoothstep(.15 + .55 * wide_, .70 + .22 * wide_, abs(dot(normalize(cross(dFdx(eye), dFdy(eye))), mat3(model) * s.up)) / length(model[0].xyz)), smoothstep(90., 200., s.range)));
    float rough_ = drift_(at, .09), fine_ = s.range < 90. ? mix(.5, grain(at * .7), seen(1.4, s.grainy) * smoothstep(90., 50., s.range)) : .5, grit = s.range < 20. ? mix(.5, grain(at * 3.), seen(.33, s.grainy) * smoothstep(20., 7., s.range)) : .5;
    // (on a wall the beds lie level, each of its own hardness)
    float layer = low * .16 + 1.1 * rough_, bed = mix(.5, grain(vec3(layer, 3.5, 11.5)), seen(6., s.grainy)), seam = smoothstep(.10, .0, abs(fract(layer) - .5)) * seen(1.5, s.grainy);
    vec3 hot = mix(LIGHTS[set_()], vec3(1., .62, .25), .45), stone = mix(vec3(.10, .09, .10), BANDS[set_() * 4 + 1] * .45, .5);
    float vein = pow(1. - abs(2. * drift_(at + vec3(0., time * .15, 0.), .045) - 1.), 3.), up_ = exp(-max(0., low) / 13.);
    k.color = stone * (.45 + .6 * rough_ + .5 * fine_) * (.55 + .9 * bed) * (1. - .45 * seam * upright) * (.85 + .3 * grit);
    // (the bed is a crust with the light in its cracks: near by one sees that, from afar it is all bright. No crack is thinner than a pixel, or
    // it would be a row of dashes: it is as much paler)
    float near_ = seen(6., s.grainy), blur = .06 * s.grainy, blur2 = .25 * s.grainy, crack = near_ > 0. ? smoothstep(.10 + blur, .02, abs(drift_(at + 31., .16) - .5)) * .8 / (1. + 12. * blur)
      + (s.range < 90. ? smoothstep(.06 + blur2, .01, abs(fine_ - .5)) * .35 / (1. + 20. * blur2) * smoothstep(90., 50., s.range) : 0.) : 0.;
    k.glow = hot * up_ * mix(.24 + .4 * rough_, mix(1.3 + 1.2 * vein, .22 + .35 * vein + 1.5 * crack, near_), bed_) * (.8 + .4 * grit) + stone * .10 * (.6 + .8 * bed);
    // (and it lights the walls over it, the lower the more)
    k.glow += k.color * hot * upright * 1.5 * exp(-max(0., low) / 34.);
    return;
  }
  if (signals[25] > 2.5) {
    // dark land, and the light of what hangs over it: how much falls here comes with the ground (lantern_light in 8_lanterns.blood)
    float rough_ = drift_(s.q, .07), fine_ = s.range < 90. ? mix(.5, grain(s.q * .7), seen(1.4, s.grainy) * smoothstep(90., 50., s.range)) : .5;
    float light = clamp(s.wear, 0., 1.); // (at the edge of a face it may be a little under 0)
    pierces_ = mix(1., .45, light);
    float fallen = pow(light, 1.5) * (.25 + .75 * smoothstep(.45, 1., dot(s.n, s.up)));
    k.color = mix(BANDS[set_() * 4 + 1] * .30, BANDS[set_() * 4] * .55, smoothstep(.25, .75, rough_ + .3 * (fine_ - .5))) * (.7 + .6 * rough_);
    vec3 lit_ = (k.color + .05) * lantern_(s.q) * 8. * fallen;
    // (on pale land it would burn out: one is to see the ground in it)
    k.glow = lit_ / (1. + 1.7 * max(lit_.x, max(lit_.y, lit_.z))) * (.55 + .9 * smoothstep(.3, .7, rough_ + .5 * (fine_ - .5))) + (k.color + .05) * .10 * glowing();
    return;
  }
  float rough_ = drift_(s.q, .09), fine_ = s.range < 90. ? mix(.5, grain(s.q * .7), seen(1.4, s.grainy) * smoothstep(90., 50., s.range)) : .5, grit = s.range < 20. ? mix(.5, grain(s.p * 4.), seen(.25, s.grainy) * smoothstep(20., 7., s.range)) : .5;
  // another deck, lit from under, with threads of light in it
  float shine = smoothstep(.15, .9, s.wear), thread = pow(1. - abs(2. * drift_(s.q + vec3(0., time * .12, 0.), .02) - 1.), 6.);
  k.color = BANDS[set_() * 4] * .3;
  // (from afar it is through some haze, and may be brighter)
  float billow = .30 * drift_(s.q, .05) + .40 * rough_ + .2 * fine_ + .1 * grit;
  k.glow = mix(BANDS[set_() * 4 + 1] * .26, BANDS[set_() * 4 + 2] * .85, shine * smoothstep(.25, .75, billow)) * mix(1.25, .80, seen(5., s.grainy)) * (.55 + .9 * billow) + LIGHTS[set_()] * thread * (.35 + .5 * billow);
  // (and what stands there has its shade on it)
  float shade = 1. - .45 * clamp(s.matter, 0., 1.); k.glow *= shade; k.color *= shade;
}
void surface(inout Site s, inout Skin k) {
  if (hall_()) {
    // From space a planet is a ball, and its corners are too far apart to go down through the well: there the ball is shut, and each pixel
    // looks on for itself, to where its way comes down to the floor
    Site t = s; vec3 r = s.up; float to = 0.;
    if (tiled < .5 && under <= 0. && wellOff(s.up) < 1.3) {
      vec3 p = placeOf(-eye); r = normalize(p - eyePlace()); float b = dot(p, r), deep = length(p) - overDeck(p) - 192., d = b * b - dot(p, p) + deep * deep; to = d > 0. ? -b - sqrt(d) : 900.;
      t.up = normalize(p + r * to); t.range = s.range + to; looked_ = true;
      vec3 x = dFdx(s.up), y = dFdy(s.up); vec4 one = textureGrad(skinA, t.up, x, y); vec2 two = textureGrad(skinB, t.up, x, y).rg;
      // (from far off there is no skin yet, and it goes by the corners)
      t.n = normalize(mix(s.n, one.xyz * 2. - 1., skinned)); t.matter = mix(s.matter, one.w, skinned); t.height = mix(s.height, two.r, skinned); t.wear = mix(s.wear, two.g, skinned); t.q = t.up * (stretch + t.height); t.p = t.q - anchor; t.flat_ = clamp(dot(t.n, t.up), 0., 1.);
    }
    halls(t, k); // (in one place, for it is long)
    if (looked_) {
      float mist_ = 1. - exp(-to * .0042 * pierces_); pierces_ = 1.; k.color *= .5 * (1. - mist_); k.glow *= 1.5; k.glow = mix(k.glow, hazed(dot(r, skyUp)), mist_);
    } else s.n = t.n;
    return;
  }
  float slow = drift_(s.q + vec3(0., time * .2, 0.), .05), vein = pow(1. - abs(2. * grain(s.q * .09 + slow * 2.) - 1.), 5.);
  vec3 tone = BANDS[set_() * 4 + 1];
  k.color = tone * .12;
  k.glow = mix(tone * .25, mix(vec3(1.3, .5, .16), tone * 2., .35), vein * .8 + .3 * smoothstep(.5, .8, slow)) * .8;
}`,

  scenery: /* glsl */ `
// A lantern: a skin that light comes through, the more the thinner it is, which its corners say; and dark wood that holds it
void lantern(vec3 from, inout vec3 color, inout float glow) {
  // (over the clouds there is nothing of it)
  float high = length(at_) - stretch;
  // Nor is one seen from over them but in through the well. (From space all that stands on a planet is drawn nearer than it is, or the ball would cover it)
  if (overDeck(eye_) > 0. && !through(from)) discard;
  if (overDeck(at_) > -60. && high > wave(at_ * stretch / (high + stretch)) + .2) discard;
  float thin = glow, far = length(from) / unit, face = abs(dot(normalize(round_), normalize(from)));
  float blot = grain(at_ * .13), fine_ = far < 120. ? mix(.5, grain(at_ * .9), smoothstep(120., 50., far)) : .5, vein = pow(1. - abs(2. * grain(at_ * vec3(.21, .09, .21) + 7.) - 1.), 6.) * smoothstep(300., 120., far);
  // (brightest where one looks straight in, and darker where the way through its skin is long)
  thin = mix(thin, .45 + .55 * thin, smoothstep(.04, .16, thin) * smoothstep(120., 300., far)); // (from far off its ribs would be stripes)
  float shines = thin * (.22 + .78 * face * face) * (.78 + .36 * blot + .2 * (fine_ - .5)) * (1. - .35 * vein);
  int i = set_() * 4; float bark = far < 200. ? mix(.5, grain(at_ * vec3(1.1, .16, 1.1)), smoothstep(200., 90., far)) : .5; vec3 wood = mix(BANDS[i + 1] * .25, BANDS[i] * .6, .35 * blot + .3 * fine_ + .35 * bark) * (.6 + .8 * bark), hot = lantern_(at_);
  float skin_ = smoothstep(.04, .16, thin);
  color = mix(wood, mix(hot * hot * .7, hot + .25 * shines, smoothstep(.15, .8, shines)), skin_);
  glow = mix(.22, .5 + 2.6 * shines * shines, skin_);
  pierces_ = mix(1., .35, skin_);
}
// a pillar: the stone of its planet in beds, that is lit from under and from the day over the clouds
void scenery(vec3 from, inout vec3 color, inout float glow) {
  vec3 way_ = color, off = transpose(mat3(model)) * (from - model[3].xyz) / (unit * length(model[0].xyz)), back = transpose(mat3(model)) * -model[3].xyz / (unit * length(model[0].xyz)), to = transpose(mat3(model)) * sun / length(model[0].xyz);
  at_ = off; eye_ = back; sun_ = to;
  // (near by each is drawn by itself, and the draw says where on the planet it stands)
  if (foot <= 0. && params[2] > .5) {
    mat3 stands_ = mat3(params[4], params[5], params[6], params[7], params[8], params[9], params[10], params[11], params[12]); vec3 base = vec3(params[13], params[14], params[15]);
    at_ = base + stands_ * off; eye_ = base + stands_ * back; sun_ = stands_ * to;
  }
  // what each corner has for its color is the way it faces there: it is round, near by and from afar. (Seen as a speck it has the mean of many, which is none)
  way_ = way_ * 2. - 1.;
  vec3 flat_ = cross(dFdx(from), dFdy(from));
  round_ = dot(way_, way_) > .4 ? mat3(model) * way_ : dot(flat_, from) > 0. ? -flat_ : flat_;
  if (signals[25] > 2.5) { lantern(from, color, glow); return; }
  if (fuses()) {
    // the tree where the light ends: dark glass, a little of it always alight within; each front that comes climbs it, faster than it ran, and dies down in it
    vec3 m = normalize(round_), eye = -normalize(from); if (dot(m, eye) < 0.) m = -m;
    float y = length(at_) - stretch + 112. - smooth_(at_), on = clamp(dot(m, eye), 0., 1.), rim_ = pow(1. - on, 2.5), te = fuseEnd_(), up_ = te * 75., left_ = up_ - y;
    vec3 own = LIGHTS[set_()];
    float lit_ = left_ > 0. ? exp(-left_ / 60.) * exp(-te / 3.) * 1.6 + .5 * exp(-te / 2.) : 0., head_ = exp(-left_ * left_ / 160.) * step(te, 3.6), far_ = length(from) / unit;
    // veins of light that creep upward: near by there are finer ones between them
    float vein_ = pow(clamp(1. - abs(2. * grain(at_ * vec3(.16, .05, .16) + vec3(0., -time * .5, 0.)) - 1.), 0., 1.), 5.), less_ = smoothstep(150., 60., far_); if (less_ > 0.) vein_ = mix(vein_, max(pow(vein_, 2.2), .8 * pow(clamp(1. - abs(2. * grain(at_ * vec3(.62, .21, .62) + vec3(5., -time * 1.1, 0.)) - 1.), 0., 1.), 11.)), less_);
    color = own * (.16 + .5 * own) + horizon(reflect(-eye, m)) * (.10 + .6 * rim_);
    color = mix(color, mix(own, vec3(1.), .35), clamp(.55 * lit_ + head_ + .5 * vein_ * (.25 + lit_), 0., 1.));
    glow = .30 + .5 * rim_ + 1.1 * vein_ * (.6 + lit_) + 1.2 * lit_ + 2.6 * head_;
    // (from far off its crown is a light, that flares as one has climbed it)
    float crown_ = smoothstep(500., 2600., far_) * smoothstep(110., 190., y); color = mix(color, mix(own, vec3(1.), .5), crown_); glow += crown_ * (1.1 + 4. * exp(-max(0., te - 2.4) / 1.8) * step(2.4, te));
    return;
  }
  int i = set_() * 4; float low = overDeck(at_), far = length(from) / unit;
  // in beds, not quite level, with a seam here and there
  float layer = low * .085 + 1.6 * grain(at_ * .045), bed = grain(vec3(layer, 3.5, 7.5)), seam = smoothstep(.07, .0, abs(fract(layer * 1.7) - .5)) * smoothstep(260., 90., far);
  float fine_ = far < 260. ? mix(.5, .7 * grain(at_ * .5) + .3 * (far < 90. ? grain(at_ * 2.3) : .5), smoothstep(260., 60., far)) : .5;
  color = mix(BANDS[i + 1] * .5, BANDS[i] * .95, smoothstep(.28, .72, bed)) * (.6 + .65 * fine_) * (1. - .35 * seam);
  glow = smoothstep(-90., -200., low) * .55 + .04;
  // The floor rises to its foot, and is dark there
  // (hall_land in 8_hall.blood): the foot is as well, and some of the floor lies on it, ragged. How high that is there says the draw
  if (foot <= 0. && params[2] > .5) {
    float over_ = low + 190. + 60. - params[1] / .49 * 120., heap = smoothstep(7., 0., over_ + 9. * (grain(at_ * .11) - .5) + 4. * (fine_ - .5));
    glow *= mix(.5, 1., smoothstep(-4., 30., over_));
    color = mix(color, mix(BANDS[i + 1] * .26, BANDS[i + 2] * .85, .12) * (.4 + .4 * grain(at_ * .09) + .25 * fine_), heap); glow = mix(glow, 1., heap);
  }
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
// The walls of the canyon that the light runs in. Their folds stay where they are, dark ones and lit ones, and fly past; threads of lightning run in them with the
// front, lengthways, each in kinks. There are two lots of them, and while the one goes out the other comes, each two and a half times a second: nothing that fills the
// picture may blink faster than three times, which is hard on the eyes and harms some. \`f\` is \`fuse_\` of the place, \`rel\` how far down it is
vec3 walled(in Site s, vec3 q, float rel, vec4 f) {
  vec3 own = LIGHTS[set_()], pale = mix(own, vec3(1.), .7), up = mat3(model) * s.up; float te = fuseEnd_(), flash = max(1. - smoothstep(.8, 4.2, te), smoothstep(FUSE_EVERY - .4, FUSE_EVERY, te));
  // (\`wide_\` goes from one wall through the middle to the other: no seam where they meet)
  float wide_ = bent_(q * .6) * 62., x = abs(wide_), on = smoothstep(575., 550., f.x), gone = f.w * FUSE_FAST, come = (FUSE_EVERY - f.w) * FUSE_FAST, day = dayAt(up), high = max(0., dot(up, sun));
  float tail = max(exp(-gone / 46.), .55 * exp(-come / 7.)), head = max(exp(-gone / 4.5), exp(-come / 3.));
  float fold = .64 * grain(vec3(f.x * .12 + .9 * grain(vec3(f.x * .05, rel * .07, wide_ * .04)), rel * .03, wide_ * .05)) + .36 * grain(vec3(f.x * .38, rel * .09, wide_ * .14) + 9.);
  fold = smoothstep(.34, .68, fold);
  vec3 c = (BANDS[set_() * 4 + 2] * .10 + .010) * (day * (.35 + 1.1 * high) * vec3(1.06, 1., .94) + NIGHT * 1.5) * (.5 + .7 * fold) + own * smoothstep(-6., -40., rel) * .11 * (.5 + .9 * fold);
  if (gone < 110. || come < 20.) {
    float thread = 0.;
    if (gone < 110.) {
      vec2 turn_ = time * 2.5 + vec2(0., .5), beat = floor(turn_) * .37, lit = sin(3.14159 * fract(turn_)); lit *= lit * 1.5; beat += fract(turn_) * .05;
      float jag = .75 * (grain(vec3(gone * .5, rel * .2, time * .6)) - .5), fine_ = clamp(s.grainy * .5, 0., .06);
      float one = 1. - abs(2. * grain(vec3(gone * .035 + .3 * beat.x, rel * .13 + jag, wide_ * .09 + .5 * beat.x)) - 1.), two = 1. - abs(2. * grain(vec3(gone * .06 + 5., rel * .24 + 1.4 * jag, wide_ * .17 - .8 * beat.y)) - 1.);
      thread = (lit.x * smoothstep(.955 - fine_, .998, one) + .75 * lit.y * smoothstep(.965 - fine_, .999, two)) * exp(-gone / 30.) * smoothstep(-2., -20., rel);
    }
    c += on * (own * tail * (.05 + .95 * fold) * (.70 * exp(-x / 22.) + .16 * exp(-x / 60.)) + pale * 1.5 * thread + pale * head * (.35 + .9 * fold) * 1.7 * exp(-x / 15.));
  }
  return c + mix(own, vec3(1.), .3) * flash * (1.3 * exp(-f.z * f.z / 5200.) + .45 * exp(-f.z / 120.)) * (.55 + .7 * fold) + own * .25 * exp(-f.z * f.z / 1800.);
}
vec4 flood(in Site s, vec3 n, vec3 ray, float deep) {
  // (from in the clouds no wall of the canyon is seen, or its edges would be lines in them)
  float in_ = fuses() ? smoothstep(1., 10., under) : 0.;
  vec3 fog_ = in_ > 0. ? fogged(ray) : vec3(0.);
  if (in_ >= 1.) return vec4(fog_, 1.);
  int set = set_() * 4;
  float y = s.up.y, many = signals[1], storm = 0., great = 0., arms = 0.;
  // (what its form settles is said in the text, where a program is for the dark ones alone, FULLER, or for all but them, PLAIN: Direct3D's compiler
  // takes seconds for what is never used)
#ifdef FULLER
  const float dark = 1., welled = 0., smooth_ = 0., about_ = 0.;
#else
#ifdef PLAIN
  const float dark = 0.;
#else
  float dark = signals[26];
#endif
  float welled = fuses() ? 0. : signals[27], smooth_ = fuses() ? 0. : signals[28], about_ = signals[24];
#endif
  vec3 q = s.up * stretch, at = q;
  // In the canyon that the light runs in there is that and dark cloud, and none of all that follows: most of what one sees in there is its walls
  float gorge_ = 0.; vec3 walls_ = vec3(0.); vec4 run_ = vec4(-999., 999., 999., 0.);
  if (fuses()) {
    run_ = fuse_(s.up);
    if (tiled > .5 && abs(run_.y) < 90. && run_.x > -20. && run_.x < 650. && s.range < 750.) {
      // (by how far off it is, and not by how much a pixel shows of it: a wall that is seen along itself would be taken for one seen from space)
      float rel = shapedBy_;
      gorge_ = smoothstep(-12., -22., rel) * smoothstep(750., 220., s.range) * smoothstep(-20., 20., run_.x) * smoothstep(650., 610., run_.x) * smoothstep(90., 60., abs(run_.y));
      if (gorge_ > 0.) walls_ = walled(s, q, rel, run_);
      if (gorge_ >= 1.) return vec4(in_ > 0. ? mix(walls_, fog_, in_) : walls_, 1.);
    }
  }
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
  if (about_ > 0. && s.up.y > 0.) {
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
  if (about_ <= 0.) c = mix(c, mix(BANDS[set + 1], BANDS[set + 2], .5 + curl), smoothstep(.72, .97, abs(y)) * .7 * (1. - smooth_));
  // inside the figure it is dark, with a pale rim
  c = mix(c, BANDS[set + 1] * .55, figure * .6);
  if (about_ > 0.) c = mix(c, BANDS[set + 3], .8 * smoothstep(.09, .02, side));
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
  // (whoever asks for the flood has just asked \`wave\` for this very spot)
  float rel = shapedBy_;
  vec3 lean = bumped(normalize(mat3(model) * s.up), -eye / unit, rel);
#ifdef WHOLE
  lean = normalize(mat3(model) * (s.up - (aside_[0] * (beside_.x - rel) + aside_[1] * (beside_.y - rel)) / s.grainy));
#endif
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
  // (the canyon that the light runs in is dark but for that)
  float lane_ = 1. - .82 * smoothstep(-60., 0., run_.x) * smoothstep(680., 600., run_.x) * smoothstep(130., 60., abs(run_.y));
  // (far down there is a glow under it)
  lit_ += mix(BANDS[set + 1] * vec3(1.5, .8, .5), LIGHTS[set / 4], dark) * low_ * (.10 + .5 * dark) * (.6 + .8 * h) * lane_;
  lit_ += LIGHTS[set / 4] * (LIGHTS[set / 4] * .75 + .25) * seam * dark * 1.8 * lane_;
  if (abs(run_.y) < 260. && run_.x > -200. && run_.x < 820.) {
    float te = fuseEnd_(), flash = max(1. - smoothstep(.8, 4.2, te), smoothstep(FUSE_EVERY - .4, FUSE_EVERY, te)), far_ = smoothstep(220., 750., s.range);
    vec3 own = LIGHTS[set / 4];
    if (far_ > 0. && abs(run_.y) < 90.) {
      // From space a runner: a bright head, and a tail that grows thin and goes out along the lane behind it
      float x = abs(bent_(q * .6)) * 62., gone = run_.w * FUSE_FAST, by = min(gone, (FUSE_EVERY - run_.w) * FUSE_FAST), thin_ = mix(17., 6., smoothstep(0., 230., gone)), off = by * by + x * x;
      lit_ += far_ * smoothstep(-20., 20., run_.x) * smoothstep(575., 550., run_.x) * smoothstep(90., 60., abs(run_.y)) * (mix(mix(own, vec3(1.), .7), own, smoothstep(0., 60., gone)) * 2.4 * smoothstep(0., 16., gone) * smoothstep(255., 225., gone) * exp(-gone / 120.) * exp(-x * x / (2. * thin_ * thin_)) + mix(own, vec3(1.), .7) * 2.6 * exp(-off / 420.) + own * .5 * exp(-off / 3200.));
    }
    // and where it ends all lights up
    lit_ += mix(own, vec3(1.), .3) * flash * (1.3 * exp(-run_.z * run_.z / 5200.) + .45 * exp(-run_.z / 120.) * smoothstep(258., 130., run_.z)) * (.6 + .8 * h) + own * .25 * exp(-run_.z * run_.z / 1800.);
  }
  lit_ = mix(lit_, walls_, gorge_);
  if (in_ > 0.) lit_ = mix(lit_, fog_, in_);
  // lightning, somewhere, now and then
  vec3 cell_ = floor(q * .006);
  float spark = pow(max(0., sin(time * .9 + hash(dot(cell_, vec3(1., 57., 113.))) * 400.)), 220.) * (.6 + .4 * sin(time * 41.));
  lit_ += vec3(.55, .6, 1.) * spark * max(1. - day, dark) * (1. + 2. * dark) * (.2 + h) * exp(-dot(fract(q * .006) - .5, fract(q * .006) - .5) * 22.);
  if (!hall_()) return vec4(lit_, 1.);
  // Light comes up through the well. And from below it is a ceiling: lit by the floor, and a little of the day comes through
  // (its rim is ragged, but not finer than a pixel, or it flickers; and a pixel wide. gl.js covers a part of such a pixel's samples, for what is half clear
  // would still hide what is behind it)
  float off_ = wellOff(s.up), rim = off_ - 1. + .10 * (h - .55) * (1. - .8 * smoothstep(.12, .6, s.grainy)), soft_ = clamp(fwidth(rim), 1e-4, .15);
  // (the card knows which side of it is seen: a ceiling from below. By the way of the gaze it cannot be told, for the far wall
  // of the well is higher than the eye, and faces it)
  bool below_ = !gl_FrontFacing;
  if (off_ > 3. && !below_) return vec4(lit_, 1.);
  if (below_) {
    vec3 tone = mix(glowing(), BANDS[set], .35);
    above_ = 0.; // (the way there is under the deck, wherever the eye is: no air of the open sky lies on it)
    lit_ = tone * (.20 + .60 * h) * (.75 + .55 * drift_(q, .02)) * (1. - .35 * clamp(rel / 30., -1., 1.)) + c * day * .10;
    lit_ = mix(lit_, hazed(dot(ray, skyUp)), 1. - exp(-s.range * .0042));
  } else lit_ += mix(BANDS[set + 3], LIGHTS[set / 4], .45) * .95 * exp(-max(0., off_ - 1.) * 2.6) * (.5 + .8 * h) * smoothstep(2.6, 1.7, off_);
  return vec4(lit_, clamp(rim / soft_ + .5, 0., 1.));
}`,
};
