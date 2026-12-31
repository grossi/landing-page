// The Seed Library. What each part means: web/shaders/world.js.

// The forest's year is as long as the tide: new leaf, blossom, ripe gold, and
// seed on the wind. No two islands are at the same time of it: `grove` says how
// far ahead of the others the land is at a point of the planet, 0..1, and
// `season` what color that is now. lib_grove in src/worlds/2_library.blood is
// the same sum.
const year = /* glsl */ `
#ifndef YEAR
#define YEAR
float grove(vec3 q) { return clamp((grain(q * .0135 + 131.98) - .5) * 1.9 + .5, 0., 1.); }
float year(float g) { return signals[0] * .85 + .62 * g - .22; }
vec3 leafy_(float g) { return mix(vec3(.13, .50, .33), vec3(.46, .66, .15), .5 + .5 * sin(g * 7.)); }
vec3 season(float g) {
  float y = year(g);
  vec3 blossom = mix(vec3(.95, .33, .44), vec3(.74, .56, .97), .5 + .5 * sin(g * 11.));
  vec3 c = mix(leafy_(g), blossom, smoothstep(.14, .21, y));
  c = mix(c, vec3(1., .57, .15), smoothstep(.48, .60, y));
  return mix(c, vec3(.96, .89, .72), smoothstep(.82, .98, y));
}
#endif`;
// Leaf and blossom that keep a color of their own: LIB_TONES in Blood, but the first.
const TONES = [[1, 1, 1], [0.42, 0.62, 0.20], [0.30, 0.72, 0.66], [0.88, 0.50, 0.20], [0.96, 0.78, 0.52],
  [0.24, 0.46, 0.34], [0.84, 0.24, 0.26], [0.62, 0.86, 0.36], [0.94, 0.60, 0.74], [0.92, 0.34, 0.42]];

// The great trees, as LIB_GREAT in src/worlds/2_library.blood has them: which
// way each stands, and how big. The first stands on a cliff among water that
// has to be there, so space sees that one only as ground.
const GREAT = [
  [-0.721652, 0.342087, 0.601826, 1.18], [-0.519525, 0.362368, 0.773811, 0.94], [-0.597732, 0.060948, 0.799376, 0.9], [0.574458, -0.040675, -0.817523, 1.2],
  [-0.191780, -0.961188, -0.198337, 1.1], [0.660884, 0.749387, 0.040642, 1.25], [0.448259, -0.522499, 0.725299, 1.05], [-0.524110, 0.078459, -0.848029, 0.95],
  [-0.307659, 0.869725, -0.385906, 1.15], [0.583691, -0.745338, -0.322141, 1.22], [0.427135, 0.415597, 0.803016, 1.16], [-0.936050, -0.264151, -0.232455, 1.0],
  [0.996917, -0.066741, -0.041248, 1.25], [-0.850651, 0.525731, 0.0, 1.1], [-0.273707, -0.785715, 0.554740, 1.2], [0.131749, 0.422364, -0.896801, 1.05],
  [-0.132570, -0.289929, 0.947822, 1.12], [0.196412, -0.397351, -0.896401, 1.0], [-0.386730, -0.553372, -0.737712, 1.25], [0.607478, 0.540650, -0.581952, 1.1],
  [-0.669612, 0.496441, -0.552418, 1.18],
];
// The way from the planet's middle to The Night Stacks, 14 north and 150 east.
const STACKS = 'vec3(.485148, .241922, -.840300)';
const FIRST = [-0.656735, 0.233506, 0.717059, 1.0];
const vec4 = (t) => `vec4(${t.map((x) => x.toFixed(6)).join(', ')})`;
const vec3 = (t) => `vec3(${t.slice(0, 3).map((x) => x.toFixed(6)).join(', ')})`;
const each = (trees, line) => trees.map((t) => line(vec4(t))).join('\n  ');

// A great tree as space and the water see it: traced, not built. A tree lives
// in a column that `wave` lifts out of the sea; what misses it is seen through.
const trees = /* glsl */ `
// the tree whose column holds direction d, w = 0 for none; \`far\` km more all round,
// on a planet of radius R
vec4 column(vec3 d, float far, float R) {
  ${GREAT.map((t) => `if (dot(d, ${vec3(t)}) > 1. - .5 * pow((${(26 * t[3]).toFixed(1)} + far) / R, 2.)) return ${vec4(t)};`).join('\n  ')}
  return vec4(0.);
}
// km from a tree of size 1 at p, y up; \`leaf\` is 1 where it is leaves
float bole(vec3 p, out float leaf) {
  float r = length(p.xz), a = atan(p.z, p.x) / 6.28318 + .5;
  // seven stems wound together, spread at the foot and under the crown
  float rib = .8 * sin(a * 43.982 + p.y * .11);
  float wood = (r - 4.2 - rib - 8. * exp(-max(0., p.y) * .30) - 5. * smoothstep(27., 41., p.y)) * .62;
  wood = max(max(wood, p.y - 42.), -p.y);
  float crown = 1e3, lumps = 1.5 * grain(p * .42) + .8 * grain(p * 1.1);
  for (int i = 0; i < 3; i++) {
    float k = float(i), n = i == 1 ? 7. : 5., s = a * n + k * .37, id = floor(s) + k * 11.;
    float turn = (fract(s) - .5) / n * 6.28318, out_ = i == 0 ? 10. : i == 1 ? 18. : 12.;
    float up = (i == 0 ? 44. : i == 1 ? 40. : 25.) + 3.4 * hash(id) - 1.7;
    // narrower than its share of the circle, or it would be cut off square
    vec3 wide = i == 0 ? vec3(7.6, 3., 5.6) : i == 1 ? vec3(9., 3., 7.4) : vec3(4.6, 1.4, 4.);
    vec3 c = vec3(r * cos(turn) - out_, p.y - up, r * sin(turn)) / wide;
    crown = min(crown, (length(c) - 1.) * wide.y * .9);
  }
  crown -= lumps - 1.;
  leaf = step(crown, wood);
  return min(wood, crown * .8);
}
// the same, plain: all that a mirror shows
float bole_(vec3 p, out float leaf) {
  float r = length(p.xz);
  float wood = max((r - 4.6 - 8. * exp(-max(0., p.y) * .30) - 5. * smoothstep(27., 41., p.y)) * .62, p.y - 42.);
  float crown = (length(vec2(max(0., r - 13.) / 12., (p.y - 42. + .009 * r * r) / 3.6)) - 1.) * 3. + 1.1 * sin(p.x * .52) * sin(p.z * .47);
  leaf = step(crown, wood);
  return min(wood, crown);
}
// follows a ray (planet's frame, local km) to a tree: how far, or -1. at is
// where, in the tree's own frame, and light how near it came to the nest
float meet(vec3 from, vec3 ray, vec4 tree, float R, bool plain, out float leaf, out float light, out vec3 at) {
  vec3 up = tree.xyz, east = normalize(vec3(up.z, 0., -up.x)), north = cross(up, east);
  vec3 o = from - up * (R + 2.2);
  o = vec3(dot(o, east), dot(o, up), dot(o, north)) / tree.w;
  vec3 r = vec3(dot(ray, east), dot(ray, up), dot(ray, north));
  leaf = 0.; at = o; light = 1e3;
  float mid = dot(vec3(0., 26., 0.) - o, r), miss = length(o + r * mid - vec3(0., 26., 0.));
  if (miss > 36.) return -1.;
  light = length(o + r * max(0., dot(vec3(0., 46.5, 0.) - o, r)) - vec3(0., 46.5, 0.));
  float t = max(0., mid - sqrt(1300. - miss * miss)), last = mid + 37.;
  for (int i = plain ? 24 : 0; i < 40; i++) {
    at = o + r * t;
    float d = plain ? bole_(at, leaf) : bole(at, leaf);
    if (d < .12) return t * tree.w;
    t += d;
    if (t > last) break;
  }
  return -1.;
}
// which way the tree faces there
vec3 facing_(vec3 at, vec4 tree) {
  float skip, d = bole(at, skip);
  vec2 e = vec2(.35, 0.);
  vec3 g = normalize(vec3(bole(at + e.xyy, skip), bole(at + e.yxy, skip), bole(at + e.yyx, skip)) - d + 1e-5);
  vec3 up = tree.xyz, east = normalize(vec3(up.z, 0., -up.x));
  return east * g.x + up * g.y + cross(up, east) * g.z;
}`;

// Water takes the red out of things. Flowers keep theirs: this gives a color
// what `sink` will take from it.
const rosy = /* glsl */ `
vec3 rosy(vec3 c) { return c / mix(vec3(1.), MURK / .17, .55 * smoothstep(0., 1., under)); }`;

// How far `wave` lifts a pixel's spot, looked for once: every call in one is about one spot.
// The ground's program holds both of the texts that need it.
const lift = /* glsl */ `
#ifndef LIFT
#define LIFT
float lift_ = -1.;
#endif`;

// a square that always faces the eye, `size` km across
const facing = /* glsl */ `
vec3 billboard(vec2 p, float size) {
  vec3 right = vec3(view[0][0], view[1][0], view[2][0]), top = vec3(view[0][1], view[1][1], view[2][1]);
  return transpose(mat3(model)) * (right * p.x + top * p.y) * size * unit / dot(model[0].xyz, model[0].xyz);
}`;

export default {
  // pale, cool air, so that leaf, bark and water each keep a hue of their own
  air: [0.42, 0.70, 0.78], night: [0.034, 0.086, 0.126], thick: 0.40,
  murk: [0.032, 0.165, 0.170], murky: 0.050, last: true,

  // (beyond home; the great trees have open sky about them anywhere)
  pierces: 'seed != 0.',
  legs: { where: 'seed != 0.', lies: 'float lies(vec3 q, float range) { return 0.; }' },

  // the same sums as library_wave in src/worlds/2_library.blood
  // From space it also lifts the great trees' columns; see `trees`.
  wave: /* glsl */ `
${year}
${trees}
${lift}
float wave(vec3 q) {
  if (lift_ < 0.) lift_ = tiled > .5 || length(model[3].xyz) < 5. * stretch * unit ? 0. : 54. * column(normalize(q), 0., length(q)).w;
  if (lift_ > 0.) return lift_;
  return .022 * sin(dot(q, vec3(.42, .21, -.33)) + .31 * time) + .013 * sin(dot(q, vec3(-.61, .55, .47)) + .43 * time);
}`,

  surface: /* glsl */ `
float grove(vec3 q);
vec3 season(float g);
vec3 leafy_(float g);
vec4 column(vec3 d, float far, float R);
float meet(vec3 from, vec3 ray, vec4 tree, float R, bool plain, out float leaf, out float light, out vec3 at);
vec3 facing_(vec3 at, vec4 tree);
vec4 flood(in Site s, vec3 n, vec3 ray, float deep);
float roots(in Site s);
// the flowers of the tree that drowned; no season tells them
const vec3 FALLEN = vec3(.90, .20, .36);
${rosy}
// Seen from under water: there the day comes from everywhere, and the sun in a
// net between the lilies.
void drowned_(in Site s, float deep, float day, inout Skin k) {
  float some = smoothstep(0., 1., deep);
  k.glow += (vec3(.010, .042, .042) + k.color * .35) * (.25 + .75 * day) * exp(-deep * .05) * some;
  k.color *= 1. + .9 * some;
  // (Site.p hops by 512 km, which is no whole round of these: what is missing is put back. checks/hops.mjs)
  float net = abs(grain(s.p * 1.3 + mod(anchor * 1.3, 256.) + vec3(0., time * .11, time * .05)) - .5) + abs(grain(s.p * 1.9 + mod(anchor * 1.9, 256.) - vec3(time * .09, 0., 0.)) - .5);
  k.glow += vec3(.36, .58, .42) * pow(1. - clamp(net * 1.7, 0., 1.), 4.) * exp(-deep * .12) * day * .7 * some;
}
void paint(in Site s, inout Skin k) {
  float day = dayAt(skyUp), dry = s.height - level, deep = max(0., -dry), far = smoothstep(.4, 2.5, s.grainy);
  if (s.matter < .17 && dry < -.6 && tiled > .5 && under <= 0. && deep < 11.) {
    // the bed through the water: only its silt can be made out, and the light
    // of the roots, which flood lays over it
    float mud = mix(.5, grain(s.q * .9), seen(1., s.grainy)) * .55 + fine(s, 8.) * .45;
    k.color = mix(vec3(.062, .044, .026), vec3(.165, .115, .060), mud);
    return;
  }
  float f2 = fine(s, 2.), f8 = fine(s, 8.), f32 = fine(s, 32.), leafy = f2 * .45 + f8 * .33 + f32 * .22;
  vec3 live = season(grove(s.up * stretch)), silt = mix(vec3(.062, .044, .026), vec3(.165, .115, .060), leafy);
  k.bump = .06 * f2 + .02 * f8 + .004 * f32;
  if (s.matter < .17 && dry < -.6) {
    // the bed: silt, the islands' roots, and in the deepest place fallen petals
    float lit_ = roots(s), petal = smoothstep(11., 17., deep);
    if (petal > 0.) {
      float drift = mix(.5, grain(s.q * .42), seen(2.4, s.grainy)) * .6 + leafy * .4;
      petal *= smoothstep(.42, .60, drift) * (.55 + .45 * smoothstep(.35, .7, f8 * .5 + f32 * .5));
      silt = mix(silt, rosy(FALLEN) * (.55 + .6 * f8), petal);
    }
    k.color = silt;
    k.glow += live * lit_ * (.75 * exp(-deep * .10) * mix(mix(1., .32, day), 1.5, far) + .30 * step(.001, under)) + rosy(FALLEN) * petal * mix(.34, .20, day);
    if (under > 0.) drowned_(s, deep, day, k);
    return;
  }
  float broad = mix(.5, grain(s.q * .11), seen(9., s.grainy)), some = mix(.5, grain(s.q * .37 + 7.), seen(2.7, s.grainy));
  // cushions of moss and low canopy, darkest in the hollows
  vec3 moss = mix(vec3(.012, .050, .052), vec3(.105, .215, .078), leafy * .7 + broad * .5);
  // what flowers does so from the middle of an island outward
  float heart = smoothstep(2.3, 4.8, s.height + 1.6 * (some - .5));
  float bloom = heart * smoothstep(.40, .62, some * .4 + leafy * .6) * smoothstep(.42, .54, s.matter) * smoothstep(.75, .62, s.matter);
  moss = mix(moss, live * vec3(.62, .56, .50), bloom * .72);
  // past where each tree is drawn, the crowns of the forest are one skin
  float roof = smoothstep(17., 27., s.range) * smoothstep(.46, .54, s.matter) * smoothstep(.70, .62, s.matter) * smoothstep(.4, 1.2, dry);
  if (roof > 0.) {
    float tops = mix(.5, grain(s.q * 1.1), seen(.9, s.grainy)) * .6 + mix(.5, grain(s.q * 2.7), seen(.37, s.grainy)) * .4;
    moss = mix(moss, mix(vec3(.030, .085, .080), mix(leafy_(grove(s.q)) * .8, live, .45) * .74, .22 + .78 * smoothstep(.22, .74, tops)), roof * .9);
  }
  // from space an island is a lit green disc round a flowering heart
  moss = mix(moss, mix(vec3(.040, .13, .080), live * vec3(1.05, .96, .90), heart), .8 * far);
  vec3 lawn = mix(vec3(.060, .150, .062), vec3(.24, .34, .095), leafy * .6 + some * .4);
  vec3 root = mix(vec3(.046, .033, .028), vec3(.170, .122, .082), leafy);

  vec3 c = mix(silt, root, smoothstep(.17, .3, s.matter));
  c = mix(c, lawn, smoothstep(.32, .4, s.matter));
  c = mix(c, moss, smoothstep(.45, .54, s.matter));
  c = mix(c, root * 1.25 + vec3(.01, .03, .01) * leafy, smoothstep(.64, .74, s.matter));
  float rock = smoothstep(.84, .95, s.matter), frost = rock * s.wear;
  if (rock > 0.) {
    // pale clay in beds, cracked, and stained where water runs down it
    vec3 side = normalize(vec3(s.up.z, 0., -s.up.x)), on = vec3(dot(s.q, side), s.height, dot(s.q, cross(s.up, side)));
    float warped = s.height + .5 * mix(.5, grain(on * .45), seen(2.2, s.grainy)) + .12 * leafy;
    float bed = bands(warped * .9) * .6 + bands(warped * 3.1 + .3) * .4;
    float run = mix(.5, grain(on * mix(vec3(2.6, .22, 2.6), vec3(1.7), s.flat_ * s.flat_)), seen(.4, s.grainy)), crack = mix(.5, grain(on * vec3(1.3, .5, 1.3) + 4.), seen(.8, s.grainy));
    vec3 clay = mix(vec3(.40, .33, .20), vec3(.86, .77, .54), bed) * mix(mix(.42, .80, s.flat_), 1.12, smoothstep(.2, .75, run)) * (.86 + .28 * leafy);
    clay *= 1. - .55 * (1. - smoothstep(.0, .035, abs(crack - .5)));
    clay = mix(clay, vec3(.10, .17, .07), (1. - frost) * (smoothstep(.62, .92, s.flat_) * smoothstep(.40, .62, leafy) * .8 + .5 * smoothstep(.66, .85, run) * smoothstep(1.5, -.5, s.height)));
    c = mix(c, clay, rock);
  }
  if (frost > 0.) {
    // snow that has lain for good, blue where it lies deep, with its own faint light
    float drift = mix(.5, grain(s.q * vec3(.9, .9, .35)), seen(1.1, s.grainy)), over = frost * smoothstep(.45, .85, s.flat_ + .25 * (leafy - .5));
    c = mix(c * .55, mix(vec3(.46, .58, .74), vec3(.90, .94, .98), smoothstep(.3, .75, drift * .7 + leafy * .4)), over);
    k.glow += vec3(.20, .33, .48) * over * (1. - day) * mix(.24 + .20 * drift, .62, far);
    k.shine = max(k.shine, .18 * over);
    float away = smoothstep(140., 210., s.range);
    if (away > 0.) {
      // the lit shelves, from where they are not drawn
      vec3 mid = ${STACKS}, off = s.up - mid * dot(s.up, mid), east = normalize(vec3(mid.z, 0., -mid.x));
      float r = length(off) * stretch, spoke = abs(fract(atan(dot(off, cross(mid, east)), dot(off, east)) * 1.90986 + .5) - .5) * r * .5236;
      k.glow += vec3(1., .66, .30) * (smoothstep(1.6, .4, spoke) * smoothstep(7., 9., r) * smoothstep(20., 18., r) * .8 + exp(-r * r * .03)) * (1. - .7 * day) * away;
    }
  }
  // a wall is bark or clay, never moss
  c = mix(c, root * 1.2, smoothstep(.62, .4, s.flat_) * smoothstep(.9, .8, s.matter) * .85 * (1. - far));
  // the shore: wet, and black along the water
  float wet = (1. - smoothstep(.02, .45, dry)) * smoothstep(-.5, .0, dry);
  c *= 1. - .6 * wet;
  k.color = c * (.8 + .4 * leafy);
  k.shine = max(k.shine, wet * .7);
  if (dry > 0.) {
    // light gathers where the cushions meet
    float thread = s.wear * (1. - rock) * mix(.65, smoothstep(.35, .7, fine(s, 4.)), seen(.25, s.grainy));
    k.glow += live * thread * mix(mix(1., .32, day), 1.5, far) * mix(.85, .42, day);
  }
  // the blossom shows at night too
  k.glow += live * bloom * .22 * (1. - day);
  if (under > 0.) drowned_(s, deep, day, k);
}
// what is seen past a painted tree: its shade on that, and the light about its trunk
float past_ = 1.;
vec3 halo_ = vec3(0.);
${lift}
void surface(inout Site s, inout Skin k) {
  vec3 p = transpose(mat3(model)) * (-eye - model[3].xyz) / unit;
  // (nearer than this the trees themselves stand there: library_stands in Blood)
  float away = length(model[3].xyz) / (stretch * unit); // the eye's, in radii
  vec4 tree = tiled < .5 && away > 5. ? column(s.up, 26., stretch) : vec4(0.);
  if (tree.w != 0. && length(p) >= stretch + 3.5) {
    // in a great tree's column: the tree, the ground behind it, or the sky
    vec3 ray = transpose(mat3(model)) * normalize(-eye), at;
    float leaf, light, day = dayAt(mat3(model) * tree.xyz);
    float far = meet(p, ray, tree, stretch, false, leaf, light, at);
    // (gone by the time the trees that stand there take over, for they have none)
    halo_ = vec3(1., .78, .40) * exp(-light * light * .022) * mix(1.1, .55, day) * smoothstep(5., 7., away);
    if (far >= 0.) {
      vec3 live = season(grove(tree.xyz * stretch)), n = facing_(at, tree);
      vec3 leaves = mix(vec3(.010, .040, .045), live * .66, clamp(.15 + .45 * n.y + 1.1 * (grain(at * .42) * .6 + grain(at * 1.1) * .4 - .45), 0., 1.));
      vec3 bark = mix(vec3(.24, .160, .11), vec3(.07, .16, .07), smoothstep(.45, .7, grain(at * vec3(.5, .2, .5))));
      k.color = vec3(0.);
      k.glow = lit(mix(bark, leaves, leaf), mat3(model) * n, mat3(model) * tree.xyz, 0., -eye, 1.) + live * mix(.05, .10, leaf);
      // (no water lies over it)
      s.height = level + 1.;
      return;
    }
    float b = dot(p, ray), h = b * b - dot(p, p) + stretch * stretch;
    if (h < 0. || b > 0.) discard;
    // the ground is the one behind it from here on
    vec3 q = p + ray * (-b - sqrt(h));
    s.up = normalize(q); s.q = q; s.p = q;
    lift_ = 0.; // (and the water on it lies where water lies, column or not)
    float lod = log2(max(1., s.grainy / texel));
    vec4 a = textureLod(skinA, s.up, lod), d = textureLod(skinB, s.up, lod);
    s.n = normalize(a.xyz * 2. - 1.); s.height = d.r; s.matter = a.w; s.wear = d.g;
    s.flat_ = clamp(dot(s.n, s.up), 0., 1.);
    past_ = 1. - .6 * smoothstep(26. * tree.w, 8. * tree.w, length(cross(q, tree.xyz)));
  }
  // (once for either: a shader is as slow as all that is written in it)
  paint(s, k);
}
vec3 last(vec3 color) { return color * past_ + halo_; }`,

  flood: /* glsl */ `
// The roots an island spreads in the water round it, 0..1. \`wear\` and \`matter\`
// say which way round from the middle of one this is, and the bed how far out
// along it. They thin out to a point and have hairs down both sides, and light
// runs out along them.
float roots(in Site s) {
  vec2 turn = vec2(s.wear * 2. - 1., s.matter / .08 - 1.);
  float there = min(1., length(turn)), off = atan(turn.y, turn.x) / 3.1416, px = s.grainy;
  if (there < .05 || s.matter > .17) return 0.;
  float along = clamp((-2.8 - s.height) / 1.2, 0., 1.);
  float bend = mix(.5, grain(s.q * .30), seen(3.3, px)) * .55 + mix(.5, grain(s.q * .85 + 9.), seen(1.2, px)) * .30 + mix(.5, grain(s.q * 2.6), seen(.4, px)) * .15 - .5;
  float side = off + bend * 1.5, d = abs(side);
  float thin = mix(.11, .026, along) * (1. + bend) * smoothstep(.05, .5, there), mid = smoothstep(thin * 1.5, thin * .5, d);
  float comb = abs(fract(along * 26. - d * 6. + bend * 2. + step(0., side) * .4) - .5) * 2.;
  float hairs = smoothstep(.42 - .5 * d, .0, comb) * smoothstep(.62, .15, d) * smoothstep(thin * .5, thin + .08, d) * seen(.5, px) * there;
  float run = pow(.5 + .5 * sin(along * 7. - time * .8 + 14. * grain(s.q * .045)), 4.);
  return mix(mid * (.35 + .65 * along + .9 * run) + hairs * (.16 + .40 * run), smoothstep(.4, .0, d) * there * .5, smoothstep(.6, 2.5, px));
}
// where lilies cover the water, 0..1
float lilies(vec3 q, float px) {
  float where = smoothstep(.46, .62, grain(q * .043));
  float leaf = smoothstep(.50, .72, grain(q * .41)) * .6 + smoothstep(.52, .74, grain(q * .83 + 5.)) * .6;
  return where * mix(.22, min(1., leaf), seen(2.4, px) * seen(2.4, px * 2.5));
}
// what a ray off the water meets of the great trees; w is how much
vec4 mirror(vec3 from, vec3 ray) {
  vec4 t, best = vec4(0.);
  float near = 1e4, leaf, light, far, halo = 0.;
  vec3 at;
  ${each([FIRST, ...GREAT], (t) => `t = ${t};
  if (dot(from, t.xyz) > .943 * stretch) { far = meet(from, ray, t, stretch, true, leaf, light, at); halo += exp(-light * .22); if (far >= 0. && far < near) { near = far; best = vec4(leaf, 0., 0., 1.); } }`)}
  float day = dayAt(skyUp), gone = 1. - exp(-near / 60.);
  vec3 c = mix(vec3(.12, .085, .06), vec3(.04, .10, .06), best.x) * (.12 + .7 * day);
  return vec4(mix(c, horizon(mat3(model) * ray) * .75, gone) * best.w + vec3(1., .74, .34) * min(1., halo) * .55, best.w);
}
vec4 flood(in Site s, vec3 n, vec3 ray, float deep) {
  if (tiled < .5 && deep > 40.) return vec4(0.);
  float day = dayAt(skyUp);
  vec3 p = s.p;
  float near = 1. - smoothstep(5., 46., s.range);
  // no swell finer than a pixel
  n = normalize(mix(n, mat3(model) * s.up, smoothstep(.05, .4, s.grainy)));
  // still water: a breath on it, and rings from a ship that skims
  float a = grain(p * 1.6 + mod(anchor * 1.6, 256.) + vec3(0., time * .16, 0.)), b = grain(p * 4.3 + mod(anchor * 4.3, 256.) - vec3(time * .21, 0., time * .1));
  vec3 m = normalize(n + (vec3(a, b, 1. - a) - .5) * .05 * near);
  vec3 off = ray * s.range - lampPosition / unit;
  float ship = length(off);
  float ring = sin(ship * 13. - time * 8.) * exp(-ship * .9) * (1. - smoothstep(.5, 2.4, altitude / unit)) * step(tiled, 2.) * tiled;
  m = normalize(m + off / max(ship, .01) * ring * .22);
  float down = max(0., -dot(ray, m));
  float fresnel = .025 + .975 * pow(1. - down, 3.6); // more of a mirror than water is
  vec3 up = reflect(ray, m);
  // black, and brown as tea where it is shallow
  float clear_ = exp(-deep * .42);
  vec3 color = mix(vec3(.003, .010, .015), vec3(.105, .058, .022), clear_ * .8) * (.25 + .85 * day);
  // (beyond home, by its form in signals[31]: where the islands are rings it is milky, over a swarm of small ones clear and green)
  if (signals[31] > 1.5) color = mix(color, signals[31] > 2.5 ? vec3(.03, .15, .13) : vec3(.20, .30, .30), .8) * (.2 + .8 * day);
  // it mirrors the cool of the sky overhead, and the gold only far out
  float high = max(0., dot(up, skyUp));
  vec3 seen_ = mix(horizon(up) * .78, mix(NIGHT * .8, vec3(.035, .135, .175), day), smoothstep(.06, .62, sqrt(high)));
  float glint = 1.;
  if (tiled > .5 && under <= 0. && s.range < 170. && fresnel > .04) {
    vec4 t = mirror(s.up * stretch, transpose(mat3(model)) * up);
    t *= smoothstep(.04, .08, fresnel);
    seen_ = mix(seen_, vec3(0.), t.w) + t.rgb;
    glint = 1. - t.w;
  }
  color = mix(color, seen_, clamp(fresnel + .14, 0., 1.) * (under > 0. ? .08 : .86));
  float toward = max(0., dot(up, sun));
  color += sunColor(1.) * mix(.34 * pow(toward, 26.), pow(toward, 420.) * 1.5 + pow(toward, 30.) * .12, tiled) * day * glint;
  // lilies seen from too far for each to be a thing
  float lily = mix(1., smoothstep(22., 40., s.range), tiled) * smoothstep(1.1, 2.4, deep);
  if (lily > 0.) lily *= lilies(s.up * stretch, s.grainy);
  color = mix(color, vec3(.085, .15, .055) * (.12 + .95 * day), lily * .5);
  // a crown that flowers at the bottom of the deepest lake
  float drowned = smoothstep(12., 19., deep);
  if (drowned > 0.) {
    float bough = mix(.5, grain(s.up * stretch * .16), seen(6., s.grainy)) * .6 + mix(.5, grain(s.up * stretch * .55), seen(1.8, s.grainy)) * .4;
    color += vec3(.98, .32, .46) * drowned * (.10 + .75 * smoothstep(.42, .70, bough)) * mix(.16, mix(.95, .62, day), smoothstep(60., 220., s.range));
  }
  // the islands' roots shine up through it, brightest at their tips
  float shine = roots(s) * exp(-deep * .16) * smoothstep(.1, .6, deep);
  if (shine > .002) color += mix(season(grove(s.up * stretch)), vec3(1., .92, .62), .25) * shine * mix(.85 - .30 * day, 1.1 - .8 * day, tiled);
  if (under > 0.) {
    float window = smoothstep(.6, .76, dot(ray, skyUp));
    return vec4(mix(MURK * (.3 + .5 * day), AIR * (.22 + .8 * day) + .1 * a, window), .96);
  }
  float far_ = smoothstep(20., 120., s.range);
  return vec4(color, clamp(max(1. - clear_ * .86, max(fresnel, lily)), far_ * (1. - clear_ * .5), 1.));
}`,

  scenery: /* glsl */ `
${year}
${rosy}
const vec3 TONES[10] = vec3[10](${TONES.map((t) => `vec3(${t.map((x) => x.toFixed(2)).join(', ')})`).join(', ')});
// Fronds have a glow under -7: 8 + a tone, 16 times how much of the season is in
// them (0..15) and 256 times their grove (0..63), and for a color where on the
// frond it is. Other leaves are painted with no red at all: green is how light,
// blue how much of the season; their glow, below zero, is how ragged they are.
// One over 4 is the wall of a jar: seen from within, it is a sky.
//
// A frond is a stem with eight pairs of leaflets swept forward, cut from a kite.
void frond(vec3 from, float g, float close, float day, vec3 n, inout vec3 color, inout float glow) {
  float code = floor(-glow - 7.5), tone = mod(code, 16.), share = mod(floor(code / 16.), 16.) / 15.;
  vec3 at = own_.x > 0. ? color / own_ : color;
  float v = at.y * 2. - 1., x = abs(v), t = (at.x - .25 * x) * 8., w = fwidth(t);
  float id = floor(t), f = abs(t - id - .5), root = (id + .5) / 8., far = smoothstep(.22, .75, w);
  float out_ = x / max(.02, min(4. * root, 1.3 * (1. - root)));
  float half_ = .47 * min(1., sqrt(out_ * 4. + .03)) * (1. - out_ * out_ * out_);
  float stem = (.05 - .035 * at.x - x) * 5.;
  if (max(max(half_, -.1) - f - close * .7, stem - close * .4) + far * .65 < 0.) discard;
  float own = hash(id + (v > 0. ? 31. : 7.) + floor(code / 16.));
  // no two trees turn on the same day, nor two leaflets
  g += own_.x > 0. ? (own_.x - 1.) * .4 : 0.;
  vec3 live = tone > .5 ? rosy(TONES[int(tone)]) : season(g + (own - .5) * .10 * (1. - far)), leaf = 1.25 * (tone > .5 ? live : mix(leafy_(g) * vec3(.80, 1.02, .85), live, share * .85));
  // each leaflet has a rib, and its edges are in the next one's shade
  float rib = (1. - smoothstep(.0, .10 + w, f)) * (1. - far), lit_ = (.25 + .75 * at.z) * mix(.70 + .45 * own, .92, far) * mix(smoothstep(.0, .22, half_ - f) * .35 + .65, .88, far);
  color = mix(mix(vec3(.010, .042, .052), leaf * .16, .5), leaf, clamp(lit_, 0., 1.)) * (1. + .30 * rib);
  float through = pow(max(0., dot(normalize(from), sun)), 5.) * day * at.z, below = max(0., -dot(n, skyUp));
  glow = through * 1.3 + day * (.24 + .10 * step(.5, tone) + .55 * below * at.z) * (.35 + .65 * share) + (1. - day) * (.10 + share * at.z * (.32 + .5 * rib));
}
void dress(vec3 from, inout vec3 color, inout float glow) {
  vec3 v = from - model[3].xyz;
  vec3 p = vec3(dot(v, model[0].xyz) / length(model[0].xyz), dot(v, model[1].xyz) / length(model[1].xyz), dot(v, model[2].xyz) / length(model[2].xyz)) / unit;
  float px = max(length(dFdx(from)), length(dFdy(from))) / unit;
  float day = dayAt(skyUp);
  vec3 n = normalize(cross(dFdx(from), dFdy(from)));
  if (dot(n, from) > 0.) n = -n;
  // what shines is round, not a disc
  float round_ = .45 + .75 * pow(max(0., -dot(n, normalize(from))), 1.5);
  // where in the year it stands: a crop by where it is, a model as it was told
  float g = own_.x > 0. ? (params[1] > 99. ? lot_ : grove(p)) : params[1] > 0. ? params[1] - 1. : glow < -7. ? floor((-glow - 7.5) / 256.) / 63. : color.b;
  float close_ = 1. - smoothstep(.5, 1.7, length(from) / unit);
  if (glow < -7.) { frond(from, g, close_, day, n, color, glow); return; }
  float mid = mix(.5, grain(p * 2.9), seen(.34, px)), small = mix(.5, grain(p * 8.3 + 3.), seen(.12, px)), tiny = mix(.5, grain(p * 23.), seen(.043, px));
  // what comes between the eye and the ship lets it through
  float range = length(from) / unit, close = 1. - smoothstep(.8, 2.1, range);
  if (glow > 4.) {
    if (!gl_FrontFacing) discard;
    vec3 cell = floor(p * 5.), c = color;
    float star = step(.93, hash(dot(cell, vec3(1., 7.3, 13.7)))) * smoothstep(.20, .05, length(fract(p * 5.) - .5)) * seen(.2, px);
    c += star * smoothstep(.45, .1, c.g) * vec3(1., .95, .8);
    c += .14 * smoothstep(.45, .75, mist(p * vec3(.45, 1.3, .45) + time * .02)) * (.3 + c);
    // light alone: nothing outside falls on it
    color = c * .001; glow = 1000. / (1.25 - .55 * day);
    return;
  }
  if (color.r < .004 && glow > -2.) {
    vec3 live = season(g);
    if (glow > 0.) {
      if (mid < close * 1.2 - .1) discard;
      // a pod: light through a skin, more than light on it
      float skin = mix(.5, grain(p * vec3(17., 5., 17.)), seen(.06, px));
      glow *= (.55 + .45 * round_) * (.62 + .76 * skin) / .3 * (1. + .2 * (1. - smoothstep(.8, 4.5, length(from - lampPosition) / unit))); color = live * color.g * .3;
      return;
    }
    if (glow < -.04 && glow > -.1) {
      // the mound a crown is laid on: dark, with the day coming through it from above
      // (near by the fronds are enough, and it would be a slab among them)
      if (range < 4.5 || tiny * .6 + small * .4 < 1.1 - 1.2 * smoothstep(4.5, 9., range)) discard;
      float up_ = max(0., -dot(n, skyUp));
      color = mix(vec3(.007, .024, .026), leafy_(g) * vec3(.20, .32, .24), color.g * (.4 + 1.2 * small) + up_ * day * smoothstep(.45, .7, small * .6 + tiny * .4));
      glow = up_ * day * 1.2 + .05;
      return;
    }
    float leaf = mid * .5 + small * .33 + tiny * .17, fine_ = mix(.5, grain(p * 47.), seen(.021, px));
    if (leaf < .5 + max((-glow - .5) * .62, close * .8 - .42)) discard;
    leaf += .55 * (tiny * .5 + fine_ * .5 - .5);
    vec3 shade = mix(vec3(.006, .020, .024), vec3(.075, .165, .085), color.g * (.25 + 1.5 * leaf));
    float share = color.b * smoothstep(.30, .70, leaf + .12 * color.b), lamp_ = smoothstep(.80, .95, color.b);
    // the sun comes through them
    float through = pow(max(0., dot(normalize(from), sun)), 5.) * day * color.g;
    shade = mix(shade, live * mix(.16, .30, lamp_), .7 * color.b);
    color = mix(shade, live * (.18 + 1.15 * leaf), clamp(share, 0., 1.));
    // from below, the light that comes down through them
    float below = max(0., -dot(n, skyUp));
    glow = share * mix(.95, .12 + .40 * lamp_ + .55 * below, day) + .16 * (1. - day) + through * 1.4;
    return;
  }
  if (glow < 0. && glow > -2.) {
    // blossom: a color of its own, in clusters with shade between them
    float leaf = mid * .5 + small * .33 + tiny * .17, bud = mix(.5, grain(p * 61.), seen(.016, px));
    if (leaf < .5 + max((-glow - .5) * .62, close * .8 - .42)) discard;
    float through = pow(max(0., dot(normalize(from), sun)), 4.) * day, open = smoothstep(.28, .72, small * .30 + tiny * .40 + bud * .30);
    color *= mix(vec3(.68, .52, .62), vec3(1.16, 1.30, 1.24), open) * (.86 + .28 * mid);
    glow = .16 + .30 * (1. - day) * open + through * .8;
    return;
  }
  if (glow < -4.5) {
    // the drawers of the stacks: where on the shelf this is, in drawers, and
    // which shelf. Some are lit already, more as the year goes, all of them
    // when the sun does; and any that the ship goes by
    vec2 uv = color.xy, one = floor(uv), in_ = fract(uv) - .5;
    float w = max(fwidth(uv.x), fwidth(uv.y)), flat_ = smoothstep(.3, .9, w);
    float h = hash(one.x * 1.7 + one.y * 57. + color.z * 311.), tone = hash(h * 91.);
    float ship = 1. - smoothstep(1.2, 5.5, length(from - lampPosition) / unit);
    float lit_ = max(step(h, .16 + .60 * signals[0]), ship * step(h * .8, ship));
    lit_ = mix(lit_, clamp(.16 + .60 * signals[0] + ship * .5, 0., 1.), flat_ * step(1., w * 1.4));
    vec2 edge = smoothstep(vec2(.40, .36), vec2(.46, .44), abs(in_));
    float gap = max(edge.x, edge.y), label = step(abs(in_.x), .20) * step(abs(in_.y + .10), .13), knob = 1. - smoothstep(.05, .08, length((in_ - vec2(0., .16)) * vec2(1.3, 1.)));
    vec3 wood = mix(vec3(.30, .19, .125), vec3(.52, .36, .24), h) * (.75 + .5 * mix(.5, grain(vec3(uv.x * 2.2, uv.y * 15., color.z * 9.)), seen(.07, w)));
    vec3 light_ = tone < .62 ? vec3(1., .72, .36) : tone < .84 ? vec3(.62, .84, 1.) : vec3(1., .56, .62);
    color = mix(mix(wood, vec3(.035, .030, .032), gap), wood * .72, flat_);
    color = mix(color, vec3(.72, .56, .28), knob * (1. - flat_));
    float shine = lit_ * mix(max(label, gap * .30), .22, flat_);
    color = mix(color, light_, min(1., shine)); glow = max(shine * 1.5, .15 * (1. - day));
    return;
  }
  if (glow < -2.) {
    // bark: ribs that run the way the limb does, moss on top, and at night a
    // little of the season in the cracks
    vec3 at = own_.x > 0. ? color / own_ : color;
    float round = at.x * 6.28318, w = max(fwidth(at.x) * 14., fwidth(at.y) * 1.6);
    vec3 b = vec3(cos(round) * 2.2, at.y * .8, sin(round) * 2.2);
    float rib = mix(.6, 1. - abs(2. * grain(b * vec3(1.9, .8, 1.9)) - 1.), seen(.5, w)), fleck = mix(.5, grain(b * vec3(6., 2.6, 6.)), seen(.18, w));
    if (tiny * .6 + small * .4 < 1.1 * (1. - smoothstep(.25, .9, range))) discard;
    color = (own_.x > 0. ? own_ : vec3(1.)) * (glow < -3.5 ? mix(vec3(.26, .155, .095), vec3(.92, .66, .42), clamp(rib * .45 + fleck * .3 + 1.3 * (mix(.5, grain(b * vec3(21., 1.6, 21.)), seen(.06, w)) - .4), 0., 1.)) : mix(vec3(.135, .080, .058), vec3(.42, .275, .185), rib * rib * .75 + fleck * .3));
    float moss = smoothstep(.30, .85, dot(n, skyUp) + .7 * (mid - .5) + .4 * (small - .5) - .9 * smoothstep(.62, .36, grain(p * .31)));
    color = mix(color, mix(vec3(.022, .072, .046), vec3(.13, .24, .08), small * .6 + tiny * .4), moss);
    float damp = (1. - .85 * day) * (.06 + .50 * moss + .60 * (1. - rib) * (1. - rib));
    color = mix(color, season(g), damp * .5); glow = damp * .42;
    return;
  }
  // bark, clay, wood: ribbed along what is upright, with moss on top of it
  if (glow <= 0.) {
    if (mid < 1.1 * (1. - smoothstep(.25, .8, range))) discard;
    float above = dot(n, skyUp), bark = smoothstep(.44, .36, color.r);
    vec3 w = p + .25 * (mid - .5);
    float rib = mix(.5, 1. - abs(2. * grain(w * vec3(3.4, .42, 3.4)) - 1.), seen(.3, px)), fleck = mix(.5, grain(w * vec3(11., 2.2, 11.)), seen(.09, px));
    color *= mix(.74 + .22 * fleck + .20 * tiny, .50 + .62 * rib * rib + .30 * fleck + .16 * tiny, bark);
    float moss = smoothstep(.15, .85, above + .7 * (mid - .5) + .4 * (small - .5)) * mix(.25, .9, bark);
    color = mix(color, mix(vec3(.022, .072, .046), vec3(.13, .24, .08), small * .6 + tiny * .4), moss);
    // what grows on it shines after dark, and in the cracks of it always
    vec3 live = season(own_.x > 0. ? g : params[1] > 0. ? g : grove(anchor + 32.));
    float damp = (1. - .8 * day) * (.10 + .55 * moss + .45 * (1. - rib) * (1. - rib)) * bark;
    color = mix(color, live, damp * .5); glow = damp * .42;
  } else {
    color = rosy(color);
    // a light swells as the ship goes by
    float ship = 1. - smoothstep(.8, 4.5, length(from - lampPosition) / unit);
    glow *= round_ * (.86 + .14 * sin(time * 1.7 + p.x * 3. + p.z * 2.)) * (1. + .45 * ship);
  }
}
void scenery(vec3 from, inout vec3 color, inout float glow) {
  // what \`Show.model\` adds would hide what the numbers mean
  dress(from, color, glow);
}`,

  clouds: /* glsl */ `
// drift_ less its two finest octaves, which are too faint here to be missed
float shreds(vec3 q, float f) {
  vec3 p = q * f, p2 = TURN * p * 2.07 + 13., p3 = TURN * p2 * 2.03;
  return .045 + .51 * mix(.5, grain(p), seen(1. / f, pixel_)) + .26 * mix(.5, grain(p2), seen(.48 / f, pixel_)) + .14 * mix(.5, grain(p3), seen(.24 / f, pixel_));
}
float cover(vec3 q) {
  // thin drifts of spores, combed out by the wind
  vec3 p = q + vec3(time * .22, 0., time * .13);
  // the great trees stand clear of them
  vec3 d = normalize(q);
  float off = 1e6;
  ${GREAT.map((t) => `off = min(off, (1. - dot(d, ${vec3(t)})) * ${(2 / (t[3] * t[3])).toFixed(4)});`).join('\n  ')}
  float open = smoothstep(30., 58., length(q) * sqrt(max(0., off)));
  if (open <= 0.) return 0.;
  float where = shreds(p + 60. * grain(p * .006), .0062);
  float comb = shreds(p * vec3(1., 2.6, 1.) + 22. * grain(p * .017), .026);
  return .42 * open * smoothstep(.57, .80, where * .62 + comb * .46);
}`,

  heaven: /* glsl */ `
${year}
uniform vec3 eyeAt;
// the light of a nest in the air round it, along a ray from the eye
float nest(vec3 from, vec3 ray, vec4 tree) {
  vec3 to = tree.xyz * (stretch + 47. * tree.w) - from;
  float along = dot(to, ray), off = length(to - ray * along);
  return along < 0. ? 0. : (exp(-off * off * .006) * .5 + .5 / (1. + off * off * .02)) * exp(-along / 240.) * smoothstep(3., 20., along);
}
vec3 heaven(vec3 ray, vec3 up, float day) {
  float h = max(0., dot(up, ray)), lights = 0.;
  vec3 from = anchor + eyeAt, r = normalize(transpose(mat3(model)) * ray), here = normalize(from);
  ${[FIRST, ...GREAT].map((t) => `if (dot(here, ${vec3(t)}) > .88) lights += nest(from, r, ${vec4(t)});`).join('\n  ')}
  vec3 high = mix(vec3(.005, .015, .028), vec3(.030, .190, .310), day);
  vec3 c = mix(horizon(ray), high, smoothstep(0., .62, sqrt(h + .0009) - .03));
  // veils of pollen, lit from the sun's side, the color of the season
  vec3 live = season(grove(from)), v = vec3(ray.x * 2.2, ray.y * 5., ray.z * 2.2) + time * .004;
  c = mix(c, live * .42 * day, .16 * smoothstep(0., .5, h));
  float veil_ = smoothstep(.48, .76, grain(v) * .6 + grain(v * 2.07 + 13.) * .28 + .06);
  return c + veil_ * mix(vec3(.026, .078, .074), mix(vec3(.13, .115, .080), live * .15, .55) * (.5 + max(0., dot(ray, sun))), day) * (1. - .6 * h)
    + vec3(1., .72, .30) * min(1., lights) * mix(1.7, .34, day);
}`,

  motes: {
    count: 1500, size: 0.0085, drift: [0.07, 0.05, 0.05],
    glsl: /* glsl */ `
vec4 mote(float id, float day) {
  if (under > 0.) return vec4(mix(vec3(.45, .85, .35), vec3(.95, .8, .4), id), .35 + .35 * sin(time * 1.4 + id * 50.));
  // spores all year; when the year ends the air is full of seed
  float some = step(id, .26 + .74 * signals[3]);
  vec3 c = mix(vec3(.80, .92, .42), vec3(1., .93, .74), signals[3]);
  return vec4(c * (1.05 + .1 * day), some * (.42 + .3 * sin(time * 1.1 + id * 60.)));
}`,
  },

  effects: [
    { // 1: a jar of glass with a sky of its own
      vary: 'at_ = position; out_ = mat3(model) * position;',
      vertex: /* glsl */ `out vec3 at_, out_; vec3 shaped(vec3 p) { return p; }`,
      fragment: /* glsl */ `
in vec3 at_, out_;
void main() {
  writeDepth();
  vec3 at = normalize(at_), ray = -normalize(eye), n = normalize(out_);
  if (params[0] > 0. && at.x < -params[0]) discard;
  float day = dayAt(skyUp);
  float range = length(eye) / unit;
  // the far wall is a model of its own; this is the shine on the near one
  if (dot(n, ray) > 0.) discard;
  float edge = 1. - max(0., -dot(n, ray));
  vec3 up = reflect(ray, n);
  vec3 c = horizon(up) * .8 + sunColor(1.) * (pow(max(0., dot(up, sun)), 160.) * 1.6 + .10 * smoothstep(.72, .76, dot(up, sun))) * day;
  float a = .05 + .75 * pow(edge, 3.5) + pow(max(0., dot(up, sun)), 160.) * day + .10 * smoothstep(.72, .76, dot(up, sun)) * day;
  pixel = vec4(sink(mix(c, horizon(ray), veil(range)), range), clamp(a, 0., .9));
}`,
    },
    { // 2: a glow in the air round something bright
      add: true, vary: 'uv = position.xy * 2.;',
      vertex: /* glsl */ `out vec2 uv; ${facing} vec3 shaped(vec3 p) { return billboard(p.xy, params[3]); }`,
      fragment: /* glsl */ `
in vec2 uv;
void main() {
  writeDepth();
  float r = length(uv), range = length(eye) / unit;
  float a = pow(max(0., 1. - r), 2.4) * params[4] * (1. - .7 * veil(range));
  pixel = vec4(vec3(params[0], params[1], params[2]) * (1. - .5 * dayAt(skyUp)), a);
}`,
    },
    { // 3: warm air climbing a great tree, seen by what it carries
      add: true, vary: 'uv = position.xy;',
      vertex: /* glsl */ `
out vec2 uv;
vec3 shaped(vec3 p) {
  float a = p.x * 6.28318, h = p.y;
  float r = params[0] * (1. + .9 * pow(1. - h, 6.) + .16 * sin(h * 17. + a * 2.));
  return vec3(cos(a + h * 2.4) * r, h * params[1], sin(a + h * 2.4) * r);
}`,
      fragment: /* glsl */ `
in vec2 uv;
void main() {
  writeDepth();
  // motes on threads: each thread climbs at a speed of its own
  float lane = floor(uv.x * 64.), y = uv.y * 26. - time * (.35 + .5 * hash(lane)) + hash(lane + 9.) * 40.;
  vec2 cell = vec2(fract(uv.x * 64.) - .5, fract(y) - .5);
  float spark = smoothstep(.30, .0, length(cell * vec2(1., 2.6))) * step(.55, hash(floor(y) + lane * 3.1));
  float ends = smoothstep(0., .05, uv.y) * smoothstep(1., .8, uv.y), range = length(eye) / unit, a_ = spark * ends * params[2];
  if (a_ < .01) discard;
  // none of it at the sides, where the sheet is seen edge on
  float side = abs(dot(normalize(cross(dFdx(eye), dFdy(eye))), normalize(eye)));
  pixel = vec4(mix(vec3(1., .88, .58), vec3(1., .52, .64), params[6]), a_ * smoothstep(.04, .3, side) * .85 * (1. - .75 * veil(range)));
}`,
    },
    { // 4: the gale off the bare hill
      vary: 'uv = position.xy;',
      vertex: /* glsl */ `
out vec2 uv;
vec3 shaped(vec3 p) {
  float a = p.x * 6.28318, r = mix(params[0], params[1], p.y);
  float h = params[2] * (.35 + 1.3 * p.y) * (.75 + .25 * sin(a * 5. + p.y * 6. - time * 2.) + .15 * sin(a * 11. - time * 3.1));
  return vec3(cos(a) * r, h, sin(a) * r);
}`,
      fragment: /* glsl */ `
in vec2 uv;
void main() {
  writeDepth();
  // long streaks that go round and round, and grit among them
  float a = uv.x * 6.28318 + uv.y * 1.6 - time * .45;
  vec3 p = vec3(cos(a) * 3.4, uv.y * 9. - time * .5, sin(a) * 3.4);
  float streak = smoothstep(.50, .82, .16 + grain(p + params[3]) * .52 + .24 * grain(p * 2.07 + 13.) + .22 * grain(p * vec3(4.4, 2.6, 4.4)));
  float range = length(eye) / unit, day = dayAt(skyUp);
  vec3 c = vec3(.86, .82, .62) * (.16 + .84 * day);
  // the sky is painted over what stands against it, so it keeps to the ground
  float low = smoothstep(.05, -.03, dot(-normalize(eye), skyUp));
  // and there is none behind trees
  float at = fract(uv.x) * 8. - .5, lee = mix(params[8 + int(mod(floor(at), 8.))], params[8 + int(mod(floor(at) + 1., 8.))], smoothstep(.2, .8, fract(at)));
  float a_ = low * streak * smoothstep(0., .10, uv.y) * smoothstep(1., .70, uv.y) * params[4] * (1. - .92 * lee) * smoothstep(1.5, 12., range);
  pixel = vec4(mix(c, horizon(-normalize(eye)), veil(range)), a_ * .5);
}`,
    },
    { // 5: a pod come open: a ring of seed, going
      add: true, vary: 'uv = position.xy * 2.;',
      vertex: /* glsl */ `out vec2 uv; ${facing} vec3 shaped(vec3 p) { return billboard(p.xy, params[3]); }`,
      fragment: /* glsl */ `
in vec2 uv;
void main() {
  writeDepth();
  float t = params[4], r = length(uv), a = atan(uv.y, uv.x);
  float s = 0.;
  for (int i = 0; i < 3; i++) {
    float k = float(i), n = 17. + k * 8., lane = floor((a / 6.28318 + .5) * n);
    float at = (.25 + .7 * hash(lane + k * 31.)) * (1. - pow(1. - t, 3.));
    vec2 d = vec2((fract((a / 6.28318 + .5) * n) - .5) * 6.28318 * r / n, r - at);
    s += smoothstep(.013, .0, length(d));
  }
  float flash = .22 * pow(max(0., 1. - r), 3.) * (1. - t) * (1. - t);
  pixel = vec4(vec3(params[0], params[1], params[2]), clamp(s, 0., 1.) * (1. - t * t) + flash);
}`,
    },
  ],
};
