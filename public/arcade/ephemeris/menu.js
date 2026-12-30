// The screens round a flight: the title and the end of a loop, the ship's log with its
// atlas, and the pause. What they lead to is the page's: host.js.
import { store } from './store.js';

const $ = (id) => document.getElementById(id);
/** How many days have been charted, across all of them. */
const CHARTED = 'ephemeris.charted';
const chartedDays = () => Number(store.get(CHARTED)) || 0;
export const countDay = () => store.set(CHARTED, String(chartedDays() + 1));

const count = (n, unit) => `${n} ${unit}${n === 1 ? '' : 's'}`;
const made = (tag, content, props = {}) => Object.assign(document.createElement(tag), { textContent: content, ...props });
const lower = (text) => `${text[0].toLowerCase()}${text.slice(1)}`;

/** `say(what)` is what the module says, parsed; `phase()` which screen or flight there is; `on` has what the buttons do. */
export function createMenu({ say, phase, flights, hud, system, daily, on }) {
  const inFlight = () => phase() === 'survey' || phase() === 'drift';
  let open = false;

  /** The two lines under the title. */
  function lines({ log, record, next }, end) {
    const best = record ? `Best run · ${record}` : 'Now that you know where they are: all five, in one loop.', days = `${count(chartedDays(), 'day')} charted.`;
    if (!end) {
      if (log.logged.length === 5) return ['Today’s system is charted.', best];
      return log.loops ? [`${log.logged.length} of 5 signals logged.`, next] : ['Five signals. Four minutes until dark.', 'Each loop keeps what you discover.'];
    }
    if (end.run) return end.charted ? [`${end.time}, start to finish.`, end.beaten ? 'Your best yet.' : best] : [`${end.logged} of 5 before the dark.`, best];
    if (!end.charted) return [`Loop ${end.loop_number} ended. ${end.logged} of 5 signals logged.`, end.next];
    return end.now.length === 5 ? [`All five signals in one loop, in ${end.time}. ${days}`, 'Can you beat it?'] : [`All five signals in ${count(log.loops, 'loop')}. ${days}`, best];
  }
  function show() {
    const book = say(2), { log, worlds } = book, end = phase() === 'closed' ? say(1) : null;
    $('title').textContent = !end ? 'Ephemeris' : end.run && end.charted ? 'All five, in one' : end.charted ? 'System charted' : 'The dark came in';
    // a flight that was left comes first, before all that is new
    if (end) flights.forget(); else flights.look();
    const { left, under } = flights, [first, second] = left ? flights.describe(left) : lines(book, end);
    $('blurb').replaceChildren(first, document.createElement('br'), second);
    $('again').hidden = !left;
    $('begin').className = left ? 'eph-free' : 'eph-primary';
    $('begin').textContent = left?.mode === 'loop' && left.day === daily.day ? 'Start over' : log.logged.length === 5 ? 'One-loop run' : log.loops ? 'Next loop' : 'Begin loop';
    $('free').textContent = under ? 'Back to drift' : 'Free drift';
    $('home').hidden = daily.day === daily.today;
    $('guide').textContent = log.loops ? `Ship’s log · ${log.logged.length}/5` : 'Flight guide';
    $('forget').hidden = !log.loops && !worlds.some((w) => w.found.some(Boolean));
    $('outer').textContent = worlds[6].name;
    $('coordinate').hidden = $('legend').hidden = !!end;
  }

  /** One world of the atlas: what it does, what knowing it is worth, and what was found there. */
  function entry(w, i) {
    const section = made('section', ''), known = w.found.filter(Boolean).length, gift = lower(w.gift);
    section.dataset.world = i;
    const go = made('button', '', { disabled: phase() === 'survey', onclick: () => { close(); on.visit(i); } }), label = made('span', '');
    label.append(made('small', `${w.name} · ${known}/${w.stops.length}`), made('strong', w.route), w.biome);
    go.append(made('i', ''), label);
    section.append(go, made('p', w.rule.toLowerCase().replace(/(^|· )(.)/g, (_, dot, c) => dot + c.toUpperCase()), { className: 'eph-rule-of' }),
      made('p', w.has_gift ? `Yours in every loop: ${gift}` : `Find ${Math.max(0, 5 - known)} more here, and in every loop: ${gift}`, { className: `eph-gift${w.has_gift ? ' eph-yours' : ''}` }));
    w.stops.forEach((stop, k) => {
      if (!w.found[k]) return;
      const details = made('details', '');
      details.append(made('summary', stop.name), made('p', stop.note));
      section.append(details);
    });
    return section;
  }
  function openBook(planets) {
    open = true;
    on.reading();
    const { entries, log, worlds } = say(2);
    $('booktitle').textContent = planets ? 'Planet atlas' : log.loops ? 'Ship’s log' : 'Flight guide';
    $('bookwhere').textContent = inFlight() ? 'Flight paused' : system;
    $('resume').textContent = inFlight() ? 'Resume flight' : 'Back';
    $('pagelog').setAttribute('aria-pressed', String(!planets));
    $('pageatlas').setAttribute('aria-pressed', String(planets));
    $('guidetext').hidden = planets;
    if (planets) {
      const atlas = made('div', '', { className: 'eph-atlas' });
      atlas.append(...worlds.map(entry).reverse());
      $('bookbody').replaceChildren(made('p', 'Start above any world in Free drift, with no clock. The radar, R, points to its first place. What you read there says where the others are.'), atlas);
    } else {
      $('bookbody').replaceChildren(...entries.map((x) => {
        const article = made('article', '');
        article.append(made('h3', x.name), made('small', x.note));
        return article;
      }));
    }
    // what was found comes before how to fly
    if (entries.length) $('bookbody').after($('guidetext')); else $('guidetext').after($('bookbody'));
    if (!$('book').open) $('book').showModal();
    $('book').scrollTop = 0;
  }
  const close = () => $('book').close();
  /** The clock stops until the pilot goes on; or the loop is given up. */
  function pause() {
    open = true;
    on.reading();
    const loop = phase() === 'survey', kept = flights.keep();
    $('pausewhere').textContent = loop ? `${hud.said('loop')}  /  ${hud.said('clock')} left` : 'Free drift';
    $('pausetext').textContent = kept ? `${loop ? 'The clock has stopped, and this flight is kept.' : 'This flight is kept.'} Leave it, or close the page: it waits here as you see it.`
      : `${loop ? 'The clock has stopped.' : ''} This browser keeps nothing for the page, so a flight that you leave is lost. What you have found is not.`;
    $('leave').textContent = kept ? 'Save and leave' : 'Leave';
    $('giveup').hidden = !loop || !kept;
    $('pause').showModal();
    // not the button: a Space still held for the burn would press it
    $('pause').focus();
  }

  const click = (id, fn) => $(id).addEventListener('click', (ev) => { ev.currentTarget.blur(); fn(); });
  // (on the burn the mouse is the stick, wherever it is: an instrument it happens to be on is not meant)
  const instrument = (id, fn) => click(id, () => { if (!on.steering()) fn(); });
  document.querySelectorAll('[data-system]').forEach((el) => { el.textContent = system; });
  click('again', () => on.goOn(flights.left));
  click('begin', on.begin);
  click('free', () => (flights.under ? on.goOn(flights.under) : on.drift()));
  click('home', on.home);
  click('explore', () => openBook(true));
  click('guide', () => openBook(false));
  click('forget', on.forget);
  instrument('menuback', pause);
  instrument('radar', on.radar);
  instrument('throttle', on.hover);
  instrument('logbook', () => openBook(phase() === 'drift'));
  click('goon', () => $('pause').close());
  click('leave', () => { $('pause').close(); on.leave(); });
  click('giveup', () => { $('pause').close(); on.giveUp(); });
  click('pagelog', () => openBook(false));
  click('pageatlas', () => openBook(true));
  click('resume', close);
  click('close', close);
  $('book').addEventListener('keydown', (ev) => { if (ev.code === 'KeyL' && !ev.repeat && !ev.ctrlKey && !ev.metaKey && !ev.altKey) { ev.preventDefault(); close(); } });
  for (const id of ['book', 'pause']) {
    // (its event comes a little after it has closed, and by then another may be open)
    $(id).addEventListener('close', () => { if (!$('book').open && !$('pause').open) { open = false; on.back(); } });
  }
  return {
    show, openBook, pause,
    close() { $('book').close(); $('pause').close(); },
    /** Whether something is being read, and the clock stands still for it. */
    get open() { return open; },
  };
}
