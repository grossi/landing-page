// The screen before the game while it is made ready: seven worlds on their ways
// round a sun, each of which fills in as what draws it is done. What it shows is
// what there is; nothing on it moves only to look busy but the worlds themselves.
const $ = (id) => document.getElementById(id);

/** A response that tells how much of its `all` bytes has come, 0 to 1. (What is sent packed does not say how many they are.) */
export function counted(response, all, tell) {
  if (!response.body || !window.TransformStream) return response;
  let come = 0;
  const count = new TransformStream({ transform(chunk, on) { tell(Math.min(1, (come += chunk.byteLength) / all)); on.enqueue(chunk); } });
  return new Response(response.body.pipeThrough(count), { headers: { 'content-type': 'application/wasm' } });
}

export function createLoading() {
  const screen = $('loading'), worlds = [...screen.querySelectorAll('[data-of]')], shown = new Map();
  let most = 0, open = true;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) screen.querySelector('svg').pauseAnimations();
  const put = (key, value, how) => { if (shown.get(key) !== value) { shown.set(key, value); how(value); } };
  return {
    get open() { return open; },
    /** `share` of the wait is over, 0 to 1; `parts` how much of each world is there; `text` what is being done. */
    tell(share, parts, text) {
      // it never goes back: what is wanted may grow while it is made
      most = Math.max(most, Math.min(1, share));
      put('share', Math.floor(most * 100), (v) => {
        $('loadshare').textContent = `${v}%`;
        screen.style.setProperty('--share', String(v / 100));
        screen.setAttribute('aria-valuenow', String(v));
      });
      put('text', text, (v) => { $('loadtext').textContent = v; });
      worlds.forEach((el, i) => put(i, Math.round((parts?.[i] ?? 0) * 50) / 50, (v) => {
        el.style.setProperty('--made', String(v));
        el.dataset.whole = String(v === 1);
      }));
    },
    show() {
      if (open) return;
      open = true;
      most = 0;
      shown.clear();
      screen.dataset.open = 'true';
    },
    hide() {
      if (!open) return;
      open = false;
      screen.dataset.open = 'false';
    },
  };
}
