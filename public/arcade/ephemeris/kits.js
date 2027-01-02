// The models of the worlds: which are asked of the workers and when, and which likeness
// of each is drawn. The game only says what stands where (src/kit.blood). Every model
// comes in up to four finenesses, 0 the model itself. The coarsest of what stands at a
// world's places is made for all seven worlds behind the title and stays; the rest comes
// when its world is near enough to be more than a ball, and goes when it is far again.
//
// What is drawn goes by size on the screen alone. A likeness is good for as long as its
// coarseness is under a pixel; then the finer one is laid over it, a little more of it
// from each picture to the next, and only when all of that is there does the other go.
import { HEAD, KIT, PLANET, PROGRAM, STRIDE } from './layout.js';
import { apart, largest } from './vectors.js';

// (from FIRST_SORT on a kit is that of one sort of bare planet, of two that meet, or of one with its second family of things: `kit_of` in src/kit.blood)
export const KINDS = 48;
const PLACES = 7, BARE = 7, GIANT = 8, FIRST_SORT = 9, OWN = 9, LIKE_FROM = 124; // (OWN: the part that only the likes of a home world have, and LIKE_FROM the first of the movers in it, as in src/worlds/9_likes.blood)
const NEAR = 55, FAR = 28; // pixels of a world's radius from which its models are had, and let go
const EASE = 0.45; // seconds for what came late, or stands there all at once, to come in
const COARSE = 1.1; // pixels of coarseness from which the finer likeness begins to come, and by twice that is there
const MOST = 1.2e6; // bytes handed to the GPU in a frame
const PATIENCE = 0.25; // seconds a start waits for the models of its world: what is later than that eases in
const { GROUND, SCENERY, EFFECT } = PROGRAM;
// of what grows, 1 is the coarsest of all, a speck of a few faces (src/kit.blood): what will do for each, the best first
const FINER = [[0], [1, 3, 2, 0], [2, 0], [3, 2, 0]], FINER_BUILT = [[0], [1, 0], [2, 1, 0], [3, 2, 1, 0]];

export const isKit = (id) => id >= KIT.FIRST;
const kindOf = (id) => Math.floor((id - KIT.FIRST) / KIT.ROOM);
/** What stands at a place: the coarsest of that is kept for good. */
const isPlace = (part) => part >= 2 && part !== OWN;
/** 0 what grows, 1 what moves, from 2 on the places. */
const partOf = (id) => { const at = (id - KIT.FIRST) % KIT.ROOM; return at < 512 ? 0 : at < 1024 ? 1 : 2 + Math.floor((at - 1024) / 4); };
/** Whether it is one of the large things that stand on the likes of a home world. */
const isLike = (id) => kindOf(id) < 7 && partOf(id) === 1 && (id - KIT.FIRST) % KIT.ROOM - 512 >= 4 * LIKE_FROM;
// (what stands where a flight begins comes first)
const partsOf = (kind) => (kind < 7 ? [2, 0, 1].concat(Array.from({ length: PLACES - 1 }, (_, i) => i + 3)) : kind >= FIRST_SORT || kind === GIANT ? [0] : []);

/** `ask(kind, part, done)` has a worker make one part of a kit; `renderer()` takes the meshes. */
export function createKits({ ask, renderer }) {
  // by kind of world: which parts are there in full, and which are asked for
  const all = Array.from({ length: KINDS }, () => ({ low: new Set(), full: new Set(), asked: new Set(), wanted: false }));
  const like = (p) => p.kit < 7 && !p.home;
  const back = []; // meshes made and not handed over yet
  let pinned = null, first = null, since = 0, clock = 0, sent = null;
  const lowest = (meshes) => { const best = new Map(); for (const m of meshes) { const base = m.id - (m.id % 4); if (!(best.get(base)?.id > m.id)) best.set(base, m); } return new Set(best.values()); };

  function want(kind, part, whole) {
    const k = all[kind], key = `${part} ${whole}`;
    if (k.asked.has(key)) return;
    k.asked.add(key);
    ask(kind, part, (meshes) => {
      if (!k.asked.has(key)) return; // it was let go meanwhile
      const low = lowest(meshes);
      for (const m of meshes) {
        // (once more is no use of what is there)
        const stays = isPlace(part) && low.has(m);
        if ((!whole && !stays) || (stays && k.low.has(part))) continue;
        back.push({ ...m, kind, key });
      }
      back.push({ kind, key, end() { if (isPlace(part)) k.low.add(part); if (whole) k.full.add(part); } });
    });
  }
  function drop(kind) {
    const k = all[kind];
    k.wanted = false;
    k.full.clear();
    k.asked.clear();
    for (let i = back.length; i--;) if (back[i].kind === kind) back.splice(i, 1);
    if (sent?.kind === kind) { renderer().kitDrop((id) => id === sent.id); sent = null; }
    renderer().kitDrop((id, coarsest) => kindOf(id) === kind && !(partOf(id) >= 2 && coarsest));
  }
  return {
    /** For every frame. `planets` are those in range, the largest on the screen first. */
    turn(planets, now) {
      clock = now;
      // (the world says that it is a bare planet, and which of their kits it has the planet at hand does)
      if (first === BARE) first = planets.find((p) => p.kind === BARE)?.kit ?? first;
      const seen = new Map();
      for (const p of planets) seen.set(p.kit, Math.max(seen.get(p.kit) ?? 0, p.pixels));
      for (let kind = 0; kind < KINDS; kind++) {
        const k = all[kind], px = seen.get(kind) ?? 0, must = pinned?.includes(kind) || first === kind;
        if (!k.wanted && (must || px > NEAR)) {
          k.wanted = true;
          // (each goes before all that was asked for earlier)
          for (const part of partsOf(kind).reverse()) want(kind, part, true);
        } else if (k.wanted && !must && px < FAR) drop(kind);
      }
      for (const p of planets) if (like(p) && all[p.kit].wanted) want(p.kit, OWN, true);
      // the coarsest of all the others, one part at a time
      if (!all.some((k) => [...k.asked].some((key) => key.endsWith('false') && !k.low.has(Number(key.split(' ')[0]))))) {
        search: for (let kind = 0; kind < 7; kind++) for (let part = 2; part < 2 + PLACES; part++) if (!all[kind].low.has(part) && !all[kind].asked.has(`${part} true`) && !all[kind].asked.has(`${part} false`)) { want(kind, part, false); break search; }
      }
      // a large one goes to the GPU a piece at a time, or the frame would be late
      // (unless nobody sees one, for the game waits for it)
      for (let left = first === null ? MOST : MOST * 8; left > 0 && back.length;) {
        const m = back[0];
        if (m.end) { m.end(); back.shift(); continue; }
        if (sent !== m) { sent = m; m.from = 0; }
        const some = Math.min(left, m.bytes.byteLength - m.from);
        renderer().kitMesh(m, m.from, some, now);
        m.from += some;
        left -= some;
        if (m.from >= m.bytes.byteLength) { back.shift(); sent = null; }
      }
    },
    /** This world's before all others: the ship is about to stand on it. */
    hurry(kind) { first = kind; since = performance.now() / 1000; },
    /** True while what stands where the ship was put is not there yet, but for no more than a moment. */
    get waits() {
      if (first === null) return false;
      if (clock - since < PATIENCE && partsOf(first).slice(0, 3).some((part) => !all[first].full.has(part))) return true;
      first = null;
      return false;
    },
    /** Has these kinds stay (all, or none for null), for whoever measures. */
    pin(kinds) { pinned = kinds; },
    has: (kinds) => kinds.every((kind) => partsOf(kind).every((part) => all[kind].full.has(part))),
    /** The same for all that one planet has. */
    hasAll: (p) => partsOf(p.kit).concat(like(p) ? [OWN] : []).every((part) => all[p.kit].full.has(part)),
    /** The GPU has lost them. */
    again() { for (const k of all) { k.low.clear(); k.full.clear(); k.asked.clear(); k.wanted = false; } back.length = 0; sent = null; },
  };
}

const smooth = (x, lo, hi) => { const t = Math.min(1, Math.max(0, (x - lo) / (hi - lo))); return t * t * (3 - 2 * t); };

/** Turns the game's list into what is drawn. `meshes` are the renderer's. */
export function createLooks(meshes) {
  // what stood on the list lately, by its mesh: where in its world, since when, and when last
  const known = new Map();
  let was = null, stood = null, began = 0, before = 0, last = 0, out = new Float32Array(0), hidden = new Uint8Array(0);
  /** How much of a thing is there: all of it, unless it was put on the list just now. If
   *  that was in place of another, `of` is that one's mesh: a world may have a model for
   *  afar and one for near by, and then the one is laid over the other. What is out of the
   *  picture (`unseen`) is there at once: who turns to it finds it standing. */
  function since(key, mesh, at, size, now, unseen) {
    let mine = known.get(key);
    if (!mine) known.set(key, (mine = []));
    let best = null, off = Infinity;
    for (const it of mine) {
      if (it.last === now && it.taken) continue;
      const far = apart(it.at, at);
      if (far < off) { off = far; best = it; }
    }
    if (!best || off > size) {
      let of = null;
      for (const all of known.values()) for (const it of all) if (it.last === before && !it.taken && isKit(it.mesh) && apart(it.at, at) < 0.02 * size) of = it.mesh;
      mine.push((best = { born: now - began < 0.3 ? -9 : now, mesh, of }));
    }
    Object.assign(best, { at, last: now, taken: true });
    if (unseen) best.born = -9;
    return { much: smooth(now - best.born, 0, EASE), of: best.of };
  }
  return {
    /** The list as it is to be drawn, how many, and which of them no eye would see. */
    unfold(d, count, s, high) {
      const now = s.now ?? 0, lens = (s.lens[1] * high) / 2, V = s.view, L = s.lens, M = HEAD.model, P = HEAD.place;
      if (out.length < (count * 2 + 8) * STRIDE) { out = new Float32Array((count * 2 + 160) * STRIDE); hidden = new Uint8Array(count * 2 + 160); }
      let world = null, n = 0;
      for (let i = 0; i < count && !world; i++) if (d[i * STRIDE] === GROUND && d[i * STRIDE + PLANET.tiled] > 0) world = d.subarray(i * STRIDE, i * STRIDE + STRIDE);
      if (now !== last) { before = last; last = now; }
      // on another world all is new, and so it is after a jump to another part of this one:
      // then nothing has come late
      const here = world ? world[PLANET.tag] : null, from = world ? [M, M + 4, M + 8].map((c) => world[P] * world[c] + world[P + 1] * world[c + 1] + world[P + 2] * world[c + 2]) : null;
      const jumped = from && stood && apart(from, stood) > 0.12 * world[PLANET.radius];
      stood = from;
      if (here !== was || jumped) { was = here; began = now; known.clear(); }
      for (const [key, mine] of known) { const left = mine.filter((it) => now - it.last < 3 && now >= it.last); for (const it of left) it.taken = false; if (left.length) known.set(key, left); else known.delete(key); }
      // which way the four sides of the view look, from the eye
      const sides = [[L[0], 0, L[2] + 1], [-L[0], 0, 1 - L[2]], [0, L[1], L[3] + 1], [0, -L[1], 1 - L[3]]].map((v) => { const k = Math.hypot(...v); return v.map((x) => x / k); });
      const outside = (x, y, z, reach) => {
        const v = [V[0] * x + V[3] * y + V[6] * z, V[1] * x + V[4] * y + V[7] * z, V[2] * x + V[5] * y + V[8] * z];
        return sides.some((w) => w[0] * v[0] + w[1] * v[1] + w[2] * v[2] > reach);
      };
      const put = (at, id, alpha, unseen) => {
        out.set(d.subarray(at, at + STRIDE), n * STRIDE);
        out[n * STRIDE + HEAD.mesh] = id;
        out[n * STRIDE + HEAD.alpha] = alpha;
        hidden[n++] = unseen;
      };
      for (let i = 0; i < count; i++) {
        const at = i * STRIDE, id = d[at], mesh = d[at + HEAD.mesh];
        if (n + 4 >= hidden.length) break;
        if (id !== SCENERY && id < EFFECT) { put(at, mesh, d[at + HEAD.alpha], 0); continue; }
        if (d[at + HEAD.list] > 0) {
          // what grows says itself how fine it is to be, but not every model has a likeness as coarse
          const l = (partOf(mesh) ? FINER_BUILT : FINER)[mesh % 4].find((l) => meshes.get(mesh - (mesh % 4) + l)?.born >= 0);
          if (l !== undefined) put(at, mesh - (mesh % 4) + l, d[at + HEAD.alpha] * smooth(now - meshes.get(mesh - (mesh % 4) + l).born, 0, EASE), 0);
          continue;
        }
        const [x, y, z] = d.subarray(at + P, at + P + 3), size = largest(d, at + M);
        const spot = world ? [x - world[P], y - world[P + 1], z - world[P + 2]] : [x, y, z], unit = d[at + PLANET.unit];
        /** One model, in the likeness, or the two, that will do for how large it is seen. */
        const lay = (mesh, share) => {
          const levels = isKit(mesh) ? [0, 1, 2, 3].map((l) => meshes.get(mesh + l)).map((m) => (m?.born >= 0 ? m : null)) : [], any = levels.find(Boolean);
          if (!any || share <= 0) return;
          const reach = any.reach * size, unseen = outside(x, y, z, reach) ? 1 : 0;
          // what is a pixel or two high is as good as not there
          const away = Math.max(Math.hypot(x, y, z) - reach, 0.05 * unit), px = (reach * lens) / away, alpha = d[at + HEAD.alpha] * share * smooth(px, 1.2, 3.5);
          if (alpha <= 0) return;
          // from the coarsest on: how much of the next finer one is over it
          let l = 3;
          while (l > 0 && !levels[l]) l--;
          for (;;) {
            let next = l - 1;
            while (next >= 0 && !levels[next]) next--;
            if (next < 0) return put(at, mesh + l, alpha, unseen);
            const rough = (levels[l].cell * size * lens) / away, much = Math.min(smooth(rough, COARSE, COARSE * 2), smooth(now - levels[next].born, 0, EASE));
            if (much <= 0) return put(at, mesh + l, alpha, unseen);
            if (much < 1) {
              put(at, mesh + l, alpha * Math.min(1, 2 - 2 * much), unseen);
              return put(at, mesh + next, alpha * Math.min(1, 2 * much), unseen);
            }
            l = next;
          }
        };
        const reach = ([0, 1, 2, 3].map((l) => meshes.get(mesh + l)).find((m) => m?.born >= 0)?.reach ?? 1) * size;
        // What stands along a long thing of a bare planet (`stands_where` in src/scatter.blood) is known by its place alone: the next of its kind is nearer
        // than one of them reaches, and would be taken for it. And it comes in by how far off it is, over what is seen of it from afar, which goes soon
        // after: on the burn it would have holes for some frames if it had to come in by time as well
        const stands = isKit(mesh) && d[at + PLANET.params + 2] === 1, along = stands && kindOf(mesh) >= FIRST_SORT, itself = along && d[at + HEAD.alpha] < 0.999;
        // (two of a kind of what stands on the likes of a home world, or of the pillars under the clouds of a giant, may be as near to each other. Those ease in as all else does)
        const placed = along || (stands && (isLike(mesh) || kindOf(mesh) === GIANT));
        const { much, of } = since(`${id} ${mesh}`, mesh, spot, placed ? 4 * unit : reach + 2 * unit, now, id === SCENERY && !(d[at + PLANET.swims] > 0.5) && (itself || outside(x, y, z, reach)));
        if (id > EFFECT) { put(at, mesh, d[at + HEAD.alpha] * much, 0); continue; }
        // (what swims is not where its model stands, but where its shader has it swim)
        if (d[at + PLANET.swims] > 0.5) { if (meshes.get(mesh)?.born >= 0) put(at, mesh, d[at + HEAD.alpha] * much, 0); continue; }
        if (of && much < 1) {
          lay(of, Math.min(1, 2 - 2 * much));
          lay(mesh, Math.min(1, 2 * much));
        } else lay(mesh, much);
      }
      return { list: out, count: n, hidden };
    },
  };
}
