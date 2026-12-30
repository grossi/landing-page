// A long flight, watching the module's memory: node checks/soak.mjs space|ground|holes
import { args, finish, say } from '../tools/common.mjs';
import { e, Game } from './core.mjs';
const [where] = args, ground = where === 'ground', holes = where === 'holes', g = new Game('khevel'), seen = [];
// a fall makes a whole new neighbourhood: it takes more of them before memory has its size
const FRAMES = holes ? 84000 : 42000, EACH = FRAMES / 6;
g.start(1, ground ? 2 : -1);
for (let i = 0; i < FRAMES; i++) {
  if (ground && i % 6000 === 0) g.start(1, (i / 6000) % 7);
  // in at one mouth and out at the other, over and over
  if (holes && i % 600 === 0) { const m = g.debug().mouth, R = g.raw()[81]; e.eph_warp(g.h, m[0] + 2.2 * R, m[1] + 0.3 * R, m[2], ...m); }
  g.frame(1 / 60, 0.25 * Math.sin(i / 400), ground ? -0.1 : 0.05 * Math.sin(i / 700), !ground && !holes);
  if (i % EACH === EACH - 1) seen.push((e.memory.buffer.byteLength / 1048576).toFixed(0));
}
const d = g.debug();
console.log(`${where}: MB after each ${EACH} frames: ${seen.join(' ')}; ended ${(Math.hypot(...d.p) / 1000).toFixed(0)} Mm out`);
const grown = seen.at(-1) - seen[2];
if (grown > 6) say(false, `${where}: still growing, ${grown} MB since the third reading`);
finish();
