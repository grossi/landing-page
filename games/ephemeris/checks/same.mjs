// Whether two builds are the same game, to the last bit: for a change that must not
// change it, or another compiler. The same hands fly both, and everything that a host
// is given is compared: the state, the draws, the meshes, the ground, the text, the
// models and skins the workers make, and what is kept of a flight.
//   node checks/same.mjs OTHER.wasm [flight ...]     JOBS=4 for more at a time
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const EACH = 60;
const steer = (i) => [0.45 * Math.sin(i / 70) + 0.2 * Math.sin(i / 23), 0.25 * Math.sin(i / 110), i % 400 > 150];
const low = (i) => [0.35 * Math.sin(i / 70), i < 500 ? -0.1 : 0.02, i % 500 > 260];
/** By name: what to do before, the hands, and how many frames. */
const FLIGHTS = {
  ...Object.fromEntries(['20261127', '20270103', 'khevel'].map((day) => [`loop ${day}`, { day, begin: (g) => g.start(0), hands: steer, frames: 1500 }])),
  ...Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map((k) => [`world ${k}`, { begin: (g) => g.start(1, k), hands: low, frames: 1500 }])),
  // a loop let run in orbit, so that each world's hours come round
  ...Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map((k) => [`hours ${k}`, { begin: (g) => { g.start(1, k); g.act(2); }, hands: () => [0, 0, false], frames: 1200, dt: 0.05 }])),
  dive: { begin: (g) => { g.start(1, 6); g.park(6, 7.02, -7.6, -26, 300, 5); }, hands: (i) => [0.1 * Math.sin(i / 60), -0.15, i % 300 > 200], frames: 1500 },
  fall: { begin(g, e) { g.start(1, -1); const m = g.debug().mouth, R = g.raw()[81]; e.eph_warp(g.h, m[0] + 2.2 * R, m[1] + 0.3 * R, m[2], ...m); }, hands: (i) => [0.1 * Math.sin(i / 90), 0, false], frames: 1500 },
  far: { begin(g, e) { g.start(1, -1); e.eph_warp(g.h, 9.1e6, -2.4e6, 5.3e6, 0, 0, 0); }, hands: steer, frames: 1200 },
  made: { made: true },
};

/** Flies one of them in the module that EPHEMERIS_WASM names, and prints what came of it. */
async function fly(name) {
  const { e, Game, numbers, seedOf } = await import('./core.mjs');
  const { day = '20261127', begin, hands, frames, dt = 1 / 60, made } = FLIGHTS[name];
  const room = e.blood_alloc(8 << 20, 16) >>> 0, more = e.blood_alloc(4 << 20, 16) >>> 0;
  const bytes = (p, n) => new Uint8Array(e.memory.buffer, p, n);
  const marks = {};
  const mark = (what, fill) => { const sum = createHash('sha256'); fill(sum); (marks[what] ??= []).push(sum.digest('hex').slice(0, 16)); };
  if (made) {
    for (let kind = 0; kind < 8; kind++) for (let part = 0; part < 9; part++) mark(`model ${kind}.${part}`, (sum) => {
      const kit = e.eph_kit(kind, part);
      while (e.eph_kit_next(kit, more, 4)) {
        const words = new Float64Array(e.memory.buffer, more, 4)[1];
        sum.update(bytes(more, 32));
        e.eph_kit_take(kit, room, words);
        sum.update(bytes(room, words * 4));
      }
      e.eph_kit_free(kit);
    });
    const size = 64, all = size * size * 4;
    for (let kind = 0; kind < 8; kind++) mark(`skin ${kind}`, (sum) => {
      const ground = e.eph_baker(kind < 7 ? 0 : 77031, kind < 7 ? kind : 2, kind < 7 ? 1 : 0, 900);
      for (let face = 0; face < 6; face++) {
        e.eph_bake(ground, face, 0.1, -0.2, 0.7, size, 0, size, 1, room, all, more, all);
        sum.update(bytes(room, all)).update(bytes(more, all));
      }
      e.eph_baker_free(ground);
    });
    const text = e.blood_alloc(1 << 16, 16) >>> 0;
    mark('universe', (sum) => { for (let x = -9; x < 9; x++) for (let z = -9; z < 9; z++) sum.update(bytes(text, e.eph_cell(seedOf('khevel'), x, x % 2, z, text, 1 << 16))); });
  } else {
    const g = new Game(day);
    begin(g, e);
    let sums;
    const fresh = () => { sums = Object.fromEntries(['state', 'draws', 'meshes', 'ground'].map((what) => [what, createHash('sha256')])); };
    fresh();
    for (let i = 0; i < frames; i++) {
      const [x, y, burn] = hands(i);
      const state = numbers([x, y, 0, 0, 0, 0, 0, burn ? 1 : 0], 96, (a, n, o, m) => { bytes(o, m * 8).fill(0); g.draws = e.eph_frame(g.h, dt, 1280, 720, a, n, o, m); });
      sums.state.update(new Uint8Array(new Float64Array(state).buffer));
      e.eph_draws(g.h, room, 900 * 112);
      sums.draws.update(bytes(room, g.draws * 448));
      while (e.eph_mesh_next(g.h, more, 5)) {
        const [, , floats, indexes] = new Uint32Array(e.memory.buffer, more, 5);
        sums.meshes.update(bytes(more, 20));
        e.eph_mesh_take(g.h, room, floats, more, indexes);
        sums.meshes.update(bytes(room, floats * 4)).update(bytes(more, indexes * 4));
      }
      for (let got; (got = e.eph_terrain(g.h, room, 1859, more, 864)) >= 0;) sums.ground.update(`${got}`).update(got & 1 ? bytes(more, 864 * 4) : bytes(room, 1859 * 4));
      if (i % EACH !== EACH - 1) continue;
      for (const what in sums) (marks[what] ??= []).push(sums[what].digest('hex').slice(0, 16));
      fresh();
      mark('text', (sum) => { for (let what = 0; what < 7; what++) sum.update(JSON.stringify(g.text(what === 1 || what === 3 || what === 5 ? 0 : what))); });
      mark('kept', (sum) => sum.update(g.putDown()));
    }
  }
  console.log(JSON.stringify(marks));
}

const [other, ...only] = process.argv.slice(2);
if (other === '--fly') await fly(only[0]);
else {
  if (!other) { console.log('which other build? node checks/same.mjs OTHER.wasm'); process.exit(2); }
  const self = fileURLToPath(import.meta.url), run = (name, wasm) => new Promise((done, fail) => {
    const child = spawn(process.execPath, [self, '--fly', name], { env: { ...process.env, ...(wasm && { EPHEMERIS_WASM: wasm }) }, stdio: ['ignore', 'pipe', 'inherit'] });
    let out = '';
    child.stdout.on('data', (d) => { out += d; });
    child.on('close', (code) => (code ? fail(new Error(`${name} ended with ${code}`)) : done(JSON.parse(out))));
  });
  const names = Object.keys(FLIGHTS).filter((name) => !only.length || only.some((o) => name.startsWith(o))), todo = [...names], found = {};
  await Promise.all(Array.from({ length: Number(process.env.JOBS ?? 2) }, async () => {
    for (let name; (name = todo.shift());) {
      const [a, b] = [await run(name), await run(name, resolve(other))];
      found[name] = Object.keys(a).flatMap((what) => { const at = a[what].findIndex((v, i) => v !== b[what]?.[i]); return at < 0 ? [] : [a[what].length > 1 ? `${what} from frame ${at * EACH}` : what]; });
    }
  }));
  for (const name of names) console.log(found[name].length ? `FAIL ${name}: not the same ${found[name].join(', ')}` : `ok   ${name}`);
  process.exitCode = names.some((name) => found[name].length) ? 1 : 0;
}
