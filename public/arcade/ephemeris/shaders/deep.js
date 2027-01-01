// Deep space: rocks, slabs, what people built, gas, tails, beams and lamps.
//
// Each draw is told 13 vec4 (`node_told` in src/deep.blood):
//   0..6  the program's own, listed above each below
//   7     the way to the sun; a number that differs from place to place
//   8     the ship from the camera; its speed, km/s
//   9     which way it is going
//   10 11 the light the sky gives from above and from below
// Lengths are planet km. The volumes are boxes drawn by their far sides, so
// that they still show with the camera inside.
import { DEPTH, HEAD, NOISE, ROLL, fragment, vertex } from './common.js';

export const TOLD = 'uniform vec4 told[13];';

/** Four kinds of noise in one block that repeats: broad lumps, threads, hairs
 *  and grains. Made once, a slice at a time. */
export const GAS = [`#version 300 es
void main() { gl_Position = vec4(vec2((gl_VertexID << 1) & 2, gl_VertexID & 2) * 2. - 1., 0., 1.); }`, `#version 300 es
precision highp float; precision highp int;
uniform float slice, across; out vec4 pixel;
float at(ivec3 c, int n) {
  uvec3 v = uvec3((c + n) % n) * 1664525u + 1013904223u + uint(n);
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; v ^= v >> 16u; v.x += v.y * v.z;
  return float(v.x & 0xffffffu) / 16777216.;
}
float lump(vec3 p, int n) {
  p *= float(n);
  ivec3 c = ivec3(floor(p));
  vec3 f = fract(p);
  f *= f * (3. - 2. * f);
  ivec2 o = ivec2(0, 1);
  return mix(mix(mix(at(c, n), at(c + o.yxx, n), f.x), mix(at(c + o.xyx, n), at(c + o.yyx, n), f.x), f.y),
             mix(mix(at(c + o.xxy, n), at(c + o.yxy, n), f.x), mix(at(c + o.xyy, n), at(c + o.yyy, n), f.x), f.y), f.z);
}
float crease(vec3 p, int n) { return 1. - abs(2. * lump(p, n) - 1.); }
void main() {
  vec3 p = vec3(gl_FragCoord.xy, slice) / across, w = p + (vec3(lump(p, 5), lump(p, 6), lump(p, 8)) - .5) * .16;
  pixel = vec4(.55 * lump(p, 4) + .3 * lump(p, 9) + .15 * lump(p, 19), .62 * crease(w, 7) + .38 * crease(w, 15), .6 * crease(w, 18) + .4 * crease(w, 33), .5 * lump(w, 12) + .3 * lump(w, 25) + .2 * lump(w, 40));
}`];
const GAS_IN = 'uniform highp sampler3D gas;';

export const HASH = `
vec3 hash3(ivec3 p) {
  uvec3 v = uvec3(p) * 1664525u + 1013904223u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  v ^= v >> 16u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  return vec3(v & 0xffffffu) / 16777216.;
}`;

/** The end of every solid: from light to screen, bright parts rolled off. */
export const FINISH = `
vec3 finish(vec3 light) {
  light *= 1.15;
  light = light * (1. + light * .16) / (1. + light * .55);
  return pow(light, vec3(1. / 2.2));
}
vec3 ink(vec3 c) { return pow(c, vec3(2.2)); }`;

/** The sea in the bottle: the light in it, by how much of the way down it is, and
 *  how fast a radius of the bottle of it hides what is behind. */
export const WATER = `
const vec3 SEA_DEEP = vec3(.004, .045, .075), SEA_PALE = vec3(.03, .34, .36);
const float WET = 1.7;
vec3 seaLight(float down, float day) { return mix(SEA_PALE, SEA_DEEP, smoothstep(0., .55, down)) * (.35 + .75 * day); }`;

/** For what may be drawn once for each of a list. */
export const LISTED = `${TOLD}
layout(location = 2) in vec2 more;
layout(location = 4) in vec3 ix; layout(location = 5) in vec3 iy; layout(location = 6) in vec3 iz; layout(location = 7) in vec3 ip;
layout(location = 8) in vec4 own;
uniform float listed, time, screen;
mat3 roll(vec3 a, float t) {
  float c = cos(t), s = sin(t), k = 1. - c;
  return mat3(c + a.x * a.x * k, a.x * a.y * k + a.z * s, a.x * a.z * k - a.y * s, a.x * a.y * k - a.z * s, c + a.y * a.y * k, a.y * a.z * k + a.x * s, a.x * a.z * k + a.y * s, a.y * a.z * k - a.x * s, c + a.z * a.z * k);
}
mat3 tumble() { return roll(normalize(own.xzw - vec3(.5, .31, .47)), own.x * 6.3 + time * own.y); }`;

/** Marks in a line, as they wrote: a stem with strokes to either side, in
 *  words. \`u\` is across the stem and \`v\` along it, km; \`size\` one stroke. */
const SCRIPT = `
float script(float u, float v, float size, float seed) {
  float px = max(fwidth(u), fwidth(v)) + 1e-4, thin = max(size * .16, px * .7);
  float ink = 1. - smoothstep(thin, thin + px, abs(u));
  float at = v / size, j = floor(at);
  vec3 word = hash3(ivec3(int(floor(j / 6.)), int(seed * 91.), 5)), h = hash3(ivec3(int(j), int(seed * 91.), 9));
  float there = step(word.x * .5, .36) * step(h.x, .82) * step(.5, mod(j, 6.));
  float lean = (h.y - .5) * .9, side = h.z < .4 ? -1. : h.z < .8 ? 1. : 0.;
  float long_ = size * (1. + 2.2 * h.y);
  float y = (fract(at) - .5) * size + lean * u;
  float stroke = (1. - smoothstep(thin, thin + px, abs(y))) * (1. - smoothstep(long_ - px, long_ + px, abs(u))) * (side == 0. ? 1. : step(0., u * side));
  // too far to read, it is only a line
  return max(ink * min(1., size * .3 / px + .25), there * stroke * (1. - smoothstep(size * .4, size * 1.2, px)));
}`;

/** Lets a solid thing in a grain at a time: so `much` of its points are there, in their own light, and through the
 *  others one sees what is behind it. (A new sector once came up out of black, all at once: before a bright sky those
 *  were holes in it.) */
const letIn = (much) => `if (${much} < 1. && fract(52.9829 * fract(dot(floor(gl_FragCoord.xy), vec2(.06711, .00584)))) >= ${much}) discard;`;

// 0 color, how much ore; 1 the ore's color; 2 the width of a stretch of the
// belt and how far it shows, or 0; how brightly its own breath lights it; in which stretches
// there are any, a bit for each; 3 the middle of the gap in the belt, half its width, where
// the belt ends, and the stretch that a world has swept
const rock = [vertex('place = world;', `${LISTED} ${ROLL}
out vec3 local, slope, place; out vec4 kind; out float pit, faint, size, come;
vec3 placed() {
  local = position; pit = more.x; kind = own; faint = 1.; come = 1.; size = length(model[0].xyz);
  if (listed < .5) { kind = vec4(.3); slope = mat3(model) * extra.xyz; return position; }
  mat3 m = mat3(ix, iy, iz), r = tumble();
  vec3 at = ip;
  float wider = 1.;
  size = length(ix);
  if (told[2].x > 0.) {
    // the belt repeats: show the stretch the camera is in
    vec3 eye = -(model[3].xyz * mat3(model));
    float turns = round((atan(eye.z, eye.x) - ip.x) / told[2].x), a = ip.x + turns * told[2].x;
    int many = int(round(6.2831853 / told[2].x)), part = (int(turns) + many) % many;
    if (((int(told[2].w) >> part) & 1) == 0) return vec3(0.);
    // each stretch has its own share of them, at heights and distances of its own. (Never
    // farther along: there the next stretch begins, and it would come and go at once)
    uint one = floatBitsToUint(own.x) + uint(part) * 7919u;
    if (roll(one) > .6 + .4 * roll(uint(part) * 31u + 5u)) return vec3(0.);
    // (of the swept one only the ends are left)
    if (part == int(told[3].w) && abs(ip.x / told[2].x - .5) * 2. < .72 + .28 * roll(one + 5u)) return vec3(0.);
    float side = ip.z < told[3].x ? -1. : 1., off = side * (ip.z - told[3].x) + (roll(one + 1u) - .5) * 240.;
    float far = told[3].x + side * max(off, told[3].y * (1. + .4 * roll(one + 2u)));
    far = min(far, told[3].z - 60. * roll(one + 6u));
    at = vec3(cos(a) * far, ip.y * (roll(one + 3u) < .5 ? -1. : 1.) * (.7 + .6 * roll(one + 4u)), sin(a) * far);
    // (it is let in as large as it is: what grows as one comes near is seen to grow)
    come = 1. - smoothstep(.6, 1., distance(at, eye) / told[2].y);
    if (come <= 0.) return vec3(0.);
  }
  // nothing gets smaller than a pixel: it pales instead
  // (by how long it is, for one that is drawn out)
  float px = max(size, max(length(iy), length(iz))) * lens.y * screen / length((model * vec4(at, 1.)).xyz);
  if (px < .8) { faint = px / .8; wider = min(.8 / max(px, 1e-3), 40.); }
  // (one may be drawn out: what faces out of it leans the other way)
  slope = mat3(model) * (m * (r * extra.xyz * dot(ix, ix) / vec3(dot(ix, ix), dot(iy, iy), dot(iz, iz))));
  return at + m * (r * position) * wider;
}`, 'placed()'), fragment(`${DEPTH} ${TOLD} ${NOISE} ${GAS_IN} ${HASH} ${FINISH}
in vec3 local, slope, place; in vec4 kind; in float pit, faint, size, come;
uniform vec3 sun; uniform float alpha;
// pits in the lattice: the slope they add, and how deep it is here
vec4 pits(vec3 p, float seed) {
  vec4 sum = vec4(0.);
  ivec3 c = ivec3(floor(p - .5));
  for (int i = 0; i < 8; i++) {
    ivec3 g = c + ivec3(i & 1, (i >> 1) & 1, i >> 2);
    vec3 h = hash3(g + int(seed * 60.));
    vec3 o = p - vec3(g) - .5 - (h - .5) * .5;
    float r = .1 + .32 * h.x * h.y, x = length(o) / r;
    if (x > 1.5) continue;
    float lip = (x - 1.) / .2;
    sum.xyz += normalize(o) * ((x < 1. ? x * 1.5 : 0.) - lip * exp(-lip * lip) * 1.1);
    sum.w = max(sum.w, 1. - x);
  }
  return sum;
}
vec3 rough(vec3 p) {
  p /= 12.;
  float a = texture(gas, p).a, e = .02;
  return vec3(texture(gas, p + vec3(e, 0., 0.)).a, texture(gas, p + vec3(0., e, 0.)).a, texture(gas, p + vec3(0., 0., e)).a) - a;
}
void main() {
  ${letIn('come * alpha')}
  writeDepth();
  vec3 q = local + kind.x * 17., eye = normalize(-place), n0 = normalize(slope);
  float px = length(fwidth(local)) + 1e-5;
  float near1 = 1. - smoothstep(.1, .5, px * 5.), near2 = 1. - smoothstep(.1, .5, px * 14.), near3 = 1. - smoothstep(.1, .5, px * 60.);
  // the noise lives on the rock, which turns: bring its slope along
  vec3 dx = dFdx(place), dy = dFdy(place), lx = dFdx(local), ly = dFdy(local);
  vec3 bump = vec3(0.);
  vec4 big = pits(q * 2.6, kind.z), small = near2 > 0. ? pits(q * 7.5, kind.w) : vec4(0.);
  bump += big.xyz * .5 * near1 + small.xyz * .42 * near2;
  bump += rough(q * 5.) * 1.5 * near1 + rough(q * 17.) * 1.1 * near2;
  if (near3 > 0.) bump += rough(q * 70.) * .8 * near3;
  vec3 face = normalize(cross(dx, dy));
  vec3 n = normalize(mix(n0, face * sign(dot(face, n0)), .45));
  float bx = dot(bump, lx), by = dot(bump, ly);
  vec3 r1 = cross(dy, n), r2 = cross(n, dx);
  float det = dot(dx, r1);
  n = normalize(n - (r1 * bx + r2 * by) * sign(det) / max(abs(det), 1e-9) * size);

  float broad = grain(q * 1.9), fine_ = mist(q * 6.);
  vec3 color = ink(told[0].rgb) * (.62 + .7 * kind.z) * mix(.6, 1.45, smoothstep(.25, .8, broad * .6 + fine_ * .5));
  color = mix(color, color * vec3(1.35, 1.05, .8), smoothstep(.5, .75, grain(q * 1.1 + 9.)) * .6);
  float deep = max(pit, max(big.w * near1, small.w * near2 * .8));
  color *= 1. - .55 * smoothstep(0., .9, deep);

  float day = max(0., dot(n, sun)) * smoothstep(-.12, .2, dot(n0, sun));
  vec3 light = vec3(3.9, 3.3, 2.6) * day;
  light += (told[10].rgb * (.5 + .5 * n.y) + told[11].rgb * (.5 - .5 * n.y)) * .3 * (1. - .6 * deep) + told[2].z * vec3(.8, 1., 1.1);
  vec3 lit = color * light;
  // ore runs in seams, and its crystals each have a face of their own
  float vein = abs(grain(q * 2.7 + 31.) - .5), thin_ = .012 + px * 1.5;
  float seam = (1. - smoothstep(thin_, thin_ + .02 + px * 2., vein + .05 * (fine_ - .5))) * smoothstep(.5, .6, grain(q * 1.3 + 77.));
  seam *= step(kind.w, told[0].w) * (1. - smoothstep(.2, 1., px * 8.));
  if (seam > .01) {
    vec3 own_ = hash3(ivec3(floor(q * 60.))) * 2. - 1., h = normalize(sun + eye);
    float glint = pow(max(0., dot(normalize(n + own_ * .9), h)), 30.);
    lit = mix(lit, ink(told[1].rgb) * (.05 + .55 * step(.86, own_.x) + light * .16 + 5. * glint * (.15 + day)), seam * .9);
  }
  float rim = pow(1. - max(0., dot(n, eye)), 3.);
  lit += told[11].rgb * rim * .1 + ink(told[0].rgb) * rim * max(0., dot(n0, sun) + .4) * .5;
  // (one that is less than a pixel pales into the sky, not into black: dark ones would stand out)
  pixel = vec4(mix(told[10].rgb * .5, finish(lit), faint), 1.);
}`)];

// 0 the way home, how far into line; 1 the writing's color, km between rows;
// 2 half the lane's width, how many rows
const slab = [vertex('place = world;', `${LISTED}
out vec3 local, place; out vec4 kind; flat out vec3 size;
vec3 placed() {
  kind = own;
  size = vec3(length(ix), length(iy), length(iz));
  local = position * size;
  float side = own.x, row = own.y, k = clamp(told[0].w * 1.5 - .5 * row / told[2].y, 0., 1.);
  k = k * k * (3. - 2. * k);
  vec3 home = told[0].xyz, across = cross(home, vec3(0., 1., 0.));
  across = dot(across, across) < 1e-6 ? vec3(1., 0., 0.) : normalize(across);
  // the place turns; the lane does not
  vec3 at = mix(mat3(model) * ip, home * (row - (told[2].y - 1.) * .5) * told[1].w + across * side * (told[2].x + max(size.x * .5, .328 * size.x + .378 * size.z)), k);
  vec3 z = mat3(model) * iz / size.z, look = -across * side * .75 - home * .65;
  look = normalize(vec3(look.x, 0., look.z) + 1e-4);
  z = normalize(mix(dot(z, look) < 0. ? -z : z, look, k));
  // one that leans, or lies, stands up for the lane
  vec3 y = normalize(mix(mat3(model) * iy / size.y, vec3(0., 1., 0.), k));
  z = normalize(z - y * dot(y, z));
  vec3 x = cross(y, z);
  return transpose(mat3(model)) * (at + mat3(x, y, z) * local);
}`, 'placed()'), fragment(`${DEPTH} ${TOLD} ${NOISE} ${HASH} ${FINISH} ${SCRIPT}
in vec3 local, place; in vec4 kind; flat in vec3 size;
uniform vec3 sun; uniform float alpha, time;
// enough of the sky to be a reflection of it
vec3 glimpse(vec3 d) {
  float w = mist(d * 4. + 3.), s = grain(d * 90.);
  return told[10].rgb * .5 + mix(told[10].rgb, told[11].rgb, w) * smoothstep(.42, .75, w) * 1.1 + pow(smoothstep(.8, 1., s), 3.) * .35;
}
void main() {
  ${letIn('alpha')}
  writeDepth();
  vec3 eye = normalize(-place), n = normalize(cross(dFdx(place), dFdy(place)));
  if (dot(n, eye) < 0.) n = -n;
  // polished, but by hand
  vec3 wave = vec3(grain(local * .05), grain(local * .05 + 9.), grain(local * .05 + 21.)) - .5;
  vec3 m = normalize(n + wave * .02);
  float glance = pow(1. - max(0., dot(m, eye)), 4.);
  vec3 back = reflect(-eye, m);
  vec3 lit = glimpse(back) * (.035 + .8 * glance);
  float s = max(0., dot(back, sun));
  lit += vec3(1., .9, .75) * (pow(s, 900.) * 9. + pow(s, 30.) * .05);
  lit += vec3(.0022, .0024, .0032) * (1. + 5. * max(0., dot(n, sun)));
  // the line is on the two broad faces, a little off the middle
  vec3 a = abs(local) / size;
  // (one that lies, as a tread does, has it on top and underneath)
  bool lies = size.y < size.x && size.y < size.z;
  float wide_ = lies ? size.z : size.x, u = (lies ? local.z : local.x) - wide_ * (.12 * sign(kind.z - .5)), v = lies ? local.x : local.y, mark = script(u, v, 3.4, kind.z);
  // its edges are taken off, and catch the sun; else it is black on black
  float second = max(min(a.x, a.y), min(max(a.x, a.y), a.z)), edge = smoothstep(.452, .466, second);
  lit += edge * (vec3(1., .9, .75) * .75 * max(0., dot(n, sun)) + ink(told[1].rgb) * .10);
  if ((lies ? a.y : a.z) > .47 && (lies ? a.z : a.x) < .455) {
    float read = fract(v / 520. - time * .11 + kind.w);
    float pulse = .45 + told[0].w * .55 + 2.2 * exp(-read * 14.) * (.35 + .65 * told[0].w);
    lit += ink(told[1].rgb) * smoothstep(.45, .43, lies ? a.x : a.y) * pulse * (mark * 2.2 + .06 * exp(-abs(u) / 5.));
  }
  pixel = vec4(finish(lit), 1.);
}`)];

// 0 km between seams, how lit its lamps are; 1 how far a listed one drifts,
// how high up it a lamp stands, and how far that one lights, km, or 0; 2 how high
// water stands about it, and the radius of the bottle that is in, or 0
const craft = [vertex('place = world;', `${LISTED}
out vec3 local, place, tint; out vec2 made; out float come;
vec3 placed() {
  tint = extra.xyz; made = more; local = position; come = 1.;
  if (listed < .5) return position;
  float size = length(ix);
  local *= size;
  vec3 at = ip, p = tumble() * position;
  if (told[1].x > 0.) {
    // let go, drawn out, gone; and the next one after it
    float t = fract(time * (.006 + .008 * own.z) + own.x);
    vec3 out_ = normalize(vec3(ip.x, ip.y * 2., ip.z) + (own.xzw - .5) * 160.);
    at += out_ * told[1].x * t * (.4 + own.w);
    // (as large as it is from the first, and let in a grain at a time)
    come = smoothstep(0., .03, t) * (1. - smoothstep(.8, 1., t));
  }
  return at + mat3(ix, iy, iz) * p;
}`, 'placed()'), fragment(`${DEPTH} ${TOLD} ${NOISE} ${HASH} ${FINISH} ${SCRIPT} ${WATER}
in vec3 local, place, tint; in vec2 made; in float come;
uniform vec3 sun; uniform float alpha, time; uniform mat4 model;
// what is seen through the sea it stands in: the way there that is water, and its light
vec3 sunk(vec3 lit) {
  float R = told[2].y, day = smoothstep(-.1, .35, sun.y), down = (told[2].x - local.y) / (R + told[2].x);
  vec3 eye = -(model[3].xyz * mat3(model)) / dot(model[1].xyz, model[1].xyz), way = local - eye;
  float far = length(way), b = dot(eye, way) / far, k = b * b - dot(eye, eye) + R * R, wet = (far - max(0., -b - sqrt(max(k, 0.)))) / R;
  // nets of light that the waves throw on it
  float net = 1. - abs(2. * grain(vec3(local.xz * .11, time * .4)) - 1.);
  lit *= mix(vec3(.5, .95, .9), vec3(.12, .45, .55), smoothstep(0., .5, down)) * (1. + 2. * pow(net, 7.) * exp(-down * 4.) * day);
  return mix(seaLight(down, day), lit, exp(-WET * max(0., wet)));
}
// rock, from barely red to yellow; the hottest of it is short of white, for it can
// fill the view. (From afar, where it is a spark, it is let shine.)
vec3 molten(float heat) {
  vec3 c = mix(vec3(.030, .005, .003), vec3(.42, .050, .006), smoothstep(.05, .5, heat));
  return mix(c, vec3(.95, .36, .055), smoothstep(.45, 1.1, heat));
}
void main() {
  ${letIn('come * alpha')}
  writeDepth();
  vec3 eye = normalize(-place), n = normalize(cross(dFdx(place), dFdy(place)));
  if (dot(n, eye) < 0.) n = -n;
  // which way its plates run
  vec3 m = abs(normalize(cross(dFdx(local), dFdy(local))));
  vec2 uv = m.x > m.y && m.x > m.z ? local.zy : m.y > m.z ? local.xz : local.xy;
  if (made.y > 3.5 && made.y < 4.5) uv = vec2(local.y, atan(local.x, local.z) * length(local.xz));
  float px = max(length(fwidth(uv)), 1e-4), grid = told[0].x;
  vec3 color = ink(tint), glow = vec3(0.);
  float gloss = .35, power = 34., through = 0., lent = 1.;
  float wear = mist(local * .045 + 3.), grit = mist(local * .3);
  if (made.y < 1.5) {
    vec2 c = uv / grid, f = abs(fract(c) - .5);
    vec3 h = hash3(ivec3(floor(c.x), floor(c.y), 3));
    float line = smoothstep(.5 - .035 - px / grid, .5, max(f.x, f.y)) * (1. - smoothstep(.1, .5, px / grid));
    color *= mix(1., .78 + .4 * h.x, 1. - smoothstep(.2, 1., px / grid)) * (1. - .6 * line);
    color *= .55 + .75 * smoothstep(.3, .65, wear) ;
    color = mix(color, color * vec3(.75, .5, .4), smoothstep(.52, .7, grit) * .5);
  }
  if (made.y > .5 && made.y < 1.5) {
    // rows of windows; most went dark long ago
    vec2 c = uv / vec2(3.1, 4.4);
    vec3 h = hash3(ivec3(floor(c.x), floor(c.y), 17)), k = hash3(ivec3(floor(c.x / 5.), floor(c.y), 23));
    vec2 f = abs(fract(c) - .5);
    float seen_ = 1. - smoothstep(.12, .5, px / 3.1);
    float pane = smoothstep(.36, .3, f.x) * smoothstep(.27, .2, f.y) * step(.35, k.y) * seen_;
    float on = step(h.x, .05 + .5 * step(k.x, .07)) * (h.y < .25 ? step(.3, fract(sin(floor(time * 7.) * 12.9 + h.z * 40.) * 437.)) : 1.);
    color = mix(color, vec3(.012, .016, .022), pane);
    gloss = mix(gloss, 1.4, pane);
    glow += pane * on * mix(vec3(1.9, 1.05, .42), vec3(.7, 1.2, 1.4), step(.8, h.z)) * told[0].y;
  } else if (made.y > 1.5 && made.y < 2.5) {
    vec2 c = uv / 4.2, f = abs(fract(c) - .5);
    vec3 h = hash3(ivec3(floor(c.x), floor(c.y), 31));
    float line = smoothstep(.42, .48, max(f.x, f.y)) * (1. - smoothstep(.12, .5, px / 4.2));
    color = mix(color * (.6 + .8 * h.x), vec3(.3, .32, .34), line * .5);
    n = normalize(n + (h - .5) * .09);
    gloss = 2.2; power = 90.;
  } else if (made.y > 2.5 && made.y < 3.5) {
    // cloth: thin, torn, and the light comes through
    color *= .55 + .7 * smoothstep(.3, .7, wear) * smoothstep(.2, .6, grit + .2);
    through = .75; gloss = .05;
  } else if (made.y > 3.5 && made.y < 4.5) {
    float row = 13., b = uv.x / row, mark = script((fract(b) - .5) * row, uv.y + floor(b) * 77., 2.2, floor(b));
    // on something as pale as paper it is ink, some lines of it, and the sun does not
    // burn it out
    float paper = step(.86, tint.r) * step(.7, tint.b);
    float wrote = script((fract(b) - .5) * row, uv.y + floor(b) * 77., 1.9, floor(b) + 5.);
    color = mix(color, color * (.24 + .12 * wear + .06 * grit), paper);
    color = mix(color, vec3(.022, .015, .013), paper * wrote * .88);
    gloss = mix(gloss, .04, paper);
    glow += (1. - paper) * (mark * vec3(1.5, .82, .34) * (.35 + .4 * told[0].y) + vec3(.05, .025, .01) * told[0].y);
  } else if (made.y > 5.5) {
    // a world that was cut: tint.r says whether this is its ground, tint.g whether it
    // is the middle of it; else it is a cut side
    vec3 q = local / 148.;
    float r = length(q), broad = mist(q * 2.6 + 5.), close = 1. - smoothstep(.1, .6, px / 9.), rough_ = mist(q * 13.) + (mist(q * 88.) - .5) * .5 * (1. - smoothstep(.05, .4, px / 1.7));
    if (tint.g > .5 && tint.r < .5) {
      // the middle: a dark crust that drifts, and cracks, over what is under it
      vec3 u = normalize(local), w = u * 4.5 + (vec3(grain(u * 6.), grain(u * 6. + 9.), grain(u * 6. + 19.)) - .5) * 1.3 + time * .025;
      float fine_ = 1. - smoothstep(.04, .3, px / 3.), wide_ = pow(1. - abs(2. * grain(w) - 1.), 7.), thin_ = pow(1. - abs(2. * grain(w * 3.7 + 5.) - 1.), 9.) * fine_;
      float heat = .04 + .22 * smoothstep(.35, .7, mist(u * 3. - time * .03)) + wide_ * .9 + thin_ * .35;
      heat *= 1. - .3 * smoothstep(.45, .7, mist(u * 21.)) * fine_ * (1. - wide_);
      color = vec3(.02, .014, .012);
      glow += (molten(heat) + molten(.55) * pow(1. - max(0., dot(n, eye)), 3.) * .6) * (1. + 1.6 * smoothstep(.2, .8, px));
      gloss = .1; lent = 0.;
    } else if (tint.r > .5) {
      lent = 0.; // (the lamp is under it)
      float high = (r - 1.) * 9. + (broad - .5) * 1.1 + (rough_ - .5) * .5 * close;
      vec3 sea = mix(vec3(.010, .05, .075), vec3(.03, .20, .21), smoothstep(-.34, -.02, high));
      vec3 land = mix(vec3(.13, .17, .06), vec3(.24, .17, .09), smoothstep(.05, .4, high + (rough_ - .5) * .7));
      land = mix(land, vec3(.62, .61, .58), smoothstep(.42, .56, high + (rough_ - .5) * .4)) * (.55 + .9 * rough_);
      float shore = smoothstep(-.015, .02, high);
      color = mix(sea, land, shore) + vec3(.30, .26, .16) * exp(-pow((high - .015) * 34., 2.));
      gloss = mix(1.8, .04, shore); power = mix(120., 12., shore);
      // towns, with their lamps still on
      vec3 town = hash3(ivec3(floor(q * 46.)));
      glow += vec3(1.5, .85, .35) * step(.90, town.x) * smoothstep(.52, .6, mist(q * 6. + 40.)) * shore * smoothstep(.4, .1, length(fract(q * 46.) - .5)) * close;
    } else {
      // beds, laid down one on another, and hotter the further in
      float at_ = r + (grain(q * 7.) - .5) * .035 + (rough_ - .5) * .02, bed = at_ * 21., own_ = hash(floor(bed)), thin_ = fract(bed);
      color = mix(mix(vec3(.27, .14, .07), vec3(.42, .29, .16), own_), vec3(.12, .08, .10), smoothstep(.45, .3, abs(own_ - .5)) * .8);
      color *= (.45 + .5 * smoothstep(0., .16, thin_) * smoothstep(1., .84, thin_)) * (.55 + .9 * mist(vec3(q * 22.) + bed));
      color = mix(color, vec3(.10, .13, .05), smoothstep(.975, .985, at_));
      float deep_ = smoothstep(.74, .36, at_ + (grain(q * 17.) - .5) * .10), vein = pow(1. - abs(2. * grain(q * 11. + 3.) - 1.), 9.);
      glow += molten(deep_ * deep_ * (.45 + .5 * mist(q * 9.)) + vein * smoothstep(.9, .5, at_) * 1.1) * smoothstep(.95, .8, at_) * (1. + 1.6 * smoothstep(.2, .8, px));
      gloss = .05; lent = .10;
    }
  } else if (made.y > 4.5) {
    // glass holds the light of whatever burns in it
    float edge = pow(1. - max(0., dot(n, eye)), 2.);
    float close = told[1].z > 0. ? 2.6 * exp(-abs(local.y - told[1].y) / 46.) : 1.;
    glow += (color + close * .06) * told[0].y * close * (.35 + 1.1 * edge + .5 * smoothstep(.35, .7, grit));
    color *= .5; gloss = 1.6; power = 70.; through = .4;
  }
  float d = dot(n, sun);
  vec3 bright = vec3(3., 2.65, 2.2);
  vec3 light = bright * (max(0., d) + through * max(0., -d));
  light += (told[10].rgb * (.5 + .5 * n.y) + told[11].rgb * (.5 - .5 * n.y)) * .9 + .05;
  if (told[1].z > 0.) {
    // its own lamp lights it: the way there, in the world, from what turns the one into the other
    vec3 to = vec3(0., told[1].y, 0.) - local, dx = dFdx(local), dy = dFdy(local), nl = normalize(cross(dx, dy));
    float facing_ = abs(dot(normalize(to), nl)) * .7 + .3, r = length(to) / told[1].z;
    light += vec3(3.2, 2.1, 1.1) * told[0].y * lent * facing_ / (.12 + r * r * 5.);
  }
  vec3 h = normalize(sun + eye);
  float spark = pow(max(0., dot(n, h)), power) * gloss * step(0., d);
  float rim = pow(1. - max(0., dot(n, eye)), 4.);
  vec3 lit = color * light + mix(color, vec3(.6), .3) * bright * spark + told[11].rgb * rim * .16 * (.3 + gloss);
  // a lamp: its own color, whitest where it faces you
  float lamp = made.x * told[0].y;
  lit = mix(lit, ink(tint) * lamp * 1.6 + vec3(.5) * max(0., lamp - 1.2) * max(0., dot(n, eye)), step(.01, made.x));
  lit += glow;
  if (told[2].y > 0. && local.y < told[2].x) lit = sunk(lit);
  pixel = vec4(finish(lit), 1.);
}`)];

const PARTS = `// Of gas that goes behind a world below (\`sinking\` in gl.js) two parts are laid, behind it and before it: where there is
// nothing between them they come to as much as one
uniform float gone; uniform vec4 past;
float partOf(float cover) { return gone < 0. ? -gone / (1. - cover * (1. + gone)) : 1. - gone; }
// how far off the far side of that world is (\`past\`: its middle, and how far all of it reaches), on a way that meets it: only there
// gas must lie behind it, and all else that is out there has it where it is
float farSide() {
  float n = length(ray), b = dot(past.xyz, ray) / n, h = b * b - dot(past.xyz, past.xyz) + past.w * past.w;
  return past.w > 0. && b > 0. && h > 0. ? (reach - 1.) * (b + sqrt(h)) / n : 0.;
}
`;
// how far off a volume is goes in two bytes of the sheet, as a logarithm
const PACKED = 'const float PACK = 1. / log2(200001.);';
/** The far side of a box, and the stretch of the ray that lies in it. A volume
 *  ends in \`lay\`: its color, how much of what is behind it hides, and how far
 *  off it is, for whatever stands before or behind it. */
const volume = (text) => `${HEAD}
layout(location = 0) out vec4 pixel; layout(location = 1) out vec4 where_;
${DEPTH} ${TOLD} ${NOISE} ${GAS_IN}
${PACKED}
uniform float small;
in vec3 ray; uniform mat4 model; uniform float time, alpha, size; uniform vec3 sun; uniform vec4 color;
float dither() { return fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(.06711, .00584)))); }
${PARTS}void lay(vec3 c, float cover, float t) {
  cover *= partOf(cover);
  float away = (reach - 1.) * min(1., t / length(ray)), d = log2(1. + away) * PACK;
  gl_FragDepth = depthAt(max(away, farSide()));
  // painted small it is filtered later, and so carries its cover with it
  pixel = vec4(small > .5 ? c * cover : c, cover);
  where_ = vec4(floor(d * 255.) / 255., fract(d * 255.), 0., 1.);
}
vec2 span(vec3 from, vec3 dir, vec3 lo, vec3 hi) {
  vec3 a = (lo - from) / dir, b = (hi - from) / dir, n = min(a, b), f = max(a, b);
  return vec2(max(0., max(n.x, max(n.y, n.z))), min(f.x, min(f.y, f.z)));
}
// the ray in the box's own frame, and half the box's size
vec3 frame(out vec3 from, out vec3 dir) {
  vec3 s = vec3(length(model[0].xyz), length(model[1].xyz), length(model[2].xyz));
  mat3 m = mat3(model[0].xyz / s.x, model[1].xyz / s.y, model[2].xyz / s.z);
  from = -(model[3].xyz * m);
  dir = normalize(ray) * m;
  return s * .5;
}
${text}`;
const box = vertex('ray = world;', 'out vec3 ray;');
/** Lays a volume painted small over the picture. */
const laid = fragment(`${DEPTH} ${PACKED} uniform sampler2D sheet, sheetDepth; uniform vec4 tile; uniform vec2 across; in vec3 ray;
${PARTS}void main() {
  // which tile, and how much of it was painted
  vec2 at = gl_FragCoord.xy / across * tile.zw, tiles = vec2(2., 4.), edge = .5 * tiles / vec2(textureSize(sheet, 0)), end = tile.zw - edge * 1.5;
  // four taps between texels even out the grain the marching leaves
  vec2 texel = 1.5 * edge;
  vec4 c = vec4(0.);
  for (int i = 0; i < 4; i++) c += texture(sheet, (tile.xy + clamp(at + texel * (vec2(i & 1, i >> 1) * 2. - 1.), edge, end)) / tiles) * .25;
  at = (tile.xy + clamp(at, edge, end)) / tiles;
  if (c.a < .002) discard;
  vec2 d = texture(sheetDepth, at).rg;
  float away = d.x + d.y / 255.;
  gl_FragDepth = depthAt(max(away > 0. ? exp2(away / PACK) - 1. : 2e5, farSide()));
  pixel = vec4(c.rgb / c.a, c.a * partOf(c.a));
}`);

// 0..3 the lumps: middle and radius; 4..6 the newborn stars; \`size\` which gas
const nebula = [box, volume(`
const vec3 EDGE[8] = vec3[8](vec3(.03, .20, .36), vec3(.22, .08, .38), vec3(.05, .09, .44), vec3(.30, .08, .46), vec3(.20, .03, .20), vec3(.50, .20, .06), vec3(.02, .10, .42), vec3(.20, .17, .15));
const vec3 BODY[8] = vec3[8](vec3(.86, .13, .24), vec3(.05, .56, .36), vec3(.94, .36, .06), vec3(.12, .44, .92), vec3(.92, .20, .05), vec3(.42, .16, .86), vec3(.06, .62, .70), vec3(.70, .60, .46));
const vec3 HEART[8] = vec3[8](vec3(1., .66, .42), vec3(.74, 1., .60), vec3(1., .84, .46), vec3(.74, .92, 1.), vec3(1., .62, .22), vec3(1., .72, .90), vec3(1., .90, .62), vec3(1., .94, .82));
vec3 thin_(vec3 c, float much) { return mix(vec3(dot(c, vec3(.32, .5, .18))), c, much); }
// what it is: 0 billows, 1 a bubble, 2 pillars, 3 a torn veil, 4 a ring, 5 two fans, 6 a dark one
int form_ = 0;
float lumps(vec3 p) {
  float b = 0.;
  if (form_ == 1 || form_ == 4 || form_ == 5) {
    vec3 v = (p - told[0].xyz) / (told[0].w * vec3(1.2, .744, 1.2));
    float r = length(v), ends = smoothstep(1., .86, r);
    // (one that was blown by what is in it, a pulsar or two stars, is thinner)
    if (form_ == 1) return (told[4].w > 0. ? 2.1 : 1.15) * exp(-(r - .72) * (r - .72) * 49.) * ends;
    if (form_ == 4) { float o = length(v.xz) - .68; return 2.2 * exp(-(o * o * 30. + v.y * v.y * 11.)) * ends; }
    float x = abs(v.x), o = length(v.yz * vec2(1.15, 1.)) / (.07 + .62 * x);
    return 2.1 * exp(-o * o * 1.8) * smoothstep(0., .10, x) * ends * (1. - .3 * x);
  }
  for (int i = 0; i < 4; i++) {
    if (told[i].w <= 0.) break;
    vec3 v = (p - told[i].xyz) / (told[i].w * vec3(1.2, .744, 1.2));
    float d = max(0., 1. - dot(v, v));
    b += d * d * (1.6 - .6 * d);
  }
  return min(1.3, b);
}
void main() {
  vec3 from, dir, half_ = frame(from, dir);
  vec2 t = span(from, dir, -half_, half_);
  if (t.y <= t.x) discard;
  mat3 turn = mat3(model[0].xyz / (half_.x * 2.), model[1].xyz / (half_.y * 2.), model[2].xyz / (half_.z * 2.));
  int look = int(size + .5);
  form_ = look >> 3;
  look &= 7;
  bool inside = t.x <= 0.;
  // one too small to be a place is only a stain on the sky, and then nothing
  float seen_ = inside ? 1. : smoothstep(.02, .10, told[0].w / length(model[3].xyz));
  if (seen_ <= 0.) discard;
  // how deep in it the ship is: the look of it from outside turns into that from
  // inside as the ship goes in, and not at a line
  float in_ = inside ? smoothstep(0., .55, lumps(from)) : 0.;
  // of the sky it hangs in: its colors are thin, near one another, and tinted by
  // what lies behind. From inside there is only the gas, and it may be itself
  vec3 around_ = mix(told[10].rgb, told[11].rgb, .5), base = thin_(BODY[look], mix(.62, .95, in_)), heart = thin_(HEART[look], .7);
  base = mix(base, around_ * (.5 / max(.05, max(around_.r, max(around_.g, around_.b)))), mix(.32, 0., in_));
  vec3 edge = mix(thin_(EDGE[look], mix(.5, .9, in_)), base * .42, .5), day_ = sun * turn;
  // look only where there is any: between the first lump and the last
  vec2 some = vec2(1e9, -1e9);
  for (int i = 0; i < 4; i++) {
    if (told[i].w <= 0.) break;
    vec3 r = told[i].w * vec3(1.2, .744, 1.2), o = (from - told[i].xyz) / r, e = dir / r;
    float a = dot(e, e), h = dot(o, e), k = h * h - a * (dot(o, o) - 1.);
    if (k > 0.) { k = sqrt(k); some = vec2(min(some.x, (-h - k) / a), max(some.y, (k - h) / a)); }
  }
  vec2 all_ = t;
  t = vec2(max(t.x, some.x), min(t.y, some.y));
  if (t.y <= t.x) t = vec2(all_.x, all_.x + 1e-3);
  float seed = told[7].w, scale = told[0].w;
  // (one with an outline of its own would look cut out from far off: it is fainter there)
  if (form_ > 0 && form_ < 6) seen_ *= mix(.38, 1., smoothstep(.08, .5, scale / length(model[3].xyz)));
  vec3 sum = vec3(0.);
  float clear_ = 1., mean = 0., weight = 1e-5;
  // as many looks as it is thick
  // (the shapes that are thin, or hollow, need fewer; one that is blown by what is in it the fewest)
  int STEPS = inside ? (form_ == 0 || form_ == 6 ? 40 : told[4].w > 0. ? 28 : 20) : clamp(int((t.y - t.x) / scale * 13. * mix(.45, 1., smoothstep(.06, .45, scale / length(model[3].xyz)))), 7, form_ == 0 || form_ == 6 ? 38 : told[4].w > 0. ? 26 : 12);
  // from inside, short steps near by and long ones far off
  float bend = 1. + in_, jitter = dither(), was = t.x;
  for (int i = 0; i < STEPS; i++) {
    float at = t.x + (t.y - t.x) * pow((float(i) + jitter) / float(STEPS), bend), wide = (at - was) / scale;
    was = at;
    vec3 p = from + dir * at;
    float body = lumps(p);
    // columns that stand side by side; and thin sheets, folded
    if (form_ == 2 && body > .003) body *= 2.3 * smoothstep(.38, .56, textureLod(gas, vec3(p.x, p.y * .14, p.z) / scale * .62 + seed, 2.).r);
    if (form_ == 3 && body > .003) { float c_ = (textureLod(gas, p / scale * .26 + seed * 1.7, 1.5).r - .5) * 15.; body *= .08 + 3.2 * exp(-c_ * c_); }
    if (body < .003) continue;
    // nothing finer than the step that finds it, or it would sparkle
    vec3 q = p / scale;
    float blur = log2(max(wide, .006) * 24.);
    vec4 far_ = textureLod(gas, q * .21 + seed, blur - 2.), near_ = textureLod(gas, q * .47 + (far_.xyw - .5) * .3 + seed, blur - 1.2);
    vec4 fine_ = textureLod(gas, q * 1.62 + (near_.xyw - .5) * .22, blur - .2);
    // gas piles up in threads: the crease of the noise
    float a = far_.r, c = near_.a, thread = near_.g * near_.g * near_.g * 2.4, hair = near_.b * near_.b * near_.b * 2.4;
    float d = (body * 1.05 + (a - .5) * mix(2.4, 3.4, in_) + (c - .5) * .8 - .22) * smoothstep(0., mix(1.15, .3, in_), body);
    // its young stars light it, and have blown a hollow about themselves
    float lamp = told[4].w > 0. ? .10 : .34, most = 0.;
    vec3 toward = vec3(0., 1., 0.);
    for (int s = 4; s < 7; s++) {
      if (told[s].w <= 0.) break;
      vec3 to = p - told[s].xyz;
      float r = length(to) / scale, hole = told[s].w * 6. / scale;
      d -= 1.1 * (1. - smoothstep(hole * .4, hole * 1.5, r + (c - .5) * hole));
      float gives = .075 / (.045 + r * r);
      lamp += gives;
      if (gives > most) { most = gives; toward = -to / max(r * scale, 1.); }
    }
    // a thin glow goes on past where the threads end
    sum += edge * clear_ * body * wide * (.12 + .5 * min(lamp, 1.));
    d = clamp(d, 0., 1.4);
    if (d <= 0.) continue;
    float wisp = fine_.g * fine_.g * fine_.g * 2.4;
    d *= (.04 + thread * 1.15 + hair * .4) * (.3 + wisp * .95);
    // no fog on the glass: what is close is the tunnel's, below
    if (inside) d *= mix(1., smoothstep(.02, .42, at / scale), in_);
    // what stands between here and the light, a little way on: relief
    vec4 next = textureLod(gas, (q + toward * .11) * .47 + (far_.xyw - .5) * .3 + seed, blur - .4);
    float lee = clamp(.62 + (near_.r + near_.g * .8 - next.r - next.g * .8) * 2.6, .08, 1.7);
    // cold dust stands before the light and drinks it
    float dust = smoothstep(.67, .80, far_.g * .58 + near_.r * .42 + (fine_.r - .5) * .28) * smoothstep(.1, .5, body);
    // the nearest star lights one side of it
    float faces = mix(.38 + 1.1 * smoothstep(-.8, .9, dot(p / scale, day_) * 1.1 + (c - .5) * .6), 1., in_);
    // (one of a piece is lit all through by the star in it)
    if ((form_ == 1 || form_ == 4 || form_ == 5) && told[4].w > 0.) lamp += .55;
    if (form_ == 6) { dust = max(dust * 1.2, .30 * smoothstep(.15, .7, body)); lamp += .5 * (1. - smoothstep(.1, .55, body)); }
    float glow = d * (.2 + d) * (form_ == 6 ? .9 : 1.7) * (.16 + 1.7 * min(lamp, 2.4) * lee) * (1. - .8 * dust) * faces;
    vec3 tone = mix(edge, base, smoothstep(.12, .7, min(lamp, .8) * .75 + (a - .5) * 1.1 + (near_.r - .5) * .9));
    tone = mix(tone, heart, smoothstep(.8, 2.6, lamp * lee + thread * .35));
    float keep = exp(-(d * mix(1.5, 1.7, in_) + dust * mix(1.6, 4., in_)) * wide * 1.9), part = clear_ * glow * wide * 5.;
    sum += tone * part;
    part += clear_ * (1. - keep);
    mean += at * part;
    weight += part;
    clear_ *= keep;
    if (clear_ < .02) break;
  }
  // one curve for the brightness, so that color survives it
  float most_ = max(sum.r, max(sum.g, sum.b)) + 1e-4;
  sum *= mix(.72 * (1. - exp(-pow(most_ * .42, 1.5))), .82 * (1. - exp(-pow(most_ * .5, 1.2))), in_) / most_;
  // what the ship itself pushes aside: a tunnel through the wisps close by.
  // At a burn they would only flicker, so they go
  float here = inside && (form_ == 0 || form_ > 1) ? lumps(from) * (1. - smoothstep(700., 2000., told[8].w)) : 0.;
  if (here > .02) {
    vec3 ship = told[8].xyz * turn, way = told[9].xyz * turn, wisps = vec3(0.);
    float thin = 1.;
    for (int i = 0; i < 10; i++) {
      float at = 13. * pow(1.4, float(i) + jitter), wide = at * .4;
      vec3 p = from + dir * at, o = p - from - ship;
      float along = dot(o, way), off = length(o - way * along);
      float bore = 15. * sqrt(clamp(1. - along / 170., 0., 1.));
      vec4 puff = textureLod(gas, p * .0042, log2(wide * .1));
      float gone = smoothstep(bore, bore + 12., off + (puff.a - .5) * 16.);
      float n = puff.r * .4 + puff.g * .6;
      float d = here * smoothstep(.55, .78, n) * gone * (1. - smoothstep(170., 360., at));
      float keep = exp(-d * wide * .0062), wall = exp(-(off - bore - 9.) * (off - bore - 9.) / 64.) * step(along, 170.);
      wisps += thin * (1. - keep) * (mix(edge, base, smoothstep(.35, .65, puff.a)) * .75 + heart * wall * .4);
      thin *= keep;
    }
    sum = wisps + sum * thin;
    clear_ *= thin;
  }
  // the stars themselves shine through what is in front of them
  for (int s = 4; s < 7; s++) {
    if (told[s].w <= 0.) break;
    vec3 to = told[s].xyz - from;
    float far = dot(to, dir), b = length(to - dir * far) / told[s].w;
    if (far <= 0.) continue;
    float shine = smoothstep(1.05, .7, b) * 4. + (1.5 / (1. + b * b * .7) + .2 * exp(-b * .18)) * smoothstep(14., 5., b);
    sum = 1. - (1. - sum) * exp(-mix(heart, vec3(1.), .5) * shine * mix(1., clear_, .35));
  }
  // light adds to what is behind it; only dust hides it
  float cover = max((1. - clear_) * (form_ == 6 ? .94 : mix(.5, 1., in_)), max(sum.r, max(sum.g, sum.b)));
  sum *= seen_;
  cover *= seen_;
  if (cover < .003) discard;
  lay(sum / cover, cover * alpha, weight > .001 ? mean / weight : t.y);
}`)];

// 0 straight from the sun, length; 1 the way it bends, how much; 2 the dust's
// color and width; 3 the ions'; 4 seed, brightness, radius of the nucleus
const tail = [vertex('ray = world;', `${TOLD} out vec3 ray; uniform vec4 color;
vec3 placed() {
  vec3 d = told[0].xyz, g = told[1].xyz, k = cross(d, g);
  float L = told[0].w, W = told[2].w * 2.9;
  float about = 15. * told[4].z;
  vec3 lo = vec3(-about, -max(.09 * L, about), -max(W, about)), hi = vec3(1.03 * L, told[1].w * L + W, max(W, about));
  vec3 p = mix(lo, hi, position + .5);
  // the node is turned and sized as its comet is; undo both
  mat3 m = mat3(model);
  return inverse(m) * (mat3(d, g, k) * p);
}`, 'placed()'), volume(`
void main() {
  vec3 d = told[0].xyz, g = told[1].xyz, k = cross(d, g);
  float L = told[0].w, W = told[2].w, R = told[4].z, seed = told[4].x;
  mat3 m = mat3(d, g, k);
  vec3 from = -(model[3].xyz * m), dir = normalize(ray) * m;
  float about = 15. * R;
  vec2 t = span(from, dir, vec3(-about, -max(.09 * L, about), -max(W * 2.9, about)), vec3(1.03 * L, told[1].w * L + W * 2.9, max(W * 2.9, about)));
  if (t.y <= t.x) discard;
  float jitter = dither(), mean = 0., weight = 1e-6;
  // dust: a feather, broad in the plane of the orbit and thin across it
  float dust = 0.;
  const int STEPS = 18;
  float wide = (t.y - t.x) / float(STEPS);
  for (int i = 0; i < STEPS; i++) {
    float at = t.x + (float(i) + jitter) * wide;
    vec3 p = from + dir * at;
    float s = p.x / L;
    if (s < -.01 || s > 1.03) continue;
    float w = W * (.05 + 1.6 * pow(max(s, 0.), .72));
    float y = (p.y - told[1].w * s * s * L) / (w * 1.15), z = p.z / (w * .55);
    float r = y * y + z * z;
    if (r > 6.) continue;
    // bands across it, each let go on one day
    float age_ = s * 13. - y * .9 + seed;
    float bands = .55 + .75 * grain(vec3(age_ * 1.4, y * 1.2, seed)) * grain(vec3(y * 5. + seed, s * 2.5 - time * .02, 4.)) * 2.;
    // it thins all the way down, and frays: no end to see
    float left = 1. - clamp(s, 0., 1.), b = exp(-r * (1.25 + 1.4 * s * grain(vec3(y * 3., s * 6., seed + 9.)))) * bands * left * left * smoothstep(1., .55, s) * smoothstep(-.005, .02, s) / (w / W * .55 + .22);
    dust += b * wide;
    mean += at * b;
    weight += b;
  }
  dust = dust / W * .30;
  // ions: a straight thin river, taken where the ray comes nearest to it
  float flat_ = max(1e-4, 1. - dir.x * dir.x), mid = -dot(from.yz, dir.yz) / dot(dir.yz, dir.yz + 1e-9);
  // along the river itself nothing is nearest: look at a stretch of it
  // (looking back toward the comet that ends at its head, if the eye is past it)
  float ends = dir.x > 0. ? (mix(.6, 1., smoothstep(.02, .2, flat_)) * L - from.x) / dir.x : from.x > .01 * L ? (.01 * L - from.x) / dir.x : 1e9;
  mid = min(mid, max(t.x, ends));
  mid = clamp(mid, t.x, t.y);
  vec3 p = from + dir * mid;
  float s = p.x / L, ion = 0.;
  if (s > -.02 && s < 1.) {
    float wander = (grain(vec3(s * 5. - time * .10, seed, 1.)) - .5) * told[3].w * 2.4 * s;
    float w = told[3].w * (.28 + 1.25 * s), r = length(p.yz - vec2(wander, wander * .4)) / w;
    float rays = grain(vec3(atan(p.y - wander, p.z) * 1.6 + 5., s * 7. - time * .35, seed)) * .8 + grain(vec3(r * 5. * sign(p.y), s * 15. - time * .8, seed)) * .7;
    ion = exp(-r * r) * smoothstep(.25, 1.15, rays + .28) * smoothstep(-.01, .03, s) * pow(1. - max(0., s), 1.8) * smoothstep(1., .45, s) / sqrt(flat_ + .10) * .62;
    mean += mid * ion * 4.;
    weight += ion * 4.;
  }
  // about the nucleus: a bright breath, and jets where the sun has opened it
  float near_ = -dot(from, dir);
  vec3 c = from + dir * max(near_, 0.);
  float b = length(c) / R, coma = 0.;
  {
    // looking away from it there is still some of it ahead, less and less
    float ahead_ = near_ / R, share = .5 + .5 * ahead_ / sqrt(ahead_ * ahead_ + b * b + .1);
    vec3 u = c / max(length(c), 1e-3);
    float side = dot(u, vec3(-1., 0., 0.));
    float jets = pow(grain(u * 2.7 + vec3(seed, time * .09, seed * .7)), 3.) * 2.2 * smoothstep(-.7, .6, side);
    coma = (.30 + .2 * side) / (b * .7 + .7) * exp(-b * .20) + jets * exp(-b * .34) * .7 * smoothstep(.8, 1.7, b);
    // gone well inside the box it is drawn in, and thin before the stone itself
    coma *= smoothstep(14., 6., b) * mix(.22, 1., smoothstep(.7, 1.35, b)) * told[4].y * share;
    float all_ = coma * 3.;
    mean += max(near_ - R * 1.6, R * .4) * all_;
    weight += all_;
  }
  vec3 sum = told[2].rgb * vec3(1., .88, .7) * dust + told[3].rgb * ion + mix(told[2].rgb, vec3(.75, .95, 1.), .55) * coma;
  // one curve for all three colors, short of white: light, not paint
  float top_ = max(sum.r, max(sum.g, sum.b)) + 1e-4;
  sum *= .80 * (1. - exp(-top_ * 1.1 * told[4].y)) / top_;
  // over the nucleus itself, only the breath between it and the eye
  lay(sum, alpha, b < 2.3 && near_ > 0. ? near_ - R * 2.4 : max(mean / weight, 1.));
}`)];

// 0 length, radius at the end and at the root; 1 color, brightness; 2 one-sided
const beam = [box, volume(`
void main() {
  vec3 from, dir, half_ = frame(from, dir);
  vec2 t = span(from, dir, -half_, half_);
  if (t.y <= t.x) discard;
  float L = told[0].x, a = dot(dir.xz, dir.xz) + 1e-6;
  // the light is all near the axis: look only there
  float mid = -dot(from.xz, dir.xz) / a, far = abs((from + dir * clamp(mid, t.x, t.y)).y) / L;
  float w0 = mix(told[0].z, told[0].y, far), wing = 2.2 * w0 / sqrt(a) + 1.;
  float lo = max(t.x, mid - wing), hi = min(t.y, mid + wing);
  if (hi <= lo) discard;
  float sum = 0., mean = 0., jitter = dither();
  const int STEPS = 14;
  float wide = (hi - lo) / float(STEPS);
  for (int i = 0; i < STEPS; i++) {
    float at = lo + (float(i) + jitter) * wide;
    vec3 p = from + dir * at;
    float s = abs(p.y) / L;
    if (s > 1. || (told[2].x > 0. && p.y < 0.)) continue;
    float w = mix(told[0].z, told[0].y, s), r = length(p.xz) / w;
    float flow = grain(vec3(p.xz / w * 2.2, abs(p.y) * .0016 - time * 1.7)) * .7 + grain(vec3(p.xz / w * 5., abs(p.y) * .004 - time * 4.)) * .5;
    float b = exp(-r * r * 3.2) * (.35 + 1.1 * flow) + exp(-r * r * 26.) * .9;
    b *= pow(1. - s, 1.6) * told[0].z / (told[0].z + w * .22) * 1.6;
    sum += b * wide / w;
    mean += at * b;
  }
  // from near by it fills the view, and is not the brighter for it
  sum *= told[1].w * .40 * mix(1., .42, smoothstep(2600., 300., abs(mid)));
  vec3 c = mix(told[1].rgb * vec3(.82, .9, 1.), vec3(1.), clamp(sum * .42 - .2, 0., .55)) * (1. - exp(-sum * 1.2)) * .86;
  lay(c, alpha, clamp(mid, t.x, t.y));
}`)];

// 0 color, size of the disc; 1 rays, whether it blinks
const flare = [vertex('spot = position.xy * 2.; vec3 v = view * model[3].xyz + vec3(position.xy * size, 0.); gl_Position = vec4(v.x * lens.x + v.z * lens.z, v.y * lens.y + v.z * lens.w, v.z * depth.x + depth.y, -v.z);', 'out vec2 spot; uniform float size;'), fragment(`${DEPTH} ${TOLD} ${NOISE}
in vec2 spot; uniform float alpha, time, size; uniform mat4 model; uniform mat3 view;
void main() {
  writeDepth();
  float r = length(spot), edge = 1. - smoothstep(.55, 1., r);
  if (r > 1.) discard;
  float a = atan(spot.y, spot.x), disc = told[0].w;
  // one that fills the view does not blind
  float wide = size / length(model[3].xyz), eased = 1. / (1. + .55 * wide * wide);
  float halo = (.022 / (.02 + r * r * 3.) * .5 + .10 * exp(-r * 5.)) * eased;
  float fine_ = grain(vec3(cos(a) * 7., sin(a) * 7., time * .35)) * grain(vec3(cos(a) * 19., sin(a) * 19., time * .5 + 4.));
  float rays = fine_ * exp(-r * 4.2) * .9 + (exp(-abs(spot.x) * 90.) * exp(-abs(spot.y) * 3.4) + exp(-abs(spot.y) * 90.) * exp(-abs(spot.x) * 2.2)) * .6;
  float core = disc > 0. ? smoothstep(disc * 1.5, disc * .7, r) * 3. : 0.;
  // near by it is a ball, and light falls off from the edge of it
  float close = smoothstep(.008, .06, wide * disc), rim = r / (disc * 1.095);
  if (close > 0.) core = mix(core, .9 * exp(-max(0., rim - 1.) * 9.) + .35 * exp(-max(0., rim - 1.) * 2.2), close);
  float b = (halo + rays * told[1].x * eased) * edge + core;
  if (told[1].y > 0.) b *= .12 + pow(.5 + .5 * sin(time * 1.7), 10.);
  vec3 c = mix(told[0].rgb, vec3(1.), clamp(b * .55 - .25, 0., 1.)) * (1. - exp(-b * 1.6));
  // spun into bands, a hot cap where each beam leaves it
  float q2 = rim * rim;
  if (close > 0. && q2 < 1.) {
    vec3 n = (vec3(spot / (disc * 1.095), sqrt(1. - q2))) * view;
    float spin = time * 2.4;
    n.xz = mat2(cos(spin), sin(spin), -sin(spin), cos(spin)) * n.xz;
    float band = grain(vec3(n.y * 9. + grain(n * 3.) * 1.2, 3., 1.)) * .55 + grain(n * vec3(7., 22., 7.)) * .45, cap_ = smoothstep(.80, .97, abs(dot(n, normalize(vec3(.35, 1., 0.)))));
    vec3 ball = told[0].rgb * told[0].rgb * (.10 + .62 * smoothstep(.3, .75, band)) + told[0].rgb * pow(1. - sqrt(1. - q2), 2.) * .7 + cap_ * 1.1;
    c = mix(c, 1. - exp(-ball * 1.3), close * smoothstep(1., .93, q2));
  }
  pixel = vec4(c, alpha);
}`)];

// 0 color; 1 where the belt begins and ends, the middle of its gap and half the width of
// that; 2 the color beyond the gap, and the middle of what a world has swept
const haze = [vertex('local = position.xy * length(model[0].xyz); place = world;', 'out vec2 local; out vec3 place;'), fragment(`${DEPTH} ${TOLD} ${NOISE}
in vec2 local; in vec3 place; uniform float alpha, time; uniform mat4 model;
void main() {
  writeDepth();
  float r = length(local), u = (r - told[1].x) / (told[1].y - told[1].x);
  if (u < -.25 || u > 1.25) discard;
  vec2 d = local / r;
  float a = grain(vec3(d * 9., r * .012)) * .6 + grain(vec3(d * 40., r * .03)) * .4, lanes = grain(vec3(r * .021, 2., 5.)) * .6 + grain(vec3(r * .06, 7., 1.)) * .4;
  float body = smoothstep(-.2, .25, u) * smoothstep(1.2, .7, u) * smoothstep(.25, .75, a * .55 + lanes * .5);
  float tilt = abs(dot(normalize(place), normalize(model[2].xyz)));
  // seen along itself there is more of it, and none of it is near
  // (but the sheet has no thickness: edge on it would be a hard line, and is left to the rocks)
  body *= min(3., .35 / (tilt + .06)) * smoothstep(.004, .07, tilt) * smoothstep(60., 1600., length(place));
  // (what the shepherd keeps clear is not quite empty, and has no hard edge)
  body *= mix(.12, 1., smoothstep(.5, 1.25, abs(r - told[1].z) / told[1].w + (a - .5) * .3));
  float swept = abs(mod(atan(local.y, local.x) - told[2].w + 3.1415927, 6.2831853) - 3.1415927) * 14. / 3.1415927;
  body *= smoothstep(.55, 1.15, swept);
  vec3 dust = mix(told[0].rgb, told[2].rgb, smoothstep(-1., 1., (r - told[1].z) / told[1].w));
  float grit = pow(grain(vec3(local * .05, 1.)), 9.) * 2. * (1. - smoothstep(3., 12., max(fwidth(local.x), fwidth(local.y))));
  pixel = vec4(dust * body * (.16 + .26 * smoothstep(1500., 9000., length(place)) + grit), alpha);
}`)];

// 0 color; 1 how far apart the stars are, and the first one's angle
const whirl = [vertex('local = position.xy * length(model[0].xyz); place = world;', 'out vec2 local; out vec3 place;'), fragment(`${DEPTH} ${TOLD} ${NOISE}
in vec2 local; in vec3 place; uniform float alpha, time; uniform mat4 model;
void main() {
  writeDepth();
  float r = length(local) / told[1].x, far = length(model[0].xyz) * .5 / told[1].x;
  if (r > far) discard;
  // two arms, wound back from the stars that drag them
  float a = atan(local.y, local.x) - told[1].y, wind = log(max(r, .2)) * 2.3;
  float arm = .5 + .5 * cos(2. * (a + wind));
  vec2 lane = vec2(cos(a + wind), sin(a + wind));
  float n = grain(vec3(lane * 2.6, r * 1.2 - time * .15)) * .6 + grain(vec3(lane * 7., r * 5. - time * .4)) * .4;
  float body = pow(arm, 2.5) * smoothstep(.2, .7, n) * 1.5 + .16 * n;
  body *= smoothstep(.25, 1., r) * pow(max(0., 1. - r / far), 1.6);
  body += .5 * exp(-r * r * 1.2) * n;
  float tilt = abs(dot(normalize(place), normalize(model[2].xyz)));
  body *= min(2.6, .7 / (tilt + .12));
  vec3 c = mix(told[0].rgb, vec3(1., .95, .86), clamp(body * .6 - .1, 0., 1.));
  pixel = vec4(c * (1. - exp(-body * .9)), alpha);
}`)];

export const DEEP = {
  rock, slab, craft, nebula, tail, beam, flare, haze, whirl,
  nebulaLaid: [nebula[0], laid], tailLaid: [tail[0], laid], beamLaid: [beam[0], laid],
};
