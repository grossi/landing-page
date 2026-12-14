import { LuArrowUpRight, LuArrowDownRight } from 'react-icons/lu';
import { galleryGroups, hoppingHome as hero, projects } from 'data/projects';
import { Art, Nav, Open, ordinal } from './shared';
import kyoto from './art/kyoto.webp';
import './print.css';

export default function Print() {
  return (
    <>
      <Nav>
        <i aria-hidden="true" />
        <span>Gabriel Rossi</span>
      </Nav>
      <main>
        <div className="folio">
          <h1>
            Projects<sup>({projects.length})</sup>
          </h1>
          <div>
            {galleryGroups.map((g) => (
              <a key={g.id} href={'#' + g.id}>
                {g.title}
                <LuArrowDownRight />
              </a>
            ))}
          </div>
        </div>
        <article id="featured">
          <Open p={hero}>
            <Art p={hero} first={kyoto} />
          </Open>
          <div>
            <b>
              <em /> Featured demo
            </b>
            <h2>
              Hopping <i>Home</i>
            </h2>
            <p>{hero.line}</p>
            <Open p={hero} />
          </div>
        </article>
        {galleryGroups.map((g) => (
          <section key={g.id} id={g.id}>
            <h2>
              {g.title}
              <small>({g.projects.length})</small>
            </h2>
            <div>
              {g.projects.map((p) => (
                <Open key={p.slug} p={p}>
                  <div className="print-photo">
                    <Art p={p} />
                  </div>
                  <h3>
                    <small>{ordinal(projects.indexOf(p))}</small>
                    {p.name}
                    <LuArrowUpRight />
                  </h3>
                  <p>{p.line}</p>
                </Open>
              ))}
            </div>
          </section>
        ))}
      </main>
    </>
  );
}
