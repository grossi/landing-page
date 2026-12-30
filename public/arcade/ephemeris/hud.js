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
  let hoursShown = '';
  /** Marks on the clock's bar the hours that notes have told of. */
  function showHours(hours) {
    const key = hours.join();
    if (key === hoursShown) return;
    hoursShown = key;
    const marks = [];
    for (let i = 0; i < hours.length; i += 2) {
      const mark = document.createElement('i');
      mark.style.left = `${hours[i] * 100}%`;
      mark.style.right = `${(1 - hours[i + 1]) * 100}%`;
      marks.push(mark);
    }
    $('hours').replaceChildren(...marks);
  }
  return {
    write,
    /** What is written there now. */
    said: (id) => written.get(id),
    /** The words, when the game says that they have changed. */
    tell(hud, touch) {
      // a phone has no H
      const keyed = (text) => line(touch ? text.replace('PRESS H', 'TAP THE SPEED') : text);
      for (const id of ['body', 'dist', 'sector', 'contacts', 'clock', 'found', 'lost', 'speed']) write(id, hud[id]);
      write('ping', keyed(hud.ping));
      write('label', keyed(hud.label));
      write('words', hud.note);
      write('loop', hud.loop_name);
      showHours(hud.hours);
      if ($('ping').dataset.alarm !== String(hud.alarm)) $('ping').dataset.alarm = String(hud.alarm);
    },
    /** The sun and the stars go out by themselves; this is only the last breath. */
    veil: (much) => style('dark', 'opacity', much.toFixed(3)),
    /** All that moves with every frame of a flight. `s` is of state.js. */
    show(s, w, h) {
      const { marker } = s;
      style('heat', 'opacity', s.heat.toFixed(2));
      style('ping', 'opacity', s.ping.toFixed(2));
      style('note', 'opacity', s.note.toFixed(2));
      style('scope', 'opacity', marker.shown ? '1' : '0');
      style('arc', 'stroke-dashoffset', (100 - Math.abs(s.ring) * 100).toFixed(1));
      style('arc', 'stroke', s.ring < 0 ? '#ffc985' : '#92f5d4');
      style('tick', 'opacity', marker.strength > 0 && !marker.locked ? (0.25 + 0.75 * marker.strength).toFixed(2) : '0');
      style('tick', 'transform', `rotate(${(-marker.angle).toFixed(3)}rad)`);
      style('marker', 'opacity', marker.locked ? '1' : '0');
      if (marker.locked) style('marker', 'transform', `translate(${((marker.x * 0.5 + 0.5) * w).toFixed(1)}px, ${((0.5 - marker.y * 0.5) * h).toFixed(1)}px)`);
      style('throttle', '--throttle', s.throttle.toFixed(3));
      style('clock', '--remaining', (s.left / 240).toFixed(3));
      $('clock').dataset.warn = s.left <= 20 || written.get('lost') ? 'on' : 'off';
      $('throttle').dataset.burn = String(s.burns);
      $('throttle').setAttribute('aria-pressed', String(s.hovers));
      $('radar').setAttribute('aria-pressed', String(s.radar));
    },
  };
}
