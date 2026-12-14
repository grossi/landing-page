import * as T from '../vendor/three.module.min.js';
import { newFlight, fly, autopilot, steering, sectors, span, skim, floorAt, clamp } from './flight.js';
import { createView } from './view.js';
import { createAudio } from './audio.js';

const byId = (id) => document.getElementById(id);
const number = (n) => Math.floor(n).toLocaleString('en-US');
const demo = new URLSearchParams(location.search).has('demo');
const arrows = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'KeyW', 'KeyA', 'KeyS', 'KeyD'];
function saved(key) {
  try {
    return localStorage.getItem('meridian.' + key);
  } catch {
    return null;
  }
}
function save(key, value) {
  try {
    localStorage.setItem('meridian.' + key, value);
  } catch {
    /* Private browsing. */
  }
}

export function mount() {
  const canvas = byId('world');
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false });
  if (!gl) {
    byId('error').hidden = false;
    return;
  }
  const view = createView(new T.WebGLRenderer({ canvas, context: gl }));
  const controls = steering();
  const audio = createAudio();
  const lifetime = new AbortController();
  const listen = (target, event, callback) =>
    target.addEventListener(event, callback, { signal: lifetime.signal });
  const pip = new T.Vector3();
  let s = newFlight(),
    mode = demo ? 'play' : 'title';
  let best = Number(saved('best')) || 0,
    muted = saved('muted') === 'true';
  let pointer = null,
    frame = null,
    last = 0,
    clock = 0,
    lock = 0,
    feedback = 0;
  let hidden = false,
    disposed = false,
    simulated = 0;
  const playing = () => mode === 'play';
  function clear() {
    if (pointer && canvas.hasPointerCapture(pointer.id)) canvas.releasePointerCapture(pointer.id);
    pointer = null;
    byId('stick').hidden = true;
    controls.reset();
  }
  function draw() {
    view.draw(s, clock, mode === 'title');
    if (!playing()) return;
    const section = Math.floor(s.d / span);
    byId('score').textContent = number(s.score);
    byId('chain').textContent = s.chain > 1 ? 'Chain ×' + Math.min(s.chain, 8) : '';
    byId('sector').textContent = String(section + 1).padStart(2, '0') + ' / ' + sectors[section % 4];
    byId('progress').style.transform = 'scaleX(' + (s.d % span) / span + ')';
    byId('speed').textContent = Math.round(s.speed * 3.6);
    byId('alt').textContent = s.h.toFixed(1);
    byId('bonus').textContent = s.h <= skim ? 'Skim ×3' : 'Altitude';
    byId('throttle').style.transform = 'scaleX(' + s.speed / 120 + ')';
    byId('level').style.transform = 'scaleX(' + s.h / 27 + ')';
    byId('cells').classList.toggle('critical', s.charge === 1);
    for (const [i, cell] of [...byId('cells').children].entries())
      cell.classList.toggle('lost', i >= s.charge);
    byId('notice').style.opacity = clamp((feedback - s.time) * 4, 0, 1);
    // Show where the current line and clearance intersect the next gate plane.
    const g = s.gates.find((g) => g.i === s.next);
    pip.set(s.x, floorAt(g.d) + s.h, s.d - g.d).project(view.camera);
    byId('sight').style.left = (pip.x + 1) * 50 + '%';
    byId('sight').style.top = (1 - pip.y) * 50 + '%';
    byId('sight').style.opacity = clamp((g.d - s.d - 4) / 16, 0, 1);
  }
  function notify(text, points) {
    feedback = s.time + 1;
    byId('notice').textContent = points ? text + '   +' + number(points) : 'Gate missed   −1 signal';
    byId('notice').classList.toggle('warn', !points);
    audio.chime(s.chain);
  }
  // Sample before changing controls as well as on frames. A tap that starts
  // and ends between draws still gets exactly its share of the ramp.
  function advance(now) {
    if (!playing() || now <= simulated || hidden || document.hidden) return;
    const dt = Math.min(0.1, (now - simulated) / 1000);
    simulated = now;
    fly(s, dt, demo ? autopilot : controls.read, notify);
    if (s.end) setMode('over');
  }
  function tick(now) {
    frame = null;
    const dt = clamp((now - last) / 1000, 0, 0.1);
    last = now;
    clock += dt;
    if (playing()) {
      advance(now);
      if (!playing()) return;
      view.adapt(dt);
      audio.update(s);
    }
    draw();
    frame = requestAnimationFrame(tick);
  }
  function sync() {
    if (frame !== null) cancelAnimationFrame(frame);
    frame = null;
    if (hidden || document.hidden || disposed || (!playing() && mode !== 'title')) return;
    simulated = last = performance.now();
    frame = requestAnimationFrame(tick);
  }
  function setMode(next) {
    clear();
    mode = next;
    document.body.dataset.mode = mode;
    if (playing()) {
      if (!muted && !demo) audio.start();
    } else {
      audio.stop();
      const over = mode === 'over';
      const record = over && Math.floor(s.score) > best;
      if (over) {
        lock = performance.now() + 450;
        if (record && !demo) {
          best = Math.floor(s.score);
          save('best', best);
        }
      }
      byId('reason').textContent = over ? s.end : sectors[Math.floor(s.d / span) % 4];
      byId('headline').textContent = over ? 'Flight over' : 'Paused';
      byId('result').textContent = number(s.score);
      byId('range').textContent = (s.d / 1000).toFixed(2) + ' km';
      byId('count').textContent = s.passed;
      byId('record').textContent = (record ? 'New best   ' : 'Best   ') + number(best);
      byId('tip').textContent =
        s.end === 'Impact' || (!over && s.charge === 3)
          ? 'Avoid orange walls. A close pass earns 350 points.'
          : 'Miss a gate and lose one signal bar. Fly through five in a row to recover it.';
      byId('action').textContent = over ? 'Fly again' : 'Resume';
    }
    sync();
    draw();
  }
  function launch() {
    if (playing() || document.hidden || hidden || performance.now() < lock) return;
    if (mode !== 'paused') {
      feedback = 0;
      s = newFlight(Math.floor(Math.random() * 10000));
    }
    byId('launch').blur();
    setMode('play');
  }
  function pause() {
    if (playing()) setMode('paused');
    else if (mode === 'paused') launch();
  }
  function resize() {
    clear();
    view.resize(innerWidth, innerHeight, devicePixelRatio);
    draw();
  }
  function soundIcon() {
    byId('sound').classList.toggle('muted', muted);
    byId('sound').setAttribute('aria-label', muted ? 'Enable sound' : 'Mute sound');
  }
  function toggleSound() {
    muted = !muted;
    save('muted', muted);
    soundIcon();
    if (muted) audio.stop();
    else if (playing()) audio.start();
  }
  async function fullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      byId('full').hidden = true;
    }
  }
  function interrupt() {
    clear();
    if (playing() && !demo) setMode('paused');
    else sync();
  }
  function dispose() {
    if (disposed) return;
    disposed = true;
    lifetime.abort();
    clear();
    sync();
    audio.stop();
    view.dispose();
  }

  listen(byId('launch'), 'click', launch);
  listen(byId('pause'), 'click', pause);
  listen(byId('sound'), 'click', toggleSound);
  listen(byId('full'), 'click', fullscreen);
  byId('full').hidden = !document.fullscreenEnabled;
  listen(document, 'fullscreenchange', () => {
    byId('full').setAttribute(
      'aria-label',
      document.fullscreenElement ? 'Exit fullscreen' : 'Enter fullscreen'
    );
  });
  listen(window, 'keydown', (e) => {
    if (e.altKey || e.metaKey || e.ctrlKey) return;
    if (arrows.includes(e.code)) {
      if (!playing() || e.repeat || demo) return;
      e.preventDefault();
      advance(e.timeStamp);
      if (!playing()) return;
      if (pointer) clear();
      controls.key(e.code, true);
      return;
    }
    if (e.repeat) return;
    if (e.code === 'KeyP' || e.code === 'Escape') pause();
    if (e.code === 'KeyM') toggleSound();
    if (e.code === 'KeyF' && document.fullscreenEnabled) fullscreen();
    if ((e.code === 'Space' || e.code === 'Enter') && !e.target.closest?.('button,a')) {
      e.preventDefault();
      launch();
    }
  });
  listen(window, 'keyup', (e) => {
    if (!playing() || !arrows.includes(e.code)) return;
    advance(e.timeStamp);
    controls.key(e.code, false);
  });
  listen(canvas, 'pointerdown', (e) => {
    if (!playing() || pointer || e.button !== 0 || demo) return;
    const radius =
      e.pointerType === 'mouse' ? clamp(innerWidth * 0.15, 120, 220) : clamp(innerWidth * 0.23, 76, 110);
    pointer = { x: e.clientX, y: e.clientY, id: e.pointerId, radius };
    // A touch can already have lifted by the time a queued event arrives.
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      clear();
      return;
    }
    Object.assign(byId('stick').style, {
      left: pointer.x + 'px',
      top: pointer.y + 'px',
      width: 2 * radius + 'px',
      height: 2 * radius + 'px',
    });
    byId('stick').hidden = false;
    move(e);
  });
  function move(e) {
    if (!pointer || e.pointerId !== pointer.id) return;
    advance(e.timeStamp);
    if (!pointer) return;
    const dx = (e.clientX - pointer.x) / pointer.radius,
      dy = (e.clientY - pointer.y) / pointer.radius;
    const scale = 50 / Math.max(1, Math.hypot(dx, dy));
    byId('knob').style.left = 50 + dx * scale + '%';
    byId('knob').style.top = 50 + dy * scale + '%';
    controls.pointer(dx, -dy);
  }
  listen(canvas, 'pointermove', move);
  for (const event of ['pointerup', 'lostpointercapture', 'pointercancel']) {
    listen(canvas, event, (e) => {
      if (pointer?.id !== e.pointerId) return;
      advance(e.timeStamp);
      clear();
    });
  }
  listen(window, 'blur', interrupt);
  listen(window, 'resize', resize);
  listen(document, 'visibilitychange', () => (document.hidden ? interrupt() : sync()));
  listen(window, 'pagehide', (e) => {
    if (!e.persisted) return dispose();
    hidden = true;
    interrupt();
  });
  listen(window, 'pageshow', () => {
    hidden = false;
    sync();
  });
  listen(canvas, 'webglcontextlost', (e) => {
    e.preventDefault();
    interrupt();
  });
  listen(canvas, 'webglcontextrestored', resize);
  soundIcon();
  document.body.dataset.mode = mode;
  resize();
  sync();
  return { view, dispose };
}
