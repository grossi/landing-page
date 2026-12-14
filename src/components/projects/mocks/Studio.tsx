import { useState } from 'react';
import { LuArrowUpRight, LuPlay } from 'react-icons/lu';
import { projects, hoppingHome, type Project } from 'data/projects';
import { Nav, Open, Art, groupOf } from './shared';
import gate from './art/gate.webp';
import sticker from './art/tsuki.webp';
import './studio.css';

const categories = {
  Everything: projects,
  Games: projects.filter((p) => ['demo', 'game'].includes(p.kind)),
  'Sites & apps': projects.filter((p) => ['site', 'app'].includes(p.kind)),
};
type Filter = keyof typeof categories;

function Photo({ project }: { project: Project }) {
  const group = groupOf(project);
  return (
    <article id={group.projects[0] === project ? group.id : project.slug} data-project={project.slug}>
      <Open p={project}>
        <div className="print-image">
          <Art p={project} first={gate} />
        </div>
        <div className="print-caption">
          <h2>{project.name}</h2>
          {project === hoppingHome ? (
            <span>
              <LuPlay fill="currentColor" /> Play demo
            </span>
          ) : (
            <LuArrowUpRight />
          )}
        </div>
      </Open>
      {project === hoppingHome && (
        <>
          <div className="studio-sticker">
            <img src={sticker} alt="" />
          </div>
          <svg
            className="doodle"
            viewBox="0 0 100 100"
            aria-hidden="true"
            fill="none"
            stroke="currentColor"
            strokeLinejoin="round"
            strokeLinecap="round"
            strokeWidth="4"
          >
            <path d="M19 87 4 80M31 65 3 38M50 50 42 15" />
          </svg>
        </>
      )}
    </article>
  );
}

export default function Studio() {
  const [filter, setFilter] = useState<Filter>('Everything');
  return (
    <>
      <Nav>
        <svg
          viewBox="0 0 44 44"
          width="39"
          height="39"
          fill="#ffdd4b"
          stroke="#162242"
          strokeWidth="2.5"
          strokeLinecap="round"
          aria-hidden="true"
        >
          <path d="M26 3C9 1 1 16 4 29c4 18 33 15 36-5C42 10 32 3 23 4Z" />
          <path d="m15 16 2 5m8-8 1 5M14 27Q26 35 32 21" fill="none" />
        </svg>
        <span>Gabriel Rossi</span>
      </Nav>
      <main>
        <div className="studio-top">
          <h1>
            Projects
            <svg viewBox="0 0 320 26" aria-hidden="true">
              <path
                d="M5 19Q99 -1 311 9Q196 7 94 22"
                fill="none"
                stroke="currentColor"
                strokeWidth="5"
                strokeLinecap="round"
              />
            </svg>
          </h1>
          <div aria-label="Show projects" role="group">
            {(Object.keys(categories) as Filter[]).map((f) => (
              <button key={f} onClick={() => setFilter(f)} aria-pressed={filter === f}>
                {f}
                <svg viewBox="0 0 150 55" preserveAspectRatio="none" aria-hidden="true">
                  <path
                    d="M130 11C104 -1 9 1 3 31S144 54 147 26Q149 5 94 4"
                    stroke="currentColor"
                    strokeWidth="2.6"
                    fill="none"
                  />
                </svg>
              </button>
            ))}
          </div>
        </div>
        <div className="prints">
          {categories[filter].map((p) => (
            <Photo key={p.slug} project={p} />
          ))}
        </div>
      </main>
    </>
  );
}
