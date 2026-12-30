// The flights that were left, under the day whose system they are in: for each day
// one loop and one free drift. The module writes a flight down and takes it up
// again (src/keep.blood); here it only lies, with a line that says what it is.
const KEY = /^ephemeris\.flight\.(.+)\.(loop|drift)$/, VERSION = 1, MOST = 8;
const key = (day, mode) => `ephemeris.flight.${day}.${mode}`;

/** `storage` is the page's localStorage, or nothing if it may not be used. */
export function createShelf(storage, day) {
  const read = (name) => {
    try {
      const it = JSON.parse(storage.getItem(name));
      if (it?.v !== VERSION || ![it.state, it.says?.place, it.says?.loop_name, it.says?.clock].every((v) => typeof v === 'string') || !it.state) return null;
      return { ...it, day: KEY.exec(name)[1], mode: KEY.exec(name)[2] };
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
  return {
    /** Lays a flight down in place of the last. False if the browser would not have it. */
    put(mode, bytes, says) {
      let state = '';
      for (let i = 0; i < bytes.length; i += 8192) state += String.fromCharCode(...bytes.subarray(i, i + 8192));
      try {
        storage.setItem(key(day, mode), JSON.stringify({ v: VERSION, at: Date.now(), says, state: btoa(state) }));
        return true;
      } catch { return false; }
    },
    get: (mode) => read(key(day, mode)),
    drop,
    /** The one last left in the system of another day. */
    elsewhere: () => newest(all().map(([, it]) => it).filter((it) => it && it.day !== day))[0] ?? null,
    bytes(it) {
      try { return Uint8Array.from(atob(it.state), (c) => c.charCodeAt(0)); } catch { return new Uint8Array(0); }
    },
  };
}
