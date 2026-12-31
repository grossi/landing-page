// What the planets look like before they are flown over: which part of which one
// is sampled next, off this thread. Two sorts of picture come of it. A skin is a
// planet whole, coarse at first and then fine. And of the planet at hand there are
// finer pictures round the ship, a block at a time: see near.js.
import { BLOCK, MIPS } from './near.js';

const COARSE = 128, FACES = [0, 1, 2, 3, 4, 5];
const FADE = 0.5; // seconds for a finer picture to come in over the last

/** How many workers may fail before no more are tried. */
const FAILURES = 6;

/** `module` is the game's, for the workers; `planets()` lists those in range, largest first;
 *  `renderer()` takes the pictures; `failed()` is told if the workers cannot be had. */
export function createSkins({ module, planets, renderer, small, flying, failed }) {
  const FINE = small ? 256 : 512;
  // by a planet's tag, how fine a skin has been asked for, and how fine one is there
  const asked = new Map(), there = new Map();
  const queue = [], workers = [], back = [];
  let first = null;
  const now = () => performance.now() / 1000;

  /** Asks for a planet whole, a face to a job, or all of it if it is coarse. */
  function whole(planet, size) {
    asked.set(planet.tag, size);
    let left = 6;
    for (const face of FACES) queue.push({ planet, face, whole: true, blocks: [{ s: 0, t: 0 }], half: 1, size, mips: 1, done([[a, b]]) {
      if (asked.get(planet.tag) !== size) return;
      renderer().skinFace(planet.tag, size, face, a, b);
      if (--left) return;
      renderer().skinDone(planet.tag, now());
      there.set(planet.tag, size);
    } });
  }
  /** Fills the queue with what is wanted most, if it is empty. */
  function plan() {
    if (queue.length) return;
    const all = [...planets()], here = new Set(all.map((p) => p.tag));
    for (const tag of asked.keys()) if (!here.has(tag)) { asked.delete(tag); there.delete(tag); renderer().dropSkin(tag); }
    if (first) all.sort((p, q) => (q.home && first.includes(q.kind)) - (p.home && first.includes(p.kind)));
    // every home world gets a coarse one; a stranger, once it is worth it
    for (const p of all) if (!asked.has(p.tag) && (p.home || p.pixels > 40)) return whole(p, COARSE);
    const next = all.find((p) => there.get(p.tag) === COARSE && asked.get(p.tag) === COARSE && (p.home || p.pixels > 90));
    // then what is near on the one at hand, and the rest are made fine. The title has
    // time to make them all fine first
    // (this may be asked between two frames, when the world of the last one is gone)
    const hand = at && (flying() || !next) ? all.find((p) => p.tag === at.tag) : null, job = hand ? renderer().near.next() : null;
    if (job) return void queue.push({ planet: hand, face: job.face, blocks: job.blocks, half: job.half, size: BLOCK, mips: MIPS, done(made) {
      // (each is asked about again: the ship may have gone on)
      job.blocks.forEach((b, i) => { if (renderer().near.wants(job, b)) { renderer().nearBlock(b, ...made[i]); renderer().near.took(job, b); } });
    } });
    if (next) whole(next, FINE);
  }
  /** For every frame. What has come back is handed on a piece at a time, or the
   *  frame it all came in would be late; and not while the GPU is stuck. */
  function turn() {
    const all = planets();
    at = all.reduce((a, b) => (a && a.pixels > b.pixels ? a : b), null);
    if (at && !(at.pixels > 150 && there.has(at.tag))) at = null;
    renderer().near.turn(at, now());
    // (a face of a skin is as much as many blocks)
    for (let left = 5; left > 0 && back.length && renderer().open;) { const it = back.shift(); it.hand(); left -= it.much; }
    order();
  }
  let at = null;
  function order() {
    // (no use in getting far ahead of what is handed on)
    if (back.length > 6) return;
    for (const w of workers) {
      if (!w.idle) continue;
      plan();
      // in flight one is always at hand for the ground there
      if (queue[0]?.whole && flying() && workers.filter((v) => v.job?.whole).length >= Math.max(1, workers.length - 1)) return;
      const job = queue.shift();
      if (!job) return;
      w.idle = false;
      w.job = job;
      const { done, ...order } = job;
      w.postMessage(order);
    }
  }
  let failures = 0;
  function hire() {
    const w = new Worker(new URL('./baker.js', import.meta.url), { type: 'module' });
    // one that fails goes, and the next one gets what it was at
    w.onerror = w.onmessageerror = () => {
      w.terminate();
      workers.splice(workers.indexOf(w), 1);
      if (w.job) queue.unshift(w.job);
      if (++failures > FAILURES) failed();
      else setTimeout(hire, 500 * failures);
    };
    w.onmessage = ({ data }) => {
      const job = w.job;
      w.idle = true;
      w.job = null;
      // (models are handed on by whoever asked: kits.js)
      if (job?.kit) job.done(data.meshes);
      else if (job) back.push({ much: job.whole ? 5 : 1, hand: () => job.done(data.made) });
      order();
    };
    w.postMessage({ module });
    workers.push(w);
  }
  for (let n = Math.max(1, Math.min(3, (navigator.hardwareConcurrency || 4) - 2)); n > 0; n--) hire();
  return {
    turn,
    /** Has a worker make some models, before all that waits. */
    kit(kind, part, done) { queue.unshift({ kit: [kind, part], done }); order(); },
    /** These worlds before all others: the one that a flight goes on over. */
    hurry(kinds) { first = kinds; order(); },
    /** The pictures are gone, and so is who took them. */
    again() { asked.clear(); there.clear(); queue.length = back.length = 0; for (const w of workers) w.job = null; order(); },
    /** True once these worlds, or all, are as fine as they get. */
    fine: (kinds) => planets().every((p) => !p.home || (kinds && !kinds.includes(p.kind)) || there.get(p.tag) === FINE),
    has: (tag) => there.get(tag) === FINE,
    /** True once the ground at hand is as sharp as it gets from here, and has come in. */
    sharp() {
      turn();
      const near = planets()[0];
      return !near || near.pixels <= 150 || !flying() || (at !== null && renderer().near.whole);
    },
  };
}
export { FADE };
