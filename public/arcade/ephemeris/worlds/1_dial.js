// The Sunken Dial. What each part means: web/shaders/world.js.

// The sand and the shade, as src/worlds/1_dial.blood has them, for every
// shader of this world. `signals`: eight directions, the sun, the spire, the
// five places and the well; then the storm, and which way the two vanes point.
const DIAL = /* glsl */ `
const float R_ = 620., EYE_TALL = 142., EYE_OUT = 7.5, EYE_IN = 5.;
const vec3 WIND = vec3(-.652817, .497888, -.570909), EAST = vec3(.927178493, 0., .374619863), NORTH = vec3(.18599575, .868041321, -.460336666);
vec3 way(int i) { return vec3(signals[i * 3], signals[i * 3 + 1], signals[i * 3 + 2]); }
#define SUN way(0)
#define SPIRE way(1)
#define WELL way(7)
#define STORM way(8)

// a dune's outline along the wind, its slope, and how it changes with where its crest is;
// the crest is the rounder the broader \`px\`, or a mesh of such steps would cut it into teeth
vec3 dune(float u, float crest, float px) {
  float a = u / crest, b = (1. - u) / (1. - crest), a_ = 1. / crest, b_ = -1. / (1. - crest), s = sqrt((a - b) * (a - b) + .03 + .18 * px * px);
  float t = .5 * (a + b - s), ac = -a * a_, bc = -b * b_, k = t * (3. - 1.5 * t) * .5;
  return vec3(t * t * (1.5 - .5 * t), k * (a_ + b_ - (a - b) * (a_ - b_) / s), k * (ac + bc - (a - b) * (ac - bc) / s));
}
// the dunes over the level; those finer than \`px\` km go. \`erg\`: 0 on bare pans, 1 in the
// sand seas. \`g\` is their slope, worked out along with them: it costs far less than asking again
float dunes(vec3 q, float px, out float erg, out vec3 g) {
  const vec3 K1 = vec3(.0092, -.006, .0075), K2 = vec3(.0205, .0213, -.0049), K3 = vec3(-.0252, .0303, .0606), K4 = vec3(.0768, .1387, -.0545),
    K5 = vec3(.0987, -.1381, .2819), K6 = vec3(.2271, .1325, .01), K7 = vec3(.6936, 1.0738, -.3821), K8 = vec3(-.5665, .309, .8034), K9 = vec3(-.469, .6536, -.5927);
  float a = dot(q, K1) + .7, b1 = sin(a); vec3 g1 = K1 * cos(a);
  a = dot(q, K2) + 1.4 * b1; float b2 = sin(a); vec3 g2 = (K2 + 1.4 * g1) * cos(a);
  a = dot(q, K3) + 1.6 * b1 - .9 * b2; float b3 = sin(a); vec3 g3 = (K3 + 1.6 * g1 - .9 * g2) * cos(a);
  // (signals[31]: how much more sand there is than at home, beyond it)
  float t = clamp((b2 + .28 * b3 + signals[31] + .7) / 1.1, 0., 1.);
  erg = t * t * (3. - 2. * t);
  vec3 ge = (g2 + .28 * g3) * (5.4545 * t * (1. - t));
  a = dot(q, K4) + 1.3 * b2; float c1 = sin(a); vec3 h1 = (K4 + 1.3 * g2) * cos(a);
  a = dot(q, K5) + 1.7 * c1; float c2 = sin(a); vec3 h2 = (K5 + 1.7 * h1) * cos(a);
  float x = (dot(q, WIND) + 18. * b2 + 9. * b3 + 3.6 * c1 + 1.5 * c2) / 13., n = floor(x), row = fract(n * .618034), k = .75 + .6 * row;
  a = dot(q, K6) * k + 6.2832 * row + 1.9 * c1;
  t = clamp((sin(a) + .45 * c2 + .75) / 1.25, 0., 1.);
  float tall = t * t * (3. - 2. * t);
  vec3 gt = ((K6 * k + 1.9 * h1) * cos(a) + .45 * h2) * (4.8 * t * (1. - t)), d = dune(x - n, .8 - .18 * tall, min(px, 3.));
  float far_ = 1. - smoothstep(3., 8., px), near_ = 1. - smoothstep(.6, 1.7, px), big = d.x * tall, part = .36 * (.3 + .7 * erg), small_ = .28;
  g = 2.6 * (erg * far_ * (WIND + 18. * g2 + 9. * g3 + 3.6 * h1 + 1.5 * h2) / 13. * (d.y * tall) + erg * far_ * gt * (d.x - .18 * d.z * tall) + ge * mix(.2, big, far_));
  if (near_ > 0.) {
    a = dot(q, K7) + 1.2 * c2; float d1 = sin(a); vec3 e1 = (K7 + 1.2 * h2) * cos(a);
    a = dot(q, K8) + 2. * c1; float d2 = sin(a); vec3 e2 = (K8 + 2. * h1) * cos(a);
    d = dune(fract((dot(q, K9) + .5 * d1 + 2.2 * c1 + c2) / 3.1), .74, 0.);
    float m = .65 + .35 * d2;
    small_ = mix(.28, d.x * m, near_);
    g += part * near_ * ((K9 + .5 * e1 + 2.2 * h1 + h2) / 3.1 * (d.y * m) + e2 * (.35 * d.x));
  }
  g += .252 * ge * small_;
  return 2.6 * erg * mix(.2, big, far_) + part * small_;
}
// The works of the machine that lie about: where the one in this cell would be, and 2, or 1
// near the spires and the jewel, or 0 for none: as \`dial_work_spot\` in 1_dial.blood has it.
const float CELL = 72.;
uint coords(ivec3 c, uint seed) {
  uint h = (seed ^ (uint(c.x) * 0x9e3779b1u)) * 0x85ebca6bu;
  h ^= h >> 13; h = (h ^ (uint(c.y) * 0xc2b2ae35u)) * 0x27d4eb2fu;
  h ^= h >> 13; h = (h ^ (uint(c.z) * 0x165667b1u)) * 0x9e3779b1u;
  return h ^ (h >> 16);
}
const vec3 HAND = vec3(.187219813, -.561534714, .805994731), HAND_X = vec3(.59892924, -.585097755, -.546758066), HAND_Z = vec3(-.778609342, -.585097755, -.226777667);
vec4 workAt(vec3 q) {
  ivec3 c = ivec3(floor(q / CELL));
  uint h = coords(c, 1747u);
  vec3 d = normalize(vec3(c) + .25 + .5 * vec3(h & 1023u, (h >> 10) & 1023u, (h >> 20) & 1023u) / 1023.), at = d * R_, f = at / CELL - vec3(c);
  if (any(lessThan(f, vec3(.25))) || any(greaterThan(f, vec3(.75)))) return vec4(0.);
  return vec4(at, abs(dot(d, SPIRE)) > .955 || dot(d, HAND) > .985 ? 1. : 2.);
}
float mountain(vec3 v) {
  float r = length(v), fold = abs(sin(1.5 * atan(dot(v, EAST), dot(v, NORTH)) + .06 * r + .4)), t = clamp(1. - r / (27. - 9. * fold), 0., 1.);
  return 13. * t * sqrt(sqrt(t));
}
const vec3 CALM[7] = vec3[7](vec3(.25, 7., 24.), vec3(0., 16., 30.), vec3(.3, 8., 24.), vec3(.4, 9., 24.), vec3(.3, 9., 20.), vec3(.4, 12., 32.), vec3(.1, 5., 15.));
// the sand over the level, and its slope in \`g\`
vec4 work_ = vec4(0.);
float sand(vec3 q, float px, out float erg, out vec3 g) {
  float h = dunes(q, px, erg, g), c = dot(q, SPIRE) / R_;
  // the wind banks it up behind what stands in it
  vec4 w = work_ = workAt(q);
  vec3 v = q - w.xyz;
  float in_ = 1. - dot(v, v) / 324.;
  if (w.w > 1.5 && in_ > 0.) {
    float along = dot(v, WIND), k = along > 0. ? .55 : 0.;
    vec3 u = v - WIND * (along * k);
    float bank = 1.7 * exp(-dot(u, u) / 42.);
    h += bank * in_ * in_;
    g -= bank * in_ * (in_ / 21. * (u - WIND * (dot(u, WIND) * k)) + v / 81.);
  }
  if (c < .5 && dot(q, HAND) > .98 * R_) {
    float x = dot(q, HAND_X), z = dot(q, HAND_Z), past = max(0., abs(z) - 74.), k = x * x / 95.;
    float left = mix(.2, 1., smoothstep(12., 34., length(vec2(x, past)))), ends = 2.1 * (1. - smoothstep(0., 12., past));
    g = g * left + HAND_X * (ends * exp(1. - k) * (1. - k) * x / 47.5);
    return h * left + ends * k * exp(1. - k);
  }
  if (c < -.98) {
    float left = mix(.15, 1., smoothstep(14., 60., length(vec2(dot(q, EAST), dot(q, NORTH)))));
    g *= left;
    return h * left;
  }
  if (c < .97) return h;
  for (int i = 0; i < 7; i++) {
    v = q - (i == 5 ? SPIRE : i == 6 ? WELL : way(i + 2)) * R_;
    float r = length(v), t = clamp((r - CALM[i].y) / (CALM[i].z - CALM[i].y), 0., 1.), m = mix(CALM[i].x, 1., t * t * (3. - 2. * t));
    if (t < 1.) g = g * m + v * (h * (1. - CALM[i].x) * 6. * t * (1. - t) / ((CALM[i].z - CALM[i].y) * max(r, .01)));
    h *= m;
  }
  // the mountain over the clock
  v = q - way(3) * R_;
  if (dot(v, v) < 729.) {
    float m = mountain(v);
    h += m;
    g += (EAST * (mountain(v + EAST * .1) - m) + NORTH * (mountain(v + NORTH * .1) - m)) * 10.;
  }
  return h;
}
// The slope is found by asking for the height at three points close together;
// the first answer holds for the others, by its own slope. A fragment knows how
// broad its pixel is, and a corner of the mesh how far off its neighbours are: each leaves
// out what is finer.
vec3 sandAt = vec3(1e9), slope_;
float high_, erg_, coarse_ = 0.;
float standing(vec3 q) {
  vec3 d = q - sandAt;
#ifdef MURK
  if (dot(d, d) > 1e4) { high_ = sand(q, pixel_, erg_, slope_); sandAt = q; return high_; }
#else
  if (dot(d, d) > 1e4) { high_ = sand(q, coarse_, erg_, slope_); sandAt = q; return high_; }
#endif
  return high_ + dot(slope_, d);
}
// the shade of the spire that fell, as \`dial_hand_shade\` has it
float fallen(vec3 q, vec3 to, float skip) {
  if (dot(q, HAND) < .97 * R_) return 0.;
  float x = dot(q, HAND_X), z = dot(q, HAND_Z), y = dot(q, HAND) - R_ + z * z / (2. * R_) - 5., sx = dot(to, HAND_X), sy = dot(to, HAND), k = 1. / (sx * sx + sy * sy);
  float along = -(x * sx + y * sy) * k, on = max(0., along);
  if (along < skip && (skip > 0. || x * x + y * y > 60.)) return 0.;
  float soft = .15 + .008 * on;
  return smoothstep(-soft, soft, 7.7 - abs(x * sy - y * sx) * sqrt(k)) * (1. - smoothstep(58., 59.5, abs(z + dot(to, HAND_Z) * on + 3.)));
}
// the shadow of a vane and its mast, those of the clock (0) or the mainspring, as
// \`dial_vane_at\` has it: from farther off than the sun's own view reaches
float vane(vec3 q, int i) {
  vec3 to = SUN, up = way(3 + 3 * i);
  float tall = i == 0 ? 24. : 16.7;
  vec3 v = up * (R_ + tall) - q;
  if (dot(v, v) > 2500.) return 0.;
  float a = signals[27 + 2 * i], here = signals[28 + 2 * i];
  vec3 flat_ = EAST * sin(a) + NORTH * cos(a);
  flat_ = normalize(flat_ - up * dot(flat_, up));
  // (as it dips, what was up is ahead)
  vec3 ahead = here > .7 ? -up : normalize(flat_ * (1. - here) - up * here), n = here > .7 ? flat_ : normalize(up + ahead * here), side = cross(ahead, n);
  float k = dot(v, n) / dot(to, n), soft = .06 + .012 * abs(k), out_ = 0.;
  if (k > 0.) {
    vec3 h = to * k - v;
    float z = dot(h, ahead), x = abs(dot(h, side));
    float wide = z > 6.2 ? 1.9 * (10.2 - z) / 4. : z < -3.2 && z > -5.6 ? 1.5 : .3;
    out_ = smoothstep(soft, -soft, x - wide) * smoothstep(-5.7, -5.5, z) * smoothstep(10.2, 10., z);
  }
  // the mast: how near the way to the sun passes it
  float c = dot(to, up), kk = 1. / (1. - c * c), qs = dot(q, to), qg = dot(q, up), along = (c * qg - qs) * kk, high = (qg - c * qs) * kk - R_;
  soft = .06 + .012 * max(0., along);
  if (along > 0. && high < tall) out_ = max(out_, smoothstep(soft, -soft, abs(dot(q, cross(to, up))) * sqrt(kk) - (i == 0 && abs(high - 20.2) < .3 ? 1.5 : i == 0 ? .55 : .9)));
  return out_;
}
// how much of the sun is kept from a point, by what is more than \`skip\` km along the way to it
float shaded(vec3 q, float skip) {
  vec3 to = SUN, g = SPIRE;
  float night = 1. - smoothstep(-.03, .03, dot(q, to) / length(q));
  float c = dot(to, g), k = 1. / (1. - c * c), qs = dot(q, to), qg = dot(q, g);
  float along = (c * qg - qs) * k, up = (qg - c * qs) * k - R_, off = abs(dot(q, cross(to, g))) * sqrt(k);
  float soft = .15 + .008 * max(0., along);
  float shaft = along > skip && up > -14. && up < EYE_TALL - EYE_OUT ? smoothstep(-soft, soft, 8.2 - .0373 * up - off) : 0.;
  vec3 v = g * (R_ + EYE_TALL) - q;
  float on = dot(v, NORTH) / dot(to, NORTH), r = length(v - to * on);
  float ring = on > skip ? smoothstep(-soft, soft, EYE_OUT - r) * smoothstep(-soft, soft, r - EYE_IN) : 0.;
  float storm = 1. - smoothstep(20., 27., length(q - STORM * R_));
  return max(max(night, storm), max(max(shaft, ring), fallen(q, to, skip)));
}`;

// Light on the dial: cobalt where the sun is not, and in the halls the glow
// of the sunlit sand overhead.
const LOOK = /* glsl */ `
const vec3 COBALT = vec3(.2, .34, .66), AMBER = vec3(1., .76, .46);
// 1 on the home world, whose sun stands over its equator: other worlds of this kind have no spire
float ours() { return step(abs(sun.y), .001); }
vec3 desert(vec3 c, vec3 n, vec3 up, float shine, vec3 from, float sunny) {
  float day = dayAt(up), high = max(0., dot(up, sun));
  float direct = max(0., dot(n, sun) * .95 + .05) * smoothstep(-.1, .08, dot(up, sun)) * sunny;
  vec3 sky = mix(NIGHT * 1.9, COBALT * .62 + .12, day) * (.6 + .4 * dot(n, up));
  // sand throws the sun's light back up at what faces it
  vec3 back = vec3(.8, .64, .44) * day * max(0., .5 - .56 * dot(n, up)) * (.35 + .65 * sunny)
    + vec3(.24, .27, .46) * (1. - day) * max(0., .75 - .6 * dot(n, up));
  vec3 o = c * (sky + back + mix(1.02, 1.32, pressure()) * direct * sunColor(high * 2.));
  if (shine > 0.) o += sunColor(1.) * pow(max(0., dot(reflect(-sun, n), -normalize(from))), mix(14., 60., shine)) * shine * direct;
  o += lamp(from, n) * (.05 + .75 * c);
  o += c * vec3(.42, .55, .85) * .4 * max(0., .25 + .75 * dot(n, vec3(-.79, .6, .13))) * (1. - pressure());
  return o / (1. + max(vec3(0.), o - .6) * .5);
}
// \`q\` and \`n\` in the planet's frame, \`n_\` turned into space
vec3 halls(vec3 c, vec3 q, vec3 n, vec3 n_, float shine, vec3 from) {
  vec3 up = normalize(q);
  float day = dayAt(skyUp), high = dot(n, up), roof = R_ + level + 1.5;
  float open_ = 1. - shaded(up * roof, 0.);
  vec3 light = AMBER * open_ * day * (.34 + .72 * max(0., high) + .5 * max(0., dot(n, SUN)));
  light += mix(vec3(.1, .13, .2), vec3(.1, .2, .44), 1. - open_) * (.75 + .25 * high) + vec3(.3, .17, .06) * max(0., -high);
  // daylight falls down the well
  vec3 w = q - WELL * dot(q, WELL);
  float r = length(w);
  light += vec3(.95, .92, .8) * day * (max(0., high) * (1. - smoothstep(3.2, 4.6, r)) + .5 * exp(-r * .28) * max(0., .4 - .6 * dot(n, w / max(r, .01))));
  vec3 o = c * light * 1.15;
  if (shine > 0.) o += AMBER * open_ * day * pow(max(0., dot(reflect(normalize(from), n_), skyUp)), 6.) * shine * .5;
  return o + lamp(from, n_) * (.04 + .6 * c);
}`;

export default {
  air: [0.6, 0.83, 0.84], night: [0.085, 0.115, 0.215], thick: 0.2,
  murk: [0.29, 0.24, 0.19], murky: 0.022, slopes: true, gapless: true,

  // (as `like_floor` in src/worlds/9_likes.blood founds them: on the highest sand, 3 km up, or on what stands out of it)
  legs: { where: 'seed != 0.', flood: '3.1', lies: 'float lies(vec3 q, float range) { float e; vec3 g; return sand(q, range / 20., e, g); }' },

  wave: `${DIAL}
float wave(vec3 q) {
#ifndef MURK
  // the steps of the mesh, from how far off this corner is: the same for every tile that shares it
  coarse_ = length((model * vec4(position, 1.)).xyz) / unit / 20.;
#endif
  return standing(q);
}
// 0 on the pans, 1 in the sand seas, where \`wave\` was last asked
float seas() { return erg_; }`,

  surface: /* glsl */ `
float wave(vec3 q);
float seas();
float shaded(vec3 q, float skip);
vec3 desert(vec3 c, vec3 n, vec3 up, float shine, vec3 from, float sunny);
vec3 halls(vec3 c, vec3 q, vec3 n, vec3 n_, float shine, vec3 from);
float ours();
// a line \`w\` km wide, one a unit of x where a unit is \`size\` km; it thins out before it is finer than a pixel
float line_(float x, float w, float size, float px) {
  float d = abs(fract(x) - .5) * size;
  return (1. - smoothstep(w, w + max(px, .02), d)) * seen(size * .4, px);
}
// the great wheels, as in 1_dial.blood: where, and how wide
const vec4 WHEELS[25] = vec4[25](
  vec4(-0.325186, 0.496492, 0.804829, 128.), vec4(-0.210529, 0.198839, 0.957152, 92.), vec4(-0.309610, -0.017801, 0.950697, 56.), vec4(0.051592, 0.180605, 0.982202, 72.), vec4(-0.489899, -0.144350, 0.859745, 92.), vec4(-0.552203, 0.553465, 0.623497, 56.), vec4(-0.711370, 0.462030, 0.529604, 72.), vec4(-0.080663, 0.687956, 0.721256, 72.), vec4(0.155278, 0.761858, 0.628857, 92.), vec4(0.325186, -0.496492, -0.804829, 150.), vec4(0.055266, -0.312472, -0.948318, 72.), vec4(0.291695, -0.784927, -0.546629, 92.), vec4(0.709195, -0.342020, 0.616494, 72.), vec4(0.930548, 0.139173, 0.338692, 56.), vec4(-0.348885, -0.882948, 0.314138, 92.), vec4(0.719884, 0.406737, 0.562435, 56.), vec4(-0.924925, -0.374607, 0.064677, 72.), vec4(-0.968628, 0.207912, -0.136132, 56.), vec4(-0.469186, 0.882948, 0.016384, 72.), vec4(0.642396, 0.766044, -0.022433, 56.), vec4(0.926619, 0.034899, -0.374378, 92.), vec4(-0.700225, -0.139173, -0.700225, 72.), vec4(0.163837, 0.615661, -0.770791, 56.), vec4(0.397848, -0.913545, 0.084565, 72.), vec4(-0.383022, 0.642788, -0.663414, 56.));
void surface(in Site s, inout Skin k) {
  // the ground's own spire is only for the view from space: near, a model stands in for it
  float high = length(eye + model[3].xyz) / unit - stretch;
  vec3 g = vec3(signals[3], signals[4], signals[5]);
  if (tiled > .5 && high > level + 4. && dot(s.up, g) > .9997) discard;
  // what the sand hides from above need not be worked out; the well is a window
  bool window = under > 0. || length(s.q - vec3(signals[21], signals[22], signals[23]) * stretch) <= 45.;
  if (!window && s.height < level && (tiled < .5 || high < level - .3)) {
    // near by the mesh is what it says it is, and the sand surely lies over it
    if (tiled > .5 && s.range < 4.5) discard;
    k = Skin(mix(vec3(.6, .55, .46), vec3(.42, .42, .28), smoothstep(.6, .85, s.matter)), vec3(0.), 0., 0.);
    return;
  }
  float px = s.grainy, sh = shaded(s.q, 0.) * ours();
  float broad = drift_(s.q, .09), rough = fine(s, 2.) * .5 + fine(s, 8.) * .3 + fine(s, 32.) * .2;
  // reefs: pale rock in thin beds
  vec3 c = mix(vec3(.6, .56, .49), vec3(.86, .82, .73), rough);
  c *= mix(1., .78 + .3 * smoothstep(.35, .95, fract(s.height / 1.7 + .03 * broad)), seen(1.2, px)) * (1. - .12 * bands(s.height * 2.94 + rough * .4) * seen(.3, px));
  float shine = 0.;
  vec3 light = vec3(0.);
  // the plate of the dial: slabs in rings about the spire, inlaid with brass
  float plate = smoothstep(.2, .4, s.matter) * (1. - smoothstep(.6, .8, s.matter));
  if (plate > 0.) {
    float x = dot(s.q, vec3(.927178493, 0., .374619863)), z = dot(s.q, vec3(.18599575, .868041321, -.460336666)), r = length(vec2(x, z)), a = atan(x, z);
    float ring = floor(r / 2.75), count = max(6., floor(ring * 2.2)), slab = a / 6.2832 * count + .37 * ring;
    float tone = hash(floor(slab) * 1.7 + ring * 13.1);
    float joint = max(line_(r / 2.75 + .5, .035, 2.75, px), line_(slab + .5, .035, 6.2832 * r / count, px));
    vec3 stone = mix(vec3(.6, .54, .43), vec3(.84, .78, .66), rough * .6 + tone * .4 * seen(2., px));
    stone *= 1. - .45 * joint * smoothstep(.55, .85, s.flat_);
    float inlay = max(line_(r / 11., .16, 11., px), line_(a / 6.2832 * 24., .1, 6.2832 * r / 24., px) * step(24., r));
    if (r > 78. && r < 111. && s.height > -10.) {
      // the mark's own minute, a bar for each since the flight began
      float first = atan(g.x, g.z), hour = first + round((atan(x * g.y, z) - first) / .198) * .198, n_ = round((hour - first) / .198);
      float off = abs(x * cos(hour) * g.y - z * sin(hour)) / length(vec2(sin(hour), cos(hour) * g.y));
      inlay = (1. - smoothstep(.2, .2 + max(px, .03), off)) * step(82., r) * step(r, 106.);
      if (n_ >= 0. && n_ < 5.) {
        float bar = (102. - r) / 3.2, i = floor(bar);
        if (i >= 0. && i <= n_) inlay = max(inlay, (1. - smoothstep(.3, .3 + max(px, .03), abs(fract(bar) - .5) * 3.2)) * (1. - smoothstep(1.3, 1.36 + px, off)));
      }
      inlay *= smoothstep(.6, .9, s.flat_);
      stone *= 1. - .4 * line_(high / 1.6, .05, 1.6, px) * smoothstep(.85, .55, s.flat_);
    }
    vec3 brass = mix(vec3(.62, .45, .2), vec3(.33, .52, .45), smoothstep(.5, .7, fine(s, 4.)));
    stone = mix(stone, brass, inlay);
    // where the hand lies, the brass wakes
    light += vec3(1., .72, .3) * inlay * plate * (.12 + .75 * sh);
    shine = inlay * .5 * plate;
    c = mix(c, stone, plate);
  }
  float metal = smoothstep(.6, .85, s.matter);
  if (metal > 0.) {
    float patina = smoothstep(.4, .64, .55 * broad + .45 * fine(s, 1.) + .2 * (1. - s.flat_));
    vec3 brass = mix(vec3(.66, .47, .2), vec3(.3, .5, .43), patina) * (.72 + .5 * rough);
    // it was turned on a lathe: grooves about its own middle, and a band of rivets
    float ring = 0., arc_ = 0.;
    // (near by, a model lies over all but the filling)
    for (int i = 0; tiled < .5 && i < 25; i++) {
      float near = dot(s.up, WHEELS[i].xyz);
      if (near < .965 || ours() < 1.) continue;
      vec3 east = normalize(cross(vec3(0., 1., 0.), WHEELS[i].xyz)), v = s.q - WHEELS[i].xyz * dot(s.q, WHEELS[i].xyz);
      float r = length(v);
      if (r < WHEELS[i].w * 1.06) { ring = r; arc_ = atan(dot(v, cross(WHEELS[i].xyz, east)), dot(v, east)) * r; }
    }
    float band = floor(ring / 2.4), tone = hash(band + 3.);
    brass = mix(brass, mix(vec3(.74, .55, .26), vec3(.24, .42, .37), step(.55, tone)), .5 * smoothstep(.55, .9, s.flat_));
    float groove = line_(ring / 2.4, .06, 2.4, px), rivet = 0.;
    if (px < .3) {
      vec2 at = vec2((fract(ring / 2.4) - .16) * 2.4, (fract(arc_ / .8) - .5) * .8);
      rivet = (1. - smoothstep(.1, .1 + max(px, .03), length(at))) * step(.4, tone);
    }
    brass *= (1. - .5 * groove) * (1. + .45 * rivet);
    c = mix(c, brass, metal);
    shine = max(shine, metal * .45 * (1. - patina));
  }
  // sand lies on whatever is flat, just over the level
  float dust = smoothstep(.72, .97, s.flat_) * smoothstep(.35, .75, broad * .6 + rough * .5) * (under > 0. ? .35 : .85) * (1. - .45 * metal);
  c = mix(c, vec3(.82, .69, .47) * (.85 + .3 * rough), dust * (1. - .6 * plate));
  shine *= 1. - dust;
  k.bump = 0.;
  k.color = vec3(0.);
  mat3 turn = mat3(model);
  vec3 n_ = normalize(turn * s.n), up = normalize(turn * s.up), from = -eye;
  if (s.range < 40.) n_ = normalize(mix(n_, bumped(n_, from / unit, (.05 * rough + .012 * fine(s, 16.)) * smoothstep(.3, .7, s.flat_)), 1. - smoothstep(16., 40., s.range)));
  bool low = tiled > .5 && s.height < level + 3.5, below = low && (under > 0. || (window && s.height < level + wave(s.up * stretch) - .3));
  // where its mesh comes through the sand's by a hair it is taken for sand
  if (low && !window && s.height < level + wave(s.up * stretch)) {
    c = mix(vec3(.78, .73, .64), vec3(.81, .64, .4), seas());
    shine = 0.;
    light = vec3(0.);
  }
  k.glow = below ? halls(c, s.q, s.n, n_, shine, from) : desert(c, n_, up, shine, from, (tiled > .5 ? shadow(from, n_) : 1.) * (1. - sh));
  k.glow += light * (below ? .5 : .35 + .5 * sh);
}`,

  flood: /* glsl */ `
${LOOK}
// the needles of the gate, as in 1_dial.blood: right, back, tall
const vec3 NEEDLES[10] = vec3[10](vec3(-4.6, 0., 30.), vec3(4.6, 0., 30.), vec3(6.4, 17., 17.), vec3(-6., 15., 14.5), vec3(6.8, -13., 22.),
  vec3(-7., -14., 19.), vec3(-9.4, -27., 15.), vec3(9.8, -26., 16.), vec3(-18., -37., 12.), vec3(-28., -44., 10.));
// the second shadow: what each needle keeps of the light from the spire's bright head
float second(vec3 q) {
  vec3 up = way(2), v = q - up * R_;
  if (dot(v, v) > 4900.) return 0.;
  vec3 ahead = normalize(SPIRE - up * dot(SPIRE, up)), right = cross(ahead, up);
  vec2 at = vec2(dot(v, right), -dot(v, ahead)), head = vec2(0., -98.);
  float out_ = 0.;
  for (int i = 0; i < 10; i++) {
    vec2 foot = NEEDLES[i].xy, d = normalize(foot - head), e = at - foot;
    float on = dot(e, d), far = NEEDLES[i].z * length(foot - head) / (150. - NEEDLES[i].z), off = abs(e.x * d.y - e.y * d.x), u = on / far;
    // thin at the point, with a gap where the eye is
    float w = (.3 + NEEDLES[i].z * .024) * (1.1 - .55 * u);
    float eye_ = smoothstep(.05, .02, abs(u - .84)) * smoothstep(w * .7, w * .3, off);
    if (on > 0. && u < 1.) out_ = max(out_, (1. - smoothstep(w, w + .12 + on * .02, off)) * smoothstep(1., .92, u) * (1. - eye_));
  }
  return out_;
}
// whether anything still stands at the place of a work, as \`dial_work\` has it
const vec3 WRECKS[13] = vec3[13](vec3(0.709195, -0.342020, 0.616494), vec3(0.930548, 0.139173, 0.338692), vec3(-0.348885, -0.882948, 0.314138), vec3(0.719884, 0.406737, 0.562435), vec3(-0.924925, -0.374607, 0.064677), vec3(-0.968628, 0.207912, -0.136132), vec3(-0.469186, 0.882948, 0.016384), vec3(0.642396, 0.766044, -0.022433), vec3(0.926619, 0.034899, -0.374378), vec3(-0.700225, -0.139173, -0.700225), vec3(0.163837, 0.615661, -0.770791), vec3(0.397848, -0.913545, 0.084565), vec3(-0.383022, 0.642788, -0.663414));
bool stands(vec3 at) {
  for (int i = 0; i < 13; i++) if (dot(at, WRECKS[i]) > .985 * R_) return false;
  return sin(dot(at, vec3(.0205, .0213, -.0049)) + 1.1) + sin(dot(at, vec3(-.0187, .0061, .0243))) > -1.1;
}
// a line of half width \`w\` km, \`d\` km off, as bright as its share of a pixel
float drawn(float d, float w, float px) { return (1. - smoothstep(w, w + px, d)) * min(1., 2.6 * w / (w + px)); }
// The face of the great dial, bare on the pans: slabs in rings about the spire, each hour a
// line of brass from it to the far side of the world. \`tone\`: the slab's own, and its joints
float face_(vec3 up, float px, out float tone) {
  float c = clamp(dot(up, SPIRE), -1., 1.), r = acos(c) * R_, a = atan(dot(up, EAST), dot(up, NORTH)), round_ = 6.28318 * sqrt(max(0., 1. - c * c)) * R_;
  tone = 1.;
  if (px < 3.) {
    float ring = floor(r / 9.), count = max(6., floor(round_ / 14.)), slab = a / 6.28318 * count + .37 * ring;
    float joint = max(drawn((.5 - abs(fract(r / 9.) - .5)) * 9., .018, px), drawn((.5 - abs(fract(slab) - .5)) * round_ / count, .018, px));
    tone = (1. + (hash(floor(slab) * 1.7 + ring * 13.1) - .5) * .13 * seen(4., px)) * (1. - .34 * joint);
  }
  if (r < 134. || r > 3.14159 * R_ - 158.) return 0.;
  float hour = a / 6.28318 * 24., gap = round_ / 24., off = abs(fract(hour + .5) - .5) * gap, main_ = step(abs(fract(hour / 6. + .5) - .5) * 6., .5);
  float line = max(drawn(off, .5 + .5 * main_, px), .8 * drawn(abs(off - 2.3 - main_), .13, px));
  // a ring at every ten degrees, with its minutes
  float off_ = abs(fract(r / 108.21 + .5) - .5) * 108.21, minute = (.5 - abs(fract(hour * 10.) - .5)) * gap * .1;
  line = max(line, max(drawn(off_, .42, px), drawn(minute, .2, px) * smoothstep(3.6, 3.4, off_) * smoothstep(.8, 1., off_)));
  return line;
}
// \`fine\`, not even asked for where a pixel is too broad to show it
float fine_(in Site s, float f) { return s.grainy * f < 1. ? fine(s, f) : .5; }
vec4 flood(in Site s, vec3 n0, vec3 ray, float deep) {
  mat3 turn = mat3(model);
  // (taken before any branch, where a slope has no meaning)
  vec3 up = normalize(turn * s.up), q = s.up * stretch, from = -eye, facet_ = cross(dFdx(eye), dFdy(eye));
  if (tiled < .5) {
    // the spire, from space: the one thing that stands off the mesh of the sand
    float high = length(local) / unit - stretch - level;
    if (high > 3.5 && dot(s.up, SPIRE) > .9995 && ours() > 0.) {
      vec3 n = dot(facet_, facet_) > 0. ? normalize(facet_) : up;
      if (dot(n, eye) < 0.) n = -n;
      vec3 c = mix(vec3(.86, .8, .68), vec3(.72, .55, .28), step(.86, fract(high / 36.)));
      return vec4(desert(c, n, up, .2, from, 1.), 1.);
    }
  }
  float day = dayAt(up), px = s.grainy, erg;
  // how far off the jewel is, and its beat
  float jewel = ours() > 0. && dot(s.up, SPIRE) < -.8 ? length(q + SPIRE * R_) : 1e4, beat = pow(sin(time * 1.5708), 4.);
  // the well goes through it, and a dark round from space
  float well = length(q - WELL * R_);
  if (well < 3.8 && tiled > .5 && ours() > 0.) discard;
  float h = standing(q);
  // the slope came with the height
  vec3 n = normalize(s.up - slope_ + s.up * dot(slope_, s.up));
  erg = erg_;
  float steep = 1. - dot(n, s.up);
  float night = 1. - smoothstep(-.03, .03, dot(up, sun)), sh = max(night, shaded(q + s.up * (level + h), 0.) * ours());
  // (the mountain over the clock packs its own too hard: DIAL_PACKED there)
  vec3 over = q - way(3) * R_;
  float loose_ = sh;
  if (dot(over, over) < 529. && ours() > 0.) loose_ *= smoothstep(21., 23., length(over));
  // loose sand stirs: it runs downwind in threads of blue and gold, with sparks in it
  vec3 run = s.q - WIND * (dot(s.q, WIND) * .8 + time * .2);
  float fold = 0., spark = 0.;
  if (loose_ > 0. && px < 1.1) fold = smoothstep(.45, .8, mix(.5, grain(run * .9), seen(1.1, px))) * .7 + smoothstep(.5, .85, mix(.5, grain(run * 3.1 + 9.), seen(.32, px))) * .5;
  if (px < .16) spark = smoothstep(.8, .95, mix(.5, grain(s.p * 21. + vec3(time * .7, 0., -time * .5)), seen(.05, px))) + smoothstep(.76, .94, mix(.5, grain(s.p * 6. - vec3(0., time * .45, time * .2)), seen(.16, px)));
  if (under > 0.) {
    // from below: sunlit sand is a roof that glows like horn held to a lamp; in the shade it is night, and falling
    // (Site.p hops by 512 km, which is no whole round of these: what is missing is put back. checks/hops.mjs)
    float web = min(1., abs(grain(s.p * .7 + mod(anchor * .7, 256.)) - .5) * 5.) * min(1., abs(grain(s.p * 1.9 + mod(anchor * 1.9, 256.) + 7.) - .5) * 5.);
    float thick_ = clamp(h * .35, 0., 1.);
    vec3 roof = mix(AMBER, vec3(1., .82, .56), .35) * day * mix(1.3, .62, thick_) * (.62 + .38 * web) * (.8 + .4 * fine(s, 4.));
    roof += vec3(1., .82, .5) * day * pow(1. - web, 6.) * .35 + vec3(.05, .07, .12);
    vec3 loose = mix(vec3(.05, .1, .24), vec3(.16, .34, .66), fold) * (.5 + .5 * day) + vec3(1., .75, .35) * (spark * .8 + .18 * fold);
    vec3 c = mix(roof * (1. - .75 * sh), loose, loose_);
    return vec4(c, 1.);
  }
  // ripples, laid across the wind (their steps are whole numbers in 64 km)
  float wind = 6.2832 * dot(s.p, vec3(-7.203125, 5.5, -6.296875)) + 9. * fine_(s, 1.) + 4. * fine_(s, 4.);
  float ripple = seen(.09, px) * (1. - smoothstep(.04, .14, steep));
  n = normalize(n + WIND * cos(wind) * .16 * ripple);
  float broad = drift_(q, .03), grit = fine_(s, 16.) * .5 + fine_(s, 64.) * .5;
  vec3 bone = vec3(.81, .75, .65), gold = vec3(.82, .62, .34);
  // (a like that is swept bare lies on dark gravel)
  vec3 worn = vec3(.62, .55, .47), dust = vec3(.93, .89, .8);
  if (signals[31] < -1.) { bone = mix(vec3(.30, .23, .20), vec3(.46, .36, .29), broad); worn = vec3(.17, .13, .12); dust = vec3(.45, .36, .30); }
  float rich = clamp(erg * .75 + (broad - .5) * 1.1 + smoothstep(.4, 2., h) * .15, 0., 1.);
  vec3 c = mix(bone, gold, rich);
  c = mix(c, vec3(.84, .6, .33), smoothstep(.06, .16, steep) * .6);
  // the pans are swept bare: streaks of gravel and pale dust, along the wind
  if (rich < .8 && px < 1.2) {
    vec3 w = s.q - WIND * dot(s.q, WIND) * .93;
    float bare = (1. - smoothstep(.4, .8, rich)) * (1. - smoothstep(.02, .06, steep));
    float swept = .5 * mix(.5, grain(w * .8), seen(1.2, px)) + .3 * (px < .38 ? mix(.5, grain(w * 2.6 + 5.), seen(.38, px)) : .5) + .2 * (px < .12 ? mix(.5, grain(w * 8. + 11.), seen(.12, px)) : .5);
    c = mix(c, mix(worn, dust, smoothstep(.3, .66, mix(swept, .48, .7 * smoothstep(.03, .25, px)))), bare * .75);
  }
  // what the wind keeps clear of it is the dial's own face
  float bare_ = (1. - smoothstep(.12, .55, erg)) * (1. - smoothstep(.25, .75, h)), inlay = 0., tone;
  if (bare_ > 0. && ours() > 0.) {
    inlay = face_(s.up, px, tone) * bare_ * smoothstep(.3, .46, broad + .25 * (fine_(s, 1.) - .5));
    c = mix(c, c * tone, bare_ * smoothstep(.36, .56, broad + .2 * grit - .1));
    if (inlay > 0.) c = mix(c, mix(vec3(.6, .43, .19), vec3(.33, .5, .42), smoothstep(.45, .7, fine_(s, 2.))), inlay * .9);
  }
  c *= .9 + .2 * grit * seen(.05, px) + .05 * cos(wind + 1.) * ripple;
  vec3 sn = normalize(turn * n);
  float lit_ = tiled > .5 ? shadow(from, sn) : 1.;
  c *= 1. - .34 * second(q) * day * (1. - sh);
  // what a work throws on the sand, where the sun's own view does not reach
  if (ours() > 0. && work_.w > 1.5 && s.range > 11. && night < 1. && dot(q - work_.xyz, q - work_.xyz) < 324. && stands(work_.xyz)) {
    vec3 v = q - work_.xyz, flat_ = SUN - s.up * dot(SUN, s.up);
    float long_ = max(length(flat_), .01), a = -dot(v, flat_) / long_, b = abs(dot(v, cross(s.up, flat_))) / long_, tall = min(13., 8. * long_ / max(.12, dot(SUN, s.up)));
    lit_ *= 1. - mix(.8, .25, smoothstep(.4, 1.3, px)) * smoothstep(11., 16., s.range) * (1. - smoothstep(3.2, 5.6 + .12 * a, b)) * smoothstep(-4.5, -.5, a) * (1. - smoothstep(.55 * tall, tall + 3., a)) * smoothstep(.2, .5, grain(v * .32) + .16) * min(1., 3. - dot(v, v) / 108.);
  }
  // the vanes are signs: their shadows are whole from as far as they are seen
  float far_ = max(smoothstep(11., 15.5, s.range), smoothstep(14., 26., altitude / unit));
  if (tiled > .5 && far_ > 0. && night < 1. && ours() > 0.) lit_ = min(lit_, 1. - far_ * max(vane(q + s.up * (level + h), 0), vane(q + s.up * (level + h), 1)));
  vec3 color = desert(c, sn, up, inlay * .5, from, lit_ * (1. - sh * (1. - night)));
  // Mere shade, of a wall or a dune, is pale and warm, for the sand about it is
  // bright. The spire's is deep and blue, wherever it lies, and the sand runs in it
  color += (c * vec3(.37, .28, .14) * (1. - lit_) * (1. - sh) + vec3(-.015, .02, .1) * sh * ours() * (1. - night)) * day;
  // glints off the grains, toward the sun
  color += vec3(1., .9, .7) * pow(spark * .7, 3.) * pow(max(0., dot(reflect(-sun, sn), -normalize(from))), 5.) * day * lit_ * (1. - sh) * .5;
  float live = loose_ * ours() * (1.25 - .25 * day);
  color += live * (vec3(.03, .1, .26) * (.3 + .7 * fold) + vec3(1., .7, .3) * (.16 * fold * fold + .6 * spark * (.4 + .6 * grit)));
  if (tiled < .5 && ours() > 0.) {
    // the spire that fell, and the jewel, from space
    if (dot(s.up, HAND) > .985) {
      float x = abs(dot(q, HAND_X)), z = dot(q, HAND_Z) + 3., part = 1. - smoothstep(58., 60. + px, abs(z));
      color = mix(color, vec3(.95, .9, .78) * (.2 + .8 * day), (1. - smoothstep(6., 7. + px, x)) * part * .9);
    }
    if (jewel < 90.) color += vec3(1.6, .2, .22) * (1. - .7 * day) * (.8 + .5 * beat) * exp(-pow(jewel / (9. + 1.5 * px), 2.));
  }
  if (tiled < .5) {
    // the storm, from space
    float r = length(q - STORM * R_), turn_ = atan(dot(q - STORM * R_, EAST), dot(q - STORM * R_, NORTH));
    float arm = r < 64. ? drift_(q + 9. * sin(turn_ + r * .16 - time * .08), .07) : .5;
    if (r < 64.) color = mix(color, vec3(.74, .56, .36) * (.25 + .85 * day * max(0., dot(up, sun))) * (.75 + .6 * arm), smoothstep(34., 17., r + 26. * (arm - .5)) * .92 * ours());
  }
  // where the sand is loose, the brass under it shines through: at night, the whole machine
  float brass = smoothstep(.62, .9, s.matter) * exp(-clamp(deep, 0., 3.4) * .16) * sh * ours();
  // at the far end of the axle each beat of the jewel goes out along the spokes
  float wake = jewel < 330. ? exp(-pow((jewel - fract(time * .25) * 330.) / 14., 2.)) : 0.;
  if (brass > 0.) color += (vec3(1., .6, .22) + vec3(.1, -.16, -.06) * wake) * brass * (.1 + .5 * (1. - day)) * (.35 + 1.1 * smoothstep(.34, .66, drift_(q, .3))) * (.5 + .8 * fold) * (.75 + .25 * sin(time * .5 + dot(q, vec3(.02))) + .5 * wake);
  color += vec3(1., .62, .26) * inlay * (.1 + .75 * (1. - day)) * sh;
  if (jewel < 200.) color += vec3(1., .12, .13) * (1. - .8 * day) * (.75 + .5 * beat) * (.5 * exp(-jewel / 12.) + .1 * exp(-jewel / 45.)) * (.6 + .8 * fold);
  // and threads of gold run through the seas of it, broad enough to see from space
  if (sh > 0. && px > .1) {
    float vein = pow(1. - abs(2. * drift_(q - WIND * dot(q, WIND) * .75 + 5., .034) - 1.), 14.) * smoothstep(.1, .7, px);
    color += vec3(.9, .55, .22) * vein * sh * (1. - day) * (.17 + .36 * erg);
  }
  if (tiled < .5) color *= 1. - .75 * smoothstep(5., 2., well) * ours();
  return vec4(color, 1.);
}`,

  scenery: /* glsl */ `
uniform vec3 eyeAt;
${DIAL} ${LOOK}
// a direction in space, turned into the planet's frame: it spins about its poles, and the sun is known in both
vec3 inward(vec3 v) {
  vec3 p = SUN;
  float c = p.x * sun.x + p.z * sun.z, s = p.x * sun.z - p.z * sun.x;
  return vec3(v.x * c + v.z * s, v.y, v.z * c - v.x * s);
}
void scenery(vec3 from, inout vec3 color, inout float glow) {
  if (ours() < 1.) {
    // (what is large on a like of it is worn, and has run where it is wet: src/worlds/9_likes.blood)
    if (foot <= 0. && glow < .3) {
      float px = length(fwidth(from)) / unit;
      float run = mix(.5, grain(vec3(spot.x * 4., spot.y * .3, spot.z * 4.)), seen(.25, px));
      // (none of it is left where the list of them takes over, which has none)
      vec3 plain = color;
      color *= .66 + .30 * mix(.5, grain(spot * .9 + 3.), seen(1., px)) + .24 * mix(.5, grain(spot * 5.), seen(.2, px)) + .14 * mix(.5, grain(spot * 23.), seen(.04, px));
      color *= 1. - .30 * smoothstep(.52, .78, run);
      color = mix(color, plain, smoothstep(90., 170., length(from) / unit));
    }
    return;
  }
  vec3 q = anchor + eyeAt + inward(from) / unit, up = normalize(q);
  vec3 n_ = normalize(cross(dFdx(from), dFdy(from)));
  if (dot(n_, from) > 0.) n_ = -n_;
  vec3 n = inward(n_);
  vec3 p = spot;
  float px = length(fwidth(from)) / unit, day = dayAt(skyUp);
  float a = mix(.5, grain(p * 1.3 + 3.), seen(.7, px)) * .6 + .4 * mix(.5, grain(p * .24 + 8.), seen(4., px)), b = mix(.5, grain(p * 7.), seen(.14, px)), f = mix(.5, grain(p * 31.), seen(.03, px));
  // no two of a crop are quite as bright, but all are of one stone
  if (own_.x > .1) color *= dot(own_, vec3(.333)) / own_;
  float metal = smoothstep(.1, .3, (max(color.r, color.g) - color.b) / max(color.r, .01)) * (1. - smoothstep(.75, .9, color.r)) * step(glow, .3);
  float side = 1. - abs(dot(n, up));
  // brass goes green where water ran, stone wears in courses
  float run = mix(.5, grain(vec3(p.x * 5., p.y * .35, p.z * 5.)), seen(.2, px));
  float old = smoothstep(.54, .74, a * .55 + run * .45);
  vec3 brass = mix(color, vec3(.36, .5, .42), old * .5) * (.72 + .3 * a + .22 * b);
  // the great wheels were turned: lines about their own middle, on what faces up (nothing that grows was).
  // Some are made lying, and some on edge: what faces up is a face of the wheel, and says which
  float out_ = abs(normalize(cross(dFdx(p), dFdy(p))).z) > .7 ? length(p.xy) : length(p.xz);
  if (metal > 0. && foot == 0. && out_ > 9. && side < .4) {
    float groove = fract(out_ * 1.6), fine_ = seen(.6, px);
    brass *= 1. + fine_ * (.1 * (hash(floor(out_ * 1.6)) - .5) - .3 * (1. - smoothstep(.03, .06 + px * 1.6, min(groove, 1. - groove))));
  }
  float course = (foot > 0. ? length(q) - R_ : p.y) * .8 + .1 * a, joint = (1. - smoothstep(.02, .03 + px, abs(fract(course) - .5) * 1.25)) * seen(1., px);
  vec3 stone = color * (.8 + .22 * a + .16 * b + .1 * f) * (1. - .2 * side * joint) * (1. - .18 * side * smoothstep(.5, .8, run));
  vec3 c = mix(stone, brass, metal);
  // a lamp keeps its color however bright it is
  bool lamp_ = glow > .3;
  // and is hottest in the middle
  if (lamp_) { c = mix(pow(color, vec3(1.9)), vec3(1., .95, .82), .55 * pow(abs(dot(n_, normalize(from))), 3.)); glow = min(glow, 1.4); }
  float high = length(q) - R_;
  // the jewel lights what stands about it
  vec3 red = -SPIRE * (R_ + 15.) - q;
  float near_ = length(red);
  vec3 blush = near_ < 90. ? vec3(1., .16, .15) * (.8 + .4 * pow(sin(time * 1.5708), 4.)) * (.25 + .75 * max(0., dot(n, red / near_))) * exp(-near_ / 17.) * 2.2 : vec3(0.);
  if (under > 0. || high < level - .4) {
    // the color carries the light, and a strong glow lets it through untouched
    vec3 o = halls(c, q, n, n_, metal * .4, from) + c * glow + c * blush;
    float range = length(from) / unit;
    o = mix(o, MURK * 1.1, 1. - exp(-range * MURKY * .5));
    color = o * .01;
    glow = 100. / (1.25 - .55 * day);
    return;
  }
  // sand has blown against its foot
  c = mix(c, vec3(.84, .68, .43), (1. - smoothstep(.0, 1.6, high - level + a - .6)) * .7 * step(glow, .3));
  float sh = shaded(q, 14.), sunny = shadow(from, n_);
  // what comes after lights it as on any world: this undoes that, for the light of this one
  vec3 other = lit(c, n_, skyUp, .06, from, sunny), want = desert(c, n_, skyUp, .06 + .3 * metal, from, sunny * (1. - sh));
  if (lamp_) want = other;
  else want += (c + .08) * blush;
  color = c * max(vec3(0.), want) / max(other, .02);
  if (lamp_) glow = min(glow * (.8 + .5 * max(sh, 1. - day)), 1.2 / (1.25 - .55 * day));
}`,

  heaven: /* glsl */ `
uniform vec3 eyeAt;
${DIAL}
vec3 heaven(vec3 ray, vec3 up, float day) {
  float h = max(0., dot(up, ray));
  vec3 low = mix(horizon(ray), vec3(.92, .87, .76), .4 * day * exp(-h * 9.)), mid = mix(NIGHT * .8, vec3(.42, .72, .78), day), top = mix(NIGHT * .45 + vec3(.004, .008, .03), vec3(.15, .4, .6), day);
  vec3 c = mix(mix(low, mid, smoothstep(0., .22, h)), top, smoothstep(.12, .95, h));
  // ice so high that the sun wears a ring, as the dial does
  float to = dot(ray, sun), ring = acos(clamp(to, -1., 1.));
  c += vec3(1., .93, .8) * day * (.16 * exp(-pow((ring - .385) * 38., 2.)) + .05 * exp(-pow((ring - .8) * 22., 2.)) + .5 * pow(max(0., to), 60.));
  mat3 turn = mat3(model) / length(model[0].xyz);
  // mares' tails, combed out by the wind up there
  vec3 to_ = normalize(transpose(turn) * ray), over = normalize(anchor + eyeAt);
  vec3 p = to_ / (max(0., dot(to_, over)) + .16);
  p -= WIND * dot(p, WIND) * .86;
  float comb = grain(p * 2.6 + vec3(time * .004)) * .5 + grain(p * 7.3 + 3.) * .3 + grain(p * 19. + 7.) * .2;
  float tails = smoothstep(.5, .78, comb) * smoothstep(.42, .7, grain(p * .9 + 11.)) * smoothstep(.04, .3, h) * smoothstep(1., .6, h);
  c = mix(c, mix(vec3(.1, .12, .2), vec3(.95, .95, .9), day), tails * .42);
  return c;
}`,

  motes: {
    count: 1100, size: 0.0036, drift: [-0.35, 0.27, -0.3],
    glsl: /* glsl */ `
vec4 mote(float id, float day) {
  // grains: gold on the wind, and gold falling in the halls
  if (under > 0.) return vec4(mix(vec3(1., .72, .34), vec3(.5, .7, 1.), step(.75, id)), .35 + .35 * sin(time * 1.5 + id * 40.));
  return vec4(vec3(1., .86, .6) * (.25 + .75 * day), .3 * step(.45, id));
}`,
  },

  effects: [
    { // 1: grains along the edges of the shadow: up from the sand, or down into the halls
      add: true,
      vertex: /* glsl */ `
uniform float level;
${DIAL}
out vec3 uv;
vec3 shaped(vec3 p) {
  vec3 g = SPIRE, to = SUN, side = normalize(cross(to, g));
  float up = mix(4., EYE_TALL - EYE_OUT, p.x), a = p.x * 6.28318;
  vec3 from = params[0] == 0. ? g * (R_ + EYE_TALL + EYE_OUT * sin(a)) + EAST * EYE_OUT * cos(a) : g * (R_ + up) + side * params[0] * (8.2 - .0373 * up);
  // down the ray from the sun, to the sand
  float b = dot(from, to), r = R_ + level + 1., d = b * b - dot(from, from) + r * r;
  vec3 at = normalize(from - to * (b - sqrt(max(d, 0.))));
  uv = vec3(at.x * 300. + at.z * 300., p.y, step(0., d));
  return at * (R_ + level + standing(at * R_) + p.y * params[1] * (.7 + .5 * sin(uv.x * .9 + time * .2)));
}`,
      fragment: /* glsl */ `
in vec3 uv;
void main() {
  writeDepth();
  float way = params[1] > 0. ? -1. : 1., h = uv.y * abs(params[1]);
  float px = length(fwidth(eye)) / unit;
  float veil_ = mix(.5, grain(vec3(uv.x * .5, h * .35 + way * time * .3, 1.)), seen(2., px));
  float streak = mix(.4, grain(vec3(uv.x * 5., h * .9 + way * time * 1.1, 4.)) * grain(vec3(uv.x * 13., h * 1.7 + way * time * 1.7, 8.)) * 1.8, seen(.12, px));
  float day = dayAt(skyUp);
  vec3 color = mix(vec3(1., .74, .38), vec3(.35, .55, 1.), smoothstep(.1, .9, uv.y + veil_ * .4 - .2));
  float range = length(eye) / unit;
  pixel = vec4(color, uv.z * (.35 + .65 * day) * streak * (.4 + veil_) * pow(1. - uv.y, 1.6) * smoothstep(.2, 2., range) * exp(-range * .008) * (params[1] > 0. ? .8 : .6));
}`,
    },
    { // 2: a fall of sand, or of light
      vertex: /* glsl */ `
out vec2 uv;
vec3 shaped(vec3 p) {
  float a = p.x * 6.28318, r = mix(params[0], params[1], p.y);
  uv = p.xy;
  if (params[3] != 1.) r *= .85 + .15 * sin(a * 3. + p.y * 14. - time * 5.);
  return vec3(cos(a) * r, -p.y * params[2], sin(a) * r);
}`,
      fragment: /* glsl */ `
in vec2 uv;
void main() {
  writeDepth();
  vec3 n = normalize(cross(dFdx(eye), dFdy(eye)));
  float face = abs(dot(n, normalize(eye))), a = uv.x * 6.28318, y = uv.y * params[2], day = dayAt(skyUp), range = length(eye) / unit;
  if (params[3] == 1.) {
    float dust = .6 + .8 * grain(vec3(cos(a) * 1.4, y * .4 + time * .1, sin(a) * 1.4));
    pixel = vec4(vec3(1., .95, .8) * day, .3 * face * face * dust * smoothstep(1., .75, uv.y) * smoothstep(.3, 3., range));
    return;
  }
  // down, or, out of the well, up
  float run = params[3] > 1.5 ? -1.3 * time : time;
  float streak = grain(vec3(cos(a) * 5., y * .5 - run * 5., sin(a) * 5.)) * .6 + grain(vec3(cos(a) * 14., y * 1.1 - run * 8., sin(a) * 14.)) * .5;
  vec3 color = mix(vec3(.62, .43, .2), vec3(1., .82, .5), streak) * (.35 + .75 * day);
  pixel = vec4(sink(color, range * .5), smoothstep(.25, .6, streak) * smoothstep(.05, .6, face) * (params[3] > 1.5 ? .5 * smoothstep(0., .7, uv.y) * smoothstep(.3, 3., range) : .85));
}`,
    },
    { // 3: the wind on the stairs, as threads of sand
      vertex: /* glsl */ `
out vec2 uv;
vec3 shaped(vec3 p) {
  float i = params[0], z = mix(17., -26., p.y), x = (p.x - .5) * 5.2;
  uv = p.xy;
  float y = 6. - .78 * (z + 4.) + .7 + i * .8 + .35 * sin(z * .5 + x + time * 2. + i * 2.);
  return vec3(x + .5 * sin(z * .35 + i * 2. + time * .7), y, z);
}`,
      fragment: /* glsl */ `
in vec2 uv;
void main() {
  writeDepth();
  float i = params[0], along = uv.y * 43., day = dayAt(skyUp), range = length(eye) / unit;
  float thread = grain(vec3(uv.x * 26., along * .3 - time * 2.2, i * 9.)) * grain(vec3(uv.x * 9. + 4., along * .12 - time * 1.3, i * 5.));
  pixel = vec4(vec3(1., .88, .62) * (.3 + .75 * day), smoothstep(.3, .62, thread) * smoothstep(0., .1, uv.y) * smoothstep(1., .7, uv.y) * smoothstep(0., .15, uv.x) * smoothstep(1., .85, uv.x) * .55 * exp(-range * .012));
}`,
    },
    { // 4: a dust devil: threads of sand wound round nothing
      vertex: /* glsl */ `
out vec3 uv;
vec3 shaped(vec3 p) {
  float a = p.x * 6.28318, h = p.y, inner = mod(params[2], 2.), id = floor(params[2] * .5);
  float wide = params[0] * (1. - .45 * inner) * (.28 + 1.9 * h * h + 1.5 * exp(-h * 16.) + .14 * sin(h * 15. - time * 3.5 + id));
  vec2 lean = vec2(sin(h * 2.8 + time * .5 + id), cos(h * 2.2 + time * .4 + id * 2.)) * h * params[0] * 2.4;
  uv = vec3(a, h, inner);
  return vec3(cos(a) * wide + lean.x, h * params[1], sin(a) * wide + lean.y);
}`,
      fragment: /* glsl */ `
in vec3 uv;
void main() {
  writeDepth();
  float day = dayAt(skyUp), range = length(eye) / unit;
  // the threads climb as they turn; two sizes of them
  float a = uv.x - time * (3.2 + uv.z) + uv.y * 9.;
  float thread = grain(vec3(cos(a) * 1.6, uv.y * 30. - uv.x * 1.2 - time * 2., sin(a) * 1.6)), dust = mist(vec3(cos(a) * 1.5, uv.y * 7. - time, sin(a) * 1.5));
  vec3 n = normalize(cross(dFdx(eye), dFdy(eye)));
  if (dot(n, eye) < 0.) n = -n;
  float face = dot(n, normalize(eye));
  vec3 color = mix(vec3(.66, .5, .33), vec3(1., .86, .6), smoothstep(.3, .7, thread * .5 + dust * .5) * (.55 + .45 * max(0., dot(n, sun)))) * (.16 + .9 * day);
  float cover_ = smoothstep(.36, .74, thread * .55 + dust * .55 + .25 * exp(-uv.y * 9.)) * (1. - uv.y) * smoothstep(0., .5, face);
  pixel = vec4(mix(color, horizon(-normalize(eye)), veil(range)), cover_ * smoothstep(.3, 3., range) * .9);
}`,
    },
    { // 5: the storm: a mountain of dust, marched through
      soft: true, reach: () => 40,
      vary: 'hull = at;',
      vertex: 'out vec3 hull; vec3 shaped(vec3 p) { return p * 40.; }',
      fragment: /* glsl */ `
${DIAL}
in vec3 hull;
void main() {
  vec3 o = transpose(mat3(model)) * -model[3].xyz / (unit * unit), to = normalize(hull - o);
  if ((dot(o, o) < 1480.) == gl_FrontFacing) discard;
  float b = dot(o, to), d = b * b - dot(o, o) + 1369.;
  if (d < 0.) discard;
  float from = max(0., -b - sqrt(d)), end = min(room(), -b + sqrt(d));
  if (end <= from) discard;
  const int STEPS = 10;
  float gap = (end - from) / float(STEPS), day = dayAt(skyUp), clear_ = 1.;
  float t = from + gap * fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584))));
  vec3 sum = vec3(0.), air = horizon(-normalize(eye));
  for (int i = 0; i < STEPS && clear_ > .02; i++, t += gap) {
    vec3 p = o + to * t;
    float r = length(p), roll = grain(p * .1 + vec3(0., 0., time * .05)), curl = grain(p * .29 - vec3(time * .08, 0., 0.));
    float n = .62 * roll + .38 * curl, thick_ = smoothstep(0., .3, 1. - r / 30. + (n - .56) * 1.1) * smoothstep(37., 30., r);
    if (thick_ <= 0.) continue;
    float a = 1. - exp(-thick_ * gap * .3);
    // the hollows between the heads are dark, their brows lit
    float light = clamp(.36 + .5 * dot(p / r, SUN) + 1.9 * (n - .55) + .012 * dot(p, STORM), 0., 1.);
    sum += clear_ * a * mix(mix(vec3(.36, .26, .24), vec3(1., .83, .58), light) * (.1 + .92 * day), air, veil(t) * .7);
    clear_ *= 1. - a;
  }
  if (clear_ > .996) discard;
  pixel = vec4(sum / (1. - clear_), 1. - clear_);
}`,
    },
  ],
};
