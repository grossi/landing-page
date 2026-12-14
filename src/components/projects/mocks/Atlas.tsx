import { LuArrowUpRight, LuOrbit, LuPlay } from 'react-icons/lu';
import { hoppingHome, projects } from 'data/projects';
import { Arrows, Art, label, Nav, Open, ordinal, useDeck } from './shared';
import './atlas.css';

const orbits = [206, 355, 482];
// Radius, angle and diameter in chart coordinates. Keep space for the labels.
const locations = [
  [0, 232, 116],
  [1, 291, 83],
  [2, 326, 63],
  [0, 326, 75],
  [2, 245, 72],
  [1, 198, 53],
  [2, 144, 85],
  [0, 125, 56],
  [1, 87, 55],
  [0, 60, 58],
  [1, 4, 66],
  [2, 50, 102],
];
const tilt = -23;
const radians = (degrees: number) => (degrees * Math.PI) / 180;
function coordinates(index: number) {
  const [orbit, degrees, diameter] = locations[index];
  const x = orbits[orbit] * Math.cos(radians(degrees));
  const y = orbits[orbit] * Math.sin(radians(degrees)) * 0.665;
  const t = radians(tilt);
  return {
    left: (500 + x * Math.cos(t) - y * Math.sin(t)) / 10 + '%',
    top: (393 + y * Math.cos(t) + x * Math.sin(t)) / 8.1 + '%',
    width: diameter / 10 + '%',
    backgroundPosition: ((index % 4) * 100) / 3 + '% ' + Math.floor(index / 4) * 50 + '%',
  };
}

function Sky() {
  return (
    <svg className="sky" aria-hidden="true" width="100%" height="100%">
      <defs>
        <pattern id="starlight" width="769" height="613" patternUnits="userSpaceOnUse" fill="#e1ecff">
          {Array.from({ length: 540 }, (_, i) => {
            const x = (i * 337 + i * i * 17) % 769;
            const y = (i * 171 + i * i * 29) % 613;
            return i % 107 === 1 ? (
              <path
                key={i}
                transform={`translate(${x} ${y})`}
                d="M0 -6Q.5 -.5 5 0Q.5 .5 0 6Q-.5 .5 -5 0Q-.5 -.5 0 -6"
              />
            ) : (
              <circle
                key={i}
                cx={x}
                cy={y}
                r={0.25 + (i % 17) * 0.044}
                opacity={0.22 + (i % 11) * 0.067}
              />
            );
          })}
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#starlight)" />
    </svg>
  );
}

export default function Atlas() {
  const { index, select, p, turn } = useDeck();
  return (
    <>
      <Sky />
      <Nav>
        <LuOrbit />
        <span>Gabriel Rossi</span>
      </Nav>
      <main>
        <div className="star-chart" role="group" aria-label="Select a planet to explore a project">
          <svg viewBox="0 0 1000 810" aria-hidden="true" fill="none" stroke="#a8c9ff" overflow="visible">
            <g transform={`translate(500 393) rotate(${tilt})`}>
              {orbits.map((r) => (
                <ellipse key={r} rx={r} ry={r * 0.665} opacity=".38" />
              ))}
              <ellipse rx="285" ry="190" strokeDasharray="1 6" strokeWidth="6" opacity=".24" />
              <ellipse rx="600" ry="399" opacity=".13" />
              <ellipse rx="602" ry="400" opacity=".12" />
              <ellipse rx="105" ry="70" opacity=".24" />
            </g>
          </svg>
          <div className="atlas-sun" />
          {projects.map((entry, i) => (
            <button
              key={entry.slug}
              style={coordinates(i)}
              aria-label={entry.name}
              aria-pressed={i === index}
              onClick={() => select(i)}
            >
              <span>{entry.name}</span>
            </button>
          ))}
        </div>
        <article>
          <div className="coordinates">
            <i />
            Project atlas{' '}
            <strong>
              {ordinal(index)} <b>/</b> {projects.length}
            </strong>
          </div>
          <div className="survey" data-project={p.slug} aria-live="polite">
            <Open p={p}>
              <Art p={p} first={hoppingHome.image.large.src} />
            </Open>
            <h1>{p.name}</h1>
            <p>{p.line}</p>
          </div>
          <div className="atlas-links">
            <Open p={p}>
              {p.link.label === 'PLAY' ? <LuPlay fill="currentColor" /> : <LuArrowUpRight />}
              {label(p)}
            </Open>
            <Arrows turn={turn} />
          </div>
        </article>
      </main>
    </>
  );
}
