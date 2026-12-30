// What the browser keeps for the game: the log of each day, the atlas, how many days
// were charted, the volume. Where it may keep nothing, they last for the visit.
const visit = new Map();
export const store = {
  // (what could not be written is newer than what lies there)
  get(key) { try { return visit.get(key) ?? localStorage.getItem(key); } catch { return null; } },
  set(key, value) { try { localStorage.setItem(key, value); visit.delete(key); } catch { visit.set(key, value); } },
};
