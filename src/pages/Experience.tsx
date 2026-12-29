import { useState } from 'react';
import PageLayout from 'components/layout/PageLayout';
import experienceData from 'assets/experience-data.json';

type Job = (typeof experienceData.experiences)[number];

function Row({ id, organization, title, period, description, skills }: Job) {
  const [open, setOpen] = useState(false);
  const details = `job-${id}`;
  return (
    <li data-open={open}>
      <h2>
        <button
          aria-expanded={open}
          aria-controls={details}
          onClick={() => setOpen(!open)}
        >
          {organization}
          <i aria-hidden="true" />
        </button>
      </h2>
      <span>{period.replace(' - ', ' – ')}</span>
      <p>{title}</p>
      <div className="job" id={details} inert={!open}>
        <div>
          <p>{description}</p>
          <p className="skills">{skills.join(', ')}</p>
        </div>
      </div>
    </li>
  );
}

export default function Experience() {
  return (
    <PageLayout title="Experience">
      <ol className="work-history">
        {experienceData.experiences.map((job) => (
          <Row key={job.id} {...job} />
        ))}
      </ol>
    </PageLayout>
  );
}
