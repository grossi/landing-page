import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router';
import {
  LuArrowLeft,
  LuArrowRight,
  LuBookOpen,
  LuCompass,
  LuInfinity,
  LuOrbit,
  LuPlay,
  LuRadar,
  LuRadio,
  LuRotateCcw,
  LuVolume2,
  LuVolumeX,
  LuX,
} from 'react-icons/lu';
import {
  createEphemeris,
  type EphemerisGame,
  type EphemerisHudElements,
  type EphemerisPhase,
  type SurveyResult,
} from 'components/ephemeris/createEphemeris';
import {
  FIND_IDS,
  findNote,
  FINDS,
  forgetLog,
  readCharted,
  readLog,
  resolveSeed,
  withMemory,
  type FindId,
  type StorageLike,
} from 'components/ephemeris/survey';
import { ATLAS_SIZE, expeditions, PLACES } from 'components/ephemeris/expeditions';
import { setPlaying } from 'components/world/opening';
import './Ephemeris.css';

function safeStorage(): StorageLike | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

// Fragments are revealed in the order the player actually heard them.
const recordings: Record<FindId, string> = {
  relay: '“We left the receiver on. If you hear our little tune twice, you’ve come back around.”',
  passenger: '“I lashed my bunk to a comet. From here I can see the two halves of our ship.”',
  wreck: '“No power left. Still, every time the sun goes out, someone lights a lantern.”',
  light: '“I blinked back. On the next morning, long before I lit the lamp, I heard a bell.”',
  bell: '“Five voices, one morning. I think we’ve finally found each other.”',
};

function count(value: number, unit: 'loop' | 'day') {
  return value + ' ' + unit + (value === 1 ? '' : 's');
}

function Ephemeris() {
  const host = useRef<HTMLDivElement>(null);
  const burnZone = useRef<HTMLDivElement>(null);
  const indicator = useRef<HTMLDivElement>(null);
  const journal = useRef<HTMLDialogElement>(null);
  const hud = useRef<Partial<EphemerisHudElements>>({});
  const game = useRef<EphemerisGame | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  // Until the first frame is up, the picture of it under this page shows.
  const [drawn, setDrawn] = useState(false);
  const [phase, setPhase] = useState<EphemerisPhase>('title');
  const [result, setResult] = useState<SurveyResult | null>(null);
  const [outerName, setOuterName] = useState('');
  const [, refreshLog] = useState(0);
  const [reading, setReading] = useState(false);
  const [atlas, setAtlas] = useState(false);
  const openBook = (planets: boolean) => {
    setAtlas(planets);
    setReading(true);
  };
  const [radar, setRadar] = useState(false);
  const [touch, setTouch] = useState(() => window.matchMedia?.('(pointer: coarse)').matches ?? false);
  const seed = useMemo(() => resolveSeed(window.location.search, new Date()), []);
  const storage = useMemo(() => withMemory(safeStorage()), []);
  const [volume, setVolume] = useState(() => {
    const stored = Number(storage.getItem('ephemeris.volume') ?? 0.55);
    return stored >= 0 && stored <= 1 ? stored : 0.55;
  });
  const initialVolume = useRef(volume);
  const lastVolume = useRef(volume || 0.55);
  const log = readLog(storage, seed.label);
  const flying = phase === 'survey' || phase === 'drift';
  const surveying = phase === 'survey';
  const activePlanet = phase === 'drift' ? game.current?.activePlanet() : undefined;
  const order = expeditions.map((_, i) => expeditions.length - 1 - i);
  if (activePlanet !== undefined) {
    order.splice(order.indexOf(activePlanet), 1);
    order.unshift(activePlanet);
  }
  const charted = log.logged.length === FIND_IDS.length;
  const closed = phase === 'closed';
  const day = seed.label;
  const system = seed.daily
    ? `Daily system  /  ${day.slice(0, 4)}.${day.slice(4, 6)}.${day.slice(6)} UTC`
    : `System  /  ${day}`;

  // All HUD nodes stay mounted. The renderer updates only their readings.
  function bind<K extends keyof EphemerisHudElements>(key: K) {
    return (node: EphemerisHudElements[K] | null) => {
      if (node) hud.current[key] = node;
    };
  }

  useEffect(() => {
    let sim: EphemerisGame;
    let frame = 0;
    const show = () => {
      frame = requestAnimationFrame(() => {
        frame = requestAnimationFrame(() => {
          setDrawn(true);
          setPlaying(true);
        });
      });
    };
    try {
      sim = createEphemeris(host.current!, hud.current as EphemerisHudElements, {
        seed,
        storage,
        burnZone: burnZone.current,
        indicator: indicator.current,
        onPhase(next, outcome) {
          setPhase(next);
          setResult(outcome);
        },
        onReady: show,
        onJournal: openBook,
        onRadar: setRadar,
      });
    } catch (error) {
      if (!/WebGL/.test(String(error))) throw error;
      setUnavailable(true);
      setDrawn(true);
      return;
    }
    game.current = sim;
    sim.volume(initialVolume.current);
    setOuterName(sim.outerName);
    const detectTouch = (e: PointerEvent) => {
      if (e.pointerType === 'touch') setTouch(true);
    };
    window.addEventListener('pointerdown', detectTouch);
    return () => {
      window.removeEventListener('pointerdown', detectTouch);
      cancelAnimationFrame(frame);
      setPlaying(false);
      game.current = null;
      sim.dispose();
    };
  }, [seed, storage]);

  useEffect(() => {
    const dialog = journal.current;
    if (!dialog) return;
    game.current?.pause(reading);
    if (reading) dialog.showModal();
    else dialog.close();
  }, [reading]);

  useEffect(() => {
    if (reading) journal.current!.scrollTop = 0;
  }, [reading, atlas]);

  const adjust = (value: number) => {
    setVolume(value);
    if (value) lastVolume.current = value;
    game.current?.volume(value);
    storage.setItem('ephemeris.volume', String(value));
  };
  const audio = (
    <div className="eph-sound">
      <button
        aria-label={volume ? 'Mute sound' : 'Enable sound'}
        onClick={(e) => {
          e.currentTarget.blur();
          adjust(volume ? 0 : lastVolume.current);
        }}
      >
        {volume ? <LuVolume2 /> : <LuVolumeX />}
        <span>Sound {volume ? 'on' : 'off'}</span>
      </button>
      <input
        type="range"
        aria-label="Volume"
        min="0"
        max="1"
        step=".05"
        value={volume}
        onChange={(e) => adjust(Number(e.target.value))}
        onPointerUp={(e) => e.currentTarget.blur()}
      />
    </div>
  );
  const controls = touch ? (
    <>
      <span>Drag to steer</span>
      <i />
      <span>Hold burn to accelerate</span>
    </>
  ) : (
    <>
      <span>
        <kbd>WASD</kbd> or mouse to steer
      </span>
      <i />
      <span>
        Hold <kbd>Space</kbd> or click to burn
      </span>
    </>
  );

  if (unavailable) {
    return (
      <main className="eph-page" data-drawn={drawn}>
        <title>EPHEMERIS · Gabriel Rossi</title>
        <section className="eph-menu">
          <div className="eph-top">
            <Link to="/projects#ephemeris"><LuArrowLeft aria-hidden />Projects</Link>
          </div>
          <div className="eph-launch">
            <h1>Ephemeris</h1>
            <p>This game needs WebGL 2. Enable hardware acceleration and reload.</p>
          </div>
        </section>
      </main>
    );
  }
  return (
    <main className="eph-page" data-drawn={drawn} data-phase={phase} data-touch={touch}>
      <title>EPHEMERIS · Gabriel Rossi</title>
      <div className="eph-world" ref={host} />
      <div className="eph-dark" ref={bind('dark')} />
      <div className="eph-shade" />

      <div className="eph-flight" hidden={!flying}>
        <div className="eph-location">
          <LuOrbit />
          <div>
            <span ref={bind('sector')} />
            <strong ref={bind('body')} />
            <span ref={bind('dist')} />
          </div>
        </div>
        <div className="eph-clock" hidden={!surveying}>
          <span ref={bind('loop')} />
          <strong ref={bind('clock')} />
        </div>
        <div className="eph-ping" ref={bind('ping')} role="status" hidden={!radar} />
        <div className="eph-scope" ref={bind('scan')} hidden={!radar}>
          <div className="eph-receiver">
            <LuRadio />
            <span ref={bind('scanLabel')} />
          </div>
          <svg viewBox="0 0 132 132" aria-hidden="true">
            <g fill="none" stroke="currentColor">
              <circle cx="66" cy="66" r="58" strokeDasharray="1 7.1" strokeWidth="4" opacity=".55" />
              <circle cx="66" cy="66" r="63" strokeDasharray="80 19" strokeDashoffset="-9" opacity=".65" />
              <path d="M60 66h12 M66 60v12" />
              <circle
                ref={bind('scanArc')}
                cx="66"
                cy="66"
                r="62"
                strokeWidth="4"
                pathLength={100}
                strokeDasharray="100"
                strokeDashoffset="100"
                stroke="#92f5d4"
                transform="rotate(-90 66 66)"
              />
            </g>
          </svg>
          <div className="eph-tick" ref={bind('scanTick')}>
            <i />
          </div>
        </div>
        <div className="eph-marker" ref={bind('marker')} hidden={!radar}>
          <span ref={bind('markerGlyph')} />
          <span ref={bind('markerLabel')} />
        </div>
        <button
          className="eph-speed"
          ref={bind('speed')}
          disabled={surveying}
          title={surveying ? 'Speed' : 'Toggle hover (H)'}
          aria-keyshortcuts={surveying ? undefined : 'H'}
          onClick={(e) => {
            e.currentTarget.blur();
            game.current?.toggleHover();
          }}
        />
        <div className="eph-burn" ref={burnZone} hidden={!touch}>
          Burn
        </div>
        <div className="eph-stick" ref={indicator} hidden />
        <div className="eph-instruments">
          <button
            onClick={(e) => {
              e.currentTarget.blur();
              game.current?.menu();
            }}
          >
            <LuArrowLeft />
            {touch ? 'Menu' : 'Esc · Menu'}
          </button>
          {flying && audio}
        </div>
        <div className="eph-tools">
          <button
            className="eph-radar"
            aria-pressed={radar}
            aria-keyshortcuts="R"
            onClick={(e) => {
              e.currentTarget.blur();
              game.current?.toggleRadar();
            }}
          >
            <LuRadar />
            Radar
            {!touch && <kbd>R</kbd>}
          </button>
          <button
            className="eph-log"
            aria-label="Ship’s log"
            aria-keyshortcuts="L"
            onClick={(e) => {
              e.currentTarget.blur();
              openBook(phase === 'drift' && !!game.current?.visited.size);
            }}
          >
            <LuBookOpen />
            <span ref={bind('contacts')} />
            {!touch && <kbd>L</kbd>}
          </button>
        </div>
      </div>

      {!flying && (
        <section className="eph-menu">
          <div className="eph-top">
            <Link to="/projects#ephemeris">
              <LuArrowLeft aria-hidden />
              Projects
            </Link>
            {audio}
          </div>
          <div className="eph-launch">
            <div className="eph-day">
              <LuOrbit />
              {system}
            </div>
            <h1>{closed ? (result?.charted ? 'System charted' : 'The dark came in') : 'Ephemeris'}</h1>
            <div className="eph-rule">
              <i />
            </div>
            {closed && result ? (
              <p>
                {result.charted
                  ? `All five signals in ${count(result.charted.loops, 'loop')}. ${count(readCharted(storage), 'day')} charted.`
                  : `Loop ${result.loop} ended. ${result.logged.length} of 5 signals logged.`}
                <br />
                {result.charted
                  ? `Personal best · ${count(result.charted.best, 'loop')}`
                  : result.loggedNow.length
                    ? `New recordings · ${result.loggedNow.map((id) => FINDS[id].label.toLowerCase()).join(', ')}`
                    : 'Your log survives the dark.'}
              </p>
            ) : (
              <p>
                Five signals. Four minutes until dark.
                <br />
                Each loop keeps what you discover.
              </p>
            )}
            <div className="eph-actions">
              <button className="eph-primary" onClick={() => game.current?.start('survey')}>
                <LuPlay fill="currentColor" />
                {charted ? 'Chart again' : log.loops ? 'Next loop' : 'Begin loop'}
              </button>
              <button
                className="eph-free"
                onClick={() => game.current?.start('drift')}
                title="Explore without a clock"
              >
                <LuInfinity /> Free drift
              </button>
            </div>
            <div className="eph-sub">
              <button className="eph-explore" onClick={() => openBook(true)}>
                <LuCompass /> Explore planets
              </button>
              <button onClick={() => openBook(false)}>
                <LuBookOpen /> {log.loops ? `Ship’s log · ${log.logged.length}/5` : 'Flight guide'}
              </button>
              {(log.loops > 0 || !!game.current?.visited.size) && (
                <button
                  onClick={(e) => {
                    e.currentTarget.blur();
                    forgetLog(storage, day);
                    game.current?.forgetAtlas();
                    setResult(null);
                    game.current?.menu();
                    refreshLog((n) => n + 1);
                  }}
                >
                  <LuRotateCcw /> Forget today
                </button>
              )}
            </div>
          </div>
          <div className="eph-legend">{controls}</div>
          {!closed && (
            <div className="eph-coordinate">
              <LuCompass />
              {outerName} <span> / VII</span>
            </div>
          )}
        </section>
      )}

      <dialog
        className="eph-book"
        ref={journal}
        aria-labelledby="eph-log-title"
        onCancel={() => setReading(false)}
        onKeyDown={(e) => {
          if (e.code === 'KeyL' && !e.repeat) setReading(false);
        }}
      >
        <button aria-label="Close log" className="eph-close" onClick={() => setReading(false)}>
          <LuX />
        </button>
        <div className="eph-day">
          <LuBookOpen />
          {flying ? 'Flight paused' : system}
        </div>
        <nav className="eph-pages" aria-label="Ship’s log">
          <button aria-pressed={!atlas} onClick={() => setAtlas(false)}>
            <LuRadio /> Flight log
          </button>
          <button aria-pressed={atlas} onClick={() => setAtlas(true)}>
            <LuCompass /> Planets
          </button>
        </nav>
        {atlas ? (
          <>
            <h2 id="eph-log-title">Planet atlas</h2>
            <p>
              {surveying
                ? 'These places are open in every loop. For a direct approach, choose Explore planets from the menu.'
                : 'Start above the clouds in Free drift. Follow the lamps through the mountain, then look for a turn at the far opening.'}{' '}
              Beyond each mountain pass, follow the gliders to a glowing roost.
              {!surveying && (touch ? ' Tap the speed gauge to hover.' : ' Press H to hover.')}
            </p>
            <div className="eph-day">
              {game.current?.visited.size ?? 0} / {ATLAS_SIZE} places found
            </div>
            <div className="eph-atlas">
              {order.map((type) => {
                const route = expeditions[type];
                const found = route.stops.filter((_, j) => game.current?.visited.has(type * PLACES + j));
                return (
                  <section key={route.name} data-world={type}>
                    <button
                      disabled={surveying}
                      onClick={() => {
                        setReading(false);
                        game.current?.start('drift', type);
                      }}
                    >
                      <i />
                      <span>
                        <small>
                          {game.current?.planetNames[type]} · {found.length}/{route.stops.length}
                        </small>
                        <strong>{route.name}</strong>
                        {route.biome}
                      </span>
                      {!surveying && <LuArrowRight />}
                    </button>
                    {found.map(([name, text]) => (
                      <details key={name}>
                        <summary>{name}</summary>
                        <p>{text}</p>
                      </details>
                    ))}
                  </section>
                );
              })}
            </div>
          </>
        ) : (
          <>
            <h2 id="eph-log-title">{log.loops ? 'Ship’s log' : 'Flight guide'}</h2>
            <p>
              {touch
                ? 'Drag to steer. Hold BURN to accelerate.'
                : 'Steer with the mouse, WASD or arrows. Hold Space or the mouse button to burn.'}
            </p>
            <p>
              {touch ? 'Tap Radar' : 'Press R or select Radar'} to show or hide the gold pointer and listen
              for signals. Release the burn within 600 km to record a signal. Match its speed if it moves.
              Recordings continue with Radar off.
            </p>
            <p>
              At four minutes the sky goes dark. Your recordings stay for the day. Free drift has no clock or
              signals. Its Radar points to planetary landmarks. Fly low through the lights to add a place to
              your planet atlas. {touch ? 'Tap the speed gauge' : 'Press H'} to hover in Free drift. Pitch up
              and burn to climb back into space.
            </p>
            {log.logged.map((id) => (
              <article key={id}>
                <h3>
                  <LuRadio />
                  {FINDS[id].label}
                </h3>
                <p>{recordings[id]}</p>
                {game.current && <small>{findNote(id, game.current.places, game.current.schedule)}</small>}
              </article>
            ))}
          </>
        )}
        <button className="eph-primary" onClick={() => setReading(false)}>
          {flying ? 'Resume flight' : 'Back'}
          <LuArrowRight />
        </button>
      </dialog>
    </main>
  );
}

export default Ephemeris;
