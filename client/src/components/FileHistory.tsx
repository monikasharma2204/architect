import { useCallback, useEffect, useRef, useState } from 'react';
import { api, uploadFile } from '../api';
import { formatIst } from '../format';
import type { FileWithHistory } from '../types';

interface Props {
  fileId: string;
  onChanged?: () => void;
}

// Admin-only version history panel. Timestamps come from the backend and are
// shown in IST. On a trashed file it offers "Upload Replacement", which links
// the new upload to the same file record and its history.
export default function FileHistory({ fileId, onChanged }: Props) {
  const [file, setFile] = useState<FileWithHistory | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const picker = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    try {
      const data = await api.get<{ file: FileWithHistory }>(`/api/files/${fileId}`);
      setFile(data.file);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load history.');
    }
  }, [fileId]);

  useEffect(() => {
    load();
  }, [load]);

  const replace = async (chosen: File) => {
    setBusy(true);
    setError(null);
    try {
      await uploadFile(`/api/files/${fileId}/replacement`, chosen, () => {});
      await load();
      onChanged?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Replacement upload failed.');
    } finally {
      setBusy(false);
    }
  };

  if (error && !file) return <p className="form-error" role="alert">{error}</p>;
  if (!file) return <p className="muted">Loading history…</p>;

  const first = file.versions[0];
  const current = file.versions[file.versions.length - 1];

  return (
    <div className="history">
      <p className="history-summary">
        First uploaded {formatIst(first.uploadedAt)} · Current version uploaded {formatIst(current.uploadedAt)}
        {file.trashedAt && <> · Moved to Trash {formatIst(file.trashedAt)}</>}
      </p>
      <ul className="history-list">
        {file.versions.map((v) => (
          <li key={v.n}>
            <span className="history-rev">V{v.n}</span>
            <span className="history-name">{v.name}</span>
            <span className="history-date">Uploaded {formatIst(v.uploadedAt)}</span>
            {v.n === current.n && !file.trashedAt && <span className="tag tag-current">Current</span>}
          </li>
        ))}
      </ul>
      {file.trashedAt && (
        <div className="history-replace">
          <input
            ref={picker}
            type="file"
            hidden
            accept=".pdf,.doc,.docx,.xls,.xlsx,.jpg,.jpeg,.png,.webp"
            onChange={(e) => {
              const chosen = e.target.files?.[0];
              if (chosen) replace(chosen);
              e.target.value = '';
            }}
          />
          <button className="btn btn-small btn-green" disabled={busy} onClick={() => picker.current?.click()}>
            {busy ? 'Uploading…' : 'Upload Replacement'}
          </button>
          <span className="muted">Links the new upload to this same file and its history.</span>
        </div>
      )}
      {error && <p className="form-error" role="alert">{error}</p>}
    </div>
  );
}
