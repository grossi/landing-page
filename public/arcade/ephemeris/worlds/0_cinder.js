// Cinder Sound, the cracked bell. What each part means: web/shaders/world.js.
// Several of its shaders need the same few functions, so each is guarded.
const once = (name, text) => `
#ifndef ${name}
#define ${name}
${text}
#endif
`;

const heat = once('HEAT', /* glsl */ `
// what a thing glows with at heat t: 0 cold, .5 orange, 1 white
vec3 ember(float t) {
  vec3 c = mix(vec3(0.), vec3(.5, .045, .008), smoothstep(.0, .25, t));
  c = mix(c, vec3(1.02, .26, .03), smoothstep(.2, .52, t));
  c = mix(c, vec3(1.12, .6, .17), smoothstep(.5, .8, t));
  return mix(c, vec3(1.25, 1.02, .72), smoothstep(.78, 1.1, t));
}`);

// where things lie, and when: the same numbers as src/worlds/0_cinder.blood
const lie = once('LIE', /* glsl */ `
const vec3 MOUTH = vec3(.20535195, .15643447, .96610498), BACK = vec3(.97119294, -.1545085, -.18141498), SIDE = vec3(.12089187, .97552826, -.18365667);
const float SPEED = 26., TOLL = 30., BALL = 620.;
float bowl(float r) {
  if (r > 102.) return 0.;
  float h = -8.5 * (1. - smoothstep(22.5, 25., r));
  for (int k = 0; k < 5; k++) h -= 4.2 * (1. - smoothstep(87. - 13. * float(k), 90. - 13. * float(k), r));
  return h;
}
float fromMouth(vec3 up) { float c = distance(up, MOUTH); return c * (1. + c * c / 24.) * BALL; }
// seconds since the last ring passed
float since(float r) { return mod(signals[0] - r / SPEED + 120., TOLL); }
// how loud a ring is: it fades on its way, and gathers as it closes on the far
// side, FAR km off as rings count it, round the mouth that was stopped
const float FAR = 1446.;
float loud_(float r) { return exp(-r / 900.) + .9 * exp((r - FAR) / 150.); }
// the bell there, from when the rings meet: cinder_hum in the Blood
float hum() { float s = since(FAR); return smoothstep(0., .7, s) * exp(-s * .34); }
`);

const rows = once('ROWS', /* glsl */ `
// The pipe of basalt a point is in, \`wide\` km across: x is how far it is to
// the pipe's side, y the pipe's own number, zw where in it, in widths.
vec4 rows(vec3 up, float wide) {
  vec3 m = vec3(dot(up, MOUTH), dot(up, BACK), dot(up, SIDE)), a = abs(m);
  float side = 0.;
  if (a.x >= a.y && a.x >= a.z) m = m.yzx;
  else if (a.y >= a.z) { m = m.zxy; side = 17.; }
  else side = 34.;
  if (m.z < 0.) side += 51.;
  vec2 p = BALL * atan(m.xy / m.z) / (wide * vec2(1., 1.7320508));
  vec2 c = floor(p + .5), c2 = floor(p) + .5, o = (p - c) * vec2(1., 1.7320508), o2 = (p - c2) * vec2(1., 1.7320508);
  if (dot(o2, o2) < dot(o, o)) { o = o2; c = c2; }
  vec2 b = abs(o);
  return vec4((.5 - max(b.x, dot(b, vec2(.5, .8660254)))) * wide, texture(atlas, (mod(c * 2., 256.) + .5 + side) / 256.).r, o);
}`);

const plates = once('PLATES', /* glsl */ `
// Plates of crust, \`f\` to a km: x is how far it is to the next, y the plate's
// own number.
vec2 plates(vec3 p, float f) {
  p *= f;
  vec3 base = floor(p - .5);
  float a = 9., b = 9., own = 0.;
  for (int i = 0; i < 8; i++) {
    vec3 c = base + vec3(i & 1, (i >> 1) & 1, i >> 2);
    vec2 r = texture(atlas, (c.xy + vec2(37., 17.) * c.z + .5) / 256.).rg;
    vec3 o = c + .5 + .7 * (vec3(r, fract(r.x * 7.3 + r.y * 3.1)) - .5) - p;
    float d = dot(o, o);
    if (d < a) { b = a; a = d; own = fract(r.x * 5.7 + r.y * 9.1); }
    else if (d < b) b = d;
  }
  return vec2(sqrt(b) - sqrt(a), own);
}`);

export default {
  air: [0.2, 0.115, 0.27], night: [0.135, 0.095, 0.16], thick: 0.62,
  murk: [0.9, 0.25, 0.04], murky: 0.9,

  // the same sums as cinder_wave in src/worlds/0_cinder.blood
  wave: /* glsl */ `
${lie}
float wave(vec3 q) {
  float r = fromMouth(normalize(q));
  float h = bowl(r) + .09 * sin(dot(q, vec3(.42, .38, -.51)) + .5 * time) + .06 * sin(dot(q, vec3(-.9, .77, .6)) + .7 * time);
  float s = since(r);
  float near = min(s, TOLL - s) * SPEED / 2.6;
  return h + .9 * exp(-near * near);
}`,

  surface: /* glsl */ `
${lie} ${heat} ${rows}
float wave(vec3 q);
vec4 flood(in Site s, vec3 n, vec3 ray, float deep);
// (not even asked for where a pixel is too broad to show it)
float fine_(in Site s, float f) { return s.grainy * f < 1. ? fine(s, f) : .5; }
vec4 rows_(in Site s, float wide, float size) { return size > s.grainy ? rows(s.up, wide) : vec4(.5 * wide, .5, 0., 0.); }
void surface(in Site s, inout Skin k) {
  float r = fromMouth(s.up), tau = since(r);
  float over = s.height - level - wave(s.up * stretch);
  // ash is laid in long streaks, down the wind
  vec3 lee = s.q - SIDE * dot(s.q, SIDE) * .86;
  float streak = .6 * mix(.5, grain(lee * .06), seen(16., s.grainy)) + .4 * mix(.5, grain(lee * .19 + 9.), seen(5., s.grainy));
  float ash = smoothstep(.42, .82, s.matter + .75 * (streak - .5) * smoothstep(.4, .5, s.matter)), glass = 1. - smoothstep(.1, .3, s.matter);
  float show = seen(.3, s.grainy), wall = 1. - smoothstep(.45, .8, s.flat_);
  vec4 thin = rows_(s, .6, .3), big = rows_(s, 1.8, 1.2), hair = rows_(s, .2, .12);
  float joint = (1. - smoothstep(.0, .035, thin.x)) * show;
  float seam = (1. - smoothstep(.0, .012, hair.x)) * seen(.12, s.grainy);
  // on a wall the pipes are seen from the side: flutes, side by side, counted
  // round the mouth, along the rift, or across it, whichever way the wall runs
  float steep = wall * show, round_ = 0., lit_ = joint;
  if (steep > 0.) {
    float ring_ = 13. * floor((r + 7.) / 13.) + 2., lee_ = dot(s.up, SIDE);
    bool facing_ = abs(dot(s.n, SIDE) - s.flat_ * lee_) > .7 * sqrt(max(0., 1. - s.flat_ * s.flat_));
    float along = r < 104. ? atan(lee_, dot(s.up, BACK)) * max(ring_, 23.)
      : facing_ ? BALL * atan(dot(s.up, BACK), dot(s.up, MOUTH)) * (.125 + .125 * floor(8. * sqrt(1. - lee_ * lee_))) : BALL * asin(lee_);
    float flute = fract(along / .62), which = floor(along / .62);
    round_ = sqrt(max(0., 1. - pow(abs(flute * 2. - 1.), 2.4)));
    joint = mix(joint, 1. - smoothstep(.0, .3, round_), steep);
    seam *= 1. - steep;
    thin.y = mix(thin.y, hash(mod(which, 511.) + 3.), step(.5, steep));
    // fire shows in every joint of a floor; down a wall it comes in a few runs
    float runs = step(.74, hash(mod(which, 511.) + 9.)) * (1. - smoothstep(.2, .62, round_)) * smoothstep(.42, .62, grain(vec3(which * 1.7, s.height * .5, 3.))) * seen(.08, s.grainy);
    lit_ = mix(joint, runs, steep);
  }
  float rough = fine_(s, 4.), small = fine_(s, 16.), least = fine_(s, 64.), grit = .6 * small + .4 * least;
  float broad = mix(.5, grain(s.q * .11), seen(9., s.grainy));

  // basalt: each pipe its own dark, broken across every so often
  float own = mix(.5, thin.y, show) * .6 + mix(.5, big.y, seen(1.2, s.grainy)) * .4;
  vec3 basalt = mix(vec3(.055, .055, .07), vec3(.2, .185, .21), own * .75 + rough * .25);
  float breaks = smoothstep(.86, 1., bands(s.height * .4 + thin.y * 9.)) * wall * seen(1., s.grainy);
  float cuts = smoothstep(.93, 1., bands(s.height * .7 + thin.y * 23. + .3 * rough)) * steep * seen(.5, s.grainy);
  basalt *= (.72 + .56 * grit) * (1. - .3 * breaks * show) * (1. - .75 * joint) * (1. - .35 * seam) * (1. - .55 * cuts) * (1. + .4 * steep * smoothstep(.75, .98, round_));
  vec3 dust = mix(vec3(.2, .185, .23), vec3(.42, .39, .43), .75 * streak + .25 * rough) * (.85 + .3 * grit);
  float drift = smoothstep(.5, .85, rough * .5 + broad * .7 - .1) * smoothstep(.8, .97, s.flat_) * (1. - glass);
  vec3 c = mix(basalt, dust, max(ash * smoothstep(.5, .8, s.flat_), drift * .4 * (1. - joint)));
  c = mix(c, vec3(.03, .029, .044) * (.8 + .5 * rough), glass * .92);
  k.color = c;
  // far off, the slopes a shine is read from are too rough for it
  k.shine = (glass * .5 + .12 * (1. - ash)) * mix(.12, 1., 1. - smoothstep(12., 45., s.range));
  k.bump = (1. - ash) * (1. - glass) * (.16 * round_ * steep + .03 * (1. - steep) * (thin.y - .5) * thin.z - .02 * joint * (1. - steep) - .006 * seam) + .012 * rough * (1. - glass) + .003 * small + .001 * least;

  // the lava lights what stands beside it
  float near = s.wear * s.wear * exp(-max(0., over) / 5.5) * (.3 + .7 * wall);
  k.glow += vec3(1., .27, .045) * near * (.1 + 3.6 * c);
  // and while fire stands on it after a toll, that does, much higher up
  float blaze = smoothstep(0., .7, tau) * (1. - smoothstep(1.6, 4.8, tau)) * s.wear * s.wear;
  if (blaze > 0.) k.glow += vec3(1., .37, .07) * (.03 + 2.8 * c) * blaze * exp(-max(0., over) / 13.) * (.4 + .6 * wall) * (.35 + 1.1 * grain(vec3(s.q.xy, s.q.z + s.q.x) * .13 + vec3(0., 0., time * 2.3)));
  // the ash overhead hands down what light it has, and by night the stars do
  float dayside = dayAt(normalize(mat3(model) * s.up));
  k.glow += max(c, .085) * 1.2 * mix(vec3(.55, .5, .8), vec3(.42, .35, .48) * pressure(), dayside);
  if (r < 112.) {
    // the terraces: each lip has caught the light of the throat, and holds
    // more of it the further down it is
    float down = 0.;
    for (int i = 0; i < 6; i++) {
      float x = r - (i == 5 ? 25.5 : 90.5 - 13. * float(i));
      down += exp(-x * x / 1.6) * (.16 + .13 * float(i)) + .5 * exp(-max(0., -x) / 3.) * step(x, 0.) * exp(-r / 60.);
      k.color *= 1. - .45 * exp(-(x + 2.4) * (x + 2.4) / 3.);
    }
    k.glow += vec3(1., .27, .06) * (down * (.12 + 2. * c) + exp(-r / 40.) * (.06 + 1.6 * c));
  }
  // glass is thin, and where it has cracked the fire shows, dull and red
  if (glass > 0.) {
    float vein = abs(grain(s.q * .05) + .22 * grain(s.q * .31) - .61);
    k.glow += vec3(.85, .13, .03) * smoothstep(.014 + s.grainy * .004, .0, vein) * seen(12., s.grainy) * glass * (.25 + .5 * rough);
  }
  // the toll: a front of light, then the joints behind it burning down
  float width = max(.9, s.grainy * 1.3), front = min(tau, TOLL - tau) * SPEED / width, loud = loud_(r);
  k.glow += vec3(1., .6, .3) * exp(-front * front) * loud * .75 * min(1., 2.6 / width + .3);
  k.glow += ember(.95 * exp(-tau * .5)) * mix(.07, lit_, show) * loud * (1. - ash * .8);
  if (r > FAR - 120.) {
    float o = fromMouth(-s.up);
    k.glow += vec3(1., .42, .12) * (hum() * (.9 * exp(-o * o / 700.) + .3 * exp(-o / 60.)) + .16 * exp(-(o - 19.) * (o - 19.) / 14.)) * (.3 + 2. * c);
  }
  // from a distance: the makers' lamps by the rift, brightest at night
  float afar = tiled < .5 ? 1. : smoothstep(16., 60., s.range);
  if (afar > 0. && s.wear > .02 && s.wear < .75) {
    vec4 post = rows(s.up, 15.);
    float lamp_ = step(.45, post.y) * exp(-dot(post.zw, post.zw) * 225. / (.08 + .6 * s.grainy * s.grainy)) * min(1., 1. / (.5 + .2 * s.grainy)) * smoothstep(.02, .12, s.wear) * (1. - smoothstep(.4, .75, s.wear));
    k.glow += vec3(.5, 1.1, 1.05) * lamp_ * afar * (1. - .8 * dayside) * seen(9., s.grainy);
  }
  if (tiled < .5) {
    // from space: the lit air over the mouth, and in the wake of a ring
    k.glow += vec3(1., .36, .1) * (.75 * exp(-r / 26.) + .2 * exp(-r / 85.));
    k.glow += vec3(1., .3, .06) * .2 * exp(-tau * SPEED / 38.) * loud;
  } else if (over < 0.) {
    // far off the mesh is too coarse for the rift and would cover the lava
    Site f = s;
    f.flat_ = 1.;
    float show_ = smoothstep(0., .5, -over) * smoothstep(12., 30., s.range);
    if (show_ > 0.) {
      k.color *= 1. - show_;
      k.glow = mix(k.glow, flood(f, s.up, s.up, -over).rgb, show_);
    }
  }
}`,

  flood: /* glsl */ `
${lie} ${heat} ${plates}
vec4 flood(in Site s, vec3 n, vec3 ray, float deep) {
  float r = fromMouth(s.up), tau = since(r);
  // it runs toward the mouth from both ends of the rift, and lies in the throat
  vec3 run = r < 24. ? vec3(.12, 0., .1) : dot(s.up, BACK) > 0. ? -BACK : BACK;
  vec3 p = s.p - run * time * .3;
  float broad = mix(.5, grain(s.q * .16 - run * time * .048), seen(6., s.grainy)), fall = smoothstep(.08, .4, 1. - s.flat_);
  float warm = clamp(.12 + .62 * smoothstep(1., 9., deep) + .9 * (broad - .5) + .35 * smoothstep(50., 20., r) + .2 * fall, 0., 1.) + .4 * smoothstep(25., 6., r);
  float some = seen(1.4, s.grainy), few = seen(.3, s.grainy);
  vec3 swirl = some > 0. ? vec3(grain(p * 1.), grain(p * 1. + 31.), grain(p * 1. + 77.)) - .5 : vec3(0.);
  vec2 a = some > 0. ? plates(p + swirl * 1.1, .5) : vec2(.3, .5);
  // plates of crust: none where it is hottest, one unbroken skin by the shore
  float there = smoothstep(warm - .12, warm + .06, a.y);
  float plate = mix(1. - warm, there * smoothstep(.02, .02 + .2 * (1.2 - warm), a.x), some);
  // (cracks are only in the crust, and what is drawn out only where it is open)
  float crack = few > 0. && plate > 0. ? (1. - smoothstep(.0, .09, plates(p + swirl * .6, 2.).x)) * few : 0.;
  float drawn = .5;
  if (few > 0. && plate < 1.) {
    // drawn out along the flow
    vec3 q = p - run * dot(p, run) * (r < 24. ? 0. : .8) + swirl * .5;
    drawn = .55 * mix(.5, grain(q * 2. + 5.), few) + .3 * mix(.5, grain(q * 5.), seen(.2, s.grainy)) + .15 * mix(.5, grain(q * 13.), seen(.08, s.grainy));
  }
  float skin = .6 * grain(p * 8.) + .4 * grain(p * 16.);
  float t = mix(.4 + .34 * warm + .75 * (drawn - .5) + .12 * (skin - .5) * few, .06 + .12 * warm + crack * (.14 + .25 * warm), plate);
  // (its front is a km or two deep: a line across the lava would look cut)
  t += .3 * exp(-tau * .8) * smoothstep(0., .09, tau) * loud_(r) * (1. - .4 * plate);
  return vec4(ember(t) + vec3(.035, .03, .036) * plate * (.4 + 1.2 * skin), 1.);
}`,

  heaven: /* glsl */ `
${lie} ${heat}
vec3 heaven(vec3 ray, vec3 up, float day) {
  float slope = dot(up, sight), h = max(0., dot(up, ray)), light = day;
  vec3 color = mix(horizon(ray), mix(vec3(.02, .014, .035), vec3(.105, .075, .16), light), 1. - exp(-h * 3.2));
  // the sun is near enough to fill a third of the sky, and too dimmed by ash
  // to dazzle: where the real one is, seen from here (planet km). Only over
  // the home world, whose radius is 395
  vec3 way = sun * length(sun * 1505. - up * (radius + altitude));
  float far_ = length(way), toward = dot(ray, way) / far_, rim = cos(sunWide);
  float disc = smoothstep(rim - .004, rim + .004, toward) * step(abs(radius - 395.), .5), deep_ = clamp((toward - rim) / (1. - rim), 0., 1.);
  float boil = grain(cross(ray, way) / far_ * 7. + time * .02) - .5;
  color = mix(color, mix(vec3(.3, .12, .15), vec3(.58, .29, .24), pow(deep_, .45) + .35 * boil) * (.15 + .85 * light), disc * .8 * smoothstep(-.02, .3, h + .1));
  color += vec3(.12, .05, .05) * smoothstep(rim - .35, rim, toward) * (1. - disc) * light;
  // a ceiling of ash, lit from under by whatever burns below it
  mat3 home = transpose(mat3(model));
  vec3 here = normalize(home * up), to = normalize(home * sight), at = here * (stretch + altitude / unit);
  float show = smoothstep(.03, .22, h);
  if (show > 0.) {
    vec3 q = at + to * 13. / max(h, .05), d = normalize(q);
    float r = fromMouth(d), off = abs(dot(d, SIDE)) * BALL;
    float ash = mist(q * .045 + vec3(time * .004, 0., 0.)) * .62 + mist(q * .14 + vec3(0., time * .012, 0.)) * .38;
    float thick = smoothstep(.38, .7, ash);
    float under_ = .75 * exp(-off / 26.) + 1.3 * exp(-r / 60.);
    vec3 cloud = mix(vec3(.045, .032, .055), mix(vec3(.26, .2, .28), vec3(.42, .22, .22), .8 * disc), light * (.3 + .7 * (1. - thick)));
    cloud += vec3(1., .3, .07) * under_ * (.25 + .75 * thick) * .55;
    color = mix(color, cloud, thick * show * .85);
  }
  // what stands up behind the horizon where the mouth is: its smoke
  vec3 mouth = normalize(MOUTH - here * dot(MOUTH, here) + 1e-5), side = cross(here, mouth);
  float away = fromMouth(here), ahead = dot(to, mouth);
  if (ahead > .05 && away > 60.) {
    float climb = slope / ahead * away + altitude / unit + away * away * -.0008, across = dot(to, side) / ahead * away;
    float up_ = clamp(climb / 150., 0., 1.4);
    float wide = 20. + 85. * up_ * up_ + 14. * up_, off_ = abs(across - 70. * up_ * up_) / wide;
    // (no puff reaches farther out than this, or higher)
    if (off_ < 1.85 && up_ < 1.35) {
      vec3 roll = vec3(across * .02 + up_ * .7, climb * .02 - time * .025, 3.);
      float puff = mist(roll) * .5 + mist(roll * 3.1 + vec3(0., -time * .05, 0.)) * .5;
      float body = 1. - smoothstep(.55, 1., off_ + (.5 - puff) * 1.7);
      vec3 smoke = mix(vec3(.05, .035, .055), vec3(.25, .19, .26), light * (.4 + .6 * puff)) + vec3(1., .3, .07) * exp(-max(0., climb + 10.) / 17.) * (.12 + 2.6 * puff * puff);
      smoke = mix(horizon(ray), smoke, exp(-away / 380.));
      color = mix(color, smoke, clamp(body, 0., 1.) * smoothstep(1.35, .8, up_) * smoothstep(60., 110., away) * exp(-away / 420.));
    }
  }
  // the front of a toll, where it stands against the sky (see effect 1)
  float tau = since(away);
  for (int i = 0; i < 2; i++) {
    float gap = i == 0 ? (TOLL - tau) * SPEED : tau * SPEED, face = i == 0 ? ahead : -ahead;
    if (face < .08 || (i == 0 && gap > away)) continue;
    float s = gap / face, high = s * slope + altitude / unit - s * s / 1240.;
    float fold = .6 * grain(vec3(dot(to, side) * s * .35, high * .1 - time * .8, 2.)) + .4 * grain(vec3(dot(to, side) * s * 1.3, high * .27 - time * 2., 9.));
    color += vec3(1., .45, .16) * pow(max(0., 1. - max(0., high + 3.) / (6. + 15. * fold)), 2.2) * .7 * exp(-s / 60.) * smoothstep(0., 3., gap) * smoothstep(.08, .4, face) * smoothstep(-7., -2., high);
  }
  return color;
}`,

  scenery: /* glsl */ `
${lie} ${heat}
void scenery(vec3 from, inout vec3 color, inout float glow) {
  vec3 at = from - model[3].xyz, n = normalize(cross(dFdx(from), dFdy(from)));
  if (dot(n, from) > 0.) n = -n;
  // a place's model stands at its own floor; growth is told from the middle
  // of the world, and a thing that moves from its own foot
  float size = length(model[1].xyz), high = dot(at, model[1].xyz) / (size * unit), near = 1., blaze = 0.;
  bool grown = length(at) > 300. * unit;
  vec3 p = transpose(mat3(model)) * at / (size * size);
  if (grown) {
    high = length(at) / unit - stretch;
    p /= unit;
    vec3 d = normalize(transpose(mat3(model)) * at);
    float r = fromMouth(d), tau = since(r);
    near = max(exp(-abs(dot(d, SIDE)) * BALL / 30.), exp(-r / 50.));
    blaze = near * smoothstep(0., .7, tau) * (1. - smoothstep(1.6, 4.8, tau)) * exp(-max(0., high - level) / 13.);
    // every plant is given a tint of its own: keep its light, not its hue, or
    // stone goes pink
    if (own_.r > .1) color *= dot(own_, vec3(.333)) / own_;
  } else if (size < .95 * unit) high += 5.;
  float range = length(from) / unit, show = seen(.12, range * .0014);
  float grit = grain(p * 3.) * .5 + grain(p * 11.) * .5;
  color *= mix(1., .62 + .76 * grit, show * step(glow, 1.1));
  // slag, still soft: a dark skin that has split over what is hot inside
  if (abs(glow - 1.55) < .01) {
    float split = abs(grain(p * 3.1 + 5.) + .5 * grain(p * 7.3) - .75), dull = grain(p * 11.);
    color = ember(mix(.95 - 3.4 * split, .1 + .3 * dull, smoothstep(.04, .2, split)));
    glow = 1.2;
  }
  // the lamps down into the mouth: light runs along them to the throat, faster
  // as it breathes in, and all are lit as it tolls
  if (abs(glow - 1.35) < .01) {
    float off_ = length(p.xz), in_ = smoothstep(16., 26., signals[0]);
    glow = .9 + 1.6 * pow(.5 + .5 * sin(off_ * .33 + time * (2.2 + 2.6 * in_)), 6.) + 1.4 * exp(-signals[0] * .8);
  }
  // the strokes on the bell in the second mouth: light climbs them as it hums
  if (abs(glow - 1.45) < .01) {
    float s_ = since(FAR), lit_ = smoothstep(-2., 2., 30. * smoothstep(0., 2.6, s_) - p.y) * exp(-s_ * .2);
    glow = .22 + 2.5 * lit_;
    color = mix(color * vec3(1., .5, .35), color, lit_);
  }
  if (glow > .05 && glow < 1.1 && !grown) {
    // ribs in the lanterns' paper, and in the first bell the makers' tally:
    // a stroke for every toll it was to ring
    color *= 1. - .25 * smoothstep(.75, 1., .5 + .5 * cos(p.y * 9.)) * show;
    if (color.r > 2.6 * color.b) {
      vec2 at_ = vec2(atan(p.x, p.z) * 16., p.y * 1.15), in_ = fract(at_) - .5;
      float stroke = step(abs(in_.x + in_.y * .25), .11) * step(abs(in_.y), .34) * step(.22, hash(dot(floor(at_), vec2(1., 57.))));
      color *= 1. + 1.1 * stroke * show;
    }
  }
  // basalt is jointed across as well as down, chipped along every joint, and
  // catches what light there is on its edges
  float stone = (1. - smoothstep(.0, .05, glow)) * (1. - smoothstep(.09, .15, abs(color.r - color.g) + abs(color.b - color.g) * .6));
  if (grown && stone > 0.) {
    float side_ = 1. - smoothstep(.35, .6, abs(dot(n, skyUp))), close_ = seen(.09, range * .0014), closer = seen(.03, range * .0014);
    float pits = mix(.5, grain(p * 17.), close_) * .55 + mix(.5, grain(p * 41.), closer) * .45, flake = grain(p * 4.3);
    float at_ = high * 1.15 + own_.r * 23. + .9 * grain(p * .8) + .05 * (pits - .5), line = abs(fract(at_) - .5);
    // some joints have opened, and flakes have come off under them
    float open_ = .35 + .65 * step(.45, hash(floor(at_) + own_.g * 61.)), cut = (1. - smoothstep(.006, .022, line)) * open_;
    float torn = smoothstep(.5, .62, flake + .5 * (pits - .5)) * smoothstep(.0, .05, line) * (1. - smoothstep(.1, .3 * open_ + .02, line));
    color *= 1. + stone * close_ * (.55 * (pits - .5) * 2. + side_ * (.5 * torn - .78 * cut));
    // sheer faces hold the glow of the sky and, near the fire, of the ground
    float graze = pow(1. - abs(dot(n, normalize(from))), 3.);
    color += stone * (vec3(.13, .11, .19) * graze * (.35 + .65 * side_) + vec3(.3, .085, .03) * side_ * (.12 + .88 * sqrt(near)) * exp(-max(0., high - level - 3.) / 5.));
    glow = max(glow, .38 * stone);
  }
  // under the stars everything goes blue
  if (glow < .3) color *= mix(vec3(.78, .76, 1.2), vec3(1.), dayAt(skyUp));
  // brick is laid in courses
  float brick = smoothstep(1.42, 1.5, color.r / max(color.g, .01)) * (1. - smoothstep(.0, .1, glow)) * step(high, 40.);
  color *= 1. - .3 * brick * show * (1. - step(.12, fract(p.y * 2.6)));
  // lava lights things from below
  float under_ = near * exp(-max(0., high - level) / 6.5) * (.3 + .7 * clamp(.5 - .62 * dot(n, skyUp), 0., 1.)) + .5 * blaze;
  if (glow < .3) {
    float u = min(1., 1.25 * under_);
    color = mix(color, color * .45 + vec3(1., .3, .06) * (.1 + 1.25 * color), u);
    // never less than what the ash overhead hands down
    // (and on the night side the makers' lamps show what they built)
    glow = max(glow, max(grown ? .3 : .3 + .24 * (1. - dayAt(skyUp)), 1.5 * u));
  }
}`,

  motes: {
    count: 700, size: 0.004, drift: [0.21, 0.07, 0.38],
    glsl: /* glsl */ `
vec4 mote(float id, float day) {
  float hot = step(.45, id);
  return vec4(mix(vec3(.5, .45, .5) * (.3 + .7 * day), vec3(1., .5, .14), hot), mix(.35, .9 * (.5 + .5 * sin(time * 5. + id * 90.)), hot));
}`,
  },

  effects: [
    { // 1: the front of a toll, a sheet of light standing on its ring
      add: true, vary: 'uv = position.xy;',
      vertex: /* glsl */ `
out vec2 uv;
${lie}
vec3 shaped(vec3 p) {
  float a = params[1] + (p.x * 2. - 1.) * params[2], c = params[0] / BALL;
  vec3 d = MOUTH * cos(c) + (BACK * cos(a) + SIDE * sin(a)) * sin(c);
  return d * (BALL + mix(params[3], params[4], p.y));
}`,
      fragment: /* glsl */ `
in vec2 uv;
void main() {
  writeDepth();
  float a = (uv.x * 2. - 1.) * params[2] * params[0];
  float fold = grain(vec3(a * .35, uv.y * 1.5 - time * .8, params[5])) * .6 + grain(vec3(a * 1.3, uv.y * 4. - time * 2., params[5] + 9.)) * .4;
  float h = uv.y / (.35 + .95 * fold);
  float sides = smoothstep(0., .25, uv.x) * smoothstep(1., .75, uv.x);
  float light = pow(max(0., 1. - h), 2.2) * sides * params[6];
  float range = length(eye) / unit;
  pixel = vec4(mix(vec3(1., .3, .08), vec3(1., .85, .62), pow(max(0., 1. - h), 3.)), light * (1. - .75 * veil(range)) * smoothstep(.3, 2.5, range));
}`,
    },
    { // 2: the ash that falls round the high rack, in the shape of a bell
      vary: 'uv = position.xy;',
      vertex: /* glsl */ `
out vec2 uv; out vec3 out_;
vec3 shaped(vec3 p) {
  float a = p.x * 6.28318, t = p.y;
  float wide = 19.5 * pow(sin(min(t * 1.75, 1.) * 1.5708), .62) + 5.5 * t * t * t * t;
  out_ = mat3(model) * vec3(cos(a), .25 - .3 * t, sin(a)) / unit;
  return vec3(cos(a) * wide, mix(77., 35., t), sin(a) * wide);
}`,
      fragment: /* glsl */ `
in vec2 uv; in vec3 out_;
void main() {
  writeDepth();
  float a = uv.x * 6.28318, range = length(eye) / unit, t = uv.y;
  vec2 at = vec2(cos(a), sin(a));
  // it comes down in ropes, each at its own pace
  float slow = grain(vec3(at * 5., t * 1.4 - time * .32)), quick = grain(vec3(at * 17., t * 3.2 - time * .9 - slow)), thin = range < 60. ? grain(vec3(at * 46., t * 7. - time * 1.9 - slow * 2.)) : .5;
  float rope = smoothstep(.42, .9, slow * .45 + quick * .4 + thin * .3 * seen(.5, range * .0014));
  float edge = 1. - abs(dot(normalize(out_), normalize(eye)));
  float cover_ = (.1 + .62 * rope) * (.3 + .9 * edge * edge) * smoothstep(0., .1, t) * smoothstep(1., .86, t + .1 * quick);
  float light = dayAt(skyUp);
  vec3 color = mix(vec3(.13, .1, .17), vec3(.55, .46, .56), light * (.45 + .55 * rope)) + vec3(1., .34, .09) * smoothstep(.35, 1., t) * (.12 + .4 * rope);
  color = mix(color, horizon(-normalize(eye)), .8 * veil(range));
  pixel = vec4(color, cover_ * smoothstep(1., 7., range) * params[0]);
}`,
    },
    { // 3: fire. A thing to look into: sheets of it, one behind another, climb and
      // shred, and add up to its color; over them sparks, and the smoke it ends in.
      // What it is told: how tall and wide it is, km; 1 at its height, 0 once it is
      // out; a number of its own; and how much smoke it gives
      soft: true, reach: ([tall, wide]) => Math.hypot(2.2 * wide, 1.5 * tall), vary: 'hull = at;',
      vertex: /* glsl */ `
out vec3 hull;
vec3 shaped(vec3 p) { return vec3(p.x * 3.1 * params[1], (p.y + .5) * 1.5 * params[0], p.z * 3.1 * params[1]); }`,
      fragment: /* glsl */ `
in vec3 hull;
void main() {
  float tall = params[0], wide = params[1], life = params[2], own = params[3], px = 1.6 * length(fwidth(normalize(eye))) * length(eye) / unit;
  vec3 o = transpose(mat3(model)) * -model[3].xyz / (unit * unit), to = normalize(hull - o);
  vec3 half_ = vec3(1.55 * wide, .75 * tall, 1.55 * wide), mid = o - vec3(0., half_.y, 0.);
  if (all(lessThan(abs(mid), half_)) == gl_FrontFacing) discard;
  vec3 a = (-half_ - mid) / to, b = (half_ - mid) / to, lo = min(a, b), hi = max(a, b);
  float from = max(.2, max(lo.x, max(lo.y, lo.z))), end = min(room(), min(hi.x, min(hi.y, hi.z)));
  if (end <= from) discard;
  float level_ = dot(to.xz, to.xz), gap = .5 * wide / max(sqrt(level_), .35), near = clamp(-dot(o.xz, to.xz) / max(level_, .01), from, end);
  float climb = time * 6.5, heat_ = 0., soot = 0., spark = 0., close_ = smoothstep(18., 5., near);
  vec2 side = normalize(vec2(-to.z, to.x) + 1e-5);
  for (int i = -2; i < 3; i++) {
    float t = near + float(i) * gap;
    vec3 p = o + to * t;
    float h = p.y / tall, there = smoothstep(0., .5, t - from) * smoothstep(0., .9, end - t) * smoothstep(1.55, 1.1, length(p.xz) / wide);
    if (there <= 0.) continue;
    // it leans about as it climbs
    vec2 at = p.xz + vec2(sin(p.y * .5 - time * 3.1 + own), sin(p.y * .37 - time * 2.6 + own * 3.)) * .7 * h * wide;
    float r = length(at) / wide, hold = max(.05, 1.04 * sqrt(max(0., 1. - h * .92)) - .2 * smoothstep(0., .2, h)), much = 3. + 2.6 * h, less = 1. - .45 * h * h - 1.2 * (1. - life);
    // (nothing is asked of the noise where no answer could make it burn)
    bool burns = less + .34 * much > (r - .25) / hold;
    if (burns || h > .4) {
      float big = grain(vec3(at.x * .62, p.y * .24 - climb * .26, at.y * .62 + own));
      at += (big - .5) * vec2(.7, -.5);
      float tongue = grain(vec3(at.x * 1.5, p.y * .5 - climb * .5, at.y * 1.5 + own));
      if (burns) {
        float lick = mix(.5, grain(vec3(at.x * 3.9, p.y * 1.3 - climb * 1.05, at.y * 3.9)), seen(.25, px)), fine_ = .5;
        if (close_ > 0.) fine_ = grain(vec3(at.x * 9., p.y * 3.4 - climb * 2.1, at.y * 9.));
        float n = .28 * big + .34 * tongue + .38 * lick + close_ * (.1 * (lick - .5) + .3 * (fine_ - .5));
        float f = less - length(at) / (wide * hold) + (n - .5) * much;
        heat_ += there * smoothstep(0., .6, f) * (.3 + 1.7 * max(0., f)) * (2.2 - 1.8 * min(h, 1.));
      }
      // smoke: slower, broader, from where the fire thins
      soot += there * smoothstep(1., 8., t) * smoothstep(.05, .5, 1. - r / (.6 + .5 * h) + (.6 * big + .4 * tongue - .5) * 2.4) * smoothstep(.5, .95, h + .5 * (1. - life)) * smoothstep(1.5, 1., h);
    }
    if (i == -1 || i == 1) {
      vec2 g = vec2(dot(p.xz, side) * 1.1 + float(i) * 3.7 + own, (p.y - time * (7.5 + float(i))) * .5), c = floor(g);
      float id = hash(dot(c, vec2(1., 57.))), id2 = hash(id * 91.7);
      vec2 d = (g - c - .5 - .6 * (vec2(id2, fract(id * 17.3)) - .5)) * vec2(.9, 2.);
      float size = .022 + .025 * id2, wide_ = max(size, px);
      spark += there * smoothstep(1., 3., t) * step(.45, id) * smoothstep(wide_, wide_ * .3, length(d)) * size * size / (wide_ * wide_) * smoothstep(1.5, .5, h) * (.6 + .4 * sin(time * 20. + id * 90.));
    }
  }
  heat_ *= smoothstep(0., .12, life);
  // little of it is dark red, more is orange, and all of it together nearly white
  vec3 fire = 1. - exp(-heat_ * vec3(2.9, .84, .22));
  fire = max(fire, vec3(1., .72, .34) * min(1., spark * 1.6 * smoothstep(0., .3, life)));
  float hot = max(fire.r, max(fire.g, fire.b)), high = (o.y + to.y * near) / tall, day = dayAt(skyUp);
  float cover_ = (1. - exp(-soot * .4)) * params[4] * smoothstep(0., .35, life);
  vec3 smoke = mix(vec3(.045, .035, .055), vec3(.17, .13, .17), day) + vec3(.62, .17, .04) * exp(-max(0., high - .45) * 3.4) * life;
  float whole = 1. - (1. - hot) * (1. - cover_);
  if (whole < .004) discard;
  vec3 color = fire + smoke * cover_ * (1. - hot);
  pixel = vec4(mix(color / whole, horizon(normalize(-eye)), .4 * veil(near)), whole);
}`,
    },
  ],
};
