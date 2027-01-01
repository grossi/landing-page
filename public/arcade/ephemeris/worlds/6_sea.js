// The Listening Sea. What each part means: web/shaders/world.js. What lives in it: 6_reef.js.
import { grown, woven } from './6_reef.js';

const swirl = /* glsl */ `
// how near the funnel of a spout is, and the angle round it
vec2 round_(vec3 q, vec3 at, out float r) {
  vec3 up = at, east = normalize(cross(vec3(0., 1., 0.), up)), north = cross(up, east);
  vec3 d = q - up * dot(q, up);
  r = length(d);
  return vec2(dot(d, east), dot(d, north));
}`;

// The swell, train by train: which way and how close its waves run (radians a
// km), how fast, how high (km), how the slow waves \`slow\` bend it, and where it
// runs high. Each has its own waters, so that seldom do two cross: waves of one
// strength from two sides make a grid. The same numbers as sea_wave in
// src/worlds/6_sea.blood
const TRAINS = [
  { k: [0.52, 0.31, -0.35], rate: 0.62, high: 0.21, bend: '2.4 * slow.x + 1.1 * slow.z', here: '.5 + .5 * slow.y' },
  { k: [0.35, -0.28, 0.62], rate: 0.66, high: 0.17, bend: '.9 * slow.z - 2.2 * slow.y', here: '.5 - .5 * slow.y' },
  { k: [-0.44, 0.71, 0.83], rate: 0.88, high: 0.1, bend: '2.1 * slow.y', here: '.5 + .5 * slow.x' },
  { k: [1.71, -1.13, 1.02], rate: 1.31, high: 0.055, bend: '1.7 * slow.x - 1.2 * slow.y', here: '.6 - .4 * slow.x' },
  { k: [-2.6, 2.2, 3.1], rate: 1.9, high: 0.024, bend: '1.9 * slow.y', here: '.6 + .4 * slow.x' },
];
const vec = (v) => `vec3(${v.map((x) => x.toFixed(3)).join(', ')})`;
const slow = /* glsl */ `
vec3 slow_(vec3 q) {
  float c = sin(dot(q, vec3(.017, .029, -.023)) + .02 * time);
  return vec3(sin(dot(q, vec3(.043, -.051, .033)) + 1.9 * c + .05 * time), sin(dot(q, vec3(-.031, .037, .055)) - 1.7 * c - .04 * time), c);
}`;

// Where the Listener lies and which way its tail points, and where the Ear is:
// the far places of src/worlds/6_sea.blood
const spot = (lat, lon) => { const a = lat * Math.PI / 180, b = lon * Math.PI / 180; return [Math.cos(a) * Math.sin(b), Math.sin(a), Math.cos(a) * Math.cos(b)]; };
const LISTENER = spot(-14, 152), EAR = spot(14, -72), TURN = -84 * Math.PI / 180;
const north = LISTENER.map((v, i) => (i === 1 ? 1 : 0) - v * LISTENER[1]), long = Math.hypot(...north);
const east = [north[1] * LISTENER[2] - north[2] * LISTENER[1], north[2] * LISTENER[0] - north[0] * LISTENER[2], north[0] * LISTENER[1] - north[1] * LISTENER[0]];
const TAIL = north.map((v, i) => (v * Math.cos(TURN) + east[i] * Math.sin(TURN)) / long);
const exact = (v) => `vec3(${v.map((x) => x.toFixed(7)).join(', ')})`;
// (more than one part of a shader may ask for these)
const far = /* glsl */ `
#ifndef FAR_
#define FAR_
const vec3 LISTENER = ${exact(LISTENER)}, TAIL = ${exact(TAIL)}, EAR = ${exact(EAR)};
// how bright lamp k of the three is: sea_flash in src/worlds/6_sea.blood
float flash(float k) { float s = mod(time - 1.3 * k, 6.5); return smoothstep(0., .12, s) * (1. - smoothstep(.45, 1.1, s)); }
// they are on the home world alone, which is known by its size
bool home_() { return abs(radius - 1950.) < .5; }
// 1 as the Listener breathes out, fading until it breathes in
float breath() { float s = mod(time, 26.); return smoothstep(0., .6, s) * exp(-max(0., s - 3.) * .35); }
#endif
`;

// The water itself. The day goes out of it from the top down, the red of it first and
// the blue last; how far one sees grows as the green of the shallows is left behind, and
// at the bottom there is nothing to see by but what brings its own light.
const water = /* glsl */ `
uniform vec3 eyeAt, shipDir;
// The block of noise that gas is made of (GAS in web/shaders/deep.js): in one look, lumps, threads,
// hairs and grains, and no finer than a pixel. Whole steps of it to 512 km, or it would jump
uniform highp sampler3D gas;
vec3 downTo(float deep) { return exp(-max(0., deep) * vec3(.15, .048, .025)) * (1. - smoothstep(40., 70., deep)); }
float dayHere() { return dayAt(skyUp); }
// (an eye gets used to the dusk down there: a little more of it is seen than there is)
vec3 reaching(vec3 from) {
  if (under > 90.) return vec3(0.);
  float deep = under - dot(from, skyUp) / unit;
  return under > 0. ? downTo(deep) * (1. + 1.5 * smoothstep(5., 30., deep)) : vec3(1.);
}
// how fast it closes in, per km
float thickness_() { return mix(mix(.135, .085, smoothstep(12., 40., under)), .06, smoothstep(40., 70., under)); }
bool closed(float range) { return range * thickness_() > 3.7; }
// (Every pixel under water comes through what follows. What hangs on where the ship is
// alone costs nothing; the rest is kept to a few products, for a power or an exponential
// is worth twenty of those)
// the ship's own light, as it falls on something: a beam that reaches farther than
// the lamp it has over ground
vec3 beamed(vec3 from, vec3 n) {
  float dark_ = max(1. - dayHere(), smoothstep(6., 30., under));
  if (under <= 0. || dark_ <= 0.) return vec3(0.);
  vec3 path = (from - lampPosition) / unit;
  float r2 = dot(path, path), r = sqrt(r2) + .001, cone = smoothstep(.76, .99, dot(path, lampDirection) / r);
  return vec3(1., .93, .78) * (dark_ * cone * cone * (.3 + .7 * max(0., -dot(n, path) / r)) * 2.7 * smoothstep(-.4, 1.6, r)) / (vec3(1.) + r * vec3(.17, .1, .11) + r2 * vec3(.075, .062, .064));
}
// open water toward \`ray\`: what scatters there is some km off, and so lies higher up, or deeper
vec3 openWater(vec3 ray) {
  float up = dot(ray, skyUp), day = dayHere(), high = max(0., dot(ray, normalize(sun + skyUp * .7))), h2 = high * high;
  // (the light there, as so much more or less of the light here: the first terms of an exponential)
  vec3 more = up * mix(3.5, 9., smoothstep(5., 40., under)) * vec3(.15, .048, .025);
  vec3 color = vec3(.1, .62, .72) * downTo(under) * day * (.82 + .4 * up) * (1. + more * (1. + more * (.5 + more * .16)));
  // the sun stands in it, over the shallows, as a wide soft glow
  color += vec3(.5, .8, .7) * (exp(-under * .11) * .45 * day) * (h2 * h2 * h2);
  // and at night the living water keeps a little of its own
  color += vec3(.004, .042, .06) * ((1. - day) * exp(-under * .035)) * (.75 + .5 * up);
  return color + vec3(.0008, .0035, .007) * (1. - .5 * up);
}
// Shafts of sun: how bright the water is at two spots along the ray, by where the
// light came in at the surface, and which there let it through.
float shafts(vec3 ray, float range) {
  if (range < 1.8) return 0.;
  float strong = dayHere() * exp(-under * .075) * smoothstep(.1, .45, dot(sun, skyUp));
  if (strong < .05) return 0.;
  vec3 slope = normalize(sun + skyUp * .9);
  float rise = dot(slope, skyUp), sum = 0.;
  // where it came in, as the world has it, for the light must not slide over the ground; and in steps that come
  // round in 512 km, by which eyeAt hops (checks/hops.mjs)
  mat3 back = transpose(mat3(model));
  for (int i = 0; i < 2; i++) {
    float t = i == 0 ? 2.6 : 8.;
    if (t * .7 > range) break;
    vec3 p = ray * t;
    float high = under - dot(p, skyUp);
    if (high < 0.) break;
    p += slope * high / rise;
    vec3 at = eyeAt + back * p;
    // (a coarser likeness of the noise will do for lumps as large as these, and slantwise through the block the finest is dear)
    sum += smoothstep(.4, .74, textureLod(gas, at * (i == 0 ? .25 : .15625) + shipDir * (time * .012 + float(i) * .4), 2.).r) * exp(-t * .09) * 1.15 * smoothstep(t * .7, t * 1.3, range);
  }
  return sum * strong;
}
// The light of the ship's beam on the water it goes through: the eye is right behind it.
float beamHaze(vec3 ray, float clear_) {
  float along = max(0., dot(ray, lampDirection)), a2 = along * along, a8 = a2 * a2 * a2 * a2;
  return max(1. - dayHere(), smoothstep(8., 34., under)) * a8 * a8 * (1. - clear_) * 2.4;
}
vec3 sunk(vec3 color, float range, vec3 ray) {
  if (under <= 0.) return color;
  // red is lost faster than the rest
  float clear_ = exp(-range * thickness_());
  color = mix(openWater(ray), color, vec3(clear_ * (.62 + .38 * clear_), clear_, clear_));
  color += vec3(.42, .78, .7) * downTo(under * .5) * shafts(ray, range) * .34;
  return color + vec3(.5, .62, .56) * beamHaze(ray, clear_) * .055;
}`;

export default {
  air: [0.42, 0.74, 0.88], night: [0.05, 0.11, 0.17], thick: 0.5,
  sunside: 'day * (vec3(.5, .13, -.22) * pow(.5 + .5 * dot(ray, sun), 3.) - vec3(.1, .07, .0) * (1. - toward))',
  murk: [0.012, 0.2, 0.27], murky: 0.085, water, grown, slopes: true,
  // (what is at home keeps clear of them)
  pierces: '!home_()',
  legs: { where: '!home_()', lies: 'float lies(vec3 q, float range) { return wave(q); }' },

  wave: /* glsl */ `
${slow}
float hill(vec3 up) { float p = max(0., dot(up, vec3(signals[0], signals[1], signals[2]))); p *= p; p *= p; p *= p; return 34. * p * p; }
float wave(vec3 q) {
  vec3 slow = slow_(q);
  return hill(normalize(q))${TRAINS.map((w) => `
    + ${w.high} * (${w.here}) * sin(dot(q, ${vec(w.k)}) + ${w.rate} * time + ${w.bend})`).join('')};
}`,

  surface: /* glsl */ `
// The block of noise at \`f\` blocks a km.
vec4 block(vec3 p, float f, float grainy) { return textureLod(gas, p * f, log2(max(.01, grainy * f * 96.))); }
// The same noise as grain(), to the last bit. A chip reads between the points of a texture in 256
// steps, and relief made of lumps a km wide shows each of those as a row of dots.
float smoothly(vec3 p) {
  vec3 c = floor(p), f = p - c;
  f *= f * (3. - 2. * f);
  ivec2 i = ivec2(c.xy + vec2(37., 17.) * c.z);
  vec2 a = mix(texelFetch(atlas, i & 255, 0).rg, texelFetch(atlas, (i + ivec2(1, 0)) & 255, 0).rg, f.x);
  vec2 b = mix(texelFetch(atlas, (i + ivec2(0, 1)) & 255, 0).rg, texelFetch(atlas, (i + ivec2(1, 1)) & 255, 0).rg, f.x);
  vec2 slices = mix(a, b, f.y);
  return mix(slices.x, slices.y, f.z);
}
void surface(in Site s, inout Skin k) {
  // lumps, threads, hairs and grains: of 2 km and less, of 500 m, and close by of 60
  float deep = max(0., level - s.height);
  vec3 beam = vec3(0.);
  if (under > 0. && deep > 0.) {
    // (and where neither the day nor the ship's light comes there is no more to say)
    beam = beamed(-eye, mat3(model) * s.n);
    if (deep > 70. && s.wear < .02 && beam.g < .004 && s.range > 5.) { k.color = vec3(.1); return; }
  }
  // (from over the water no more is seen of the bed than of its shallows)
  if (under <= 0. && deep > 7.) { k.color = vec3(.2, .26, .25); return; }
  vec4 wide = block(s.p + 2.5, .125, s.grainy), mid = s.range < 12. ? block(s.p, .5, s.grainy) : vec4(.5), tiny = s.range < 3.5 ? block(s.p, 4., s.grainy) : vec4(.5);
  float rough = mid.r, grit = mid.a * .5 + tiny.a * .5, steep = 1. - smoothstep(.55, .85, smoothed > .5 ? dot(normalize(normal_), s.up) : s.flat_); // (a skin keeps a slope in 255 steps, and relief must have none)
  float dry = s.height - level;
  // basalt, in beds, and paler where silt has settled on a tread of it
  float beds = .62 * wide.g + .38 * mid.g, ledges = 0.;
  // (what a wall's slope is taken from has to be smooth, or it comes out in squares)
  if (steep > 0.) ledges = abs(smoothly(s.p) - .5) + .5 * abs(smoothly(s.p * 2. + 7.) - .5) + (s.range < 9. ? .22 * smoothly(s.p * 7.) : .11);
  float bare = 1. - smoothstep(.08, .24, s.matter);
  vec3 c = vec3(0.);
  if (bare > 0.) {
    c = mix(vec3(.07, .085, .105), vec3(.27, .28, .29), smoothstep(.25, .8, beds) * .75 + grit * .25);
    // (a skin keeps a height in steps of 16 m, and beds drawn by those have a row of dots at each)
    float high_ = under > 0. ? level - under - dot(eye, skyUp) / unit : s.height;
    c = mix(c, vec3(.4, .35, .28), .45 * bands(high_ * 1.3 + wide.r * 1.4) * steep);
    // crusts of color that live on a wall, each to its depth, for a lamp to find
    float crust = smoothstep(.5, .62, wide.a * .6 + mid.r * .4) * smoothstep(-8., -13., s.height) * smoothstep(-62., -50., s.height);
    c = mix(c, mix(vec3(.46, .17, .15), vec3(.56, .39, .19), smoothstep(.42, .58, wide.r)) * (.3 + 1.2 * mid.a), crust * .7);
  }
  // sand, in ripples the swell has drawn, broken where they meet; and dark with what has
  // fallen, where kelp and weed take hold
  float ripple = seen(.38, s.grainy) * smoothstep(-19., -14., s.height) * s.flat_;
  if (ripple > 0.) ripple *= .5 + .5 * sin(2.6 * dot(s.p, vec3(5., 2.4, 3.3)) + mod(2.6 * dot(anchor, vec3(5., 2.4, 3.3)), 6.2831853) + 23.4 * wide.r);
  if (bare < 1.) {
    vec3 loose = mix(vec3(.27, .3, .31), vec3(.54, .5, .42), wide.r * .5 + rough * .5);
    if (s.height > -34.) {
      vec3 sand = mix(vec3(.62, .56, .4), vec3(.88, .82, .62), rough * .6 + wide.r * .4) * (.86 + .2 * ripple);
      sand = mix(sand, mix(vec3(.13, .17, .1), vec3(.32, .3, .16), rough), smoothstep(.41, .48, s.matter) * .85);
      loose = mix(loose, sand, smoothstep(-34., -17., s.height));
    }
    c = mix(loose, c, bare);
  }
  if (s.matter > .52 && s.height > -13.) {
    vec3 reef = mix(vec3(.9, .8, .58), vec3(.98, .93, .78), rough);
    // the living crust of a reef: patches of pink, ocher and green
    float patch_ = wide.a * .6 + mid.a * .4;
    vec3 alive = mix(mix(vec3(.72, .4, .4), vec3(.62, .52, .24), smoothstep(.4, .5, patch_)), vec3(.3, .46, .34), smoothstep(.52, .6, patch_)) * (.72 + .5 * rough);
    reef = mix(reef, alive, smoothstep(-.4, -2.2, dry) * .85);
    c = mix(c, reef, smoothstep(.52, .66, s.matter) * smoothstep(-13., -7., s.height) * smoothstep(.45, .75, s.flat_));
  }
  // the ice about the poles of a deep one beyond home: snow on the floes, drawn out by the wind, and blue walls in beds
  float ice = smoothstep(.82, .9, s.matter);
  if (ice > 0.) {
    float lies_ = smoothstep(.6, .85, s.flat_), drift = smoothstep(.35, .7, wide.r * .6 + rough * .4);
    vec3 snow = mix(vec3(.62, .74, .86), vec3(.94, .95, .96), drift), blue = mix(vec3(.10, .30, .46), vec3(.48, .74, .84), smoothstep(-.5, 4.5, dry + 1.5 * (wide.g - .5)) * (.55 + .45 * bands(s.height * .9 + wide.r * 1.2)));
    c = mix(c, mix(blue, snow, lies_), ice);
  }
  // green where rain falls, a dark wet band where the tide has been
  float wet = 0.;
  if (dry > -.5) {
    float green = smoothstep(1.35, 1.9, s.height + rough * .5) * smoothstep(.62, .88, s.flat_) * (1. - ice);
    c = mix(c, mix(vec3(.12, .3, .2), vec3(.36, .52, .24), rough), green);
    wet = (1. - smoothstep(.0, 1.6, s.height - 1.)) * smoothstep(-.4, .1, dry) * (1. - ice);
    c = mix(c, c * vec3(.45, .5, .5) + vec3(.0, .03, .03), wet * .75 * smoothstep(.35, .6, mid.a + .2));
  }
  k.color = c * (.7 + .6 * grit) * mix(1., .45 + 1.5 * ledges, steep * .85);
  k.shine = wet * .5;
  k.bump = .05 * rough + .014 * mid.b + .008 * tiny.r + .016 * ripple + .34 * steep * ledges;
  // under water: light through the waves, veins that glow, and the echo
  if (deep > 0. && s.range < 60.) {
    // the net the waves make of the light: wide in deep water, and gone below the shelf
    if (deep < 24. && dayHere() > .01) {
      float net = deep < 9. ? texture(gas, s.p * .5 + s.up * time * .02).g : 0.;
      if (deep > 7.) net = mix(net, texture(gas, s.p * .25 + s.up * time * .014).g, smoothstep(7., 9., deep));
      float n2 = net * net;
      k.glow += k.color * vec3(.8, 1.15, .95) * (n2 * n2 * n2 * net) * downTo(deep) * 1.7 * dayHere() * s.flat_;
    }
    k.glow += k.color * beam;
    // by night what lives on the bed keeps a light of its own, that runs over it in waves
    float night = 1. - dayAt(skyUp);
    if (night > .1 && s.height > -60.) k.glow += night * (k.color * vec3(.03, .15, .18) + vec3(.02, .3, .34) * pow(mid.g, 5.) * smoothstep(.45, .75, texture(gas, s.p * .0625 - s.up * time * .008).r)) * smoothstep(60., 30., deep);
  }
  // (none on a sheer wall: there they would be drawn out into streaks)
  if (s.wear > .02) {
    float crack = abs(wide.r - .5 + .05 * (mid.a - .5)), vein = (smoothstep(.009, .0, crack) + .3 * smoothstep(.05, .0, crack) * rough) * s.wear * smoothstep(.15, .5, s.flat_);
    k.glow += mix(vec3(.1, .85, .8), vec3(1., .36, .08), smoothstep(-80., -96., s.height)) * vein * (.5 + rough) * 1.2 * smoothstep(.0, 2., deep);
  }
  // the echo of the ping, which goes no deeper than the shelf
  if (deep > 40.) return;
  float away = distance(s.q, vec3(signals[3], signals[4], signals[5]) * stretch);
  float ring = away - mod(time, 11.) * 13.;
  k.glow += vec3(.3, .95, 1.) * exp(-ring * ring * 6.) * exp(-away * .012) * .9 * smoothstep(-.2, .6, deep) * exp(-deep * .06);
}`,

  flood: /* glsl */ `
${swirl} ${far}
// The swell as a pixel sees it: its slope, and in w its height. Each train goes
// flat once its waves are a few dozen pixels long, or they would make a screen of
// dots. \`all\` is the height with none left out.
vec4 swell(vec3 q, float grainy, out float all) {
  vec3 slow = slow_(q);
  vec4 sum = vec4(0.);
  all = 0.;
  float x, high, shown;${TRAINS.map((w) => `
  x = dot(q, ${vec(w.k)}) + ${w.rate} * time + ${w.bend}; high = ${w.high} * (${w.here}); shown = smoothstep(16., 58., ${(6.2832 / Math.hypot(...w.k)).toFixed(3)} / grainy);
  all += high * sin(x); sum += high * shown * vec4(${vec(w.k)} * cos(x), sin(x));`).join('')}
  return sum;
}
// What lives in it. x: blooms, drawn out by the currents: milk by day, light by
// night. y: the threads of the currents themselves.
vec2 living(vec3 q) {
  vec3 w = TURN * stirred(q, .0046, 100.) + 22. * (grain(q * .017 + 3.) - .5);
  w *= vec3(.62, 1.35, .62) * .0062;
  float b = .62 * grain(w) + .38 * mix(.5, grain(TURN * w * 2.07 + 13.), seen(77., pixel_));
  return vec2(smoothstep(.5, .74, b), pow(1. - smoothstep(.0, .07, abs(b - .47)), 2.) * smoothstep(.3, .6, grain(q * .0035 + 5.)));
}
// Wheels of light, turning on the night sea. Sailors have told of them.
float wheels(vec3 q) {
  const float ROOM = 230.;
  vec3 c = floor(q / ROOM), own = vec3(hash(dot(c, vec3(1., 57., 113.))), hash(dot(c, vec3(71., 3., 29.))), hash(dot(c, vec3(13., 91., 7.))));
  vec3 hub = (c + .5 + (own - .5) * .3) * ROOM;
  if (own.x < .35 || abs(length(hub) - stretch) > ROOM * .3) return 0.;
  vec3 up = normalize(hub), d = q - up * dot(q, up), east = normalize(cross(vec3(.1, 1., .2), up));
  float r = length(d), wide = 26. + 30. * own.y;
  if (r > wide * 1.7) return 0.;
  float a = atan(dot(d, cross(up, east)), dot(d, east)), way = own.z > .5 ? 1. : -1.;
  float spokes = pow(.5 + .5 * sin(a * floor(5. + 5. * own.z) + way * time * .55 - r * .09 * way), 3.);
  return (spokes * smoothstep(1.5, 5., r) + .7 * exp(-r * r / 9.)) * exp(-r / wide * 1.6) * (1. - smoothstep(wide, wide * 1.7, r));
}
// The Listener from above: the light its sides stir up and, for hundreds of km
// behind it, its wake. y is how much of it is its own dark back.
vec2 listener(vec3 q, vec3 up, float grainy) {
  if (!home_() || dot(up, LISTENER) < .93) return vec2(0.);
  vec3 d = q - LISTENER * dot(q, LISTENER);
  float z = -dot(d, TAIL), x = dot(d, cross(LISTENER, TAIL)), soft = grainy * 1.5;
  float wide = 11. * sqrt(max(0., 1. - pow(abs(z - 8.) / (z > 8. ? 34. : 53.), 2.)));
  float off = abs(x) - wide, body = z > -46. && z < 42. ? 1. - smoothstep(-soft, .3 + soft, off) : 0.;
  float edge = wide > 0. ? exp(-max(0., off) / (1.6 + soft)) * (.55 + .45 * sin(z * .3 - time * 1.4)) : 0.;
  float t = -z - 40., trail = 0.;
  if (t > 0. && t < 760.) {
    x -= 34. * sin(t * .0094) * smoothstep(0., 260., t);
    float fan = 3. + .062 * t, w = 1.5 + .017 * t + soft, beat = .62 + .38 * sin(t * .13 - time * .9);
    float roll = 2.6 * sin(t * .085 - time * .5) * smoothstep(0., 60., t), curl = 5. * (grain(vec3(x, t, time * 2.) * .07) - .5);
    float a = (abs(x + roll) - fan + curl) / w, b = (x - fan * .55 * sin(t * .06 - time * .28) + curl) / w;
    trail = (exp(-a * a) * beat + .75 * exp(-b * b) + .16 * smoothstep(fan, 0., abs(x))) * exp(-t / 270.) * smoothstep(0., 14., t);
  }
  return vec2(edge * (1. - body) * (.8 + .9 * breath()) + trail, body);
}
vec4 flood(in Site s, vec3 n, vec3 ray, float deep) {
  float day = dayAt(skyUp);
  if (under > 0.) {
    // from below: a bright window straight up, a mirror all round it, both broken by the waves
    if (closed(s.range)) return vec4(openWater(ray), 1.);
    float all_;
    vec4 sw = swell(s.up * stretch, s.grainy, all_);
    vec3 up = mat3(model) * s.up, p = s.p;
    vec2 chop = texture(gas, p * .5 + s.up * time * .05).ra - .5;
    float lift = dot(ray, mat3(model) * (s.up - sw.xyz * .7)) + (chop.x * .16 + chop.y * .09) * seen(.2, s.grainy);
    float window = smoothstep(.6, .74, lift), glint = pow(max(0., dot(normalize(ray + (chop.x - chop.y) * .2 * up), normalize(sun + skyUp * .7))), 24.);
    vec3 above = AIR * (.1 + 1.05 * day) + vec3(1., .95, .8) * glint * day * 1.6;
    return vec4(mix(openWater(ray) * (1.05 + .5 * chop.x) + openWater(-ray) * .2, above, window) + max(0., chop.x + chop.y) * .12 * day, 1.);
  }
  if (tiled < .5) day = dayAt(normalize(mat3(model) * s.up));
  float near = 1. - smoothstep(8., 60., s.range), all;
  mat3 turn = mat3(model);
  vec4 sw = swell(s.up * stretch, s.grainy, all);
  // (the hill's own slope is too slight to see)
  deep = max(0., deep + sw.w - all);
  // where the wind is up the water is dull and broken; between, it is slick
  vec3 lane = s.q * vec3(.5, 1.7, .5) + 40. * (grain(s.q * .009) - .5);
  float wind = .6 * mix(.5, grain(lane * .021), seen(48., s.grainy)) + .4 * mix(.5, grain(lane * .067), seen(15., s.grainy));
  // chop too small for the mesh
  vec3 p = s.p;
  float a = .5, b = .5, c = .5;
  if (near > 0.) {
    a = grain(p * 4. + vec3(0., time * .9, 0.));
    if (s.grainy < .11) b = grain(p * 9. - vec3(time * 1.1, 0., time * .4));
    if (s.grainy < .05) c = grain(p * 21. + vec3(0., 0., time * 1.7));
  }
  float chop = a * .5 + b * .3 * seen(.11, s.grainy) + c * .2 * seen(.05, s.grainy);
  vec3 m = normalize(turn * (s.up - sw.xyz + s.up * dot(s.up, sw.xyz)) + (vec3(a, b, c) - .5) * (.12 + .2 * wind) * near);
  float out_ = max(0., -dot(ray, m));
  // (by day it is a tint, too faint to see from close by)
  float tint = max(1. - day, smoothstep(5., 25., s.range));
  vec2 life = tint > 0. ? living(s.q) * tint : vec2(0.);
  // breakers come in patches, where the wind is up
  float breaks_ = smoothstep(.4, .66, mix(.5, grain(s.q * .09 + 3.), seen(11., s.grainy)) * .5 + wind * .5), lift = smoothstep(-.12, .3, sw.w), crest = smoothstep(.09, .32, sw.w) * (.25 + .75 * breaks_);
  // (from high up a swell is a texture on the water, not a row of bars)
  float even_ = 1. - .75 * smoothstep(8., 32., s.range);
  lift *= even_; crest *= even_;
  vec3 shallow = vec3(.12, .74, .7), blue = vec3(.008, .125, .25);
  float clear_ = exp(-deep * .55);
  // the sea bed shows as a change of blue: ranges, plains, trenches
  blue = mix(blue, vec3(.014, .26, .36), .75 * smoothstep(-12., -3.5, s.height));
  blue = mix(blue, vec3(.004, .085, .2), .6 * smoothstep(-12., -22., s.height));
  vec3 color = mix(blue, shallow, clear_ * .85 + lift * .07 + crest * .16);
  color = mix(color, vec3(.1, .5, .5), .42 * life.x) + vec3(.02, .07, .075) * life.y;
  color *= (.86 + .28 * wind) * (.12 + .95 * day);
  // light in the shoulders of the swell
  color += vec3(.06, .4, .36) * crest * day * (.3 + .6 * chop);
  float fresnel = .03 + .97 * pow(1. - out_, 5.);
  vec3 up = reflect(ray, m);
  color = mix(color, horizon(up), clamp(fresnel, 0., 1.) * .85);
  // a hard glitter close to, a broad soft path of light from high up. By then the small
  // waves are finer than a pixel, and a swell with none on it would show the whole sun
  // once on every wave: the path is taken from the level, and from the wind on the water
  float high = smoothstep(7., 32., s.range);
  float glint = max(0., dot(high > 0. ? reflect(ray, normalize(mix(m, turn * s.up, high))) : up, sun));
  float path = pow(glint, mix(220., 26., high)) * mix(2.2, .34, high);
  if (path * high > .002) {
    // it is made of glints, as many to a pixel from here as from there
    float fine_ = max(-1., log2(.22 / s.grainy)), f = exp2(floor(fine_));
    vec3 at = s.p + vec3(time * .05, 0., -time * .03);
    float sparks = mix(grain(at * f), grain(at * f * 2.), fract(fine_));
    path *= mix(1., .7 + 1.7 * smoothstep(.5, .85, sparks), high * (1. - smoothstep(80., 170., s.range)));
  }
  color += sunColor(1.) * day * (path + pow(glint, 14.) * .16) * mix(1., .5 + wind, high);
  // what the Ear hears comes to it over the water, ring after ring
  float heard = home_() && dot(s.up, EAR) > .985 ? distance(s.q, EAR * stretch) : 999.;
  if (heard < 260.) {
    float ring = mod(heard + 9. * (grain(s.q * .03) - .5) + time * 11., 62.) - 31., thick = 2.2 + 1.6 * s.grainy;
    color += vec3(.25, .62, .6) * exp(-ring * ring / (thick * thick)) * (.05 + .13 * day) * smoothstep(250., 110., heard) * smoothstep(12., 30., heard) * smoothstep(.35, .7, grain(s.q * .024 + 4.));
    if (heard < 124. && s.range > 40.) {
      // the reef round it, finer than the skin has it: sea_whorl in the Blood
      vec3 ahead = normalize(vec3(0., 1., 0.) - EAR * EAR.y), right = cross(ahead, EAR), d = s.q;
      float turns = log(max(heard, 2.) / 20.) / .5596 - atan(-dot(d, ahead), dot(d, right)) / 6.28318 + .5;
      float off = abs(fract(turns) - .5) * .5596 * heard, far_ = smoothstep(40., 90., s.range) * smoothstep(122., 100., heard) * smoothstep(15., 19., heard), soft = s.grainy;
      float bank = 1. - smoothstep(.05 * heard, .15 * heard + 3. + soft, off), dry = 1. - smoothstep(.02 * heard - soft * .5, .045 * heard + .5 + soft, off);
      vec3 sand = mix(vec3(.62, .8, .66), vec3(.3, .46, .28), 1. - smoothstep(0., .03 * heard, off)) * (.12 + .95 * day);
      color = mix(color, mix(mix(color, shallow * (.12 + .9 * day), .25), mix(shallow * (.12 + .95 * day), sand, dry * smoothstep(-2., 1.6, 2.2 - level)), bank), far_ * .92);
    }
  }
  // foam: on the shore, off the crests, and round the feet of the spouts
  float froth = s.grainy < .08 ? mix(.45, grain(p * 13. + time * .4) * .6 + grain(p * 31. - time * .3) * .4, seen(.08, s.grainy)) : .45;
  float foam = smoothstep(.5, .75, froth + crest * .35 - .22) * crest * .8 * seen(1.2, s.grainy);
  foam = max(foam, smoothstep(.0, .55, froth) * (1. - smoothstep(.02, .5, deep + .25 * sin(time * .8 + a * 6.))));
  for (int i = 0; i < 6; i++) {
    vec3 foot = vec3(signals[8 + i * 3], signals[9 + i * 3], signals[10 + i * 3]);
    if (distance(s.up, foot) * stretch < 16.) {
      float r; vec2 at = round_(s.q, foot, r);
      float turn = atan(at.y, at.x) * (i % 2 == 0 ? 1. : -1.);
      float arm = mix(.6, .5 + .5 * sin(turn * 5. + log(r + .3) * 9. + time * 5.), seen(2.4, s.grainy));
      foam = max(foam, smoothstep(.35, .9, arm * .6 + froth * .6) * (1. - smoothstep(2., 14., r)));
    }
  }
  color = mix(color, vec3(.86, .95, .95) * (.12 + .95 * day), clamp(foam, 0., 1.) * mix(.55, 1., near));
  // at night what lives in it is alight: the blooms from orbit on, and close to
  // wherever it breaks and where the ship passes over
  float night = 1. - day;
  if (night > .01) {
    float stir = exp(-pow(length(-lampPosition + ray * s.range * unit) / unit, 2.) * 1.6);
    float sparks = smoothstep(.62, .92, b * .6 + c * .5) * near, rich = .22 + .78 * life.x;
    float pulse = .75 + .25 * sin(time * .7 + 30. * grain(s.q * .02));
    vec3 light = vec3(.03, .42, .47) * (life.x * life.x * .5 * pulse + life.y * .38) * (1. - .35 * near) * (.6 + .8 * wind);
    light += vec3(.05, .62, .68) * rich * ((crest * (.7 + 1.5 * smoothstep(.4, .75, froth)) + .12 * lift) * smoothstep(30., 110., 8. / s.grainy) + sparks * .6) * seen(1.5, s.grainy);
    light += vec3(.05, .62, .68) * stir * (.35 + 1.6 * sparks);
    vec2 beast = listener(s.q, s.up, s.grainy);
    color *= 1. - .5 * beast.y;
    light = light * (1. - .75 * beast.y) + mix(vec3(.05, .6, .68), vec3(.3, 1., .85), min(1., beast.x)) * beast.x * (.62 + .5 * near * chop);
    light += vec3(.12, .75, .62) * wheels(s.q) * (1. - .5 * near * (1. - chop)) * .9;
    color += night * light;
  }
  // the echo runs through it at night
  float away = distance(s.q, vec3(signals[3], signals[4], signals[5]) * stretch);
  float ring = away - mod(time, 11.) * 13.;
  color += vec3(.2, .8, .9) * exp(-ring * ring * 3.) * exp(-away * .012) * (.75 - .55 * day);
  float far_ = smoothstep(20., 120., s.range);
  return vec4(color, clamp(max(1. - clear_ * .92, max(fresnel, foam)), far_, 1.));
}`,

  clouds: /* glsl */ `
${far}
float cover(vec3 q) {
  vec3 d = normalize(q);
  // what lies under it can be seen: the far places keep a clear sky
  float open_ = home_() ? smoothstep(90., 260., stretch * min(distance(d, LISTENER), distance(d, EAR))) : 1.;
  // a storm sits on the north pole, with an eye you can see from space
  float r = length(d.xz);
  float a = atan(d.z, d.x), south = step(0., d.y);
  float arms = .5 + .5 * sin(a * 3. + log(r + .02) * 7. - time * .05);
  float storm = south * (1. - smoothstep(.12, .42, r)) * smoothstep(.018, .03, r) * smoothstep(.2, .7, arms * .7 + drift_(q, .03) * .7);
  // weather in systems hundreds of km across, broken up close to
  vec3 p = q + vec3(time * .3, 0., time * .18);
  // drawn out along the winds, east and west, and turned over by them
  vec3 w = p + 150. * vec3(grain(p * .0031) - .5, .35 * grain(p * .004) - .17, grain(p * .0031 + 9.) - .5);
  float broad = drift_(w * vec3(.55, 1.5, .55), .0042);
  // torn along the wind: long shreds, and small ones off their edges
  vec3 torn = stirred(stirred(p, .009, 34.), .034, 11.) * vec3(1., 1.9, 1.);
  float c = drift_(torn, .016), wisps = drift_(torn + 40., .06);
  float body = broad * .62 + c * .3 + wisps * .16;
  float veils = smoothstep(.5, .72, body) * (.35 + .65 * smoothstep(.36, .62, c * .6 + wisps * .4));
  // beyond home, by its form (signals[31]): over a deep one, whose poles are ice, a shallow one, and one with land, the sky is clear enough to see it
  if (signals[31] > 2.5) veils *= .45;
  else if (signals[31] > 1.5) veils *= .12, storm = 0.;
  else if (signals[31] > .5) veils *= .5 * smoothstep(.25, .6, r), storm = 0.;
  return clamp(max(veils, storm), 0., 1.) * open_;
}`,

  scenery: /* glsl */ `
${far} ${woven}
void scenery(vec3 from, inout vec3 color, inout float glow) {
  if (leaf.w > -.5) { woven(from, color, glow); return; }
  vec3 at = from - model[3].xyz, p = vec3(dot(at, model[0].xyz), dot(at, model[1].xyz), dot(at, model[2].xyz)) / dot(model[2].xyz, model[2].xyz);
  float range = length(from) / unit, day = dayAt(skyUp);
  if (glow > 3.9) {
    // the lighthouses: two flash in turn, and there is a beat for a third
    glow = .5 + 3.4 * flash(floor((glow - 4.) * 4. + .5));
  } else if (glow > 3.) {
    // lights that a living thing wears: they run along it, and all rise as it breathes
    glow = .6 + 2.1 * pow(.5 + .5 * sin(p.z * .24 + p.x * .05 - time * 1.5), 4.) + 1.1 * breath();
  } else if (glow > .27 && glow < .36) {
    // flesh and nacre, lit through
    glow *= .85 + .5 * breath() + .35 * (grain(p * .7 + time * .1) - .5);
    color *= .8 + .4 * grain(p * 1.7);
  } else if (glow < .05) {
    // worn, wet, and salted white where the sea has dried
    float show = seen(.25, range * .0014), wear = mix(.5, grain(p * 1.3) * .6 + grain(p * 4.1) * .4, show);
    color *= .72 + .56 * wear;
    // at night the lit water shines up at what stands in it
    float n_ = 1. - abs(dot(normalize(cross(dFdx(from), dFdy(from))), normalize(from)));
    glow = max(glow, .55 * (1. - day));
    color += (vec3(.0, .045, .05) + vec3(.02, .16, .17) * n_ * n_) * (1. - day);
  } else glow *= .85 + .15 * sin(time * 2. + color.r * 20.);
}`,

  motes: {
    count: 900, size: 0.0042, drift: [0.12, -0.05, 0.09],
    glsl: /* glsl */ `
vec4 mote(float id, float day) {
  // plankton under the water, spray over it
  if (under > 0.) return vec4(mix(vec3(.3, .9, .85), vec3(.8, 1., .8), id), .5 + .4 * sin(time * 2. + id * 40.));
  return vec4(vec3(.8, .92, .95) * (.2 + .8 * day), .22 * step(.6, id));
}`,
  },

  effects: [
    { // 1: the funnel
      vary: 'uv = position.xy;',
      vertex: /* glsl */ `
out vec2 uv; out float rim;
vec3 shaped(vec3 p) {
  float a = p.x * 6.28318, h = p.y;
  float wide = params[0] * (.45 + 2.5 * h * h + .5 * exp(-h * 22.) + .1 * sin(h * 21. - time * 5. + params[3]));
  vec2 lean = vec2(sin(h * 3.4 + time * .7 + params[3]), cos(h * 2.7 + time * .55 + params[3] * 2.)) * h * params[0] * 1.6;
  rim = h;
  return vec3(cos(a) * wide + lean.x, h * params[1], sin(a) * wide + lean.y);
}`,
      fragment: /* glsl */ `
in vec2 uv; in float rim;
void main() {
  writeDepth();
  float a = uv.x * 6.28318 * params[2];
  // streaks wound round it, climbing
  vec3 p = vec3(cos(a - time * 4.5 * params[2] * sign(params[2]) + uv.y * 9.) * 2.4, uv.y * 26. - time * 3.2, sin(a - time * 4.5 + uv.y * 9.) * 2.4);
  float streak = mist(p) + .35 * grain(p * vec3(3., 1., 3.));
  vec3 n = normalize(cross(dFdx(eye), dFdy(eye)));
  float edge = 1. - abs(dot(n, normalize(eye)));
  float day = dayAt(skyUp);
  vec3 color = mix(vec3(.3, .48, .54), vec3(.88, .97, .98), smoothstep(.5, .95, streak)) * (.12 + .95 * day) + vec3(.1, .5, .55) * (1. - day) * smoothstep(.75, 1., streak);
  float a_ = smoothstep(.42, .85, streak) * (.45 + .55 * edge) * smoothstep(1., .72, uv.y) * smoothstep(0., .015, uv.y);
  float range = length(eye) / unit;
  pixel = vec4(sunk(mix(color, horizon(-normalize(eye)), veil(range)), range, -normalize(eye)), a_ * .94);
}`,
    },
    { // 2: the spray thrown up round its foot
      vary: 'uv = position.xy;',
      vertex: /* glsl */ `
out vec2 uv;
vec3 shaped(vec3 p) {
  float a = p.x * 6.28318, r = params[0] * (.6 + 2.6 * p.y);
  float up = sin(p.y * 3.1416) * 1.7 * (.7 + .3 * sin(a * 7. + time * 9.));
  return vec3(cos(a) * r, up + .2, sin(a) * r);
}`,
      fragment: /* glsl */ `
in vec2 uv;
void main() {
  writeDepth();
  float a = uv.x * 6.28318 - time * 3. * params[2];
  float froth = mist(vec3(cos(a) * 3., uv.y * 5. - time * 1.5, sin(a) * 3.) * 1.4);
  float day = dayAt(skyUp);
  pixel = vec4(sunk(vec3(.9, .97, .97) * (.14 + .9 * day), length(eye) / unit, -normalize(eye)), smoothstep(.4, .75, froth) * (1. - uv.y) * .8);
}`,
    },
    { // 3: the Listener's breath, going up and falling to mist
      vary: 'uv = position.xy;',
      vertex: /* glsl */ `
out vec2 uv;
vec3 shaped(vec3 p) {
  float a = p.x * 6.28318, t = p.y, s = params[0], up = 1. - exp(-s * 1.3), k = params[1];
  float wide = mix(2.2, 1.1, k) + (9. + 1.6 * s) * t * t * (1. - .5 * k) + 1.2 * t * grain(vec3(cos(a) * 2., sin(a) * 2., time * 1.5 + k * 9.));
  return vec3(cos(a) * wide, t * (62. - 18. * k) * up - 1.2 * max(0., s - 4.) * t, sin(a) * wide);
}`,
      fragment: /* glsl */ `
in vec2 uv;
void main() {
  writeDepth();
  float a = uv.x * 6.28318, s = params[0], range = length(eye) / unit;
  vec3 p = vec3(cos(a) * 2.6, uv.y * 9. - time * 3.6, sin(a) * 2.6) + params[1] * 17.;
  float puff = mist(p) * .7 + grain(p * vec3(2.4, .7, 2.4)) * .3, day = dayAt(skyUp);
  float cover_ = smoothstep(.36, .78, puff + .22 * (1. - uv.y)) * smoothstep(1., .55, uv.y + .3 * (.5 - puff)) * smoothstep(0., .3, s) * (1. - smoothstep(4., 9., s));
  vec3 color = mix(vec3(.12, .5, .52), vec3(.55, 1., .92), puff) * (1. - day) * (.95 - .55 * uv.y) + vec3(.86, .95, .95) * (.08 + .95 * day) * (.6 + .5 * puff);
  pixel = vec4(sunk(mix(color, horizon(-normalize(eye)), veil(range)), range, -normalize(eye)), cover_ * .85);
}`,
    },
    { // 4: the air lit round a lighthouse, as it flashes
      add: true, vary: 'out_ = mat3(model) * position / unit;',
      vertex: 'out vec3 out_; vec3 shaped(vec3 p) { return p; }',
      fragment: /* glsl */ `
in vec3 out_;
void main() {
  writeDepth();
  float size = params[4], face = max(0., dot(normalize(out_), normalize(eye)));
  float night = 1. - .8 * dayAt(skyUp) * exp(-max(0., under) * .06);
  pixel = vec4(vec3(params[0], params[1], params[2]), params[3] * night * (.5 * pow(face, 5.) + .7 * pow(face, 40.)) * (1. - .8 * veil(length(eye) / unit)) * smoothstep(0., size, length(eye) / unit - size * .5));
}`,
    },
    { // 5: what comes out of a chimney of a vent: black, rolling, and lit from under
      vary: 'uv = position.xy;',
      vertex: /* glsl */ `
out vec2 uv;
vec3 shaped(vec3 p) {
  float a = p.x * 6.28318, h = p.y, t = time * 1.1 + params[2] * 7.;
  // it swells at once, and rolls: puff after puff goes up it
  float roll = .5 + .5 * sin(h * 34. - t * 3. + 1.2 * sin(a * 2. + t));
  float wide = params[0] * (.7 + 11. * pow(h, .7)) * (.72 + .5 * roll * smoothstep(0., .06, h) + .16 * sin(a * 3. + h * 21. - t * 2.2));
  vec2 lean = vec2(sin(h * 6. - t * .5 + params[2]), cos(h * 5. - t * .4)) * h * params[0] * 5. + vec2(1., .5) * h * h * params[1] * .4;
  return vec3(cos(a) * wide + lean.x, h * params[1], sin(a) * wide + lean.y);
}`,
      fragment: /* glsl */ `
in vec2 uv;
void main() {
  writeDepth();
  if (!gl_FrontFacing) discard; // one side of it is enough
  float a = uv.x * 6.28318, h = uv.y, range = length(eye) / unit, high = h * params[1];
  float face = abs(dot(normalize(cross(dFdx(eye), dFdy(eye))), normalize(eye)));
  vec3 at = vec3(cos(a) * .1, high * .11 - time * .1 - params[2] * .37, sin(a) * .1);
  float puff = .6 * texture(gas, at).r + .4 * texture(gas, at * 2.7 + .3).a;
  // torn at its edges, where one looks along it, and thinner the higher it is
  float cover_ = smoothstep(.0, .2, puff - mix(.62, .36, smoothstep(.05, .8, face)) - .16 * h);
  vec3 color = vec3(.034, .033, .034) * (.3 + 1.7 * smoothstep(.35, .65, puff));
  color += vec3(1., .34, .09) * exp(-high * 4.5) * (.3 + 1.2 * puff) + color * beamed(-eye, normalize(eye)) * 2.;
  pixel = vec4(color * exp(-range * thickness_()), cover_ * smoothstep(1., .5, h) * params[3] * .86);
}`,
    },
  ],
};
