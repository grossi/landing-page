// What lives in the Listening Sea: how it moves and how it is made. What it looks like
// from a corner's numbers is packed by `Model.corner` in src/worlds/6_reef.blood.

const FLESH = 0, LEAF = 1, MAZE = 2, KNOBBLY = 3, PEBBLE = 4, LACE = 5, SILVER = 6, JELLY = 7;
const is = (kind) => `abs(leaf.w - ${kind}.) < .5`;

export const grown = {
  vertex: /* glsl */ `
uniform float level; uniform vec3 sun;
// what the water does to a thing that stands at \`q\`, local km: which way it goes there,
// over some km much the same, and how hard, now. It comes in long slow heaves
vec3 flowAt(vec3 q, vec3 up, float own, out float hard) {
  vec3 east = normalize(cross(vec3(0., 1., 0.), up)), north = cross(up, east);
  float a = .9 * sin(dot(q, vec3(.031, .023, -.027))) + .5 * sin(dot(q, vec3(-.071, .059, .063)) + time * .05) + .7;
  vec3 way = east * cos(a) + north * sin(a);
  float s = time * .62 - dot(q, way) * .42 + own * .9;
  hard = .6 + .34 * sin(s) + .1 * sin(s * 2.3 + own * 9.);
  return way;
}
// A number of its own for each of many.
vec3 lot(float k) { return fract(sin(vec3(k * 12.9898 + 1., k * 78.233 + 2., k * 37.719 + 3.)) * 43758.5453); }
// Puts a point of a shoal, or a bell, out of the way of the ship.
vec3 parted(vec3 world, vec3 mid, float wide) {
  vec3 off = mid - shipAt;
  float near = length(off) / unit;
  return world + off / max(near, .05) * wide * exp(-near * near / (wide * wide));
}
// What swims: params[1] says how, and params[2] is its clock, or how many there are.
vec3 swum(vec3 p, vec3 n, float own) {
  mat3 turn = mat3(model);
  float t = params[2];
  if (params[1] < 1.5) {
    vec3 h = lot(own) * 2. - 1., home;
    if (params[3] > 0.) {
      // a shoal: thickest in the middle, and a turn of it runs through it from end to end
      home = h * (.55 + .45 * abs(h)) * vec3(1.5, .62, 2.5) * params[3];
      home += .16 * vec3(sin(t * .9 + h.y * 9.), sin(t * .7 + h.z * 8.), cos(t * .8 + h.x * 7.));
      float run = t * .55 - home.z * .8, yaw = .5 * cos(run) + params[4] * .4;
      home.x += .42 * sin(run);
      p.x += sin(t * 12. + own * 3. - p.z * 60.) * .16 * max(0., p.z + .02);
      mat2 to = mat2(cos(yaw), -sin(yaw), sin(yaw), cos(yaw));
      p.xz = to * p.xz; n.xz = to * n.xz;
    } else {
      // rays, one behind another: a slow beat that runs out along the wing
      home = own < .5 ? vec3(0.) : own < 1.5 ? vec3(1.9, .35, 1.7) : vec3(-1.5, -.4, 2.8);
      float beat = t * 1.35 + own * 1.9, far = abs(p.x);
      p.y += far * far * .62 * sin(beat - far * 1.7) - .05 * sin(beat);
      n = normalize(n - vec3(sign(p.x) * 1.24 * far * sin(beat - far * 1.7), 0., 0.));
      home.y += .15 * sin(t * .4 + own * 3.);
    }
    leaf.xyz = turn * n;
    vec3 mid = (model * vec4(home, 1.)).xyz;
    return parted(mid + turn * p, mid, params[3] > 0. ? 1.15 : .7);
  }
  if (params[1] < 2.5) {
    // strewn: a box of water 26 km wide goes with the eye, and what leaves it on one side comes
    // in on the other, out of the haze
    const float BOX = 26.;
    bool bell = t > 0.;
    vec3 h = lot(own), home = h * BOX + 1.4 * sin(time * vec3(.11, .13, .1) * (.6 + h.x) + h.yzx * 40.);
    // (all of the way to the eye counts: 512 km of it, by which eyeAt hops, are no whole number of boxes)
    vec3 rel = fract((home - eyeAt - mod(anchor, BOX)) / BOX) * BOX - BOX * .5;
    float deep = under - dot(rel, shipDir), night = 1. - smoothstep(-.22, .32, dot(skyUp, sun)), size = 1.;
    come = 1. - smoothstep(.34 * BOX, .47 * BOX, length(rel));
    if (bell) {
      // they stay in the dusk, and come up with it at night
      size *= smoothstep(0., 7., deep - mix(17., 4., night)) * smoothstep(68., 58., deep) * (.22 + .75 * h.y * h.y);
      float beat = sin(time * (1.1 + h.x) + own * 5.);
      if (abs(leaf.w - ${JELLY}.) < .5 && p.y > -.12) { p.xz *= 1. - .15 * beat; p.y *= 1. + .14 * beat; p.y += .06 * beat; }
      if (p.y < -.06) p.xz += .2 * vec2(sin(time * .8 + p.y * 2.3 + own), cos(time * .7 + p.y * 2. + own * 2.)) * (-p.y - .06);
    } else {
      size *= smoothstep(0., 12., deep - mix(30., 9., night));
      light_ *= .25 + 2. * smoothstep(.3, 1., sin(time * (.4 + .5 * h.y) + own * 13.));
    }
    if (size * come <= .001) return vec3(0.);
    vec3 up = normalize(shipDir + (bell ? .5 : 0.) * (h.zxy - .5)), side = normalize(cross(up, h - .5)), way = cross(up, side);
    leaf.xyz = turn * (side * n.x + up * n.y + way * n.z);
    vec3 mid = turn * rel;
    return parted(mid + turn * (side * p.x + up * p.y + way * p.z) * size, mid, .8);
  }
  float whole = params[3], z = p.z / whole + .5;
  if (params[5] < .5) {
    // a whale: the beat is in its tail
    p.y += whole * .05 * z * z * sin(t * .95 - z * 3.4);
    p.x -= .5 * params[4] * p.z * p.z;
    n = normalize(n - vec3(0., 0., n.y * .3 * z * cos(t * .95 - z * 3.4)));
  } else {
    // the serpent lies along the ring it swims in
    float a = p.z * params[4], r = 1. / params[4] + p.x, c = cos(a), s = sin(a);
    p = vec3(r * c - 1. / params[4], p.y + (.5 + 1.4 * z) * sin(p.z * .3 + t * .8), r * s);
    n = vec3(n.x * c - n.z * s, n.y, n.x * s + n.z * c);
  }
  leaf.xyz = turn * n;
  return (model * vec4(p, 1.)).xyz;
}
// Turns the way that this one is turned.
vec3 spun(vec3 v) { return v + 2. * cross(turned.xyz, cross(turned.xyz, v) + turned.w * v); }
vec3 placed_();
vec3 grown() {
  // (what stands there, seen from afar, is not grown: see draw_growth in src/draw.blood)
  if (listed > .5 && params[1] > 99.) { leaf = vec4(0., 0., 0., -1.); light_ = aux.x; mine = vec4(position, 1.); return placed_(); }
  vec3 p = position, n = vec3(0., 1., 0.);
  float flutter = 0., loose = aux.y;
  leaf = vec4(0., 0., 0., -1.);
  light_ = aux.x;
  if (aux.x < 0.) {
    float c = -aux.x - 1.;
    vec2 fold;
    fold.x = mod(c, 64.); c = floor(c / 64.);
    fold.y = mod(c, 64.); c = floor(c / 64.);
    flutter = mod(c, 4.) / 3.; c = floor(c / 4.);
    leaf.w = mod(c, 8.); c = floor(c / 8.);
    light_ = c < .5 ? 0. : .16 * exp2(c * .62);
    fold = fold / 63. * 2. - 1.;
    n = vec3(fold, 1. - abs(fold.x) - abs(fold.y));
    if (n.z < 0.) n.xy = (1. - abs(n.yx)) * vec2(n.x < 0. ? -1. : 1., n.y < 0. ? -1. : 1.);
    n = normalize(n);
  }
  mine = vec4(p, 1.);
  mat3 turn = mat3(model);
  if (listed < .5) {
    if (params[1] > .5) return swum(p, n, loose);
    leaf.xyz = turn * n;
    return (model * vec4(p + vec3(aux.x < 0. ? 0. : loose * p.y * .1 * sin(time * 1.3 + p.x), 0., 0.), 1.)).xyz;
  }
  // its three sides and where it stands, planet km
  vec3 it = root, ix = size.x * spun(vec3(1., 0., 0.)), iy = size.y * spun(vec3(0., 1., 0.)), iz = size.x * spun(vec3(0., 0., 1.));
  // (to the nearest part of it, for one that is tall)
  vec3 upright = turn * normalize(it), from_ = (model * vec4(it, 1.)).xyz - shipAt;
  float away = length(from_ + upright * clamp(-dot(from_, upright), 0., params[2] * unit)) / unit;
  // it comes up out of the haze, and one look of it goes over into the other
  come = (1. - smoothstep(sight * .6, sight * .98, away)) * inSpace(it, away);
  p *= step(1e-6, come);
  float swap = abs(params[1]);
  if (swap > 0.) {
    float to = smoothstep(swap / 1.1, swap * 1.1, away);
    mine.w = params[1] > 0. ? 1. - to : to;
    if (mine.w <= 0.) p *= 0.;
  }
  vec3 at = ix * p.x + iy * p.y + iz * p.z;
  leaf.xyz = turn * (ix * n.x / dot(ix, ix) + iy * n.y / dot(iy, iy) + iz * n.z / dot(iz, iz));
  if (aux.x >= 0.) {
    // palms, in the wind over the water
    float wind = loose * (sin(time * 1.1 + own.w * 40.) + .5 * sin(time * 2.7 + own.w * 90.));
    return (model * vec4(at + ix * wind * p.y * p.y + it, 1.)).xyz;
  }
  vec3 up = normalize(it), q = it / unit, way;
  float big = size.y, tall = max(p.y * big, .1 * unit), hard;
  way = flowAt(q, up, own.w - p.y * big / unit * .3, hard);
  vec3 side = cross(up, way);
  loose *= big;
  float slow = sin(time * .37 + own.w * 21. - p.y * .5), quick = time * 2.3 - p.y * 5. + own.w * 60. + dot(p.xz, vec2(7., 9.));
  at += (way * hard + side * .22 * slow) * loose;
  // what goes over does not grow longer by it
  at -= up * loose * loose * hard * hard * .5 / tall;
  at += (side * sin(quick) + up * .6 * cos(quick * .83)) * flutter * .022 * big;
  // what reaches the surface lies along it
  float over = length(it + at) / unit - stretch - (level - .14);
  if (over > 0.) at += (way * .92 + side * .3 * sin(own.w * 40. + p.y)) * over * unit - up * over * unit * (1. - .02 * flutter);
  vec3 world = (model * vec4(at + it, 1.)).xyz;
  // a ship that goes through it puts it aside
  vec3 off = world - shipAt;
  float near = length(off) / unit;
  if (near < 1.3) world += off / max(near, .05) * smoothstep(1.3, .1, near) * min(.45, 1.6 * loose / unit);
  return world;
}`,

  fragment: /* glsl */ `
// How much of a pixel is there: a fan is a net, jelly is seen through, and of two looks
// of one thing each has its part.
float lacy() {
  // (what would hang right before the lens is not there)
  float a = mine.w * (params[1] > 2.5 ? 1. : smoothstep(.12, .42, length(from) / unit));
  if (${is(LACE)}) {
    float r = length(mine.xyz), across_ = length(mine.xz) * (dot(mine.xz, vec2(.83, .55)) < 0. ? -1. : 1.), turn = atan(across_, max(mine.y, 1e-4));
    // branches that fork as they go out, and threads from one to the next
    float forks = exp2(floor(log2(max(r, .06) * 34.))), wiggle = .22 * sin(r * 40. + forks);
    float x = abs(fract(turn * forks * .9 + wiggle * .4) - .5) * 2., cell_ = fwidth(turn * forks * .9) * 2.;
    float y = abs(fract(r * 30. + .3 * sin(turn * 40.)) - .5) * 2., row = fwidth(r * 30.) * 2.;
    float net = max(smoothstep(.62 - cell_, .62 + cell_, x), .9 * smoothstep(.74 - row, .74 + row, y));
    // from where its holes are finer than a pixel it is a veil
    a *= mix(net, .5, smoothstep(.5, 1.3, max(cell_, row)));
  }
  else if (${is(JELLY)}) {
    float face = abs(dot(normalize(leaf.xyz), normalize(from)));
    // a lamp that grows is cut round: a ball of twenty sides has corners, but its slope knows of
    // none. (What swims carries its lights as they are: they are small, and all there is to see of it)
    if (glow < 1.2) a *= .28 + .62 * (1. - face) * (1. - face);
    else if (dot(own_, own_) > .1) a *= smoothstep(.44, .72, face);
  }
  return a;
}
// More light on it: the ship's beam, the day through a thin blade, and at night the
// living light that runs through whatever the water moves.
vec3 through(vec3 color, vec3 n, vec3 from, float sunny) {
  if (under <= 0.) return vec3(0.);
  vec3 more = color * beamed(from, n);
  if (leaf.w < -.5) return more;
  float day = dayHere();
  vec3 ray = normalize(from);
  if (${is(LEAF)}) {
    vec3 high = normalize(sun + skyUp * .7), down = reaching(from);
    float lit_ = abs(dot(n, high)), toward = pow(max(0., dot(ray, high)), 3.);
    more += color * vec3(1.5, 1.1, .6) * down * day * (.2 + .5 * lit_ + 1.2 * toward) * sunny;
  }
  // the great one is a little less than black, at its edges
  if (params[5] > .5) { float face = abs(dot(n, ray)); return more + vec3(.012, .055, .065) * (1. - face) * (1. - face); }
  if (${is(SILVER)}) more += vec3(.7, .85, .9) * reaching(from) * day * pow(max(0., dot(reflect(ray, n), skyUp)), 5.) * .8;
  if (day < .9 && !(${is(PEBBLE)})) {
    float run = grain(mine.xyz * .35 + spot * .16 - vec3(0., time * .16, time * .1));
    float edge = dot(own_, own_) < .1 ? .1 : ${is(LEAF)} ? 1. : .45; // (what swims has none)
    more += mix(vec3(.03, .42, .52), vec3(.2, .7, .42), clamp(own_.x * 2.6 - 2.1, 0., 1.)) * (.07 + 1.7 * smoothstep(.55, .8, run)) * edge * (1. - day) * smoothstep(55., 30., under);
  }
  return more;
}`,
};

/** What a smooth thing's own color does over it: run before it is lit. */
export const woven = /* glsl */ `
void woven(vec3 from, inout vec3 color, inout float glow) {
  vec3 p = mine.xyz;
  // lumps, threads, hairs and grains of it, as many to a km as each kind has
  vec4 g = texture(gas, p * (${is(MAZE)} ? 3.2 : ${is(LEAF)} ? .9 : ${is(KNOBBLY)} ? 1.7 : 1.3));
  if (${is(LEAF)}) color *= .76 + .4 * g.r + .12 * g.b;
  // folds, as on a brain
  else if (${is(MAZE)}) color *= .3 + 1.05 * smoothstep(.86, .5, g.g);
  else if (${is(KNOBBLY)}) color *= .5 + .75 * g.a + .3 * g.r;
  else if (${is(PEBBLE)}) color *= .35 + .8 * g.a + .6 * g.r;
  else if (${is(LACE)}) color *= .7 + .6 * g.r;
  else if (${is(JELLY)}) {
    float rim = 1. - abs(dot(normalize(leaf.xyz), normalize(from)));
    // a lamp burns within: nearly white in the middle, its own color round that, and dim at the edge
    if (glow > 1.2 && dot(own_, own_) > .1) { float core = 1. - rim; color = mix(color, vec3(1.), .55 * pow(core, 9.)); glow *= (.18 + 1.05 * pow(core, 2.6)) * (.8 + .3 * sin(time * 1.1 + own_.x * 60. + p.x * 9.)); }
    else glow *= .55 + .75 * rim * rim + .2 * sin(time * 1.3 + p.x * 9.);
    // its lights go down it from the head, one after another
    if (params[5] > .5 && glow > .8) glow *= .22 + 1.5 * pow(.5 + .5 * sin(p.z * .42 - time * 2.4), 5.);
  }
}`;
