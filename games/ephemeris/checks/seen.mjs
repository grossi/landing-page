// What a world's rule moves must be in the picture. A shader can throw a thing
// away without a word, and the ship is then thrown by nothing: here each view is
// drawn once whole and once without each moving part, and the two are compared.
//   node checks/seen.mjs [name ...]
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { launch } from '../tools/browser.mjs';
import { turn } from '../tools/turn.mjs';

// Where to stand, as `park` in tools/shoot.mjs has it, and when. Then what must
// show: [what, drawn at least so many times, changing at least so many pixels].
// A number after a name is that of one of the world's own effects. `stay` is how many
// seconds to fly on first, for what takes a while to come.
const VIEWS = {
  'a toll on Cinder Sound': { park: [0, 7.7, 36, 3, -78, 0], at: 68.3, shows: [['the fire', 8, 1500, 3], ['its ring', 1, 3000, 1]] },
  'under the High Rack': { park: [0, 3.4, 28.5, 30, 265, 5], at: 4, shows: [['the falling ash', 1, 3000, 2]] },
  'the ladle of the Patience': { park: [0, 11, -62.2, 2.4, 287, 14], at: 63.4, shows: [['the pour and the fires beyond', 8, 5000, 3]] },
  'the edge of the great shadow': { park: [1, 34.66, -25.08, 0.4, 91, -16], at: 62, shows: [['the grains along it', 3, 20000, 1]] },
  'the storm on the Dial': { park: [1, 20.69, -26.42, 8.8, -20, -14], at: 95, shows: [['the storm', 1, 100000, 5]] },
  'under the bare hill': { park: [2, 10.36, -47.45, 8.6, 117, -14], at: 3, shows: [['the gale', 3, 60000, 4]] },
  'beside a great tree': { park: [2, -22.93, 18.66, 6, -68, -13], at: 95, shows: [['the warm air', 1, 10000, 3]] },
  'the tines of the Choir': { park: [3, 44.29, 14.29, 4.8, -114, -14], at: 225, shows: [['the bands of a note', 14, 20000, 1], ['the ring of an answer', 7, 3000, 3]] },
  'over the sunk halls': { park: [3, 49.25, 7.63, 0.4, -49, -14], at: 3, shows: [['their lids', 3, 8000, 2]] },
  'the funnels': { park: [4, -8.71, -29.43, 16.8, 90, -15], at: 40, shows: [['a funnel', 6, 100000, 2]] },
  'the heads over the deck': { park: [4, -7.02, -30.34, 13.7, -48, -14], at: 62, shows: [['a thunderhead', 6, 15000, 4]] },
  'the front of the flood': { park: [5, 14.26, -58.75, 1.1, -4, -13], at: 62, shows: [['the wall of water', 1, 40000, 1]] },
  'under Redwater': { park: [5, -30.03, 19.29, -1, 87, -13], at: 3, shows: [['the silt', 1, 100000, 3]] },
  'waterspouts': { park: [6, 7.9, -7, 5, 20, 0], at: 2, shows: [['the funnels', 6, 6000, 1], ['their feet', 6, 2000, 2]] },
  'the Twin Lights': { park: [6, 7.4, -8, 4, 0, 0], at: 6.4, shows: [['the air round a lamp', 1, 300, 4]] },
  'the Listener breathing out': { park: [6, -15.5, 153.5, 16, -40, -14], at: 107, shows: [['its breath', 2, 3000, 3], ['its eyes', 2, 60]] },
  'company on the shelf': { park: [6, 8.26, -5.65, -4.2, 60, 0], at: 3, stay: 14, shows: [['a shoal or a ray', 1, 1500]] },
  'a vent of the plain': { park: [6, 6.17, -7.02, -73, 190, 2], at: 3, shows: [['its smoke', 3, 3000, 5]] },
  'the dark at the bottom': { park: [6, 5.6, -9.5, -66, 90, 0], at: 3, stay: 27, shows: [['what goes round there', 1, 1500]] },
  'the hairs of the Ear': { park: [6, 14.03, -72.03, 5, 100, -8], at: 120, shows: [['the hairs', 26, 10000]] },
};
const only = process.argv.slice(2);
await turn(1);
const server = spawn(process.execPath, [fileURLToPath(new URL('../serve.mjs', import.meta.url)), '0'], { stdio: ['ignore', 'pipe', 'inherit'] });
const url = await new Promise((r) => server.stdout.once('data', (d) => r(String(d).trim())));
const browser = await launch();
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
let bad = 0;
page.on('pageerror', (e) => { bad++; console.log(String(e).slice(0, 600)); });
await page.goto(`${url}?seed=20261127`);
await page.waitForFunction(() => window.__EPHEMERIS_BLOOD?.settled(), null, { timeout: 60000, polling: 100 });
for (const [name, view] of Object.entries(VIEWS)) {
  if (only.length && !only.some((o) => name.includes(o))) continue;
  const parts = await page.evaluate(async (v) => {
    const b = window.__EPHEMERIS_BLOOD, { exports: e, game } = b, gl = b.renderer.gl;
    b.stop();
    const hands = (b.hands ??= e.blood_alloc(64, 16) >>> 0), state = (b.state ??= e.blood_alloc(512, 16) >>> 0);
    const fly = (n) => { for (let i = 0; i < n; i++) { new Float64Array(e.memory.buffer, hands, 8).fill(0); e.eph_frame(game, 1 / 60, innerWidth, innerHeight, hands, 8, state, 64); if (i % 20 === 19) b.collect(); } };
    e.eph_start(game, 1, v.park[0]);
    fly(Math.round(v.at * 60));
    e.eph_park(game, ...v.park);
    fly(v.stay ? v.stay * 60 : 20);
    b.step(0);
    // what has come since the last picture takes half a second to be all there
    await new Promise((r) => setTimeout(r, 600));
    for (let i = 0; i < 4; i++) b.step(0);
    const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, whole = new Uint8Array(w * h * 4), other = new Uint8Array(w * h * 4);
    const read = (into) => { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, into); };
    const draw = (b.draw ??= b.renderer.render), seen = [];
    let kinds = [];
    // a moving part is a mesh of the scenery's drawn one by one, or an effect
    b.renderer.render = (d, n, s) => { for (let i = 0; i < n; i++) { const p = d[i * 112]; if (p > 100 || (p === 16 && !d[i * 112 + 6])) kinds.push(`${p}:${d[i * 112 + 1]}`); } draw(d, n, s); };
    b.step(0);
    read(whole);
    for (const kind of new Set(kinds)) {
      b.renderer.render = (d, n, s) => {
        const kept = new Float32Array(d.length);
        let k = 0;
        for (let i = 0; i < n; i++) if (`${d[i * 112]}:${d[i * 112 + 1]}` !== kind) kept.set(d.subarray(i * 112, i * 112 + 112), k++ * 112);
        draw(kept, k, s);
      };
      b.step(0);
      read(other);
      let differs = 0;
      for (let i = 0; i < whole.length; i += 4) if (Math.abs(whole[i] - other[i]) + Math.abs(whole[i + 1] - other[i + 1]) + Math.abs(whole[i + 2] - other[i + 2]) > 30) differs++;
      seen.push([kind, kinds.filter((k) => k === kind).length, differs]);
    }
    b.renderer.render = draw;
    return seen;
  }, view);
  for (const [what, times, pixels, effect] of view.shows) {
    const best = parts.filter(([kind, n]) => (effect ? kind.startsWith(`${100 + effect}:`) : kind.startsWith('16:')) && n >= times).reduce((m, p) => Math.max(m, p[2]), 0);
    if (best < pixels) bad++;
    console.log(`${best < pixels ? 'FAIL' : 'ok  '} ${name}: ${what} ${best ? `changes ${best} pixels` : 'cannot be seen'}`);
  }
}
await browser.close();
server.kill();
process.exit(bad ? 1 : 0);
