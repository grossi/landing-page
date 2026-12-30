// Where the tools that time a frame put the ship, and how: gpu.mjs, versus.mjs.
export const VIEWS = {
  space: { start: [0, -1] }, 'the Eyelet': { eyelet: 5 }, 'the Eyelet, far': { eyelet: 16 }, 'the Eyelet, the edge': { eyelet: 2.6 }, 'the Eyelet, inside': { eyelet: 2.6, fly: 150 },
  ...Object.fromEntries([0, 1, 2, 3, 4, 5, 6].flatMap((k) => [[`world ${k} glide`, { start: [1, k], fly: 60 }], [`world ${k} place`, { start: [1, k], fly: 420, down: 1 }], [`world ${k} high`, { over: k }]])),
  'world 5 flood': { start: [1, 5], fly: 60, at: 75 }, 'world 4 tornado': { park: [4, -10.4, -28.6, 6, 90, 0] }, 'world 4 heads': { start: [1, 4], at: 62, park: [4, -7.02, -30.34, 13.7, -48, -14] },
  'world 0 mouth': { start: [1, 0], at: 24, park: [0, 8, 18, 20, -80, -20] }, 'world 0 stopped': { start: [1, 0], at: 57, park: [0, -14, -171, 22, 28, -8] }, 'world 0 patience': { start: [1, 0], at: 63, park: [0, 11, -62.2, 2.4, 287, 14] },
  'world 6 listener': { start: [1, 6], at: 107, park: [6, -15.5, 153.5, 16, -40, -14] }, 'world 6 hall': { start: [1, 6], at: 112, park: [6, -14, 152.2, 2.5, -84, 2] }, 'world 6 ear': { start: [1, 6], at: 5, park: [6, 13.2, -72.3, 8, 15, -10] }, 'world 6 night': { start: [1, 6], at: 5, park: [6, -5, 170, 60, 0, -20] },
  // under it: on the reef, among grass and in the kelp, over the edge, at the bottom, and by night
  'world 6 reef': { start: [1, 6], at: 5, park: [6, 8.26, -5.65, -4.2, 60, -6] }, 'world 6 grass': { start: [1, 6], at: 5, park: [6, 6.54, -4.35, -4.2, 60, -4] }, 'world 6 kelp': { start: [1, 6], at: 5, park: [6, 8.96, -5.24, -12, 80, 6] }, 'world 6 edge': { start: [1, 6], at: 5, park: [6, 7.3, -7.4, -10, 180, -18] },
  'world 6 wall': { start: [1, 6], at: 5, park: [6, 7.02, -7.6, -26, 300, 5] }, 'world 6 terrace': { start: [1, 6], at: 5, park: [6, 5.82, -4.1, -42.5, 60, -3] }, 'world 6 vents': { start: [1, 6], at: 5, park: [6, 6.12, -7.1, -73, 140, -5] }, 'world 6 dark kelp': { start: [1, 6], at: 5, park: [6, 4.04, 152.1, -12, 80, 6] },
};

/** Puts the ship of a page there, and waits until the ground is as sharp as it gets. */
export async function put(page, view) {
  await page.evaluate((v) => {
    const b = window.__EPHEMERIS_BLOOD, { exports: e, game } = b;
    b.stop();
    const hands = (b.hands ??= e.blood_alloc(64, 16) >>> 0), state = (b.state ??= e.blood_alloc(512, 16) >>> 0);
    const fly = (n, y) => { for (let i = 0; i < n; i++) { new Float64Array(e.memory.buffer, hands, 8).set([0, y, 0, 0, 0, 0, 0, 0]); e.eph_frame(game, 1 / 60, 1280, 720, hands, 8, state, 64); if (i % 20 === 19) b.collect(); } };
    if (v.start) e.eph_start(game, ...v.start);
    if (v.park && v.at) fly(v.at * 60, 0.3);
    if (v.park) e.eph_park(game, ...v.park);
    if (v.eyelet) { const p = JSON.parse(b.text(4)).find((q) => q.name === 'THE EYELET'); e.eph_start(game, 1, -1); e.eph_warp(game, p.x + p.radius * v.eyelet * 0.5, p.y, p.z + p.radius * v.eyelet * 0.85, p.x, p.y, p.z); }
    // on the way down, a third of a radius up, just under where the ball it is from space has faded
    if (v.over !== undefined) {
      e.eph_start(game, 1, -1);
      b.step(0);
      const p = JSON.parse(b.text(4)).filter((q) => /-\d$/.test(q.name))[v.over];
      e.eph_warp(game, p.x * (1 - (1.25 * p.radius) / Math.hypot(p.x, p.y, p.z)), p.y + p.radius * 0.45, p.z * (1 - (1.25 * p.radius) / Math.hypot(p.x, p.y, p.z)), p.x, p.y, p.z);
    }
    if (v.at && !v.park) fly(v.at * 60, 0.3);
    if (v.fly) fly(v.fly, v.down ? -0.06 : 0);
  }, view);
  await page.waitForFunction(() => { const b = window.__EPHEMERIS_BLOOD; b.step(0); return b.sharp(); }, null, { timeout: 40000, polling: 50 });
}
