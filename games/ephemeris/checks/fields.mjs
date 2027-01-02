// Fields of rock out in space come and go a grain at a time (src/space.blood, src/deep.blood), without a browser:
//   node checks/fields.mjs [--day D]
// The ship goes slowly over the borders of cells where a field is let go, and over the distance from a field at which its fine rocks give way to the
// plain ones, both ways. From one frame to the next no more than a little of any rock that is in the picture, and over two pixels large, may be gone, or
// have come. And of a sector without planet or star there is its far dot, or what is in it, or some of both: never nothing.
import { finish, option, say } from '../tools/common.mjs';
import { HEAD, MESH, PROGRAM, STRIDE } from '../web/layout.js';
import { Game, e, seedOf, string } from './core.mjs';

const DAY = option('--day', '20270102'), SECTOR = 12000, STEP = 25, len = (v) => Math.hypot(...v), LIST = 16;
const TALL = 720 / (2 * Math.tan(0.5)); // (pixels to a radian, about: what is counted is what is over two)

/** All rocks of fields that are drawn now: how much of each is there, by its place in its list, and whether it is in the picture, within 45 degrees of where the ship looks. */
function rocks(g, lists) {
  const d = g.list(), out = new Map(), nose = g.debug().nose;
  for (let at = 0; at < g.draws * STRIDE; at += STRIDE) {
    if (d[at] !== PROGRAM.ROCK || !(d[at + HEAD.list] > 0)) continue;
    const id = d[at + HEAD.list], l = lists.get(id); if (!l) continue;
    const m = d.slice(at + HEAD.model, at + HEAD.model + 16), a = Math.min(1, Math.max(0, d[at + HEAD.alpha]));
    for (let i = 0; i + LIST <= l.length; i += LIST) {
      const p = [0, 1, 2].map((k) => m[k] * l[i + 9] + m[4 + k] * l[i + 10] + m[8 + k] * l[i + 11] + m[12 + k]), r = Math.max(len(l.slice(i, i + 3)), len(l.slice(i + 3, i + 6)), len(l.slice(i + 6, i + 9))) * len(m.slice(0, 3));
      // (the same rock from near and from afar is one: by where it is)
      const name = [9, 10, 11].map((k) => l[i + k].toFixed(1)).join(), was = out.get(name);
      out.set(name, { px: (2 * r * TALL) / len(p), seen: p[0] * nose[0] + p[1] * nose[1] + p[2] * nose[2] > 0.707 * len(p), there: Math.max(a, was?.there ?? 0) });
    }
  }
  return out;
}

/** Goes from one place to another in steps, and counts what comes or goes by more than a fifth at a stroke: of how many that one can see then. */
function go(g, lists, from, way, n, look) {
  let last = null, seen = 0, worst = 0, of = 0;
  const there = (m) => [...m.values()].filter((v) => v.seen && v.px > 2 && v.there > 0.2).length;
  for (let i = 0; i <= n; i++) {
    const p = from.map((c, k) => c + way[k] * STEP * i); e.eph_warp(g.h, ...p, ...look); g.frame(i ? 1 / 60 : 2, 0, 0, false, { slow: true });
    const now = rocks(g, lists); seen = Math.max(seen, there(now));
    if (last && i > 1) { let gone = 0; for (const [k, v] of new Map([...last, ...now])) if (v.seen && v.px > 2 && Math.abs((now.get(k)?.there ?? 0) - (last.get(k)?.there ?? 0)) > 0.2) gone++; if (gone > worst) [worst, of] = [gone, Math.max(there(now), there(last))]; }
    last = now;
  }
  return { seen, worst, of };
}
/** How bright the far dot there is, and how much there is of what is drawn within 1,500 km of it. */
function signs(g, dots, at) {
  const P = g.debug().p, rel = at.map((c, i) => c - P[i]), d = g.list(); let dot = 0, much = 0;
  for (let i = 0; i + 4 <= dots.length; i += 4) if (len([0, 1, 2].map((k) => dots[i + k] - rel[k])) < 80) dot = Math.max(dot, dots[i + 3]);
  for (let k = 0; k < g.draws * STRIDE; k += STRIDE) if (len([0, 1, 2].map((i) => d[k + HEAD.place + i] - rel[i])) < 1500) much = Math.max(much, d[k + HEAD.alpha]);
  return { dot, much };
}

const g = new Game(DAY), lists = new Map(); let dots = []; g.start(-1);
g.on = { mesh: (id, stride, points) => { if (stride === LIST) lists.set(id, Float32Array.from(points)); if (id === MESH.DOTS) dots = Float32Array.from(points); } };
// every field round home: a cell's whole field is known by where its rocks are
const cells = []; for (let x = 3; x < 7; x++) for (let y = -2; y < 2; y++) for (let z = -2; z < 2; z++) cells.push([x, y, z]);
const none = { n: 0, seen: 0, worst: 0, of: 0 }, more = (a, b) => ({ n: a.n + 1, seen: Math.max(a.seen, b.seen), ...(b.worst > a.worst ? { worst: b.worst, of: b.of } : { worst: a.worst, of: a.of }) });
let borders = none, plain = none;
for (const c of cells) {
  if (borders.n >= 5 && plain.n >= 5) break;
  const mid = c.map((v) => (v + 0.5) * SECTOR); e.eph_warp(g.h, ...mid, ...mid.map((v) => v + 1)); g.frame(2, 0, 0, false, { slow: true });
  const here = g.text(2).filter((q) => q.x >= c[0] * SECTOR && q.x < (c[0] + 1) * SECTOR && q.y >= c[1] * SECTOR && q.y < (c[1] + 1) * SECTOR && q.z >= c[2] * SECTOR && q.z < (c[2] + 1) * SECTOR), field = here.find((q) => /CLUSTER/.test(q.name)); if (!field) continue;
  const at = [field.x, field.y, field.z];
  if (borders.n < 5) borders = more(borders, go(g, lists, [(c[0] + 2) * SECTOR - 20 * STEP - 3400, at[1], at[2]], [1, 0, 0], 180, at));
  if (plain.n < 5) plain = more(plain, go(g, lists, [at[0] + 3200, at[1], at[2]], [1, 0, 0], 170, at));
}
const tell = (b) => (b.worst ? `${b.worst} of the ${b.of} that are in the picture go or come at a stroke` : `of up to ${b.seen} in the picture none goes or comes at a stroke`);
say(borders.n === 5 && borders.seen > 5 && !borders.worst, `rocks over two pixels, ${borders.n} fields at the border where they are let go: ${tell(borders)}`);
say(plain.n === 5 && plain.seen > 5 && !plain.worst, `the same from ${3200} km off to ${3200 + 170 * STEP}: ${tell(plain)}`);
{ // (the dot, and what is there, from 12,300 km from the near side of a cell to 8,900)
  let asked = 0, bare = 0, least = 9, fast = 9, flown = 0, quick = 0; const names = [];
  for (const c of cells) {
    const told = JSON.parse(string((p, n) => e.eph_cell(seedOf(DAY), ...c, p, n))), [x, y, z, bright] = told.beacon ?? []; if (asked > 9 || !(bright < 1) || [0.85, 0.9, 0.95, 1].includes(bright)) continue;
    const row = []; for (let off = 12300; off > 8900; off -= 200) { e.eph_warp(g.h, (c[0] + 1) * SECTOR + off, y, z, x, y, z); for (let i = 0; i < 30; i++) g.frame(1 / 15, 0, 0, false, { slow: true }); row.push(signs(g, dots, [x, y, z])); }
    if (Math.max(...row.slice(0, 2).map((v) => v.dot)) < 0.1 || row.at(-1).much < 0.5) continue; // (of a planet or a star, or nothing that is drawn in one piece)
    asked++; const low = Math.min(...row.map((v) => v.dot / bright + v.much)); least = Math.min(least, low); if (low < 0.6) { bare++; names.push(told.name); }
    // and at full speed, where what is there comes late, for it takes its time as well
    const all = row.at(-1).much, from = (c[0] + 2) * SECTOR + 9000; e.eph_warp(g.h, from, y, z, x, y, z); let was = from, near = 9;
    for (let i = 0; i < 1500 && was > (c[0] + 1) * SECTOR + 2000; i++) { g.frame(1 / 60, 0, 0, true); const now = g.debug().p[0]; if (Math.abs(was - now) > 500) break; quick = Math.max(quick, (was - now) * 60); was = now; const v = signs(g, dots, [x, y, z]); near = Math.min(near, v.dot / bright + v.much / all); }
    flown++; fast = Math.min(fast, near);
  }
  say(asked > 5 && !bare, `${asked} sectors without planet or star on the way in: dot and what is there add up to ${least.toFixed(2)} at the least${bare ? `, and ${names.join(', ')} are not there for a while` : ''}`);
  say(flown > 5 && quick > 1000 && fast > 0.9, `the same on the burn, at up to ${quick.toFixed(0)} km/s: ${fast.toFixed(2)} at the least`);
}
finish();
