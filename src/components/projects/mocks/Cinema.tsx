import { useEffect, useRef } from 'react';
import { LuCirclePlay, LuArrowUpRight, LuPlay, LuX } from 'react-icons/lu';
import { projects, hoppingHome } from 'data/projects';
import { Arrows, Art, groupOf, label, Nav, Open, ordinal, useDeck } from './shared';
import bridge from './art/bridge.webp';
import gate from './art/gate.webp';
import footage from './art/pilgrimage.webm';
import './cinema.css';

export default function Cinema() {
  const { p, index, select, turn } = useDeck();
  const rail = useRef<HTMLDivElement>(null);
  const movie = useRef<HTMLDialogElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const list = rail.current;
    if (!list) return;
    const thumb = list.children[index] as HTMLElement;
    list.scrollTo({
      left: thumb.offsetLeft - (list.clientWidth - thumb.offsetWidth) / 2,
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    });
  }, [index]);
  return (
    <>
      <div className="cinematic" key={p.slug} aria-hidden="true">
        {p !== hoppingHome && (
          <div className="backdrop">
            <Art p={p} small />
          </div>
        )}
        <Art p={p} first={bridge} />
      </div>
      <Nav>
        <i aria-hidden="true" />
        <span>ROSSI</span>
      </Nav>
      <main>
        <article aria-live="polite" key={p.slug}>
          <div className="credit">
            <i />
            {p === hoppingHome ? 'Featured demo' : groupOf(p).title} <span>/</span>{' '}
            {p === hoppingHome ? 'Rust + WASM' : p.kind}
          </div>
          <h1>{p.name}</h1>
          <p>{p.line}</p>
          <div className="cinema-links">
            <Open p={p}>
              {p.link.label === 'PLAY' ? <LuPlay fill="currentColor" /> : <LuArrowUpRight />}
              {label(p)}
            </Open>
            {p === hoppingHome && (
              <button
                onClick={() => {
                  movie.current?.showModal();
                  void video.current?.play().catch(() => {
                    /* Native controls remain available. */
                  });
                }}
              >
                <LuCirclePlay />
                Watch gameplay
              </button>
            )}
          </div>
        </article>
        <div className="film-label">
          <h2>Projects</h2>
          <span>
            {ordinal(index)} <i>/</i> {projects.length}
          </span>
          <hr />
          <Arrows turn={turn} />
        </div>
        <div className="film-strip" ref={rail}>
          {projects.map((entry, i) => (
            <button
              key={entry.slug}
              onClick={() => select(i)}
              aria-pressed={entry === p}
              aria-label={entry.name}
            >
              <Art p={entry} first={gate} small />
              <span>{ordinal(i)}</span>
              <strong>{entry.name}</strong>
            </button>
          ))}
        </div>
      </main>
      <dialog
        ref={movie}
        onClose={() => video.current?.pause()}
        aria-label="Moonrise Pilgrimage gameplay"
      >
        <button aria-label="Close gameplay" onClick={() => movie.current?.close()}>
          <LuX />
        </button>
        <video ref={video} playsInline controls preload="none" src={footage} muted />
      </dialog>
    </>
  );
}
