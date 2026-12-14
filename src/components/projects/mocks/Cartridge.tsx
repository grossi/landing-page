import { useRef, type CSSProperties } from 'react';
import { LuArrowUpRight, LuPlay } from 'react-icons/lu';
import { projects } from 'data/projects';
import { Art, Arrows, label, Nav, Open, ordinal, useDeck } from './shared';
import './cartridge.css';

const plastic = [
  '#ef4937',
  '#6a53cd',
  '#fc932b',
  '#19a796',
  '#58a337',
  '#ce3c28',
  '#3c63cb',
  '#f87f9e',
  '#eee3c2',
  '#414151',
  '#1b91ca',
  '#1ab99a',
];

function Shell({ i }: { i: number }) {
  const p = projects[i];
  return (
    <div className="cart" style={{ '--shell': plastic[i] } as CSSProperties} aria-hidden="true">
      <div className="grip">
        <b>ROSSI</b>
      </div>
      <div className="inlay">
        <div>
          <Art p={p} />
        </div>
        <div className="serial">
          <span>GR – {ordinal(i)}</span>
          <i />
          {p.kind}
        </div>
      </div>
      <div className="screws">
        <i />
        <b />
        <i />
      </div>
    </div>
  );
}

export default function Cartridge() {
  const { p, index, turn } = useDeck();
  const touch = useRef<number | null>(null);
  const swiped = useRef(false);
  return (
    <>
      <Nav>
        <i aria-hidden="true" />
        <span>G. ROSSI</span>
      </Nav>
      <main>
        <h1>
          <span>Projects</span>
        </h1>
        <div
          className="collection"
          onClickCapture={(e) => {
            if (swiped.current && e.detail > 0) {
              e.preventDefault();
              e.stopPropagation();
            }
            swiped.current = false;
          }}
          onPointerDown={() => {
            swiped.current = false;
          }}
          onTouchStart={(e) => {
            swiped.current = false;
            touch.current = e.touches[0].clientX;
          }}
          onTouchCancel={() => {
            touch.current = null;
          }}
          onTouchEnd={(e) => {
            if (touch.current === null) return;
            const dx = e.changedTouches[0].clientX - touch.current;
            if (Math.abs(dx) > 45) {
              swiped.current = true;
              turn(dx < 0 ? 1 : -1);
            }
            touch.current = null;
          }}
        >
          {[-2, -1, 0, 1, 2].map((offset) => {
            const i = (index + offset + projects.length) % projects.length;
            const entry = projects[i];
            return offset === 0 ? (
              <Open key={entry.slug} p={entry} className="slot selected">
                <Shell i={i} />
              </Open>
            ) : (
              <button
                key={entry.slug}
                className="slot"
                data-slot={offset}
                aria-label={'Select ' + entry.name}
                onClick={() => turn(offset)}
              >
                <Shell i={i} />
              </button>
            );
          })}
          <Arrows turn={turn} />
        </div>
        <article aria-live="polite">
          <h2>{p.name}</h2>
          <p>{p.line}</p>
          <Open p={p}>
            {p.link.label === 'PLAY' ? <LuPlay fill="currentColor" /> : <LuArrowUpRight />}
            {label(p)}
          </Open>
        </article>
        <div className="cart-index" role="img" aria-label={`Project ${index + 1} of ${projects.length}`}>
          {projects.map((entry, i) => (
            <i key={i} className={entry === p ? 'active' : ''} />
          ))}
        </div>
      </main>
    </>
  );
}
