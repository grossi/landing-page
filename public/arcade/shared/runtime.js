/** The held keys, and every press of a key or pointer. State is stable for the whole mount. */
export function createInput({ onPress } = {}) {
  const input = { keys: {}, dispose };
  const listeners = [];
  function listen(target, type, handler) {
    target.addEventListener(type, handler);
    listeners.push(() => target.removeEventListener(type, handler));
  }
  function reset() {
    for (const key in input.keys) input.keys[key] = false;
  }
  listen(window, 'keydown', e => {
    if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
    input.keys[e.code] = true;
    if (!e.repeat) onPress?.(e);
  });
  listen(window, 'keyup', e => { input.keys[e.code] = false; });
  listen(window, 'pointerdown', e => onPress?.(e));
  listen(window, 'blur', reset);
  listen(window, 'pointercancel', reset);
  listen(window, 'touchcancel', reset);
  listen(document, 'visibilitychange', () => { if (document.hidden) reset(); });
  function dispose() { for (const remove of listeners) remove(); listeners.length = 0; reset(); }
  return input;
}

/**
 * Pause entirely while hidden; reset elapsed time when returning from a tab or bfcache.
 * A tick that returns false says the next frame would look the same: drawing stops until
 * wake(). Showing the tab again or a restored WebGL context draws once more by itself.
 */
export function startLoop(tick) {
  let frame = null;
  let last = performance.now();
  let pageHidden = false;
  let disposed = false;
  function draw(now) {
    frame = null;
    const dt = Math.max(0, Math.min((now - last) / 1000, 0.05));
    last = now;
    // A frame without elapsed time (the first one back from a tab switch) moves nothing and proves nothing.
    const still = tick(dt, now) === false && dt > 0;
    if (!still && !disposed && !document.hidden && !pageHidden) frame = requestAnimationFrame(draw);
  }
  function sync() {
    if (disposed || document.hidden || pageHidden) {
      if (frame !== null) cancelAnimationFrame(frame);
      frame = null;
    } else if (frame === null) {
      last = performance.now();
      frame = requestAnimationFrame(draw);
    }
  }
  const hide = () => { pageHidden = true; sync(); };
  const show = () => { pageHidden = false; sync(); };
  document.addEventListener('visibilitychange', sync);
  window.addEventListener('pagehide', hide);
  window.addEventListener('pageshow', show);
  // Fired at the canvas and does not bubble, hence the capture phase.
  window.addEventListener('webglcontextrestored', sync, true);
  sync();
  return {
    /** Draw again after a still picture; no effect while already running. */
    wake: sync,
    dispose() {
      disposed = true;
      sync();
      document.removeEventListener('visibilitychange', sync);
      window.removeEventListener('pagehide', hide);
      window.removeEventListener('pageshow', show);
      window.removeEventListener('webglcontextrestored', sync, true);
    },
  };
}

/** Text reads don't measure layout; avoid replacing an unchanged text node. */
export function setText(element, text) {
  if (element.textContent !== text) element.textContent = text;
}
