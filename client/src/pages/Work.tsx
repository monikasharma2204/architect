import { useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CATEGORIES, PROJECTS } from '../content';
import ProjectCard from '../components/ProjectCard';

export default function Work() {
  const [params, setParams] = useSearchParams();
  const raw = params.get('category');
  const active = CATEGORIES.find((c) => c === raw) ?? 'All';
  const list = active === 'All' ? PROJECTS : PROJECTS.filter((p) => p.category === active);
  // Only offer categories that have projects, so the filters grow with the portfolio.
  const cats = CATEGORIES.filter((c) => PROJECTS.some((p) => p.category === c));

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const choose = (c: string) => setParams(c === 'All' ? {} : { category: c }, { replace: true });

  return (
    <main className="page-wide fade-in">
      <header className="page-head">
        <p className="eyebrow">Showcase Projects</p>
        <h1>Our Work</h1>
        <p className="page-lead">Homes, restaurants and showrooms built and fitted out by Aditya Construction.</p>
      </header>
      <div className="filters" role="group" aria-label="Filter projects by category">
        {['All', ...cats].map((c) => (
          <button key={c} className={`filter ${active === c ? 'is-on' : ''}`} aria-pressed={active === c} onClick={() => choose(c)}>
            {c}
          </button>
        ))}
      </div>
      <p className="sr-only" role="status">{list.length} projects shown</p>
      <div className="card-grid">
        {list.map((p) => (
          <ProjectCard key={p.id} project={p} />
        ))}
      </div>
    </main>
  );
}
