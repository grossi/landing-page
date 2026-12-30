// The readouts over the picture. The page is only touched where something has changed.
const $ = (id) => document.getElementById(id);

export function createHud() {
  const written = new Map(), styled = new Map();
  const write = (id, value) => { if (written.get(id) !== value) { written.set(id, value); $(id).textContent = value; } };
  const style = (id, property, value) => {
    const key = id + property;
    if (styled.get(key) !== value) { styled.set(key, value); $(id).style.setProperty(property, value); }
  };
  /** So that a line breaks between its parts, after the dot, and not inside a short one. */
  const line = (text) => text.split(' · ').map((part) => (part.length < 27 ? part.replaceAll(' ', '\u00a0') : part)).join('\u00a0· ');
  return {
    write,
    /** The words, when the game says that they have changed. */
    tell(hud, touch) {
      // a phone has no H
      const keyed = (text) => line(touch ? text.replace('PRESS H', 'TAP THE SPEED') : text);
      for (const id of ['body', 'dist', 'sector', 'found', 'speed']) write(id, hud[id]);
      write('ping', keyed(hud.ping));
      write('label', keyed(hud.label));
      write('words', hud.note);
      if ($('ping').dataset.alarm !== String(hud.alarm)) $('ping').dataset.alarm = String(hud.alarm);
    },
    /** All that moves with every frame of a flight. `s` is of state.js. */
    show(s, w, h) {
      const { marker } = s;
      style('heat', 'opacity', s.heat.toFixed(2));
      style('ping', 'opacity', s.ping.toFixed(2));
      style('note', 'opacity', s.note.toFixed(2));
      style('scope', 'opacity', marker.shown ? '1' : '0');
      style('tick', 'opacity', marker.strength > 0 && !marker.locked ? (0.25 + 0.75 * marker.strength).toFixed(2) : '0');
      style('tick', 'transform', `rotate(${(-marker.angle).toFixed(3)}rad)`);
      style('marker', 'opacity', marker.locked ? '1' : '0');
      if (marker.locked) style('marker', 'transform', `translate(${((marker.x * 0.5 + 0.5) * w).toFixed(1)}px, ${((0.5 - marker.y * 0.5) * h).toFixed(1)}px)`);
      style('throttle', '--throttle', s.throttle.toFixed(3));
      $('throttle').dataset.burn = String(s.burns);
      $('throttle').setAttribute('aria-pressed', String(s.hovers));
      $('radar').setAttribute('aria-pressed', String(s.radar));
    },
  };
}
