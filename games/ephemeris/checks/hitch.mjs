// The frame in which a planet beyond home gets what stands on it takes no longer than others: without a browser.
//   node checks/hitch.mjs [--day D]
// Measured by what it takes this machine to lay out a planet's ground to ask about (`eph_baker`), some ms, so that it is the same on any. Of the
// likes of the Library, that took 65 to 92 ms: for each of 220 places all the noise was made anew.
import { finish, option, say } from '../tools/common.mjs';
import { near } from '../tools/planets.mjs';
import { Game, e } from './core.mjs';

const DAY = option('--day', '20261231'), all = near(DAY, 4), mid = (l) => l.sort((a, b) => a - b)[l.length >> 1];
for (const sort of ['like1', 'like2', 'like3', 'like6']) {
  const its = all.filter((p) => p.sort.startsWith(sort)).sort((a, b) => b.radius - a.radius).slice(0, 4), took = []; let came = 0;
  for (const p of its) {
    // (laid out right before and right after each flight: the clock of a busy machine goes now faster, now slower)
    const lay = () => Array.from({ length: 9 }, () => { const t = performance.now(); e.eph_baker_free(e.eph_baker(p.seed, p.dealt, 0, p.radius)); return performance.now() - t; });
    // (each twice, and the better of the two: another program may have been in the way)
    const worst = []; for (let n = 0; n < 2; n++) {
      const unit = lay();
      // (flown, and not put there step by step: who is put somewhere gets all that stands there at once)
      const g = new Game(DAY), off = () => { const at = g.debug().p; return Math.hypot(at[0] - p.x, at[1] - p.y, at[2] - p.z) / p.radius; }; g.start(-1); e.eph_warp(g.h, p.x + 10 * p.radius, p.y, p.z, p.x, p.y, p.z); for (let i = 0; i < 90; i++) g.frame(1 / 60, 0, 0, false);
      let most = 0; for (let i = 0; i < 2400 && off() > 6.5; i++) { const t = performance.now(); g.frame(1 / 60, 0, 0, true); most = Math.max(most, performance.now() - t); }
      came = Math.max(came, off()); e.eph_free(g.h); const one = mid([...unit, ...lay()]); worst.push([most / one, most, one]);
    }
    took.push(worst.sort((a, b) => a[0] - b[0])[0]);
  }
  const [times, most, one] = took.sort((a, b) => b[0] - a[0])[0]; say(its.length > 1 && came < 7.9 && times < 100, `${sort}: coming near to ${its.length} of them no frame takes more than ${most.toFixed(1)} ms, ${times.toFixed(0)} times as long as laying out a ground (${one.toFixed(2)} ms)`);
}
finish();
