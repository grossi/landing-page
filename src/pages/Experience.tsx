import PageLayout from 'components/layout/PageLayout';
import experienceData from 'assets/experience-data.json';

export default function Experience() {
  return (
    <PageLayout title="Experience">
      <ol className="work-history">
        {experienceData.experiences.map(({ id, organization, title, period }) => (
          <li key={id}>
            <h2>{organization}</h2>
            <span>{period.replace(' - ', ' – ')}</span>
            <p>{title}</p>
          </li>
        ))}
      </ol>
    </PageLayout>
  );
}
