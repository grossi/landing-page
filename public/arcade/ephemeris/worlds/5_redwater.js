// Redwater. What each part means: web/shaders/world.js.

// The canyons: the same tables as BREATHS, BENDS and CHAINS in src/worlds/5_redwater.blood.
const BREATHS = [
  [50, 0], [60.6, 106], [74.6, 122], [87.6, 252], [101.6, 268], [124.8, 500],
  [138.8, 518], [162.3, 753], [176.3, 770], [192.9, 936], [239.5, 1402],
];
const BENDS = [
  [-1109.4, 244.2, 589.9, 0, 8], [-1043.5, 352.8, 652, 141.4, 5.4], [-963.6, 427.3, 726.1, 273.4, 4.6], [-877.6, 406.1, 838.6, 416.6, 4.6], [-773, 500.1, 889.2, 566, 4.4],
  [-773, 500.1, 889.2, 566, 4.4], [-689.2, 620.6, 882.2, 712.9, 4.4], [-562.1, 668.8, 935.5, 858.9, 4.2], [-501.2, 731.9, 920.2, 948, 3.8],
  [-1043.5, 352.8, 652, 141.4, 4.9], [-1003.5, 244.2, 756.2, 297.1, 4], [-960.7, 133.8, 835.2, 439.4, 3.8], [-854.4, 89.3, 948.9, 601.4, 3.4], [-787.6, -44.7, 1008, 762.4, 3], [-743.1, -200.2, 1022.8, 924.8, 2.2],
  [-960.7, 133.8, 835.2, 439.4, 3.8], [-1015.5, 0, 779.2, 594.5, 3], [-987.3, -156, 799.5, 754.3, 2],
  [-854.4, 89.3, 948.9, 601.4, 3.4], [-726.1, 189.2, 1037, 786.3, 3.2], [-595.8, 167.1, 1120.5, 942.7, 2.8], [-500.1, 22.3, 1178.1, 1125.5, 2.4], [-330.8, -67, 1234.7, 1325.1, 1.8],
  [-963.6, 427.3, 726.1, 273.4, 4.1], [-926.5, 541, 698.1, 396.2, 3.6], [-920.2, 659.2, 597.6, 551.6, 3], [-816, 788, 592.9, 717.3, 2],
  [-773, 500.1, 889.2, 566, 4], [-661.3, 489.8, 980.4, 710.6, 3.4], [-571.5, 395.5, 1074.9, 871.4, 3], [-423.8, 416.7, 1133.6, 1031.7, 2.6], [-321.4, 309.7, 1199.7, 1193.9, 2.4], [-175.9, 200.2, 1251.9, 1383.4, 1.8],
  [-689.2, 620.6, 882.2, 712.9, 4], [-701.6, 734.2, 779.2, 866.7, 3.4], [-607.9, 839.8, 750.7, 1010.7, 3], [-584.1, 951.2, 626.4, 1179.4, 2],
  [-562.1, 668.8, 935.5, 858.9, 3.8], [-446.4, 620.6, 1026.7, 1013.9, 3.2], [-339.2, 541, 1109.4, 1171, 2.6], [-180, 561.1, 1136.3, 1333.7, 2],
];
const CHAINS = [
  [-953.4, 386.1, 739.2, 306, 0, 5],
  [-631.4, 630.4, 906.8, 238, 5, 4],
  [-898.8, 95.9, 870.5, 413, 9, 6],
  [-987.9, -7.4, 804.6, 194, 15, 3],
  [-601.4, 80.2, 1103.8, 380, 18, 5],
  [-906.6, 603.9, 653.7, 259, 23, 4],
  [-487.8, 385.4, 1088.3, 443, 27, 6],
  [-645.7, 786.4, 759.6, 266, 33, 4],
  [-381.9, 597.9, 1052, 271, 37, 4],
];
const f = (v) => v.toFixed(1);
// every stretch is written out: an array looked up by a number is copied whole for each pixel
const chain = ([x, y, z, reach, from, count]) => `if (dot(w - vec3(${[x, y, z].map(f).join(', ')}), w - vec3(${[x, y, z].map(f).join(', ')})) < ${f(reach * reach)}) {
${Array.from({ length: count - 1 }, (_, i) => [BENDS[from + i], BENDS[from + i + 1]]).map(([a, b]) => `    stretch_(w, d, vec4(${a.slice(0, 4).map(f).join(', ')}), vec4(${b.slice(0, 4).map(f).join(', ')}), ${f(a[4])}, ${f(b[4])});`).join('\n')}
  }`;

// The places, from REDWATER_ROUTE: latitude, longitude, turn; then, for the near ones, how far
// along the canyons and how long their straightened walls are.
const PLACES = [
  [14.864, -58.792, 44.15, 111, 2.5], [19.075, -53.58, 63.92, 258.4, 13], [21.221, -43.042, 32.67, 508, 9],
  [29.638, -36.096, 69.12, 759, 10], [34.689, -28.737, 19.2, 944, 9],
];
// the far ones: where the sea goes down, and the salt pan
const SINK = [-30, 20, 135], PAN = [8, 165, 20];
/** A place's own axes, as Site.at in src/ground.blood has them: right, up, back. */
const axes = ([lat, lon, turned]) => {
  const [a, b, c] = [lat, lon, turned].map((v) => (v * Math.PI) / 180);
  const up = [Math.cos(a) * Math.sin(b), Math.sin(a), Math.cos(a) * Math.cos(b)], n = Math.hypot(up[1] * up[0], 1 - up[1] * up[1], up[1] * up[2]);
  const north = [-up[1] * up[0] / n, (1 - up[1] * up[1]) / n, -up[1] * up[2] / n], cross = (u, v) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  const east = cross(north, up), ahead = north.map((v, i) => v * Math.cos(c) + east[i] * Math.sin(c));
  return [cross(ahead, up), up, ahead.map((v) => -v)];
};
const matrix = (site) => `mat3(${axes(site).flat().map((v) => v.toFixed(8)).join(', ')})`;

/** Where a point is among the canyons: the same sums as redwater_reach. Both the
 *  ground and the flood read it, and the ground's program holds both. */
const net = /* glsl */ `
#ifndef CANYONS
#define CANYONS
struct Reach { float along, off, wide; vec3 down; }; // 'down' is the way 'along' grows
Reach r_, here_;
float best_, sum_;
void stretch_(vec3 w, vec3 up, vec4 a, vec4 b, float wide_a, float wide_b) {
  vec3 e = b.xyz - a.xyz, p = w - a.xyz;
  float t = clamp(dot(p, e) / dot(e, e), 0., 1.);
  vec3 d = p - e * t;
  float rise = dot(d, up), d2 = dot(d, d) - rise * rise, k = 1. / (d2 + 2.);
  if (d2 < best_) { best_ = d2; r_.down = e / (b.w - a.w); }
  k = k * k * k;
  sum_ += k; r_.along += k * mix(a.w, b.w, t); r_.wide += k * mix(wide_a, wide_b, t);
}
Reach canyon(vec3 d) {
  vec3 p = d * 1280.;
  r_ = Reach(0., 999., 1., vec3(0.));
  if (dot(p, vec3(-756., 404., 950.6)) < 1370000.) return r_;
  r_.wide = 0.;
  float a = sin(dot(p, vec3(.071, -.043, .034)) + .4), b = sin(dot(p, vec3(-.035, .079, .052)) + 2.1), c = sin(dot(p, vec3(.118, .094, -.081)) + 4.);
  vec3 w = p + a * vec3(2.6, 4., -.5) + b * vec3(4.4, 1.2, 1.1) + c * vec3(1.2, -1.9, -.4);
  best_ = 1e9; sum_ = 0.;
  ${CHAINS.map(chain).join('\n  ')}
  if (sum_ > 0.) { r_.off = sqrt(best_); r_.along /= sum_; r_.wide /= sum_; } else r_.wide = 1.;
  return r_;
}
float bed(float along) { return -13. + .0042 * along; }
const float HIGH = -2.5;
const mat3 SINK = ${matrix(SINK)};
#endif`;

/** The land once more: the same sum as redwater_land, for the ground's color is the height it is
 *  at, and the mesh is too coarse to say. What is finer than a pixel is left out. */
const laid = /* glsl */ `
const mat3 PAN = ${matrix(PAN)};
// 'grain' to the last bit, -1..1: the texture unit's own blend has 256 steps, and a slope taken of it shows them
float sure(vec3 p) {
  vec3 c = floor(p), f = p - c;
  f *= f * (3. - 2. * f);
  ivec2 at = ivec2(c.xy) + ivec2(37, 17) * int(c.z);
  vec2 s = mix(mix(texelFetch(atlas, at & 255, 0).rg, texelFetch(atlas, (at + ivec2(1, 0)) & 255, 0).rg, f.x),
    mix(texelFetch(atlas, (at + ivec2(0, 1)) & 255, 0).rg, texelFetch(atlas, (at + 1) & 255, 0).rg, f.x), f.y);
  return mix(s.x, s.y, f.z) * 2. - 1.;
}
// the same by the texture unit, a quarter of the work: for what is small, or only a mask
float near_(vec3 p) { return grain(p) * 2. - 1.; }
float ledges(float h, float size, float edge) {
  float s = h / size, k = floor(s);
  return (k + .3 * (s - k) + .7 * smoothstep(1. - edge, 1., s - k)) * size;
}
// how many times steeper the same makes a slope
float cliff_(float h, float size, float edge) {
  float s = h / size, z = clamp((s - floor(s) - 1. + edge) / edge, 0., 1.);
  return .3 + 4.2 * z * (1. - z) / edge;
}
vec2 tower(vec3 p) {
  vec3 c = p / 26., b = floor(c - .5);
  float near = 9., id = 0.;
  for (int m = 0; m < 8; m++) {
    vec3 i = b + vec3(m & 1, (m >> 1) & 1, m >> 2);
    ivec2 at = ivec2(i.xy) + ivec2(37, 17) * int(i.z);
    vec2 u = texelFetch(atlas, at & 255, 0).rg * 2. - 1., v = texelFetch(atlas, (at + ivec2(91, 143)) & 255, 0).rg;
    vec3 d = i + .5 + .4 * vec3(u, v.x * 2. - 1.) - c;
    float d2 = dot(d, d);
    if (d2 < near) { near = d2; id = v.y; }
  }
  return vec2(sqrt(near) * 26., id);
}
// the edge of a ledge, no narrower than the few pixels a slope is taken over, or it
// would be a staircase; 'w' is what the height without ledges does across one
float brink(float w, float size, float edge) { return clamp(3. * w / size, edge, .85); }
float foot_(float k) { return .8 + 1.7 * near_(vec3(k * 7.3, k * 3.1, .5)); }
vec2 lands_ = vec2(.5);
float fins_ = 0.; // how far this is among the rows of fins
// How much the land climbs across a pixel, km, where the sum can say; below zero it
// cannot. Read off the pixels it is known for blocks of four, and a ledge three pixels
// wide would be a row of dashes
float climbs_ = -1.;
float country(vec3 n, vec3 d, float off, float px) {
  float curl = sure(n * .021), rough = near_(n * .31) * seen(3., px), small = near_(n * .085) * seen(11., px), step_ = seen(3., px), h = 0., u = 0.;
  // (a mask, but one between two heights that are km apart: one step in 256 of it is a step to be seen)
  float on = smoothstep(.862, .87, dot(d, vec3(-.5906, .3156, .7427)) + .035 * curl + .05 * sure(n * .0061));
  vec3 grain_ = vec3(n.x * .45 + n.z * .2, n.y * 1.25 - n.x * .35, n.z * .45) * .0092;
  float b = 0., run = 0.;
  // the slabs, and the one plate the canyons are cut in: hardly any place needs both
  if (on < 1.) {
    b = sure(n * .0052);
    float f = 3.4 * sure(n * .0023) + 1.5 * b + .34 * curl + .09 * sure(n * .074) * seen(13., px) + .02 * rough + 40., k = floor(f);
    u = f - k;
    float wide = clamp(1.4 * fwidth(f), .06, .3), fall = clamp((u - 1. + wide) / wide, 0., 1.), drop = smoothstep(0., 1., fall), foot = foot_(k), bumps = .35 * small + .12 * rough;
    if (drop > 0.) foot = mix(foot, foot_(k + 1.), drop);
    h = foot + 9. * u * (1. - drop) + bumps;
    // (its slope as a sum: what is read off the pixels goes wrong where one slab ends)
    float w = 9. * fwidth(f) * abs(1. - drop - u * 6. * fall * (1. - fall) / wide) + fwidth(bumps);
    float edge = brink(w, 1.8, .1);
    climbs_ = w * mix(1., cliff_(h, 1.8, edge), step_);
    h = mix(h, ledges(h, 1.8, edge), step_);
  }
  if (on > 0.) {
    run = sure(grain_);
    float g = 5. + 3.6 * run + .8 * curl + .3 * small + .12 * rough;
    float w = fwidth(g), edge = brink(w, 1.8, .08), rim = mix(g, ledges(g, 1.8, edge), step_);
    // (where the slabs begin a block of pixels may be half in them, and their slope is anything:
    // twenty times as steep as level is a wall already)
    climbs_ = mix(clamp(climbs_, 0., 20. * px), w * mix(1., cliff_(g, 1.8, edge), step_), on) + abs(rim - h) * (on < 1. ? fwidth(on) : 0.);
    h = mix(h, rim, on);
  }
  // (what the sand is colored by: read once more, roughly, only where the shape did without)
  if (on >= 1.) b = near_(n * .0052);
  if (on <= 0.) run = near_(grain_);
  lands_ = vec2(.5 + .42 * b + .24 * curl, .5 + .45 * run + .3 * small);
  float crowd = near_(n * .0093);
  if (crowd < -.5 && off > 14.) {
    float row = abs(sin(dot(n, vec3(.5, .28, -.33)) + 5. * curl)), fin = smoothstep(-.5, -.6, crowd) * smoothstep(-.1, .25, small);
    fins_ = smoothstep(-.5, -.52, crowd);
    climbs_ = -1.;
    h += mix(.35 * fin * 2.1, ledges(smoothstep(.6, .8, row) * fin * (2.1 + .9 * rough), .9, .3), seen(.4, px));
  }
  float left = max(smoothstep(.02, .06, u) * smoothstep(.34, .2, u) * (1. - on) * smoothstep(-.3, 0., crowd), on * smoothstep(.3, .5, crowd));
  if (left > 0. && off > 9. && px < 6.) {
    vec2 t = tower(n);
    float wide = .8 + 5.2 * t.y * t.y, away = t.x * (1. + .24 * near_(n * .21) + .1 * rough);
    if (away < wide + 4.) climbs_ = -1.;
    if (away < wide + 4.) h += left * (3. + 6. * t.y) * (.2 * smoothstep(wide + 4., wide, away) + .36 * smoothstep(wide + 1.1, wide + .5, away) + .44 * smoothstep(wide + .15, wide - .35, away));
  }
  return h;
}
float hole_ = 0.; // how far this is on the ledges the sea goes down
float sink_(vec3 n, vec2 p, float h, float px) {
  float far = length(p), turned = atan(p.x, p.y) / 6.2831853;
  hole_ = smoothstep(32., 27., far);
  if (far > 88.) return h;
  float r = far * (1. + .07 * sure(n * .05) * smoothstep(12., 40., far));
  if (r < 26.) return mix(-34., ledges(1.5 - 2.6 * ((26. - r) / 1.9 + turned), 2.6, clamp(1.6 * px, .35, .85)), smoothstep(6.4, 7.4, far));
  float arm = 5. * turned + 1.7 * log(r / 26.), bed_ = abs(fract(arm) - .5) * 2.;
  float v = 1.5 + .075 * (r - 26.) - 2.6 * turned * smoothstep(40., 26., r) + .5 * sure(n * .085) * seen(11., px);
  v = mix(v, ledges(v, .9, clamp(.25 * px, .16, .8)), seen(5., px)) - 2.4 * smoothstep(.3, .1, bed_) * smoothstep(26., 30., r) * smoothstep(84., 60., r);
  return mix(v, h, smoothstep(60., 86., far));
}
// where the boat with wheels went, and how high the pan lies
float track(float z) { return 21. * (1. - cos(max(z, 0.) / 34.)); }
const float LOW = -1.;
float pan_(vec3 n, vec2 p, float h, float px) {
  float far = length(p);
  if (far > 130.) return h;
  float r = far + 7. * sure(n * .03) + 2. * sure(n * .13) * seen(7., px), g = .1 * (r - 44.);
  float out_ = r < 44. ? LOW : mix(LOW + mix(g, ledges(g, .45, clamp(.35 * px, .2, .8)), seen(6., px)), h, smoothstep(54., 72., r));
  if (p.y < 0.) return out_;
  return min(out_, LOW + .3 * smoothstep(50., 70., p.y) + 1.6 * max(0., abs(p.x - track(p.y)) - 7.4) + 12. * smoothstep(96., 126., p.y));
}
float side_(float e, float bed) {
  const float quay = HIGH + .12;
  float half_ = (bed + quay) * .5;
  if (e < 1.5) return mix(bed + .6 * smoothstep(-2.5, 0., e), half_, smoothstep(0., 1.15, e));
  if (e < 3.) return mix(half_, quay, smoothstep(1.6, 2.8, e));
  if (e < 6.6) return mix(quay, .6, smoothstep(4.4, 5.6, e));
  if (e < 12.) return mix(.6, 3.2, smoothstep(9.4, 10.8, e));
  return 3.2 + 1.2 * (e - 12.);
}
// 'd' the direction, 'px' the km a pixel covers; 'known' is 0 where the land is a special case that only the mesh has
float laidAt(vec3 d, Reach r, float px, out float known) {
  vec3 q = d * stretch, n = q;
  bool home = abs(stretch - 1280.) < .01;
  float shift = floor(radius * 4.);
  if (!home) n += mod(shift * vec3(1.37, 2.11, .73), 2048.);
  known = 1.;
  // on the lower walls and the floor of a canyon nothing else has a say: no country is as low
  bool deep_ = false;
  float e = 99., bed_ = 0., slot = 1.;
  if (r.off < 60.) {
    bed_ = bed(r.along);
    e = r.off - r.wide + 1.7 * near_(n * .13) + .35 * near_(n * .47) * seen(2., px);
    float clear_ = 0.;
    if (home) {
      // written out one by one: an array looked up by a number is copied whole for every pixel
      ${PLACES.map((p, i) => `if (abs(r.along - ${f(p[3])}) < 34.${i ? '' : ' || r.along < 111.'}) {
        vec3 p = q * ${matrix(p)};
        if (abs(p.z) < ${i ? '60.' : '100.'} && abs(p.x) < 60.) {
          float bay = 1. - smoothstep(7., 17., abs(p.z));
          e = mix(e, abs(p.x) - (${['6.4', '2.8', '5.5 + 15. * bay * step(0., p.x)', '5. + 11. * bay * step(p.x, 0.)', '4.'][i]}), 1. - smoothstep(${f(p[4])}, ${f(p[4] + 8)}, abs(p.z)));
          ${['', 'known = min(1., smoothstep(17., 21., abs(p.z)) + smoothstep(24., 28., abs(p.x)));', 'known = smoothstep(9., 10., length(p.xz - vec2(11., 0.)));', '', 'e = min(e, length(p.xz) - 17.5 + .9 * near_(n * .13));'][i]}
          clear_ = 1. - smoothstep(${f(p[4] + 4)}, ${f(p[4] + 12)}, ${i ? 'abs(p.z)' : 'max(p.z - 66., -p.z)'});
        }
      }`).join('\n      ')}
    }
    if (r.off < 45.) {
      // near enough says whether there is a ravine here at all; only its walls have to be exact
      float to = .14 + .08 * px, off_ = abs(near_(n * .043));
      if (off_ < to + .03) slot = max(smoothstep(.02, to, abs(sure(n * .043))), clear_);
    }
    deep_ = slot >= 1. && side_(e + .7 * px, bed_) < -1.7;
  }
  float h = 9.;
  if (!deep_) h = country(n, d, r.off, px);
  float open_ = h;
  if (home) {
    vec3 a = q * SINK, b = q * PAN;
    if (a.y > 0. && abs(a.x) + abs(a.z) < 124.) h = sink_(n, a.xz, h, px);
    if (b.y > 0. && abs(b.x) + abs(b.z) < 184.) h = pan_(n, b.xz, h, px);
  }
  if (r.off < 60.) {
    if (r.off < 45.) h = min(h, mix(bed_ + 1. + 9. * smoothstep(6., 45., r.off), h, slot));
    // (from afar, the mean of what a pixel covers)
    h = min(h, px < .25 ? side_(e, bed_) : (side_(e - .7 * px, bed_) + side_(e, bed_) + side_(e + .7 * px, bed_)) / 3.);
  }
  if (h != open_) climbs_ = -1.;
  return h;
}`;

/** The height over the datum of what is drawn at 'from', whatever the mesh made of it. */
const height = /* glsl */ `
#ifndef HEIGHT
#define HEIGHT
uniform vec3 eyeAt;
float heightAt(vec3 from) {
  vec3 f = from / unit;
  // the ship's 'up' does for the camera's: they are a km apart at most
  // (as good a thousand km off as at hand, and in no steps there)
  float r = length(anchor + eyeAt), more = 2. * r * dot(eyeUp(), f) + dot(f, f);
  return r - stretch + more / (r + sqrt(max(0., r * r + more)));
}
#endif`;

/** The stone, by its height over the datum: beds 0.9 km thick, cut finer close to. 'span' is the
 *  height a pixel covers, which on a wall seen from afar is much and on the level nearly nothing. */
const strata = /* glsl */ `
#ifndef CANYONS
const float HIGH = -2.5;
#endif
const vec3 BEDS[12] = vec3[](
  vec3(.60, .20, .13), vec3(.93, .80, .60), vec3(.58, .40, .43), vec3(.72, .30, .18), vec3(.83, .47, .31), vec3(.40, .13, .13),
  vec3(.95, .84, .67), vec3(.85, .55, .45), vec3(.68, .23, .15), vec3(.43, .29, .37), vec3(.93, .75, .57), vec3(.49, .15, .12));
vec3 bed_(float i) { return BEDS[int(mod(i, 12.))]; }
vec3 course_(float i) { return mix(vec3(.70, .37, .26), mix(vec3(.52, .21, .15), vec3(.86, .63, .47), hash(i + 3.)), .75); }
// a band's own shade, with its edge as wide as a pixel
float lamina(float x, float w, float salt) { float i = floor(x), f_ = x - i; return mix(hash(i - 1. + salt), hash(i + salt), smoothstep(0., clamp(w, .12, 1.), f_)) - .5; }
vec3 strata(float h, float span) {
  float x = h / .9 + .5, i = floor(x), f = x - i;
  vec3 c = mix(bed_(i - 1.), bed_(i), smoothstep(0., clamp(span * 1.6, .02, .8), f));
  // where the beds are too thin to tell apart, broader courses of them take over
  float thin = seen(.9, span);
  if (thin < 1.) {
    float y = h / 4.2 + .3, n = floor(y);
    c = mix(mix(vec3(.70, .37, .26), mix(course_(n - 1.), course_(n), smoothstep(0., clamp(span * .5, .1, 1.), y - n)), .35 + .65 * seen(5., span)), c, thin);
  }
  // the deep beds are dark: the canyons read as cracks from space
  c *= mix(.42, 1., smoothstep(-9., -2.5, h));
  c *= 1. + .32 * lamina(h * 5.3, span * 8., 7.) * seen(.19, span);
  return c * (1. + .2 * lamina(h * 21., span * 30., 0.) * seen(.05, span));
}`;

export default {
  stays: true,
  air: [0.9, 0.6, 0.58], night: [0.17, 0.125, 0.22], thick: 0.8, leans: true,
  // the first water in is red with all it has picked up; yesterday's, and what comes later, is clear
  murkAt: 'mix(vec3(.34, .12, .07), vec3(.05, .3, .3), max(smoothstep(54., 50., tide), smoothstep(130., 215., tide)))', murky: 0.12,

  // the same sums as redwater_wave in src/worlds/5_redwater.blood
  wave: /* glsl */ `
${net}
const vec2 BREATHS[11] = vec2[](${BREATHS.map((b) => `vec2(${b.map(f).join(', ')})`).join(', ')});
float arrival(float along) {
  int i = 0;
  while (i < 9 && along > BREATHS[i + 1].y) i++;
  vec2 a = BREATHS[i], b = BREATHS[i + 1];
  return a.x + (b.x - a.x) * (along - a.y) / (b.y - a.y);
}
float surge(float x, float since, float bed) {
  if (x < -1.4) return -22.;
  float behind = max(x, 0.), u = (x - .4) / 2.6;
  float body = mix(bed + 4.2, HIGH, 1. - exp(-max(since, 0.) / 7.));
  // (the front itself is effect 1: this starts inside it, lower)
  float crest = 3.4 * exp(-u * u) + .8 * sin(1.25 * x + .6) * exp(-behind / 13.) - 1.8 * exp(-behind * behind * .05);
  return mix(-22., body + crest, smoothstep(3., 5., x));
}
vec3 at_ = vec3(1e9);
float behind_ = -99., since_ = -99.; // km behind the front and seconds after it, where last asked
// the last of yesterday's sea, going down the hole on the other side: the same as rw_drain
float drain(vec3 q, vec3 p) {
  float r = length(p.xz), u = tide / 52., pool = -32.9 + .05 * sin(3. * r - 2. * time) - HIGH;
  if (u > 1.) return pool;
  float turns = 3. * atan(p.x, p.z) + 7. * log(r + 3.) + 2.1 * time;
  return max(pool, -1.5 - 33. * u * sqrt(u) - 5. / (1. + .05 * r * r) * (1. - u) + .3 * sin(turns) * smoothstep(24., 14., r) - HIGH);
}
float wave(vec3 q) {
  vec3 sunk = q * SINK;
  if (sunk.y > stretch * .99976 && abs(stretch - 1280.) < .01) {
    // it goes round, and has long been clear
    here_ = Reach(0., 0., 20., normalize(sunk.z * SINK[0] - sunk.x * SINK[2] + 1e-4));
    behind_ = since_ = 60.;
    at_ = vec3(1e9);
    return drain(q, sunk);
  }
  // neighbours are asked about together: only the first looks at the canyons
  vec3 off = q - at_;
#if defined(WHOLE) && !defined(MESH)
  // (a ball asks for the one spot that \`surface\` has just looked at)
  off = vec3(0.);
#else
  if (dot(off, off) > 1.) { here_ = canyon(normalize(q)); at_ = q; off = vec3(0.); }
#endif
  if (here_.off > 62.) return -22. - HIGH;
  float side = clamp(here_.off / (here_.wide - .6), 0., 1.);
  float along = here_.along + dot(off, here_.down) - 3. * side * side * side;
  // (at the walls it starts farther back, out of sight in the front)
  behind_ = signals[0] - along - 2.5 * side;
  since_ = tide - arrival(along);
  float swell = .09 * sin(dot(q, vec3(.9, .4, -.6)) + 1.1 * time) + .05 * sin(dot(q, vec3(-1.3, 1.7, 1.1)) + 1.7 * time);
  return surge(behind_, since_, bed(here_.along)) + swell - HIGH;
}`,

  surface: /* glsl */ `
${net}
${height}
${strata}
${laid}
// how near a point is to the edge of the plate it is on, for plates about one across
float plates(vec2 p) {
  vec2 c = floor(p);
  float a = 9., b = 9.;
  for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) {
    vec2 i = c + vec2(x, y), o = i + .5 + .42 * (texelFetch(atlas, ivec2(i) & 255, 0).rg * 2. - 1.) - p;
    float d = dot(o, o);
    if (d < a) { b = a; a = d; } else if (d < b) b = d;
  }
  return .5 * (b - a) / max(sqrt(a) + sqrt(b), .1) * 2.;
}
// noise of the stone itself, 0..1, smooth enough to take a slope of
float stone_(vec3 p, float f, float px) { float k = seen(1. / f, px); return k <= 0. ? .5 : mix(.5, px < .004 ? .5 + .5 * sure(p * f) : grain(p * f), k); }
void surface(inout Site s, inout Skin k) {
  Reach r = canyon(s.up);
  here_ = r;
  float px = s.grainy, known, mesh = tiled > .5 ? mix(heightAt(-eye), s.height, smoothstep(60., 120., s.range)) : s.height, h = mesh;
  // near, on a wall, the bands have to lie level on what is drawn; everywhere else the sum knows better than the mesh
  float wall = smoothstep(.93, .75, s.flat_), far_ = smoothstep(9., 22., s.range);
  known = 0.;
  // (close by the mesh is finer than any band, and in the haze nothing is)
  float haze = smoothstep(.97, .9, veil(s.range) * tiled);
  // (but the lines that shine by night go by the sum there too: the mesh takes on its shape bit by bit as one comes near, and on
  // level ground a little of that sent them sweeping over it, or had one open under the ship and spread as a ring. The sum is
  // without the small steps of bare rock: on one of those a line is somewhat beside its place, but it stays there)
  float day_ = dayAt(tiled > .5 ? skyUp : mat3(model) * s.up), still_ = mesh;
  if ((s.range > 5. || day_ < 1.) && haze > 0. && (wall < 1. || far_ > 0.)) {
    vec4 near_by = vec4(lands_, fins_, hole_);
    float fine_ = laidAt(s.up, r, px, known);
    known *= max(1. - wall, far_) * haze;
    still_ = mix(mesh, fine_, known); // (on a wall by what is drawn there too, or they would run up and down it)
    known *= smoothstep(5., 11., s.range);
    h = mix(mesh, fine_, known);
    if (s.range <= 5.) { lands_ = near_by.xy; fins_ = near_by.z; hole_ = near_by.w; climbs_ = -1.; }
  }
  // and its slope, where the mesh is coarser than what the sum shows
  // (taken in space, from the eye: so far from the middle of the world a float is too coarse for it)
  mat3 turn_ = mat3(model);
  vec3 slope = normalize(transpose(turn_) * bumped(normalize(turn_ * s.up), -eye / unit, h));
  // only where a pixel is wider than the texture unit's steps, or the slope would be woven of them
  float lie = smoothstep(.12, .4, px) * (1. - .45 * smoothstep(1., 4., px));
  float climb = known >= 1. && climbs_ >= 0. ? climbs_ : fwidth(h);
  s.flat_ = mix(s.flat_, known >= 1. && climbs_ >= 0. ? inversesqrt(1. + climb * climb / (px * px)) : clamp(dot(slope, s.up), 0., 1.), known * far_ * smoothstep(.04, .15, px));
  // (the skin's own is no use among the fins, which are finer than it is)
  lie = max(lie, fins_ * smoothstep(.3, .6, px));
  // (and on the ledges of the hole two tiles side by side have two ideas of it, where the sum is smooth)
  lie = max(lie, hole_ * smoothstep(.008, .018, px));
  s.n = normalize(mix(s.n, slope, known * far_ * lie));
  wall = smoothstep(.95, .7, s.flat_);
  float span = max(climb, px * .05);

  float two_ = leant(s, k, 2., .03), eight_ = leant(s, k, 8., .02), least_ = leant(s, k, 16., .01), dust = leant(s, k, 64., .003);
  float rough = two_ * .6 + eight_ * .4, grit = px > .06 ? .5 : least_ * .6 + dust * .4;
  vec3 c = strata(h + (rough - .5) * .16, span);
  // sand of all the stones together lies on the level, paler in some countries and redder in others
  float land_ = lands_.x, dust_ = lands_.y;
  vec3 sand = mix(mix(vec3(.60, .22, .14), vec3(.76, .36, .23), dust_), mix(vec3(.80, .42, .27), vec3(.90, .62, .43), dust_), smoothstep(.40, .62, land_));
  float broad = mix(.5, grain(s.q * .06), seen(16., px)), lies = smoothstep(.86, .985, s.flat_);
  // but it is thin, and the edges of the beds show through it as lines that sweep round the hills
  sand *= 1. + (.34 * lamina(h * 2.65, span * 4., 5.) * seen(.38, span) + .3 * lamina(h * 5.3, span * 8., 7.) * seen(.19, span)) * smoothstep(0., .2, px);
  c = mix(c, sand, lies * (.62 + .3 * smoothstep(.4, .7, broad)) * smoothstep(-6., -1., h + 99. * step(60., r.off)));
  if (r.off < 60.) {
    // the tide mark: salt on everything the sea has stood over
    float line = h + (stone_(s.p, 1., px) - .5) * .5;
    float ring = smoothstep(HIGH + .08, HIGH - .05, h) * (.25 * smoothstep(-10., -4., line) + .6 * smoothstep(-4.6, -3., line));
    c = mix(c, vec3(.92, .86, .78), ring * s.wear);
  }
  vec3 far_glow = vec3(0.);
  if (abs(stretch - 1280.) < .01) {
    vec3 a = s.q * SINK, b = s.q * PAN;
    float out_ = length(a.xz), r_ = length(b.xz);
    if (a.y > 0. && out_ < 34.) {
      // salt on every ledge the sea has gone down, and the light of what is left of it below
      float salt = smoothstep(33., 25., out_) * mix(.25, .8, lies) * (.75 + .5 * (broad - .5)) * smoothstep(-31., -8., h);
      float wet = smoothstep(9., 0., h - (HIGH + 1. - 33. * pow(min(tide / 52., 1.), 1.5))) * smoothstep(110., 50., tide) * step(out_, 27.);
      c = mix(mix(c, vec3(.94, .88, .80), salt), c * vec3(.45, .55, .55), wet * .7);
      k.shine = wet * .7 * smoothstep(.93, .99, s.flat_); // on the walls it would only show the facets of the mesh
      far_glow = vec3(.03, .30, .27) * smoothstep(-12., -34., h);
    }
    if (b.y > 0. && r_ < 130.) {
      float pan = smoothstep(.5, .1, h - LOW) * smoothstep(66., 50., r_), night_ = 1. - dayAt(tiled > .5 ? skyUp : mat3(model) * s.up);
      vec2 flat_at = b.xz + 1.1 * (vec2(grain(s.q * .21), grain(s.q * .21 + 31.)) - .5);
      // salt dries into plates, and the brine comes up between them
      float edge = plates(flat_at / 2.6) * 2.6, small_ = px < .06 ? plates(flat_at / .42 + 7.) * .42 : 1., w = px * 1.2;
      float crack = smoothstep(.07 + w, .02, edge) * min(1., .12 / w) * seen(1.2, px), hair = smoothstep(.02 + w, .004, small_) * seen(.2, px);
      vec3 salt = mix(vec3(.93, .87, .82), vec3(.86, .70, .62), .5 * dust_ + .5 * smoothstep(.55, .1, edge) * seen(1.2, px));
      c = mix(c, salt * (.94 + .12 * grit), pan);
      c = mix(c, vec3(.40, .33, .32), pan * max(crack * .8, hair * .5));
      // the two ruts of the boat that came this way
      float along = b.z, off_ = abs(abs(b.x - track(along)) - 4.) * inversesqrt(1. + .38 * pow(sin(along / 34.), 2.));
      float rut = smoothstep(.5 + w, .28, off_) * smoothstep(-6., -4., along) * smoothstep(122., 100., along) * min(1., .8 / w);
      c = mix(c, vec3(.16, .22, .24), rut * .85);
      k.shine = max(k.shine, rut * .8);
      float runs = .35 + .65 * smoothstep(.75, 1., sin(along * .16 + time * 2.1) * .5 + .5);
      far_glow += (vec3(.10, .62, .56) * crack * pan * (.25 + .5 * smoothstep(50., 8., r_)) + vec3(.22, 1., .86) * rut * runs) * night_ + vec3(.13, .15, .19) * pan * night_;
    }
  }
  // from high up the gullies are finer than a pixel, and what is left of them is thorns:
  // there a canyon is one dark line, as wide as it is
  float above = smoothstep(1.2, 3.2, px);
  if (above > 0. && r.off < 40.) {
    float w = max(r.wide * 1.2, px), near_ = smoothstep(w * 5. + px * 2., w * 2., r.off);
    s.n = normalize(mix(s.n, s.up, near_ * above));
    c = mix(c, mix(sand, vec3(.27, .11, .10), smoothstep(w * 2.1, w * .8, r.off) * .94), near_ * above);
  }
  k.color = c * (.8 + .4 * grit);
  k.glow = k.color * vec3(.0, .02, .05) * day_ + far_glow; // the shade is cool
  // at night the shells of old shorelines shine: thin level lines, right round the world
  // (as wide on a flat as on a wall: so much along the ground, not so much of height)
  float thick = max(.03, span * 1.1), x = still_ / 1.8 + .42, line = abs(fract(x) - .5) * 1.8 / max(.035, sqrt(1. - s.flat_ * s.flat_)), wide = max(.07, px * 1.3);
  float shore = smoothstep(wide, wide * .4, line) * min(1., .5 / span) * seen(.7, span) * step(.45, hash(floor(x) + 11.)) * smoothstep(4., 1.5, px);
  float tide_ = smoothstep(thick * 1.4, 0., abs(still_ - HIGH - .02)) * s.wear * min(1., .3 / thick);
  k.glow += (vec3(.16, .85, .78) * shore * .9 + vec3(.35, 1., .85) * tide_) * (1. - day_) * (.55 + .45 * sin(time * .7 + s.q.x * .13 + s.q.z * .17));
}`,

  flood: /* glsl */ `
${height}
vec4 flood(in Site s, vec3 n, vec3 ray, float deep) {
  float day = dayAt(skyUp);
  float x = behind_, face = smoothstep(.95, .6, dot(s.n, s.up)) * tiled;
  vec3 p = tiled > .5 ? transpose(mat3(model)) * ray * s.range + eyeAt : s.p;
  // across the canyon, down the face, and along: falling water is drawn out
  vec3 down = normalize(here_.down), right = normalize(cross(s.up, down));
  vec3 f = vec3(dot(p, right), dot(p, s.up), dot(p, down));
  float a = grain(p * 4. + vec3(0., time * .9, 0.)), b = grain(p * 9. - vec3(time * 1.1, 0., time * .4));
  vec3 m = normalize(n + (vec3(a, b, a * b * 2.) - .5) * .2 * (1. - smoothstep(8., 60., s.range)));
  // the first water is red with everything it has picked up; it clears behind
  float clear_ = smoothstep(6., 34., since_);
  vec3 silt = mix(vec3(.36, .13, .08), vec3(.52, .25, .15), a * .6 + .4 * b), jade = mix(vec3(.02, .3, .32), vec3(.05, .46, .43), a * .6 + .4 * exp(-deep * .5));
  vec3 color = mix(mix(silt, vec3(.3, .33, .22), smoothstep(0., .5, clear_)), jade, smoothstep(.35, 1., clear_)) * (.12 + .95 * day);
  color *= mix(1., .55 + .45 * smoothstep(bed(here_.along), bed(here_.along) + 7., heightAt(ray * s.range * unit)), face);
  vec3 up = reflect(ray, m);
  float fresnel = .03 + .97 * pow(1. - max(0., -dot(ray, m)), 5.);
  color = mix(color, horizon(up), clamp(fresnel, 0., 1.) * .8 * (1. - face));
  color += sunColor(1.) * (pow(max(0., dot(up, sun)), 160.) * 1.6 + pow(max(0., dot(up, sun)), 20.) * .12) * day;
  // foam: marbled on the flat, in falling strings on the face, a line at the walls
  // the current draws it out along the canyon
  vec3 g = vec3(f.x, 0., f.z * .3 + time * .25);
  float lace = abs(grain(g * 2.1 + 1.5 * grain(g * .8)) - .5) + .35 * abs(grain(g * 6.3 + 9.) - .5);
  float flat_foam = smoothstep(.13, .0, lace) * smoothstep(.35, .7, grain(g * .55 + 3.)) * (.35 + .65 * b) * seen(.4, s.grainy);
  float wave_ = 1.1 * grain(vec3(f.x * .7, f.y * .35 + time * .5, 3.));
  float strings = grain(vec3(f.x * 3.1 + wave_, f.y * .42 + time * 1.3, f.z * .4)) * .4 + grain(vec3(f.x * 8. + wave_ * 2., f.y * .9 + time * 2.2, f.z)) * .35 * seen(.12, s.grainy)
    + grain(vec3(f.x * 19., f.y * 2.4 + time * 4., f.z * 2.)) * .25 * seen(.05, s.grainy) + .12;
  float heap = grain(vec3(f.x * .8, f.y * .5 + time * .7, f.z * .4 + 3.));
  float foam = mix(flat_foam * exp(-max(0., since_) / 11.) * .8 + .55 * smoothstep(6., 0., x) * (.4 + .6 * strings), smoothstep(.42, .86, strings * .75 + heap * .42) * .92, face);
  if (here_.wide > 19.) {
    // what goes down the hole goes round it first, in arms that wind in to the middle
    vec3 o = s.up * stretch * SINK;
    float r = length(o.xz), arm = 3. * atan(o.x, o.z) + 7. * log(r + 3.) + 2.1 * time;
    foam = smoothstep(.2, 1., sin(arm) + .9 * (a - .5) + .5 * (b - .5)) * smoothstep(23., 9., r) * .75 * step(tide, 52.) + .5 * smoothstep(3.6, 1.2, r) * step(tide, 52.);
    color *= mix(1., .5, smoothstep(9., 1., r) * step(tide, 52.));
    if (tide > 52.) color += vec3(.02, .22, .20) * (.6 + .4 * sin(r * 2. - time));
  }
  foam = max(foam, smoothstep(.55, 0., deep + .3 * (a - .5)) * .8 * seen(.6, s.grainy));
  color = mix(color, mix(vec3(1., .86, .78), vec3(.96, .98, .95), clear_) * (.14 + .95 * day), clamp(foam, 0., 1.) * mix(.9, .8, face));
  return vec4(color, clamp(1. - exp(-deep * mix(3., .9, clear_)) + fresnel + foam, smoothstep(20., 120., s.range), 1.));
}`,

  // rain follows the flood along the canyons; elsewhere, thin high dust
  clouds: /* glsl */ `
${net}
float cover(vec3 q) {
  // it only rains behind the flood
  Reach r = Reach(0., 999., 1., vec3(0.));
  if (signals[0] > 10.) r = canyon(normalize(q));
  float behind = signals[0] - r.along;
  vec3 p = q + vec3(time * .22, 0., -time * .16);
  float storm = smoothstep(10., 60., behind) * smoothstep(58., 14., r.off) * step(r.off, 62.);
  float dust = drift_(vec3(p.x * .3, p.y * 1.6, p.z * .3) + 60. * grain(p * .005), .011), rain = 0.;
  if (storm > 0.) rain = smoothstep(.62 - .34 * storm, .9 - .2 * storm, drift_(p + 16. * grain(p * .02), .05)) * storm * .5;
  return clamp(max(rain, .5 * smoothstep(.6, .8, dust)), 0., 1.);
}`,

  // the dust in the air lies in beds too
  heaven: /* glsl */ `
vec3 heaven(vec3 ray, vec3 up, float day) {
  float h = max(0., dot(up, ray));
  vec3 noon = mix(vec3(.72, .46, .48), vec3(.21, .2, .36), smoothstep(.03, .55, h));
  vec3 night_ = mix(vec3(.2, .1, .17), vec3(.02, .022, .07), smoothstep(0., .5, h));
  float beds = .5 + .5 * sin(h * 62. + 2.4 * grain(ray * 3. + 5.)) * smoothstep(.34, .02, h);
  noon *= .95 + .1 * beds;
  return mix(horizon(ray), mix(night_, noon, day), smoothstep(0., .22, h));
}`,

  scenery: /* glsl */ `
${height}
${strata}
uniform float params[16];
void scenery(vec3 from, inout vec3 color, inout float glow) {
  vec3 q = spot;
  float h = heightAt(from), grainy = max(length(dFdx(from)), length(dFdy(from))) / unit;
  // paint without green is stone, in the beds of its height
  if (color.g < .004) {
    color = strata(h + .3 * (grain(q * .6) - .5) + .1 * (grain(q * 3.) - .5), grainy) * color.r * 1.45;
    // rough up close
    float far_ = seen(.25, grainy);
    if (far_ > 0.) color *= 1. + far_ * (.34 * (grain(q * 4.) - .5) + .30 * (grain(q * 11.) - .5) * seen(.09, grainy) + .26 * (grain(q * 34.) - .5) * seen(.03, grainy) + .22 * (grain(q * 110.) - .5) * seen(.009, grainy));
  }
  // salt on all that has stood in the sea
  float ring = smoothstep(HIGH + .06, HIGH - .04, h) * (.2 + .5 * smoothstep(-4.6, -3., h));
  if (glow < .01 && color.g < color.r * 1.05) color = mix(color, vec3(.88, .83, .76), ring);
  // lights that wait for the flood: which place's, in tens
  if (glow > 9.5) {
    // (each at a moment of its own: by noise that is smooth, for the borders of cells would cut windows in two)
    // one after another along the track of the boat with wheels, toward it
    if (glow > 89.) glow = 10. * 9. + (glow - 90.) * (.4 + 1.6 * smoothstep(.75, 1., sin(q.z * .16 + time * 2.1) * .5 + .5));
    float place = floor(glow / 10.), own = smoothstep(.2, .8, grain(vec3(q.x, q.y * .4, q.z) * .8));
    float lit_ = place > 8.5 ? 1. : place > 7.5 ? params[1] : smoothstep(0., 1.2, tide - signals[int(place)] - 1. - 7. * own);
    glow = (glow - place * 10.) * lit_;
    // a dry bowl is clay, a dark window is dark
    color = mix(color.b > color.r ? vec3(.3, .13, .1) : color * vec3(.3, .24, .26), color, lit_);
  }
  // caught water: the sky in it, and drops falling
  if (glow > .2 && color.b > color.r * 2.) {
    float ripple = grain(vec3(q.xz * 2.2, q.y) + vec3(0., 0., time * .5)) * .6 + grain(q * 7. + vec3(0., time * 1.1, 0.)) * .4;
    color = mix(vec3(.05, .3, .36), vec3(.45, .72, .72), smoothstep(.35, .75, ripple));
    glow *= .5;
  }
  glow *= .92 + .08 * sin(time * 2.3 + q.x * 5. + q.z * 3.);
}`,

  motes: {
    count: 500, size: 0.0036, drift: [0.3, 0.02, -0.2],
    glsl: 'vec4 mote(float id, float day) { return vec4(vec3(1., .7, .5) * (.2 + .8 * day), .3 * step(.4, id)); }',
  },

  effects: [
    { // 1: the front of the flood, marched: a rolling face with a lip, and the spray and dust before it
      soft: true, reach: ([wide, top, floor]) => Math.hypot(wide + 26, Math.max(Math.abs(top + 8), Math.abs(floor - 2)), 22),
      vary: 'hull = at;',
      vertex: /* glsl */ `
out vec3 hull;
// params: half the width of the floor, the height of the crest, the floor, how the canyon bends
vec3 shaped(vec3 p) {
  vec3 c = p / max(max(abs(p.x), abs(p.y)), abs(p.z));
  return vec3(c.x * (params[0] + 26.), mix(params[2] - 2., params[1] + 8., .5 + .5 * c.y), -5. + 17. * c.z);
}`,
      fragment: /* glsl */ `
in vec3 hull;
float lump(vec3 p) { return 1. - abs(2. * grain(p) - 1.); }
// how far 'p' is outside the water, km. The horns of the horseshoe run on along the walls
float outside(vec3 p, out float in_, out float up_) {
  float side = min(1., abs(p.x - params[3] * p.z * p.z) / (params[0] - .6)), k = 9. * side * side / params[0];
  in_ = (p.z + 3. * side * side * side) / sqrt(1. + k * k);
  up_ = clamp((p.y - params[2]) / (params[1] - params[2]), 0., 1.3);
  // hollow in the middle, thrown forward at the top
  float face = .8 + 1.7 * sin(min(up_, 1.) * 3.1416) - 1.5 * smoothstep(.7, 1.05, up_) - in_;
  float back = max(0., in_), top = p.y - (params[1] + .5 - 3. * (1. - exp(-back * back * .05)) - .2 * back);
  float h = clamp(.5 + .5 * (face - top) / 1.1, 0., 1.);
  return mix(top, face, h) + 1.1 * h * (1. - h);
}
void main() {
  vec3 from = transpose(mat3(model)) * -model[3].xyz / (unit * unit), ray = normalize(hull - from);
  // the box it is in, a little smaller than the hull. From between the two there is no near
  // side of the hull to be seen: whoever is in the hull looks at the far one
  vec3 lo = vec3(-params[0] - 24., params[2] - 1., -18.), hi = vec3(params[0] + 24., params[1] + 7., 11.);
  bool inside = all(greaterThan(from, lo - vec3(2., 1., 4.))) && all(lessThan(from, hi + vec3(2., 1., 1.)));
  if (inside == gl_FrontFacing) discard;
  vec3 a = (lo - from) / ray, b = (hi - from) / ray, c = min(a, b), d = max(a, b);
  float t = max(0., max(max(c.x, c.y), c.z)), far = min(min(min(d.x, d.y), d.z), room());
  if (far <= t) discard;
  float day = dayAt(skyUp), left = 1., px = t * fwidth(ray.y) + .002;
  vec3 light = normalize(transpose(mat3(model)) * sun), sum = vec3(0.);
  // from inside it one sees a little way
  float a_, b_, blind = smoothstep(1.2, .2, outside(from, a_, b_));
  t += .15 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
  // far off it is a few pixels high
  int steps = px > .06 ? 18 : px > .025 ? 26 : 38;
  for (int i = 0; i < steps && t < far && left > .03; i++) {
    vec3 p = from + ray * t;
    float in_, up_, o = outside(p, in_, up_);
    if (o > 5.) { t += o * .6; continue; }
    // it turns over as it comes: up the face and out over the lip
    vec3 roll = vec3(p.x * .42, p.y * .42 - time * 1.1, in_ * .42 + time * .35);
    float big = lump(roll), mid = lump(roll * 2.3 + 7.), small_;
    vec3 fine_ = roll * 4.4 - vec3(0., time * .8, 0.);
    small_ = px > .06 ? .5 : .56 * grain(fine_) + .29 * grain(fine_ * 2.07 + 13.) + .15 * grain(fine_ * 4.21);
    o += 1.75 - 1.7 * big - .9 * mid * seen(1.2, px) - .7 * small_;
    float step_ = max(o * .6, .18 + t * .008);
    if (o < .12) {
      // water: red in the hollows, foam on whatever stands out, bright where the sun comes over the lip
      float edge_ = smoothstep(.62, 1., up_) * smoothstep(3., .5, in_) + .8 * smoothstep(.25, .0, up_);
      float foam = smoothstep(.76, 1.2, .42 * big + .40 * mid + .42 * small_ + .3 * edge_ - .16 * smoothstep(1.5, 5., in_));
      float open_ = .42 + .58 * smoothstep(.1, .75, .55 * big + .45 * mid) * (.6 + .4 * up_);
      float lit_ = clamp(.5 + .5 * dot(light, normalize(vec3(0., .55, -1.))), 0., 1.);
      vec3 water = mix(vec3(.30, .10, .06), vec3(.74, .36, .22), .5 * big + .5 * small_) + vec3(.5, .22, .1) * smoothstep(.75, 1.1, up_) * pow(max(0., dot(ray, light)), 3.);
      vec3 col = mix(water, vec3(1., .88, .80), foam * .85) * (.13 * open_ + day * open_ * (.38 + .5 * lit_));
      float thick = smoothstep(.12, -.35, o) * mix(1., smoothstep(0., 3.5, t), blind);
      sum += left * thick * mix(col, horizon(ray.x * model[0].xyz / unit + ray.y * model[1].xyz / unit + ray.z * model[2].xyz / unit), veil(t));
      left *= 1. - thick;
    } else {
      // spray: thick round the foot and over the lip, and red dust that runs on ahead of it
      float low = exp(-max(0., p.y - params[2]) * .55), torn = smoothstep(.45, .85, small_ * .75 + big * .4);
      float spray = exp(-o * 2.1) * (.10 + .8 * low * low + .45 * smoothstep(.8, 1.05, up_) * smoothstep(1.5, .9, up_)) * torn;
      float dust = low * low * smoothstep(-15., -4., in_) * smoothstep(.35, .8, small_) * .05;
      float k = 1. - exp(-(spray * .95 + dust) * min(step_, far - t) * smoothstep(-.5, 3., t));
      vec3 col = mix(vec3(.80, .50, .38), vec3(1., .90, .84), spray / (spray + dust + .001)) * (.13 + .92 * day);
      sum += left * k * col;
      left *= 1. - k;
    }
    t += step_;
  }
  float cover = 1. - left;
  if (cover < .01) discard;
  pixel = vec4(sum / cover, cover * smoothstep(150., 100., altitude / unit));
}`,
    },
    { // 2: the breath of the ground: air and dust, then water, driven up a shaft by the sea below
      vary: 'uv = position.xy;',
      vertex: /* glsl */ `
out vec2 uv;
// params: how hard it blows, how high, how wide, how much of it is water, a number of its own
vec3 shaped(vec3 p) {
  vec3 to = transpose(mat3(model)) * -model[3].xyz;
  vec2 across = normalize(vec2(to.z, -to.x) + 1e-6);
  float h = p.y, rise = 1. - pow(1. - h, 2.2), wide = params[2] * (.34 + 2.3 * h * h + .5 * smoothstep(.6, 1., h));
  float lean = params[1] * .10 * h * h;
  return vec3(across.x * (p.x * 2. - 1.) * wide + lean, -.4 + rise * params[1] * params[0], across.y * (p.x * 2. - 1.) * wide + lean * .6);
}`,
      fragment: /* glsl */ `
in vec2 uv;
void main() {
  writeDepth();
  float x = uv.x * 2. - 1., h = uv.y, own = params[4] * 40., range = length(eye) / unit;
  // it goes up fast and thin, and rolls over at the top (at one pace all the way: what slid past itself would be torn to threads in a minute)
  float up_ = (1. - pow(1. - h, 2.2)) * params[1] / params[2] * .62;
  vec3 p = vec3(x * (1.1 + 1.6 * h) + own, up_ - time * .7, own + time * .12);
  float puff = mist(p * 1.5 + .9 * grain(p * .9 + 3.)), jet = grain(vec3(x * 5. + own, up_ * .7 - time * 2.2, own)) * smoothstep(.55, .1, h);
  float edge = 1. - smoothstep(.25, 1., abs(x) + .55 * (.5 - puff));
  float body = edge * smoothstep(.22 + .3 * h, .62 + .2 * h, puff + .35 * jet) * smoothstep(1., .55, h) * smoothstep(0., .03, h);
  float day = dayAt(skyUp);
  vec3 right = normalize(cross(skyUp, -eye));
  float side = .5 + .5 * clamp(dot(right, sun) * x * 1.6 + dot(skyUp, sun) * .4, -1., 1.);
  vec3 color = mix(mix(vec3(.55, .24, .16), vec3(.88, .56, .42), puff), mix(vec3(.72, .62, .60), vec3(1., .97, .94), puff), params[3]);
  color *= .16 + day * (.42 + .62 * side) + .05;
  pixel = vec4(sink(mix(color, horizon(-normalize(eye)), veil(range)), range), body * .93 * smoothstep(0., .25, params[0]) * smoothstep(.6, 4., range));
}`,
    },
    { // 3: the water round a ship that is under the flood: silt, bubbles, light from above (params: how hard it is rolled, how red the water is)
      soft: true,
      vary: '',
      vertex: 'vec3 shaped(vec3 p) { return p; }',
      fragment: /* glsl */ `
void main() {
  if (gl_FrontFacing == (dot(eye, eye) > model[0].x * model[0].x + model[0].y * model[0].y + model[0].z * model[0].z)) discard;
  vec3 ray = -normalize(eye), dir = transpose(mat3(model)) * ray / length(model[0].xyz);
  float far = room(), day = dayAt(skyUp), up = dot(ray, skyUp), roll = params[0];
  // rolled over, everything in the water goes round the ship
  float a = time * 2.4 * roll;
  dir.yz = mat2(cos(a), -sin(a), sin(a), cos(a)) * dir.yz;
  vec3 silt = mix(vec3(.17, .05, .03), vec3(.60, .25, .14), .5 + .5 * up) * (.1 + .9 * day);
  float left = 1., d = .22;
  vec3 sum = vec3(0.);
  for (int i = 0; i < 7 && d < far; i++, d *= 1.62) {
    vec3 p = dir * d + vec3(0., -time * .25, time * (.3 + 2. * roll));
    // bubbles are streaks when it is rolled, and rise when it is not
    float cloud_ = mist(p * 1.7 / (.5 + d * .5) + float(i) * 5.);
    float froth = smoothstep(.60, .86, grain(vec3(dir.xy * 34. / (1. + .4 * float(i)), dir.z * 9. - time * (1. + 3. * roll) + float(i) * 9.))) * smoothstep(.45, .7, cloud_);
    float k = (1. - exp(-d * .62 * (.35 + 1.1 * cloud_) * params[1])) * smoothstep(0., .3, far - d);
    vec3 col = silt * (.7 + .8 * cloud_);
    sum += left * k * col;
    left *= 1. - k;
    float bubble = froth * (.10 + .75 * roll) * smoothstep(0., .4, far - d);
    sum += left * bubble * vec3(1., .82, .74) * (.14 + .86 * day);
    left *= 1. - bubble;
  }
  // the day comes down through it in shafts
  vec3 across = ray - sun * dot(ray, sun);
  float shaft = smoothstep(.45, .85, grain(across * 9. + vec3(time * .1))) * pow(max(0., .5 + .5 * dot(ray, sun)), 3.) * day * .22 * (1. - roll * .6);
  sum += left * shaft * mix(vec3(.5, .9, .85), vec3(1., .6, .4), params[1]);
  left *= 1. - shaft * .7;
  float cover = 1. - left;
  pixel = vec4(sum / max(cover, .001), cover);
}`,
    },
    { // 4: streaks in the wind that carries the ship (params: how strong, 0), or of rain (1)
      vary: 'uv = position.xy;',
      vertex: /* glsl */ `
out vec2 uv;
vec3 shaped(vec3 p) {
  float a = p.x * 6.28318, r = (1.1 + .5 * sin(a * 3. + 1.)) * mix(1., 1.25, params[1]);
  return vec3(cos(a) * r * 1.3, sin(a) * r * mix(.8, 1.3, params[1]) + .15 * (1. - params[1]), mix(3. - p.y * 11., 3. - p.y * 5., params[1]));
}`,
      fragment: /* glsl */ `
in vec2 uv;
void main() {
  writeDepth();
  float a = uv.x * 6.28318, day = dayAt(skyUp);
  if (params[1] > .5) {
    float drop_ = grain(vec3(cos(a) * 63., sin(a) * 63., uv.y * 6. - time * 4.4)) * .6 + grain(vec3(cos(a) * 117., sin(a) * 117., uv.y * 11. - time * 7.)) * .4;
    pixel = vec4(vec3(.82, .86, .9) * (.25 + .75 * day), params[0] * .4 * smoothstep(.6, .82, drop_) * smoothstep(0., .3, uv.y) * smoothstep(1., .7, uv.y));
    return;
  }
  float line = grain(vec3(cos(a) * 17., sin(a) * 17., uv.y * 2.2 + time * 2.6)), long_ = grain(vec3(cos(a) * 5., sin(a) * 5., uv.y * 1.2 + time * 1.7));
  pixel = vec4(vec3(1., .84, .74) * (.25 + .8 * day), params[0] * .5 * smoothstep(.62, .86, line) * smoothstep(.35, .7, long_) * smoothstep(0., .35, uv.y) * smoothstep(1., .6, uv.y));
}`,
    },
    { // 5: a waterfall off the bench, once it rains
      vary: 'uv = position.xy;',
      vertex: /* glsl */ `
out vec2 uv;
vec3 shaped(vec3 p) {
  float v = p.y, wide = .5 + .35 * roll(floatBitsToUint(params[3]));
  return vec3((p.x - .5) * wide * (1. + .7 * v), 3.15 * (1. - v * v) + .05, -1.1 + 1.9 * sqrt(v) + .06 * sin(p.x * 9. + v * 5.));
}`,
      fragment: /* glsl */ `
in vec2 uv;
void main() {
  writeDepth();
  float s = grain(vec3(uv.x * 9., uv.y * 3. - time * 1.5, params[3])) * .5 + grain(vec3(uv.x * 21., uv.y * 6. - time * 2.7, params[3])) * .5;
  float day = dayAt(skyUp), range = length(eye) / unit;
  float edge = smoothstep(0., .25, uv.x) * smoothstep(1., .75, uv.x);
  vec3 color = mix(vec3(.75, .62, .56), vec3(1., .98, .95), s) * (.16 + .9 * day);
  pixel = vec4(sink(mix(color, horizon(-normalize(eye)), veil(range)), range), params[2] * smoothstep(.25, .7, s + .35 * uv.y) * edge * smoothstep(params[2] + .02, params[2] - .1, uv.y) * .92);
}`,
    },
    { // 6: the sea they painted, all round the hall; its waterline is at y = 0
      vary: 'wall = at;',
      vertex: /* glsl */ `
out vec3 wall;
vec3 shaped(vec3 p) {
  float a = p.x * 6.28318, v = p.y;
  // a wall, and over it a dome
  float r = 7.35, y = mix(-6.7, 4.6, min(1., v / .62));
  if (v > .62) { float k = (v - .62) / .38 * 1.5708; r *= cos(k); y += 3.4 * sin(k); }
  return vec3(sin(a) * r, y, cos(a) * r);
}`,
      fragment: /* glsl */ `
in vec3 wall;
float seg(float x, float w) { return 1. - smoothstep(w * .6, w, abs(x)); }
void main() {
  writeDepth();
  float a = atan(wall.x, wall.z), y = wall.y, r = length(wall.xz), far = length(eye) / unit;
  if (abs(a) < .43 && y < 1.6) discard; // the door
  float x = a * 7.35, soft = far * .004 + .01;
  vec3 c;
  if (y < 0.) {
    // down in it: bands of blue, each with a scalloped edge, and what swims there
    float band = -y * 1.05 + .16 * abs(sin(x * 2.1 + floor(-y) * 1.7)), i = floor(band);
    c = mix(vec3(.16, .56, .56), vec3(.05, .16, .3), clamp(i / 6., 0., 1.));
    c = mix(c, vec3(.86, .82, .66), smoothstep(.12, .04, fract(band)) * .5);
    // fish in shoals, all the way round
    vec2 g = vec2(x * .9 + sin(floor(y * 1.3) * 5.) * 3., y * 1.3), cell = floor(g), f = fract(g) - .5;
    float id = hash(cell.x * 7. + cell.y * 31.), turn = id > .5 ? 1. : -1.;
    if (id > .42 && y < -.8) {
      f.x *= turn;
      float body = length(f * vec2(1., 2.6) - vec2(.04, 0.)) - .24, tail = max(abs(f.y) - (-.18 - f.x) * .9, -.42 - f.x);
      float fish = max(1. - smoothstep(0., .03 + soft, body), (1. - smoothstep(0., .03 + soft, tail)) * step(f.x, -.16));
      vec3 coat = id > .8 ? vec3(.86, .4, .24) : id > .6 ? vec3(.92, .72, .36) : vec3(.9, .86, .74);
      c = mix(c, coat * (.75 + .25 * step(.5, fract(f.x * 9.))), fish);
      c = mix(c, vec3(.1, .08, .12), 1. - smoothstep(.02, .035 + soft, length(f - vec2(.17, .02))));
    }
    // one whale, opposite the door
    vec2 w = vec2(abs(a) > 1.5 ? (3.14159 - abs(a)) * 7.35 * sign(a) : 99., y + 3.6);
    float whale = length(w * vec2(.36, 1.) + vec2(0., .1 * w.x * w.x * .1)) - 1.05;
    float fluke = max(abs(w.y - .5 - (w.x - 3.) * .25) - (w.x - 2.5) * .5, abs(w.x - 3.2) - .7);
    float all = min(whale, w.x > 2.4 ? fluke : 9.);
    c = mix(c, vec3(.9, .85, .72), 1. - smoothstep(.0, .05 + soft, all));
    c = mix(c, vec3(.12, .26, .38), 1. - smoothstep(-.12, -.07 + soft, all));
    c = mix(c, vec3(.9, .85, .72), seg(fract(w.y * 5.) - .5, .16) * step(all, -.14) * step(w.y, -.25));
    c = mix(c, vec3(.95, .85, .5), 1. - smoothstep(.07, .09 + soft, length(w - vec2(-1.9, .1))));
  } else {
    // the sky over it: dusk at the line, night at the top, a sun, gulls, stars
    float up = clamp(y / 7., 0., 1.);
    c = mix(vec3(.93, .74, .5), mix(vec3(.78, .38, .3), vec3(.13, .14, .3), smoothstep(.3, .75, up)), smoothstep(.02, .35, up));
    float to = length(vec2((3.14159 - abs(a)) * 7.35, y - .0));
    float rays = step(.5, fract(atan(y, (3.14159 - abs(a)) * 7.35 * sign(a)) * 6.));
    c = mix(c, vec3(.97, .86, .6), (1. - smoothstep(1.7, 1.73 + soft, to)) + .22 * rays * smoothstep(5., 1.8, to) * step(1.7, to));
    c = mix(c, vec3(.88, .45, .24), 1. - smoothstep(1.45, 1.48 + soft, to));
    vec2 g = vec2(x * .8, y * 1.1), cell = floor(g), f = fract(g) - .5;
    float id = hash(cell.x * 13. + cell.y * 57.);
    if (y < 3.6 && id > .8) c = mix(c, vec3(.96, .93, .84), seg(f.y - .16 * abs(sin(f.x * 7.)) + .1, .05 + soft) * step(abs(f.x), .42));
    if (y > 3.4) {
      // eight-pointed, on rings that thin out toward the top
      float ring = floor(y * 1.9), count = max(5., floor(r * 4.5));
      vec2 s = vec2(a / 6.28318 * count + hash(ring), y * 1.9), n_ = floor(s);
      float k = hash(n_.x + 91. * ring);
      vec2 o = (fract(s) - .5 - .5 * (vec2(hash(k * 31.), hash(k * 57.)) - .5)) * vec2(6.28318 * r / count, .53);
      float ray_ = min(abs(o.x) + 5. * abs(o.y), abs(o.y) + 5. * abs(o.x)), dot_ = length(o) * 2.2;
      c = mix(c, vec3(1., .94, .74), step(.3, k) * (1. - smoothstep(0., .03 + soft, min(ray_, dot_) - .16 * (.4 + k))));
    }
    // boats on the line
    float n = x * .22, b = (fract(n) - .5) / .22, k = hash(floor(n) + 3.);
    if (k > .35) {
      float hull = max(abs(b) - .75 - y * .5, y - .3), sail = max(-b - .1 - .0, max(b - .55 * (1.5 - y), .4 - y)), sail2 = max(b + .16, max(-b - .5 * (1.35 - y), .4 - y));
      c = mix(c, vec3(.36, .13, .14), 1. - smoothstep(0., .03 + soft, hull));
      c = mix(c, k > .65 ? vec3(.93, .88, .76) : vec3(.18, .5, .5), 1. - smoothstep(0., .03 + soft, min(sail, sail2)));
    }
  }
  // the line itself, in white
  c = mix(c, vec3(.95, .92, .82), seg(y - .05 * sin(x * 3.), .07 + soft));
  // old plaster: worn, cracked, gone in places
  vec3 p = wall * 1.3;
  float worn = grain(p) * .6 + grain(p * 2.7) * .4;
  c = mix(c, vec3(.62, .4, .32), smoothstep(.7, .78, worn) * .8);
  c *= .8 + .3 * grain(p * 7.);
  c *= 1. - .22 * seg(grain(p * .9 + 7.) - .5, .006 + soft * .12) * smoothstep(.5, .62, grain(p * .35 + 2.));
  // lit from the ring of lamps at the line, and from the door once it is open
  float lamps = .36 + .6 * exp(-abs(y) * .5) * (.8 + .2 * sin(x * 3.4)), open_ = smoothstep(190., 192., tide) * dayAt(skyUp);
  c *= vec3(1., .86, .68) * lamps + vec3(.6, .52, .5) * open_ * (.15 + .4 * smoothstep(1., -1., cos(a)));
  float range = length(eye) / unit;
  pixel = vec4(sink(c, range), 1.);
}`,
    },
  ],
};
