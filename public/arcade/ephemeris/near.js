// The ground near the ship, finer than the skin of its planet: up to five pictures of it
// one inside the other, each twice as fine as the next and half as wide. Without them the
// ground seen from thirty to three hundred km up would be a blur.
//
// Each is a square of the plane of the cube's face the ship is over, and is kept in blocks.
// As the ship moves on, the blocks it comes near are sampled, some way ahead of it, and put
// where those it has left behind were (a picture goes round: what leaves on one side comes
// in on the other). So nothing is sampled twice, and there is no moment when one picture
// gives way to another. How far each reaches from the ship grows and shrinks smoothly, and
// never past what is there: the ground sharpens from the middle out.
export const LEVELS = 5, BLOCK = 64, MIPS = 4;
const SKIN = 256; // texels of a fine skin to the half width of a face
const AHEAD = 0.45; // seconds the ship is looked ahead for
const HAND = 4; // blocks to a job
const MARGIN = 8; // texels at the edge that are left alone, for the likenesses run over it
// the axes of each face as WebGL lays them out: s, t, and out; as `texel` in src/skin.blood
const AXES = [[[0, 0, -1], [0, -1, 0], [1, 0, 0]], [[0, 0, 1], [0, -1, 0], [-1, 0, 0]], [[1, 0, 0], [0, 0, 1], [0, 1, 0]], [[1, 0, 0], [0, 0, -1], [0, -1, 0]], [[1, 0, 0], [0, -1, 0], [0, 0, 1]], [[-1, 0, 0], [0, -1, 0], [0, 0, -1]]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const mod = (a, n) => ((a % n) + n) % n;
/** The name of a block: no face has as many as that to a side. */
const name = (x, y) => x * 65536 + y;

/** `across` is how many blocks wide each picture is. */
export function createNear(across) {
  const levels = Array.from({ length: LEVELS }, (_, k) => ({ k, face: 0, step: 0, texel: 0, held: Array(across * across).fill(null), asked: new Set(), r: 0, at: [0, 0], on: false, wanting: [] }));
  let of = null, gen = 0, was = null, speed = [0, 0, 0], last = 0;
  const slot = (x, y) => mod(y, across) * across + mod(x, across);
  const st = (face, way) => { const [s, t, out] = AXES[face].map((v) => dot(v, way)); return [s / out, t / out]; };
  const clear = (l) => { l.held.fill(null); l.asked.clear(); l.r = 0; };
  /** How far the ground is there round \`c\`, in steps of the plane: the widest square of whole blocks. */
  function room(l, c) {
    const size = BLOCK * l.step, x = Math.floor(c[0] / size), y = Math.floor(c[1] / size), has = (i, j) => l.held[slot(i, j)] === name(i, j);
    if (!has(x, y)) return 0;
    let [x0, x1, y0, y1] = [x, x, y, y];
    for (let more = true; more;) {
      more = false;
      const col = (i) => { for (let j = y0; j <= y1; j++) if (!has(i, j)) return false; return true; }, row = (j) => { for (let i = x0; i <= x1; i++) if (!has(i, j)) return false; return true; };
      if (x1 - x0 < across - 1 && col(x0 - 1)) { x0--; more = true; }
      if (x1 - x0 < across - 1 && col(x1 + 1)) { x1++; more = true; }
      if (y1 - y0 < across - 1 && row(y0 - 1)) { y0--; more = true; }
      if (y1 - y0 < across - 1 && row(y1 + 1)) { y1++; more = true; }
    }
    return Math.max(0, Math.min(c[0] - x0 * size, (x1 + 1) * size - c[0], c[1] - y0 * size, (y1 + 1) * size - c[1]) - MARGIN * l.step);
  }
  return {
    levels, across,
    /** For every frame: the planet at hand, or null. Says how far each picture reaches from here on. */
    turn(p, now) {
      const dt = Math.min(0.1, Math.max(0, now - last));
      last = now;
      if (p?.tag !== of) {
        of = p?.tag ?? null;
        gen++;
        was = null;
        speed = [0, 0, 0];
        for (const l of levels) clear(l);
        if (!p) return;
        const stretch = p.radius / Math.min(1, p.radius / 620), finest = Math.round(Math.log2(stretch / 0.25));
        const [face] = [0, 1, 2, 3, 4, 5].map((f) => [f, dot(AXES[f][2], p.way)]).sort((a, b) => b[1] - a[1])[0];
        for (const l of levels) Object.assign(l, { face, step: 2 ** (l.k - finest), texel: stretch * 2 ** (l.k - finest), on: 2 ** (finest - l.k) > SKIN });
      }
      if (!p) return;
      if (was && dt > 0) speed = speed.map((v, i) => v + ((p.way[i] - was[i]) / dt - v) * Math.min(1, dt * 6));
      was = p.way;
      const next = p.way.map((v, i) => v + speed[i] * AHEAD);
      let turning = false;
      for (const l of levels) {
        l.wanting.length = 0;
        if (!l.on) continue;
        l.at = st(l.face, p.way);
        // over another face now: one picture after the other changes to that
        const over = Math.max(...l.at.map(Math.abs)) > 1.12 || dot(AXES[l.face][2], p.way) < 0.3;
        if (over && !turning) {
          turning = true;
          l.r -= Math.max(l.r * dt * 7, l.step * 4);
          if (l.r <= 0) { clear(l); l.face = [0, 1, 2, 3, 4, 5].map((f) => [f, dot(AXES[f][2], p.way)]).sort((a, b) => b[1] - a[1])[0][0]; l.at = st(l.face, p.way); }
          else continue;
        }
        const size = BLOCK * l.step, most = (across / 2 - 1) * size, there = Math.min(most, room(l, l.at));
        l.r = there < l.r ? there : l.r + (there - l.r) * (1 - Math.exp(-dt * 3.2));
        l.whole = there >= most * 0.98 && l.r > there * 0.97;
        // so high up a finer one would not be seen
        if (p.high > 1300 * l.texel) { l.whole = true; continue; }
        const mid = st(l.face, next), x0 = Math.round(mid[0] / size - across / 2), y0 = Math.round(mid[1] / size - across / 2);
        for (let j = 0; j < across; j++) for (let i = 0; i < across; i++) {
          const x = x0 + i, y = y0 + j, key = name(x, y);
          if (l.held[slot(x, y)] === key || l.asked.has(key)) continue;
          l.wanting.push({ x, y, key, off: Math.max(Math.abs((x + 0.5) * size - mid[0]), Math.abs((y + 0.5) * size - mid[1])) / size });
        }
        l.wanting.sort((a, b) => a.off - b.off);
      }
    },
    /** The next few blocks to be sampled, or null: the widest picture first, and each from the middle. */
    next() {
      let best = null, low = Infinity;
      for (const l of levels) if (l.wanting.length && l.wanting[0].off - 1.5 * l.k < low) { low = l.wanting[0].off - 1.5 * l.k; best = l; }
      if (!best) return null;
      const blocks = best.wanting.splice(0, HAND);
      for (const b of blocks) best.asked.add(b.key);
      return { level: best.k, gen, face: best.face, half: (BLOCK * best.step) / 2, blocks: blocks.map(({ x, y, key }) => ({ x, y, key, s: (x + 0.5) * BLOCK * best.step, t: (y + 0.5) * BLOCK * best.step, layer: best.k, column: mod(x, across), row: mod(y, across) })) };
    },
    /** A block is on the GPU now, in place of what was there. False if it is no use any more. */
    took(job, b) {
      const l = levels[job.level];
      if (job.gen !== gen || job.face !== l.face || !l.asked.delete(b.key)) return false;
      l.held[slot(b.x, b.y)] = b.key;
      return true;
    },
    /** Whether it still is wanted: asked before the pictures are touched. */
    wants: (job, b) => job.gen === gen && job.face === levels[job.level].face && levels[job.level].asked.has(b.key),
    /** What the shader needs: see `siteAt` in shaders/world.js. */
    told(tag, axes, at, texels) {
      for (const l of levels) {
        const r = l.on && of === tag ? l.r : 0, [s, t, out] = AXES[l.face];
        axes.set([...s, ...t, ...out], l.k * 9);
        at.set([l.at[0], l.at[1], r, 1 / (across * BLOCK * (l.step || 1))], l.k * 4);
        texels[l.k] = l.texel || 1;
      }
    },
    /** True once all that is wanted from here is there, and shown. */
    get whole() { return of !== null && levels.every((l) => !l.on || l.whole); },
    forget() { of = null; gen++; for (const l of levels) clear(l); },
  };
}
