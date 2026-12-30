// Low over a world the sun stands where its light comes from, higher up where it is. Here a
// player flies up from each home world and on to the next, and the sun may not be seen to
// slide from the one place to the other, nor jump. No GPU, some seconds.
//   node checks/sun.mjs
import { WORLDS, finish, say } from '../tools/common.mjs';
import { HEAD, PLANET, PROGRAM, STRIDE } from '../web/layout.js';
import { Game, e } from './core.mjs';
import { toward } from './gates.mjs';

// degrees a second that the sun may move beyond what the ship's own way explains, and
// degrees between it and its light up to where the air has all but gone, local km
const SLIDE = 7.5, APART = 0.5, AIR = 120;
const long = (a) => Math.hypot(...a), unit = (a) => a.map((v) => v / long(a)), sub = (a, b) => a.map((v, i) => v - b[i]), DEGREES = 180 / Math.PI;
const g = new Game('20261127');
const places = () => { const all = g.text(4); return WORLDS.map((name) => { const p = all.find((q) => q.name === name); return { at: [p.x, p.y, p.z], radius: p.radius }; }); };
let worlds = [];
/** Flies from close over world `k`, on the side `way` of it, to where `aim` says, until `done`. `worlds` is where they are meanwhile. */
function fly(k, way, aim, done) {
  g.start(1, -1);
  g.frame(1 / 60, 0, 0, false);
  worlds = places();
  const { at, radius } = worlds[k], sun = unit(at.map((v) => -v)), over = unit([0, 1, 0].map((v, i) => v - sun[1] * sun[i]));
  const side = [over, unit(over.map((v, i) => v + sun[i])), [sun[1] * over[2] - sun[2] * over[1], sun[2] * over[0] - sun[0] * over[2], sun[0] * over[1] - sun[1] * over[0]]][way];
  e.eph_warp(g.h, ...at.map((v, i) => v + side[i] * radius * 1.05), ...aim(side));
  let slide = 0, apart = 0, last = null, frames = 0;
  for (let i = 0; i < 1500; i++) {
    const s = toward(g.debug(), aim(side));
    g.frame(1 / 60, s.x, s.y, s.off < 0.5);
    worlds = places();
    const list = g.list(), ship = g.debug().p;
    // where the eye is: a world is drawn from there
    let eye = null, light = null, near = Infinity;
    const stars = [];
    for (let at = 0; at < g.draws * STRIDE; at += STRIDE) {
      const to = [...list.slice(at + HEAD.place, at + HEAD.place + 3)];
      if (list[at] === PROGRAM.STAR) stars.push(to);
      const world = list[at] === PROGRAM.GROUND && worlds.find((w) => Math.abs(w.radius - list[at + PLANET.radius]) < 1e-3);
      if (!world || long(to) > near) continue;
      near = long(to);
      eye = sub(world.at, to);
      light = (near - world.radius) / list[at + PLANET.unit] < AIR ? [...list.slice(at + PLANET.sunDirection, at + PLANET.sunDirection + 3)] : null;
    }
    // home's sun is in the middle of everything, and drawn as far off as it is
    const star = eye && stars.find((t) => Math.abs(long(t) - long(eye)) < 0.01 * long(eye));
    if (star) {
      const off = sub(unit(star), unit(eye.map((v) => -v)));
      if (last?.i === i - 1) { slide = Math.max(slide, long(sub(off, last.off)) * 60 * DEGREES); frames++; }
      if (light) apart = Math.max(apart, long(sub(unit(star), light)) * DEGREES);
      last = { i, off };
    }
    if (done(ship)) break;
  }
  return { slide, apart, frames };
}
const height = (ship, w) => long(sub(ship, w.at)) / w.radius - 1;
for (const [k, name] of WORLDS.entries()) {
  const next = k === WORLDS.length - 1 ? k - 1 : k + 1;
  const all = [0, 1, 2].map((way) => fly(k, way, (side) => worlds[k].at.map((v, i) => v + side[i] * 14 * worlds[k].radius), (ship) => height(ship, worlds[k]) > 3.2));
  all.push(fly(k, 0, () => worlds[next].at, (ship) => height(ship, worlds[next]) < 0.05));
  const slide = Math.max(...all.map((f) => f.slide)), apart = Math.max(...all.map((f) => f.apart));
  say(all.every((f) => f.frames > 200) && slide < SLIDE && apart < APART, `${name}: the sun slides by ${slide.toFixed(1)} degrees a second at most, and is ${apart.toFixed(2)} from where its light comes from`);
}
finish();
