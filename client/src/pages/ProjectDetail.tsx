import { useEffect } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { PROJECTS, WORK_ARCHITECT, findProject, photoSrc } from '../content';
import ProjectSlider from '../components/ProjectSlider';

export default function ProjectDetail() {
  const { id } = useParams();
  const p = findProject(id);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [id]);

  if (!p) return <Navigate to="/work" replace />;

  const i = PROJECTS.indexOf(p);
  const prev = PROJECTS[(i - 1 + PROJECTS.length) % PROJECTS.length];
  const next = PROJECTS[(i + 1) % PROJECTS.length];
  const photos = p.photos.map((n, k) => ({ src: photoSrc(n), alt: `${p.name}, ${p.kind}, photo ${k + 1} of ${p.photos.length}` }));
  const facts: [string, string][] = [
    ['Location', p.location],
    ['Architect', WORK_ARCHITECT],
    ['Scope of work', p.scope],
    ['Duration', p.duration],
  ];

  return (
    <main className="page-wide fade-in">
      <p className="crumbs">
        <Link to="/work">&larr; Our Work</Link>
      </p>
      <header className="detail-head">
        <div>
          <p className="eyebrow">{p.category}</p>
          <h1>{p.name}</h1>
          <p className="project-kind">{p.kind}</p>
        </div>
        <p className="project-tagline">&ldquo;{p.tagline}&rdquo;</p>
      </header>
      <ProjectSlider photos={photos} label={p.name} />
      <dl className="project-facts">
        {facts
          .filter(([, v]) => v)
          .map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
      </dl>
      <nav className="detail-nav" aria-label="More projects">
        <Link to={`/work/${prev.id}`}>&larr; {prev.name}</Link>
        <Link to={`/work/${next.id}`}>{next.name} &rarr;</Link>
      </nav>
    </main>
  );
}
