// The stars and the ship (src/stars.blood). Of every sort of star: who is within the point of no
// return ends in it, whatever the hands do, and within seconds; who is a little outside gets away on
// the burn; who slows down is on a circle; who passes by flies on, and the flight that is kept can
// always be saved. And no planet or moon is where a star would draw a ship off it.
//   node checks/stars.mjs [falls] [ways] [ways:3] [room] [pairs]      JOBS=4 for more at a time
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { args, finish, say } from '../tools/common.mjs';
import { Game, e, seedOf, string } from './core.mjs';
import { DT, add, cross, dot, len, sub, toward, unit } from './gates.mjs';

const DAY = '20261127', KEEPS = 1.25, REACH = 2.45, HOLE = [-67000, 22300, -67000];
/** One star of each sort, some way from any other thing: how to find it again. */
function sorts() {
  const g = new Game(DAY), out = [{ name: 'the sun', at: [0, 0, 0], radius: 800, fire: 800 }], had = new Set();
  g.start();
  for (let x = -6; x <= 6; x++) for (let y = -4; y <= 4; y++) for (let z = -6; z <= 6; z++) {
    const drawn = len(sub([x, y, z].map((v) => (v + 0.5) * 12000), HOLE)) < 75000;
    if (Math.max(Math.abs(x), Math.abs(y), Math.abs(z)) < 3 || had.size >= 8) continue;
    const cell = JSON.parse(string((o, n) => e.eph_cell(seedOf(DAY), x, y, z, o, n))), first = cell.pois[0];
    const pair = first.name.endsWith(' BINARY'), pulsar = first.name.startsWith('PULSAR '), sun = cell.pois[1]?.name === `${first.name}-1` && !first.name.includes('·');
    if (drawn ? !sun : !pair && !pulsar && !sun) continue;
    e.eph_warp(g.h, first.x + 5000, first.y, first.z, first.x, first.y, first.z);
    g.frame(DT, 0, 0, false);
    // (the two of a pair go round its middle)
    for (const s of g.stars().filter((s) => len(sub(s.at, [first.x, first.y, first.z])) < 700)) {
      const name = drawn ? 'one that the Eyelet reaches' : pulsar ? 'a pulsar' : `${pair ? 'of a pair, ' : ''}${(s.fire / s.radius).toFixed(2)} as wide as its reach goes by`;
      if (had.has(name)) continue;
      had.add(name);
      out.push({ name, ...s });
    }
  }
  e.eph_free(g.h);
  return out;
}
/** That star as it is now. */
const now = (g, s) => g.stars().filter((o) => Math.abs(o.radius - s.radius) < 1e-6).sort((a, b) => len(sub(a.at, s.at)) - len(sub(b.at, s.at)))[0];
/** A flight that begins `r` radii from a star, on the side `out` of it, looking along `nose`. */
function put(s, r, out, nose) {
  const g = new Game(DAY);
  g.start();
  e.eph_warp(g.h, ...add(s.at, unit(out), s.radius * 6), ...s.at);
  g.frame(DT, 0, 0, false);
  const star = now(g, s), at = add(star.at, unit(out), r * s.radius);
  e.eph_warp(g.h, ...at, ...add(at, nose, 1000));
  return g;
}
const far = (g, s) => { const star = g.debug().dark ? null : now(g, s); return star ? len(sub(g.debug().p, star.at)) / s.radius : Infinity; };
/** Hands that turn away from the star, and push. */
const away = (burn) => (g, s) => { const d = g.debug(), star = now(g, s); if (!star) return [0, 0, burn]; const t = toward(d, add(d.p, sub(d.p, star.at), 10)); return [t.x, t.y, burn && t.off < 1]; };
/** Hands that go on straight at it. */
const at = (burn) => (g, s) => { const star = now(g, s), t = star ? toward(g.debug(), star.at) : { x: 0, y: 0 }; return [t.x, t.y, burn]; };
/** Ends a flight once it is past the star and out of its reach. */
const past = () => { let low = Infinity; return (d, r) => { low = Math.min(low, r); return r < 3 || r < low + 0.5; }; };
const HANDS = {
  'hands off': () => [0, 0, false], 'on the burn, turned away': away(true), 'turned away': away(false), 'slowed': () => [0, 0, false, true],
  'on the burn, straight on': () => [0, 0, true], 'hard over': () => [1, 0.6, true], 'hard over, slowed': () => [-1, 0.2, false, true],
};
const SIDES = [[0.3, 1, 0.2], [-0.5, -0.8, 0.4]];

/** Parts run side by side, each in a process of its own: `ways` has one for each star. */
const PARTS = ['falls', 'room', 'pairs', ...Array.from({ length: 8 }, (_, i) => `ways:${i}`)];
const [part, which] = args[0] === '--part' ? args[1].split(':') : [];
if (part === 'falls') for (const s of sorts()) {
  let longest = 0, lived = [], back = 0, through = 0, missed = 0;
  for (const out of SIDES) for (const way of ['in', 'round', 'out']) for (const [name, hands] of Object.entries(HANDS)) {
    const u = unit(out), side = unit(cross(u, [0.2, 0.1, 1])), g = put(s, KEEPS - 0.005, out, { in: u.map((v) => -v), round: side, out: u }[way]);
    let t = 0, was = Infinity;
    for (; t < 12 && !g.debug().dark; t += DT) {
      const [x, y, burn, slow] = hands(g, s);
      g.frame(DT, x, y, burn, { slow });
      const r = far(g, s);
      if (!g.debug().dark) back = Math.max(back, r - was);
      was = r;
    }
    longest = Math.max(longest, t);
    if (t >= 12) lived.push(`${way}, ${name}`);
    e.eph_free(g.h);
  }
  // (one of a pair goes round so fast that a dive can miss it)
  // and who dives in on the burn burns up in there, on the side they came to: they do not come out on the other before all is black
  for (const out of SIDES) for (const from of [3, 2.2]) {
    const g = put(s, from, out, unit(out).map((v) => -v)), inward = () => sub(now(g, s).at, g.debug().p);
    for (let i = 0; i < 900 && !g.debug().dark; i++) g.frame(DT, ...at(true)(g, s));
    if (!g.debug().dark) { missed++; e.eph_free(g.h); continue; }
    const first = unit(inward());
    for (let i = 0; i < 90 && g.debug().dark < 1; i++) { g.frame(DT, 0, 0, true); if (dot(unit(inward()), first) < 0.5) { through++; break; } }
    e.eph_free(g.h);
  }
  say(!lived.length && longest < 6 && back < 1e-6 && !through && (!missed || (s.name.startsWith('of a pair') && missed < 4)), `${s.name} (${s.radius.toFixed(0)} km): from ${KEEPS} radii all hands end in it, in ${longest.toFixed(1)} s at most${lived.length ? `; but not ${lived.join('; ')}` : ''}${back > 1e-6 ? `; it went out again by ${back.toFixed(4)}` : ''}${through ? `; ${through} dives came out on the other side` : ''}${missed ? `; ${missed} of 4 dives missed it` : ''}`);
}

let still_ = 0;
if (part === 'ways') for (const s of sorts().slice(Number(which), Number(which) + 1)) {
  const u = unit(SIDES[0]), side = unit(cross(u, [0.2, 0.1, 1])), said = [];
  let ok = true;
  const note = (good, text) => { ok &&= good; said.push(good ? text : `NOT ${text}`); };
  /** Flies on; what it came to: how near, how far, whether it ended, and when. */
  const fly = (g, seconds, hands, each) => {
    const o = { low: Infinity, high: 0, ended: false, t: 0, jerk: 0 };
    for (; o.t < seconds && !o.ended; o.t += DT) {
      const [x, y, burn, slow] = hands(g, s);
      g.frame(DT, x, y, burn, { slow });
      const r = far(g, s), d = g.debug();
      o.ended = d.dark > 0;
      o.low = Math.min(o.low, r);
      o.high = Math.max(o.high, r);
      if (each?.(d, r) === false) break;
    }
    return o;
  };
  // from rest a little outside, on the burn
  const out = fly(put(s, KEEPS + 0.07, u, u), 25, HANDS['on the burn, turned away'], (d, r) => r < REACH + 0.1);
  note(!out.ended && out.high > REACH, `away on the burn from ${KEEPS + 0.07} in ${out.t.toFixed(1)} s`);
  // hands off, the nose anywhere, from inside the hold
  const drift = fly(put(s, 1.7, u, side), 40, HANDS['hands off']);
  note(drift.ended, `hands off from 1.7 it falls in ${drift.t.toFixed(1)} s`);
  // slowed down: a circle, for a minute
  const g = put(s, 1.9, u, side);
  fly(g, 5, HANDS.slowed);
  const round = fly(g, 60, HANDS['hands off']);
  // (a pulsar's beam throws whatever it crosses, sooner or later that ship too)
  note(s.name === 'a pulsar' || (!round.ended && round.high - round.low < 0.12 && round.low > KEEPS), `slowed, it circles between ${round.low.toFixed(2)} and ${round.high.toFixed(2)}`);
  // the nearest circles: kept, and a burn gets away from them
  for (const r of [1.5, 1.6, 1.8]) {
    const g = put(s, r, u, side);
    fly(g, 8, HANDS.slowed);
    fly(g, 4, HANDS['hands off']);
    const safe = !!g.putDown(), was = far(g, s), o = fly(g, 20, HANDS['on the burn, turned away'], (d, r) => r < REACH + 0.1);
    if (!s.name.startsWith('of a pair') && s.name !== 'a pulsar') note(safe && !o.ended, `from the circle at ${was.toFixed(2)}, which is kept, a burn gets away`);
  }
  // straight at it from outside, on the burn and off: how long the last of it is, and never slower
  for (const burn of [true, false]) {
    let v = 0, slowest = Infinity, since = 0, heat = 0, spins = 0, last = null;
    const dive = fly(put(s, 6, u, u.map((c) => -c)), 90, at(burn), (d, r) => {
      if (r < REACH && !d.dark) { slowest = Math.min(slowest, d.speed / s.radius); v = d.speed; }
      if (r < KEEPS && !since) { since = performance.now(); heat = d.heat; }
      if (last) spins = Math.max(spins, Math.acos(Math.min(1, dot(last, d.nose))) / DT);
      last = d.nose;
    });
    // (one of a pair goes round too fast to be caught from afar, and near the Eyelet who only drifts is drawn there)
    if (dive.low > REACH && (s.name.startsWith('of a pair') || (!burn && s.name.includes('Eyelet')))) continue;
    note(dive.ended && heat > 0.9 && spins < 1.6 && slowest * s.radius > Math.min(90, 0.2 * s.radius), `in ${burn ? 'on the burn' : 'at a cruise'}, never under ${(slowest * s.radius).toFixed(0)} km/s, ${v.toFixed(0)} at the end, heat ${heat.toFixed(2)} at the border, the nose turns by ${(spins * 57.3).toFixed(0)}° a second at most`);
  }
  // past it, aimed so many radii beside its middle: from which on one gets by with no hand on it
  const by = [];
  for (const miss of [1.4, 1.8, 2.2, 2.6]) {
    const g = put(s, 6, u, unit(add(u.map((c) => -c), side, miss / 6))), from = g.debug().nose;
    const o = fly(g, 90, (g) => [0, 0, far(g, s) > 2.4 || dot(g.debug().nose, sub(g.debug().p, now(g, s)?.at ?? s.at)) > 0], past());
    by.push(`${miss}: ${o.ended ? 'ends' : `by at ${o.low.toFixed(2)}, bent ${((Math.acos(Math.min(1, dot(from, g.debug().nose))) * 180) / Math.PI).toFixed(0)}°`}`);
    if (miss === 2.6) ok &&= !o.ended;
  }
  said.push(by.join(', '));
  // who comes in and turns away, or slows down, once the heat is half there still gets out
  for (const burn of [true, false]) for (const how of ['on the burn, turned away', 'slowed']) {
    let hot = false;
    const o = fly(put(s, 5, u, u.map((c) => -c)), 60, (g) => { hot ||= g.debug().heat >= 0.5; return hot ? HANDS[how](g, s) : at(burn)(g, s); }, (d, r) => !hot || (r < REACH + 0.1 && !(d.stands && d.speed > 0 && r > 1.4 && (still_ += DT) > 6)));
    if (hot && !(s.name.startsWith('of a pair') || s.name === 'a pulsar')) note(!o.ended, `in ${burn ? 'on the burn' : 'at a cruise'}, ${how} at half heat it lives, down to ${o.low.toFixed(2)}`);
    still_ = 0;
  }
  // every flight that is kept on the way in can still be saved by whoever takes it up
  const which_ = [];
  let kept = 0, lost = 0;
  for (const [r0, nose, burn] of [[3.2, u.map((c) => -c), true], [3.2, u.map((c) => -c), false], [2.4, unit(add(u.map((c) => -c), side, 0.7)), true]]) {
    const g = put(s, r0, u, nose);
    for (let i = 0; i < 1500 && !g.debug().dark; i++) {
      g.frame(DT, 0, 0, burn);
      if (i % 20) continue;
      const bytes = g.putDown();
      if (!bytes) continue;
      const again = new Game(DAY);
      if (!again.takeUp(bytes, true)) { lost++; continue; }
      kept++;
      const r_ = far(again, s), v_ = again.debug().speed / s.radius;
      // (a third of a second goes by before there is a hand on it)
      for (let k = 0; k < 20; k++) again.frame(DT, 0, 0, false);
      if (fly(again, 14, HANDS['on the burn, turned away'], (d, r) => r < REACH + 0.1).ended) { lost++; which_.push(`at ${r_.toFixed(2)} with ${v_.toFixed(2)} a second`); }
      e.eph_free(again.h);
    }
  }
  note(kept > 5 && !lost, `${kept} kept on the way in, ${lost} of them lost${lost ? `: ${which_.join(', ')}` : ''}`);
  say(ok, `${s.name} (${s.radius.toFixed(0)} km): ${said.join('; ')}`);
}

if (part === 'room') {
  // over many sectors and some days: how near the ground of anything comes to a star, in the star's radii
  const least = new Map(), many = { stars: 0, things: 0, days: 0, moons: 0, near: 0 };
  for (const day of ['20261127', '20261231', '20270103', '20270205', 'khevel']) {
    const g = new Game(day), done = new Set();
    many.days++;
    for (let x = -8; x <= 8; x += 4) for (let y = -4; y <= 4; y += 4) for (let z = -8; z <= 8; z += 4) {
      g.start();
      e.eph_warp(g.h, (x + 0.5) * 12000, (y + 0.5) * 12000, (z + 0.5) * 12000, 0, 0, 0);
      g.frame(DT, 0, 0, false);
      const stars = g.stars(), things = g.text(2).filter((p) => p.solid && !stars.some((s) => len(sub(s.at, [p.x, p.y, p.z])) < 1));
      for (const s of stars) {
        const id = s.at.map((v) => v.toFixed(0)).join();
        if (done.has(id)) continue;
        done.add(id);
        many.stars++;
        for (const p of things) {
          if (p.name.endsWith(' BINARY')) continue;
          const r = (len(sub(s.at, [p.x, p.y, p.z])) - p.radius) / s.radius, what = s.radius === 800 && len(s.at) < 1 ? `home, ${p.name.replace(/^\S+-/, 'world ')}` : /·/.test(p.name) ? 'a moon beyond home' : /-\d+$/.test(p.name) ? 'a planet beyond home' : 'anything else solid';
          many.things++;
          if (r < (least.get(what) ?? Infinity)) least.set(what, r);
          if (what === 'a moon beyond home') { many.moons++; many.near += r < REACH; }
        }
      }
    }
    e.eph_free(g.h);
  }
  console.log(`     ${many.stars} stars of ${many.days} days, ${many.things} pairs; ${many.near} of ${many.moons} with a moon in reach; the nearest to one: ${[...least].sort((a, b) => a[1] - b[1]).slice(0, 7).map(([what, r]) => `${what} ${r.toFixed(2)}`).join(', ')}`);
  // (a moon has no ground to be on, and one in many thousands goes by a star of the next sector)
  const bad = [...least].filter(([what, r]) => r < REACH && what !== 'home, world 1' && what !== 'a moon beyond home');
  say(!bad.length && least.get('home, world 1') > 1.3, `nothing has its ground within a star's reach but the first world of home, and that is beyond the point of no return`);
  // that one: over its ground, on every side of it, the sun is not felt; who lets go there is not taken by it; and
  // who stops there stays as long as it does, and is on a circle round the sun once it has gone its way
  let least_ = Infinity, felt = 0, taken = [], hung = [], slow_ = 0;
  for (let bearing = 0; bearing < 360; bearing += 30) for (const high of [2, 30, 100, 320, 600]) {
    const g = new Game(DAY);
    g.start(0);
    const w = g.place(0, 99), sun = unit(w.foot.map((v) => -v)), other = unit(cross(sun, [0, 1, 0])), a = bearing / 57.29578;
    const way = add(sun.map((v) => v * Math.cos(a)), other, Math.sin(a)), at = add(w.foot, way, w.radius + high * w.scale), name = `${high} km up at ${bearing}°`;
    // (what is up there on the day side is before the sun and not over the ground)
    if (len(at) < 1.3 * 800) continue;
    const put = () => { e.eph_warp(g.h, ...at, ...add(at, cross(way, other), 50)); };
    put();
    for (let i = 0; i < 20; i++) g.frame(DT, 0, 0, false);
    const d = g.debug();
    if (high <= 100) { least_ = Math.min(least_, len(d.p) / 800); felt = Math.max(felt, d.heat, d.kept || !d.spared ? 1 : 0); }
    // (higher up on the day side it has flown off by itself, and is close before the sun)
    if (high <= 30) for (let i = 0; i < 1500; i++) { g.frame(DT, 0, 0, false); if (g.debug().dark) { taken.push(name); break; } }
    if (high >= 100 && bearing % 60 === 0) {
      g.start(0);
      put();
      for (let i = 0; i < 300; i++) g.frame(DT, 0, 0, false, { slow: true });
      // (it takes the world some minutes to leave it behind)
      for (let i = 0; i < 9000 && !g.debug().dark; i++) g.frame(1 / 20, 0, 0, false);
      const o = g.debug(), r = len(o.p) / 800, off = Math.min(...[0, 1].map((k) => { const q = g.place(k, 99); return len(sub(o.p, q.foot)) / q.radius - 1; }));
      slow_++;
      if (o.dark || (r < REACH - 0.05 && off > 1.7 && o.speed < 50) || (r > 1.35 && !o.spared)) hung.push(`${name}, then ${r.toFixed(2)} radii out, ${off.toFixed(1)} from a world, at ${o.speed.toFixed(0)} km/s${o.dark ? ', burned' : ''}${o.spared ? '' : ', not kept'}`);
    }
    e.eph_free(g.h);
  }
  say(!felt && least_ < 1.4, `up to 100 km over that one, on all sides of it, the sun is not felt and the flight is kept, as near as ${least_.toFixed(2)} radii`);
  say(!taken.length, `who lets go there is not taken by the sun${taken.length ? `, but ${taken.join('; ')}` : ''}`);
  say(!hung.length && slow_ > 6, `who stops there is on a circle or beside it seven minutes later, ${slow_} times${hung.length ? `, but ${hung.join('; ')}` : ''}`);
}
if (part === 'pairs') {
  // between the two of a close pair both have the ship: it is carried evenly, and not from the one to the other and back
  const g = new Game(DAY);
  let close = 0, worst = 0, where = '';
  for (let x = -9; x <= 9; x++) for (let y = -5; y <= 5; y++) for (let z = -9; z <= 9; z++) {
    if (Math.max(Math.abs(x), Math.abs(y), Math.abs(z)) < 3) continue;
    const [p] = JSON.parse(string((o, n) => e.eph_cell(seedOf(DAY), x, y, z, o, n))).pois, mid = [p.x, p.y, p.z];
    if (!p.name.endsWith(' BINARY')) continue;
    g.start();
    e.eph_warp(g.h, p.x, p.y + 30, p.z, p.x + 1, p.y + 30, p.z + 9);
    g.frame(DT, 0, 0, false);
    const two = g.stars().filter((s) => len(sub(s.at, mid)) < 700);
    if (two.length < 2 || len(sub(two[0].at, two[1].at)) > REACH * (two[0].radius + two[1].radius)) continue;
    close++;
    let was = g.debug().p, went = null;
    for (let i = 0; i < 240; i++) {
      g.frame(DT, 0, 0, false);
      const d = g.debug(), way = sub(d.p, was).map((v) => v / DT);
      if (d.dark) break;
      if (went && len(sub(way, went)) > worst) { worst = len(sub(way, went)); where = p.name; }
      went = way;
      was = d.p;
    }
  }
  say(close > 20 && worst < 200, `in the middle of ${close} close pairs the way of a ship changes by ${worst.toFixed(0)} km/s in a frame at most (${where})`);
}
if (!part) {
  const todo = PARTS.filter((name) => !args.length || args.some((arg) => name === arg || name.startsWith(`${arg}:`)));
  if (!todo.length) say(false, `no part ${args}: ${PARTS}`);
  const self = fileURLToPath(import.meta.url), run = (name) => new Promise((done) => {
    const child = spawn(process.execPath, [self, '--part', name], { stdio: ['ignore', 'pipe', 'inherit'] });
    let out = '';
    child.stdout.on('data', (d) => { out += d; });
    child.on('close', (code) => { process.stdout.write(out); if (code) say(false, `stars ${name}`); done(); });
  });
  await Promise.all(Array.from({ length: Number(process.env.JOBS ?? 2) }, async () => { for (let name; (name = todo.shift());) await run(name); }));
}
finish();
