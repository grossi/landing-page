// Plays the survey the way a player who has read every note would, through the
// same stick and burn, and checks that a loop can chart the system: the comet,
// the fall through the Eyelet and back, the bell in its hours, and the light
// behind its gate, by the rule of the world it is on. In four minutes.
//   node checks/pilot.mjs [day ...]        says what it does
//   node checks/pilot.mjs --month 202702   every day of a month, in short
import { Game } from './core.mjs';
import { DT, add, belled, cross, dot, leave, len, sub, through, toward, unit } from './gates.mjs';

const NAMES = ['relay', 'wreck', 'bell', 'passenger', 'light'];
const RELAY = 0, WRECK = 1, BELL = 2, PASSENGER = 3, LIGHT = 4;
/** Seconds to allow for the fall and back, and for getting to the bell from anywhere. */
const FALL = 58, LEAVE = 24;
/** Km the ship takes to come down to 150 km/s: `Brake.room` in src/flight.blood, off the burn. */
const coast = (v) => Math.max(0, (v * v - 150 ** 2) / 2000 + (v - 150) / 1.6);

/** One loop. Returns what was logged, and when. */
export function fly(g, say = () => {}) {
  g.start(0);
  const logged = [], seen = new Set(), inputs = [];
  let way = null, tried = false, out = null, held = 0, aside = 0, hand = 1;
  for (let i = 0; i < 240 * 60; i++) {
    const d = g.debug(), ship = d.p, away = d.finds.map((f) => len(sub([f.x, f.y, f.z], ship)));
    if (d.timeLeft <= 0) break;
    const t = 240 - d.timeLeft, there = d.side === 0, left = (k) => !seen.has(k);
    const at = (k) => ({ k, at: [d.finds[k].x, d.finds[k].y, d.finds[k].z], d: away[k] }), hole = { at: d.mouth, hole: true, d: len(sub(d.mouth, ship)) };
    // which find next: on this side of the hole first, and what is about to close
    const bellSoon = left(BELL) && t > d.bell - LEAVE && t < d.bellEnds - 4;
    // a gate half passed is not left for a bell that will still ring a while
    const inside = way && left(LIGHT) && away[LIGHT] < 90 && t < d.bellEnds - 38;
    const lightOpens = d.gate[0] - 12, lightCan = left(LIGHT) && t > lightOpens && t < d.gate[1];
    let goal = null;
    if (there) goal = left(WRECK) && away[WRECK] < 1e6 ? at(WRECK) : hole;
    else if (left(RELAY)) goal = at(RELAY);
    else if (left(PASSENGER) && t < 60) goal = at(PASSENGER);
    else if (bellSoon && !inside) goal = at(BELL);
    else if (left(WRECK) && t < 190 && (!left(BELL) || t < d.bell - FALL || t > d.bellEnds)) goal = hole;
    else if (lightCan) goal = at(LIGHT);
    else if (left(PASSENGER)) goal = at(PASSENGER);
    else if (left(BELL) && t < d.bellEnds) goal = at(BELL);
    else if (left(LIGHT)) goal = at(LIGHT);
    let x = 0, y = 0, burn = false, act = 0;
    const name = !goal ? 'nothing' : goal.hole ? 'the Eyelet' : NAMES[goal.k];
    const gate = goal?.k === LIGHT ? g.place(...d.light) : null;
    const solids = g.solids(), over = (p) => ([px, py, pz, r]) => len(sub(p, [px, py, pz])) - r;
    /** The one a point is on, or nearest to. */
    const under = (p) => { const f = over(p); return solids.reduce((a, b) => (f(b) < f(a) ? b : a)); };
    const own = goal ? under(goal.at) : null;
    if (goal?.k !== LIGHT) way = null;
    if ((d.sunk || belled(g, d)) && d.planet >= 0 && !(gate && goal.d < 90 * gate.scale)) {
      out ??= leave(g, d.planet);
      ({ x, y, burn } = out(d));
    } else if (gate && goal.d < 90 * gate.scale) {
      out = null;
      way ??= through(g, ...d.light, tried);
      tried = true;
      ({ x, y, burn, act } = way(d));
    } else if (goal && d.side !== 2) {
      out = null;
      let aim = goal.at;
      const range = goal.d, heading = unit(sub(aim, ship));
      // round anything solid in the way, unless it is what we are going to: well round, for one of them burns
      let worst = Infinity;
      for (const body of solids) {
        const [px, py, pz, r] = body, p = [px, py, pz], along = dot(sub(p, ship), heading);
        if ((body === own && over(goal.at)(own) < r * 0.25) || along <= 0 || along >= range || along > worst) continue;
        const miss = sub(add(ship, heading, along), p);
        if (len(miss) > r * 1.5 + 60) continue;
        worst = along;
        aim = add(p, unit(len(miss) > 1 ? miss : cross(heading, [0.3, 1, 0.2])), r * 1.8 + 120);
      }
      // round the world it stands on, not through it: up and along, as the bracket leads
      if (goal.k === BELL || goal.k === LIGHT) {
        const body = { p: own.slice(0, 3), r: own[3] };
        // along the arc between here and there, coming down as it shortens
        const a = unit(sub(ship, body.p)), b = unit(sub(goal.at, body.p)), turn = Math.acos(Math.max(-1, Math.min(1, dot(a, b)))), height = len(sub(ship, body.p)) - body.r;
        if (turn > 0.1 && height < body.r * 3) {
          const step = Math.min(turn, 0.55), w = [Math.sin(turn - step) / Math.sin(turn), Math.sin(step) / Math.sin(turn)];
          aim = add(body.p, unit(a.map((v, i) => v * w[0] + b[i] * w[1])), body.r + 12 + (turn - 0.1) * body.r * 0.5);
        }
      }
      // off the ground of anything else first: straight up is the quickest way out
      const low = under(ship), up = sub(ship, low.slice(0, 3));
      if (len(up) - low[3] < low[3] * 0.35 && low !== own) {
        let out = add(unit(up), heading, 0.35);
        // (the first world is so near the sun that straight up by day is into it)
        for (const body of solids) if (body !== low && over(ship)(body) < body[3] * 0.75) { const to = unit(sub(body.slice(0, 3), ship)); out = add(out, to, -Math.max(0, dot(out, to)) - 0.15); }
        aim = add(ship, unit(out), 100);
      }
      // brought up against something: off to one side for a while, then the other
      held = d.altitude < 1e8 && !d.hover && d.speed < 1 ? held + DT : 0;
      if (held > 1) { aside = 1.8; held = 0; hand = -hand; }
      aside -= DT;
      if (aside > 0) aim = add(ship, add(cross(d.nose, unit(up)), unit(up), 0.3), 100 * hand);
      const s = toward(d, aim), keep = goal.k === PASSENGER ? 400 : 0;
      const stop = coast(d.speed) + keep;
      ({ x, y } = s);
      burn = s.off < 0.3 && d.scanId !== goal.k && (goal.hole || goal.k === BELL || goal.k === LIGHT || range > stop);
      if (goal.k === PASSENGER && d.scanId === PASSENGER) burn = d.speed < d.bodySpeed;
      // the bell carries: hold still when near enough to hear it, before it rings too
      if (goal.k === BELL && range < 10 * g.place(...d.bellAt).scale) { [x, y, burn] = [0, 0, false]; if (!d.hover) act = 2; }
    }
    if (d.hover && (burn || x || y) && !act) act = 2;
    if (act) g.act(act);
    g.frame(DT, x, y, burn);
    inputs.push([x, y, burn ? 1 : 0, act]);
    const after = g.debug();
    if (after.logged > logged.length) {
      const k = NAMES.findIndex((_, n) => !seen.has(n) && away[n] < 1200 && n === (d.scanId >= 0 ? d.scanId : n));
      seen.add(k);
      logged.push([NAMES[k], (240 - after.timeLeft).toFixed(0)]);
      say(`${NAMES[k]} at ${logged.at(-1)[1]} s${k === LIGHT ? `, ${where(g, d.light)}` : k === BELL ? `, ${where(g, d.bellAt)}` : ''}`);
      if (logged.length === 5) break;
    }
    if (i % 600 === 0) say(`  ${t.toFixed(0)} s: ${name}, ${goal ? goal.d.toFixed(0) : '-'} km, ${d.speed.toFixed(0)} km/s, altitude ${d.altitude > 1e8 ? '-' : d.altitude.toFixed(1)}  ${g.text(0).ping}`);
  }
  logged.inputs = inputs;
  return logged;
}
const where = (g, [world, place]) => { const w = g.text(2).worlds[world]; return `${w.stops[place].name}, ${w.route}`; };

if (import.meta.url === `file://${process.argv[1]}`) {
  const given = process.argv.slice(2), month = given[0] === '--month' ? given[1] : null;
  const days = month ? Array.from({ length: new Date(Date.UTC(+month.slice(0, 4), +month.slice(4), 0)).getUTCDate() }, (_, i) => month + String(i + 1).padStart(2, '0')) : given;
  let bad = 0;
  for (const day of days.length ? days : ['20261127', '20261230', '20270101', '20270214', 'khevel']) {
    const g = new Game(day);
    g.frame(DT, 0, 0, false);
    const got = fly(g, given.length && !month ? console.log : undefined), d = g.debug();
    if (got.length < 5) bad++;
    console.log(`${got.length === 5 ? 'ok  ' : 'FAIL'} ${day}: ${got.map(([n, t]) => `${n} ${t}s`).join(', ')}; the bell at ${where(g, d.bellAt)}, from ${d.bell.toFixed(0)}; the light at ${where(g, d.light)}`);
  }
  if (month) console.log(`${days.length - bad} of ${days.length} days charted in one loop`);
  process.exit(bad ? 1 : 0);
}
