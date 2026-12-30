// The Eyelet, and the way through it, which is one picture and not two. Light that passes the hole is bent, so a
// pixel sees the thin hot disc where its ray crosses it, over the top and under
// the bottom at once, or some other part of the sky, or nothing. The paths are
// worked out beforehand: web/bend.js.
//
// Light that falls in is lost to whoever looks from outside: the shadow is black. At
// 1.5 radii, where light could go round for ever, there begins a throat of an even
// width that leads to the other mouth. The last light falls along it with the ship,
// and goes out. After a while in the dark the other side is seen, so far off that all
// of it is one point; and that grows, first to a disc with the same again and again
// in thinner rings round it, then to all there is. At either end it is what is seen
// from just outside that mouth, by the same sum.
import { NOISE, fragment, vertex, DEPTH } from './common.js';

const LIGHT = `
uniform float own[50]; uniform float time; uniform vec4 lens; uniform mat3 view; uniform mat4 model;
uniform samplerCube heavensAt, otherAt; uniform sampler2D scene; uniform float dark;
`;

  // own: 0 its radius; 1 how far it bends light, in radii; 2..4 the way its disc
  // faces; 5 is 1 for the blue one; 6 how far from this side's end of the throat
  // the ship is, in throat radii, below 0 outside; 7 how long that is; 8..31 the
  // sky of the other side; 32..35 the turn to its frame; 36..38 the way the disc
  // there faces, 39..41 a line both sides agree on, 42..44 the way through, all in
  // this frame; 45 is 1 for a ship that has gone over; 46 how much is seen of what
  // stands on this side; 47 the same of the screen's own sharp stars, as the ship comes
  // to the edge: past it there is only the painted sky; 48 how much light there is from
  // this side in the throat, and 49 what is left of the light that fell in
const made = (near) => [vertex(`place = world;
#ifndef REVERSED
  // the back of so large a ball can be past the end of depth; what it paints says how far it is
  gl_Position.z = min(gl_Position.z, gl_Position.w * .99999);
#endif`, 'out vec3 place;'), fragment(`${near ? '#define WINDOW\n' : ''}${DEPTH} ${LIGHT} ${NOISE}
in vec3 place;
uniform float alpha; uniform highp sampler2D bent, turned, farAway;
// where rays start, radii; the angle inside which they fall in; the widest angle
uniform vec3 starts;
const float INNER = 2.5, OUTER = 8.8, THROAT = 1.5, CLOSE = .5, PI = 3.14159265;
#ifdef REVERSED
float awayAt(float depth) { return depthBy / max(depth, 1e-12); }
#else
float awayAt(float depth) { return exp2((depth - depthFrom) / depthBy) - 1.; }
#endif

// where a start angle is in the tables: they crowd toward the edge of the shadow
float column(float a) {
  float s = a < starts.y ? -sqrt((starts.y - a) / starts.y) : sqrt((a - starts.y) / (starts.z - starts.y));
  return clamp(.5 + .5 * s, 0., 1.);
}
// one over the distance from the middle, \`round_\` radians round from the start
// \`from\` is 0 for a ray from the eye, .5 for one that comes out of the throat
float path(float col, float round_, float from) { return texture(bent, vec2(col, from + clamp(.5 * round_ / (2. * PI) + .5 / float(textureSize(bent, 0).y), 0., .497))).r; }
// The same for a ray from the eye. One that starts almost straight at the middle is
// there within a step or two of the table, so for those it is worked out: they are
// as good as straight. \`a\` is its start angle; below 0 for a ray out of the throat
float pathOf(float a, float col, float round_, float from) {
  float u = path(col, round_, from);
  // (and further round than this it is in, and does not come out)
  if (a < 0. || a > .2 || round_ > 1.) return u;
  float straight = (cos(round_) + sin(round_) / tan(max(a, 1e-6))) / starts.x;
  return mix(straight, u, smoothstep(.1, .2, a));
}
vec2 pair(float col, int row, out float k) {
  float x = col * float(textureSize(turned, 0).x) - .5, i = clamp(floor(x), 0., float(textureSize(turned, 0).x - 2));
  k = clamp(x - i, 0., 1.);
  return vec2(texelFetch(turned, ivec2(int(i), row), 0).r, texelFetch(turned, ivec2(int(i) + 1, row), 0).r);
}
// how far a ray that passes is turned
float aside(float col) { float k; vec2 p = pair(col, 0, k); return p.x < 0. ? p.y : mix(p.x, p.y, k); }
// and how far round more until it is out and straight, \`s\` near 1 for one that hardly goes in
float outward(float s) { float k; vec2 p = pair(1. - sqrt(max(0., 1. - s)), 1, k); return mix(p.x, p.y, k); }

vec3 across(vec3 v) { vec4 q = vec4(own[32], own[33], own[34], own[35]); return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v); }

// how far off the hole stands, for what is before it or behind. Nothing here is
// nearer than the ship, which hangs in front of it
float held() { return max(60., length(model[3].xyz) - own[0]); }

// what lies in a direction once light is on a straight path again: what is drawn
// there, if that is on screen and behind the hole, else the sky. \`spread\` is how
// much sky one pixel holds, \`moved\` how far the ray was turned
vec3 beyondBy(vec3 d, float spread, float px, float moved, float shown) {
  vec3 sky = textureLod(heavensAt, d, clamp(log2(spread * 652.), 0., 8.)).rgb;
  vec3 v = view * d;
  if (v.z > -.02) return sky;
  vec2 at = (v.xy * lens.xy + v.z * lens.zw) / -v.z;
  // the sky has the worlds behind the eye, but coarser and some frames old: so what is
  // on the screen is used up to its edge, and
  // a little past it where hardly anything is moved
  float over = mix(.006, .0001, smoothstep(.02, .3, moved));
  vec2 edge = smoothstep(vec2(1. + over), vec2(1. - min(.14, max(0., moved - .12) * .6)), abs(at));
  // and squeezed below a pixel it would only sparkle
  float on = edge.x * edge.y * (1. - smoothstep(2., 5., spread / px));
  on *= shown;
  if (on <= 0.) return sky;
  at = clamp(at, -1., 1.) * .5 + .5;
  // a lens bends only what is behind it
  vec2 texel = 1.5 / vec2(textureSize(farAway, 0));
  float near_ = held() * .985;
  if (min(awayAt(texture(farAway, at + texel).r), awayAt(texture(farAway, at - texel).r)) < near_) return sky;
  return mix(sky, texture(scene, at).rgb, on);
}

vec3 beyond(vec3 d, float spread, float px, float moved) { return beyondBy(d, spread, px, moved, own[47]); }
vec3 beyondIn(vec3 d, float spread, float px, float moved) { return beyondBy(d, spread, px, moved, own[46]); }

// finer than a pixel is not drawn: \`size\` is a pixel in units of one wave
float fine(float size) { return 1. - smoothstep(.25, .9, size); }

// the disc at \`q\`, radii. \`v\` is the way the light goes, \`px\` a pixel there:
// across the disc, and round it. Gives light, and how much it hides
vec4 disc(vec3 q, vec3 v, vec3 n, vec3 e1, vec3 e2, vec2 px, bool blue) {
  float r = length(q);
  if (r < INNER * .9 || r > OUTER) return vec4(0.);
  float a = atan(dot(q, e2), dot(q, e1)), speed = 1.7 * pow(r, -1.5);
  vec4 keep = vec4(fine(px.x * 1.7 + px.y * .4), fine(px.x * 5. + px.y * .7), fine(px.x * 15. + px.y), fine(px.x * 44. + px.y * 2.));
  // streaks wound by the turning, in two layers that take over from each other
  float gas = 0., thread = 0.;
  for (int k = 0; k < 2; k++) {
    float phase = fract(time / 26. + float(k) * .5), turn = a + (phase - .5) * 26. * speed, w = 1. - abs(phase * 2. - 1.), o = float(k) * 40.;
    // long along the turning, fine across it
    vec2 p = vec2(cos(turn), sin(turn));
    gas += w * (.44 * mix(.5, grain(vec3(p * 1.2, r * 1.7) + o), keep.x) + .33 * mix(.5, grain(vec3(p * 1.9, r * 5.) + o), keep.y) + .23 * mix(.5, grain(vec3(p * 3.1, r * 15. + o)), keep.z));
    if (keep.w > 0.) thread += w * grain(vec3(p * 4.6, r * 44. + o)) * keep.w;
  }
  thread += .5 * (1. - keep.w);
  // it breaks up toward the outside, and ends in wisps, not at a line
  float out_ = (r - INNER) / (OUTER - INNER), in_ = smoothstep(INNER * .92, INNER * 1.1, r);
  float dense = .5 + (gas - .5) * 1.5 + (thread - .5) * .4, body = in_ * smoothstep(0., .42, 1. - out_ + (gas - .5) * .5);
  // the shallower a ray goes through it, the more of it there is
  float steep = abs(dot(v, n)), depth_ = body * max(.12, dense) * mix(3.4, .6, smoothstep(.08, .6, out_)) / (steep + .16);
  float cover = 1. - exp(-depth_), heat = pow(INNER / r, 1.25);
  // white hot, then gold, and only the rags at the end are red
  vec3 color = mix(vec3(1., .30, .07), vec3(1., .55, .20), smoothstep(.2, .40, heat));
  color = mix(color, vec3(1., .77, .50), smoothstep(.36, .95, heat));
  if (blue) color = mix(color, color.bgr * vec3(.72, .95, 1.1), .8);
  // the side that comes toward us is brighter, and light climbing out is dimmed
  vec3 flow = normalize(cross(n, q));
  float toward = -dot(flow, v) * .4 * sqrt(INNER / r), beam = pow(1. / (1. - toward), 2.2);
  float sunk = sqrt(max(0., 1. - 1. / r));
  float shine = (.42 + 1.4 * heat * heat) * beam * sunk * (.45 + 1.1 * smoothstep(.12, .85, dense));
  return vec4(color * shine, cover);
}

// the disc where a ray crosses its plane, laid behind what is there already. The
// ray lies in the plane of \`up\`, where it starts, and \`on\`; it has gone round
// \`before\` when its path begins, and is followed for half a turn or two
void crossings(inout vec3 light, inout float through, vec3 up, vec3 on, vec3 n, float col, float col1, float from, float before, float slide, vec3 eye, float close_, vec2 start, bool blue) {
  vec3 e1 = normalize(cross(n, vec3(.3, .2, .9))), e2 = cross(n, e1);
  float first = atan(-dot(n, up), dot(n, on));
  first += PI * ceil((before - first) / PI);
  for (int k = 0; k < 2; k++) {
    float at = first + float(k) * PI, t = at - before, u = pathOf(start.x, col, t, from);
    if (u < .1 || u > .46) continue;
    float u1 = pathOf(start.y, col1, t, from), dt = start.x >= 0. ? min(.02, start.x * .1) : .02, u2 = pathOf(start.x, col, t + dt, from);
    vec3 d = up * cos(at) + on * sin(at), v = normalize(on * cos(at) - up * sin(at) - d * (u2 - u) / dt / u);
    vec2 size = vec2(min(1.5, abs(u1 - u) / (u * u) + abs(u2 - u) / dt * slide / (u * u) / max(.25, abs(dot(v, d)) + .25)), slide);
    vec4 g = disc(d / u, v, n, e1, e2, size, blue);
    // no sheet of it across the eye
    g.a *= mix(1., smoothstep(.1, 1.6, length(d / u - eye)), close_);
    light += through * g.rgb * g.a;
    through *= 1. - g.a * .985;
  }
}

#ifdef WINDOW
// the wall of the throat: threads of light that fall in with the ship, gold by the
// one mouth and blue by the other, and redder and fewer until there are none. \`z\` is
// where along it the ray meets the wall, \`wide_\` how much of it a pixel holds, and
// \`off\` how far before the ship
vec3 threads(vec3 on, float z, float wide_, float off) {
  float left = own[49];
  // those right beside the ship would be bars across the picture; and the well has no
  // bottom to be seen
  float ends = smoothstep(.2, 1.7, off) * smoothstep(0., .7, z) * exp(-.16 * max(0., off - 1.)) * left;
  if (ends <= .002 || wide_ > 6.) return vec3(0.);
  vec3 axis = vec3(own[42], own[43], own[44]), ref = vec3(own[39], own[40], own[41]);
  ref = normalize(ref - axis * dot(ref, axis));
  float a = atan(dot(on, cross(axis, ref)), dot(on, ref)) + .5 * sin(z * .45) + .16 * z;
  // which of the two mouths it came in by
  bool blue = (own[5] > .5) != (own[45] > .5);
  vec3 color = vec3(0.);
  for (int i = 0; i < 2; i++) {
    // a whole number of them, or the last would not meet the first
    float f = vec2(67., 139.)[i], u = a / (2. * PI) * f, cell = mod(floor(u), f), edge = abs(fract(u) - .5) * 2.;
    float mine = hash(cell + float(i) * 77.), often = .5 + mine * 1.1;
    float beat = mix(.5, grain(vec3(mine * 200., z * often + time * .15, float(i) * 9.)), fine(wide_ * often * .5));
    float line = pow(1. - edge, 5.) * smoothstep(.5 + .2 * (1. - left), .95, beat);
    vec3 own_ = blue ? mix(vec3(.25, .5, 1.), vec3(.75, .92, 1.), mine) : mix(vec3(1., .5, .16), vec3(1., .86, .62), mine);
    // light that has to climb back to the eye is tired
    color += mix(own_ * vec3(1., .34, .16), own_, smoothstep(0., .8, left)) * line * (1.5 - .4 * float(i));
  }
  // as film takes it, as all light here
  return 1. - exp(-color * ends / (1. + .35 * wide_));
}

// what comes out of the throat, for a ray that goes into it a hair \`s\` short of 1
// from going round for ever, and \`round_\` round by then, with \`left\` of the way
// still to go. \`far_\` says to which side
vec3 window(vec3 up, vec3 out_, vec3 on, float s, float ds, float round_, float left, bool far_, float px, out float gone) {
  float cosine = sqrt(max(1e-6, 1. - s * s)), wind = round_ + left * s / cosine, whole = wind + outward(s);
  float s1 = min(s + ds, .99999), whole1 = round_ + left * s1 / sqrt(1. - s1 * s1) + outward(s1);
  float along = abs(whole1 - whole), beside = px * max(1., abs(sin(whole)) / max(.02, s));
  vec3 d = out_ * cos(whole) + on * sin(whole);
  // the longer the way round, the more has been lost on it
  float dim = (1. + .7 * smoothstep(.2, 2.5, wind)) / (1. + .03 * wind * wind);
  gone = exp(-.5 * wind);
  // squeezed the one way and not the other: it draws out to streaks
  float spread = max(beside, min(along, 14. * beside));
  vec3 sky;
  if (far_) sky = textureLod(otherAt, across(d), clamp(log2(spread * 652.), 0., 8.)).rgb;
  else sky = beyondIn(d, spread, px, whole - asin(s));
  // squeezed light is brighter light
  sky *= dim * (1. + min(2.2, .125 * along / px) * smoothstep(0., .8, wind));
  // and never burns out, however much of it is wound into one ring
  sky = mix(sky, .92 * (1. - exp(-sky * 1.05)), smoothstep(0., .8, wind));
  // from very far down only what comes straight is seen, and it is one point: the
  // rings round it come up as it comes near
  float deep = smoothstep(1., 14., left);
  float seen = exp(-max(0., whole - 1.2) * 1.5 * deep);
  // (small as it is then, all of a sky is in it)
  sky *= 1. + 1.5 * smoothstep(1.5, 12., left);
  // the disc round the mouth it comes out of
  vec3 light = vec3(0.);
  float through = 1.;
  vec3 n = far_ ? vec3(own[36], own[37], own[38]) : vec3(own[2], own[3], own[4]);
  float x = 1. - sqrt(1. - s), x1 = 1. - sqrt(1. - s1);
  crossings(light, through, out_, on, n, x, x1, .5, wind, min(.6, beside), out_ * THROAT, 1. - smoothstep(0., 1.5, left), vec2(-1.), (own[5] > .5) != far_);
  vec3 all_ = ((1. - exp(-light * CLOSE * 1.15)) * dim + sky * through) * seen;
  // a whole sky in one point is bright as a star
  float point = smoothstep(9., 90., left), g = s * (left + 2.) / 1.5;
  return all_ + point * (vec3(.86, .94, 1.) * exp(-g * g * .9) + vec3(.35, .55, .8) * exp(-g * .8) * .22);
}

#endif

// one ray: the light it brings from the disc, and what it shows of the sky
vec3 trace(vec3 ray, vec3 c, float px, vec3 n, out vec3 sky) {
  sky = vec3(0.);
  float far = length(c), R = own[1];
#ifdef WINDOW
  float in_throat = own[6];
  bool within = in_throat >= 0.;
#else
  const bool within = false;
#endif
  // the way to the middle; on the way through, to the other side
  vec3 in_ = within ? -vec3(own[42], own[43], own[44]) : c / far, off = ray - in_ * dot(ray, in_), aside_ = normalize(off + 1e-7);
  float a = atan(length(off), dot(ray, in_)), start = a, wide = px;
  vec3 up = -in_;
  if (far > R && !within) {
    float b = far * sin(a);
    if (b >= R || a > 1.57) { sky = beyond(ray, px, px, 0.); return vec3(0.); }
    start = asin(b / R);
    wide = px * far * cos(a) / (R * max(.05, cos(start)));
    // where it comes within reach
    up = normalize(ray * (far * cos(a) - sqrt(R * R - b * b)) - c);
  }
  vec3 on = normalize(ray - up * dot(ray, up) + aside_ * 1e-7);
#ifdef WINDOW
  float gone;
  if (within) {
    // from in there half of it is ahead and half behind
    bool ahead = a > .5 * PI;
    // Looking out of either end, what a pixel shows moves on as the ship does, for the
    // hole looks smaller from farther off, and it must go on at that rate in here. So
    // all is seen a little larger, by an amount that is nothing at the end it is seen
    // through and grows from there as fast as it does outside. (Looking in at the
    // window there is nothing to make up for: it is the same sum on both sides)
    float gate = ahead ? in_throat : own[7] - in_throat;
    float big = 1. + .8 * (1. - exp(-gate / .8)) * smoothstep(0., 4., own[7] - gate);
    vec2 slant = vec2(sin(a), abs(cos(a)) * big);
    float size = length(slant), s = min(slant.x / size, .99999), ds = slant.y / size * px * big / (size * size);
    float cot = sqrt(1. - s * s) / s, z = own[7] - in_throat + (ahead ? cot : -cot);
    // the side that is seen through that end, as much as there is of its light
    float lit = ahead ? own[48] : own[49];
    if (lit > 0.) sky = window(up, ahead ? up : in_, on, s, ds, 0., ahead ? in_throat : own[7] - in_throat, !ahead, px, gone) * lit;
    if (ahead) sky += threads(on, z, px / (s * s), cot);
    // the ring of light stands right to the side at either end, and fades from there
    float ring_ = .0045 * .5 * PI, w_ = max(ring_, px * .75);
    vec2 x_ = (vec2(PI - a, a) - .5 * PI - ring_ * .6) / w_, end_ = exp(-3. * vec2(own[7] - in_throat, in_throat));
    vec3 there = vec3(own[36], own[37], own[38]);
    float sideB = dot(normalize(cross(there, -in_) + 1e-5), aside_), sideA = dot(normalize(cross(n, in_) + 1e-5), aside_);
    vec3 blue = vec3(.62, .84, 1.), gold = vec3(1., .84, .62);
    bool atBlue = own[5] > .5;
    end_ *= vec2(own[49], own[48]);
    return min(1., ring_ / w_ * 1.8) * ((atBlue ? gold : blue) * exp(-x_.x * x_.x) * end_.x * (1.35 - .75 * sideB) + (atBlue ? blue : gold) * exp(-x_.y * x_.y) * end_.y * (1.35 - .75 * sideA));
  }
#endif
  float col = column(start), col1 = column(min(start + wide, starts.z));
  float past = smoothstep(-.6, .6, (start - starts.y) / wide), turn = aside(col);
  vec3 light = vec3(0.);
  float through = 1.;
  // where its plane cuts the disc's, and how fast that moves from pixel to pixel
  float slide = min(.6, px * far / max(.02, length(vec2(dot(n, on), dot(n, up)))) / max(.05, min(far, R) * sin(start)) * .5);
  crossings(light, through, up, on, n, col, col1, 0., 0., slide, -c, 1., vec2(start, start + wide), own[5] > .5);
  // light that went round once and more: all of the disc again, in a line that
  // only the largest screens could show, so it is laid in as one
  float ring = .0045 * starts.y, w = max(ring, wide * .75), x = (start - starts.y - ring * .6) / w;
  // brighter where the disc comes toward us, as the disc is
  float side = dot(normalize(cross(n, in_) + 1e-5), aside_);
  vec3 tone = own[5] > .5 ? vec3(.62, .84, 1.) : vec3(1., .84, .62);
  light += tone * through * through * exp(-x * x) * min(1., ring / w * 1.8) * (1.35 - .75 * side);
  // what is squeezed together is as bright as all of it
  if (past * through > .004) {
    float left = PI - start + turn, spread = abs(px - (aside(col1) - turn));
    vec3 d = up * cos(left) + on * sin(left);
    sky = beyond(d, max(spread, px), px, turn) * past * through;
  }
#ifdef WINDOW
  // the shadow is black; only from close by the last of the light is seen in it, on
  // its way down
  float inside = (1. - past) * through;
  if (own[49] > 0. && inside > .004) {
    float edge = sin(min(starts.y, .5 * PI)), s = clamp(sin(min(start, starts.y)) / edge, 1e-4, .99999), cot = sqrt(1. - s * s) / s;
    // (it goes by out here as fast as it will in there)
    sky += threads(on, cot - (far - THROAT) / THROAT, wide / (s * s), cot) * inside;
  }
#endif
  return light;
}

void main() {
  vec3 c = model[3].xyz / own[0], n = normalize(vec3(own[2], own[3], own[4]));
  vec3 dx = dFdx(place), dy = dFdy(place), ray = normalize(place);
  float px = length(dx - ray * dot(dx, ray)) / length(place), far = length(c);
  gl_FragDepth = depthAt(held());
  float a = acos(clamp(dot(ray, c) / far, -1., 1.));
  // past its reach the sky is as it was
  if (own[6] < 0. && far > own[1] && (a > 1.57 || far * sin(a) > own[1])) discard;
  // the smaller it is on screen, the more looks a pixel takes
  float shadow = 2.6 / far / px;
  int many = shadow > 260. ? 1 : shadow > 110. ? 2 : 4;
  // most of them where the ring is; past the disc there is only sky, and the disc
  // itself is smooth by now unless it is seen as a line
  if (far > own[1]) {
    float b = far * sin(a);
    many = b > OUTER + .6 || (b > 4.6 && abs(dot(n, c)) > far * .12) ? 1 : b > 3.4 || b < 2.3 ? min(many, 2) : many;
  }
  vec3 sum = vec3(0.);
  for (int i = 0; i < many; i++) {
    vec2 o = many == 1 ? vec2(0.) : many == 2 ? vec2(.25, .25) * (float(i) * 2. - 1.) : vec2[4](vec2(.125, .375), vec2(-.375, .125), vec2(.375, -.125), vec2(-.125, -.375))[i];
    vec3 sky, light = trace(normalize(place + dx * o.x + dy * o.y), c, px / sqrt(float(many)), n, sky);
    // when the light of the world goes out, there is less and less that falls in:
    // the disc is the last to go, and goes out like embers
    light *= mix(vec3(1.), vec3(.20, .055, .022), dark * dark);
    // the eye gets used to it, or close by the bright side would be a white sheet
    light *= mix(CLOSE, 1., smoothstep(1.5, 8.5, far));
    // as film takes it: bright gold goes to white, and never flat
    light = 1. - exp(-max(light, 0.) * 1.15);
    sum += light + sky * (1. - light * .7);
  }
  pixel = vec4(sum / float(many), alpha);
}`)];

/** From afar there is nothing in the shadow, and it need not be asked for. */
export const SOURCES = { hole: made(false), holeNear: made(true) };
/** Radii within which there is: `WINDOW` in the shader. */
export const SHOWS = 3.5;
