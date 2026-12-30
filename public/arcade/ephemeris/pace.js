// How sharp the picture is: as sharp as the machine can draw it in time, and
// then left alone. A level is so many pixels to a point of the page.
const SHARES = [1, 0.85, 0.72, 0.6, 0.5, 0.42, 0.35, 0.3, 0.25];
const WINDOW = 45; // frames to judge by
const HITCHES = 3; // of those, late ones that are only hitches
const SIXTY = 16.7; // ms a frame may take; a screen that shows more of them need not have them all
const SOON = 8, LONG = 16, SOME = 3; // so many frames, SOME of the last LONG of them late, and a GPU that says it is too slow is believed
const MANY = 2.3e6; // pixels to begin with: a large screen is let up to its own once there is known to be room

export function createPace() {
  let levels = [], at = 0, due = SIXTY, calm = 0, trial = null, climbed = false;
  let beats = [], costs = [], resting = 0;
  // the last few of both, whatever window they are in
  let lately = [], said = [];
  // the level the quick rule left without being sure, how much was late there, and the windows on time since
  let doubt = null, doubted = 0, clean = 0;
  const isLate = (b) => b > due * 1.4;
  // windows in a row that dropped more frames than hitches, and how many go on
  // being dropped whatever the picture is like
  let rough = 0, borne = HITCHES;
  // when a level that was too much may be tried again, and how long the next wait is
  const shut = new Map();
  const middle = (list) => [...list].sort((a, b) => a - b)[list.length >> 1];
  /** The mean, but for the few worst: a hitch is not a slow GPU. */
  const mean = (list) => { const s = [...list].sort((a, b) => a - b).slice(0, -3); return s.reduce((a, b) => a + b, 0) / s.length; };
  /** What a level takes, against another: nearly as its pixels. */
  const load = (l) => (l.ratio * l.ratio) ** 0.9;
  /** `cost` is what the level took, ms, if anybody knows. */
  const close = (i, now, cost) => {
    const wait = Math.min(960, (shut.get(i)?.wait ?? 30) * 2);
    shut.set(i, { until: now + wait, wait, cost });
  };
  // (what was too much over one world need not be over the next: `cost` is what it would take here.
  // But not again and again, or two views by turns would have it change all the time)
  const open = (i, now, cost) => i >= 0 && (!((shut.get(i)?.until ?? 0) > now) || (cost !== null && shut.get(i).wait <= 60 && cost < shut.get(i).cost * 0.75));
  const go = (i) => {
    at = i;
    calm = rough = clean = 0;
    beats = [];
    costs = [];
    lately = [];
    said = [];
    return true;
  };
  /** The first level under this one that takes no more than `share` of the time there is, if this one takes `gpu`. */
  const fits = (gpu, share, from = at + 1) => {
    let next = from;
    while (next < levels.length - 1 && (gpu * load(levels[next])) / load(levels[at]) > due * share) next++;
    return Math.min(next, levels.length - 1);
  };
  let pinned = false;
  return {
    /** One level and no other. */
    pin(ratio) {
      pinned = true;
      levels = [{ ratio }];
      at = 0;
    },
    get level() { return levels[at]; },
    get levels() { return levels; },
    /** Somewhere new: for a second its frames are late for reasons that will pass. */
    rest() {
      resting = 60;
      beats = [];
      costs = [];
      lately = [];
      said = [];
    },
    /** The page's size changed, or it is on another screen: the same share of the pixels, of the new number. */
    fit(density, wide, high) {
      if (pinned) return;
      const top = Math.min(density, 2), had = levels[at];
      const next = SHARES.map((k) => ({ ratio: top * k })).filter((l) => l.ratio === top || l.ratio >= 0.5);
      const same = had && levels[0].ratio === top;
      levels = next;
      if (same) return;
      shut.clear();
      trial = doubt = null;
      borne = HITCHES;
      calm = rough = clean = 0;
      at = Math.max(0, next.findIndex((l) => l.ratio * l.ratio * wide * high <= MANY || l.ratio <= 1));
    },
    /** One frame: ms since the last, what the GPU took for one (null if it cannot
     *  say), seconds on any clock. True if there is another level to draw at. */
    frame(beat, cost, now) {
      if (beat > 200 || pinned) return false; // a tab coming back, not a slow frame
      if (resting > 0) resting--;
      if (resting > 40) return false;
      // Every fifth frame late or more, and the GPU at work all the while: a dearer view has come up,
      // and until something is done about it each of them is felt
      lately.push(beat);
      if (lately.length > LONG) lately.shift();
      if (cost !== null && cost !== said.at(-1)) said.push(cost);
      if (said.length > 3) said.shift();
      if (lately.length >= SOON && said.length === 3 && at < levels.length - 1) {
        const beat_ = lately.reduce((a, b) => a + Math.min(b, due * 3), 0) / lately.length, gpu = Math.min(middle(said), beat_);
        // (as many as a window would have of them, to go by when it is seen whether it helped)
        const late = lately.filter(isLate).length, lost = (late / lately.length) * WINDOW, most = late > lately.length / 2;
        if (late >= SOME && lost > borne && gpu > due * (most ? 1 : 1.1)) {
          // A few hitches in a row look the same, and the GPU's word is no proof. If it may
          // have been that, the level is tried once more before it counts as too much
          if (most || doubt === at) { close(at, now, gpu); doubt = null; } else { doubt ??= at; doubted = lost; }
          trial ??= climbed ? null : { from: at, was: beat_, lost, cost: gpu };
          climbed = false;
          return go(fits(gpu, 0.85));
        }
      }
      if (resting > 0) return false;
      beats.push(beat);
      if (cost !== null) costs.push(cost);
      if (beats.length < WINDOW) return false;
      // The GPU's own time counts from when a frame is handed over, and with it
      // the wait for the one before; it is the most a frame can take. So is the
      // time between frames, for a GPU that keeps up with that
      const mid = mean(beats), gpu = costs.length > 5 ? Math.min(middle(costs), mid) : null;
      // one frame dropped in five is seen as a judder, and hardly moves the mean
      const dropped = beats.filter(isLate).length;
      beats = [];
      costs = [];
      if (trial) {
        // the last step down: if it bought nothing, pixels were not what held the
        // frame up. They come back, and the slower beat is what there is
        const { from, was, lost, cost: before } = trial;
        trial = null;
        // (unless the GPU is full still, but less so: then the view has got dearer meanwhile)
        const dearer = gpu !== null && gpu > due * 0.9 && gpu < before * 0.8;
        if (!(dearer && mid < was * 0.93) && (lost ? dropped > lost * 0.6 : mid > was * 0.93)) {
          doubt = null;
          if (lost) borne = Math.max(dropped, lost) * 1.4;
          else due = mid;
          return go(from);
        }
      }
      if (mid < due * 0.8) due = Math.max(SIXTY, mid);
      const slow = mid > due * 1.2;
      if (slow && gpu !== null && gpu < due * 0.9) {
        // the page is held up, or the browser saves power: the GPU is not to blame
        due = mid;
        return false;
      }
      // (once may be a burst of work, and a GPU with half its time to spare drops none)
      rough = !slow && dropped > borne && (gpu === null || gpu > due * 0.6) ? rough + 1 : 0;
      const late = slow || rough > 1;
      if (late && at < levels.length - 1) {
        // straight to what can be drawn in time, with more to spare if it was only
        // sometimes late, or, where nobody can say, far enough to see whether it helps
        const next = gpu === null ? Math.min(at + (climbed ? 1 : 3), levels.length - 1) : fits(gpu, slow ? 0.85 : 0.6);
        close(at, now, gpu ?? mid);
        // (and what was well a moment ago needs no trial)
        trial = climbed ? null : { from: at, was: mid, lost: slow ? 0 : dropped, cost: gpu };
        climbed = false;
        return go(next);
      }
      // room for more: known, or worth a try after a quiet while
      const above = gpu === null ? null : (gpu * load(levels[at - 1] ?? levels[at])) / load(levels[at]), room = above === null ? !late : above < due * 0.78;
      calm = !late && room && dropped < 2 ? calm + 1 : 0;
      if (calm > 40) borne = HITCHES;
      clean = !late && !dropped ? clean + 1 : 0;
      // what has held for half a minute was not too much
      if (clean > 40) shut.delete(at);
      if (doubt !== null && doubt < at && clean >= 4) {
        climbed = true;
        return go(doubt);
      }
      if (doubt === at && clean >= 4) {
        // it was hitches: as many of them are borne from now on
        borne = Math.max(borne, doubted * 1.1);
        doubt = null;
      }
      if (at > 0 && calm >= (gpu === null ? 10 : 4) && open(at - 1, now, above)) {
        climbed = true;
        return go(at - 1);
      }
      if (calm > 1) climbed = false;
      return false;
    },
  };
}
