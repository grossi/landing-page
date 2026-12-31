// Nothing comes or goes at a stroke in the picture while the ship turns as fast as a hand can turn it. The list
// of a frame goes through the page's own `createLooks` (web/kits.js), which lets things in, with the
// models as large as they are. Over the seven worlds: beyond home hardly anything stands by itself.
//   node checks/turns.mjs [part of a name ...]
import { WORLDS, finish, picked, say } from '../tools/common.mjs';
import { createLooks } from '../web/kits.js';
import { HEAD, KIT, PLANET, PROGRAM, STRIDE } from '../web/layout.js';
import { read, sceneOf } from '../web/state.js';
import { Game, e, numbers } from './core.mjs';

const DT = 1 / 60, W = 1280, H = 720, day = '20261231';
/** How far each model of a kit reaches and how coarse it is, by its mesh. */
const sizes = new Map(), kits = new Set();
function measure(kit) {
  if (kits.has(kit)) return;
  kits.add(kit);
  for (let part = 0; part < 64; part++) {
    const made = e.eph_kit(kit, part);
    for (;;) {
      let more = 0;
      const [id, words, reach, cell] = numbers([], 4, (a, n, o, m) => { more = e.eph_kit_next(made, o, m); });
      if (!more) break;
      sizes.set(id, { born: 0, reach, cell });
      const at = e.blood_alloc(words * 4, 16) >>> 0;
      e.eph_kit_take(made, at, words);
      e.blood_free?.(at, words * 4, 16);
    }
    e.eph_kit_free(made);
  }
}
const meshes = { get: (id) => sizes.get(id) };

/** What stands in the picture by itself: which model, where in its world, how far from the eye, how much of it is there. */
function drawn({ list, count, hidden }, world) {
  const out = new Map();
  for (let i = 0; i < count; i++) {
    const at = i * STRIDE, mesh = list[at + HEAD.mesh];
    if (list[at] !== PROGRAM.SCENERY || list[at + HEAD.list] || mesh < KIT.FIRST || list[at + PLANET.swims] > 0.5) continue;
    const place = [0, 1, 2].map((k) => list[at + HEAD.place + k]), key = `${mesh - (mesh % 4)} ${place}`, old = out.get(key);
    // (two likenesses of one, the finer over the coarser, are as much of it as the larger share)
    const there = hidden[i] ? 0 : list[at + HEAD.alpha];
    out.set(key, { mesh: mesh - (mesh % 4), spot: place.map((v, k) => v - world[k]), place, there: Math.max(there, old?.there ?? 0), hidden: !!hidden[i], unit: list[at + PLANET.unit], reach: (sizes.get(mesh)?.reach ?? 1) * Math.hypot(...list.subarray(at + HEAD.model, at + HEAD.model + 3)) });
  }
  return [...out.values()];
}
/** Whether the middle of a thing was well inside the picture `then`. */
const inside = (spot, { world, s }) => {
  const p = spot.map((v, k) => v + world[k]), V = s.view, q = [0, 1, 2].map((i) => V[i] * p[0] + V[3 + i] * p[1] + V[6 + i] * p[2]), t = 0.95 * Math.tan((s.fov * Math.PI) / 360);
  return q[2] < 0 && Math.abs(q[1]) < -q[2] * t && Math.abs(q[0]) < (-q[2] * t * W) / H;
};

function turn(name, g, kit) {
  measure(kit);
  const looks = createLooks(meshes), faults = [];
  let last = null, before = [], came = 0, most = 0, turned = 0, nose = null;
  for (let i = 0; i < 900; i++) {
    // on a little and to a stop, where the mouse looks about; then round and round, faster and faster, and then to and fro
    const look = i < 240 ? [0, 0] : i < 600 ? [0.01 + ((i - 240) / 360) * 0.12, 0] : [Math.floor(i / 12) % 2 ? 0.12 : -0.12, 0.01 * Math.sin(i / 20)];
    const s = read(g.frame(DT, 0, 0, i < 60, { w: W, h: H, look, slow: i >= 60 && i < 240 })), l = g.list();
    const to = g.debug().nose;
    if (nose) turned = Math.max(turned, Math.acos(Math.min(1, to[0] * nose[0] + to[1] * nose[1] + to[2] * nose[2])) / DT);
    nose = to;
    let world = null;
    for (let at = 0; at < l.length && !world; at += STRIDE) if (l[at] === PROGRAM.GROUND && l[at + PLANET.tiled] > 0) world = Array.from(l.subarray(at + HEAD.place, at + HEAD.place + 3));
    if (!world) { last = null; continue; }
    const now = drawn(looks.unfold(l, g.draws, sceneOf(s, W, H, { ratio: 1, now: 9 + i * DT, frame: i }), H), world), then = { world, s };
    if (last && i > 60) for (const p of now) {
      if (p.there > 0) most++;
      const was = before.filter((k) => k.mesh === p.mesh).reduce((best, k) => { const off = Math.hypot(...k.spot.map((v, j) => v - p.spot[j])); return off < (best?.off ?? p.reach + 2 * p.unit) ? { k, off } : best; }, null)?.k;
      if (was?.hidden && !p.hidden && p.there > 0) came++;
      // by the clock no more than a sixteenth is let in from one picture to the next, and as it nears a little
      if (was && !was.hidden && p.there - was.there > 0.12) faults.push(`${p.mesh - KIT.FIRST} from ${was.there.toFixed(2)} to ${p.there.toFixed(2)} in picture ${i}`);
      if (!was && p.there > 0.12 && inside(p.spot, last)) faults.push(`${p.mesh - KIT.FIRST} is there at once in picture ${i}`);
    }
    before = now;
    last = then;
  }
  say(!faults.length && turned > 4 && came > 50, `${name}, ${turned.toFixed(1)} radians a second at most: ${(most / 840).toFixed(0)} things in a picture, ${came} times one came in at its edge${faults.length ? `; ${faults.length} at a stroke: ${faults.slice(0, 3).join(', ')}` : ''}`);
}

for (const [k, name] of WORLDS.entries()) if (picked(name)) { const g = new Game(day); g.start(k); turn(name, g, k); e.eph_free(g.h); }
finish();
