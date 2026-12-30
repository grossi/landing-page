// The flights that were left, under the day whose system they are in: for each day
// one loop and one free drift. The module writes a flight down and takes it up
// again (src/keep.blood); here it only lies, with a line that says what it is.
// The game may be open in two pages: each replaces and takes away only its own flight.
const KEY = /^ephemeris\.flight\.(.+)\.(loop|drift)$/, VERSION = 1, MOST = 8;
const key = (day, mode) => `ephemeris.flight.${day}.${mode}`;

/** `storage` is the page's localStorage, or nothing if it may not be used. */
export function createShelf(storage, day) {
  const read = (name) => {
    try {
      const it = JSON.parse(storage.getItem(name));
      if (it?.v !== VERSION || ![it.state, it.says?.place, it.says?.loop_name, it.says?.clock].every((v) => typeof v === 'string') || !it.state) return null;
      // (the kind of world under it, if there is one)
      const { world } = it.says, says = { ...it.says, world: Number.isInteger(world) && world >= 0 && world < 9 ? world : -1 };
      return { ...it, says, day: KEY.exec(name)[1], mode: KEY.exec(name)[2] };
    } catch { return null; }
  };
  const drop = (mode, of = day) => { try { storage.removeItem(key(of, mode)); } catch { /* nothing lies there */ } };
  const all = () => {
    try { return Object.keys(storage).filter((name) => KEY.test(name)).map((name) => [name, read(name)]); } catch { return []; }
  };
  const newest = (list) => list.sort((a, b) => b.at - a.at);
  // junk goes, and what is left lying for longer than anyone goes back to
  for (const [name, it] of all()) if (!it) try { storage.removeItem(name); } catch { /* it stays */ }
  for (const it of newest(all().map(([, it]) => it)).slice(MOST)) drop(it.mode, it.day);
  // by its mode, the flight of this page: the one that it went on with or laid down last
  const own = new Map(), idOf = (mode) => read(key(day, mode))?.id, moved = (mode) => own.has(mode) && idOf(mode) !== own.get(mode);
  return {
    /** Lays a flight down. The first of a page takes the place of whatever lies there. False if the
     *  browser would not have it, or if it is another page's now. */
    put(mode, bytes, says) {
      if (moved(mode)) return false;
      let state = '';
      for (let i = 0; i < bytes.length; i += 8192) state += String.fromCharCode(...bytes.subarray(i, i + 8192));
      try {
        const at = Date.now(), id = `${at} ${Math.random()}`;
        storage.setItem(key(day, mode), JSON.stringify({ v: VERSION, id, at, says, state: btoa(state) }));
        own.set(mode, id);
        return true;
      } catch { return false; }
    },
    get: (mode) => read(key(day, mode)),
    drop,
    /** Whether the flight of this page was given up, begun anew or gone on with in another. */
    moved,
    /** This page goes on with that one. */
    take: (it) => own.set(it.mode, it.id),
    /** The flight of this page is over: it goes, unless it is another's by now. */
    end(mode) { if (own.has(mode) && !moved(mode)) drop(mode); own.delete(mode); },
    /** No flight is this page's any more: what lies there is for whoever goes on with it. */
    letGo: () => own.clear(),
    /** The one last left in the system of another day. */
    elsewhere: () => newest(all().map(([, it]) => it).filter((it) => it && it.day !== day))[0] ?? null,
    bytes(it) {
      try { return Uint8Array.from(atob(it.state), (c) => c.charCodeAt(0)); } catch { return new Uint8Array(0); }
    },
  };
}
