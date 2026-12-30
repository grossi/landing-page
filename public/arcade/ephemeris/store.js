// What the browser keeps for the game: the log of each day, the atlas, how many days
// were charted, the volume. Where it may keep nothing, they last for the visit.
const visit = new Map();
export const store = {
  get(key) { try { return localStorage.getItem(key) ?? visit.get(key) ?? null; } catch { return visit.get(key) ?? null; } },
  set(key, value) { try { localStorage.setItem(key, value); visit.delete(key); } catch { visit.set(key, value); } },
};
