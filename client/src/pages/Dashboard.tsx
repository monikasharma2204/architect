import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../auth';
import DemoBanner from '../components/DemoBanner';
import type { Assignment, Section, Site } from '../types';

interface AdminSite extends Site {
  sections: (Section & { link: string })[];
}

type DashboardData =
  | { role: 'architect'; sites: AdminSite[] }
  | { role: 'contractor'; assignments: Assignment[] };

export default function Dashboard() {
  const { user, demoMode } = useAuth();
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .get<DashboardData>('/api/dashboard')
      .then(setData)
      .catch(() => setError('Could not load your dashboard. Please refresh.'));
  }, []);

  return (
    <main className="page dashboard">
      {demoMode && <DemoBanner />}
      <header className="page-header">
        <p className="eyebrow">{user?.role === 'architect' ? 'Architect dashboard' : 'Contractor dashboard'}</p>
        <h1>{user?.role === 'architect' ? 'Project Sites' : 'Your assigned sections'}</h1>
        <p className="page-intro">
          {user?.role === 'architect'
            ? 'Open a site to manage its drawings and sharing.'
            : 'Only the sections shared with your Google account appear here.'}
        </p>
      </header>

      {error && <p className="form-error">{error}</p>}
      {!data && !error && <p className="muted">Loading…</p>}

      {data?.role === 'architect' && (
        <div className="site-grid">
          {data.sites.map((site) => (
            <Link to={`/dashboard/${site.id}`} className="site-card" key={site.id}>
              <h2>{site.name}</h2>
              <ul>
                {site.sections.map((s) => (
                  <li key={s.id}>{s.name}</li>
                ))}
              </ul>
              <span className="card-cta">Open site →</span>
            </Link>
          ))}
        </div>
      )}

      {data?.role === 'contractor' && data.assignments.length === 0 && (
        <div className="empty-state">
          <h2>No sections shared yet</h2>
          <p>When the architect shares a section with {user?.email}, it will appear here.</p>
        </div>
      )}

      {data?.role === 'contractor' && data.assignments.length > 0 && (
        <div className="assignment-list">
          {data.assignments.map((a) => (
            <Link to={a.link} className="assignment-card" key={a.link}>
              <div>
                <h2>{a.site.name}</h2>
                <p className="location">{a.section.name}</p>
              </div>
              <span className="card-cta">View drawings →</span>
            </Link>
          ))}
        </div>
      )}
    </main>
  );
}
