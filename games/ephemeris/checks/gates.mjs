// How to get past each world's gate: the rules of the seven worlds, as hands
// on the stick. It is the proof that a gate opens to whoever knows its world, and
// lets them out again, whether the tide comes in or goes out. (One that only the
// incoming tide opens is waited for.)
//   node checks/gates.mjs [part of world.place ...]             each gate, from several sides, at several tides
//   node checks/gates.mjs --without [part of world.place ...]   flown straight at, by somebody who knows nothing
import { finish, flag, picked, say } from '../tools/common.mjs';
import { Game } from './core.mjs';

export const DT = 1 / 60;
export const sub = (a, b) => a.map((v, i) => v - b[i]), add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k);
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = (a) => Math.hypot(...a), unit = (a) => a.map((v) => v / (len(a) || 1));
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const flat = (p) => Math.hypot(p[0], p[2]);

/** The stick that brings the nose onto a point, and how far off it is. */
export function toward(d, aim) {
  const v = unit(sub(aim, d.p)), right = cross(d.nose, d.crown);
  const sx = dot(v, right), sy = dot(v, d.crown), side = Math.hypot(sx, sy) || 1, off = Math.acos(Math.max(-1, Math.min(1, dot(v, d.nose))));
  return { x: (sx / side) * Math.min(1, off * 3.2), y: (sy / side) * Math.min(1, off * 3.2), off };
}
/** Slows down to a stop, and stays there. */
const still = (d) => ({ x: 0, y: 0, burn: false, slow: !d.stands });

/** The same hands, for a ship that was slowed and has waited long enough: at a stop it is first
 *  turned on the spot for a moment, as with the mouse, and then a touch of the burn takes it back up. */
function goOn() {
  let turned = 0;
  return (d, hands) => {
    if (!d.slowed || hands.slow || !(hands.x || hands.y)) { turned = 0; return hands; }
    turned += DT;
    if (d.stands && hands.off > 0.3 && turned < 0.8) return { x: 0, y: 0, burn: false, look: [0.03 * hands.x, -0.03 * hands.y] };
    return { ...hands, burn: true };
  };
}

/** True when a distance has not come down by a km for some seconds. */
export function stuck(seconds) {
  let best = Infinity, since = 0;
  return (far) => {
    since += DT;
    if (far < best - 1) { best = far; since = 0; }
    if (since < seconds) return false;
    [best, since] = [Infinity, 0];
    return true;
  };
}

/** The shadow of the Dial's spire points away from the sun: where it lies, on the sand. */
const SPIRE = [-0.325185521, 0.496491959, 0.804829244], NORTH = [0.18599575, 0.868041321, -0.460336666], EAST = [0.927178493, 0, 0.374619863];
/** Where the mountain over the Sand Clock is, km east and north of it. */
const CLOCK = [3.6, 51.8];
/** The Storm's funnels: where they stand, how wide, and which way each turns. */
const FUNNELS = [[[-0.545052, -0.140088, 0.826615], 3.2, 1], [[-0.484434, -0.152007, 0.86152], 2.6, 1], [[-0.480853, -0.075418, 0.873551], 2.3, -1], [[-0.597747, -0.085026, 0.797164], 6, -1]];

/** The middle of the shade, `on` km from the spire, `y` km over the datum; and which way it lies. */
function shadow(age) {
  const sun = -age * 0.0033, s = [Math.sin(sun), 0, Math.cos(sun)], a = Math.atan2(-dot(s, EAST), -dot(s, NORTH));
  return { a, at: (on, y) => { const b = on / 620, out = add(EAST.map((v) => v * Math.sin(a)), NORTH, Math.cos(a)); return add(SPIRE.map((v) => v * Math.cos(b)), out, Math.sin(b)).map((v) => v * (620 + y)); } };
}
/** Where a derrick's leg is not in the way, beside the bell in the Starwell: km from the middle, east and south. */
function beside(p) {
  const third = 2.0944, a = Math.atan2(p[2], p[0]), leg = 0.5 + Math.round((a - 0.5) / third) * third, side = Math.abs(a - leg) < 0.5 ? leg + (a < leg ? -0.5 : 0.5) : a;
  return [7.2 * Math.cos(side), 7.2 * Math.sin(side)];
}
/** Whether a ship is down the Starwell, where up is not always the way out. */
function belled(g, d) {
  if (d.planet !== 6) return false;
  const p = g.place(6, 2).local(d.p);
  return flat(p) < 9.6 && p[1] < -4;
}
/** Out from under a flood that is hard from above: up through the shade of the Dial, or just up. */
function leave(g, world) {
  let held = 0, aside = 0, hand = 1;
  // out of the bell as one came in: down, from under its lip, and up beside it
  if (world === 6) return (d) => {
    const place = g.place(6, 2), p = place.local(d.p), [x, z] = beside(p);
    const aim = flat(p) < 4.6 && p[1] > -18.4 ? [0, -24, 0] : p[1] < -17.8 && flat(p) < 6.2 ? [x, -20, z] : [x, 20, z];
    return { ...toward(d, place.world(aim)), burn: false };
  };
  return (d) => {
    const whole = g.place(world, 99), q = whole.local(d.p), up = unit(q);
    // by night all the sand is loose; and far from the spire the night is nearer than its shade
    const sun = [Math.sin(-d.age * 0.0033), 0, Math.cos(-d.age * 0.0033)], day = dot(up, sun), far = Math.acos(Math.min(1, dot(up, SPIRE))) * 620;
    if (world !== 1 || day < 0) return { ...toward(d, whole.world(up.map((v) => v * (len(q) + 50)))), burn: true };
    if (far > 120 && day * 620 < far) return { ...toward(d, whole.world(add(q, unit(add(sun, up, -day)), -40))), burn: true };
    // where the shade is nearest, but not under the packed mountain over the clock
    const s = shadow(d.age), clock = whole.local(g.place(1, 1).goal), gx = dot(clock, EAST), gz = dot(clock, NORTH);
    const mid = gx * Math.sin(s.a) + gz * Math.cos(s.a), off = gx * Math.cos(s.a) - gz * Math.sin(s.a), half = Math.sqrt(Math.max(0, 784 - off * off));
    let on = Math.max(28, Math.min(62, far));
    if (half && Math.abs(on - mid) < half) on = mid - half > 25 ? mid - half : Math.min(68, mid + half);
    const below = len(sub(up, unit(s.at(on, 0)))) * 620;
    held = d.speed / whole.scale < 1.2 ? held + DT : 0;
    if (held > 0.8) { aside = 1.6; held = 0; hand = -hand; }
    aside -= DT;
    const t = toward(d, aside > 0 ? add(d.p, add(cross(d.nose, unit(sub(d.p, whole.goal))), d.nose, -0.4), 100 * hand) : whole.world(s.at(on, below < 3 ? 40 : -7)));
    return { ...t, burn: t.off < 0.4 && below > 6 };
  };
}

/** Rides a funnel: with its spin, which lifts, or against it, which sinks. */
function funnel(k, want, after) {
  const [at, wide, spin] = FUNNELS[k];
  let line = null, riding = 0;
  return (d, whole, place) => {
    const base = at.map((v) => v * 830), q = whole.local(d.p), rel = sub(q, base), y = dot(rel, at), out = add(rel, at, -y), r = len(out), away = unit(out);
    // (thrown off, or out of the top)
    if (!d.trial && d.deep <= 0) riding = 0;
    if (riding || d.trial === want) {
      riding += DT;
      return after(d, whole, place, { away, riding, r });
    }
    // past one side of it, five km over the deck, with the wind there or against it
    if (r > wide * 2.4 || !line) {
      const left = unit(cross(at, away.map((v) => -v)));
      const by = add(add(base, at, 6), left, (want * spin > 0 ? -1 : 1) * wide * 0.92 * 1.12);
      line = add(by, unit(sub(by, q)), 60);
    }
    const s = toward(d, whole.world(line));
    return { ...s, burn: r > 30 && s.off < 0.3 };
  };
}

/** Holds a spire's note: round it, at its own speed, until the ice opens; then down. */
function note(foot, speed, far) {
  let open = false;
  return (d, whole, place) => {
    const p = place.local(d.p);
    open ||= d.trial === 1;
    if (open) {
      // over the lid, and then straight down through it
      const over = d.deep < 0.3 && flat(p) > 2.5;
      return { ...toward(d, over ? place.world([0, 3.5, 0]) : place.goal), burn: false };
    }
    const rel = [p[0] - foot[0], p[2] - foot[1]], r = Math.hypot(...rel), a = Math.atan2(rel[1], rel[0]) + 0.5;
    const s = toward(d, place.world(r > far * 2.2 ? [foot[0], 6, foot[1]] : [foot[0] + far * Math.cos(a), 4, foot[1] + far * Math.sin(a)]));
    return { ...s, burn: r > far * 2.2 ? s.off < 0.4 && r > 40 : d.speed / place.scale < speed };
  };
}

/** Every gate there is, by world and place. */
const GATES = {
  0.3: 'The High Rack', 1.1: 'Sand Clock', 1.4: 'The Mainspring', 2.4: 'The Fallow', 3.3: 'Three Hundred Lamps', 3.4: 'The Held Fleet',
  4.3: 'The Hanging Fleet', 4.4: 'The Still Room', 5.4: 'The Painted Sea', 6.2: 'Starwell',
};
/** Makes a pilot for each. */
const WAYS = {
  // over the pool, and stopped there until the toll
  '0.3': () => (d, whole, place) => {
    const p = place.local(d.p);
    if (flat(p) < 7 && p[1] < 9) return still(d);
    const s = toward(d, place.world(flat(p) > 45 ? [0, 22, 0] : [4, 4.5, 0]));
    return { ...s, burn: flat(p) > 30 && s.off < 0.4 };
  },
  ...Object.fromEntries([1, 4].map((i) => [`1.${i}`, () => {
    // the nearest of the shade, down into it, and under the sand to the goal
    let phase = 0, aside = 0, hand = 1;
    const halted = stuck(1.6);
    return (d, whole, place) => {
      const goal = whole.local(place.goal), q = whole.local(d.p), { a, at } = shadow(d.age), gx = dot(goal, EAST), gz = dot(goal, NORTH);
      const along = gx * Math.sin(a) + gz * Math.cos(a);
      // but not on the mountain over the clock, which packs its own sand
      const [cx, cz] = CLOCK, mid = cx * Math.sin(a) + cz * Math.cos(a), half = Math.sqrt(Math.max(0, 676 - (cx * Math.cos(a) - cz * Math.sin(a)) ** 2));
      let on = Math.max(30, Math.min(66, along));
      if (Math.abs(on - mid) < half) on = Math.max(25, mid - half);
      const shade = (y) => at(on, y);
      const k = Math.min(1, d.tide / 240), level = 3 - 6 * k * k * (3 - 2 * k), over = shade(level + 4), here = len(sub(unit(q), unit(over))) * 620;
      if (phase === 0 && here < 4 && d.altitude / whole.scale > 2) phase = 1;
      // past it, or skidding: up, and at it again
      if (phase === 1 && d.deep <= 0 && (here > 9 || d.trial === 1)) phase = 0;
      if (phase === 1 && d.deep > 1.5) phase = 2;
      if (phase === 2 && d.deep <= 0) phase = 0;
      // brought up against a wall down there: round it, on one hand and then the other
      aside -= DT;
      if (phase === 2 && aside <= 0 && halted(len(sub(goal, q)))) { aside = 2; hand = -hand; }
      const p = place.local(d.p), a2 = Math.atan2(p[2], p[0]) + 0.7 * hand, r = Math.max(14, flat(p) + 1);
      const aim = phase === 0 ? over : phase === 1 ? shade(-20) : aside > 0 ? whole.local(place.world([r * Math.cos(a2), p[1] + 1, r * Math.sin(a2)])) : goal, t = toward(d, whole.world(aim));
      return { ...t, burn: t.off < 0.4 && (phase === 0 ? here > 14 : phase === 2 && len(sub(goal, q)) > 18) };
    };
  }])),
  // seed from the ring of pods, a ring of trees round the hill, and in
  '2.4': () => {
    let phase = 0;
    const halted = stuck(3);
    return (d, whole, place) => {
      const p = place.local(d.p), r = flat(p), a = Math.atan2(p[2], p[0]);
      if (phase === 2 && r < 45 && halted(r)) phase = 0;
      if (d.trial === 1 && phase === 0) phase = 1;
      if (d.trial === 2) phase = 2;
      if (phase === 2) { const s = toward(d, place.goal); return { ...s, burn: s.off < 0.3 && r > 12 }; }
      if (r > 60) { const s = toward(d, place.world([30 * Math.cos(a), 12, 30 * Math.sin(a)])); return { ...s, burn: s.off < 0.4 }; }
      // the pods hang where the ring is to be sown: go along it, low
      // (low enough to sow, high enough to brush the next one)
      const next = a + 0.28, s = toward(d, place.world(phase ? [30 * Math.cos(next), (d.deep > 0 ? p[1] + d.deep : p[1] - d.altitude / place.scale) + 1.3, 30 * Math.sin(next)] : [30 * Math.cos(0.3), 0.4, 30 * Math.sin(0.3)]));
      return { ...s, burn: phase === 1 && s.off < 0.35 && d.age % 1 < 0.5 };
    };
  },
  '3.3': () => note([0, -20], 8, 9),
  '3.4': () => note([0, 20], 11, 12),
  // against the spin of the nearest funnel, and under the deck to the fleet
  '4.3': () => funnel(1, -1, (d, whole, place, { riding }) => (d.deep > 3 && (!d.trial || riding > 6) ? { ...toward(d, place.goal), burn: false } : { x: 0, y: 0, burn: false })),
  // with the spin of the great one, then in through the wall with a burn
  '4.4': () => {
    let eye = false;
    return funnel(3, 1, (d, whole, place, { away, riding }) => {
      if (d.trial === 2) eye = true;
      if (eye) return { ...toward(d, place.goal), burn: false };
      return { ...toward(d, add(d.p, sub(whole.world([0, 0, 0]), whole.world(away)), 100)), burn: riding > 0.3 };
    });
  },
  // still before the door, until the sea has taken it in
  '5.4': () => (d, whole, place) => {
    const p = place.local(d.p), wait = [0, 5, 22], far = len(sub(p, wait));
    if (far < 8 || (d.stands && flat(p) < 30)) return still(d);
    const s = toward(d, place.world(wait));
    return { ...s, burn: s.off < 0.4 && far > 25 };
  },
  // down the shaft beside the bell, clear of the derrick's legs, under its lip, and up into it
  '6.2': () => (d, whole, place) => {
    const p = place.local(d.p), r = flat(p), [x, z] = beside(p), gap = [x, 1.5, z];
    const over = Math.hypot(p[0] - gap[0], p[2] - gap[2]);
    // (come down on the bell's own crown or shoulder: off it first, and only then down)
    const on = p[1] > -17 && (r < 3.4 ? p[1] > -8.4 && p[1] < -4 : r < 5.8 && p[1] < -5);
    const aim = on ? place.world([gap[0], p[1] + 0.6, gap[2]]) : r < 3.4 && p[1] > -21 ? place.goal : p[1] < -18.4 ? place.world([0, -20.5, 0]) : place.world(over > 2 && p[1] > -5 ? gap : [gap[0], -22, gap[2]]);
    const s = toward(d, aim);
    return { ...s, burn: s.off < 0.4 && over > 25 && r > 25 };
  },
};

/** The way through a gate, one frame at a time: call it with what `debug` says. */
function through(g, world, place) {
  const way = WAYS[`${world}.${place}`](), on = goOn();
  return (d) => {
    const here = g.place(world, place);
    // there: stop
    if (len(sub(d.p, here.goal)) < here.reach * here.scale * 0.7) return still(d);
    const hands = way(d, g.place(world, 99), here);
    return d.stands ? on(d, hands) : hands;
  };
}

/** Nose on it, and burn. */
function straight(g, world, place) {
  return (d) => { const s = toward(d, g.place(world, place).goal); return { ...s, burn: s.off < 0.35 && d.age % 6 < 4 }; };
}

/** When to be at a gate, s into the flight, and from which side: at 240 s the tide turns, and at 480 again. */
const TRIES = [[20, 0.4], [110, 2.5], [170, 4.6], [290, 2.5], [400, 1.5]];

if (import.meta.url === `file://${process.argv[1]}`) {
  const without = flag('--without');
  for (const [gate, name] of Object.entries(GATES)) {
    if (!picked(gate)) continue;
    const [k, i] = gate.split('.').map(Number), took = [];
    let right = true;
    for (const [at, side] of TRIES) {
      const g = new Game('20261127');
      g.start(k);
      let d = g.debug();
      while (d.age < at) { for (let n = 0; n < 30; n++) g.frame(DT, 0, 0.3, false); d = g.debug(); }
      // from 60 km off, on one side or another
      const place = g.place(k, i), from = whole(g, k).local(place.world([60 * Math.cos(side), 14, 60 * Math.sin(side)])), u = unit(from);
      g.park(k, Math.asin(u[1]) * 57.29578, Math.atan2(u[0], u[2]) * 57.29578, 14, 0, 0);
      d = g.debug();
      // (one that the tide opens may first have to wait for the next)
      const opens = place.from > at ? place.from - at : at > 240 && place.from ? 480 + place.from - at : 0, way = without ? straight(g, k, i) : through(g, k, i);
      const step = ({ x, y, burn, slow, look }) => { g.frame(DT, x, y, burn, { slow, look }); d = g.debug(); };
      let near = Infinity, stay = 0, came = 0, out = 0;
      for (let n = 0; n < Math.max(80, opens + 40) * 60 && !came; n++) {
        step(way(d));
        if (process.env.V && n % 30 === 0) console.log(d.tide.toFixed(1), g.place(k, i).local(d.p).map((v) => v.toFixed(1)).join(' '), 'deep', d.deep.toFixed(1), 'v', d.speed.toFixed(1), 'trial', d.trial);
        const now = g.place(k, i), r = len(sub(d.p, now.goal)) / now.scale;
        near = Math.min(near, r);
        stay = r < now.reach ? stay + DT : 0;
        if (stay > 1.5) came = n * DT;
      }
      if (without) { right &&= !came; took.push(came ? `IN, ${came.toFixed(0)} s` : `${near.toFixed(1)} km off`); continue; }
      // and nobody is shut in
      const inside = () => d.sunk || belled(g, d), home = leave(g, k), on = goOn();
      while (came && inside() && out < 90) { step(on(d, home(d))); out += DT; }
      right &&= came > 0 && !inside() && !!Number(g.found()[k * 5 + i]);
      took.push(!came ? `NOT IN, ${near.toFixed(1)} km off` : inside() ? `${came.toFixed(0)} s, AND NOT OUT` : `${came.toFixed(0)} s${out > 1 ? `, out in ${out.toFixed(0)}` : ''}`);
    }
    say(right, `${gate} ${name}: at ${TRIES.map(([at]) => `${Math.floor(at / 60)}:${String(at % 60).padStart(2, '0')}`).join(', ')}: ${took.join(' | ')}`);
  }
  finish();
}
function whole(g, k) { return g.place(k, 99); }
