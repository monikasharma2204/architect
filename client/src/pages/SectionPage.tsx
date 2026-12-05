import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, ApiError, uploadFile } from '../api';
import { formatIst, fileType, formatSize } from '../format';
import type { ManagedFile, SectionDetail } from '../types';
import AccountBar from '../components/AccountBar';
import DemoBanner from '../components/DemoBanner';
import NoAccess from '../components/NoAccess';
import FileHistory from '../components/FileHistory';
import { useAuth } from '../auth';

interface UploadItem {
  key: string;
  file: File;
  progress: number;
  status: 'uploading' | 'done' | 'error';
  error?: string;
}

let uploadSeq = 1;

export default function SectionPage() {
  const { siteId, sectionId } = useParams();
  const { demoMode } = useAuth();
  const [detail, setDetail] = useState<SectionDetail | null>(null);
  const [noAccess, setNoAccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [uploads, setUploads] = useState<UploadItem[]>([]);
  const [dragOver, setDragOver] = useState(false);
  const pickUpload = useRef<HTMLInputElement>(null);

  const [renaming, setRenaming] = useState<{ id: string; value: string } | null>(null);
  const [historyFor, setHistoryFor] = useState<string | null>(null);
  const [confirmTrash, setConfirmTrash] = useState<ManagedFile | null>(null);
  const [busy, setBusy] = useState(false);

  const versionPicker = useRef<HTMLInputElement>(null);
  const versionTarget = useRef<string | null>(null);

  const [newEmail, setNewEmail] = useState('');
  const [accessMsg, setAccessMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const load = useCallback(async () => {
    try {
      setDetail(await api.get<SectionDetail>(`/api/sections/${sectionId}`));
    } catch (err) {
      if (err instanceof ApiError && (err.status === 403 || err.message === 'no_access')) setNoAccess(true);
      else setError(err instanceof Error ? err.message : 'Could not load this section.');
    }
  }, [sectionId]);

  useEffect(() => {
    load();
  }, [load]);

  // --- uploads ---

  const startUpload = useCallback(
    (item: UploadItem) => {
      const patch = (p: Partial<UploadItem>) =>
        setUploads((list) => list.map((u) => (u.key === item.key ? { ...u, ...p } : u)));
      uploadFile<{ file: ManagedFile }>(`/api/sections/${sectionId}/files`, item.file, (progress) => patch({ progress }))
        .then(async () => {
          patch({ status: 'done', progress: 100 });
          await load();
        })
        .catch((err) => {
          patch({ status: 'error', error: err instanceof Error ? err.message : 'Upload failed.' });
        });
    },
    [sectionId, load]
  );

  const enqueue = (files: FileList | File[]) => {
    const items = Array.from(files).map((file) => ({
      key: `u${uploadSeq++}`,
      file,
      progress: 0,
      status: 'uploading' as const,
    }));
    if (!items.length) return;
    setUploads((list) => [...list, ...items]);
    items.forEach(startUpload);
  };

  const clearFinished = () => setUploads((list) => list.filter((u) => u.status !== 'done'));

  // --- file actions ---

  const saveRename = async () => {
    if (!renaming) return;
    setBusy(true);
    try {
      await api.patch(`/api/files/${renaming.id}`, { name: renaming.value.trim() });
      setRenaming(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not rename the file.');
    } finally {
      setBusy(false);
    }
  };

  const trashFile = async () => {
    if (!confirmTrash) return;
    setBusy(true);
    try {
      await api.del(`/api/files/${confirmTrash.id}`);
      setConfirmTrash(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not move the file to Trash.');
    } finally {
      setBusy(false);
    }
  };

  const pickVersion = (fileId: string) => {
    versionTarget.current = fileId;
    versionPicker.current?.click();
  };

  const uploadVersion = async (chosen: File) => {
    const fileId = versionTarget.current;
    if (!fileId) return;
    setBusy(true);
    setError(null);
    try {
      await uploadFile(`/api/files/${fileId}/versions`, chosen, () => {});
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'New version upload failed.');
    } finally {
      setBusy(false);
    }
  };

  // --- access grants ---

  const addEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setAccessMsg(null);
    try {
      const data = await api.post<{ access: string[] }>(`/api/sections/${sectionId}/access`, { email: newEmail });
      setDetail((d) => (d ? { ...d, access: data.access } : d));
      setNewEmail('');
      setAccessMsg('Access added. They can now sign in with that Google account.');
    } catch (err) {
      setAccessMsg(err instanceof Error ? err.message : 'Could not add access.');
    }
  };

  const removeEmail = async (email: string) => {
    setAccessMsg(null);
    try {
      const data = await api.del<{ access: string[] }>(`/api/sections/${sectionId}/access/${encodeURIComponent(email)}`);
      setDetail((d) => (d ? { ...d, access: data.access } : d));
      setAccessMsg(`Removed ${email}. Their next sign-in loses this section.`);
    } catch (err) {
      setAccessMsg(err instanceof Error ? err.message : 'Could not remove access.');
    }
  };

  const copyLink = async () => {
    const url = window.location.href;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      window.prompt('Copy this section link:', url);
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

  if (!detail) {
    return (
      <main className="page">
        {error ? <p className="form-error" role="alert">{error}</p> : <p className="muted" role="status">Loading...</p>}
      </main>
    );
  }

  const { site, section, files, canManage } = detail;

  return (
    <main className="page dash">
      {demoMode && <DemoBanner />}
      <AccountBar />
      <nav className="breadcrumb" aria-label="Breadcrumb">
        <Link to="/dashboard">All Sites</Link>
        <span aria-hidden="true">→</span>
        <Link to={`/dashboard/sites/${site.id}`}>{site.name}</Link>
        <span aria-hidden="true">→</span>
        <span aria-current="page">{section.name}</span>
      </nav>
      <div className="dash-head">
        <div>
          <h1>{section.name}</h1>
          {section.description && <p className="muted">{section.description}</p>}
        </div>
        {canManage && (
          <button className="btn btn-green" onClick={() => pickUpload.current?.click()}>
            Upload Files
          </button>
        )}
      </div>

      {error && <p className="form-error" role="alert">{error}</p>}

      {canManage && (
        <>
          <input
            ref={pickUpload}
            type="file"
            hidden
            multiple
            accept=".pdf,.doc,.docx,.xls,.xlsx,.jpg,.jpeg,.png,.webp"
            onChange={(e) => {
              if (e.target.files) enqueue(e.target.files);
              e.target.value = '';
            }}
          />
          <div
            className={`dropzone ${dragOver ? 'is-over' : ''}`}
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              enqueue(e.dataTransfer.files);
            }}
          >
            <p>Drag files here, or use Upload Files.</p>
            <p className="muted">PDF, Word (.doc/.docx), Excel (.xls/.xlsx), JPG, PNG or WebP · up to 25 MB each</p>
          </div>

          {uploads.length > 0 && (
            <ul className="upload-list">
              {uploads.map((u) => (
                <li key={u.key}>
                  <span className="upload-name">{u.file.name}</span>
                  {u.status === 'uploading' && (
                    <>
                      <progress value={u.progress} max={100} aria-label={`Uploading ${u.file.name}`} />
                      <span className="muted">{u.progress}%</span>
                    </>
                  )}
                  {u.status === 'done' && <span className="ok">Saved to Google Drive ✓</span>}
                  {u.status === 'error' && (
                    <>
                      <span className="form-error">{u.error}</span>
                      <button className="btn btn-small btn-outline" onClick={() => startUpload({ ...u, status: 'uploading', progress: 0 })}>
                        Retry
                      </button>
                    </>
                  )}
                </li>
              ))}
              {uploads.some((u) => u.status === 'done') && (
                <li>
                  <button className="btn-link" onClick={clearFinished}>
                    Clear finished uploads
                  </button>
                </li>
              )}
            </ul>
          )}
        </>
      )}

      {files.length === 0 ? (
        <p className="empty">
          {canManage ? 'No files yet. Upload the first drawing or spreadsheet.' : 'No files in this section yet.'}
        </p>
      ) : (
        <div className="table-wrap">
          <table className="file-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Type</th>
                <th>Revision</th>
                <th>Uploaded</th>
                <th aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {files.map((file) => (
                <tr key={file.id}>
                  <td className="file-name">
                    {renaming?.id === file.id ? (
                      <span className="rename-row">
                        <input
                          value={renaming.value}
                          autoFocus
                          onChange={(e) => setRenaming({ id: file.id, value: e.target.value })}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') saveRename();
                            if (e.key === 'Escape') setRenaming(null);
                          }}
                        />
                        <button className="btn btn-small btn-green" disabled={busy} onClick={saveRename}>
                          Save
                        </button>
                        <button className="btn btn-small btn-outline" onClick={() => setRenaming(null)}>
                          Cancel
                        </button>
                      </span>
                    ) : (
                      <>
                        <a href={`/api/files/${file.id}/preview`} target="_blank" rel="noreferrer">
                          {file.name}
                        </a>
                        <span className="muted file-sub">
                          {formatSize(file.size)} · First uploaded {formatIst(file.createdAt)}
                        </span>
                      </>
                    )}
                  </td>
                  <td>{fileType(file.name)}</td>
                  <td>V{file.revision}</td>
                  <td>{formatIst(file.uploadedAt)}</td>
                  <td className="actions">
                    <a className="btn btn-small btn-outline" href={`/api/files/${file.id}/preview`} target="_blank" rel="noreferrer">
                      Open
                    </a>
                    <a className="btn btn-small btn-outline" href={`/api/files/${file.id}/download`}>
                      Download
                    </a>
                    {canManage && (
                      <>
                        <button className="btn btn-small btn-outline" onClick={() => setRenaming({ id: file.id, value: file.name })}>
                          Rename
                        </button>
                        <button className="btn btn-small btn-outline" onClick={() => pickVersion(file.id)}>
                          Upload New Version
                        </button>
                        <button
                          className="btn btn-small btn-outline"
                          onClick={() => setHistoryFor(historyFor === file.id ? null : file.id)}
                        >
                          {historyFor === file.id ? 'Hide History' : 'Version History'}
                        </button>
                        <button className="btn btn-small btn-danger" onClick={() => setConfirmTrash(file)}>
                          Trash
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {historyFor && canManage && (
        <div className="panel history-panel">
          <h2 className="dash-h2">Version history</h2>
          <FileHistory fileId={historyFor} onChanged={load} />
        </div>
      )}

      {canManage && (
        <div className="panel access-panel">
          <h2 className="dash-h2">Who can see this section</h2>
          <p className="muted">
            Approved Google accounts can sign in and read this section&rsquo;s current files. Anyone else who
            opens the link sees &ldquo;This Google account hasn&rsquo;t been granted project access&rdquo;.
          </p>
          <ul className="access-list">
            {(detail.access || []).map((email) => (
              <li key={email}>
                <span>{email}</span>
                <button className="btn btn-small btn-danger" onClick={() => removeEmail(email)}>
                  Remove
                </button>
              </li>
            ))}
            {(detail.access || []).length === 0 && <li className="muted">No contractors approved yet.</li>}
          </ul>
          <form className="access-add" onSubmit={addEmail}>
            <input
              type="email"
              required
              placeholder="contractor@gmail.com"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              aria-label="Contractor Google email"
            />
            <button className="btn btn-small btn-green" type="submit">
              Add access
            </button>
            <button className="btn btn-small btn-outline" type="button" onClick={copyLink}>
              {copied ? 'Link copied ✓' : 'Copy section link'}
            </button>
          </form>
          {accessMsg && <p className="muted" role="status">{accessMsg}</p>}
        </div>
      )}

      <input
        ref={versionPicker}
        type="file"
        hidden
        accept=".pdf,.doc,.docx,.xls,.xlsx,.jpg,.jpeg,.png,.webp"
        onChange={(e) => {
          const chosen = e.target.files?.[0];
          if (chosen) uploadVersion(chosen);
          e.target.value = '';
        }}
      />

      {confirmTrash && (
        <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="trash-file-title">
          <div className="panel confirm-panel">
            <h2 className="dash-h2" id="trash-file-title">Move &ldquo;{confirmTrash.name}&rdquo; to Trash?</h2>
            <p>
              Its version history is kept, and you can restore it or upload a replacement from Trash. Contractors
              stop seeing it immediately.
            </p>
            <div className="form-row">
              <button className="btn btn-danger" onClick={trashFile} disabled={busy}>
                {busy ? 'Moving…' : 'Move to Trash'}
              </button>
              <button className="btn btn-outline" onClick={() => setConfirmTrash(null)}>
                Keep File
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
