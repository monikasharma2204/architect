import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { formatIst } from '../format';
import type { TrashedFile, TrashedSection } from '../types';
import AccountBar from '../components/AccountBar';
import DemoBanner from '../components/DemoBanner';
import FileHistory from '../components/FileHistory';
import { useAuth } from '../auth';

interface TrashResponse {
  sections: TrashedSection[];
  files: TrashedFile[];
}

export default function TrashPage() {
  const { demoMode } = useAuth();
  const [data, setData] = useState<TrashResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [historyFor, setHistoryFor] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setData(await api.get<TrashResponse>('/api/trash'));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load Trash.');
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const restore = async (kind: 'sections' | 'files', id: string) => {
    setBusy(true);
    try {
      await api.post(`/api/${kind}/${id}/restore`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not restore.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="page dash">
      {demoMode && <DemoBanner />}
      <AccountBar />
      <nav className="breadcrumb" aria-label="Breadcrumb">
        <Link to="/dashboard">All Sites</Link>
        <span aria-hidden="true">→</span>
        <span aria-current="page">Trash</span>
      </nav>
      <div className="dash-head">
        <h1>Trash</h1>
      </div>
      {error && <p className="form-error" role="alert">{error}</p>}
      {!data ? (
        <p className="muted" role="status">Loading...</p>
      ) : (
        <>
          <h2 className="dash-h2">Sections</h2>
          {data.sections.length === 0 ? (
            <p className="empty">No sections in Trash.</p>
          ) : (
            <ul className="section-list">
              {data.sections.map((s) => (
                <li key={s.id} className="section-row">
                  <div className="section-main">
                    <strong>{s.name}</strong>
                    <span className="muted">
                      {s.site?.name} · {s.fileCount} {s.fileCount === 1 ? 'file' : 'files'} · Trashed{' '}
                      {formatIst(s.trashedAt as string)}
                    </span>
                  </div>
                  <div className="row-actions">
                    <button className="btn btn-small btn-green" disabled={busy} onClick={() => restore('sections', s.id)}>
                      Restore Section
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}

          <h2 className="dash-h2">Files</h2>
          {data.files.length === 0 ? (
            <p className="empty">No files in Trash.</p>
          ) : (
            <ul className="section-list">
              {data.files.map((f) => (
                <li key={f.id} className="section-row section-row-file">
                  <div className="section-main">
                    <strong>{f.name}</strong>
                    <span className="muted">
                      {f.site?.name} → {f.sectionName} · First uploaded {formatIst(f.createdAt)} · Trashed{' '}
                      {formatIst(f.trashedAt as string)}
                    </span>
                  </div>
                  <div className="row-actions">
                    <button
                      className="btn btn-small btn-outline"
                      onClick={() => setHistoryFor(historyFor === f.id ? null : f.id)}
                    >
                      {historyFor === f.id ? 'Hide History' : 'Version History'}
                    </button>
                    <button className="btn btn-small btn-green" disabled={busy} onClick={() => restore('files', f.id)}>
                      Restore File
                    </button>
                  </div>
                  {historyFor === f.id && (
                    <div className="trash-history">
                      <FileHistory fileId={f.id} onChanged={load} />
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </main>
  );
}
