import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, ApiError } from '../api';
import type { Section, Site } from '../types';
import AccountBar from '../components/AccountBar';
import DemoBanner from '../components/DemoBanner';
import NoAccess from '../components/NoAccess';
import { useAuth } from '../auth';

interface SectionsResponse {
  site: Site;
  sections: Section[];
  canManage: boolean;
}

export default function SitePage() {
  const { siteId } = useParams();
  const { demoMode } = useAuth();
  const [data, setData] = useState<SectionsResponse | null>(null);
  const [noAccess, setNoAccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [editing, setEditing] = useState<Section | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Section | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setData(await api.get<SectionsResponse>(`/api/sites/${siteId}/sections`));
    } catch (err) {
      if (err instanceof ApiError && (err.status === 403 || err.message === 'no_access')) setNoAccess(true);
      else setError(err instanceof Error ? err.message : 'Could not load this site.');
    }
  }, [siteId]);

  useEffect(() => {
    load();
  }, [load]);

  const createSection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setFormError('Section Name is required.');
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      await api.post(`/api/sites/${siteId}/sections`, { name: name.trim(), description: description.trim() });
      setName('');
      setDescription('');
      setCreating(false);
      await load();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not save the section.');
    } finally {
      setSaving(false);
    }
  };

  const saveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    setFormError(null);
    try {
      await api.patch(`/api/sections/${editing.id}`, { name: editing.name.trim(), description: editing.description });
      setEditing(null);
      await load();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not save the section.');
    } finally {
      setSaving(false);
    }
  };

  const deleteSection = async () => {
    if (!confirmDelete) return;
    setBusy(true);
    try {
      await api.del(`/api/sections/${confirmDelete.id}`);
      setConfirmDelete(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not move the section to Trash.');
    } finally {
      setBusy(false);
    }
  };

  if (noAccess) {
    return (
      <main className="page narrow">
        <AccountBar />
        <NoAccess />
      </main>
    );
  }

  if (!data) {
    return (
      <main className="page">
        {error ? <p className="form-error" role="alert">{error}</p> : <p className="muted" role="status">Loading...</p>}
      </main>
    );
  }

  const { site, sections, canManage } = data;

  return (
    <main className="page dash">
      {demoMode && <DemoBanner />}
      <AccountBar />
      <nav className="breadcrumb" aria-label="Breadcrumb">
        <Link to="/dashboard">All Sites</Link>
        <span aria-hidden="true">→</span>
        <span aria-current="page">{site.name}</span>
      </nav>
      <div className="dash-head">
        <h1>{site.name}</h1>
        {canManage && (
          <button className="btn btn-green" onClick={() => { setCreating(true); setFormError(null); }}>
            Create Section
          </button>
        )}
      </div>

      {creating && canManage && (
        <form className="panel dash-form" onSubmit={createSection}>
          <h2 className="dash-h2">New section</h2>
          <label>
            Section Name <span aria-hidden="true">*</span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Plumbing"
              required
              autoFocus
            />
          </label>
          <label>
            Section Description
            <input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Water supply and drainage drawings"
            />
          </label>
          {formError && <p className="form-error" role="alert">{formError}</p>}
          <div className="form-row">
            <button className="btn btn-green" type="submit" disabled={saving}>
              {saving ? 'Saving…' : 'Save Section'}
            </button>
            <button className="btn btn-outline" type="button" onClick={() => setCreating(false)}>
              Cancel
            </button>
          </div>
        </form>
      )}

      {sections.length === 0 && !creating ? (
        <p className="empty">
          {canManage ? 'No sections yet. Use Create Section to add the first one.' : 'No sections shared with your account on this site.'}
        </p>
      ) : (
        <ul className="section-list">
          {sections.map((section) => (
            <li key={section.id} className="section-row">
              {editing?.id === section.id ? (
                <form className="dash-form dash-form-inline" onSubmit={saveEdit}>
                  <label>
                    Section Name <span aria-hidden="true">*</span>
                    <input
                      value={editing.name}
                      onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                      required
                      autoFocus
                    />
                  </label>
                  <label>
                    Section Description
                    <input
                      value={editing.description}
                      onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                    />
                  </label>
                  {formError && <p className="form-error" role="alert">{formError}</p>}
                  <div className="form-row">
                    <button className="btn btn-small btn-green" type="submit" disabled={saving}>
                      {saving ? 'Saving…' : 'Save'}
                    </button>
                    <button className="btn btn-small btn-outline" type="button" onClick={() => setEditing(null)}>
                      Cancel
                    </button>
                  </div>
                </form>
              ) : (
                <>
                  <Link to={`/dashboard/sites/${site.id}/sections/${section.id}`} className="section-main">
                    <strong>{section.name}</strong>
                    {section.description && <span className="muted">{section.description}</span>}
                    <span className="muted">
                      {section.fileCount ?? 0} {(section.fileCount ?? 0) === 1 ? 'file' : 'files'}
                    </span>
                  </Link>
                  {canManage && (
                    <div className="row-actions">
                      <button className="btn btn-small btn-outline" onClick={() => { setEditing(section); setFormError(null); }}>
                        Edit Section
                      </button>
                      <button className="btn btn-small btn-danger" onClick={() => setConfirmDelete(section)}>
                        Delete Section
                      </button>
                    </div>
                  )}
                </>
              )}
            </li>
          ))}
        </ul>
      )}

      {confirmDelete && (
        <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="del-title">
          <div className="panel confirm-panel">
            <h2 className="dash-h2" id="del-title">Move &ldquo;{confirmDelete.name}&rdquo; to Trash?</h2>
            <p>
              This section contains <strong>{confirmDelete.fileCount ?? 0}{' '}
              {(confirmDelete.fileCount ?? 0) === 1 ? 'file' : 'files'}</strong>. It moves to Trash and can be
              recovered from there - nothing is permanently deleted.
            </p>
            <div className="form-row">
              <button className="btn btn-danger" onClick={deleteSection} disabled={busy}>
                {busy ? 'Moving…' : 'Move to Trash'}
              </button>
              <button className="btn btn-outline" onClick={() => setConfirmDelete(null)}>
                Keep Section
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
