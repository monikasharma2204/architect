import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '../auth';
import { api } from '../api';
import type { Overview } from '../types';
import AccountBar from '../components/AccountBar';
import DemoBanner from '../components/DemoBanner';
import NoAccess from '../components/NoAccess';

// "All Sites" for the admin, "My sections" for a contractor.
export default function Dashboard() {
  const { user, demoMode, drive } = useAuth();
  const [overview, setOverview] = useState<Overview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [params] = useSearchParams();

  const load = useCallback(async () => {
    try {
      setOverview(await api.get<Overview>('/api/overview'));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load the dashboard.');
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (!user) return null;

  return (
    <main className="page dash">
      {demoMode && <DemoBanner />}
      <AccountBar />
      {params.get('drive') === 'connected' && (
        <p className="ok" role="status">Google Drive is connected. Uploads now save to the owner&rsquo;s Drive.</p>
      )}
      {error && <p className="form-error" role="alert">{error}</p>}

      {user.role === 'admin' && !demoMode && drive && !drive.connected && (
        <div className="panel connect-drive">
          <h2 className="dash-h2">Connect Google Drive</h2>
          <p>
            One more step: connect the owner&rsquo;s Google Drive so uploads are saved under{' '}
            <strong>Projects / Site / Section</strong>. Until then, uploads and sign-ins for contractors stay
            switched off.
          </p>
          <a className="btn btn-green" href="/api/auth/drive">
            Connect Google Drive
          </a>
        </div>
      )}

      {overview?.role === 'admin' && (
        <>
          <div className="dash-head">
            <div>
              <p className="eyebrow">Admin dashboard</p>
              <h1>All Sites</h1>
            </div>
          </div>
          <div className="site-grid">
            {overview.sites.map((site) => (
              <Link key={site.id} to={`/dashboard/sites/${site.id}`} className="site-card">
                <span className="site-name">{site.name}</span>
                <span className="site-count">
                  {site.sectionCount} {site.sectionCount === 1 ? 'section' : 'sections'}
                </span>
                <span className="site-open">Open →</span>
              </Link>
            ))}
          </div>
        </>
      )}

      {overview?.role === 'contractor' && (
        <>
          <div className="dash-head">
            <div>
              <p className="eyebrow">Contractor dashboard</p>
              <h1>My sections</h1>
            </div>
          </div>
          {overview.assignments.length === 0 ? (
            <NoAccess />
          ) : (
            <div className="site-grid">
              {overview.assignments.map(({ site, section }) => (
                <Link
                  key={section.id}
                  to={`/dashboard/sites/${site.id}/sections/${section.id}`}
                  className="site-card"
                >
                  <span className="site-name">{section.name}</span>
                  <span className="site-count">{site.name}</span>
                  {section.description && <span className="site-desc">{section.description}</span>}
                  <span className="site-open">Open files →</span>
                </Link>
              ))}
            </div>
          )}
        </>
      )}
    </main>
  );
}
