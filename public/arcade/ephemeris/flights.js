// The flight at hand and those that were left: when one is laid on the shelf, and which
// one the title offers.

/** `flying()` is whether there is one at hand, `world()` the kind of the world under it, or -1. */
export function createFlights({ module, game, shelf, flying, world }) {
  let left = null, since = 0;
  /** Those that could not be gone on with after all, by their `id`. */
  const refused = new Set();
  /** Lays the flight at hand on the shelf. False if it cannot be kept. */
  function keep() {
    since = 0;
    const kept = flying() && module.putDown(game);
    return !!kept && shelf.put(kept, world());
  }
  /** Whether this page can go on with it. One that it cannot stays where it is: it may be damaged, or of a build that knows more than this one. */
  const known = (it) => !refused.has(it.id) && module.knows(game, shelf.bytes(it));
  return {
    keep, letGo: shelf.letGo,
    keepIfFlown() { if (since > 0) keep(); },
    /** Whether the flight at hand is no longer this page's: see shelf.js. */
    get moved() { return flying() && shelf.moved(); },
    /** Seconds have gone by in flight. One is kept every few of them, for a page that is gone without a word. */
    flown(dt) { if ((since += dt) > 4) keep(); },
    /** The flight the title offers: of this day, or the last of another. */
    get left() { return left; },
    /** Sees what can be gone on with: the first that is whole, whatever lies before it. */
    look() { left = shelf.offers().find(known) ?? null; },
    /** Gives up the one of this day. One of another day stays where it lies. */
    drop: () => shelf.drop(),
    /** Goes on with it, as it was. False if it cannot. */
    takeUp(it) {
      const taken = module.takeUp(game, shelf.bytes(it), true);
      if (taken) shelf.take(it); else refused.add(it.id);
      return taken;
    },
  };
}
