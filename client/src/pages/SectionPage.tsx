import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, uploadDrawing, replaceDrawing, formatDate, formatSize, ApiError } from '../api';
import { useAuth } from '../auth';
import DemoBanner from '../components/DemoBanner';
import AccessDenied from '../components/AccessDenied';
import type { DrawingFile, Permission, Section, Site } from '../types';

type UploadState =
  | { state: 'idle' }
  | { state: 'uploading'; progress: number; file: File }
  | { state: 'confirming'; file: File }
  | { state: 'error'; message: string; file: File };

export default function SectionPage() {
  const { siteId = '', sectionId = '' } = useParams();
  const { user, demoMode } = useAuth();
  const isAdmin = user?.role === 'architect';

  const [site, setSite] = useState<Site | null>(null);
  const [section, setSection] = useState<Section | null>(null);
  const [files, setFiles] = useState<DrawingFile[] | null>(null);
  const [denied, setDenied] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [uploadState, setUploadState] = useState<UploadState>({ state: 'idle' });
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [trashTarget, setTrashTarget] = useState<DrawingFile | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [permissions, setPermissions] = useState<Permission[] | null>(null);
  const [grantEmail, setGrantEmail] = useState('');
  const [accessMessage, setAccessMessage] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const uploadInput = useRef<HTMLInputElement>(null);
  const replaceInput = useRef<HTMLInputElement>(null);
  const replaceTarget = useRef<string | null>(null);

  const loadFiles = useCallback(async () => {
    try {
      const data = await api.get<{ site: Site; section: Section; files: DrawingFile[] }>(
        `/api/sites/${siteId}/sections/${sectionId}/files`
      );
      setSite(data.site);
      setSection(data.section);
      setFiles(data.files);
      setLoadError(null);
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) setDenied(true);
      else setLoadError('Could not load this section. Please refresh.');
    }
  }, [siteId, sectionId]);

  const loadAccess = useCallback(async () => {
    if (!isAdmin) return;
    try {
      const data = await api.get<{ permissions: Permission[] }>(`/api/sites/${siteId}/sections/${sectionId}/access`);
      setPermissions(data.permissions);
    } catch {
      setPermissions([]);
    }
  }, [isAdmin, siteId, sectionId]);

  useEffect(() => {
    loadFiles();
    loadAccess();
  }, [loadFiles, loadAccess]);

  if (denied) return <AccessDenied />;

  const startUpload = async (file: File) => {
    setActionError(null);
    setUploadState({ state: 'uploading', progress: 0, file });
    try {
      await uploadDrawing(siteId, sectionId, file, (progress) =>
        setUploadState((s) => (s.state === 'uploading' ? { ...s, progress } : s))
      );
      setUploadState({ state: 'confirming', file });
      await loadFiles();
      setUploadState({ state: 'idle' });
    } catch (err) {
      const message =
        err instanceof ApiError && err.status === 403
          ? 'You do not have permission to upload here.'
          : 'Upload failed. Check your connection and try again.';
      setUploadState({ state: 'error', message, file });
    }
  };

  const onUploadPicked = (list: FileList | null) => {
    const file = list?.[0];
    if (file) startUpload(file);
    if (uploadInput.current) uploadInput.current.value = '';
  };

  const saveRename = async (file: DrawingFile) => {
    const name = renameDraft.trim();
    if (!name || name === file.name) {
      setRenamingId(null);
      return;
    }
    setBusyId(file.id);
    setActionError(null);
    try {
      await api.patch(`/api/files/${file.id}/rename`, { name });
      await loadFiles();
      setRenamingId(null);
    } catch {
      setActionError(`Could not rename "${file.name}". Please try again.`);
    } finally {
      setBusyId(null);
    }
  };

  const onReplacePicked = async (list: FileList | null) => {
    const file = list?.[0];
    const target = replaceTarget.current;
    if (replaceInput.current) replaceInput.current.value = '';
    if (!file || !target) return;
    setBusyId(target);
    setActionError(null);
    try {
      await replaceDrawing(target, file);
      await loadFiles();
    } catch {
      setActionError('Could not replace the drawing. Please try again.');
    } finally {
      setBusyId(null);
    }
  };

  const confirmTrash = async () => {
    if (!trashTarget) return;
    setBusyId(trashTarget.id);
    setActionError(null);
    try {
      await api.del(`/api/files/${trashTarget.id}`);
      setTrashTarget(null);
      await loadFiles();
    } catch {
      setActionError(`Could not move "${trashTarget.name}" to Trash. Please try again.`);
    } finally {
      setBusyId(null);
    }
  };

  const grant = async () => {
    const email = grantEmail.trim();
    if (!email) return;
    setAccessMessage(null);
    try {
      await api.post(`/api/sites/${siteId}/sections/${sectionId}/access`, { email });
      setGrantEmail('');
      setAccessMessage(`View access granted to ${email}.`);
      await loadAccess();
    } catch (err) {
      setAccessMessage(err instanceof ApiError ? err.message : 'Could not grant access. Please try again.');
    }
  };

  const revoke = async (permission: Permission) => {
    setAccessMessage(null);
    try {
      await api.del(`/api/sites/${siteId}/sections/${sectionId}/access/${encodeURIComponent(permission.id)}`);
      setAccessMessage(`Access revoked for ${permission.emailAddress}.`);
      await loadAccess();
    } catch {
      setAccessMessage('Could not revoke access. Please try again.');
    }
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setAccessMessage('Could not copy the link. Copy it from the address bar instead.');
    }
  };

  const backLink = isAdmin ? `/dashboard/${siteId}` : '/dashboard';
  const backLabel = isAdmin ? site?.name || 'Site' : 'Your sections';

  return (
    <main className="page dashboard">
      {demoMode && <DemoBanner />}
      <header className="page-header">
        <p className="eyebrow">
          <Link to={backLink} className="crumb">
            {backLabel}
          </Link>{' '}
          / {section?.name || '…'}
        </p>
        <h1>
          {site?.name} — {section?.name}
        </h1>
        <p className="page-intro">
          {isAdmin
            ? 'Upload drawings, manage revisions and control who can view this section.'
            : 'Drawings shared with you by the studio. Read-only access.'}
        </p>
      </header>

      {loadError && <p className="form-error">{loadError}</p>}

      {isAdmin && (
        <section className="upload-panel">
          <input ref={uploadInput} type="file" hidden onChange={(e) => onUploadPicked(e.target.files)} />
          {uploadState.state === 'idle' && (
            <button className="btn btn-solid btn-large" onClick={() => uploadInput.current?.click()}>
              Upload Drawing
            </button>
          )}
          {uploadState.state === 'uploading' && (
            <div className="upload-progress">
              <p>
                Uploading <strong>{uploadState.file.name}</strong> — {uploadState.progress}%
              </p>
              <div className="progress-track">
                <div className="progress-fill" style={{ width: `${uploadState.progress}%` }} />
              </div>
            </div>
          )}
          {uploadState.state === 'confirming' && (
            <div className="upload-progress">
              <p>
                Confirming <strong>{uploadState.file.name}</strong> with Google Drive…
              </p>
              <div className="progress-track">
                <div className="progress-fill indeterminate" />
              </div>
            </div>
          )}
          {uploadState.state === 'error' && (
            <div className="upload-error">
              <p>{uploadState.message}</p>
              <button className="btn btn-outline" onClick={() => startUpload(uploadState.file)}>
                Retry upload
              </button>
              <button className="btn btn-quiet" onClick={() => setUploadState({ state: 'idle' })}>
                Cancel
              </button>
            </div>
          )}
        </section>
      )}

      {actionError && <p className="form-error">{actionError}</p>}

      <section className="file-panel">
        {files === null && !loadError && <p className="muted">Loading drawings…</p>}
        {files !== null && files.length === 0 && (
          <div className="empty-state">
            <h2>No drawings yet</h2>
            <p>
              {isAdmin
                ? `Upload the first drawing for ${site?.name} → ${section?.name}.`
                : 'The studio has not added drawings to this section yet.'}
            </p>
          </div>
        )}
        {files !== null && files.length > 0 && (
          <table className="file-table">
            <thead>
              <tr>
                <th>File</th>
                <th>Last modified</th>
                <th>Size</th>
                <th>Status</th>
                <th className="actions-col">Actions</th>
              </tr>
            </thead>
            <tbody>
              {files.map((file) => (
                <tr key={file.id}>
                  <td className="file-name">
                    {renamingId === file.id ? (
                      <span className="rename-row">
                        <input
                          value={renameDraft}
                          onChange={(e) => setRenameDraft(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') saveRename(file);
                            if (e.key === 'Escape') setRenamingId(null);
                          }}
                          autoFocus
                        />
                        <button className="btn btn-solid btn-small" disabled={busyId === file.id} onClick={() => saveRename(file)}>
                          Save
                        </button>
                        <button className="btn btn-quiet btn-small" onClick={() => setRenamingId(null)}>
                          Cancel
                        </button>
                      </span>
                    ) : (
                      file.name
                    )}
                  </td>
                  <td>{formatDate(file.modified)}</td>
                  <td>{formatSize(file.size)}</td>
                  <td>
                    <span className="status-badge">{file.status}</span>
                  </td>
                  <td className="actions-col">
                    <a className="btn btn-quiet btn-small" href={`/api/files/${file.id}/download?inline=1`} target="_blank" rel="noreferrer">
                      Open
                    </a>
                    <a className="btn btn-quiet btn-small" href={`/api/files/${file.id}/download`}>
                      Download
                    </a>
                    {isAdmin && (
                      <>
                        <button
                          className="btn btn-quiet btn-small"
                          disabled={busyId === file.id}
                          onClick={() => {
                            setRenamingId(file.id);
                            setRenameDraft(file.name);
                          }}
                        >
                          Rename
                        </button>
                        <button
                          className="btn btn-quiet btn-small"
                          disabled={busyId === file.id}
                          onClick={() => {
                            replaceTarget.current = file.id;
                            replaceInput.current?.click();
                          }}
                        >
                          Replace
                        </button>
                        <button className="btn btn-danger btn-small" disabled={busyId === file.id} onClick={() => setTrashTarget(file)}>
                          Trash
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      {isAdmin && (
        <section className="access-panel">
          <div className="access-header">
            <h2>Sharing</h2>
            <button className="btn btn-outline btn-small" onClick={copyLink}>
              {copied ? 'Link copied ✓' : 'Copy section link'}
            </button>
          </div>
          <p className="muted">
            Only the Google accounts listed here can open this section. Anyone else who opens the link sees an
            access-denied screen.
          </p>
          <div className="grant-row">
            <input
              type="email"
              placeholder="contractor@gmail.com"
              value={grantEmail}
              onChange={(e) => setGrantEmail(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && grant()}
            />
            <button className="btn btn-solid" onClick={grant}>
              Grant view access
            </button>
          </div>
          {accessMessage && <p className="access-message">{accessMessage}</p>}
          {permissions && permissions.length > 0 && (
            <ul className="permission-list">
              {permissions.map((p) => (
                <li key={p.id}>
                  <span>{p.emailAddress}</span>
                  <span className="muted">{p.role}</span>
                  <button className="btn btn-danger btn-small" onClick={() => revoke(p)}>
                    Revoke
                  </button>
                </li>
              ))}
            </ul>
          )}
          {permissions && permissions.length === 0 && <p className="muted">No contractors have access yet.</p>}
        </section>
      )}

      <input ref={replaceInput} type="file" hidden onChange={(e) => onReplacePicked(e.target.files)} />

      {trashTarget && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal">
            <h2>Move to Trash?</h2>
            <p>
              “{trashTarget.name}” will be moved to Trash. You can restore it later from Google Drive Trash.
            </p>
            <div className="modal-actions">
              <button className="btn btn-danger" disabled={busyId === trashTarget.id} onClick={confirmTrash}>
                Move to Trash
              </button>
              <button className="btn btn-quiet" onClick={() => setTrashTarget(null)}>
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
