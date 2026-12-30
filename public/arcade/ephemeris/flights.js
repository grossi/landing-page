// The flight at hand and those that were left: when one is laid on the shelf, which one
// the title offers, and what it says of it.

/** Which system a flight of the day `of` is in, for whoever is in that of `day`. */
function systemOf(of, day, today) {
  if (of === day) return '';
  const date = /^(\d{4})(\d\d)(\d\d)$/.exec(of), yesterday = new Date(Date.now() - 864e5).toISOString().slice(0, 10).replaceAll('-', '');
  if (of === yesterday) return ' in yesterday’s system';
  return of === today ? ' in today’s system' : date ? ` in the system of ${date.slice(1).join('.')}` : ` in the system ${of}`;
}

/** `mode()` is 'loop' or 'drift', or null when nothing flies. */
export function createFlights({ module, game, shelf, day, today, mode }) {
  let left = null, under = null, since = 0;
  /** Lays the flight at hand on the shelf. False if it cannot be kept. */
  function keep() {
    since = 0;
    const kept = mode() && module.putDown(game);
    return !!kept && shelf.put(mode(), kept, JSON.parse(module.text(game, 6)));
  }
  return {
    keep, drop: shelf.drop, end: shelf.end, letGo: shelf.letGo,
    keepIfFlown() { if (since > 0) keep(); },
    /** Whether the flight at hand is no longer this page's: see shelf.js. */
    get moved() { return !!mode() && shelf.moved(mode()); },
    /** Seconds have gone by in flight. One is kept every few of them, for a page that is gone without a word. */
    flown(dt) { if ((since += dt) > 4) keep(); },
    /** The flight the title offers first, and a drift that lies under a loop. */
    get left() { return left; },
    get under() { return under; },
    /** Sees what can be gone on with. A flight of another version is let go of, unseen. */
    look() {
      const known = (it) => {
        if (!it || module.knows(game, shelf.bytes(it))) return it;
        shelf.drop(it.mode, it.day);
        return null;
      };
      const loop = known(shelf.get('loop')), drift = known(shelf.get('drift'));
      left = loop ?? drift ?? known(shelf.elsewhere());
      under = loop && drift;
    },
    forget() { left = under = null; },
    /** Goes on with it, as it was. False if it cannot. */
    takeUp(it) {
      const taken = module.takeUp(game, shelf.bytes(it), true);
      if (taken) shelf.take(it); else shelf.drop(it.mode);
      return taken;
    },
    /** Where it was, in a sentence, and how much there is left of it. */
    describe: ({ says, mode, day: of }) => (mode === 'loop'
      ? [`${says.run ? 'A run' : `Loop ${says.loop_name.replace(/\D+/, '')}`}${systemOf(of, day, today)} waits ${says.place}.`, `${says.clock} until dark, ${says.logged} of 5 signals logged.`]
      : [`A free drift${systemOf(of, day, today)} waits ${says.place}.`, 'It has no clock.']),
  };
}
