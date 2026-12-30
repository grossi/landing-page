// Browsers are heavy, and one that draws spoils the timings of another. However
// many tools are started, two draw at a time, and one that times has the GPU to
// itself: `await turn(2)` waits for both places.
import { mkdirSync, rmdirSync, statSync, utimesSync } from 'node:fs';

export async function turn(places) {
  const mine = [];
  const drop = () => { for (const lock of mine.splice(0)) try { rmdirSync(lock); } catch { /* gone */ } };
  process.on('exit', drop);
  for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => process.exit(1));
  // from the first place on: who has one and waits minutes for the other would be
  // taken for one that was killed, and think it was alone when it was not
  setInterval(() => { for (const lock of mine) try { utimesSync(lock, new Date(), new Date()); } catch { /* gone */ } }, 5000).unref();
  while (mine.length < places) {
    for (const n of [0, 1]) {
      const lock = `/tmp/ephemeris-shoot-${n}`;
      if (mine.length === places || mine.includes(lock)) continue;
      try {
        mkdirSync(lock);
        mine.push(lock);
      } catch {
        // left behind by one that was killed
        try { if (Date.now() - statSync(lock).mtimeMs > 40000) rmdirSync(lock); } catch { /* gone */ }
        // both are taken in order, or two that want both would wait for each other
        if (places === 2) break;
      }
    }
    if (mine.length < places) await new Promise((r) => setTimeout(r, 150));
  }
}
