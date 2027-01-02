// The programs of one world, made from what its module in web/worlds/ says.
//
// A world module exports:
//   air      its air's color by day, [r, g, b] 0..1
//   night    the light left at night, [r, g, b] (keep the ground readable)
//   thick    how hazy it is: 1 is usual, 0 clear
//   sunside  a GLSL expression added to the color of the horizon, from `ray`, `day` and
//            `toward`, how nearly the ray looks at the sun
//   murk     the color under its flood, [r, g, b], or murkAt: a GLSL expression for it,
//            which may read time, tide and signals; cloud: its clouds' own color; murky: how fast it closes in, per local km
//   water    GLSL, for a sea so deep that one color will not do: `vec3 sunk(vec3 color, float
//            range, vec3 ray)`, what is seen through it; `vec3 reaching(vec3 from)`, how
//            much of the day gets down to a point; `bool closed(float range)`, if nothing is seen. Without it: murk and murky
//   beside   true if `begins` has a `vec3 beside(vec3 n, vec3 up, vec3 shone)`: more light on all that is there, of something that stands in its sky, or less; `shone` is what the sun throws there
//   faces    true if what stands there has for its color the way that each of its corners faces, each of the three from 0 to 1
//   unseen   GLSL: `bool unseen(vec3 at, vec3 eye)`, whether nothing is seen of what stands at a place, both local km in the planet's frame: that
//            is not drawn at all. For what has a deck of cloud over it, and only an opening to look in by
//   hall     GLSL, for a deck of cloud with clear air under it: `bool hall_()`, whether this planet has that; `vec3 sunk(vec3
//            color, float range, vec3 ray)` and `vec3 reaching(vec3 from)` as above, for all heights; `vec4 halled(vec4 sky, vec3 ray)`,
//            the sky as it is seen from in there; `bool through(vec3 from)`, whether one sees a point of the far side in through an
//            opening of the near one; and `mist`, which says in above_ how much of the way to a point is over the deck.
//            The sky is a dome about the eye, drawn with DOME defined. What stands about is drawn with THING defined, and its `scenery` says where it is (at_, eye_, sun_)
//   fogs     GLSL, a condition: where it holds, what one sees from within its clouds is `vec3 fogged(vec3 ray)`, which `hall` has
//   surface  GLSL: `void surface(in Site s, inout Skin k)`: what the ground is made of
//   steep    true if its ground has high walls: they are lit and colored by the mesh
//   wave     GLSL: `float wave(vec3 q)`, the same sum as `*_wave` in Blood. It may
//            read only time, tide, signals, stretch, level and grain()
//   meshed   GLSL: `vec3 meshed(vec3 at, float range)`: moves a point of the ground's mesh,
//            planet km, `range` local km from the eye: to leave out what the mesh is too
//            coarse for there, and `surface` then draws. MESH is defined where `wave` moves a mesh
//   flood    GLSL: `vec4 flood(in Site s, vec3 n, vec3 ray, float deep)`: color and
//            cover of the sea, sand, lava or cloud, `deep` local km of it over the
//            ground; `n` is its slope, turned into space, as `ray` is
//   slopes   true if `flood` works out its own slope: `n` is then straight up, which is cheaper
//   eases    true if its flood has a shape of its own that is as fine as the tiles are: each takes it up from its
//            parent's bit by bit, at the price of two more `wave` for most corners
//   yields   true if its flood does that where its tiles are, and is on the ball as it was
//   rounds   true if its `scenery` may say which way a point of a round thing faces, `round_`, and what comes of glass in all,
//            `clear_`, where its w is over 0: that is neither lit nor does it glow after
//   pierces  GLSL, a condition: where it holds, what stands up through the clouds meets them softly
//   legs     { where, lies, flood }, if what its likes have that is large stands down in its flood. GLSL, a condition:
//            where it holds; `float lies(vec3 q, float range)`: `wave`, as coarse as it is drawn from `range` local km; and how
//            high the flood was, and a little, where they were stood in it: what stands higher stands on rock (none: none does)
//   small    true if the flood is soft enough to be painted at half size and laid in
//   deepens  true if `flood` writes gl_FragDepth, with depthAt(planet km): only farther off
//   roofed   true if no sun falls on the ground under its flood
//   gapless  true if its flood closes the gaps to the sky that would be near the edge of the world,
//            where hills stand out of it that the mesh far off does not have
//   stays    true if its flood never stands as high as its clouds do elsewhere, so that these need not ask for it
//   last     true if `surface` may turn the spot it was given into another one, that is seen past
//            something, and `vec3 last(vec3 color)` has a say in what comes of that
//   scenery  GLSL: `void scenery(vec3 from, inout vec3 color, inout float glow)`, or
//            nothing: a last word on what stands about. It is seen from space on, all round
//            the world: `skyUp` is straight up where it stands here, `eyeUp()` where the eye is.
//            `from` is a point as the eye has it, and goes along with the ship. What is painted on
//            a thing is read at `spot`: the same point as the thing has it, local km. What is built
//            has a frame of its own, with Y up; what grows is in that of its planet
//            `lot_` is a number of its own that a `Stand` was given, where params[1] is over 99
//   grown    { vertex, fragment }, for growth that is not flat-faced and moves as it will:
//            `vec3 grown()` puts a corner where it goes, and sets `leaf` (its normal, and what it
//            is made of, or less than 0 for flat faces), `mine` (for `lacy`) and `light_`; `float lacy()` is how
//            much of a pixel is there, `vec3 through(vec3 color, vec3 n, vec3 from, float sunny)` more light on it
//   clouds   GLSL: `float cover(vec3 q)`, 0..1, or '' for none. Seen from orbit too:
//            read it from drift_(), which fades what is finer than a pixel
//   heaven   GLSL: `vec3 heaven(vec3 ray, vec3 up, float day)`, or '' for the usual sky.
//            From a height too, `ray` is level at the edge of the world, and `sun` is
//            turned with it; `sight` is where the eye really looks
//   motes    { size: km, count: 0..2400, glsl: 'vec4 mote(float id, float day)', drift: [x, y, z] km/s }.
//            Where a module is many worlds, each may be a function of `signals[0]`; `drift` is then
//            [along the wind, which is `signals[29..31]`, straight up]
//   mist     GLSL, for mist that lies in what is low: `vec3 misted(vec3 color, vec3 from)` is a color
//            seen through it, `float mistOver(vec3 ray)` how much of the sky it hides, and
//            `vec3 lights(vec3 d, vec3 up)` what shines over the clouds, `d` in the planet's frame
//   fuller   which of the `signals` is over 0 for a planet that has something others of its kind
//            have not: its ground then has a program of its own, where FULLER is defined, and the
//            others need not pay for it: in theirs PLAIN is defined
//   plain    true if its flood has such a program too. (WHOLE is in those that draw it as a ball, from space)
//   meets    what that number is, in its last four bits, for a planet with two lands. Its ground is drawn once for each
//            (gl.js), in a program where MEETS is defined, and `surface` leaves out what is the other's
//   tinted   true if `begins` sets CLOUD, the color of its clouds from space too
//   lies     GLSL: `float lie(vec3 up)`, local km: how high the body lies that all its ground is on, and `bool
//            bodied()`, whether that is no ball: clouds and the rim of its air follow it. Both may read only stretch and signals
//   leans    true if `surface` gives the slope of its relief itself (`k.leans`), and no height of it (`k.bump`): see LEANS
//   slowly   GLSL: `float slowly(vec3 q, float apart)`, for the corners of the mesh (`q` as in Site): a number that changes so little from one
//            to the next that they are enough. `surface` has it as slow_. They lie `apart` local km apart; 1000, where it is the whole planet
//            from afar: that has a coarser mesh the smaller it is seen. It may use what `lies` has
//   thins    a GLSL expression, 0..1: how much of its air there is where the ship is
//   effects  [{ vertex, fragment, add, soft, over }]: programs for `Show.effect`, first is 1.
//            `add` is light, laid on what is behind; `over` says that its color is
//            already multiplied by its cover, so that it can do both.
//            `soft` is for volumes: painted at half size, all of them in one go, over
//            what is solid. End the march at `room()` and leave gl_FragDepth alone. `reach(params)`:
//            local km from its place to its farthest corner; without it, it may be anywhere on the screen
//
//   begins   GLSL: `void begins()`, run first in every shader of a world that is not one
//            world but many: it sets AIR, NIGHT and AIRS (how much air there is, 0..1)
//            from the planet's number, `seed`, and may set what else is its own by night: GLOOM, the night
//            of its sky and clouds (NIGHT is what falls on its ground); NEBULA, what lights it there from space; OWN, a line along its edge; HUES, how much color its ground keeps
//
// A planet beyond home has a `seed` that is not 0. It reads its noise elsewhere than
// the home world of its kind, and all its colors are turned to a hue of its own.
//
// Units are local km (see src/ground.blood). `time` is the age of the flight,
// `tide` the clock floods follow, `signals[32]` what the world's Blood sends.
import { CLOUDS_AWAY, DEPTH, DEPTH_FARTHER, DEPTH_SEEN, NOISE, fragment, vertex } from './common.js';

// two planets of a kind do not share their noise. A wave is left alone: the game
// adds up the same one, and knows nothing of this
const ELSEWHERE = `
#define grain(p) grain((p) + mod(seed * vec3(37., 61., 89.), 256.))
#define mist(p) mist((p) + mod(seed * vec3(41., 23., 71.), 256.))
`, HERE = '\n#undef grain\n#undef mist\n';
const vec = (v) => `vec3(${v.map((x) => Number(x).toFixed(4)).join(', ')})`;

/** Where a line of sight comes nearest to the middle of a world that is no ball: how high it lies there. */
const EDGE = `float edge_(vec3 ray) { return lie(normalize(transpose(mat3(model)) * (ray * dot(model[3].xyz, ray) - model[3].xyz))); }`;
const UNIFORMS = `
uniform float radius, unit, stretch, altitude, level, stuff, under, time, tide, seed, alpha, tiled, sunWide, hides;
uniform vec4 before;
uniform vec3 sun, skyUp, lampPosition, lampDirection, anchor;
uniform float signals[32];
uniform mat4 model;
`;
/** What a world's GLSL can count on. */
const KIT = (w) => `
${UNIFORMS} ${NOISE} ${ELSEWHERE}
${w.tinted ? '' : 'const '}vec3 CLOUD = ${vec(w.cloud ?? [1, 0.95, 0.86])};
${w.begins ? `vec3 AIR = ${vec(w.air)}, NIGHT = ${vec(w.night)}, GLOOM = ${vec(w.night)}, NEBULA = vec3(.5, .6, .9), OWN = vec3(0.); float AIRS = 1., HUES = 1.;
${w.begins}` : `const vec3 AIR = ${vec(w.air)}, NIGHT = ${vec(w.night)}, GLOOM = NIGHT, NEBULA = vec3(.5, .6, .9), OWN = vec3(0.); const float AIRS = 1.;`}${w.lies ? `
${w.lies}
${EDGE}` : ''}
#define MURK (${w.murkAt ?? vec(w.murk ?? [0.02, 0.1, 0.14])})
const float THICK = ${Number(w.thick ?? 1).toFixed(3)}, MURKY = ${Number(w.murky ?? 0.3).toFixed(3)};

// A spot of the ground. Everything is in local km.
struct Site {
  vec3 q;       // where, in the planet's frame
  vec3 p;       // the same less a multiple of 512 km: for noise finer than a km
  vec3 up;      // straight up, in the planet's frame
  vec3 n;       // the slope of the ground, in the planet's frame
  float height; // over the datum
  float matter, wear; // what \`*_land\` said
  float flat_;  // 1 on the level, 0 on a wall
  float range;  // from the eye
  float grainy; // km across a pixel: fade anything finer than twice this
};
// What it is made of.
struct Skin {
  vec3 color;
  vec3 glow;    // light of its own
  float shine;  // 0 dull .. 1 wet or polished
  float bump;   // km of relief too fine for the mesh; its slope is taken here${w.leans ? '\n  vec3 leans;   // the slope of that itself, km a km in the planet\'s frame (and then `bump` is not asked for)' : ''}
};

// 1 while waves of \`size\` km can be seen, 0 once they are finer than a pixel
float seen(float size, float grainy) { return smoothstep(1., 3., size / max(grainy, 1e-6)); }
// bands along x, one per unit, that melt to their mean instead of a moire
float bands(float x) { float w = fwidth(x); return mix(.5 + .5 * cos(6.2832 * x), .5, smoothstep(.2, .55, w)); }
// noise about a point near the eye, \`f\` lumps a km (use 1, 2, 4 .. 64), gone when too fine
float fine(in Site s, float f) { return mix(.5, grain(s.p * f), seen(1. / f, s.grainy)); }

// \`mist\` at \`f\` lumps a km, each octave gone once it is finer than a pixel.
// For shapes seen from orbit: clouds, provinces, dust.
float pixel_ = 0.; // km across a pixel here
// each octave is turned against the last, so that no grid shows through
const mat3 TURN = mat3(0., .8, .6, -.8, .36, -.48, -.6, -.48, .64);
// (one loop, and not five sums: Direct3D's compiler writes this out at each of the many places that call it. It goes round
// five times whatever is to be seen: one that ends early had the giants 15 to 25% dearer on an M4)
float drift_(vec3 q, float f) {
  vec3 p = q * f;
  float n = 0., much = .51, size = 1. / f;
  // what each octave after the first has: how much of the sum it is, its lumps, and how much finer and how far aside it is read
  vec4 parts = vec4(.26, .14, .065, .025), sizes = vec4(.48, .24, .12, .055) / f, finer = vec4(2.07, 2.03, 2.05, 2.1), aside = vec4(13., 0., 5., 0.);
  for (int i = 0; i < 5; i++) {
    n += much * mix(.5, grain(p), seen(size, pixel_));
    p = TURN * p * finer.x + aside.x;
    much = parts.x; size = sizes.x;
    parts = parts.yzww; sizes = sizes.yzww; finer = finer.yzww; aside = aside.yzww;
  }
  return n;
}
// a place, stirred: noise read at it runs in curls and shreds. \`f\` lumps a km, by \`far\` km
vec3 stirred(vec3 q, float f, float far) { return q + far * (vec3(grain(q * f), grain(q.yzx * f + 7.3), grain(q.zxy * f + 3.1)) * 2. - 1.); }

// straight up where the eye is, whatever \`skyUp\` is in the text of a world's scenery
vec3 eyeUp() { return skyUp; }
float dayAt(vec3 up) { return smoothstep(-.22, .32, dot(up, sun)); }
vec3 sunColor(float day) { return mix(vec3(1., .5, .26), vec3(1., .95, .86), smoothstep(.0, .55, day)); }

// The glow of the air toward \`ray\`.
vec3 horizon(vec3 ray) {
  float day = dayAt(skyUp);
  float toward = max(0., dot(ray, sun));
  float dusk = (1. - smoothstep(.04, .5, abs(dot(skyUp, sun))));
  return mix(GLOOM * 1.1 + AIR * .035, AIR * .72 + vec3(.2, .19, .15), day)
    + dusk * vec3(.95, .42, .17) * (.18 + .8 * toward) + vec3(.45, .31, .2) * pow(toward, 6.) * day${w.sunside ? ` + ${w.sunside}` : ''};
}
${w.thins ? 'float thins_ = 1.; // `thins`, worked out once\n' : ''}float pressure() { return AIRS${w.thins ? ' * thins_' : ''} * (1. - smoothstep(9., 152., altitude / unit)); }
// From a height the edge of the world lies under level: this far, as a sine.
float dip() { float r = radius / (radius + max(0., altitude)); return sqrt(1. - r * r); }
// How high a ray stands over that edge: 0 there, 1 overhead.
float overEdge(vec3 ray) { return clamp((dot(ray, skyUp) + dip()) / (1. + dip()), 0., 1.); }
// The same ray with its height measured from there. Skies are painted by it, or
// all that lies between the edge and level would be one flat haze.
vec3 risen(vec3 ray) {
  float high = overEdge(ray);
  return normalize(ray - skyUp * dot(ray, skyUp) + 1e-6) * sqrt(1. - high * high) + skyUp * high;
}
// The sun in a sky that hides \`solid\` of what is behind it. Its disc is the star
// itself, which the sky lets through there; this adds the light it throws round
// it. One that fills the sky is dimmer for its size. A planet or a moon that is
// before it hides so much of it: no disc there, and less light round it. (The color
// comes out multiplied by how solid it is.)
vec4 sunned(vec3 color, float solid, vec3 ray) {
  float off = 2. * asin(min(1., .5 * length(ray - sun))), soft = max(fwidth(off), .0015), high = dot(skyUp, sun) + dip();
  float inside = 1. - smoothstep(sunWide - soft, sunWide + soft, off), past = max(0., off - sunWide), large = sunWide * sunWide, low = smoothstep(-.16, -.05, dot(skyUp, ray) + dip());
  inside *= smoothstep(before.w - soft, before.w + soft, 2. * asin(min(1., .5 * length(ray - before.xyz))));
  float strong = low * smoothstep(-.25, -.05, high) / (1. + large * 22.);
  vec3 burn = mix(vec3(1., .46, .16), vec3(1., .94, .82), smoothstep(-.05, .32, high)) * strong;
  solid *= 1. - .7 * inside * low / (1. + large * 3.);
  return vec4(color * solid + burn * mix((1. - hides) * (.62 * exp(-past / (.03 + .5 * sunWide)) + .2 * exp(-past / .3)), 1.2, inside), solid);
}
// How much air lies along \`range\` local km of view.
float veil(float range) {
  float thickness = max(0., range - 1.1) / (30. + max(0., altitude / unit) * 2.35);
  return pressure() * (1. - exp(-thickness * 1.15 * THICK));
}
// The same toward what stands up into the sky: the haze thins there as the sky does.
float veil(float range, vec3 ray) { return veil(range) * (1. - .85 * smoothstep(.02, .4, overEdge(ray))); }
// The ship's lamp, for when it is dark: \`from\` is the point as seen from the eye, in planet km.
vec3 lamp(vec3 from, vec3 n, float shaded) {
  // on at night, under the flood, and wherever the sun does not reach
  // (and it comes up on the way down: put on at one height, all that stands near by was lit at a stroke)
  float amount = max(max(1. - dayAt(skyUp), smoothstep(0., .6, under)), shaded * .85) * (1. - smoothstep(7., 14., altitude / unit));
  if (amount <= 0.) return vec3(0.);
  vec3 path = (from - lampPosition) / unit;
  float r = length(path);
  vec3 ray = path / max(r, .001);
  float beam = .16 + smoothstep(.55, .97, dot(ray, lampDirection));
  return vec3(1., .86, .64) * amount * beam * (.25 + .75 * max(0., dot(n, -ray))) * (1. - smoothstep(3., 9., r)) / (1. + .22 * r * r);
}
vec3 lamp(vec3 from, vec3 n) { return lamp(from, n, 0.); }
// Under the flood everything fades to its color.
vec3 sink(vec3 color, float range) {
  if (under <= 0.) return color;
  float light = exp(-under * MURKY * .35) * (.15 + .85 * dayAt(skyUp));
  return mix(color * mix(vec3(1.), MURK / max(max(MURK.r, MURK.g), max(MURK.b, .001)), .55 * smoothstep(0., 1., under)), MURK * (.12 + 1.1 * light), 1. - exp(-range * MURKY));
}
${w.water ?? ''}
${w.hall ?? ''}
${w.mist ?? ''}
`;
/** The end of every shader of what is under a flood, or may be: what is left of a color. */
const drowned = (w, color, range, ray) => (w.water ? `(under > 0. ? sunk(${color}, ${range}, ${ray}) : ${color})` : w.hall ? `sunk(${color}, ${range}, ${ray})` : `sink(${color}, ${range})`);
/** What the air does to all that is seen from over it. */
const AIRED = `
// a color seen through the air: the lit rim of a world, and its haze
#ifdef HALL
// (in the eye of a well the open air is left behind by and by; all else in there says by above_ that it has none of it)
#define INSIDE (hall_() ? smoothstep(0., 45., under) : smoothstep(0., .2, under))
#else
#define INSIDE smoothstep(0., .2, under)
#endif
vec3 aired(vec3 color, vec3 up, vec3 ray, float range) {
#ifdef HALL
  range *= above_;
#endif
  float rim = 1. - clamp(-dot(up, ray), 0., 1.);
  color += AIR * (.12 * rim * rim + .7 * pow(rim, 4.)) * (.05 + .95 * dayAt(up)) * (1. - pressure());
  color += OWN * pow(rim, 4.) * (1. - dayAt(up)) * smoothstep(40., 400., altitude / unit); // (by night a line of its own color along its edge, from space alone: 0 at home)
  return mix(color, horizon(ray), veil(range) * (1. - INSIDE));
}
// the light a flood has at night, seen from space
vec3 nightly(vec3 up) { return (AIR * .1 + vec3(.02, .03, .05)) * (1. - dayAt(up)) * (1. - pressure()); }`;
/** The weather of a world, and the air over it. The ball it is from space has its
 *  clouds painted on; over its tiles they are a shell (`clouds`), so that no pixel
 *  works them out twice. The two must look the same: they fade from the look they
 *  have from space to the one they have from under them by height alone. */
const WEATHER = (w) => `${CLOUDS(w)}
${OVER(w)}`;
const CLOUDS = (w) => `${AIRED}
${w.clouds || 'float cover(vec3 q) { return 0.; }'}
${DECK(w)}
float painted() { return smoothstep(75., 185., altitude / unit); }
vec3 clouded(float c, vec3 up, vec3 ray, float range) {
  float day = dayAt(up), high = dot(up, sun), light = clamp(dot(sun, ray), 0., 1.), much = painted();
  // from space: a white top, lit by where the sun stands over it
  vec3 top = ${w.begins ? `mix(GLOOM, ${vec(w.night)}, day)` : 'GLOOM'} * .8 + vec3(.1, .13, .2) + mix(vec3(1., .62, .42), vec3(1., .98, .94), smoothstep(.05, .5, high)) * day * (.25 + .85 * max(0., high)) * (.78 + .22 * c);
${w.tinted ? '  top *= CLOUD;\n' : ''}  if (much == 1.) return top;
  vec3 near_ = mix(GLOOM * 1.6 + vec3(.02, .025, .05), CLOUD * (.62 + .3 * c + light * .3) + AIR * .14, day);
  return mix(mix(near_, horizon(ray), smoothstep(30., 170., range)), top, much);
}`;
const OVER = (w) => `${w.tinted ? `// 0 past the edge of the world, seen from space, where the shell of the clouds would stand out over low
// ground. The same for the ball and for the shell, or the one could not take over from the other
float inside_(vec3 ray) { return 1. - painted() * smoothstep(stretch - 13., stretch - 3., length(cross(model[3].xyz, ray)) / unit${w.lies ? ' - edge_(ray)' : ''}); }
` : ''}// how much darker the clouds make what is under them: less and less toward the night
// (\`over\` is the cover between it and the sun, and \`c\` what lies over it itself)
float shade_(float over, float c, float day) { return .45 * smoothstep(0., .4, day) * over * (1. - c) * painted(); }
float shaded_(float c, vec3 up, mat3 back) { float day = dayAt(up); return day > 0. ? shade_(cover(normalize(back * (up + sun * .012)) * (stretch + ALOFT)), c, day) : 0.; }
// what is seen of a spot of the ball, \`from\` the eye, through its weather and its air
vec3 aloft(vec3 color, vec3 up, vec3 from, float range) {
  vec3 ray = normalize(from);${w.clouds ? `
  // where the ray comes down through the deck
  mat3 back = transpose(mat3(model));
  vec3 q = back * (from - model[3].xyz) / unit, way = back * ray;
  float r = length(q), high = stretch + deckAt(q / r), b = dot(q, way);
  // (what stands up through it has the clouds of its own place)
  if (r < high) q -= way * (b + sqrt(b * b + (high - r) * (high + r)));
  // the clouds over this spot, and those between it and the sun: one loop, for \`cover\` is most of this shader
  float c = 0., dim = 0., day = dayAt(up);
  for (int i = 0; i < 2; i++) {
    if (i > 0 && (day <= 0. || painted() <= 0.)) break;
    float one = cover(normalize(i == 0 ? q : back * (up + sun * .012)) * (stretch + ALOFT));
    if (i == 0) c = one; else dim = one;
  }${w.tinted ? '\n  // (what stands up through it is seen over it)\n  c *= inside_(ray) * (1. - smoothstep(0., 2., r - high));' : ''}${w.tinted ? '\n  // (over the tiles the clouds are laid on a picture that knows nothing brighter than white)\n  color = min(color, vec3(1.));' : ''}
  color = mix(color * (1. - shade_(dim, c, day)), clouded(c, up, ray, range), c * .9);${w.mist ? '\n  color += lights(back * up, up);' : ''}` : ''}
  return aired(color, up, ray, range);
}`;
const SHADOW = `
uniform sampler2DShadow sunView; uniform mat4 sunMatrix; uniform float shade;
float shadow(vec3 from, vec3 n) {
  if (shade <= 0.) return 1.;
  vec3 p = (sunMatrix * vec4(from + n * .012 * unit, 1.)).xyz;
  float edge = max(abs(p.x), abs(p.y));
  if (edge > .99 || abs(p.z) > 1.) return 1.;
  p = p * .5 + .5;
  p.z -= .0004;
  float t = 1. / 2048., lit = 0.;
  for (int i = 0; i < 4; i++) lit += texture(sunView, p + vec3(float(i & 1) - .5, float(i >> 1) - .5, 0.) * vec3(t * 1.4, t * 1.4, 0.));
  return mix(1., lit * .25, shade * (1. - smoothstep(.8, .98, edge)));
}`;
/** Light on a surface: sun, sky, lamp. \`up\` and \`n\` turned into space. */
const LIGHT = (w) => `
vec3 lit(vec3 color, vec3 n, vec3 up, float shine, vec3 from, float sunny) {
  float day = dayAt(up);
  float facing = dot(n, sun);
  float direct = max(0., facing * .94 + .06) * smoothstep(-.12, .1, dot(up, sun)) * sunny;
  vec3 sky = mix(NIGHT, AIR * .34 + vec3(.1), day);
  vec3 bounce = sky * (.62 + .38 * dot(n, up)) + AIR * .05 * day;
${w.begins ? '  // (by night the color of the ground steps back before that of the light)\n  vec3 dark_ = mix(vec3(dot(color, vec3(.3, .6, .1))), color, mix(HUES, 1., day));\n  vec3 out_ = (dark_ * bounce + color * 1.18 * direct * sunColor(max(0., dot(up, sun)) * 2.))' : '  vec3 dark_ = color, out_ = color * (bounce + 1.18 * direct * sunColor(max(0., dot(up, sun)) * 2.))'}${w.water || w.hall ? ' * reaching(from)' : ''};
  vec3 eye = -normalize(from);
  if (shine > 0.) {
    float glint = pow(max(0., dot(reflect(-sun, n), eye)), mix(12., 90., shine));
    out_ += sunColor(1.) * glint * shine * direct * 1.2;
    out_ = mix(out_, horizon(reflect(-eye, n)), shine * .5 * pow(1. - max(0., dot(n, eye)), 4.));
  }
  out_ += lamp(from, n, 1. - sunny) * (.12 + .95 * color);
  // the nebula lights what the sun does not, seen from space
  out_ += dark_ * ${w.begins ? 'mix(NEBULA, vec3(.5, .6, .9), day)' : 'NEBULA'} * .62 * max(0., .4 + .6 * dot(n, vec3(-.79, .6, .13))) * (1. - pressure());
${w.beside ? '  out_ += color * beside(n, up, 1.18 * direct * sunColor(max(0., dot(up, sun)) * 2.));\n' : ''}  // and the brightest parts roll off instead of burning out
  return out_ / (1. + max(vec3(0.), out_ - .55) * .55);
}`;

const groundVertex = (w) => `
${NOISE} uniform float time, tide, signals[32];
uniform float altitude, stretch, radius, unit, tiled, level, stuff;
#define MESH
${waves(w)}
${w.meshed ? `${w.meshed}
#define MESHED(p) meshed(p, length((model * vec4(p, 1.)).xyz) / unit)` : '#define MESHED(p) (p)'}
out vec3 local, eye, normal_; out vec3 land; out float smoothed;
uniform vec3 shipDir;
float eased = 0., shifted = 0.; // how much of the tile is as its parent has it, and how far that puts this corner, planet km
vec2 elderly = vec2(0.), beside = vec2(0.); // the same of the parent, along the borders that this corner is on or beside, to the one side and the other; and which way those are
/** A point on the cube: its face, and where on that, as in src/tiles.blood. What is over an edge is on the next face. */
vec3 onCube(int face, vec2 c) {
  float side = (face & 1) == 0 ? 1. : -1., z = side * (1. - max(max(abs(c.x), abs(c.y)) - 1., 0.));
  c = clamp(c, -1., 1.);
  return face < 2 ? vec3(c.x * side, c.y, z) : face < 4 ? vec3(z, c.x * side, c.y) : vec3(c.y, z, c.x * side);
}
/** The middle of the tile so wide that this point is in. */
vec2 middleOf(vec2 c, float wide) { return (floor((c + 1.) / wide) + .5) * wide - 1.; }
// How much of a tile's four children is still as it is itself: all of it where it gives way to them, by the same number
// that has it split (visit in src/tiles.blood), and nothing before one of them can be split in turn
float asElder(int face, vec2 c, float wide) {
  if (wide > .5) return 0.; // (those are always split)
  vec3 q = onCube(face, c);
  float r = length(q);
  // (by the height itself: min_width goes no lower than for a ship at 1.7 km, and what is under one that is lower has to be its own)
  return max(smoothstep(.76, 1., distance(q / r, shipDir) * r / (1.45 * wide)), smoothstep(.55, 1., .36 * altitude / radius * r / wide));
}
float widthOf(float told) { return intBitsToFloat(floatBitsToInt(told) & 0x7F800000); }
vec3 settled() {
  float width = widthOf(aux.y);
  if (tiled < .5) {
    // from afar the flood is part of the shape
    vec3 d = normalize(position);
    vec3 at = MESHED(position);
    float high = wave(d * stretch);${w.eases ? `
    // (the corners lie a sixtieth of the radius apart: each has the mean of what is round it, or a crest would be sawn)
    vec3 a = normalize(abs(d.y) < .9 ? vec3(d.z, 0., -d.x) : vec3(0., -d.z, d.y)), b = cross(d, a);
    for (int i = 0; i < 6; i++) { float t = float(i) * 1.0471976; high += wave(normalize(d + (a * cos(t) + b * sin(t)) * .013) * stretch); }
    high /= 7.;
    // (from some radii off its edge against the sky would have teeth: there it is smooth, and what it is shaped like is only painted)
    high = mix(high, smooth_(d * stretch), smoothstep(1.7, 3., length(model[3].xyz) / (stretch * unit)));` : ''}
    return stuff > .5 ? d * max(length(at), (stretch + level + high) * unit) : at;
  }
  vec3 d = normalize(position), at = position;
  if (width > 0.) {
    // the tile goes over to its parent's shape as a whole; and along a border as the later of the two that share it does,
    // so that no seam opens. (web/elders.js has what the gaps are)
    int face = (floatBitsToInt(aux.y) >> 20) & 7, nth = gl_VertexID % 169;
    float side = (face & 1) == 0 ? 1. : -1., two = 2. * width;
    vec3 p = d / abs(face < 2 ? d.z : face < 4 ? d.x : d.y);
    vec2 in_ = vec2(nth % 13, nth / 13) - 6., c = (face < 2 ? vec2(p.x * side, p.y) : face < 4 ? vec2(p.y * side, p.z) : vec2(p.z * side, p.x)) - width * in_ / 12.;
    vec2 on = abs(in_), way = vec2(on.x > 5.5 ? sign(in_.x) : 0., on.y > 5.5 ? sign(in_.y) : 0.), mine = middleOf(c, two);
    eased = asElder(face, mine, two);
    if (way.x != 0.) eased = max(eased, asElder(face, middleOf(c + vec2(way.x, 0.) * width, two), two));
    if (way.y != 0.) eased = max(eased, asElder(face, middleOf(c + vec2(0., way.y) * width, two), two));
    if (way.x * way.y != 0. && min(abs(c.x + way.x * width), abs(c.y + way.y * width)) < 1.) eased = max(eased, asElder(face, middleOf(c + way * width, two), two));
    shifted = gaps.x * eased;
    // which borders it is on, or beside
    beside = vec2(on.x > 4.5 ? sign(in_.x) : 0., on.y > 4.5 ? sign(in_.y) : 0.);
    float third = nth == 14 || nth == 154 ? unpackHalf2x16(uint(floatBitsToInt(aux.y))).x : 0.;
    if (gaps.y != 0. || third != 0.${w.eases || w.yields ? ' || beside != vec2(0.)' : ''}) {
      float four = 2. * two, own_ = asElder(face, middleOf(mine, four), four);
      vec2 one = middleOf(c + vec2(beside.x, 0.) * width, two), other = middleOf(c + vec2(0., beside.y) * width, two);
      // (the parent's own border, and not the line between two of its children)
      if (one != mine) elderly.x = max(own_, asElder(face, middleOf(one, four), four));
      if (other != mine) elderly.y = max(own_, asElder(face, middleOf(other, four), four));
      bool across = on.x > 5.5 || on.y < 5.5 && on.x > 4.5;
      shifted += (gaps.y * (across ? elderly.x : elderly.y) + third * elderly.y) * (((nth % 13) | (nth / 13)) % 2 == 0 ? 1. : eased);
    }
    at += d * shifted;
  }
  return MESHED(at);
}`;
const groundMain = `
  local = position; eye = -world;
  land = vec3(extra.x + shifted / unit, mix(extra.yz, elderLand, eased));
  smoothed = dot(slope4.xyz, slope4.xyz) > .2 ? 1. : 0.;
  normal_ = mix(slope4.xyz, elder.xyz, eased);`;
const groundDecl = (w) => `layout(location = 2) in vec4 slope4; layout(location = 3) in vec2 aux; layout(location = 4) in vec4 elder; layout(location = 5) in vec2 elderLand; layout(location = 6) in vec2 gaps; ${groundVertex(w)}`;
/** How high the clouds are, local km over the datum: over a tide that stands higher
 *  than they do elsewhere, they ride up. */
const DECK = (w) => `const float ALOFT = 16.;\nfloat deckAt(vec3 up) { return ${w.stays ? 'ALOFT' : `stuff > .5 ? max(ALOFT, level + wave(up * stretch) + 3.) : ALOFT${w.lies ? ' + lie(up)' : ''}`}; }`;
const waves = (w) => w.wave || 'float wave(vec3 q) { return 0.; }';

const site = `
in vec3 local, eye, normal_; in vec3 land; in float smoothed;
uniform samplerCube skinA, skinB; uniform float skinned, texel;
// finer pictures of it round the ship, one inside the other: the axes of the plane each
// lies in; where the ship is there, how far it reaches from that, and how much of it a
// step is; km to a texel (see web/near.js)
uniform sampler2DArray nearA, nearB; uniform mat3 nearAxes[5]; uniform vec4 nearAt[5]; uniform float nearTexel[5];
Site siteAt() {
  Site s;
  s.up = normalize(local);
  s.range = length(eye) / unit;
  s.grainy = max(length(dFdx(eye)), length(dFdy(eye))) / unit;
  vec3 facet = normalize(transpose(mat3(model)) * cross(dFdx(eye), dFdy(eye)));
  if (dot(facet, s.up) < 0.) facet = -facet;
  s.n = smoothed > .5 ? normalize(normal_) : facet;
  s.height = land.x; s.matter = land.y; s.wear = land.z;
  vec3 stepX = dFdx(s.up), stepY = dFdy(s.up);
  // from the finest that is there: each gives way to the next toward its edge, and all of
  // them to the mesh, where that is finer than they are, and to the skin, where a pixel is
  // no smaller than what that shows
  float left = 1., fine_ = 1. - smoothstep(.6, 1., s.grainy / texel), mesh = 0.;
  vec4 a = vec4(0.); vec2 b = vec2(0.);
  if (fine_ > 0.) for (int i = 0; i < 5; i++) {
    vec3 p = s.up * nearAxes[i];
    if (nearAt[i].z <= 0. || p.z < .3) continue;
    vec2 at = p.xy / p.z, off = abs(at - nearAt[i].xy);
    float much = left * fine_ * (1. - smoothstep(.72, 1., max(off.x, off.y) / nearAt[i].z));
    if (much <= 0.) continue;
    left -= much;
    float far = tiled > .5 ? smoothstep(16., 36., s.range / nearTexel[i]) : 1.;
    mesh += much * (1. - far);
    much *= far;
    if (much > 0.) {
      vec3 px = stepX * nearAxes[i], py = stepY * nearAxes[i], uv = vec3(at * nearAt[i].w, float(i));
      vec2 dx = (px.xy - at * px.z) * nearAt[i].w / p.z, dy = (py.xy - at * py.z) * nearAt[i].w / p.z;
      a += much * textureGrad(nearA, uv, dx, dy);
      b += much * textureGrad(nearB, uv, dx, dy).rg;
    }
    if (left < .002) break;
  }
  if (left >= .002) {
    float far = left * skinned * (tiled > .5 ? smoothstep(16., 36., s.range / texel) : 1.);
    mesh += left - far;
    if (far > 0.) { a += far * texture(skinA, s.up); b += far * texture(skinB, s.up).rg; }
  } else mesh += left;
  if (mesh < 1.) {
    // (what has no normal of its own, for the share the mesh has, adds nothing to it)
    s.n = normalize(s.n * mesh + a.xyz * 2. - (1. - mesh));
    s.height = s.height * mesh + b.r; s.matter = s.matter * mesh + a.w; s.wear = s.wear * mesh + b.g;
  }
  // WALLS
  s.q = s.up * (stretch + s.height);
  s.p = local / unit - anchor;
  s.flat_ = clamp(dot(s.n, s.up), 0., 1.);
  return s;
}
// bends the normal by relief the mesh is too coarse for
vec3 bumped(vec3 n, vec3 at, float h) {
  vec3 dx = dFdx(at), dy = dFdy(at);
  vec3 r1 = cross(dy, n), r2 = cross(n, dx);
  float det = dot(dx, r1);
  vec3 grad = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2);
  vec3 b = abs(det) * n - grad;
  return dot(b, b) > 0. ? normalize(b) : n;
}`;

/** For a world that says `leans`. A card takes the slope of a number once for two pixels by two: of relief that turns sharply,
 *  or is fine, it makes little squares, and rows of dots where it has an edge. So each piece of it says its slope itself. */
const LEANS = `
// (this is most of what the ground costs near by, and so it is written for the fewest sums.) The four corners of a side of a lump of noise,
// each blended between the two slices that it lies between; and how much it rises from the one to the other
vec4 corners_(ivec2 at, float z, out vec4 rise) {
  vec2 a = texelFetch(atlas, at & 255, 0).rg, b = texelFetch(atlas, (at + ivec2(1, 0)) & 255, 0).rg, c = texelFetch(atlas, (at + ivec2(0, 1)) & 255, 0).rg, d = texelFetch(atlas, (at + 1) & 255, 0).rg;
  vec4 low = vec4(a.x, b.x, c.x, d.x);
  rise = vec4(a.y, b.y, c.y, d.y) - low;
  return low + rise * z;
}
// \`grain\` with nothing rounded (the card blends in 256 steps): its slope, and itself in w; less and less as it is \`there\`
vec4 sloping(vec3 p, float there) {
  if (there <= 0.) return vec4(0., 0., 0., .5);
  // (a ball is seen from 200 local km up, and more, but where two planets pass close by each other: nobody asks for a slope there)
  if (tiled < .5) return vec4(0., 0., 0., mix(.5, grain(p), there));
  p += mod(seed * vec3(37., 61., 89.), 256.);
  vec3 cell = floor(p), f = p - cell, u = f * f * (3. - 2. * f), du = f * (1. - f) * (6. * there);
  vec4 rise, k = corners_(ivec2(cell.xy + vec2(37., 17.) * cell.z), u.z, rise);
  float x = k.y - k.x, y = k.z - k.x, xy = k.w - k.z - x;
  vec2 up = mix(rise.xz, rise.yw, u.x);
  return vec4(du * vec3(x + xy * u.y, y + xy * u.x, mix(up.x, up.y, u.y)), mix(.5, k.x + x * u.x + (y + xy * u.x) * u.y, there));
}
// only how it goes along x, and itself in y
vec2 alongX(vec3 p, float there) {
  if (there <= 0.) return vec2(0., .5);
  if (tiled < .5) return vec2(0., mix(.5, grain(p), there));
  p += mod(seed * vec3(37., 61., 89.), 256.);
  vec3 cell = floor(p), f = p - cell, u = f * f * (3. - 2. * f);
  vec4 rise, k = corners_(ivec2(cell.xy + vec2(37., 17.) * cell.z), u.z, rise);
  float low = mix(k.x, k.z, u.y), x = mix(k.y, k.w, u.y) - low;
  return vec2(6. * f.x * (1. - f.x) * x * there, mix(.5, low + x * u.x, there));
}
// Where relief has an edge its slope leaps, and that is a dotted line too, if it is not as wide as a pixel: how much something
// changes across one that rises by \`g\` a km
vec3 right_, down_;
float across_(vec3 g) { return .7 * (abs(dot(g, right_)) + abs(dot(g, down_))) + 1e-6; }
// \`fine\`, and turned, for its lumps lie in rows that show; it adds to the relief what it is as \`high\` km of that
float leant(in Site s, inout Skin k, float f, float high, float there) {
  vec4 n = sloping(TURN * (s.p * f) + mod(TURN * (anchor * f), 256.), there);
  k.leans += high * f * (n.xyz * TURN);
  return n.w;
}
float leant(in Site s, inout Skin k, float f, float high) { return leant(s, k, f, high, seen(1. / f, s.grainy)); }`;

const SCENERY_VERTEX = (w) => `
layout(location = 0) in vec3 position; layout(location = 1) in vec4 tint; layout(location = 2) in vec2 aux;
layout(location = 4) in vec3 root; layout(location = 5) in vec2 size; layout(location = 6) in float sight; layout(location = 7) in vec4 turned; layout(location = 8) in vec4 own;
uniform mat4 model; uniform mat3 view; uniform vec4 lens; uniform vec2 depth; uniform float listed, unit, time, thins; uniform vec2 span; uniform vec3 shipAt;
float come = 1.; // how much of it is there
// How much of it is there for one who is high up, where all of it would stand against the sky and
// a world have a fringe. It goes where the ground is seen aslant, the higher up the more. What
// grows thins out by how far off it is, too, by its logarithm: a burn slows down with the height.
// (thins is how far off that has none left; for what stands about it is less than nothing, and how
// large the world is.) A shader that comes in its own way (grown) has to ask this too
float inSpace(vec3 at, float d) {
  if (thins == 0.) return 1.;
  vec3 mid = model[3].xyz, there = (model * vec4(at, 1.)).xyz;
  float high = length(shipAt - mid) / length(there - mid) - 1., slant = dot(normalize(there - mid), normalize(shipAt - there));
  float much = mix(1., smoothstep(.22, .5, slant), smoothstep(.02, .12, high));
${w.tinted ? `  if (thins < 0.) return much;
  // (here each has a short part of that way to itself: large things that all come in at once,
  // over all of it, stand there half made, and are seen to be made of dots)
  float near_ = -log(max(d, 1e-3) / thins) / log(5.);
  return much * smoothstep(own.w * .74, own.w * .74 + .26, near_);
` : '  return thins < 0. ? much : much * (1. - smoothstep(0., 1., 1. + log(max(d, 1e-3) * (1. + .4 * own.w) / thins) / log(5.)));\n'}}
${w.grown ? `${NOISE} uniform float radius, stretch, under, params[16]; uniform vec3 skyUp, eyeAt, shipDir, anchor;
out vec4 leaf, mine; float light_;
${w.grown.vertex}
#define placed() grown()
vec3 placed_() {` : `${w.unseen ? `uniform float signals[32], stretch;\n${w.unseen}\n` : ''}vec3 placed() {`}
  if (listed < .5) return (model * vec4(position + vec3(aux.y * position.y * .1 * sin(time * 1.3 + position.x), 0., 0.), 1.)).xyz;
  // each comes in at a distance of its own, a little of it at first. How large it is never
  // changes: what grows as one comes near is seen to grow (checks/still.mjs watches for it)
  float d = length((model * vec4(root, 1.)).xyz - shipAt) / unit;
  come = 1. - smoothstep(sight * .6, sight * .98, d);${w.unseen ? '\n  if (unseen(root / unit, transpose(mat3(model)) * -model[3].xyz / unit)) come = 0.;' : ''}
  come *= inSpace(root, d);
  // and gives way to a coarser likeness of itself, that is there before this one goes
  float likeness = smoothstep(span.x * .87, span.x * .93, d) * (1. - smoothstep(span.y * .93, span.y * .99, d));
  vec3 p = position;
  float wind = aux.y * (sin(time * 1.1 + own.w * 40.) + .5 * sin(time * 2.7 + own.w * 90.));
  p.x += wind * p.y * p.y;
  p *= size.xyx * step(1e-6, come * likeness);
  come *= likeness;
  p += 2. * cross(turned.xyz, cross(turned.xyz, p) + turned.w * p);
  return (model * vec4(root + p, 1.)).xyz;
}`;

/** Under a deep sea the bed falls away in walls, and all the height of one is a few
 *  texels of a skin that is drawn from above: there the mesh knows better. So it does on
 *  a world that says it is `steep`. */
const siteOf = (w) => site.replace('  // WALLS\n', w.water || w.steep ? `  vec3 mesh_ = smoothed > .5 ? normalize(normal_) : facet;
  float wall_ = 1. - smoothstep(.45, .8, dot(mesh_, s.up));${w.steep ? '\n  // (far off, and from space, it is the mesh that is too coarse)\n  wall_ *= tiled > .5 ? 1. - smoothstep(16., 45., s.range) : 0.;' : ''}
  if (wall_ > 0.) {
    s.n = normalize(mix(s.n, mesh_, wall_));
    s.height = mix(s.height, land.x, wall_);${w.water ? ' s.matter = mix(s.matter, land.y, wall_);' : ''}
  }
` : '').replace('  s.p = local / unit - anchor;', w.water || w.steep ? `  s.p = local / unit - anchor;
  // (close by, reckoned from the eye: from the middle of the world it comes in steps of 10 cm, and relief made of it in rows of dots)
  if (tiled > .5) s.p = eyeAt - transpose(mat3(model)) * eye / unit;${w.steep ? `
  // (and the height a skin has is good to some metres, which on a slope is a step for all that is read there)
  if (tiled > .5) s.q = s.p + anchor;` : ''}` : '$&');
/** The flood as a surface: what is seen of it at a spot that lies `deep` under it. */
const SPREAD = (w) => `
vec4 spread(Site s, vec3 up, vec3 ray, float over, float deep) {
  s.q = s.up * (stretch + over);
  s.p = s.q - anchor;
  // its slope, from how it stands around here
  ${w.slopes ? 'vec3 n = s.up;' : `float e = max(.02, s.grainy * 1.5);
  vec3 a = normalize(cross(s.up, abs(s.up.y) < .9 ? vec3(0., 1., 0.) : vec3(1., 0., 0.))), b = cross(s.up, a);
  vec3 q = s.up * stretch;
  float h = over - level;
  vec3 n = normalize(s.up - a * (wave(q + a * e) - h) / e - b * (wave(q + b * e) - h) / e);`}
  s.n = n;
  vec4 f = flood(s, normalize(mat3(model) * n), ray, deep);
  return vec4(f.rgb + nightly(up), f.a);
}`;

/** The programs that a world with deep water (`water`) has twice: as they are named here
 *  from over it, and with `Deep` after that from within. */
export const DIVED = ['ground', 'flood', 'scenery', 'weather'];
export function programsOf(w) {
  const kit = KIT(w);
  const flood = `${HERE}${waves(w)}${ELSEWHERE}
${w.flood || 'vec4 flood(in Site s, vec3 n, vec3 ray, float deep) { return vec4(0.); }'}`;
  const out = {
    // (the flood is in here too, and a shader that writes its depth anywhere must do so everywhere)
    ground: [vertex(`${groundMain}${w.slowly ? '\n  slow_ = slowly(normalize(local) * (stretch + land.x), tiled < .5 ? 1e3 : stretch * widthOf(aux.y) / 12.);' : ''}`, `${groundDecl(w)}${w.slowly ? `\nuniform float seed;\n${w.lies}\n${w.slowly}\nout float slow_;` : ''}`, 'settled()'), fragment(`${w.deepens ? DEPTH_FARTHER : DEPTH} ${kit} ${SHADOW} ${LIGHT(w)} ${siteOf(w)}${w.leans ? LEANS : ''}${w.slowly ? '\nin float slow_;' : ''}
${w.surface}
${w.deepens ? flood : flood.replaceAll('discard;', 'return vec4(0.);') /* a hole in it, and the ground is seen */}
${WEATHER(w)}
${SPREAD(w)}
void main() {
  writeDepth();
${w.water ? `  // what the water has closed over is water
  if (under > 0. && tiled > .5 && closed(length(eye) / unit)) { pixel = vec4(sunk(vec3(0.), 1e3, -normalize(eye)), alpha); return; }
` : ''}  Site s = siteAt();
  pixel_ = s.grainy;
  mat3 turn = mat3(model);
  vec3 up = turn * s.up, from = -eye;
  Skin k = Skin(vec3(.5), vec3(0.), 0., 0.${w.leans ? ', vec3(0.)' : ''});${w.leans ? '\n  right_ = transpose(mat3(model)) * dFdx(eye) / unit; down_ = transpose(mat3(model)) * dFdy(eye) / unit;' : ''}
  surface(s, k);
${w.last ? '  up = turn * s.up; // (it may have looked past what stands there)\n' : ''}  vec3 n = turn * s.n;
  if (tiled > .5 && s.range < 40.) ${w.leans ? `{
    vec3 g = turn * k.leans * (1. - smoothstep(16., 40., s.range));
    n = normalize(n - g + n * dot(g, n));
  }` : 'n = normalize(mix(n, bumped(n, from / unit, k.bump), 1. - smoothstep(16., 40., s.range)));'}
  float sunny = tiled > .5 ? ${w.roofed ? 'under > 0. ? 0. : ' : ''}shadow(from, n) : 1.;
  vec3 color = lit(k.color, n, up, k.shine, from, sunny) + k.glow;
  // from afar the flood is painted on. Not on the tiles, from however high up: that was tried.
  // Seen from a third of a radius up, worlds 0, 2, 4 and 5 were 0.4 to 3.4 ms slower for it. The
  // three that are mostly flood, 1, 3 and 6, were 0.4 to 0.9 ms faster from there; but all of
  // the ground's shader carries it, low down as well
  if (tiled < .5 && stuff > .5) {
    float deep = level + wave(s.up * stretch) - s.height;
    if (deep > 0.) {
      vec4 f = flood(s, up, normalize(from), deep);
      color = mix(color, f.rgb + nightly(up), f.a);
    }
  }
${w.last ? '  color = last(color);\n  up = turn * normalize(local);\n' : ''}${w.mist ? '  color = misted(color, from);\n' : ''}  color = tiled < .5 ? aloft(color, up, from, s.range) : aired(color, up, normalize(from), s.range);
  pixel = vec4(${drowned(w, 'color', 's.range', 'normalize(from)')}, alpha);
}`)],
    flood: [vertex(groundMain, `${groundDecl(w)}
${w.eases || w.yields ? `float deckOf(vec3 p) { return stretch + level + wave(normalize(p) * stretch); }
// the same at corner \`i\` of the tile, one that its parent has too: along a border that may still be on its way itself
float deckOf(vec3 p, ivec2 i, vec3 a, vec3 b) {
  float high = deckOf(p);
  bvec2 on = equal(i * 2 - 12, ivec2(beside) * 12) , mid = equal(i & 3, ivec2(2));
  bool across = on.x && beside.x != 0. && mid.y;
  float much = across ? elderly.x : on.y && beside.y != 0. && mid.x ? elderly.y : 0.;
  if (much <= 0.) return high;
  vec3 along = 2. * (across ? b : a), one = p + along, two = p - along;
  return high + (.5 * length(normalize(one) * deckOf(one) + normalize(two) * deckOf(two)) - high) * much;
}
` : ''}vec3 lifted() {
  vec3 at = settled(), d = normalize(at);
  float high = level + wave(d * stretch);${w.eases || w.yields ? `
  // as the parent tile has it, where that takes over: it has every other corner of this one, and
  // between two of them the middle of an edge. (Where they lie is as in src/tiles.blood: the cube,
  // the two ways along its face, and twelve steps to a tile)
  if (tiled > .5 && max(eased, max(elderly.x, elderly.y)) > 0.) {
    int face = (floatBitsToInt(aux.y) >> 20) & 7, nth = gl_VertexID % 169;
    float side = (face & 1) == 0 ? 1. : -1.;
    vec3 p = d / abs(face < 2 ? d.z : face < 4 ? d.x : d.y), a = face < 2 ? vec3(side, 0., 0.) : face < 4 ? vec3(0., side, 0.) : vec3(0., 0., side), b = face < 2 ? vec3(0., 1., 0.) : face < 4 ? vec3(0., 0., 1.) : vec3(1., 0., 0.);
    a *= widthOf(aux.y) / 12.; b *= widthOf(aux.y) / 12.;
    ivec2 i = ivec2(nth % 13, nth / 13), odd = i & 1;
    if (odd == ivec2(0)) high = deckOf(p, i, a, b) - stretch;
    else {
      vec3 to = a * float(odd.x) - b * float(odd.y), one = p + to, two = p - to;
      ivec2 way = ivec2(odd.x, -odd.y);
      high = mix(high, .5 * length(normalize(one) * deckOf(one, i + way, a, b) + normalize(two) * deckOf(two, i - way, a, b)) - stretch, eased);
    }
  }` : ''}
  return d * (stretch + high) * unit;
}`, 'lifted()'), fragment(`${w.deepens ? DEPTH_FARTHER : DEPTH} ${kit} ${SHADOW} ${LIGHT(w)} ${siteOf(w)}
${flood}
${AIRED}
${SPREAD(w)}
void main() {
  writeDepth();
  // the far side of the world, seen through the near one
  if (under <= 0. && dot(normalize(local), transpose(mat3(model)) * skyUp) < -.2${w.hall ? ' && !(hall_() && through(-eye))' : ''}) discard;
  Site s = siteAt();
  pixel_ = s.grainy;
  float over = level + wave(s.up * stretch);
  float deep = over - s.height;
  if (deep < -.02) ${w.gapless ? `{
    // Where the ground stands out of it that is seen, and not this. But far off its hills are in
    // the skin and not in its mesh, and it falls away behind them: near the edge of the world one
    // looks over it, and through the gap at the sky. So this is left out only where the eye's way
    // goes deep enough (its nearest point to the middle of the world) to meet ground for certain.
    // (Low down the mesh is as fine as the skin: there are no gaps, and this would move the shores)
    float high = length(model[3].xyz) / unit - stretch, sure = mix(40., min(land.x, level) - 14., smoothstep(20., 40., high));
    if (tiled < .5 || under > 0. || high < 20. || length(cross(model[3].xyz, normalize(eye))) < (stretch + sure) * unit) discard;
    deep = .02;
  }` : 'discard;'}
  vec3 up = mat3(model) * s.up, ray = -normalize(eye);
  vec4 f = spread(s, up, ray, over, deep);
${w.hall ? '  // (an opening is left out, and all else is solid: a card that knows so paints nothing under it, 1 ms. Along its rim a part of a pixel is covered: gl.js)\n  if (f.a <= 0.) discard;\n' : ''}  f.rgb = aired(f.rgb, up, ray, s.range);
  pixel = vec4(${drowned(w, 'f.rgb', 's.range', 'ray')}, f.a);${w.small ? '\n  pixel.rgb *= pixel.a; // so that an edge can be averaged with nothing' : ''}
}`)],
    scenery: [`${SCENERY_VERTEX(w).replace(/^/, '#version 300 es\nprecision highp float; precision highp sampler2D;\n')}
out float reach; out vec3 from, color, own_; out float glow, come_, lot_, foot;${w.legs ? ' out vec3 root_;' : ''}
void main() {
  vec3 world = placed();
  vec3 v = view * world;
  gl_Position = vec4(v.x * lens.x + v.z * lens.z, v.y * lens.y + v.z * lens.w, v.z * depth.x + depth.y, -v.z);
  reach = 1. + gl_Position.w;
  from = world; glow = ${w.grown ? 'light_' : 'aux.x'};
  own_ = listed > .5 ? own.rgb + .5 : vec3(0.);
  color = listed > .5 ? tint.rgb * own_ : tint.rgb;${w.faces ? `
  // (here that is the way it faces there, and each of a list is turned in its own way)
  if (listed > .5) { vec3 way = color * 2. - 1.; way += 2. * cross(turned.xyz, cross(turned.xyz, way) + turned.w * way); color = way * .5 + .5; }` : ''}
  come_ = come;
  lot_ = own.w;
  foot = listed > .5 ? length(mat3(model) * root) : 0.;${w.legs ? '\n  root_ = root;' : ''}
}`, fragment(`${DEPTH}${w.hall ? '\n#define THING\n' : ''} ${kit} ${SHADOW} ${LIGHT(w)}
in vec3 from, color, own_; in float glow, come_, lot_, foot; uniform float addGlow, samples, foots; uniform vec3 shipAt, stands;${w.grown ? '\nin vec4 leaf, mine;' : ''}${w.grown || w.legs || w.hall ? '\nuniform float params[16];' : ''}${w.legs ? ' in vec3 root_;' : ''}${w.pierces ? `
${waves(w)}
${CLOUDS(w)}` : w.hall ? `
${waves(w)}` : ''}
// How much of it is there: it comes in over the last of the way down (\`alpha\`),
// and lets the eye through to the ship, all of it where the hull is.
float covered(vec3 from) {
  float far = length(shipAt), along = dot(from, shipAt) / (far * far), a = alpha * come_;
  if (along < 1.) {
    // the way to the ship, as wide as the ship is, and a little air before the lens
    float off = length(from - shipAt * max(along, 0.)) / unit;
    a *= 1. - (1. - smoothstep(.14, .34, off)) * smoothstep(1., .86, along);
    a *= smoothstep(.03, .14, length(from) / unit);
  }
  return a;
}
// Shares that out between a pixel's samples and its neighbours: by noise less that of
// the pixels round it, which is even all over and has no rows in it. It says how many
// samples, a little over, and not how much: chips do not agree on which way to round, and
// one that rounds down made holes in what was all there but for a hair.
float shareOut(float a) {
  if (a >= .999) return 1.;
  ivec2 at = ivec2(gl_FragCoord.xy);
  float own_ = texelFetch(atlas, at & 255, 0).r, round_ = 0.;
  for (int i = 0; i < 4; i++) round_ += texelFetch(atlas, (at + ivec2(i < 2 ? i * 2 - 1 : 0, i < 2 ? 0 : i * 2 - 5)) & 255, 0).r;
  float grid = smoothstep(-.75, .75, own_ - round_ * .25), many = floor(a * samples + grid);
  if (many < 1.) discard;
  return min(1., (many + .25) / samples);
}
// (what stands far round the world has another way up than the ship, and another hour)
vec3 upThere, spot;
#define skyUp upThere
${w.scenery ?? 'void scenery(vec3 q, inout vec3 color, inout float glow) {}'}
${w.grown?.fragment ?? ''}${w.legs ? `\n${w.legs.lies}` : ''}
#undef skyUp
void main() {
  writeDepth();
  vec3 n = normalize(cross(dFdx(from), dFdy(from)));
  if (dot(n, from) > 0.) n = -n;
  // only what is over the sand: see over_sand in src/draw.blood
  if (foots != 0.) {
    vec3 off = from - model[3].xyz;
    float high = foot > 0. ? length(off) : abs(foots) * unit + dot(off, stands), sand = max(foot - .3 * unit, (stretch + level + 1.) * unit);
    // the vault: 14 km wide either way at its foot, and 23 high in the middle. What stands round it is not cut
    if (foots < 0.) sand = max(sand, (25. - foots) * unit - .5 * length(off - stands * dot(off, stands)));
${w.legs ? `    // What a like of a home world has that is large stands far down in the flood, which falls with the tide:
    // it is seen down to where that lies now. What stands on rock over it is seen from there on, as all else
    bool deep_ = foot <= 0. && params[2] > .5;
    if (${w.legs.where} && (deep_ || (foot > 0. && params[1] > 99.))) {
      vec3 at = transpose(mat3(model)) * off / unit, base = root_ / unit;
      if (deep_) { base = vec3(params[13], params[14], params[15]); at /= length(model[0].xyz); at = base + vec3(params[4], params[5], params[6]) * at.x + vec3(params[7], params[8], params[9]) * at.y + vec3(params[10], params[11], params[12]) * at.z; }
      high = length(at) * unit;
      sand = stretch + level + lies(normalize(at) * stretch, length(from) / unit) + .2;
${w.legs.flood ? `      float stood = length(base);
      if (stood > stretch + ${w.legs.flood} + lies(base * stretch / stood, 0.)) sand = max(sand, stood - .3);
` : ''}      sand *= unit;
    }
` : ''}    if (high < sand) discard;
  }
${w.grown ? `  // a round thing has the slope it was given, on whichever side is seen
  if (leaf.w > -.5) { vec3 m = normalize(leaf.xyz); n = dot(m, n) < 0. ? -m : m; }
` : ''}  float there = covered(from)${w.grown ? ' * lacy()' : ''}, cover_ = shareOut(there);
  vec3 q = transpose(mat3(model)) * (from - model[3].xyz);
  // (what grows is drawn from the middle of its world)
  vec3 up = dot(q, q) > .25 * radius * radius ? normalize(from - model[3].xyz) : stands;
  upThere = up;
  spot = q / (length(model[0].xyz) * unit);
  vec3 c = color; float g = glow;
  scenery(from, c, g);
${w.hall || w.rounds ? '  if (dot(round_, round_) > 0.) n = normalize(round_);\n' : ''}  g += addGlow;
  // (a lamp that is half gone has gone dim first, or what is left of it would be bright dots)
  float sunny = shadow(from, n);
  vec3 out_ = lit(c, n, up, .06, from, sunny) + c * g * there * (1.25 - .55 * dayAt(up))${w.grown ? ' + through(c, n, from, sunny)' : ''};${w.rounds ? '\n  // (glass has no light of its surface: what comes of it is what it mirrors, and what comes through)\n  if (clear_.a > 0.) out_ = clear_.rgb;' : ''}
  float range = length(from) / unit, rim = 1. - clamp(-dot(up, normalize(from)), 0., 1.);
${w.mist ? '  out_ = misted(out_, from);\n' : ''}  // from over the air it has the same lit rim as the ground (\`aired\`)
  out_ += (AIR * (.12 * rim * rim + .7 * pow(rim, 4.)) * (.05 + .95 * dayAt(up))) * (1. - pressure()) + OWN * pow(rim, 4.) * (1. - dayAt(up)) * smoothstep(40., 400., altitude / unit);
  out_ = mix(out_, horizon(normalize(from)), veil(range${w.hall ? ' * above_' : ''}, normalize(from)) * (1. - min(.6, g * .4)) * (1. - smoothstep(0., .2, under)));
${w.pierces ? `  // The clouds are a shell with no thickness, and what stands up through it would be cut in two at one
  // height. So it takes on their color bit by bit, on the side of them where the eye is. Only what a like
  // of a home world has: the draw says where on the planet that stands (\`Scatter.show_likes\`)
  bool told = foot <= 0. && params[2] > .5;
  if (${w.pierces} && (told || foot > 0.)) {
    vec3 at = told ? vec3(params[4], params[5], params[6]) * spot.x + vec3(params[7], params[8], params[9]) * spot.y + vec3(params[10], params[11], params[12]) * spot.z + vec3(params[13], params[14], params[15]) : q / unit;
    float high = length(at) - stretch;
    if (high > 6.) {
      vec3 d = at / (high + stretch);
      // (the shell has flat faces, 160 round it and 100 from pole to pole (mesh.blood): between its corners it hangs lower)
      vec2 cell = fract(vec2(atan(d.z, d.x) * 25.4647909, acos(clamp(d.y, -1., 1.)) * 31.8309886)); cell *= 1. - cell;
      float gap = (high - deckAt(d) + .5 * (stretch + ALOFT) * (.00154212569 * dot(d.xz, d.xz) * cell.x + .00098696 * cell.y)) * (length(told ? model[3].xyz - stands * length(vec3(params[13], params[14], params[15])) * unit : model[3].xyz) < (stretch + deckAt(d)) * unit ? -1. : 1.), c = gap > 0. && gap < 7. ? cover(d * (stretch + ALOFT)) : 0.;
      if (c > 0.) { vec3 ray = normalize(from); out_ = mix(out_, aired(clouded(c, up, ray, range), up, ray, range), c * smoothstep(.3, 3., range) * .9 * (1. - smoothstep(0., 7., gap))); }
    }
  }
` : ''}  pixel = vec4(${drowned(w, 'out_', 'range * (1. - min(.5, g * .3))', 'normalize(from)')}, cover_);
}`)],
    air: [w.lies ? vertex('radial = mat3(model) * hugs(); eye = -world;', `out vec3 radial, eye; uniform float signals[32], stretch;
${w.lies}
vec3 hugs() { return position * (1. + lie(normalize(position)) / stretch); }`, 'hugs()') : vertex('radial = mat3(model) * position; eye = -world;', 'out vec3 radial, eye;'), fragment(`${DEPTH} ${kit}
in vec3 radial, eye;
void main() {
  writeDepth();
  vec3 up = normalize(radial);
  float f = abs(dot(up, normalize(eye)));
  float day = smoothstep(-.5, .45, dot(up, sun));
  float outside = smoothstep(.95, 1.22, length(eye + radial) / length(radial));
  float halo = smoothstep(.06, .54, f);
  // light bends round the edge of a world seen against its sun
  float back = pow(max(0., dot(-normalize(eye), sun)), 6.) * smoothstep(-.45, .1, dot(up, sun));
  vec3 tone = AIR + vec3(1., .42, .16) * back * .8;
  pixel = vec4(tone, alpha * outside * (.05 + (.27 * day + .5 * back)) * halo * halo * halo);
}`)],
    weather: [vertex('eye = -world;', 'out vec3 eye;'), fragment(`${DEPTH}${w.hall ? '\n#define DOME\n' : ''} ${kit}
in vec3 eye;
vec3 sight, sunFrom;
#define sun sunFrom
${w.heaven || `vec3 heaven(vec3 ray, vec3 up, float day) {
  float h = max(0., dot(up, ray));
  vec3 noon = AIR * vec3(.32, .52, .7) + vec3(.016, .036, .089);
  return mix(horizon(ray), mix(GLOOM * .5 + vec3(.004, .008, .03), noon, day), pow(h, .58));
}`}
#undef sun
void main() {
  writeDepth();
  vec3 ray = -normalize(eye);
  if (under > 0.${w.hall ? ' && !hall_()' : ''}) {${w.water ? '\n    // (the surface, seen from below, hides all that is over it)\n    if (under < 46. && dot(ray, skyUp) > .12) discard;\n    pixel = vec4(sunk(vec3(0.), 1e3, ray), 1.);\n    return;' : ''}
${w.fogs ? `    if (${w.fogs}) { pixel = vec4(fogged(ray), 1.); return; }\n` : ''}    // looking up through it, the light comes from a bright round overhead
    float up = dot(ray, skyUp);
    float glow = smoothstep(.55, 1., up) * exp(-under * MURKY * .8) * (.2 + .8 * dayAt(skyUp));
    float light = exp(-under * MURKY * .35) * (.15 + .85 * dayAt(skyUp));
    pixel = vec4(MURK * (.12 + 1.1 * light) * (.75 + .35 * up) + AIR * glow * .5, 1.);
    return;
  }
  float day = dayAt(skyUp);
  vec3 to = risen(ray);
  // the sun is turned as far as the ray is, so that what rings it still does
  vec3 axis = cross(ray, to);
  float far = length(axis), near_ = dot(ray, to);
  axis /= max(far, 1e-6);
  sight = ray;
  sunFrom = sun * near_ + cross(axis, sun) * far + axis * dot(axis, sun) * (1. - near_);
  vec3 color = heaven(to, skyUp, day);
  float h = dot(skyUp, to);
  float opacity = mix(.25 + .68 * day, 1., 1. - smoothstep(.015, .28, h));
${w.mist ? '  opacity = max(opacity, mistOver(ray));\n' : ''}  pixel = sunned(color, opacity, ray) * pressure();
${w.hall ? '  pixel = halled(pixel, ray);\n' : ''}}`)],
    motes: [`#version 300 es
precision highp float;
layout(location = 0) in vec3 position; layout(location = 1) in vec4 extra;
uniform mat4 model; uniform mat3 view; uniform vec4 lens; uniform vec2 depth; uniform vec3 eyeAt, drift; uniform float time, screen, unit, moteSize;
out float reach, id, near;
void main() {
  const float BOX = 3.2;
  // a box of air round the eye: what leaves one side comes in at the other
  vec3 p = fract(position + (drift * time * (.7 + .6 * extra.x) - eyeAt) / BOX) * BOX - BOX * .5;
  p += .04 * vec3(sin(time * .9 + extra.x * 50.), sin(time * .7 + extra.x * 90.), cos(time * .8 + extra.x * 70.));
  vec3 v = view * (model * vec4(p, 0.)).xyz;
  gl_Position = vec4(v.x * lens.x + v.z * lens.z, v.y * lens.y + v.z * lens.w, v.z * depth.x + depth.y, -v.z);
  reach = 1. + gl_Position.w; id = extra.x;
  near = (1. - smoothstep(BOX * .3, BOX * .5, length(p))) * smoothstep(.04, .16, length(p));
  gl_PointSize = clamp(moteSize * unit * (.5 + extra.x) * screen * lens.y / max(gl_Position.w, 1e-4), 1., 40.);
}`, fragment(`${DEPTH} ${kit}
in float id, near;
${w.motes?.glsl ?? 'vec4 mote(float id, float day) { return vec4(0.); }'}
void main() {
  writeDepth();
  vec4 c = mote(id, dayAt(skyUp));
  pixel = vec4(c.rgb, c.a * near * smoothstep(1., .2, length(gl_PointCoord * 2. - 1.)) * (1. - smoothstep(10., 24., altitude / unit)));
}`)],
    shadowGround: [vertex('', `layout(location = 2) in vec4 slope4; layout(location = 3) in vec2 aux; layout(location = 6) in vec2 gaps; ${groundVertex(w).replace('out vec3 local, eye, normal_; out vec3 land; out float smoothed;', '')} uniform mat4 sunMatrix;`, 'settled()').replace('gl_Position = project(world);', 'gl_Position = sunMatrix * vec4(world, 1.);'), fragment('in float reach; void main() { pixel = vec4(1.); }')],
    shadowScenery: [`#version 300 es
precision highp float; precision highp sampler2D;
${SCENERY_VERTEX(w)}
uniform mat4 sunMatrix;
void main() { gl_Position = sunMatrix * vec4(placed(), 1.); }`, fragment('void main() { pixel = vec4(1.); }')],
  };
  // The sky and the clouds have no edge that a pixel would show: each is painted at half
  // size first, and here laid into the picture, on the same ball, by a look at that
  const laid = `uniform sampler2D layer; uniform vec2 across; void main() { writeDepth(); pixel = texture(layer, gl_FragCoord.xy / across); }`;
  out.weatherLaid = [vertex(''), fragment(`${DEPTH} ${laid}`)];
  if (w.clouds) out.clouds = [vertex(`local = position; eye = -world;${w.lies ? ' slope_ = sloped();' : ''}`, `out vec3 local, eye;
${NOISE} uniform float time, tide, signals[32], radius, unit, tiled, stretch, level, stuff;
${waves(w)}
${w.lies ?? ''}${w.lies ? '\n' : ''}${DECK(w)}
vec3 raised() { vec3 up = normalize(position); return position * (stretch + deckAt(up)) / (stretch + ALOFT); }${w.lies ? `
out vec3 slope_;
vec3 sloped() {
  vec3 up = normalize(position);
  if (!bodied()) return up;
  vec3 a = normalize(abs(up.y) < .9 ? vec3(up.z, 0., -up.x) : vec3(0., -up.z, up.y)), b = cross(up, a), at = up * (stretch + deckAt(up)), p = normalize(up + a * .01), q = normalize(up + b * .01);
  return normalize(cross(p * (stretch + deckAt(p)) - at, q * (stretch + deckAt(q)) - at));
}` : ''}`, 'raised()'), fragment(`${DEPTH} ${kit}
in vec3 local, eye;${w.lies ? ' in vec3 slope_;' : ''}
${HERE}${waves(w)}${ELSEWHERE}
${WEATHER(w)}
void main() {
  writeDepth();
  vec3 ray = -normalize(eye), up = normalize(local);
  // (nothing hides them here: what lies behind the world is left out)
  float along = dot(model[3].xyz, ray), off = length(model[3].xyz - ray * along) / unit;
  if (along > 0. && off < stretch${w.lies ? ' + edge_(ray)' : ''} && length(eye) > along) discard;
  float range = length(eye) / unit;
  float away = min(1., (reach - 1.) / unit / ${CLOUDS_AWAY}) * 255.;
  // (a flat look from over them goes through them twice, and it is the nearer that counts)
  where_ = length(eye) > along && 2. * along > length(eye) ? vec4(0.) : vec4(floor(away) / 255., fract(away), 0., 1.);
  pixel_ = max(length(dFdx(eye)), length(dFdy(eye))) / unit;
  float much = painted();${w.tinted ? '\n  // (this is painted at half size, and the ball it takes over from is not: as fine as that, from space)\n  pixel_ *= mix(1., .5, much);' : ''}
  float c = cover(up * (stretch + ALOFT));
  // from space no cloud stands out past the edge of the world
  // (nor does the shadow of one fall there)
  float within = ${w.tinted ? 'inside_(ray)' : '1. - much * smoothstep(stretch - 2., stretch + 4., length(cross(model[3].xyz, ray)) / unit)'};
  c *= within;${w.lies ? '\n  // (one can look along a deck that lies on a hollow slope, and would see where it ends)\n  if (bodied()) c *= smoothstep(.015, .13, abs(dot(normalize(mat3(model) * slope_), ray)));' : ''}
  mat3 turn = mat3(model);
  vec3 up_ = normalize(turn * up);
  float a = c * smoothstep(.3, 3., range) * .9, dim = much > 0. ? shaded_(c, up_, transpose(turn)) * within : 0.;
${w.mist ? '  vec3 light_ = much > 0. ? lights(transpose(turn) * up_, up_) * much * within : vec3(0.);\n  if (a <= 0. && dim <= 0. && light_ == vec3(0.)) { pixel = vec4(0.); return; }\n' : '  if (a <= 0. && dim <= 0.) { pixel = vec4(0.); return; }\n'}  // (multiplied by its cover, so that it can also darken what it does not cover)
  pixel = vec4(aired(clouded(c, up_, ray, range), up_, ray, range) * a${w.mist ? ' + light_' : ''}, 1. - (1. - a) * (1. - dim));
}`).replace('out vec4 pixel;', 'layout(location = 0) out vec4 pixel; layout(location = 1) out vec4 where_;')];
  // (on a world that may be no ball, by how high they lie where the eye is: far under the height they have over a ball, maybe)
  if (w.clouds) out.cloudsLaid = w.lies ? [out.clouds[0].replace('void main() {', `flat out vec4 face_; flat out float near_;
// a corner of the shell (mesh.blood cuts it in 160 round and 100 from pole to pole), and the flat face of it on the way up \`d\`: which
// way it looks, out, and how far out it lies there: up to a km from where the clouds would be without such faces
vec3 corner(vec2 at) { at *= 3.14159265 / vec2(80., 100.); vec3 d = vec3(-cos(at.x) * sin(at.y), cos(at.y), sin(at.x) * sin(at.y)); return d * (stretch + deckAt(d)); }
vec4 faceAt(vec3 d) {
  vec2 at = floor(vec2(fract(atan(d.z, -d.x) * .159154943), acos(clamp(d.y, -1., 1.)) * .318309886) * vec2(160., 100.));
  vec3 a = corner(at), b = corner(at + vec2(0., 1.)), c = corner(at + vec2(1., 0.)), cut = cross(b, c);
  if (dot(cut, d) * dot(cut, a) <= 0.) a = corner(at + 1.);
  vec3 n = normalize(cross(b - a, c - a));
  if (dot(n, d) < 0.) n = -n;
  return vec4(n, dot(n, a) / dot(n, d));
}
void main() {
  // that face as the eye has it, in space: all of it is where dot(face_.xyz, place) is face_.w, which is under 0 for who is over it
  vec3 up_ = normalize(transpose(mat3(model)) * -model[3].xyz);
  face_ = faceAt(up_);
  face_ = vec4(normalize(mat3(model) * face_.xyz), (face_.w * unit - length(model[3].xyz)) * dot(face_.xyz, up_));
  near_ = depth.y / (1. - depth.x) * (depth.x == 0. ? 1. : -1.);`),
  // (who is over them sees the outside, and who is under them the inside. But what is nearer than \`near_\` is not drawn: some meters from that
  // face one looks through it, and sees the other side of those beyond, where they lie aslant. All clouds were gone for that moment)
  fragment(`${DEPTH} in vec3 eye; flat in vec4 face_; flat in float near_; ${laid.replace('{', `{
  float cut = face_.w / -dot(face_.xyz, eye) / gl_FragCoord.w;
  if (gl_FrontFacing != ((face_.w < 0.) != (cut > 0. && cut < near_))) discard;`)}`)] : [out.clouds[0], fragment(`${DEPTH} ${laid}`)];
  // an effect fades with `alpha` as its world comes near, whatever it paints
  const faded = ({ fragment: text, over }) => `${text.replace('void main()', 'void painted_()')}\nvoid main() { painted_(); pixel${over ? '' : '.a'} *= alpha; }`;
  (w.effects ?? []).forEach((e, i) => {
    out[`effect${i + 1}`] = [vertex(`eye = -world; ${e.vary ?? ''}`, `out vec3 eye; uniform float time, tide, unit, params[16], signals[32]; ${NOISE} ${e.vertex ?? 'vec3 shaped(vec3 p) { return p; }'}`, 'shaped(position)'),
      fragment(e.soft ? `${DEPTH_SEEN} ${kit} in vec3 eye; uniform float params[16];
float room() { return awayAt(texture(depthSeen, gl_FragCoord.xy / across).r) * length(eye) / max(reach - 1., 1e-6) / unit; }
${faded(e)}` : `${DEPTH} ${kit} in vec3 eye; uniform float params[16]; ${faded(e)}`)];
  });
  // What a deep sea takes to draw from within is no use over it, and the other way about; and a
  // chip pays for all there is in a shader, used or not. So each has its own: DIVED
  if (w.water) for (const key of DIVED) {
    const [place, text] = out[key], told = ' under, time, tide,';
    const never = [['under > 0.', 'true'], ['under <= 0.', 'false'], ['flooded > .5', 'false'], ['tiled > .5', 'true'], ['tiled < .5', 'false'],
      // (no air between the eye and anything)
      ['(1. - smoothstep(0., .2, under))', '0.'], ['aired(color, up, normalize(from), s.range)', 'color'], ['aired(f.rgb, up, ray, s.range)', 'f.rgb']];
    out[`${key}Deep`] = [place, never.reduce((all, [what, is]) => all.replaceAll(what, is), text)];
    out[key] = [place, text.replace(told, ' time, tide,').replace('uniform vec3 sun, skyUp', 'const float under = 0.;\nuniform vec3 sun, skyUp')];
  }
  // Whether it is a ball seen from space or the tiles of the world at hand is known when a
  // program is picked: with that in its text it leaves out all that is only for the other
  const known = (texts, tiled) => texts.map((text) => text.replace(/(uniform float [^;]*), tiled\b([^;]*;)/g, `$1$2 const float tiled = ${tiled};`));
  out.groundNear = known(out.ground, '1.');
  const more = (key, word) => { out[key + word] = known(out.ground, key === 'ground' ? '0.' : '1.').map((text) => text.replace('#version 300 es\n', `#version 300 es\n#define ${word.toUpperCase()}\n`)); };
  if (w.fuller !== undefined) for (const key of ['ground', 'groundNear']) { more(key, 'Fuller'); if (w.meets) more(key, 'Meets'); }
  // (the others say that they have none of that)
  if (w.fuller !== undefined && !w.plain) for (const key of ['ground', 'groundNear']) out[key] = out[key].map((text) => text.replace('#version 300 es\n', '#version 300 es\n#define PLAIN\n'));
  // (and where its flood is what has more, that too, and those of all the others say that they have not)
  if (w.plain) { out.floodFuller = out.flood.map((text) => text.replace('#version 300 es\n', '#version 300 es\n#define FULLER\n')); for (const key of ['ground', 'groundNear', 'flood']) out[key] = out[key].map((text) => text.replace('#version 300 es\n', '#version 300 es\n#define PLAIN\n')); }
  out.ground = known(out.ground, '0.');
  // (and what is a ball says so to its world's text as well)
  for (const key of ['ground', 'groundFuller', 'groundMeets']) if (out[key]) out[key] = out[key].map((text) => text.replace('#version 300 es\n', '#version 300 es\n#define WHOLE\n'));
  for (const key of Object.keys(out)) if (/^(flood|floodFuller|clouds|weather|shadowGround|effect\d+|\w+Deep)$/.test(key)) out[key] = known(out[key], '1.');
  // last of all, a planet beyond home takes its own hue: the same turn of every
  // color, round grey, so that what is laid over what still fits
  for (const key of Object.keys(out)) if (!key.startsWith('shadow') && !key.endsWith('Laid')) {
    out[key][1] = `${out[key][1].replace('void main()', 'void drawn_()')}
void main() {
  ${w.begins ? 'begins();' : ''}${w.thins && !/^ground(Fuller|Meets)?$/.test(key) ? ` thins_ = ${w.thins};` : '' /* (1 from as high as a ball is seen) */}
  drawn_();
  ${w.begins ? (key === 'air' ? 'pixel.a *= AIRS;' : '') : `if (seed > 0.) {
    float a = 6.2832 * fract(seed * .381966), dull = .15 + .35 * fract(seed * .7549);
    vec3 grey = vec3(dot(pixel.rgb, vec3(1. / 3.))), c = pixel.rgb;
    c = c * cos(a) + cross(vec3(.57735), c) * sin(a) + grey * (1. - cos(a));
    pixel.rgb = max(vec3(0.), mix(c, grey, dull));
  }`}
}`;
  }
  return out;
}
