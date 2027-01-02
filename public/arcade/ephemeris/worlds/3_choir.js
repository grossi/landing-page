// The Blue Choir. What each part means: web/shaders/world.js.

// The gem: the same numbers as in src/worlds/3_choir.blood.
// The root of each fan of blades, then the way it opens.
const FANS = [[-.03659, .70593, .70733], [-.9944, -.09595, .04432], [.00682, .79489, .60672], [-.72164, .42392, -.54729], [.01921, .60693, .79452], [-.49668, -.68389, .53443], [-.57929, .78571, -.21697], [-.73333, -.38615, .55956], [.71041, .64286, -.28644], [-.68647, .54323, -.48338], [-.27221, .35714, -.8935], [.60693, .78429, .12858], [.84106, .21429, .49669], [.51616, -.59265, -.61834], [-.97591, .07143, .20616], [.20375, .63628, .74406], [.58035, -.07143, -.81123], [-.5665, -.75104, -.33914], [.11756, -.21429, .96967], [.71193, .69894, .06815], [-.70925, -.35714, -.6078], [.10387, -.9057, .41099], [.86555, -.5, -.02867], [.43431, .72087, .54011], [-.54738, -.64286, .53583], [-.73398, .06117, -.67641], [.03365, -.78571, -.61767], [-.66303, -.47999, .57446], [.23545, -.92857, .28691], [-.96484, -.18786, .18381]];
// The cuts of its likes, by their form, 1 to 3: the axes of each gem, its facets, and its fans as above. The same numbers as
// GEMS, CUTS and CUT_FANS there.
const CUTS = [
  {
    gem: [[-0.381404, -0.034298, 0.923772], [-0.059616, -0.996319, -0.061606], [0.922484, -0.078568, 0.377956]],
    facets: [[0.0, 0.661547, 1.070405], [0.661547, 1.070405, 0.0], [1.070405, 0.0, 0.661547]],
    fans: [[-0.012256, 0.695807, 0.718124], [-0.984722, -0.174035, -0.005865], [0.04104, 0.801881, 0.596073], [-0.706599, 0.290833, -0.645084], [0.01921, 0.606931, 0.794522], [-0.538916, -0.524758, 0.658938], [-0.579292, 0.785713, -0.216971], [-0.619062, -0.488703, 0.614761], [0.71041, 0.64286, -0.28644], [-0.944342, 0.120972, -0.305916], [-0.272211, 0.357142, -0.893505], [0.588274, 0.807764, -0.038097], [0.841059, 0.21429, 0.496689], [0.573349, -0.562698, -0.595518], [-0.975908, 0.07143, 0.20616], [0.447969, 0.659189, 0.603981], [0.580349, -0.07143, -0.811229], [-0.375855, -0.778873, -0.502086], [0.11756, -0.21429, 0.96967], [0.696826, 0.714514, -0.062474], [-0.709248, -0.357139, -0.607798], [0.258137, -0.835998, 0.484224], [0.865551, -0.5, -0.02867], [0.391577, 0.756137, 0.524332], [-0.547378, -0.642858, 0.535828], [-0.784897, -0.079755, -0.614472], [0.03365, -0.785714, -0.617673], [-0.661525, -0.488536, 0.568962], [0.23545, -0.928572, 0.286911], [-0.963843, 0.264789, -0.029904]],
  },
  {
    gem: [[-0.304183, 0.494887, 0.813978], [-0.939145, -0.298966, -0.16919], [0.159622, -0.815908, 0.555711]],
    facets: [[1.351351, 0.0, 0.0], [0.675676, 0.0, 1.170305], [0.6486, 1.0, 0.0], [0.3243, 1.0, 0.561704]],
    fans: [[-0.013358, 0.68683, 0.726696], [-0.946858, -0.250858, -0.201321], [0.030734, 0.79433, 0.606709], [-0.726657, 0.431984, -0.534191], [0.01921, 0.606931, 0.794522], [-0.434894, -0.832371, 0.34355], [-0.579292, 0.785713, -0.216971], [-0.806355, -0.202115, 0.555825], [0.71041, 0.64286, -0.28644], [-0.603325, 0.601416, -0.523734], [-0.272211, 0.357142, -0.893505], [0.623916, 0.690213, 0.366517], [0.841059, 0.21429, 0.496689], [0.504063, -0.592737, -0.628159], [-0.975908, 0.07143, 0.20616], [0.243473, 0.636064, 0.732219], [0.580349, -0.07143, -0.811229], [-0.8083, -0.586254, 0.054373], [0.11756, -0.21429, 0.96967], [0.735553, 0.597068, 0.32011], [-0.709248, -0.357139, -0.607798], [0.210136, -0.830871, 0.515263], [0.865551, -0.5, -0.02867], [0.142824, 0.849108, 0.508544], [-0.547378, -0.642858, 0.535828], [-0.504526, 0.235083, -0.830776], [0.03365, -0.785714, -0.617673], [-0.58947, -0.769015, 0.247266], [0.23545, -0.928572, 0.286911], [-0.94311, -0.272131, 0.191018]],
  },
  {
    gem: [[-0.307743, -0.030968, 0.950965], [-0.945808, -0.098917, -0.309295], [0.103645, -0.994614, 0.001151]],
    facets: [[0.0, 1.388889, 0.0], [1.0823, 0.4269, 0.0], [0.765302, 0.4269, 0.765302], [0.0, 0.4269, 1.0823]],
    fans: [[-0.023779, 0.699221, 0.71451], [-0.991933, -0.023985, 0.124473], [0.024806, 0.799449, 0.600221], [-0.719371, 0.549765, -0.424576], [0.01921, 0.606931, 0.794522], [-0.491451, -0.618918, 0.612713], [-0.579292, 0.785713, -0.216971], [-0.772383, -0.31417, 0.552016], [0.71041, 0.64286, -0.28644], [-0.873894, 0.343573, -0.343898], [-0.272211, 0.357142, -0.893505], [0.692711, 0.632516, 0.346518], [0.841059, 0.21429, 0.496689], [0.299385, -0.634505, -0.712581], [-0.975908, 0.07143, 0.20616], [-0.292544, 0.672972, 0.679358], [0.580349, -0.07143, -0.811229], [-0.479088, -0.749574, -0.456742], [0.11756, -0.21429, 0.96967], [0.709682, 0.702853, -0.048476], [-0.709248, -0.357139, -0.607798], [-0.024771, -0.927723, 0.372447], [0.865551, -0.5, -0.02867], [-0.236166, 0.863262, 0.4461], [-0.547378, -0.642858, 0.535828], [-0.752349, 0.034827, -0.657843], [0.03365, -0.785714, -0.617673], [-0.667879, -0.51536, 0.536974], [0.23545, -0.928572, 0.286911], [-0.884301, -0.413094, 0.217634]],
  },
];
const list = (v) => v.map(([x, y, z]) => `vec3(${x.toFixed(5)}, ${y.toFixed(5)}, ${z.toFixed(5)})`).join(', ');
// The frame of a far place, as Site.at in src/ground.blood has it.
const frameOf = (name, lat, lon, turn) => {
  const D = Math.PI / 180, [a, b, t] = [lat * D, lon * D, turn * D], up = [Math.cos(a) * Math.sin(b), Math.sin(a), Math.cos(a) * Math.cos(b)];
  const north = [-Math.sin(a) * Math.sin(b), Math.cos(a), -Math.sin(a) * Math.cos(b)], east = [Math.cos(b), 0, -Math.sin(b)];
  const ahead = north.map((v, i) => v * Math.cos(t) + east[i] * Math.sin(t));
  const right = [ahead[1] * up[2] - ahead[2] * up[1], ahead[2] * up[0] - ahead[0] * up[2], ahead[0] * up[1] - ahead[1] * up[0]];
  return `const vec3 ${name}_X = ${list([right])}, ${name}_Y = ${list([up])}, ${name}_Z = ${list([ahead.map((v) => -v)])};`;
};
// Local km from the eye between which the ground's mesh lets go of the cracks. Nearer
// than that a ship can be down in one.
const FLAT_FROM = 5, FLAT_TO = 12;
// The ground at the brim of a crack, km over its facet.
const BRIM = 3.05;
/** One answer for each form, home's first. */
const byForm = (of) => `GEM_CUT < .5 ? ${of(0)} : GEM_CUT < 1.5 ? ${of(1)} : GEM_CUT < 2.5 ? ${of(2)} : ${of(3)}`;
// (on its own, for it is a part of the air's and the sky's programs as well, which have no fans)
const cuts = /* glsl */ `
#ifndef GEM_CUT
#define GEM_CUT signals[31]
const mat3 GEM0 = mat3(.32932, .64086, -.69344, .09841, .70711, .70023, .93908, -.29884, .16979);
${CUTS.map((c, i) => `const mat3 GEM${i + 1} = mat3(${c.gem.flat().map((x) => x.toFixed(6)).join(', ')});`).join('\n')}
// (in steps, not by byForm: nested choices of a mat3 overflow the stack of Direct3D's compiler, and Chrome on Windows loses the picture)
mat3 gem_() {
  mat3 g = GEM0;
  ${CUTS.map((_, i) => `if (GEM_CUT > ${i + .5}) g = GEM${i + 1};`).join(' ')}
  return g;
}
#define GEM gem_()
// keeps the two facets that cut deepest, each with how deep in w
void cut(vec3 f, vec3 m, inout vec4 a, inout vec4 b) {
  float v = dot(f, m);
  if (v > a.w) { b = a; a = vec4(m, v); } else if (v > b.w) b = vec4(m, v);
}
vec4 cutA, cutB; // of the last point asked for: the next is beside it, and the same two will do
bool cutKnown = false;
// x: its plane over the datum, y: km to the nearest edge
vec2 facetAt(vec3 d) {
  vec3 f = abs(d * GEM);
  vec4 a = vec4(-1.), b = a;
  if (cutKnown) { cut(f, cutA.xyz, a, b); cut(f, cutB.xyz, a, b); }
${CUTS.map((c, i) => `  else if (GEM_CUT > ${i + .5} && GEM_CUT < ${i + 1.5}) { ${c.facets.map((m) => `cut(f, ${list([m])}, a, b);`).join(' ')} cutKnown = true; }`).join('\n')}
  else {
    cut(f, vec3(0., 1., 0.), a, b); cut(f, vec3(.55293, .85144, 0.), a, b); cut(f, vec3(0., .84166, .56771), a, b);
    cut(f, vec3(.42555, .79864, .42555), a, b); cut(f, vec3(.83112, .47662, .33579), a, b); cut(f, vec3(.35525, .46326, .83691), a, b);
    cut(f, vec3(.70079, .64828, .25507), a, b); cut(f, vec3(1.01523, 0., 0.), a, b); cut(f, vec3(.71787, 0., .71787), a, b);
    cut(f, vec3(0., 0., 1.01523), a, b); cut(f, vec3(.87821, 0., .36377), a, b); cut(f, vec3(.36446, 0., .87989), a, b);
    cutKnown = true;
  }
  cutA = a; cutB = b;
  float edge = (a.w - b.w) * 660. / distance(a.xyz, b.xyz);
  // its own mirror images count too
  vec3 own = mix(vec3(1e6), f * 660., step(1e-4, a.xyz));
  return vec2(stretch * (1. / a.w - 1.), min(edge, min(own.x, min(own.y, own.z))));
}
// How high the gem lies as a whole, as \`Ground.lie\` in Blood: clouds and the rim of its air follow that.
bool bodied() { return GEM_CUT > .5; }
float lie(vec3 up) {
  if (GEM_CUT < .5) return 0.;
  // (not of the last two facets, as \`facetAt\`: the rim of the air is asked for far from where the eye looks)
  vec3 f = abs(up * GEM);
  float most = ${byForm((i) => (i ? CUTS[i - 1].facets.map((m) => `dot(f, ${list([m])})`).reduce((a, b) => `max(${a}, ${b})`) : '1.'))};
  return stretch * (1. / most - 1.);
}
#endif`;
const gem = /* glsl */ `
${cuts}
const vec3 PIT = vec3(-.14158, .75475, .64055), STAR = vec3(-.534053, -.093761, .840236);
const vec3 ROOTS[15] = vec3[15](${list(FANS.filter((_, i) => i % 2 === 0))});
const vec3 OPENS[15] = vec3[15](${list(FANS.filter((_, i) => i % 2 === 1))});
${CUTS.map((c, i) => `const vec3 ROOTS${i + 1}[15] = vec3[15](${list(c.fans.filter((_, k) => k % 2 === 0))});
const vec3 OPENS${i + 1}[15] = vec3[15](${list(c.fans.filter((_, k) => k % 2 === 1))});`).join('\n')}
// Km to the middle of the pit, along the ice. (Elsewhere on a gem that is cut otherwise it is only known to be far)
float pitFar(vec3 d) {
  if (GEM_CUT < .5) return distance(d, PIT) * 660.;
  if (dot(d, PIT) < .95) return 999.;
  return distance(d * (1. + lie(d) / stretch), PIT * (1. + lie(PIT) / stretch)) * 660.;
}
// which way the facet looks that the last point asked for is on
vec3 facing(vec3 d) { return normalize(GEM * (cutA.xyz * (step(0., d * GEM) * 2. - 1.))); }
// Away from the nearest edge, along the ground; of the last point \`facetAt\` was asked for, which was \`d\`.
vec3 edgeAway(vec3 d) {
  vec3 at = d * GEM, f = abs(at), own = mix(vec3(1e6), f, step(1e-4, cutA.xyz)), v = normalize(cutA.xyz - cutB.xyz);
  float least = (cutA.w - cutB.w) / distance(cutA.xyz, cutB.xyz);
  if (min(own.x, min(own.y, own.z)) < least) v = own.x <= min(own.y, own.z) ? vec3(1., 0., 0.) : own.y <= own.z ? vec3(0., 1., 0.) : vec3(0., 0., 1.);
  v = GEM * (v * (step(0., at) * 2. - 1.));
  return normalize(v - d * dot(v, d));
}
// how far in from its edges its facet is cut in steps: \`step\` in choir_land
float stepAt(vec3 d) {
  const vec3 CUTS[12] = vec3[12](vec3(0., 1., 0.), vec3(.55293, .85144, 0.), vec3(0., .84166, .56771), vec3(.42555, .79864, .42555), vec3(.83112, .47662, .33579), vec3(.35525, .46326, .83691),
    vec3(.70079, .64828, .25507), vec3(1.01523, 0., 0.), vec3(.71787, 0., .71787), vec3(0., 0., 1.01523), vec3(.87821, 0., .36377), vec3(.36446, 0., .87989));
  float id = 0.;
  if (GEM_CUT < .5) { for (int i = 0; i < 12; i++) if (distance(CUTS[i], cutA.xyz) < 1e-3) id = float(i); }
${CUTS.map((c, i) => `  else ${i < 2 ? `if (GEM_CUT < ${i + 1.5}) ` : ''}{ ${c.facets.map((m, k) => (k ? `if (distance(${list([m])}, cutA.xyz) < 1e-3) id = ${k}.;` : '')).join(' ')} }`).join('\n')}
  id += dot((1. - step(0., d * GEM)) * step(1e-4, cutA.xyz), vec3(12., 24., 48.));
  return 13. + 7. * fract(id * .618);
}
// The blades of the fans as they look from space, where they are no models:
// how high they stand here, and which way the face looks (in w and xyz).
vec4 blade_; // (the last that \`wave\` asked for)
vec4 bladeAt(vec3 d) {
  // (nearer than this the models stand there: choir_stands in Blood)
  if (length(model[3].xyz) < 5. * stretch * unit) return vec4(d, 0.);
  // (whoever asks for a blade has asked \`facetAt\` for \`d\` just before)
  vec3 m = GEM * (cutA.xyz * (step(0., d * GEM) * 2. - 1.));
  for (int i = 0; i < 15; i++) {
    vec3 root = ${byForm((i) => `ROOTS${i || ''}[i]`)};
    if (dot(d, root) < (GEM_CUT < .5 ? .984 : .97)) continue;
    vec3 open = ${byForm((i) => `OPENS${i || ''}[i]`)}, side = cross(root, open);
    vec2 p = vec2(dot(d, side), dot(d, open)) * 660.;
    if (GEM_CUT > .5) {
      // (both are on one facet)
      vec3 at = (d / dot(d, m) - root / dot(root, m)) * 660.;
      side = cross(normalize(m), open); p = vec2(dot(at, side), dot(at, open));
    }
    float k = clamp(round(atan(p.x, p.y) / .24), -3., 3.), c = cos(k * .24), s = sin(k * .24);
    float along = p.x * s + p.y * c, aside = p.x * c - p.y * s;
    float long_ = 104. - 11. * abs(k) - 12. * abs(sin(k * 2.3)), tall = 34. - 4.4 * abs(k);
    if (i < 2) {
      vec2 pit = i == 0 ? vec2(-60.6, 63.8) : vec2(92., 47.);
      float on = pit.x * s + pit.y * c, half_ = 4096. - (dot(pit, pit) - on * on);
      if (on > 0. && half_ > 0.) long_ = min(long_, on - sqrt(half_));
      tall *= min(1., .25 + long_ / 90.);
    }
    float over = abs(aside) / (1.2 + .036 * along);
    if (along < 5. || along > long_ + 3. || over > 1.) { if (GEM_CUT > .5) continue; return vec4(d, 0.); } // (there two may be as near as this)
    float rise = over > .802 ? (1. - over) / .36 : over > .34 ? .55 + (.802 - over) / 1.25 : .92 + (.34 - over) / 3.6;
    float lean = over > .802 ? 2.4 : over > .34 ? .8 : .28;
    vec3 out_ = (side * c - open * s) * sign(aside) * lean - (side * s + open * c) * .3;
    return vec4(normalize(d + out_), tall * along / long_ * rise);
  }
  return vec4(d, 0.);
}
// Squeezes noise into streaks along the wind. (Near by: STREAKS)
vec3 streak(vec3 p) { return mat3(.09375, 0., .125, 0., 1., 0., .125, 0., .984375) * p; }
float crackAt(vec3 d) {
  return 5. * smoothstep(-.5, 1.4, sin(dot(d, vec3(7.1, 3.7, -5.3))) + sin(dot(d, vec3(-6.1, 11.3, 2.9))));
}`;

// curtains of light high over the ice; `ray` and `up` in space, `shake` 0..1
// spreads the steps from pixel to pixel
const aurora = /* glsl */ `
vec3 aurora(vec3 ray, vec3 up, float steps, float shake) {
  mat3 back = transpose(mat3(model));
  vec3 r = normalize(back * ray), u = normalize(back * up);
  float rise = dot(r, u);
  if (rise < .02) return vec3(0.);
  vec3 sum = vec3(0.), foot = u * 660. + r * 46. / (rise + .12), step_ = r * 70. / (rise + .12);
  float bend = 1.6 * grain((foot + step_ * .4) * .006 + time * .004);
  for (float i = 0.; i < steps; i++) {
    float h = (i + shake) / steps;
    vec3 p = foot + step_ * h;
    float sheet = 1. - abs(2. * grain(p * .011 + vec3(0., time * .006, time * .004) + bend) - 1.);
    if (sheet < .55) continue;
    float thin = pow(sheet, 9.) * (.45 + .55 * grain(p * .11 + time * .11));
    sum += thin * mix(mix(vec3(.12, 1., .55), vec3(.2, .75, 1.), smoothstep(.0, .4, h)), vec3(1., .22, .6), smoothstep(.35, .9, h)) * (1.15 - h);
  }
  return sum / steps * smoothstep(.02, .22, rise) * 2.6;
}`;

// the same seven sides as lid_edge in Blood: km inside, negative outside
const lids = /* glsl */ `
const vec3 SHEET_E = vec3(.990269, 0., -.139169), SHEET_S = vec3(-.098409, .713984, -.700231), SHEET_N = vec3(.09841, .70711, .70023);
float lidEdge(vec2 p, float wide) {
  float least = 1e6;
  for (float k = 0.; k < 7.; k++) {
    float a = k * .8976 + .3 * sin(k * 2.1);
    least = min(least, wide * (.88 + .14 * sin(k * 3.7 + 1.)) - dot(p, vec2(cos(a), sin(a))));
  }
  return least;
}`;

// What all the ice here is made of: old fractures that stand in it like panes
// of glass, seen through its face at the depth they are.
const ice = /* glsl */ `
// Noise blended to the last bit. The texture unit blends in coarse steps, and
// a thin line that slow noise bends would show every one of them.
float even(vec3 p) {
  vec3 cell = floor(p), f = p - cell;
  f *= f * (3. - 2. * f);
  ivec2 i = ivec2(cell.xy + vec2(37., 17.) * cell.z);
  vec2 a = mix(texelFetch(atlas, i & 255, 0).rg, texelFetch(atlas, (i + ivec2(1, 0)) & 255, 0).rg, f.x);
  vec2 b = mix(texelFetch(atlas, (i + ivec2(0, 1)) & 255, 0).rg, texelFetch(atlas, (i + ivec2(1, 1)) & 255, 0).rg, f.x);
  vec2 slices = mix(a, b, f.y);
  return mix(slices.x, slices.y, f.z);
}
// The same with its slope: that in xyz, the noise in w.
vec4 sloped(vec3 p) {
  vec3 cell = floor(p), f = p - cell, u = f * f * (3. - 2. * f), du = 6. * f * (1. - f);
  ivec2 i = ivec2(cell.xy + vec2(37., 17.) * cell.z);
  vec2 a = texelFetch(atlas, i & 255, 0).rg, b = texelFetch(atlas, (i + ivec2(1, 0)) & 255, 0).rg;
  vec2 c = texelFetch(atlas, (i + ivec2(0, 1)) & 255, 0).rg, d = texelFetch(atlas, (i + ivec2(1, 1)) & 255, 0).rg;
  vec2 low = mix(a, b, u.x), top = mix(c, d, u.x), all = mix(low, top, u.y);
  vec2 gx = mix(b - a, d - c, u.y) * du.x, gy = (top - low) * du.y;
  return vec4(mix(gx.x, gx.y, u.z), mix(gy.x, gy.y, u.z), (all.y - all.x) * du.z, mix(all.x, all.y, u.z));
}
// noise at a point, or its mean where a lump of \`size\` km is too fine to be seen: then it is not read at all
float speck(vec3 p, float size, float grainy) {
  float k = smoothstep(1.6, 4.5, size / max(grainy, 1e-6));
  return k > 0. ? mix(.5, grain(p), k) : .5;
}
// One family of them, \`f\` to a km across \`way\`: the light of the next one that
// the ray \`r\` comes to inside, from \`p\` on the face. \`lean\` is \`way\` as the panes
// stand, \`bend\` how far out of true they are here, \`clear\` how fast the ice dims them.
float pane(vec3 p, vec3 r, vec3 way, vec3 lean, float f, float bend, float clear, float grainy) {
  float show = smoothstep(1., 3., .4 / (f * max(grainy, 1e-6)));
  if (show <= 0.) return 0.;
  float x = dot(p, way) * f + bend, v = dot(r, lean) * f, id = floor(x), u = x - id;
  float ahead = v > 0. ? 1. - u : u, to = ahead / max(abs(v), .04 * f);
  // from so deep in the ice nothing of it is seen
  if (to * clear > 7.) return 0.;
  float own = hash(id + step(0., v) + f * 91.);
  vec3 at = p + r * min(to, 1.5 / f);
  // it goes only so far, and it is feathered where it stopped
  float there = grain(at * f * .74 + own * 37.) + .16 * (grain(at * f * 4.7) - .5);
  float veil = smoothstep(.5, .6, there) * (1.15 - .8 * smoothstep(.6, .78, there));
  return veil * exp(-to * clear) * (.3 + .7 * own) * smoothstep(0., 1.6 * grainy, ahead / f) * show;
}
// A face of bare ice at \`q\` km, with \`r\` the ray inside it: \`pale\` is 0 where it is
// thick and 1 where it is thin enough for the light to come through, \`high\` its height as a vector.
vec3 bare(vec3 q, vec3 r, float pale, float grainy, vec3 high) {
  // it was laid down in years: here and there one shows as a line
  float years = speck(q * .16 + high * 2.3 + 5., .43, grainy), cloud = speck(q * .23 + high * .3, 1.9, grainy);
  float line = smoothstep(.035, .0, abs(years - .56)) + .6 * smoothstep(.03, .0, abs(years - .4));
  float bend = .8 * even(q * .17), w = 0.;
  const vec3 A = vec3(.8, .25, .54), B = vec3(-.45, .38, .8), C = vec3(.2, -.55, .81), D = vec3(.62, .7, -.36);
  w += pane(q, r, A, A, .16, bend, .45, grainy) + pane(q, r, B, B, .39, 2.1 * bend, 1., grainy);
  if (grainy < .05) w += .8 * pane(q, r, C, C, 1.2, 3.7 * bend, 2.6, grainy);
  if (grainy < .012) w += .7 * pane(q, r, D, D, 3.9, 9. * bend, 7., grainy);
  float body = clamp(pale + .34 * (cloud - .5) + .07 * line, 0., 1.);
  vec3 c = mix(mix(vec3(.006, .05, .15), vec3(.05, .31, .5), smoothstep(0., .5, body)), vec3(.52, .86, .94), smoothstep(.4, 1., body));
  return c + vec3(.34, .62, .68) * w * (.35 + .65 * body);
}`;

// What is drawn in the ice round the far places, near and from space: the
// splits that run out from the hole of The Unfallen, and the lights that led
// the ships in to the Night Organ. \`q\` in local km.
const marks = /* glsl */ `
${frameOf('STAR', -5.38, -32.44, 24)}
${frameOf('ORGAN', 14, 112.43, 90)}
vec3 marks(vec3 q, vec3 up, float grainy) {
  if (abs(stretch - 660.) > .5) return vec3(0.); // only at home
  if (dot(up, STAR_Y) > .985) {
    vec2 p = vec2(dot(q, STAR_X), dot(q, STAR_Z));
    float r = length(p), u = atan(p.x, p.y) / 6.28319 * 11., k = round(u), own = mod(k, 11.);
    float at_ = k + .26 * sin(own * 4.7) + .05 * sin(r * .21 + own * 2.);
    // wide where they start, a hair at the end, and each as long as it is
    float off = abs(u - at_) * 6.28319 / 11. * r, end = 70. + 28. * sin(own * 2.9), wide = 1.5 * max(0., 1. - r / end), soft = .06 + .7 * grainy;
    float line = smoothstep(wide * .5 + soft, max(0., wide * .5 - soft), off) * min(1., wide / soft) + .22 * exp(-off * 1.1) * smoothstep(end, end * .4, r);
    // the note still runs out along them
    float wave = .55 + .45 * sin(r * .45 - time * 2.6);
    return vec3(.22, .85, 1.) * line * mix(smoothstep(30., 44., r), smoothstep(12., 16., r), smoothstep(.1, .4, grainy)) * mix(wave, 1.1, smoothstep(.1, .5, grainy));
  }
  if (dot(up, ORGAN_Y) > .985) {
    vec3 p = vec3(dot(q, ORGAN_X), 0., dot(q, ORGAN_Z));
    if (p.z < 38. || p.z > 106. || abs(p.x) > 20.) return vec3(0.);
    // two rows of lights under the ice, that come on one after another toward it
    float row = 4.5 + .045 * p.z, z = p.z / 4., cell = floor(z), soft = .1 + .8 * grainy;
    float off = length(vec2(abs(p.x) - row, (z - cell - .5) * 4.));
    float run = fract(-cell * .055 - time * .32), beat = .25 + 1.5 * pow(1. - run, 5.);
    float spot_ = (smoothstep(.32 + soft, .12, off) + .3 * exp(-off * 1.3)) * min(1., .32 / soft + .25);
    // from space the rows run together to a line
    spot_ = mix(spot_, .8 * smoothstep(1.2 * grainy + .4, 0., abs(abs(p.x) - row)), smoothstep(.35, 1.2, grainy));
    return vec3(1., .78, .42) * spot_ * beat * smoothstep(106., 92., p.z);
  }
  return vec3(0.);
}`;

// The sheet from above and from below: its panes stand upright.
const flaws = /* glsl */ `
// \`p\` in local km, \`r\` the ray in the ice, both in the planet's frame
float flaws(vec3 p, vec3 up, vec3 r, float grainy, float range) {
  float one = even(p * .21) * 1.3, two = even(p * .27 + 40.) * 1.3;
  vec3 a = vec3(.83, .21, -.52), b = vec3(-.31, .62, .72), c = vec3(.12, -.77, .63), e = vec3(.71, -.55, .44);
  float sum = pane(p, r, a, a - up * dot(a, up), .21, one, .9, grainy) + pane(p, r, b, b - up * dot(b, up), .34, two, 1.1, grainy);
  if (range < 40.) sum += .8 * pane(p, r, c, c - up * dot(c, up), .83, one + two, 2., grainy);
  if (range < 10.) sum += .7 * pane(p, r, e, e - up * dot(e, up), 2.3, 1.7 * two - one, 5., grainy);
  return sum;
}`;

// The same light from space: a ragged ring round the pit, on the night side.
const oval = (name) => /* glsl */ `
vec3 ${name}(vec3 d) {
  // (the noise moves the ring by .22 at most: past that there is nothing of it)
  float near_ = dot(d, vec3(-.14158, .75475, .64055));
  if (near_ < .4266 || near_ > .9394) return vec3(0.);
  float off = acos(near_) - .66 - .34 * (grain(d * 2.3 + time * .004) - .5) - .1 * (grain(d * 9. - time * .01) - .5);
  float curtain = exp(-off * off * (off < 0. ? 900. : 110.)) * (.35 + .65 * grain(d * 34. + time * .03));
  return mix(vec3(.1, 1., .5), vec3(1., .2, .55), smoothstep(.0, .13, off)) * curtain * (1. - .92 * dayAt(mat3(model) * d)) * (1. - pressure()) * .8;
}`;

/** `streak` near by, from Site.p. That hops by 512 km, which is no whole round of noise so squeezed: what is missing
 *  is put back, and for whole numbers of these streaks as well. (checks/hops.mjs) */
const STREAKS = 'streak(s.p) + mod(streak(anchor), 256.)';

const wave = /* glsl */ `
${gem}
bool calm = false; // nothing but the flat of one facet round the last point asked for
bool calmHere() { return calm; }
float wave(vec3 q) {
  vec3 d = normalize(q);
  if (calm) return stretch * (1. / dot(abs(d * GEM), cutA.xyz) - 1.);
  vec2 f = facetAt(d);
  float gone = 1. - smoothstep(56., 57., pitFar(d));
  if (abs(stretch - 660.) < .5) gone = max(gone, 1. - smoothstep(16., 17., distance(d, STAR) * 660.)); // only at home
#ifndef MESH
  // (a mesh is too coarse to follow a crack down: the sheet is cut out along it, pixel by pixel)
  if (f.y < 6.) {
    float half_ = crackAt(d);
    if (half_ > .5) gone = max(gone, 1. - smoothstep(half_, half_ + .9, f.y));
  }
#endif
  float high = f.x - 60. * gone;
  if (tiled < .5) { blade_ = bladeAt(d); return high + blade_.w; }
  calm = f.y > 8. && gone <= 0. && min(pitFar(d), distance(d, STAR) * 660.) > 60.;
  return high;
}`;

export default {
  air: [0.13, 0.31, 0.6], night: [0.065, 0.13, 0.24], thick: 0.26,
  murk: [0.02, 0.2, 0.36], murky: 0.024, roofed: true,

  // the same sum as choir_wave, and from space the fans too
  wave,
  // (at home it is a ball, as far as these go)
  lies: cuts, leans: true,
  // (what stands there beyond home is on the sheet, or came up through what lies on it)
  legs: { where: 'seed != 0.', lies: `${wave}
float lies(vec3 q, float range) { return wave(q); }` },

  // A crack is a few km wide, and far off the mesh has a point every few km: it would
  // be a row of teeth. There the ground goes level across it, and \`sunk\` draws it.
  meshed: /* glsl */ `
vec3 meshed(vec3 at, float range) {
  float far_ = smoothstep(${FLAT_FROM}., ${FLAT_TO}., range);
  if (far_ <= 0.) return at;
  vec3 d = normalize(at);
  vec2 f = facetAt(d);
  // (the pit is cut across whatever facets it meets)
  if (f.y > 22. || pitFar(d) < 62.) return at;
  // and the steps of the cut, further off, are one slope
  float cut_ = stepAt(d) + 2., slope = smoothstep(16., 36., range) * smoothstep(cut_, cut_ - 1., f.y), high = length(at);
  vec3 brim = d * (stretch + f.x + (f.y < 6. ? ${BRIM} : 1.4)) * unit;
  // whoever is down in a crack must see along it
  far_ *= smoothstep(0., 2., -dot((model * vec4(brim, 1.)).xyz, mat3(model) * facing(d)) / unit);
  if (f.y < 12.) at += d * max(0., length(brim) - high) * far_;
  return slope > 0. ? mix(at, d * (stretch + f.x + mix(${BRIM}, 1.2, f.y / cut_)) * unit, slope) : at;
}`,

  surface: /* glsl */ `
vec2 facetAt(vec3 d);
float crackAt(vec3 d);
float stepAt(vec3 d);
vec3 edgeAway(vec3 d);
vec3 facing(vec3 d);
float wave(vec3 q);
bool calmHere();
vec3 streak(vec3 p);
float even(vec3 p);
float speck(vec3 p, float size, float grainy);
vec3 bare(vec3 q, vec3 r, float pale, float grainy, vec3 high);
vec4 sloped(vec3 p);
// Faces broken out of a wall, \`f\` to a km: flat, with an edge between, which is as wide as a pixel. Its slope, and itself
// in w: 0 in the hollows, .5 on the edges.
vec4 chiseled(vec3 q, float f) {
  vec3 p = q * f;
  vec4 bend = sloped(p * .31);
  const vec3 A = vec3(.81, .33, .48), B = vec3(-.32, .51, .36);
  vec3 a = f * (A + .1705 * bend.xyz), b = f * (B - .2728 * bend.xyz);
  vec2 at = fract(vec2(dot(p, A) + .55 * bend.w, dot(p, B) - .88 * bend.w)) - .5, far = abs(at), w = vec2(across_(a), across_(b)), side = clamp(at / w, -1., 1.) * clamp((.5 - far) / w, 0., 1.);
  float one = clamp((far.x - far.y) / (w.x + w.y) + .5, 0., 1.);
  return vec4(side.x * one * a + side.y * (1. - one) * b, max(far.x, far.y));
}
float pitFar(vec3 d);
${oval('northern')}
${marks.replace('vec3 marks(', 'vec3 marks_(').replace(/STAR_/g, 'STAR1_').replace(/ORGAN_/g, 'ORGAN1_')}
// Along the edges of the facets, where mesh and skin are too coarse: the steps of the
// cut, and the crack. \`s\` moves to the point of the crack's wall or floor that the ray
// comes to. Answers how much of the pixel the crack has, and in \`level_\` what is beside it.
float sunk(inout Site s, out Site level_, out float shade_, out float drawn_) {
  level_ = s; shade_ = 1.; drawn_ = 0.;
  float drawn = smoothstep(${FLAT_FROM - 2}., ${FLAT_FROM}., s.range);
  if (drawn <= 0. || under > 0. || pitFar(s.up) < 62.) return 0.;
  vec2 f = facetAt(s.up);
  if (f.y > 26.) return 0.;
  mat3 back = transpose(mat3(model));
  vec3 away = edgeAway(s.up), face = facing(s.up), eye_ = back * eye / unit;
  float cut_ = stepAt(s.up), half_ = crackAt(s.up), y = length(eye + model[3].xyz) / unit - stretch - f.x - ${BRIM};
  drawn *= smoothstep(0., 2., dot(eye_, face) + y);
  if (f.y < cut_ + 4.) {
    // two risers 1.5 km wide, or as wide as can be seen
    float wide = max(1.5, 2.5 * s.grainy);
    vec2 u = clamp((f.y - vec2(cut_, cut_ * .5) - .75) / wide + .5, 0., 1.);
    float slope = dot(6. * u * (1. - u), vec2(1.6, 1.4)) / wide, here = drawn * smoothstep(cut_ + 4., cut_ + 2., f.y);
    level_.n = normalize(mix(s.n, normalize(face + away * slope), here));
    level_.flat_ = clamp(dot(level_.n, s.up), 0., 1.);
    if (f.y < cut_) { level_.matter = mix(s.matter, max(s.matter, .5), drawn); level_.wear = mix(s.wear, 0., drawn); }
  }
  s = level_;
  float soft = .7 * s.grainy, part = smoothstep(.5, .8, half_) * smoothstep(half_ + soft, max(0., half_ - soft), f.y) * min(1., half_ / soft);
  drawn_ = drawn * step(.5, half_) * smoothstep(half_ + soft * 8., half_ + soft * 2., f.y);
  if (part <= 0.) return 0.;
  // across it, x from the edge and y from the brim: a floor, and a wall on either hand
  vec3 r = -normalize(eye_);
  float deep = (11. + 3. * half_) * smoothstep(0., 1.8, half_), foot = min(1.1, half_ * .5), lean = (half_ - foot) / deep;
  y = clamp(y, -deep, 0.);
  float x = min(f.y, half_), rx = dot(r, away), ry = max(.02, -dot(r, face));
  float to = (y + deep) / ry, side = 0.;
  for (float k = -1.; k < 2.; k += 2.) {
    float close = k * rx + ry * lean, t = (foot + (y + deep) * lean - k * x) / max(close, 1e-4);
    if (close > 0. && t < to) { to = max(t, 0.); side = k; }
  }
  x += rx * to; y -= ry * to;
  s.q = s.up * (stretch + f.x + ${BRIM} + y + ry * to) + r * to; s.p = s.q - anchor;
  s.up = normalize(s.q); s.height = f.x + ${BRIM} + y; s.matter = .2;
  // (the light at the bottom comes some way up the walls)
  s.wear = max(1. - smoothstep(.7, half_ * .8, abs(x)), 1.1 * exp(-(y + deep) / (.5 * deep)));
  s.n = normalize(side == 0. ? face : face * lean - away * side); s.flat_ = clamp(dot(s.n, s.up), 0., 1.);
  // the sun comes down past the brim only so far
  vec3 sun_ = back * sun;
  float high = max(.02, dot(sun_, face)), out_ = x + dot(sun_, away) * -y / high;
  shade_ = mix(1., .5 + .5 * smoothstep(half_ + .5, half_ - .5, abs(out_)), smoothstep(0., 2., to));
  return part * drawn;
}
void surface_(in Site s, inout Skin k);
void surface(inout Site s, inout Skin k) {
  // most of it lies under the sheet, where nobody sees it (a hall, and what is under a lid, has some wear).
  if (tiled > .5 && under <= 0. && s.wear < .01 && s.height < level + wave(s.up * stretch) - .4 && calmHere()
    // (at the foot of a high plate the skin is too coarse to tell: there the wall itself says how high it is)
    && (GEM_CUT < .5 || length(eye + model[3].xyz) / unit - stretch < level + wave(s.up * stretch) - .1)) {
    // far off the two meshes do not meet exactly, and a hole would show the sky
    if (s.range < 20.) discard;
    // it is painted as the sheet that ought to be there, by day and by night
    float day = dayAt(skyUp), tone_ = smoothstep(0., .22, s.matter);
    k.color = vec3(0.);
    k.glow = mix(vec3(.003, .026, .085), vec3(.008, .085, .2), tone_) * (.1 + .9 * day) + mix(vec3(.004, .045, .1), vec3(.008, .09, .165), tone_) * (1. - day) + vec3(.02, .3, .46) * exp(-facetAt(s.up).y * .035) * .2;
    return;
  }
  Site beside;
  float shade_, drawn_, part = sunk(s, beside, shade_, drawn_);
  if (part < .5) s = beside;
  surface_(s, k);
  // (relief is taken along the mesh, and the wall is not there)
  k.leans *= 1. - drawn_;
  if (part >= .5) k.color *= shade_;
  // a pixel on the brim has some of both, but the other may be plain
  if (part > 0. && part < 1.) {
    float other = part < .5 ? part : 1. - part;
    k.color = mix(k.color, part < .5 ? vec3(.03, .16, .3) : vec3(.72, .82, .88), other);
    k.glow = mix(k.glow, part < .5 ? vec3(.02, .2, .34) : vec3(0.), other);
  }
}
void surface_(in Site s, inout Skin k) {
  // (a ball is seen from 200 local km up, and more: it is the plain one, and no pane or bubble shows in its ice)
  float grit = .5, ribs = .5, near_ = tiled < .5 ? 0. : 1. - smoothstep(44., 68., s.range);
  // a long way off the ground is thin slivers, each paid for in full: there it is plain
  vec3 c = vec3(0.), plain = mix(mix(vec3(.03, .14, .29), vec3(.22, .5, .62), smoothstep(.1, .42, s.matter)), vec3(.86, .88, .91) * mix(.84, 1.04, smoothstep(.74, .96, s.matter)) * mix(.78, 1., pressure()), smoothstep(.42, .66, s.matter));
  if (near_ < 1.) plain *= .9 + .2 * speck(streak(s.q) * .5, 2., s.grainy);
  // how fast noise of so many lumps a km goes, once they are too fine: as in \`speck\`
#define THERE(size) smoothstep(1.6, 4.5, (size) / max(s.grainy, 1e-6))
  if (near_ > 0.) grit = leant(s, k, 16., .0018, THERE(.0625)) * .6 + leant(s, k, 64., .0012, THERE(.0156)) * .4;
  vec3 rises = k.leans / .003; // (how grit goes up)
  float white = smoothstep(.52, .73, s.matter), wall = 1. - smoothstep(.72, .93, s.flat_);
  if (near_ > 0. && wall < 1.) {
    vec3 along = ${STREAKS};
    // rime: ribs that the wind cut, steep on one side
    // (what the light falls across near by is blended to the last bit, or it is terraced)
    // (the wide ones near by are there however flat one looks at them)
    vec4 wide_ = sloping(along * 2. + .4 * grit, max(THERE(.5), 1. - smoothstep(4.5, 6.5, s.range))), less = sloping(along * 5., THERE(.2));
    float a = 1. - abs(2. * wide_.w - 1.), b = 1. - abs(2. * less.w - 1.);
    ribs = a * a * .6 + b * b * .4;
    // (a crest is as wide as a pixel, or it is a dotted line. \`streak\` is the same read either way round)
    vec3 one = -2.4 * a * clamp((2. * wide_.w - 1.) / across_(4. * streak(wide_.xyz)), -1., 1.) * wide_.xyz, two = -1.6 * b * clamp((2. * less.w - 1.) / across_(10. * streak(less.xyz)), -1., 1.) * less.xyz;
    c = mix(vec3(.66, .77, .88), vec3(.95, .95, .94), smoothstep(.15, .6, ribs)) * mix(.84, 1.04, smoothstep(.74, .96, s.matter)) * mix(.78, 1., pressure());
    if (white < 1.) {
      // where the wind has not covered it yet: broken ice, and rime in its hollows, ragged at the edge
      // (a tongue of it is a third of a km wide: from high up they would be so many flecks, and
      // what is seen is how much of it there is, in long drifts)
      float lie = .62 * speck(along * 3. + 5., .33, s.grainy) + .2 * speck(s.p * 4., .25, s.grainy) + .18 * speck(along * 27., .04, s.grainy), tongues = smoothstep(9., 24., .33 / s.grainy);
      float many = .6 * (s.matter - .5), drifts = .26 * (speck(streak(s.q) * .8 + 9., 1.2, s.grainy) - .5);
      vec4 bed = s.range < 40. ? chiseled(s.q, .9) : vec4(0., 0., 0., .33);
      float frost = mix(smoothstep(-.24, .24, many + drifts), smoothstep(-.03, .03, lie - .5 + many), tongues) * (1. - smoothstep(0., .2, under)) * smoothstep(.93, .985, s.flat_);
      vec3 glass = mix(vec3(.015, .08, .2), vec3(.05, .2, .38), smoothstep(0., .22, s.matter));
      vec3 firn = vec3(.17, .46, .58);
      if (s.range < 50. && frost < .98) firn = bare(s.q, normalize(refract(transpose(mat3(model)) * normalize(-eye), s.n, .763)), .42, s.grainy, s.up * s.height);
      c = mix(mix(mix(glass, firn, smoothstep(.1, .3, s.matter)), vec3(.74, .85, .92), frost * smoothstep(.2, .4, s.matter)), c, white);
      k.leans += .09 * bed.xyz * (1. - white) * (1. - wall); // the same under the frost: a step at its edge would be a dark line
    }
    k.leans += .1 * white * (1. - wall) * (streak(2. * one + 5. * two) + .4 * dot(one, vec3(1.)) * rises);
  }
  if (near_ > 0. && wall > 0.) {
    // walls are bare ice, broken in faces large and small, with faint years across
    vec4 large = chiseled(s.q, .55), less = s.range < 40. ? chiseled(s.q + 3., 2.9) : vec4(0., 0., 0., .33);
    float big = large.w, small = less.w;
    // (an edge is whole here and worn away there)
    float edge_ = smoothstep(.43, .5, big) * smoothstep(.52, .7, speck(s.q * .33 + 11., 3., s.grainy)) + .5 * smoothstep(.44, .5, small) * smoothstep(.5, .7, speck(s.q * 1.1 + 2., .9, s.grainy));
    vec3 face = bare(s.q, normalize(refract(transpose(mat3(model)) * normalize(-eye), s.n, .763)), .2 + .34 * big + .2 * edge_ + .1 * bands(s.height * .4 + big), s.grainy, s.up * s.height);
    c = mix(c, face, wall);
    k.leans += (.42 * large.xyz + .03 * less.xyz) * wall * (1. - smoothstep(.01, .035, s.grainy));
  }
  if (near_ < 1.) {
    if (wall > 0.) plain = mix(plain, mix(vec3(.04, .22, .42), vec3(.42, .76, .9), mix(.3, smoothstep(.3, .7, speck(s.q * .3, 3.3, s.grainy)), .4)), wall);
    c = mix(plain, c, near_);
  }
  k.color = c * (.88 + .24 * grit);
  k.shine = mix(.45, .04, white * (1. - wall));
  k.glow = c * white * .12 * dayAt(skyUp) * pressure(); // light goes in, and some comes out again
  if (under > 0.) k.glow += c * .42 * dayAt(skyUp); // day comes down through the sheet from everywhere at once
  // the light in the cracks, and at the bottom of the pit
  float far_ = pitFar(s.up);
  float lit_ = .32 + .6 * smoothstep(signals[0], signals[0] - 120., far_);
  float wear = s.wear;
  if (wear > .01) {
    vec3 tone = mix(vec3(.05, .62, 1.), vec3(.55, 1., 1.), smoothstep(.5, 1., wear));
    if (far_ < 60.) { tone = mix(mix(vec3(1., .5, .72), vec3(.95, .25, .6), smoothstep(2., 14., far_)), tone, smoothstep(10., 40., far_)); lit_ = .8 + .15 * sin(time * .7); }
    // it runs along the bottom like a river, slowly, out from the pit
    else lit_ *= mix(1., .35 + 1.1 * smoothstep(.3, .75, grain(s.q * .9 + vec3(far_ * .3 - time * .25)) * .6 + .4 * grain(s.q * 2.7 - vec3(time * .2))), seen(1., s.grainy));
    // the halls: under their floors there is still a sea, and it is awake
    vec3 up = vec3(signals[16], signals[17], signals[18]);
    if (dot(s.up, up) > .99) {
      vec3 in_ = vec3(dot(s.q, vec3(signals[19], signals[20], signals[21])), dot(s.q, up) - signals[25], dot(s.q, vec3(signals[22], signals[23], signals[24])));
      vec3 w = s.p * .5 + vec3(time * .05, 0., time * .03);
      // (what 512 km lack to whole rounds of noise, put back for each)
      vec3 far = anchor * .5;
      float net = abs(grain(w * 1.3 + mod(far * 1.3, 256.)) - .5) + abs(grain(w * 2.9 + mod(far * 2.9, 256.) - vec3(time * .07)) - .5);
      bool hall = in_.y < -4. && abs(in_.x) < 9. && in_.z > -5. && in_.z < 40.;
      float pane_ = hall ? smoothstep(.0, .06, abs(fract(in_.z / 3.7) - .5) - .012) : 1.;
      lit_ = .3 + .8 * pow(1. - clamp(net * 1.5, 0., 1.), 3.) + .35 * smoothstep(.4, .7, grain(w * .6 + mod(far * .6, 256.)));
      tone = mix(vec3(.03, .42, .6), vec3(.45, 1., .78), smoothstep(.35, .7, grain(w * .8 + mod(far * .8, 256.) + 5.))) * pane_;
      if (hall) {
        // the lamps of the choir warm the ice beside them
        k.glow += vec3(1., .5, .14) * (.75 * exp(-abs(abs(in_.x) - 4.) * 2.2) + .12 * smoothstep(4., 8., abs(in_.x)));
      }
    }
    k.glow += tone * wear * wear * lit_;
  }
  if (pressure() < 1.) k.glow += northern(s.up);
  // (a split in the snow is blue before it is bright)
  vec3 mark = marks_(s.q, s.up, s.grainy);
  k.color *= 1. - min(.9, mark.b * 1.2); k.glow = k.glow * (1. - min(.9, mark.b)) + mark;
  // and it leaks up through the walls
  k.glow += vec3(.015, .16, .28) * wall * (.3 + .4 * lit_) * (1. - .5 * dayAt(s.up));
}`,

  flood: /* glsl */ `
${aurora}
${ice}
${flaws}
${lids}
${marks}
${oval('northern_')}
// The rime close by: ribs across the wind, 40 m from one to the next, and ripples on them,
// each with a sharp crest. xyz is the way it faces, w how high it stands, 0..1. (The
// parts are halves, so that nothing jumps when Site.p moves on.)
const mat3 RIBS = mat3(25.5, 0., -3., 0., 5., 0., -3., 0., 5.5);
vec4 ribbed(in Site s, vec3 m) {
  float one = seen(.039, s.grainy), two = seen(.02, s.grainy);
  if (one <= 0.) return vec4(m, .6);
  vec4 a = sloped(RIBS * s.p), b = two > 0. ? sloped(RIBS * s.p * 2. + 7.) : vec4(0., 0., 0., .5);
  float up_ = 1. - abs(2. * a.w - 1.), over = 1. - abs(2. * b.w - 1.);
  vec3 slope = -2. * (sign(2. * a.w - 1.) * a.xyz * .0052 * one + sign(2. * b.w - 1.) * b.xyz * 2. * .0011 * two) * RIBS;
  return vec4(normalize(m - slope + m * dot(slope, m)), mix(.6, .8 * up_ + .2 * over, one));
}
// Single grains of it that face so as to throw the sun at the eye: which they are changes
// with every move of either.
float grains(in Site s, vec3 m, vec3 r) {
  float show = seen(.0045, s.grainy);
  if (show <= 0.) return 0.;
  vec3 p = s.p * 128., cell = floor(p);
  ivec2 i = ivec2(cell.xy + vec2(37., 17.) * cell.z);
  vec2 own = texelFetch(atlas, i & 255, 0).rg - .5, two = texelFetch(atlas, (i + ivec2(91, 53)) & 255, 0).rg - .5;
  float faces = dot(reflect(r, normalize(m + 1.5 * vec3(own, two.x))), transpose(mat3(model)) * sun);
  return smoothstep(.975, .998, faces) * smoothstep(.42, .16, length(p - cell - .5)) * show;
}
vec4 flood(in Site s, vec3 n, vec3 ray, float deep) {
  vec3 up = tiled > .5 ? skyUp : normalize(n);
  float day = dayAt(up), edge = facetAt(s.up).y;
  mat3 back = transpose(mat3(model));
  if (tiled < .5) {
    // the great blades, which are models once the ship is near
    // (\`wave\` has just been asked for this very spot)
    vec4 blade = blade_;
    if (blade.w > .5) {
      vec3 face = mat3(model) * blade.xyz, c = bare(s.q, -s.up, .12 + .02 * blade.w, s.grainy, vec3(0.));
      return vec4(lit(c, face, up, .3, ray * s.range, 1.) + c * .2 * (1. - day), 1.);
    }
  }
  vec3 r = normalize(back * ray), m = normalize(back * n);
  // over a hall the ice is a lid of its own (effect 2)
  float frame = 1e6;
  if (dot(s.up, SHEET_N) > .985) for (int i = 0; i < 3; i++) {
    vec3 rel = s.q - vec3(signals[4 + i * 4], signals[5 + i * 4], signals[6 + i * 4]);
    if (dot(rel, rel) > 400.) continue;
    float inside = lidEdge(vec2(dot(rel, SHEET_E), dot(rel, SHEET_S)), signals[7 + i * 4]);
    frame = tiled > .5 && inside > 0. ? -1. : min(frame, abs(inside));
  }
  if (frame < 0.) discard;
  if (under > 0.) {
    // from below the sheet glows with the day over it
    float panes = flaws(s.q, s.up, normalize(refract(r, -s.up, 1.)), s.grainy, s.range);
    vec3 light_ = mix(vec3(.02, .13, .24), vec3(.1, .42, .58), .7 * grain(s.q * .3) + .3 * grain(s.q * 1.3)) + vec3(.3, .55, .55) * panes;
    return vec4(light_ * (.3 + .8 * day), 1.);
  }
  // rime dusted over it by the wind: it lies in streams, and their edges are needles
  vec3 along = ${STREAKS};
  float fray = .5, dust = 0., close = tiled < .5 ? 0. : 1. - smoothstep(1.5, 6., s.range);
  // from higher up it is a paler ice, not a scatter of dots
  float far_ = smoothstep(.1, .27, s.grainy);
  if (far_ < 1.) {
    float lie = speck(along, 1., s.grainy) * .6 + speck(along * 3., .33, s.grainy) * .4;
    lie += .36 * (speck(s.q * .07, 14., s.grainy) - .5) + .3 * smoothstep(.6, .0, deep) - .66;
    if (abs(lie) < .22 || close > 0.) fray = speck(along * 9., .11, s.grainy) * .45 + speck(along * 27., .04, s.grainy) * .3 + speck(along * 64., .016, s.grainy) * .25;
    float soft = .03 + .16 * smoothstep(.04, .2, s.grainy);
    dust = smoothstep(-soft, soft, lie + (.36 + .5 * close) * (fray - .5)) * (1. - far_);
  }
  if (far_ > 0.) dust += far_ * .22 * smoothstep(.42, .8, .7 * speck(streak(s.q) * .15, 6.7, s.grainy) + .3 * speck(streak(s.q) * .6, 1.7, s.grainy));
  float light = .1 + .9 * dayAt(n) * (.35 + .65 * max(0., dot(n, sun)));
  float thick = 1. - exp(-deep * .6);
  float tone = smoothstep(0., .22, s.matter);
  vec3 c = mix(vec3(.1, .44, .56), mix(vec3(.003, .026, .085), vec3(.008, .085, .2), tone), thick);
  if (tiled > .5 && s.range < 80.) c += (1. - s.range / 80.) * vec3(.0, .035, .05) * (speck(s.q * .37, 2.7, s.grainy) + speck(s.q * 1.4 + 3., .7, s.grainy) - .8) * thick;
  c *= light;
  if (tiled > .5 && s.range < 140. && dust < .97) {
    // the panes that stand in it, each seen down through the ice
    vec3 in_ = refract(r, m, .763);
    float w = flaws(s.q, s.up, in_, s.grainy, s.range);
    // and strings of bubbles, flat as coins, one over another
    float strings = seen(.05, s.grainy) * smoothstep(.5, .62, grain(s.p));
    if (strings > 0.) {
      float sink_ = max(.25, -dot(in_, m));
      for (float i = 0.; i < 3.; i++) {
        float coin = grain((s.p + in_ * (i * .05 + .02) / sink_) * 32. + i * 7.);
        w += strings * (smoothstep(.76, .8, coin) - .6 * smoothstep(.82, .88, coin)) * (.6 - .17 * i);
      }
    }
    // by night they keep a little light
    c += (vec3(.42, .74, .8) * light + vec3(.015, .16, .2) * (1. - day)) * min(w, 1.2) * smoothstep(.1, .6, deep);
  }
  // the facet's rim is lit from within, as thick glass is
  c += vec3(.02, .3, .46) * exp(-edge * .035) * (.2 + .5 * smoothstep(signals[0], signals[0] - 160., pitFar(s.up)));
  // by night every plate has a glow of its own, deep down
  c += mix(vec3(.004, .045, .1), vec3(.008, .09, .165), tone) * (1. - day);
  if (pressure() < 1.) c += northern_(s.up);
  vec3 mark = marks(s.q, s.up, s.grainy);
  dust *= 1. - min(1., 1.4 * mark.b);
  c += mark;
  // the wind has scoured it: it mirrors, but not like glass
  vec3 rough = vec3(fine(s, 4.), speck(along * 11., .1, s.grainy), 0.) - .5;
  vec3 bent = reflect(ray, normalize(n + mat3(model) * (rough.x * vec3(.07, 0., .03) + rough.y * vec3(-.03, .04, .07))));
  float fresnel = .035 + .965 * pow(1. - max(0., -dot(ray, n)), 5.);
  vec3 sky = horizon(bent) * mix(.35, 1., smoothstep(.5, .0, dot(bent, up)));
  if (tiled > .5 && fresnel > .1 && dust < .9) sky += aurora(bent, skyUp, 1., .4) * smoothstep(.1, .16, fresnel) * (1.5 - 1.3 * day);
  c = mix(c, sky, clamp(fresnel, 0., 1.) * .9);
  vec3 rime = mix(vec3(.42, .6, .95), vec3(.95, .96, .97), day) * (light * 1.12 + .05) * (.89 + .22 * fray) + vec3(.05, .15, .22) * (1. - day);
  if (close > 0. && dust > .01) {
    // near by it is a surface: a bright side and a dark, and blue in the hollows
    vec4 rib = ribbed(s, m);
    // (a sun overhead still falls across them a little)
    vec3 sun_ = back * sun, over = m * dot(sun_, m), across = sun_ - over;
    float facing = dot(rib.xyz - m, over + across * max(1., .5 / max(.1, length(across)))) * smoothstep(-.05, .15, dot(n, sun)) * day;
    vec3 cut_ = rime * (mix(vec3(.62, .73, .84), vec3(.93, .93, .94), smoothstep(0., .5, rib.w)) + 1.7 * facing);
    cut_ += vec3(.03, .09, .12) * (1. - day) * (rib.w - .5) + sunColor(1.) * grains(s, rib.xyz, r) * 2.2 * day;
    rime = mix(rime, max(cut_, 0.), close);
  }
  c = mix(c, rime, dust * .9);
  float glint = max(0., dot(bent, sun));
  c += sunColor(1.) * (pow(glint, 420.) * 1.3 + pow(glint, 40.) * .22) * (1. - dust) * dayAt(n);
  // a hall below shines up through it: its floor, its lamps, the shadows of its ribs
  if (s.wear > .03 && under <= 0.) {
    float soft = .55 + .7 * fine(s, 2.);
    vec3 hall = vec3(.05, .42, .56) * s.wear * .5, up_ = vec3(signals[16], signals[17], signals[18]);
    if (dot(s.up, up_) > .99 && s.range < 130.) {
      vec3 low_ = refract(r, m, .763);
      vec3 q = s.q + low_ * 14. / max(.35, -dot(low_, s.up));
      q += (vec3(fine(s, 1.), fine(s, 2.), grain(s.p * 1.6 + mod(anchor * 1.6, 256.) + 9.)) - .5) * 2.2;
      float x = abs(dot(q, vec3(signals[19], signals[20], signals[21]))), z = dot(q, vec3(signals[22], signals[23], signals[24]));
      float rib = .55 + .45 * smoothstep(.2, 1.2, abs(fract((z + 5.6) / 7.4 + .5) - .5) * 7.4);
      float beads = mix(.6, smoothstep(.36, .0, abs(fract((z + 1.4) / .79) - .5)), seen(.8, s.grainy * 1.5));
      hall = vec3(.1, .7, .75) * exp(-x * x * .09) * .6 + vec3(1., .6, .2) * beads * exp(-pow(abs(x - 5.9), 2.) * .5) * .7;
      hall *= rib * smoothstep(9.4, 8., x) * smoothstep(-6., -3., z) * smoothstep(42., 39., z);
    }
    c += hall * soft * (1. - .85 * dust) * smoothstep(3., 9., deep) * mix(1., .7, day);
  }
  c += vec3(.25, .85, 1.) * exp(-frame * 4.) * .7;
  return vec4(c, 1.);
}`,

  heaven: /* glsl */ `
${aurora}
vec3 heaven(vec3 ray, vec3 up, float day) {
  float h = max(0., dot(up, ray));
  vec3 noon = vec3(.018, .05, .15), night = vec3(.004, .01, .035);
  vec3 c = mix(horizon(ray), mix(night, noon, day), smoothstep(0., .52, pow(h, .7)));
  c += aurora(ray, up, 10., .3 + .4 * fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584))))) * (1.45 - .9 * day);
  // ice in the air: a ring round the sun, and a false sun on either side
  float a = acos(clamp(dot(ray, sun), -1., 1.));
  float ring = a - .384, level_ = dot(ray, up) - dot(sun, up);
  vec3 tint = mix(vec3(1., .6, .4), vec3(.7, .9, 1.), smoothstep(-.012, .02, ring));
  float halo = exp(-ring * ring * (ring < 0. ? 6000. : 500.));
  c += tint * halo * (.1 + .7 * exp(-level_ * level_ * 700.)) * smoothstep(-.05, .1, dot(sun, up)) * day;
  return c;
}`,

  scenery: /* glsl */ `
${ice}
// The pipes of the Night Organ, lit as they sound: \`p\` in the place's frame.
vec3 sounding(vec3 p) {
  // the one that is the ship's speed, and its neighbours less
  float z = p.z, off = (z - params[2]) / 2.2, by = (z - params[4]) / 3.;
  // and those beside the ship stir as it goes by
  float hers = (exp(-off * off) + .35 * exp(-by * by)) * step(.0, z) * params[3];
  // with nobody there it plays to itself, a run down the nave and a chord in the loft
  float t = time * .16, run = fract(t), at_ = mix(44., -6., run), idle = exp(-abs(z - at_) * (z < at_ ? 1.5 : .35)) * step(0., z);
  float ring_ = atan(p.x, -(p.z + 12.)), chord = smoothstep(.0, .06, fract(t - .84)) * exp(-fract(t - .84) * 4.) * step(z, 0.) * (.6 + .4 * sin(ring_ * 20.));
  // light stands in a pipe in knots, as a note does
  float knots = .55 + .45 * cos(p.y * 1.9 - time * 5.);
  vec3 tone = mix(vec3(1., .66, .3), vec3(.4, .95, 1.), clamp(z / 30., 0., 1.));
  return tone * (hers * 2.6 * knots + (idle * 1.5 + chord * 1.8) * (.5 + .5 * knots) * (1. - .7 * params[3]) + .1);
}
void scenery(vec3 from, inout vec3 color, inout float glow) {
  vec3 n = normalize(cross(dFdx(from), dFdy(from))), eye = normalize(from);
  if (dot(n, eye) > 0.) n = -n;
  float grainy = max(length(dFdx(from)), length(dFdy(from))) / unit;
  // some of it stands over the horizon, where it is another hour
  vec3 here = skyUp;
  bool blue = glow < .55 && color.b > color.r, roofed = under > 0. || color.r < .004;
  if (blue) {
    // ice: what is seen in a face is the light bent round inside, old
    // fractures, a little sky, and the sun if it is behind
    mat3 back = transpose(mat3(model));
    vec3 q = back * (from - model[3].xyz);
    float day = dayAt(here), value = dot(color, vec3(.25, .45, .3));
    // a place has a frame of its own, with Y up; what grows is in the planet's
    vec3 up_ = dot(q, q) > 9e4 * unit * unit ? normalize(q) : vec3(0., 1., 0.);
    vec3 body = bare(q, normalize(back * refract(eye, n, .76)), value, grainy, up_ * dot(q, up_));
    vec3 bent = reflect(eye, n);
    float fresnel = .05 + .7 * pow(1. - abs(dot(n, eye)), 4.);
    body = mix(body, horizon(bent) * mix(.6, 1.1, smoothstep(-.2, .5, dot(bent, skyUp))), fresnel * (under > 0. ? .3 : pressure()));
    body += vec3(1., .96, .88) * pow(max(0., dot(bent, sun)), 90.) * .9 * day;
    // thin ice with the sun behind it lights up
    body += vec3(.2, .62, .62) * pow(max(0., dot(eye, sun)), 4.) * (.25 + value) * day;
    color = body; glow = glow * .6 + .1 + .12 * pressure();
    if (params[1] > 0. && params[1] < 99.) color += sounding(q) * (.35 + .65 * value);
  }
  color *= mix(1., .16 + .84 * dayAt(here), dayAt(eyeUp()));
  // rime settles on whatever faces up
  float settled = smoothstep(.55, .8, dot(n, here)) * (blue || glow < .1 ? 1. : 0.) * (roofed ? .12 : 1.);
  color = mix(color, vec3(.92, .94, .95) * mix(.55, 1., pressure()), settled * .88);
  glow *= 1. - settled * .7;
  // the sheet takes the red out of everything: give the warm things some back
  if (under > 0. && !blue && color.r > color.b) { color *= vec3(1.9, 1.2, .8); glow = glow > .55 ? glow * .62 : .4; }
  // by day a lamp is a color, not a hole in the picture
  if (glow > 1. && color.r > color.b * 1.3) { color *= vec3(1., .8, .5); glow = min(glow, 1.5); }
  // lamps gutter a little
  if (glow > 1.) glow *= .92 + .08 * sin(time * 3. + spot.x * 5.);
}`,

  motes: {
    count: 1100, size: 0.0032, drift: [0.79, 0, -0.11],
    glsl: /* glsl */ `
vec4 mote(float id, float day) {
  // diamond dust: each grain flashes as it turns
  float flash = pow(.5 + .5 * sin(time * (1.5 + 3. * id) + id * 90.), 12.);
  return vec4(mix(vec3(.6, .85, 1.), vec3(1., .97, .9), flash) * (.25 + .85 * day), .16 + .84 * flash);
}`,
  },

  effects: [
    { // 1: bands of light on a tine. They slide by how far off its note the ship is, and stand still on it
      add: true,
      vary: 'uv = position.xy;',
      vertex: /* glsl */ `
out vec2 uv;
vec3 shaped(vec3 p) {
  float a = p.x * 6.28318, side = mod(a, 1.0472) - .5236;
  float r = params[0] * (p.y < .465 ? mix(1., .96, p.y / .465) : mix(.96, .84, (p.y - .465) / .535)) * .866 / cos(side);
  return vec3(sin(a) * r, p.y * params[1], cos(a) * r);
}`,
      fragment: /* glsl */ `
in vec2 uv;
void main() {
  writeDepth();
  float off = clamp(params[3], -3., 3.), match = exp(-off * off * .7), held = params[4], lit_ = params[5], near = params[6];
  float km = uv.y * params[1];
  float x = fract(km * .42 - params[2]);
  float wide = mix(.09, .3, match);
  float band = smoothstep(wide, 0., abs(x - .5)) + .35 * smoothstep(.5, 0., abs(x - .5));
  // too slow is violet, too fast is rose, right is the color of the ice
  vec3 tone = mix(vec3(.3, .95, 1.), off < 0. ? vec3(.38, .36, 1.) : vec3(1., .3, .5), smoothstep(.5, 1.6, abs(off)));
  float fill = smoothstep(0., .03, held * 1.04 - uv.y);
  float light = band * near * (.35 + .75 * match) + fill * held * .7 + lit_ * (.5 + .5 * band);
  vec3 n = normalize(cross(dFdx(eye), dFdy(eye)));
  light *= .55 + .6 * pow(1. - abs(dot(n, normalize(eye))), 1.5);
  // unheard, a slow breath runs up it
  light += .16 * smoothstep(.1, 0., abs(fract(time * .11 + params[7] * .3) * 1.3 - uv.y)) * (1. - near);
  light += signals[1] * band * .6;
  float range = length(eye) / unit;
  pixel = vec4(mix(tone, vec3(.85, 1., 1.), max(fill * .7, lit_ * .6)) * light, (1. - veil(range)) * smoothstep(1., .93, uv.y) * smoothstep(.0, .09, uv.y));
}`,
    },
    { // 2: the lid of a hall: clear ice that melts from its middle
      vary: 'uv = position.xy; at_ = shaped(position);',
      vertex: /* glsl */ `
out vec2 uv; out vec3 at_;
vec3 shaped(vec3 p) {
  float a = p.x * 6.28318, r = 1e6;
  for (float k = 0.; k < 7.; k++) {
    float b = k * .8976 + .3 * sin(k * 2.1), c = cos(a - b);
    if (c > .05) r = min(r, params[0] * (.88 + .14 * sin(k * 3.7 + 1.)) / c);
  }
  return vec3(cos(a) * r * p.y * 1.004, 0., sin(a) * r * p.y * 1.004);
}`,
      fragment: /* glsl */ `
in vec2 uv; in vec3 at_;
${lids} ${ice} ${flaws} ${aurora}
void main() {
  writeDepth();
  float grainy = max(length(dFdx(eye)), length(dFdy(eye))) / unit, range = length(eye) / unit;
  float inside = lidEdge(at_.xz, params[0]) / params[0];
  vec3 ray = -normalize(eye), up = skyUp;
  vec3 q = transpose(mat3(model)) * (-eye - model[3].xyz);
  vec3 p = q.xyz + vec3(7., 0., 3.);
  // it opens along its own cracks
  float melt = inside + .22 * (grain(p * .45) - .5) + .1 * (grain(p * 1.9) - .5);
  float hole = 1.08 - params[1] * 1.12;
  if (melt > hole) discard;
  float off = (hole - melt) * params[0], opening = smoothstep(.0, .05, params[1]);
  float rim = (smoothstep(.22, .0, off) + .3 * smoothstep(1.4, .0, off) * grain(p * 5.)) * opening;
  vec3 in_ = transpose(mat3(model)) * refract(ray, under > 0. ? -up : up, .763);
  float w = .9 * flaws(p, normalize(transpose(mat3(model)) * up), in_, grainy, range);
  float day = dayAt(skyUp), light = .1 + .9 * day;
  vec3 bent = reflect(ray, under > 0. ? -up : up);
  float fresnel = .04 + .96 * pow(1. - abs(dot(ray, up)), 5.);
  vec3 c = mix(vec3(.05, .24, .38), vec3(.6, .88, .95), clamp(w, 0., 1.)) * light;
  float a = clamp(.34 + .5 * w, 0., .92) * mix(1., .55, params[1]);
  if (under <= 0.) {
    vec3 sky = horizon(bent) + (fresnel > .1 ? aurora(bent, skyUp, 2., .5) * (1.4 - 1.2 * day) : vec3(0.));
    c = mix(c, sky, fresnel * .9); a = mix(a, 1., fresnel * .9);
    float glint = max(0., dot(bent, sun));
    c += sunColor(1.) * (pow(glint, 700.) * 3. + pow(glint, 40.) * .2) * day;
  }
  float edge = exp(-inside * params[0] * 5.);
  c += vec3(.25, .85, 1.) * (edge * .5 + rim * 1.6); a = max(a, max(edge * .8, rim));
  c = mix(c, horizon(ray), veil(range) * (1. - smoothstep(0., .2, under)));
  pixel = vec4(sink(c, range), a);
}`,
    },
    { // 3: the ring that runs out over the ice when a fork answers
      add: true,
      vary: 'uv = position.xy;',
      vertex: /* glsl */ `
out vec2 uv;
vec3 shaped(vec3 p) {
  float a = p.x * 6.28318, r = params[0] - pow(p.y, 2.) * min(params[0], 9.);
  return vec3(cos(a) * r, .12 + .7 * sin(3.1416 * min(1., p.y * 4.)) * (1. - params[1]), sin(a) * r);
}`,
      fragment: /* glsl */ `
in vec2 uv;
void main() {
  writeDepth();
  float comb = .7 + .3 * grain(vec3(cos(uv.x * 6.283) * 40., sin(uv.x * 6.283) * 40., time));
  float a = exp(-uv.y * 5.) * comb * (1. - params[1]) * smoothstep(0., .1, uv.y);
  pixel = vec4(mix(vec3(.1, .6, .9), vec3(.6, 1., 1.), exp(-uv.y * 9.)) * a, 1. - .7 * veil(length(eye) / unit));
}`,
    },
    { // 4: powder. 0 comes off a wall behind a burn, 1 bursts out of the sheet, 2 is blown off a crest
      vary: 'uv = position.xy;',
      vertex: /* glsl */ `
out vec2 uv;
vec3 shaped(vec3 p) {
  float t = params[0];
  if (params[1] > 1.5) return vec3(p.x * 17., (p.y - .5) * (1.2 + 5. * p.x) + .4 * sin(p.x * 6. - time) * p.x + 1.4 * p.x, sin(p.x * 5. - time * .8 + params[2]) * 1.4 * p.x);
  float grow = 1. - exp(-t * 1.1);
  if (params[1] > .5) return vec3((p.x - .5) * (2. + 5. * grow), p.y * (1. + 4.5 * grow) - .3 - .25 * t, 0.);
  // it lets go at the top, and spreads where it lands
  float down = 1. - p.y;
  return vec3((p.x - .5) * (3. + (2. + 5. * down) * grow), .6 - down * (1.4 + params[3] * grow) - .25 * t * p.y, (.6 + 1.6 * down) * grow * sin(p.x * 9. + p.y * 5.));
}`,
      fragment: /* glsl */ `
in vec2 uv;
void main() {
  writeDepth();
  float t = params[0], day = dayAt(skyUp), range = length(eye) / unit;
  vec2 c = uv - .5;
  float a;
  vec3 p;
  if (params[1] > 1.5) {
    p = vec3(uv.x * 5. - time * .9, uv.y * 2.2 * (.4 + uv.x), params[2] * 5. + time * .1);
    a = smoothstep(.4, .85, mist(p) + .25 * (1. - uv.x) - abs(c.y) * .7) * (1. - uv.x) * smoothstep(0., .04, uv.x) * smoothstep(.5, .25, abs(c.y)) * .75;
  } else {
    p = vec3(uv * vec2(5., 5.) + vec2(0., t * (params[1] > .5 ? -.35 : .5)), params[2] * 3. + t * .16);
    a = smoothstep(.5, .7, mist(p) + .2 * (1. - 5. * c.x * c.x) + .1 * (1. - uv.y)) * smoothstep(.5, .25, abs(c.x)) * smoothstep(1., .75, uv.y) * smoothstep(.06, .24, uv.y) * (1. - smoothstep(2.5, 7., t));
  }
  // each grain catches the sun now and then
  float spark = smoothstep(.8, .95, grain(p * 113.)) * seen(.02, max(length(dFdx(eye)), length(dFdy(eye))) / unit);
  vec3 color = mix(vec3(.5, .68, .86), vec3(.96, .97, .97), smoothstep(.4, .9, mist(p + .4))) * (.14 + .9 * day) + vec3(1., .95, .8) * spark * 1.4 * (.2 + day);
  color = mix(color, horizon(-normalize(eye)), veil(range));
  pixel = vec4(sink(color, range), clamp(a * smoothstep(.2, 1.5, range), 0., .95));
}`,
    },
    { // 5: a string of the harp, sounding
      add: true,
      vary: 'uv = position.xy;',
      vertex: /* glsl */ `
out vec2 uv;
vec3 shaped(vec3 p) {
  float a = p.x * 6.28318, r = .05 + .34 * params[0] * sin(p.y * 3.14159) * (.75 + .25 * sin(p.y * 18.85 + time * 9.));
  return vec3(cos(a) * r, p.y * params[1], sin(a) * r * .35);
}`,
      fragment: /* glsl */ `
in vec2 uv;
void main() {
  writeDepth();
  vec3 n = normalize(cross(dFdx(eye), dFdy(eye)));
  float edge = pow(1. - abs(dot(n, normalize(eye))), 1.4);
  vec3 tone = mix(vec3(1., .72, .3), vec3(.4, .95, 1.), params[2] / 19.);
  pixel = vec4(tone * params[0] * (.25 + 1.3 * edge), 1. - veil(length(eye) / unit));
}`,
    },
    { // 6: the day falling in through an open lid
      add: true,
      vary: 'uv = position.xy; at_ = shaped(position);',
      vertex: /* glsl */ `
out vec2 uv; out vec3 at_;
vec3 shaped(vec3 p) {
  float a = p.x * 6.28318, r = params[0] * params[1] * .8;
  float down = p.y * 15.;
  return vec3(cos(a) * r, 0., sin(a) * r) * (1. + .12 * p.y) + vec3(0., -down, 0.);
}`,
      fragment: /* glsl */ `
in vec2 uv; in vec3 at_;
void main() {
  writeDepth();
  if (under <= 0.) discard;
  vec3 n = normalize(cross(dFdx(eye), dFdy(eye)));
  float face = abs(dot(n, normalize(eye))), a = uv.x * 6.28318;
  float ray = grain(vec3(cos(a) * 4., sin(a) * 4., time * .07)) * .6 + grain(vec3(cos(a) * 11., sin(a) * 11., time * .1)) * .4;
  float light = smoothstep(.3, .75, ray) * smoothstep(0., .5, face) * pow(1. - uv.y, 1.3) * params[1] * (.15 + .85 * dayAt(skyUp));
  pixel = vec4(vec3(.5, .85, .95) * light * .5, exp(-length(eye) / unit * MURKY));
}`,
    },
    { // 7: a light that stands up out of the ice, and can be seen from space
      add: true,
      vary: 'uv = position.xy;',
      vertex: /* glsl */ `
out vec2 uv;
vec3 shaped(vec3 p) {
  float a = p.x * 6.28318, r = params[0] * (.75 + (params[3] > .5 ? 1.2 : .5) * p.y);
  return vec3(cos(a) * r, p.y * params[1], sin(a) * r);
}`,
      fragment: /* glsl */ `
in vec2 uv;
void main() {
  writeDepth();
  vec3 n = normalize(cross(dFdx(eye), dFdy(eye)));
  float a = uv.x * 6.28318, face = abs(dot(n, normalize(eye))), km = uv.y * params[1], range = length(eye) / unit;
  float ray = grain(vec3(cos(a) * 3., sin(a) * 3., km * .05 - time * .5 + params[4])) * .6 + .4 * grain(vec3(cos(a) * 9., sin(a) * 9., km * .11 - time * .9));
  // the high note climbs in it, a ring at a time
  float ring_ = params[3] > .5 ? .7 : .5 + .5 * smoothstep(.75, 1., sin(km * .52 - time * 2.6));
  vec3 tone = params[3] > .5 ? mix(vec3(1., .8, .5), vec3(.5, .9, 1.), uv.y) : mix(vec3(.75, 1., 1.), vec3(.25, .7, 1.), uv.y);
  float night_ = 1. - .55 * dayAt(skyUp);
  // seen from far off it holds together, close by it is hardly there
  float light = smoothstep(.2, .75, ray) * smoothstep(0., .6, face) * pow(1. - uv.y, 1.7) * smoothstep(0., .03, uv.y) * params[2] * ring_ * night_;
  pixel = vec4(tone * light * mix(.55, 1., smoothstep(20., 120., range)), 1. - .7 * veil(range));
}`,
    },
  ],
};
