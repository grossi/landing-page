// The flights that were left, one for each day, under the day whose system it is in. The
// module writes a flight down and takes it up again (src/keep.blood); here it only lies.
// The game may be open in two pages: each replaces and takes away only its own flight.
// The pages may be of two builds. So the format of a flight (KEEP_VERSION in src/keep.blood, and a test holds the two together) is part of its name: a page
// looks only at the names that it knows, and leaves all others where they lie. Up to 2027-01-02 a name had no format. Those are still read, and one of them
// makes room for what comes after it.
const FORMAT = 6, KEY = new RegExp(`^ephemeris\\.flight\\.([^.]+)(\\.${FORMAT})?$`), VERSION = 2, MOST = 8;
const plain = (day) => `ephemeris.flight.${day}`, key = (day) => `${plain(day)}.${FORMAT}`;
/** What the game kept while it still was a loop of four minutes. Nothing reads it now. */
const OF_THE_LOOP = /^ephemeris\.(log\..+|atlas\..+|flight\..+\.(loop|drift)|charted|forgot)$/;

/** `storage` is the page's localStorage, or nothing if it may not be used. */
export function createShelf(storage, day) {
  const read = (name) => {
    try {
      const it = JSON.parse(storage.getItem(name));
      if (it?.v !== VERSION || typeof it.state !== 'string' || !it.state) return null;
      // (the kind of world under it, if there is one)
      return { ...it, world: Number.isInteger(it.world) && it.world >= 0 && it.world < 9 ? it.world : -1, day: KEY.exec(name)[1], name };
    } catch { return null; }
  };
  /** Whether a later build has laid it down in a way of its own: that is no junk. */
  const later = (name) => { try { return JSON.parse(storage.getItem(name)).v > VERSION; } catch { return false; } };
  const remove = (name) => { try { storage.removeItem(name); } catch { /* it stays, or nothing lies there */ } };
  const drop = () => { remove(key(day)); remove(plain(day)); };
  const names = () => { try { return Object.keys(storage); } catch { return []; } };
  const all = () => names().filter((name) => KEY.test(name)).map((name) => [name, read(name)]);
  const newest = (list) => list.filter(Boolean).sort((a, b) => b.at - a.at);
  const lying = () => newest(all().map(([, it]) => it));
  // junk goes, and what is left lying for longer than anyone goes back to
  for (const name of names()) if (OF_THE_LOOP.test(name)) remove(name);
  for (const [name, it] of all()) if (!it && !later(name)) remove(name);
  // (of a day there may be two: one that a build from before the names had a format has laid down, and one of this)
  const days = [...new Set(lying().map((it) => it.day))].slice(0, MOST);
  for (const it of lying()) if (!days.includes(it.day)) remove(it.name);
  // the flight of this page: the one that it went on with or laid down last
  let own = null;
  const moved = () => own !== null && read(own.name)?.id !== own.id;
  return {
    /** Lays a flight down. The first of a page takes the place of whatever lies there. False if the
     *  browser would not have it, or if it is another page's now. */
    put(bytes, world) {
      if (moved()) return false;
      let state = '';
      for (let i = 0; i < bytes.length; i += 8192) state += String.fromCharCode(...bytes.subarray(i, i + 8192));
      const at = Date.now(), id = `${at} ${Math.random()}`, it = JSON.stringify({ v: VERSION, id, at, world, state: btoa(state) });
      // The first time it takes the place of what lies under the old name too, or goes there if there is no room for both. After that, what comes to lie
      // there is of a page of an older build, and that one's own
      const first = own?.name !== key(day);
      for (const name of first ? [key(day), plain(day)] : [key(day)]) {
        try { storage.setItem(name, it); } catch { continue; }
        own = { id, name };
        if (first && name === key(day)) remove(plain(day));
        return true;
      }
      return false;
    },
    drop,
    /** Whether the flight of this page was given up, begun anew or gone on with in another. */
    moved,
    /** This page goes on with that one. */
    take({ id, name }) { own = { id, name }; },
    /** No flight is this page's any more: what lies there is for whoever goes on with it. */
    letGo() { own = null; },
    /** All that were left, in the order in which they are to be offered: those of this day first, and the last one before the others. */
    offers() { const all = lying(); return [...all.filter((it) => it.day === day), ...all.filter((it) => it.day !== day)]; },
    bytes(it) {
      try { return Uint8Array.from(atob(it.state), (c) => c.charCodeAt(0)); } catch { return new Uint8Array(0); }
    },
  };
}
