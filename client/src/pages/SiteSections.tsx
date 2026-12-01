import { useEffect, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../auth';
import DemoBanner from '../components/DemoBanner';
import type { Section, Site } from '../types';

export default function SiteSections() {
  const { siteId } = useParams();
  const { user, demoMode } = useAuth();
  const [sites, setSites] = useState<Site[]>([]);
  const [sections, setSections] = useState<Section[]>([]);

  useEffect(() => {
    api
      .get<{ sites: Site[]; sections: Section[] }>('/api/config')
      .then((d) => {
        setSites(d.sites);
        setSections(d.sections);
      })
      .catch(() => {});
  }, []);

  // Contractors go straight to their assignment list; site browsing is admin only.
  if (user && user.role !== 'architect') return <Navigate to="/dashboard" replace />;

  const site = sites.find((s) => s.id === siteId);

  return (
    <main className="page dashboard">
      {demoMode && <DemoBanner />}
      <header className="page-header">
        <p className="eyebrow">
          <Link to="/dashboard" className="crumb">
            Project Sites
          </Link>{' '}
          / {site?.name || '…'}
        </p>
        <h1>{site?.name || 'Site'}</h1>
        <p className="page-intro">Choose a section to upload drawings, review files or manage sharing.</p>
      </header>
      <div className="section-grid">
        {sections.map((section) => (
          <Link to={`/dashboard/${siteId}/${section.id}`} className="section-card" key={section.id}>
            <h2>{section.name}</h2>
            <span className="card-cta">Open section →</span>
          </Link>
        ))}
      </div>
    </main>
  );
}
