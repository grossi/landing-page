// Things seen from space that are the same everywhere: the sky, stars, rings,
// moons, wires, glows.
import { AT_END, CLOUDED, DEPTH, DEPTH_SEEN, HEAD, NOISE, fragment, vertex } from './common.js';
import { DEEP, FINISH, HASH, LISTED, TOLD, WATER } from './deep.js';

// What a ring is like `r` radii out, its color and its cover, where a pixel is `px` radii wide; and
// how much light the planet's shadow leaves there. told: 0 to 2 twelve numbers for one beyond
// home; 3 the planet's radius, km, and whether it is home's; 4 the planet from the camera; 7 the
// way to the sun. The cover is in src/rings.blood as well (`ring_cover`), for the pieces.
const RING = `
float number(int k) { return told[(k - 1) >> 2][(k - 1) & 3]; }
float ringLit(float r, float across) { return smoothstep(.86, 1.08, r * sqrt(max(0., 1. - min(0., across) * min(0., across)))); }
// its form, as in src/rings.blood, which has the same sums; \`a\` is the angle in its plane
const float THREADS = 1., ARCS = 2., DARK = 4., LANE = 5., ICE = 6., ROCK = 7.;
bool isOf(float form) { return abs(told[3].z - form) < .5; }
float ringArcs(float a) {
  float many = 3. + floor(number(3) * 2.999), u = fract(a / 6.2831853 + number(4)) * many, i = min(many - 1., floor(u)), x = u - i, long_ = .30 + .45 * number(5 + int(i));
  return smoothstep(0., .05, x) * (1. - smoothstep(long_, long_ + .05, x));
}
vec4 ringAt(float r, float px, float a) {
  // ringlets a few km wide, for near by
  float km = r * told[3].x, thread = .5 * (grain(vec3(km / 14., 3.5, 1.5)) - .5) * (1. - smoothstep(4., 9., px * told[3].x)) + .5 * (grain(vec3(km / 4., 9.5, 4.5)) - .5) * (1. - smoothstep(1.2, 2.8, px * told[3].x));
  if (told[3].y > .5) {
    float wave = .5 + .5 * sin(105. * r + 3. * sin(r * 24.));
    float strands = .5 + .5 * cos(553. * r + 7. * sin(r * 67.)) * (1. - smoothstep(.0010, .0034, px));
    float gap = smoothstep(.0, .012, abs(r - 1.75) - .029);
    gap *= smoothstep(.0, .008, abs(r - 2.03) - .012);
    float edge = smoothstep(1.24, 1.52, r) * (1. - smoothstep(2., 2.28, r));
    vec3 color = mix(vec3(.48, .39, .47), vec3(1., .82, .58), .5 + .5 * sin(17. * r));
    color += vec3(.29, .26, .19) * (wave * .55 + strands * .5);
    return vec4(color * (1. + thread * .5), gap * edge * (.42 + .18 * wave + .21 * strands + .16 * sin(32. * r)) * (1. + thread));
  }
  float hue = number(10);
  vec3 one = .62 + .38 * cos(6.2832 * (hue + vec3(0., .12, .24))), two = .50 + .40 * cos(6.2832 * (hue + .18 + .3 * number(11) + vec3(0., .16, .32)));
  if (isOf(THREADS)) {
    float sum = 0., many = 2. + floor(number(6) * 2.999), share = .92 / many;
    for (int i = 0; i < int(many); i++) { float at = 1.30 + share * (float(i) + .2 + .6 * number(7 + i)), wide = .007 + .011 * number(1 + (3 + i) % 5); sum = max(sum, 1. - smoothstep(wide * .6, wide + px, abs(r - at))); }
    return vec4(mix(one, vec3(1.), .35), .9 * sum * (1. + thread));
  }
  if (isOf(ARCS)) {
    float mid = 1.45 + .6 * number(1), wide = .03 + .05 * number(2);
    return vec4(mix(one, two, smoothstep(-wide, wide, r - mid)) * (1. + thread * .5), (1. - smoothstep(wide * .7, wide + px, abs(r - mid))) * (.05 + .85 * ringArcs(a)) * (1. + thread));
  }
  float in_ = 1.26 + .5 * number(1), out_ = min(2.27, in_ + .10 + .95 * number(2) * number(2)), x = (r - in_) / (out_ - in_);
  // broad belts, ringlets in them, and one or two gaps
  float belts = grain(vec3(r * mix(5., 22., number(3)), number(4) * 90., 1.5)), fine_ = mix(.5, grain(vec3(r * 140., number(5) * 90., 2.5)), 1. - smoothstep(.002, .006, px));
  float least = isOf(ICE) ? .72 : isOf(DARK) ? .62 : isOf(LANE) ? .45 : isOf(ROCK) ? .22 : .10, most = isOf(ICE) ? .24 : isOf(DARK) ? .30 : isOf(LANE) ? .42 : isOf(ROCK) ? .24 : .75;
  float thick = smoothstep(0., .05, x) * smoothstep(1., .93, x) * (least + most * smoothstep(.25, .7, belts + .4 * (fine_ - .5)));
  if (isOf(LANE)) thick *= smoothstep(.09, .102 + px, abs(r - 1.82));
  else for (int i = 0; i < 2; i++) { float at = mix(.2, .85, number(6 + i)), wide = .010 + .05 * number(8 + i); thick *= .06 + .94 * smoothstep(wide * .8, wide * 1.2 + px * 3., abs(x - at)); }
  if (isOf(ICE)) { one = mix(one, vec3(.84, .90, 1.), .86); two = mix(two, vec3(.70, .82, .96), .8); }
  if (isOf(ROCK)) { one = mix(one, vec3(.56, .42, .31), .75); two = mix(two, vec3(.38, .32, .29), .8); }
  // (as soot, but for a thin pale rim: without that nobody would see it before the sky)
  if (isOf(DARK)) { float rim = smoothstep(.915, .93, x); one = mix(mix(one, vec3(.4), .6) * .30, vec3(.80, .74, .66), rim); two = mix(mix(two, vec3(.3), .6) * .20, vec3(.80, .74, .66), rim); }
  vec3 color = mix(two, one, smoothstep(.3, .7, grain(vec3(r * 9., 5.5, number(12) * 90.)))) * (.75 + .5 * fine_);
  return vec4(color * (1. + thread * .5), thick * (1. + thread));
}`;

const plain = (body, decl = '') => fragment(`${DEPTH} uniform vec4 color; ${decl}
float clearAir() { float d = 5.5e-5 * (reach - 1.); return exp(-d * d); }
void main() { writeDepth(); ${body} }`);
const SOFT = `float soft(vec2 p) { float r = length(p) * 2.; return r < .35 ? mix(1., .8, r / .35) : mix(.8, 0., min(1., (r - .35) / .65)); }`;
/** For balls: the normal, turned but not moved, and the way to the eye. */
const ball = vertex('local = position; radial = mat3(model) * position; eye = -world; faces = vec4(extra.xyz, more.x);', 'layout(location = 2) in vec2 more; out vec3 local, radial, eye; out vec4 faces;');
const BALL = `${DEPTH} in vec3 local, radial, eye; in vec4 faces; uniform float time, alpha; uniform vec3 sun;`;

/** The colors behind everything, in a direction. It is told what the region
 *  it is in looks like (`sky_told` in src/deep.blood):
 *    0 the pole of the band of gas, how wide it is   1 the dark, how strong the band is
 *    2 the paler dark, a rift down the band          3 the cool gas, light at one end of it
 *    4 the warm gas                                  5 where we are, in regions */
export const SKY = `uniform vec4 told[13];
vec3 heavens(vec3 d) {
  // the clouds are far, not painted on: they shift as regions go by
  vec3 q = d + told[5].xyz * .22;
  float wisp = mist(q * 5.6 + 3.);
  float across = dot(d, told[0].xyz) + (wisp - .5) * .35, band = abs(across) / told[0].w;
  float streak = exp(-4.8 * band);
  float smoke = mist(q * 17. + wisp * 4.);
  float dust = mist(q * 65. + smoke * 4.);
  float glow = streak * (.24 + 2. * pow(max(0., smoke + dust * .35 - .26), 2.)) * told[1].w;
  glow *= 1. - told[2].w * exp(-pow((across + (smoke - .5) * .12) * 11., 2.)) * smoothstep(.3, .6, smoke + .1);
  vec3 color = mix(told[1].rgb, told[2].rgb, wisp * wisp * 1.7);
  vec3 gas = mix(told[3].rgb, told[4].rgb, smoothstep(.36, .76, wisp));
  color += glow * gas + pow(streak, 4.) * max(0., dust - .5) * .36 * told[1].w;
  // where the band is thickest, far down it
  vec3 heart = normalize(cross(told[0].xyz, vec3(.31, .22, .92)));
  float near_ = max(0., dot(d, heart));
  return color + told[3].w * mix(told[4].rgb, vec3(1., .93, .8), .35) * (pow(near_, 9.) * .24 + pow(near_, 60.) * .3) * streak * (.45 + smoke);
}`;

// told: 0 how hard it burns, how much daylight there is, how hot it is, how much
// of it is seen; 2 how far it has fallen into the hole; 7 the way to the sun;
// 10 11 the light of the sky from above and below
const ship = [vertex('place = world;', 'layout(location = 2) in vec2 more; out vec3 local, place, tint; out vec2 made;').replace('void main() {', 'void main() { local = position; tint = extra.xyz; made = more;'), fragment(`${DEPTH} ${TOLD} ${NOISE} ${HASH} ${FINISH} ${CLOUDED}
in vec3 local, place, tint; in vec2 made; uniform float time;
void main() {
  writeDepth();
  vec3 eye = normalize(-place), n = normalize(cross(dFdx(place), dFdy(place))), sun = told[7].xyz;
  if (dot(n, eye) < 0.) n = -n;
  float fire = told[0].x, day = told[0].y, hot = told[0].z, seen = told[0].w;
  // which way its plates run
  vec3 m = abs(normalize(cross(dFdx(local), dFdy(local)) + 1e-9));
  vec2 uv = m.y > .55 ? local.xz : m.x > m.z ? local.zy : local.xy;
  float px = max(length(fwidth(uv)), 1e-5), glow = 0.;
  vec3 color = ink(tint), lamp = vec3(0.);
  float gloss = .5, power = 40.;
  if (made.y < .5) {
    // plates in courses, no two quite one color, scoured from the nose back
    vec2 c = uv / vec2(.17, .29);
    c.y += .5 * floor(mod(c.x, 2.));
    vec2 f = abs(fract(c) - .5) * vec2(.17, .29);
    vec3 h = hash3(ivec3(floor(c.x), floor(c.y), 7));
    float close = 1. - smoothstep(.004, .018, px), line = max(smoothstep(.085 - .005 - px, .085, f.x), smoothstep(.145 - .005 - px, .145, f.y)) * close;
    color *= mix(1., .82 + .36 * h.x, 1. - smoothstep(.02, .12, px)) * (1. - .5 * line);
    float worn = grain(vec3(local.x * 9., local.y * 9., local.z * 1.6 + 4.)) * .6 + grain(vec3(local.xy * 31., local.z * 5.)) * .4;
    color = mix(color, color * .55 + vec3(.05, .045, .04), smoothstep(.56, .74, worn) * .7);
    // soot behind the engines' bands
    color *= 1. - .5 * smoothstep(.9, 1.4, local.z) * step(.5, abs(local.x));
  } else if (made.y < 1.5) {
    gloss = 3.; power = 220.;
    // somebody is in there, with the instruments lit
    lamp = vec3(.10, .075, .035) * smoothstep(.45, .2, local.y);
  } else if (made.y < 2.5) {
    // the throat: blue at rest, white and then gold when it burns
    float flick = 1. + .12 * sin(time * 47.) * sin(time * 31.) * fire;
    // deep in it a small hot core, and its light on the walls
    float r = length(vec2(abs(local.x) - (abs(local.x) > .4 ? .86 : 0.), local.y)), wall = step(1.335, local.z) * step(.4, abs(local.x));
    float core = mix(exp(-r * r * 160.) * 1.5 + .10 + .35 * smoothstep(.13, .2, r) * smoothstep(.217, .2, r), exp(-(local.z - 1.33) * 11.) * .42, wall);
    lamp = mix(vec3(.12, .42, .85) * core, vec3(1., .62, .28) * (1.6 + 5. * core), fire) * flick;
    color = vec3(.012);
  } else if (made.y < 3.5) { gloss = .8; power = 22.; }
  else lamp = color * made.x * (.15 + 1.6 * pow(.5 + .5 * sin(time * 3.4 + local.x), 12.));
  float d = max(0., dot(n, sun));
  vec3 light = vec3(3.5, 3.1, 2.6) * d * day + told[10].rgb * (.62 + .5 * n.y) + told[11].rgb * (.45 - .35 * n.y) + .035;
  // its own fire on what is near it
  float by = exp(-length(vec3(abs(local.x) - .86, local.y, local.z - 1.75)) * 2.6);
  light += vec3(2.6, 1.3, .5) * fire * by * 1.6 + vec3(.08, .22, .4) * (1. - fire) * by;
  float graze = pow(1. - max(0., dot(n, eye)), 3.);
  vec3 back = reflect(-eye, n), sky_ = mix(told[11].rgb, told[10].rgb, .5 + .5 * back.y);
  vec3 lit = color * light + sky_ * graze * (.35 + .5 * gloss) + mix(vec3(1.), color * 4., .4) * vec3(1., .92, .8) * pow(max(0., dot(back, sun)), power) * gloss * day * (made.y > 2.5 ? .7 : 2.2);
  // near a star its edges begin to burn
  vec3 ember = vec3(1., .28, .05);
  lit += ember * hot * hot * (.03 + 1.5 * graze + .5 * max(0., dot(n, sun))) + lamp + tint * made.x * step(made.y, .5) * 1.4;
  // light that climbs out of the hole is red, and tired
  lit = mix(lit, dot(lit, vec3(.4, .4, .2)) * vec3(1.3, .25, .06), clamp(told[2].x * 1.6, 0., 1.)) * seen;
  vec4 over = cloudsOver(reach - 1.);
  pixel = vec4(finish(lit) * (1. - over.a) + over.rgb, 1.);
}`)];

// 0 as the ship's; 1 how long it is and how wide its box, in the ship's units
const plume = [vertex('ray = world;', 'out vec3 ray;'), fragment(`${DEPTH} ${TOLD} ${NOISE} ${CLOUDED}
in vec3 ray; uniform mat4 model; uniform float time, alpha;
void main() {
  vec3 s = vec3(length(model[0].xyz), length(model[1].xyz), length(model[2].xyz));
  mat3 m = mat3(model[0].xyz / s.x, model[1].xyz / s.y, model[2].xyz / s.z);
  // the ship's own units, from the throat back
  float unit_ = s.z / told[1].x, L = told[1].x, W = told[1].y, fire = told[0].x;
  vec3 from = -(model[3].xyz * m) / unit_ + vec3(0., 0., L * .5), dir = normalize(ray) * m;
  vec3 a = (vec3(-W, -W, 0.) - from) / dir, b = (vec3(W, W, L) - from) / dir, lo = min(a, b), hi = max(a, b);
  float t0 = max(0., max(lo.x, max(lo.y, lo.z))), t1 = min(hi.x, min(hi.y, hi.z));
  if (t1 <= t0) discard;
  const int STEPS = 14;
  float wide = (t1 - t0) / float(STEPS), jitter = fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(.06711, .00584)))), flick = 1. + .1 * sin(time * 43.) * sin(time * 29.);
  vec3 sum = vec3(0.);
  for (int i = 0; i < STEPS; i++) {
    vec3 p = from + dir * (t0 + (float(i) + jitter) * wide);
    float z = p.z / L, r = length(p.xy);
    // it leaves the throat as wide as that, swells, and draws in to a point
    float w = mix(.2, .23 + .10 * fire * sin(min(1., z * 2.2) * 3.14), smoothstep(0., .12, z)) * (1. - .72 * z * z);
    float tear = grain(vec3(p.xy * 5., p.z * 1.1 - time * 21.)) * .6 + grain(vec3(p.xy * 11., p.z * 2.7 - time * 33.)) * .4;
    r += (tear - .5) * .34 * z * fire;
    float x = r / w, body = exp(-x * x * 2.2), core = exp(-x * x * 11. - z * 3.4);
    // the knots a hot jet ties itself in
    float knots = 1. + 1.3 * fire * pow(.5 + .5 * cos(p.z * 5.2), 4.) * exp(-z * 3.);
    float gone = pow(max(0., 1. - z), mix(1.4, 1.9, fire)) * smoothstep(0., .02, p.z);
    vec3 flame = mix(vec3(1., .36, .08), vec3(1., .66, .26), exp(-z * 2.4)), rest = vec3(.16, .45, 1.);
    // blue where it is hottest and thinnest: just out of the throat, at its edge
    flame = mix(flame, rest * 1.2, exp(-z * 13.) * smoothstep(.5, 1.3, x) * .8);
    sum += (mix(rest * 1.5, flame * 3.4 * (.55 + .9 * tear), fire) * body * knots + mix(vec3(.6, .8, 1.) * 1.3, vec3(1., .93, .78) * 9., fire) * core) * gone * wide;
  }
  // light from a fall comes out red, and long after
  sum = mix(sum, dot(sum, vec3(.33)) * vec3(1.4, .3, .08), clamp(told[2].x * 1.6, 0., 1.));
  gl_FragDepth = depthAt((t0 + t1) * .5 * unit_);
  // (it goes into the clouds with its ship. And it is brighter than a screen can show: dimmed once, nobody would see it)
  float left = 1. - cloudsOver(beyond.w).a;
  pixel = vec4(1. - exp(-sum * flick * 1.25), alpha * left * left);
}`)];

// a ribbon: extra.x how bright, extra.y how far across, -1 to 1
const stream = [vertex('shine = extra.x; across_ = extra.y;', 'out float shine, across_;'),
  plain('float e = 1. - across_ * across_; pixel = vec4(color.rgb, color.a * shine * e * e * (1. - cloudsOver(reach - 1.).a));', `in float shine, across_; ${CLOUDED}`)];

// grains of a boiling surface: bright where it rises, with dark lines between
// them where it sinks. Each has a middle that wanders, and they jostle
const WELLING = `
${HASH}
float welling(vec3 p, float t) {
  ivec3 c = ivec3(floor(p - .5));
  float one = 9., two = 9., own_ = 0.;
  for (int i = 0; i < 8; i++) {
    ivec3 g = c + ivec3(i & 1, (i >> 1) & 1, i >> 2);
    vec3 h = hash3(g), o = p - vec3(g) - .5 - .33 * (abs(fract(t * (.10 + .16 * h.zxy) + h) * 4. - 2.) - 1.);
    float d = dot(o, o);
    if (d < one) { two = one; one = d; own_ = h.x; } else two = min(two, d);
  }
  float lane = sqrt(two) - sqrt(one);
  return smoothstep(0., .30, lane) * (.62 + .38 * own_) * (1.05 - .35 * one);
}`;

// A star's air, from anywhere: a ball about it drawn from its far side. `own`
// 0 the star's radius, 1 the ball's, in radii; 2 a number of its own. Arches of
// fire stand on the limb, each a hoop in space with its feet in the surface.
const corona = [vertex('place = world;', 'out vec3 place;'), fragment(`${DEPTH} ${NOISE}
in vec3 place; uniform float own[8]; uniform float time; uniform mat4 model; uniform vec4 color;
void main() {
  float R = own[0];
  mat3 turn = mat3(model[0].xyz, model[1].xyz, model[2].xyz) / length(model[0].xyz);
  vec3 from = -model[3].xyz * turn / R, dir = normalize(place) * turn;
  float mid = -dot(from, dir), b2 = dot(from, from) - mid * mid, b = sqrt(max(0., b2)), far = length(from);
  float front = b < 1. ? mid - sqrt(1. - b2) : 1e9, before = front;
  // the light above the limb, thin and even, with streamers in it further out
  float above = max(0., (mid > 0. ? b : far) - 1.);
  vec3 at = normalize(from + dir * max(mid, 0.));
  int sort = int(own[3] + .5);
  float air = 0.;
  // a great one has an air as deep as itself, and shreds of it that go; a small one has next to none
  if (sort == 1) {
    float torn = mist(at * 2.3 + vec3(own[2] * 9., time * .012 - above * .7, 0.));
    // (it lies over the limb too, thinner toward the middle: where the star ends cannot be told.
    // It is never quite round, so its air begins where it stands out the farthest)
    air = exp(-above * 2.6) * (.20 + .75 * smoothstep(.34, .70, torn)) + exp(-above * 9.) * .40;
    if (b < 1.) { air *= exp((b - 1.) * 7.) * smoothstep(.45, .95, b); }
    if (b2 < 1.2) before = mid - sqrt(1.2 - b2);
  } else if (b >= 1.) {
    if (sort == 2) air = exp(-above * 26.) * .7 + exp(-above * 3.) * .16;
    else {
      float rays = grain(at * 3.2 + vec3(0., time * .02, own[2])) * .65 + grain(at * 9. + own[2]) * .35;
      air = exp(-above * 8.) * .30 + exp(-above * 60.) * .5 + .13 * smoothstep(.32, .75, rays) * exp(-above * 2.4);
    }
  }
  // where one is drawn out, on its X, it has no limb: the air of a ball would lie across its neck
  float neck = sort == 3 ? smoothstep(.25, .70, at.x) : 0.;
  air *= (1. - neck) * (1. - smoothstep(own[1] * .62, own[1] * .97, b));
  // (and none of it is on the side away from the star: the ball is about the eye there)
  air *= smoothstep(0., .6, mid / far);
  // tongues all along the edge
  if (b >= 1. && above < .16 && sort != 2 && sort != 1) {
    float px = length(fwidth(at));
    float t = grain(at * 26. + vec3(0., above * -9., time * .16)) * .6 + mix(.5, grain(at * 74. + vec3(above * -30., 0., time * .3)), 1. - smoothstep(.2, .8, px * 74.)) * .4;
    air += smoothstep(.012 + .11 * t * t * t, 0., above) * .55 * (1. - neck);
  }
  float fire = 0.;
  // they are worth looking for only about the limb
  float limb = smoothstep(.80, .90, b) * (1. - neck);
  for (int i = 0; i < (limb > 0. && above < .40 && sort != 2 ? 12 : 0); i++) {
    uint k = uint(own[2] * 97. + .5) * 12u + uint(i);
    // one stands for a minute or so, then another somewhere else
    float turnOf = time * .013 + roll(k), age = fract(turnOf), own_ = float(i) * 7. + floor(turnOf);
    uint one = (k * 4096u + uint(turnOf)) * 8u;
    float z = roll(one + 1u) * 1.7 - .85, a = roll(one + 2u) * 6.2832;
    vec3 foot = vec3(cos(a) * sqrt(1. - z * z), z, sin(a) * sqrt(1. - z * z));
    float grown = smoothstep(0., .3, age) * (1. - smoothstep(.75, 1., age)), size = (.07 + .17 * roll(one + 5u) * roll(one + 6u)) * (.55 + .45 * grown);
    vec3 c = foot * (.985 - size * .15), off_ = c - from;
    // most rays pass nowhere near it
    float past = dot(off_, dir);
    if (dot(off_, off_) - past * past > size * size * 3.) continue;
    vec3 side = normalize(cross(foot, vec3(roll(one + 3u) - .5, .6, roll(one + 4u) - .5))), flat_ = cross(side, foot);
    // where the ray goes through the hoop's plane, and where it comes nearest
    // if it runs along it
    float s = dot(dir, flat_), t = dot(c - from, flat_) / (abs(s) < .04 ? (s < 0. ? -.04 : .04) : s);
    t = mix(dot(c + foot * size * .7 - from, dir), t, smoothstep(.05, .3, abs(s)));
    if (t < 0. || t > front) continue;
    vec3 p = from + dir * t - c;
    float u = dot(p, side), v = dot(p, foot), w = dot(p, flat_), r = length(vec2(u, v * .82));
    if (r > size * 2.2) continue;
    float an = atan(v, u), twist = grain(vec3(an * 2.3 + own_, r / size * 3., time * .25)) - .5;
    float off = (r - size * (1. + .16 * twist)) / size;
    // strands of it: a bright cord, looser ones about it, and rain down the legs
    float cord = exp(-off * off * 190.) + .6 * exp(-pow(off - .14 - .14 * twist, 2.) * 160.) + .5 * exp(-pow(off + .17 + .12 * twist, 2.) * 120.);
    float beads = .35 + 1.1 * grain(vec3(an * 7. + sign(u) * time * .6, own_, off * 6.));
    fire += (cord * beads + .10 * exp(-off * off * 12.)) * grown * exp(-w * w / (size * size * .05)) * smoothstep(-.02, .015, length(p + c) - 1.) * 2.6;
  }
  float dim = color.a;
  vec3 hot = mix(color.rgb, vec3(1., .93, .8), sort == 1 ? .10 : .30), red = color.rgb * vec3(1., .55, .4);
  vec3 sum = hot * air + (red * .62 + hot * fire * .10) * fire * limb;
  gl_FragDepth = depthAt(max(.02, min(before, max(mid, .02)) * R));
  pixel = vec4(1. - exp(-sum * 1.3), dim);
}`)];

// A sea in a bottle, and a door. told: 0 which: the water, the glass over it, or
// a door; how high the water stands. 1 the island. Lengths are the ball's radius
const jar = [vertex('place = world; local = position;', 'out vec3 place, local;'), fragment(`${DEPTH} ${TOLD} ${NOISE} ${HASH} ${FINISH} ${WATER}
in vec3 place, local; uniform mat4 model; uniform float time; uniform samplerCube heavensAt;
// small things with lamps that live in it: one to a cell, each on a round of its own
float lampsOn(vec3 from, vec3 dir, float t0, float t1) {
  const float CELL = .24;
  vec3 o = (from + dir * t0) / CELL, c = floor(o), way = sign(dir), each_ = 1. / max(abs(dir), 1e-5), next = (way * (c - o + .5) + .5) * each_;
  float sum = 0., far = (t1 - t0) / CELL, at = 0.;
  for (int i = 0; i < 9 && at < far; i++) {
    vec3 h = hash3(ivec3(c)), p = (c + .5 + (h - .5) * .5 + .18 * sin(time * (.2 + .3 * h) + h.yzx * 40.)) * CELL - from;
    float along = dot(p, dir), b = length(p - dir * along) / (.0035 + .0035 * h.y);
    if (h.x > .45 && along > t0 && along < t1) sum += exp(-WET * (along - t0)) * (exp(-b * b) * 1.6 + .10 / (1. + b * b * .3)) * (.6 + .4 * sin(time * (1. + h.z) + h.y * 40.));
    vec3 step_ = step(next.xyz, next.yzx) * step(next.xyz, next.zxy);
    at = min(next.x, min(next.y, next.z));
    next += step_ * each_;
    c += step_ * way;
  }
  return sum;
}
void main() {
  vec3 sun = told[7].xyz, dir = normalize(place);
  if (told[0].x > 1.5) {
    // through it is the same sky, for it leads to the same stair
    gl_FragDepth = depthAt(reach - 1.); // (said outright, as in the other branches)
    vec2 p = local.xy * 2., e = 1. - abs(p);
    float rim = exp(-min(e.x, e.y * 1.5) * 9.), wave = grain(vec3(p * vec2(2., 3.) + 5., time * .5)) - .5;
    vec3 sky = textureLod(heavensAt, normalize(dir + vec3(wave, -wave, wave) * .05), 1.).rgb;
    float veil = mist(vec3(p * 1.6, time * .13)) * smoothstep(1.4, .1, length(p * vec2(1., .7)));
    vec3 c = sky * 1.35 + vec3(1., .74, .38) * (rim * .75 + veil * .42) + vec3(1., .9, .7) * pow(veil, 4.) * 1.6;
    pixel = vec4(c, 1.);
    return;
  }
  float R = length(model[0].xyz);
  vec3 c = model[3].xyz / R, from = -c;
  float b = dot(from, dir), k = b * b - dot(from, from) + 1.;
  if (k <= 0.) discard;
  k = sqrt(k);
  float t0 = max(0., -b - k), t1 = -b + k, level = told[0].y;
  // from inside, the glass there is to see is the far side of it
  bool inside = t0 <= 0.;
  vec3 in_ = from + dir * t0, n = inside ? -normalize(from + dir * t1) : normalize(in_);
  float graze = pow(1. - max(0., -dot(n, dir)), 4.);
  vec3 back = reflect(dir, n), light = vec3(1., .94, .84);
  if (told[0].x > .5) {
    // the glass: only what glances off it, and a bubble or two. (The far wall is
    // behind the water, where there is water)
    if (inside && from.y + dir.y * t1 < level) discard;
    gl_FragDepth = depthAt((inside ? t1 : t0) * R);
    vec3 off = textureLod(heavensAt, back, 2.).rgb;
    // (a hollow glass draws the sun out into a smear)
    float spark = inside ? pow(max(0., dot(back, sun)), 90.) * .16 : pow(max(0., dot(back, sun)), 420.) * 2.6 + pow(max(0., dot(back, sun)), 26.) * .16;
    float pane = smoothstep(.93, .97, dot(n, normalize(vec3(-.5, .62, .6)))) * .10;
    float bubble = smoothstep(.77, .80, grain(n * 31.)) * .10;
    vec3 sheen = off * (.10 + 1.5 * graze) + vec3(.55, .85, .86) * pow(graze, 1.6) * .75 + light * (spark + pane + bubble * graze * 3.);
    float a = clamp(max(sheen.r, max(sheen.g, sheen.b)), 0., 1.);
    if (a < .004) discard;
    pixel = vec4(sheen / max(a, 1e-3), a);
    return;
  }
  // one side of the ball will do
  if (gl_FrontFacing) discard;
  bool side = in_.y < level;
  float t = side ? t0 : (level - from.y) / dir.y;
  if (!side && (t < t0 || t > t1 || dir.y >= 0.)) discard;
  vec3 p = from + dir * t;
  float day = smoothstep(-.1, .35, sun.y), px = length(fwidth(p.xz)) + 1e-5;
  vec3 deep = SEA_DEEP, pale = SEA_PALE;
  vec2 isle = (p.xz - told[1].xz) / vec2(1.25, 1.);
  float shore = length(isle) + (grain(vec3(p.xz * 13., 2.)) - .5) * .08;
  vec3 color;
  if (side) {
    // through the water, to the glass on the other side or the surface from below:
    // what stands in it before that is nearer than that, and shows
    float up = dir.y > 0. ? (level - from.y) / dir.y : 1e9, end = min(t1, up), run = end - t0;
    gl_FragDepth = depthAt(end * R);
    vec3 lean = vec3(sun.x, max(.8, abs(sun.y)), sun.z);
    color = vec3(0.);
    const int LOOKS = 5;
    for (int i = 0; i < LOOKS; i++) {
      // the light in it, and shafts of it that come down from the waves
      float f = (float(i) + .5) / float(LOOKS), s = run * f * f, wide = run * 2. * f / float(LOOKS);
      vec3 q = from + dir * (t0 + s);
      float down = (level - q.y) / (1. + level);
      vec2 foot = q.xz - lean.xz / lean.y * (q.y - level) * .5;
      float shaft = grain(vec3(foot * 8., time * .16)) * grain(vec3(foot * 19. + 7., time * .23));
      color += (seaLight(down, day) + pale * shaft * exp(-down * 3.) * (.5 + 1.6 * day)) * exp(-WET * s) * WET * wide;
    }
    vec3 q = from + dir * end, far_;
    if (up < t1) {
      // the surface from below: a round window on the sky overhead, and past its edge
      // the sea again, all of it broken by the waves
      float k1 = 1. - smoothstep(.2, .8, length(fwidth(q.xz)) * 17.);
      vec2 w = q.xz * 17., v = q.xz * 46.;
      vec3 m = normalize(vec3((grain(vec3(w, time * .7)) - .5) * .5 + (grain(vec3(v, time)) - .5) * .4 * k1, -1., (grain(vec3(w + 40., time * .7)) - .5) * .5 + (grain(vec3(v + 40., time)) - .5) * .4 * k1));
      vec3 out_ = refract(dir, m, 1.33);
      float open_ = smoothstep(0., .45, -out_.y * sign(m.y)) * step(.01, dot(out_, out_));
      vec3 sky = pow(textureLod(heavensAt, out_, 2.).rgb, vec3(1.8)) * 3. + pale * (.25 + .9 * day) + light * pow(max(0., dot(out_, sun)), 40.) * 3. * day;
      far_ = mix(seaLight(.12 + .3 * abs(dir.y), day) * 1.15, sky, open_);
      // the town's lamps, on the water over it
      vec2 near_ = (q.xz - told[1].xz) / vec2(1.25, 1.);
      far_ += vec3(1., .72, .35) * .05 / (.08 + 3. * dot(near_, near_)) * (.5 + grain(vec3(v, time)));
    } else far_ = pow(textureLod(heavensAt, dir, 1.).rgb, vec3(2.)) * .8 + pale * .2 * pow(1. - abs(dot(normalize(q), dir)), 3.);
    color += far_ * exp(-WET * run) + vec3(.35, 1., .85) * lampsOn(from, dir, t0, end);
    if (!inside) {
      color += vec3(.7, 1., .95) * exp(-abs(p.y - level) * 170.) * .5;
      color = mix(color, pale * .5, graze * .5);
    }
  } else {
    gl_FragDepth = depthAt(t * R);
    vec2 u = p.xz * 34., v = p.xz * 91.;
    float k1 = 1. - smoothstep(.2, .8, px * 34.), k2 = 1. - smoothstep(.2, .8, px * 91.);
    vec3 m = normalize(vec3((grain(vec3(u, time * .7)) - .5) * .34 * k1 + (grain(vec3(v, time * 1.3)) - .5) * .3 * k2, 1., (grain(vec3(u + 40., time * .7)) - .5) * .34 * k1 + (grain(vec3(v + 40., time * 1.3)) - .5) * .3 * k2));
    float f = .03 + .97 * pow(1. - max(0., -dot(m, dir)), 5.);
    vec3 r = reflect(dir, m);
    color = mix(deep, pale, smoothstep(.52, .30, shore)) * (.3 + .9 * day);
    color = mix(color, pow(textureLod(heavensAt, r, 3.).rgb, vec3(1.8)) * 2.2 + vec3(.01, .02, .03), f);
    color += light * pow(max(0., dot(r, sun)), 160.) * 3.;
    // surf about the island, and the glass wet above it
    float foam = smoothstep(.03, .0, abs(shore - .40 - .012 * sin(time * .9 + shore * 40.))) * (.4 + .8 * grain(vec3(p.xz * 60., time * .5)));
    color += vec3(.75, .85, .85) * foam * (.18 + .7 * day);
    color += vec3(1., .72, .35) * .10 / (.12 + 9. * dot(isle, isle)) * (.4 + .6 * grain(vec3(v, time)));
    color += pale * smoothstep(.985, 1., length(p)) * .8;
  }
  pixel = vec4(finish(color), 1.);
}`)];

export const SOURCES = {
  ship, plume, stream, corona, jar,
  // the ship, as the sun sees it
  shadow: [vertex('', 'uniform mat4 sunMatrix;').replace('gl_Position = project(world);', 'gl_Position = sunMatrix * vec4(world, 1.);'), fragment('in float reach; void main() { pixel = vec4(1.); }')],
  // the light about a star, or an engine: `size` is eight times the star's radius
  glow: [vertex('spot = position.xy * 2.; vec3 v = view * model[3].xyz + vec3(position.xy * size, 0.); gl_Position = vec4(v.x * lens.x + v.z * lens.z, v.y * lens.y + v.z * lens.w, v.z * depth.x + depth.y, -v.z); away = 1. + length(model[3].xyz);', 'out vec2 spot; out float away; uniform float size;'),
    plain(`gl_FragDepth = depthAt(away - 1.);
    float r = length(spot);
    if (r > 1.) discard;
    float near_ = .25 / max(r, .16), a = atan(spot.y, spot.x);
    // streamers, for what is large enough to have them
    float rays = size > 60. ? .62 + .9 * grain(vec3(cos(a) * 3.1, sin(a) * 3.1, time * .05)) * grain(vec3(cos(a) * 8., sin(a) * 8., time * .08 + r * 2.)) * 1.6 : 1.;
    // where its disc will be, a star that has only its light yet has a heart: brightest in the
    // middle, and even all round. (The streamers met there in dark spokes, on gray.)
    // own[0]: where the disc has its edge.
    float to = r / max(own[0], .01), ball = 1. - smoothstep(.4, .94, to), heart = ball * exp(-5.6 * to * to);
    float b = near_ * near_ * (.72 * mix(rays, 1., ball)) * pow(1. - r, 1.4);
    float white = mix(clamp(b * .5 - .12, 0., .7), .24 + .3 * heart, ball);
    pixel = vec4(mix(color.rgb, vec3(1., .96, .88), white), color.a * (1. - exp(-b * 1.5)) * (1. + .4 * heart));`, `in vec2 spot; in float away; uniform float size, time, own[8]; ${NOISE}`)],
  // a mote right before the eye is not a disc: it is gone
  points: [vertex('gl_PointSize = size * screen / gl_Position.w; small_ = 1. - smoothstep(5., 13., gl_PointSize * 360. / screen);', 'uniform float size, screen; out float small_;'),
    plain('pixel = vec4(color.rgb * clearAir(), color.a * small_ * soft(gl_PointCoord - .5));', `in float small_; ${SOFT}`)],
  // Spray and dust: color.a is how light it is. The wake's are points. A cloud of a planet's own may be
  // larger, and comes as a square: some drivers drop a point whole while part of it is in the picture yet.
  // Such a one has twice the number of its corner, 1 to 4, added to its solidity.
  puffs: [vertex(`float corner = floor(extra.x * .5), own = step(.5, corner);
  solid_ = extra.x - 2. * corner;
  gl_PointSize = clamp(extra.y * 2. * screen * lens.y / max(gl_Position.w, 1e-4), 1., 160. + 360. * own);
  spot_ = vec3(corner > 1.5 && corner < 3.5 ? .5 : -.5, corner > 2.5 ? .5 : -.5, own);
  gl_Position.xy += own * spot_.xy * gl_PointSize / screen * vec2(lens.x / lens.y, 1.) * gl_Position.w;`, 'uniform float screen; out float solid_; out vec3 spot_;'),
    plain('pixel = vec4(color.rgb * color.a, solid_ * soft(spot_.z > .5 ? spot_.xy : gl_PointCoord - .5));', `in float solid_; in vec3 spot_; ${SOFT}`)],
  dots: [vertex('gl_PointSize = size; shine = extra.x;', 'uniform float size; out float shine;'),
    plain('pixel = vec4(vec3(min(shine, 1.)), color.a * (shine > 1. ? shine - 1. : 1.));', 'in float shine;')],
  sky: [vertex(`ray = position; ${AT_END}`, 'out vec3 ray;'), fragment(`
in vec3 ray; ${NOISE} ${SKY}
void main() {
  vec3 color = heavens(normalize(ray));
  color += (fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(.06711, .00584)))) - .5) * .016;
  pixel = vec4(color, 1.);
}`)],
  stars: [vertex(`tint = extra.xy; ${AT_END} gl_PointSize = (2. + 3. * pow(extra.x, 5.) + 20. * pow(extra.x, 55.)) * max(1., ratio * .7);`, 'out vec2 tint; uniform float ratio;'), fragment(`
in vec2 tint;
void main() {
  vec2 p = abs(gl_PointCoord * 2. - 1.);
  float r = length(p);
  float flare = exp(-min(p.x, p.y) * 40.) * max(0., 1. - r);
  float a = exp(-r * 4.) + exp(-r * 15.) + flare * smoothstep(.94, 1., tint.x);
  pixel = vec4(mix(vec3(.48, .78, 1.), vec3(1., .72, .46), tint.y), a * (.38 + 1.5 * tint.x));
}`)],
  // The sheet a ring is from far. It is as good as flat, so near the eye it would fill the
  // screen on one side of its plane or the other: there it thins out, and leaves the
  // field to the pieces that it is made of
  rings: [ball, fragment(`${DEPTH} in vec3 local, radial, eye; uniform float alpha; ${TOLD} ${NOISE} ${HASH} ${RING}
// Grains in the sheet, about 1 in the mean: one to a cell at most, round on the screen
// however flat the sheet lies there. \`p\` in km, \`px\` what turns those into pixels, \`dot_\` its radius in them
float grains(vec2 p, float cell, mat2 px, float dot_) {
  vec2 c = floor(p / cell);
  vec3 h = hash3(ivec3(c, int(cell * 8.))), g = hash3(ivec3(c, 77 + int(cell * 8.)));
  float off = length(px * (p - (c + .5 + (h.xy - .5) * .56) * cell)), size = dot_ * (.5 + .7 * h.z * h.z);
  return step(g.x, .7) * (1. - smoothstep(size - .5, size + .6, off)) * (.5 + 1.6 * g.y);
}
void main() {
  writeDepth();
  float r = length(local.xy), away = length(eye);
  vec4 ring = ringAt(r, fwidth(r), atan(local.y, local.x));
  vec2 p = local.xy * told[3].x, dx = dFdx(p), dy = dFdy(p);
  // a pixel far off is long, and across it all there is only the mean
  float wide = max(length(dx), length(dy)), slim = abs(dx.x * dy.y - dx.y * dy.x) / max(wide, 1e-6);
  float level = max(log2(wide * 4.), -3.), low = floor(level), k = level - low, much = (1. - smoothstep(.7, 2.2, wide)) * sqrt(min(1., slim / max(wide, 1e-6)));
  float grain_ = 1.;
  if (much > .01) {
    mat2 px = inverse(mat2(dx, dy) + mat2(1e-6, 0., 0., 1e-6));
    grain_ = .72 + 1.5 * mix(grains(p, exp2(low), px, exp2(low) / wide * .25), grains(p, exp2(low + 1.), px, exp2(low) / wide * .5), k);
  }
  // near by it makes way for its pieces: round a small planet nearer, and what is narrow stays longest, for it hides nothing
  float close_ = told[3].y > .5 ? 1. : clamp(told[3].x / 1000., .12, 1.) * (isOf(THREADS) || isOf(ARCS) ? .25 : 1.);
  float a = ring.a * mix(1., grain_, much) * smoothstep(90., 1300., away / close_);
  pixel = vec4(ring.rgb * (.2 + .8 * ringLit(r, dot(normalize(radial), told[7].xyz))), min(a, 1.) * alpha);
}`)],
  // One of the pieces a ring is made of (src/rings.blood). They come relative to the camera.
  // own: 0 a number of its own, 1 how fast it turns, 2 how far out it is, in radii, 3 how much of it is seen
  piece: [vertex('place = world; vec3 out_ = world - told[4].xyz; tint = ringAt(own.z, 0., 0.).rgb; lit_ = ringLit(length(out_) / told[3].x, dot(normalize(out_), told[7].xyz));', `${LISTED} ${NOISE} ${RING}
out vec3 local, slope, place, tint; out float pit, lit_; flat out vec2 kind;
vec3 placed() {
  mat3 m = mat3(ix, iy, iz), r = roll(normalize(fract(own.x * vec3(7.3, 61.7, 311.)) - vec3(.5, .31, .47)), own.x * 6.3 + time * own.y);
  local = position; pit = more.x; kind = vec2(own.x, own.w);
  slope = m * (r * extra.xyz);
  return ip + m * (r * position);
}`, 'placed()'), fragment(`${DEPTH} ${TOLD} ${NOISE} ${FINISH}
in vec3 local, slope, place, tint; in float pit, lit_; flat in vec2 kind;
void main() {
  writeDepth();
  vec3 q = local + kind.x * 17., eye = normalize(-place), sun = told[7].xyz, n = normalize(slope), face = normalize(cross(dFdx(place), dFdy(place)));
  float px = length(fwidth(local));
  n = normalize(mix(n, face * sign(dot(face, eye)), .4));
  // lumps on it, finer and finer as it comes nearer
  float lumps = 0., f = 5., tall = 1.;
  for (int i = 0; i < 5; i++) {
    float seen = 1. - smoothstep(.12, .5, px * f);
    if (seen <= 0.) break;
    vec3 p = q * f + float(i) * 11.;
    vec3 way = vec3(grain(p), grain(p + 19.), grain(p + 41.)) - .5;
    n = normalize(n + way * seen * tall * .85);
    lumps += (way.x + way.y) * seen * tall;
    f *= 3.1; tall *= .8;
  }
  // ice, with dust on it in the hollows
  vec3 ice = ink(min(tint * .92, vec3(1.))), dust = ice * vec3(.40, .33, .30);
  vec3 color = mix(ice, dust, clamp(smoothstep(.38, .62, grain(q * 2.1) * .7 + .15 + lumps * .22) * .85 + pit * .5, 0., 1.)) * (.6 + .5 * kind.x);
  float day = max(0., dot(n, sun)), behind = max(0., -dot(n, sun)) * pow(max(0., -dot(eye, sun)), 3.);
  vec3 light = (vec3(2., 1.8, 1.55) * day + .5 * behind + .07) * lit_ + .03;
  float glint = pow(max(0., dot(n, normalize(sun + eye))), 60.) * lit_ * (1. - pit);
  vec3 lit = color * light + vec3(1., .96, .9) * glint * .2;
  // it is let in a sample of a pixel at a time, each piece at its own moment
  float a = clamp(kind.y * 1.3 - .3 * kind.x, 0., 1.);
  if (a < .02) discard;
  pixel = vec4(finish(lit), a);
}`)],
  // `color` is a star's own
  // own: 0 its sort: usual, a great red one, a small white one, one that is drawn out toward its
  // neighbour, or one with a companion; 1 a number of its own; 2 its radius; 3 how far it is drawn out;
  // 4 how much of its air there is round it
  star: [vertex('local = position; radial = mat3(model) * position; eye = -world;', `out vec3 local, radial, eye; uniform float own[8], time; ${NOISE}
vec3 placed() {
  // (the mesh is as large as the star)
  float R = length(position), out_ = 1., to;
  vec3 u = position / R;
  // a great one is never quite round, nor for long
  if (own[0] > .5 && own[0] < 1.5) out_ += .10 * (grain(u * 1.7 + vec3(own[1], time * .02, 0.)) - .5) + .035 * (grain(u * 4.1 + vec3(0., own[1], time * .03)) - .5);
  // one that is drawn away comes to a point on that side
  to = own[3] > 0. ? smoothstep(.45, 1., u.x) : 0.;
  return R * (u * out_ + vec3(own[3] * to * to, -u.yz * .30 * to));
}`, 'placed()'), fragment(`${BALL} ${NOISE} ${WELLING} uniform vec4 color; uniform float own[8];
void main() {
  writeDepth();
  vec3 n = normalize(local);
  float face = max(0., dot(normalize(radial), normalize(eye)));
  int sort = int(own[0] + .5);
  float px = length(fwidth(n)), near_ = 1. - smoothstep(.1, .6, px * 40.), mid_ = 1. - smoothstep(.1, .6, px * 9.);
  // cells that boil, bright threads between them, and a few small spots
  vec3 wide = vec3(grain(n * 4. + time * .012), grain(n * 4. + 7.), grain(n * 4. - time * .01)), q = n * 7. + (wide * .7 + vec3(grain(n * 9. + 3.), grain(n * 9. + 17.), grain(n * 9. + 31.)) * .3 - .5) * 2.2;
  float cell = mist(q + time * .03);
  float thread = pow(1. - abs(2. * grain(n * 13. + cell * 3. - time * .03) - 1.), 6.);
  float field = grain(n * 7.4 + 11.), belt = smoothstep(.55, .3, abs(n.y)) * smoothstep(.04, .14, abs(n.y));
  float spot = (smoothstep(.76, .80, field) * .5 + smoothstep(.82, .88, field) * .6) * belt;
  float heat = .42 + (.7 * (cell - .5) + thread * .22) * mid_ - spot * .5 * mid_;
  // nearer by, what the cells are made of: grains that well up bright and sink
  // dark between, three sizes of them, each as it gets large enough to see
  if (near_ > 0.) {
    // what bends them has to be smooth: the noise has steps, and would comb them
    vec3 bend = sin(n.yzx * 9. + time * .04) + sin(n.zxy * 17. + 2. - time * .03) * .6 + sin(n.yzx * 31. + n.zxy * 12.) * .35;
    float s1 = welling(n * 30. + bend * .8, time * .5), k1 = 1. - smoothstep(.15, .7, px * 80.), grains = s1;
    if (k1 > 0.) {
      float s2 = welling(n * 128. + sin(n.zxy * 70. + bend * 2.) * .5, time * .9), k2 = 1. - smoothstep(.08, .32, px * 380.);
      grains = mix(s1, s1 * .55 + s2 * .5, k1);
      if (k2 > 0.) grains = mix(grains, s1 * .42 + s2 * .36 + .30 * welling(n * 610. + sin(n.yzx * 340. + bend * 3.) * .5, time * 1.6), k2);
      // threads of fire laid across them, the way the field runs
      float comb = grain(vec3(n.xy * 150. + cell * 9., n.z * 26. - time * .2)) * smoothstep(.42, .62, grain(n * 21. + 5.));
      grains += smoothstep(.42, .72, comb) * .5 * k1;
    }
    heat = mix(heat, -.02 + .30 * cell + .60 * grains * grains + thread * .10 - spot * .4, near_);
  }
  heat *= .52 + .58 * pow(face, .6);
  vec3 low = color.rgb * color.rgb * vec3(.8, .55, .5), high = mix(color.rgb, vec3(1., .96, .82), mix(.72, .52, near_));
  vec3 plasma = mix(mix(low, color.rgb, smoothstep(.06, .36, heat)), high, smoothstep(.3, .74, heat));
  plasma += color.rgb * pow(1. - face, 5.) * .5;
  if (sort == 1) {
    // a few great cells, each as wide as a world, and an edge one can nearly see through
    // (they bend by what bends the small ones, which is paid for)
    vec3 g = n * 2.1 + own[1] + (wide - .5) * 1.3;
    float big = mist(g + time * .010), seam = pow(1. - abs(2. * grain(g * 1.9 + 5. - time * .012) - 1.), 5.);
    float h = .16 + .95 * smoothstep(.30, .74, big) - .20 * seam + .22 * (heat - .4);
    h *= .52 + .55 * pow(face, .85);
    plasma = mix(mix(low * .55, color.rgb * .95, smoothstep(.04, .42, h)), mix(color.rgb, vec3(1., .88, .62), .62), smoothstep(.42, .95, h));
    // it has no edge: it goes dark there, unevenly, and the air before it takes over
    float fray = wide.y * .6 + cell * .4;
    plasma *= mix(mix(1., .10, own[4]), 1., smoothstep(0., .30 + .45 * smoothstep(.25, .75, fray), face));
  } else if (sort == 2) {
    // smooth, and too bright to have a face: only its limb and a slow shimmer tell that it is a ball
    float sheen = grain(n * vec3(3., 11., 3.) + own[1] + time * .05) * .6 + grain(n * 26. - time * .1) * .4;
    plasma = mix(color.rgb * .78, vec3(1.), smoothstep(.12, .75, face * (.86 + .28 * sheen)));
  } else if (sort == 3) {
    // hottest where it is drawn away
    float to = smoothstep(.55, 1., n.x);
    plasma = mix(plasma, mix(color.rgb, vec3(1., .93, .78), .7) * (.75 + .5 * cell), to * .85);
  }
  pixel = vec4(plasma, alpha);
}`)],
  moon: [ball, fragment(`${BALL} ${NOISE} ${HASH} uniform mat4 model; uniform vec4 told[13];
// craters of one size: how they lean the ground, and how deep it is there
vec4 bowls(vec3 p, int own_) {
  vec4 sum = vec4(0.);
  ivec3 c = ivec3(floor(p - .5));
  for (int i = 0; i < 8; i++) {
    ivec3 g = c + ivec3(i & 1, (i >> 1) & 1, i >> 2);
    vec3 h = hash3(g + own_), o = p - vec3(g) - .5 - (h - .5) * .5;
    float r = .12 + .34 * h.x * h.y, x = length(o) / r;
    if (x > 1.6) continue;
    float lip = (x - 1.) / .2;
    sum.xyz += normalize(o) * ((x < 1. ? x * x * 1.6 : 0.) - lip * exp(-lip * lip) * 1.2);
    // the floor is dark, the lip pale
    sum.w += smoothstep(1., .55, x) - .7 * exp(-lip * lip);
  }
  return sum;
}
vec3 lightOf() { int hue = int(told[1].w + .5); return hue == 0 ? vec3(1.1, .56, .20) : hue == 1 ? vec3(.22, .85, .80) : hue == 2 ? vec3(.66, .44, 1.15) : hue == 3 ? vec3(.95, .85, .45) : vec3(1.05, .36, .44); }
// Of an open moon what was inside, each shape in a way of its own: its color with the light that is in there. 'l' is where, in radii, 'out_' which way
// the rock faces there, 'own' the color of its light, 'bare' of its rock
vec3 insideOf(int shape, vec3 l, vec3 out_, vec3 n, vec3 own, vec3 bare, float day) {
  float fine = grain(l * 21. + 4.);
  if (shape == 2) {
    // cut through: beds about the middle, one over the other, none as thick as the next, and every third or so still shines
    float deep = length(l) + .06 * (mist(l * 2.6) - .5) + .012 * (fine - .5), t = deep * 10. + 1.1 * sin(deep * 8. + told[0].y), bed = floor(t), at = t - bed, px = fwidth(deep) * 14. + .04;
    vec2 h = vec2(hash3(ivec3(int(bed), 5, int(told[0].y))).x, hash3(ivec3(int(bed) + 1, 5, int(told[0].y))).x), third = step(vec2(.5), 1. - min(vec2(1.), abs(mod(vec2(bed, bed + 1.) + floor(told[0].y), 3.) - 1.)));
    float edge = smoothstep(1. - px, 1., at), one = mix(h.x, h.y, edge), lit = mix(third.x, third.y, edge) * (.25 + 3. * at * (1. - at)), seam = smoothstep(.10 + px, 0., at);
    vec3 rock = bare * mix(.40, 1.35, one) * (.7 + .6 * fine) * (1. - .5 * seam);
    // (each lights those beside it)
    return rock * (.10 + .20 * day + own * (.10 + .22 * (1. - at) * (1. - lit))) + own * (lit * (.16 + .62 * grain(l * 9. + 2.) * (.55 + .9 * mist(l * 24.))) + .6 * smoothstep(.30, .08, deep) * (.5 + fine));
  }
  if (shape == 3) {
    // bored: as smooth as glass, with threads of light along it, that one sees again in its walls
    vec3 q = l - vec3(0., .16 * sin(2.2 * l.x), .13 * sin(1.7 * l.x + .8));
    float round_ = atan(q.z, q.y) * .7957747 + .30 * sin(l.x * 3.1), off = abs(fract(round_) - .5) * 1.2566 * length(q.yz);
    vec3 to = normalize(eye), back = reflect(-to, n), along = normalize(model[0].xyz);
    float rim = pow(1. - clamp(dot(to, n), 0., 1.), 3.), sheen = pow(abs(dot(back, along)), 18.);
    return bare * (.05 + .10 * day + .05 * fine) + own * (1.15 * smoothstep(.0075, .002, off) + .30 * exp(-off * 22.) + .30 * rim + .035) + vec3(.55, .62, .75) * sheen * .22;
  }
  if (shape == 6) {
    // the smaller moon in it lights the walls as it goes by, and what it does not reach lies in the dark
    vec3 to = told[1].xyz - l;
    float far = length(to), rough = mist(l * 13.), on = smoothstep(-.05, .80, dot(out_, to / far) + .9 * (rough - .5) + .25 * (fine - .5));
    return bare * (.6 + .5 * rough + .3 * fine) * (vec3(1., .74, .42) * on * 1.15 / (.30 + 2.4 * far * far) + vec3(.030, .026, .034) + .10 * day);
  }
  // a shell: dust on its walls, and a few veins that light it
  float vein = pow(1. - abs(2. * grain(l * 3.1 + 3.) - 1.), 22.) * smoothstep(.40, .62, grain(l * 1.7 + 21.)), facing = .5 - .5 * dot(out_, l / max(.05, length(l)));
  vec3 rock = bare * (.35 + .5 * mist(l * 6.) + .35 * mist(l * 31.) + .3 * fine);
  return rock * (.05 + .14 * day) + own * (rock * (.16 + .46 * facing) + vein * .95);
}
void main() {
  writeDepth();
  // told: 0 which: dust, ice, two faces, sulphur, iron, grooves or a dark one; and a number of its own
  //       2 whether it is drawn out: then it does not face where a ball would
  int look = int(told[0].x + .5);
  vec3 n = normalize(radial), l = normalize(local);
  // 3 which shape it has, from 1 on, if one can fly into it: then it is told which way it faces, and how much of it was inside. (The small one that lights another has .4)
  //   4 to 6 where that one is in it, 7 the color of its light
  int shape = int(told[0].w + .3);
  float dim = shape == 5 && faces.w < 1.5 ? smoothstep(.30, .97, length(faces.xyz * 2. - 1.)) * .7 + .3 : 1.;
  bool open_ = shape > 0, cut = shape == 1 || shape == 2 || shape == 3 || shape == 6;
  float inside_ = open_ ? faces.w : 0.;
  vec3 within = vec3(0.);
  if (shape == 5 && inside_ > 1.5) {
    // a crystal of a geode: flat sides, lit from its foot on up to the point, and one sees the light that is behind it
    float up = inside_ - 2.; vec3 c = normalize(mat3(model) * (faces.xyz * 2. - 1.)), to = normalize(eye), own = lightOf();
    // (dark at its foot, and no two of its sides alike)
    float rim = pow(1. - clamp(dot(c, to), 0., 1.), 2.), veil = grain(local * vec3(17.) + 3.), side = .5 + .5 * dot(faces.xyz * 2. - 1., normalize(vec3(.5, .7, -.5))), sheen = pow(max(0., dot(reflect(-to, c), sun)), 30.);
    side *= side;
    pixel = vec4(own * (.035 + .20 * side + (1.05 * up * up + .22 * up) * (.25 + .85 * side)) * (.6 + .8 * veil) + mix(own, vec3(1.), .55) * (.55 * rim * (.15 + up) * up + sheen * .6), alpha);
    return;
  }
  if (open_) { n = normalize(mat3(model) * (faces.xyz * 2. - 1.)); l = local; }
  // (a cut begins at its rim, and that is asked at each pixel: by corners it would be torn)
  if (cut) inside_ = max(smoothstep(.04, .30, .95 - length(l)), 1. - smoothstep(.55, .80, dot(normalize(faces.xyz * 2. - 1.), normalize(l))));
  if (cut && inside_ > 0.) {
    vec3 own = lightOf();
    vec3 bare = look == 1 ? vec3(.62, .70, .78) : look == 2 ? vec3(.52, .47, .42) : look == 3 ? vec3(.72, .58, .34) : look == 4 ? vec3(.62, .34, .22) : look == 6 ? vec3(.34, .33, .40) : vec3(.58, .52, .47);
    within = insideOf(shape, l, normalize(faces.xyz * 2. - 1.), n, own, bare, smoothstep(-.08, .13, dot(n, sun)));
    if (inside_ > .995) { pixel = vec4(within, alpha); return; }
  }
  if (told[0].z > .5) n = normalize(mat3(model) * (local / vec3(dot(model[0].xyz, model[0].xyz), dot(model[1].xyz, model[1].xyz), dot(model[2].xyz, model[2].xyz))));
  float px = length(fwidth(l)) + 1e-6;
  float a = mist(l * 6.), b = mist(l * 32. + a);
  // finer and finer as it comes nearer, each before it would be missed. (What is inside nothing ever struck)
  vec4 pit = vec4(0.);
  float dust = 0., struck = 1. - smoothstep(.15, .45, inside_);
  for (int i = 0; i < 4; i++) {
    float f = 4.5 * exp2(1.75 * float(i)), seen = 1. - smoothstep(.06, .3, px * f);
    if (seen <= 0.) break;
    if (struck > 0.) pit += bowls(l * f + 7. * float(i), 40 * i) * seen * struck * (1. - .16 * float(i));
    dust += (mist(l * f * 9.) - .5) * seen * .5;
  }
  vec3 rock = mix(vec3(.35, .24, .23), vec3(1., .85, .68), smoothstep(.39, .76, a * .7 + b * .5 + dust * .16));
  rock *= clamp(1. - .22 * pit.w + dust * .35, .4, 1.3);
  vec3 glow = vec3(0.);
  if (look > 0) {
    float own_ = told[0].y, fine_ = 1. - smoothstep(.02, .12, px * 9.), wide_ = mist(l * 2.3 + own_);
    float few = look == 1 || look == 3 ? .25 : 1.;
    pit *= few;
    if (look == 1) {
      // ice, and the cracks in it
      vec3 w = l * 3.1 + own_ + (wide_ - .5) * 1.6;
      float c1 = pow(1. - abs(2. * grain(w) - 1.), 14.), c2 = pow(1. - abs(2. * grain(w * 2.7 + 9.) - 1.), 16.) * fine_;
      rock = mix(vec3(.62, .72, .80), vec3(.94, .96, .98), smoothstep(.3, .7, wide_ + .4 * dust));
      rock = mix(rock, vec3(.55, .30, .22), clamp(c1 + .7 * c2, 0., 1.) * .75);
    } else if (look == 2) {
      // one side has swept up all the soot of its way
      float side = smoothstep(-.12, .12, l.x + (wide_ - .5) * .5 + (b - .5) * .3);
      rock = mix(vec3(.13, .10, .09), vec3(.86, .83, .78), side) * (.75 + .5 * b);
    } else if (look == 3) {
      // sulphur, and what still boils under it
      rock = mix(vec3(.93, .80, .38), vec3(.95, .93, .74), smoothstep(.4, .7, wide_)) * (.8 + .4 * b);
      float vent = grain(l * 5.2 + own_ * 3.), ring = smoothstep(.70, .76, vent);
      rock = mix(rock, vec3(.80, .33, .12), smoothstep(.60, .70, vent) * .8);
      rock = mix(rock, vec3(.07, .04, .04), ring);
      glow = vec3(1.4, .42, .06) * smoothstep(.79, .86, vent) * (.7 + .3 * sin(time * .6 + vent * 60.));
    } else if (look == 4) {
      rock = mix(vec3(.30, .13, .09), vec3(.78, .42, .26), smoothstep(.3, .75, a * .6 + b * .5)) * (.8 + .4 * wide_);
    } else if (look == 5) {
      // grooves, as if it had been combed one way and then another
      vec3 way = grain(l * 1.7 + own_) > .5 ? vec3(.8, .5, .33) : vec3(-.3, .75, .59);
      float g = sin(dot(l, way) * 62. + 5. * wide_) * (1. - smoothstep(.014, .034, px));
      rock = mix(vec3(.42, .45, .47), vec3(.80, .80, .76), .5 + .5 * g * smoothstep(.35, .55, b + .1)) * (.75 + .5 * a);
    } else {
      rock = mix(vec3(.10, .10, .13), vec3(.26, .24, .27), b) + vec3(.5, .52, .5) * smoothstep(.70, .8, grain(l * 7. + own_)) * .5;
    }
    rock *= clamp(1. - .22 * pit.w + dust * .3, .4, 1.3);
  }
  vec3 flat_ = open_ ? normalize(faces.xyz * 2. - 1.) : l, lean = pit.xyz - flat_ * dot(pit.xyz, flat_), m = normalize(n - mat3(model) * lean / length(model[0].xyz) * .33);
  float day = smoothstep(-.08, .13, dot(n, sun) + .26 * (b - .5));
  rock *= dim;
  if (open_) {
    // hardly any sun in there, and a light of its own, that comes from the middle and lies in the hollows of the rock
    day *= 1. - .9 * inside_;
    if (!cut) {
      vec3 own = lightOf();
      float deep_ = smoothstep(.25, 1., inside_) * dim, facing = shape == 4 && length(l) < .5 ? .8 : .5 + .5 * dot(flat_, -l / max(.05, length(l))), vein = pow(1. - abs(2. * grain(l * 3.1 + 3.) - 1.), 22.) * smoothstep(.45, .7, grain(l * 1.7 + 21.));
      // (the kernel of a cage shines by night, the crystals of a geode at their points)
      glow += own * deep_ * (mix(rock, vec3(.34 + .2 * (b - .5)), .45) * (.12 + .46 * facing) + vein * .45) * (shape == 4 ? length(l) < .5 ? 2.6 : .8 : 1.);
      // (and lights its ribs from within)
      if (shape == 4) glow += own * rock * .55 * max(0., dot(flat_, -normalize(l))) * smoothstep(.25, .5, length(l));
    }
  }
  if (told[0].w > .2 && told[0].w < .5) { float v = pow(1. - abs(2. * grain(l * 2.3 + 5.) - 1.), 6.); glow += vec3(1., .78, .45) * (rock * .5 + .25 + .7 * v); }
  pixel = vec4(mix(rock * (.075 + day * (.22 + .76 * max(0., dot(m, sun)))) + vec3(.01, .012, .04) + glow, within, cut ? inside_ : 0.), alpha);
}`)],
  // lays in a flood that was painted small, over the sky that is behind it. Its color
  // is multiplied by its cover, so an edge is as soft as a texel is wide. Depth that
  // runs as 1 / distance is even across a flat stretch, so between texels it is
  // exact, but for where the flood breaks off
  floodLaid: [`${HEAD}void main() { gl_Position = vec4(vec2((gl_VertexID << 1) & 2, gl_VertexID & 2) * 2. - 1., 0., 1.); }`, fragment(`
uniform sampler2D floodPaint, floodDepth; uniform vec2 across;
#ifdef REVERSED
const float EMPTY = 0.;
#else
const float EMPTY = 1.;
#endif
void main() {
  vec2 size = vec2(textureSize(floodPaint, 0)), at = gl_FragCoord.xy / across * size - .5, base = floor(at), f = at - base;
  vec4 sum = vec4(0.);
  float depth[4], share[4], low = 1e9, high = 0., near_ = 0., whole = 0., at_ = 0., most = 0.;
  for (int i = 0; i < 4; i++) {
    vec2 o = vec2(i & 1, i >> 1);
    ivec2 p = ivec2(clamp(base + o, vec2(0.), size - 1.));
    float w = mix(1. - f.x, f.x, o.x) * mix(1. - f.y, f.y, o.y);
    sum += texelFetch(floodPaint, p, 0) * w;
    depth[i] = texelFetch(floodDepth, p, 0).r;
    // (a texel on the edge may have kept the depth of what is not flood)
    share[i] = depth[i] == EMPTY ? 0. : w + 1e-4;
    whole += share[i];
    if (share[i] > 0.) { low = min(low, depth[i]); high = max(high, depth[i]); }
  }
  if (sum.a < .01 || whole <= 0.) discard;
  // where one swell stands before another, a pixel is as far off as one of them
  if (high > low * 1.25) {
    float middle = sqrt(low * high);
    for (int i = 0; i < 4; i++) near_ += depth[i] > middle ? share[i] : 0.;
    for (int i = 0; i < 4; i++) if ((depth[i] > middle) != (near_ * 2. > whole)) share[i] = 0.;
  }
  for (int i = 0; i < 4; i++) { at_ += depth[i] * share[i]; most += share[i]; }
  pixel = sum;
  gl_FragDepth = at_ / most;
}`)],
  // lays the half-size layer over the picture: each pixel takes from those of its
  // four neighbours that saw as far as it does, so nothing bleeds round an edge
  softly: [`${HEAD}void main() { gl_Position = vec4(vec2((gl_VertexID << 1) & 2, gl_VertexID & 2) * 2. - 1., 0., 1.); }`, fragment(`${DEPTH_SEEN.replace('in float reach;', '')}
uniform sampler2D layer;
void main() {
  vec2 size = vec2(textureSize(layer, 0)), at = gl_FragCoord.xy / across * size - .5, base = floor(at), f = at - base;
  float here = log2(1. + awayAt(texelFetch(depthSeen, ivec2(gl_FragCoord.xy), 0).r)), whole = 0.;
  vec4 sum = vec4(0.);
  for (int i = 0; i < 4; i++) {
    vec2 o = vec2(i & 1, i >> 1), uv = clamp((base + o + .5) / size, vec2(0.), vec2(1.));
    float there = log2(1. + awayAt(texture(depthSeen, uv).r)), w = mix(1. - f.x, f.x, o.x) * mix(1. - f.y, f.y, o.y);
    w = (w + .004) / (.02 + abs(there - here));
    sum += texture(layer, uv) * w;
    whole += w;
  }
  pixel = sum / whole;
  if (pixel.a < .003) discard;
}`)],
  ...DEEP,
};
