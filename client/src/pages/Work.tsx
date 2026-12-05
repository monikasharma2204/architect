import { useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CATEGORIES, PROJECTS } from '../content';
import ProjectCard from '../components/ProjectCard';
import { observeReveals } from '../scroll';

export default function Work() {
  const mainRef = useRef<HTMLElement>(null);
  const [params, setParams] = useSearchParams();
  const raw = params.get('category');
  const active = CATEGORIES.find((c) => c === raw) ?? 'All';
  const list = active === 'All' ? PROJECTS : PROJECTS.filter((p) => p.category === active);
  // Only offer categories that have projects, so the filters grow with the portfolio.
  const cats = CATEGORIES.filter((c) => PROJECTS.some((p) => p.category === c));

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  // Re-run reveal animations when the filter changes the list.
  useEffect(() => observeReveals(mainRef.current ?? document), [active]);

  const choose = (c: string) => setParams(c === 'All' ? {} : { category: c }, { replace: true });

  return (
    <main className="page-wide fade-in" ref={mainRef}>
      <header className="page-head">
        <p className="eyebrow">Showcase Projects</p>
        <h1>Our Work</h1>
        <p className="page-lead">Homes, restaurants and showrooms built and fitted out by Aditya Construction.</p>
        <p className="work-meta">
          {PROJECTS.length} showcase projects · {cats.length} categories · since 1996
        </p>
      </header>
      <div className="filters" role="group" aria-label="Filter projects by category">
        {['All', ...cats].map((c) => (
          <button key={c} className={`filter ${active === c ? 'is-on' : ''}`} aria-pressed={active === c} onClick={() => choose(c)}>
            {c}
          </button>
        ))}
      </div>
      <p className="sr-only" role="status">{list.length} projects shown</p>
      <div className="card-grid creative">
        {list.map((p, i) => (
          <div key={p.id} className="reveal" style={{ transitionDelay: `${(i % 3) * 90}ms` }}>
            <ProjectCard project={p} number={PROJECTS.indexOf(p) + 1} />
          </div>
        ))}
      </div>
    </main>
  );
}
