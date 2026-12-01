import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ApiError, api, uploadFile } from "../api";
import { useAuth } from "../auth";
import DemoBanner from "../components/DemoBanner";
import AccessDenied from "../components/AccessDenied";
import type { Project, ProjectFile } from "../types";

const ACCEPT =
  ".pdf,.png,.jpg,.jpeg,.webp,.gif,.heic,.xls,.xlsx,.csv,.doc,.docx,.ppt,.pptx,.txt,.dwg,.dxf";
const MAX_BYTES = 25 * 1024 * 1024;

const dateFmt = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  year: "numeric",
});
const formatDate = (iso: string) => dateFmt.format(new Date(iso));

function formatSize(bytes?: number) {
  if (bytes === undefined) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

interface UploadItem {
  key: number;
  file: File;
  percent: number;
  state: "uploading" | "done" | "error";
  message?: string;
}

function UploadPanel({
  project,
  onAdded,
}: {
  project: Project;
  onAdded: (f: ProjectFile) => void;
}) {
  const [items, setItems] = useState<UploadItem[]>([]);
  const [dragging, setDragging] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const seq = useRef(0);

  const patch = (key: number, change: Partial<UploadItem>) =>
    setItems((list) =>
      list.map((i) => (i.key === key ? { ...i, ...change } : i)),
    );

  const send = useCallback(
    async (key: number, file: File) => {
      patch(key, { state: "uploading", percent: 0, message: undefined });
      try {
        const res = await uploadFile<{ file: ProjectFile }>(
          `/api/projects/${project.id}/files`,
          file,
          (percent) => patch(key, { percent }),
        );
        patch(key, { state: "done", percent: 100 });
        onAdded(res.file);
      } catch (err) {
        patch(key, {
          state: "error",
          message: err instanceof Error ? err.message : "Upload failed.",
        });
      }
    },
    [project.id, onAdded],
  );

  const add = (files: FileList | null) => {
    if (!files) return;
    for (const file of Array.from(files)) {
      const key = ++seq.current;
      if (file.size > MAX_BYTES) {
        setItems((l) => [
          ...l,
          {
            key,
            file,
            percent: 0,
            state: "error",
            message: "This file is larger than 25 MB.",
          },
        ]);
        continue;
      }
      setItems((l) => [...l, { key, file, percent: 0, state: "uploading" }]);
      send(key, file);
    }
    if (input.current) input.current.value = "";
  };

  return (
    <div className="share-card">
      <h4>Upload Files</h4>
      <div
        className={`dropzone ${dragging ? "is-over" : ""}`}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          add(e.dataTransfer.files);
        }}
      >
        <p>Drag and drop files here</p>
        <p className="muted">
          PDFs, images, spreadsheets and documents, up to 25 MB each
        </p>
        <button
          className="btn btn-outline"
          type="button"
          onClick={() => input.current?.click()}
        >
          Browse files
        </button>
        <input
          ref={input}
          type="file"
          multiple
          accept={ACCEPT}
          hidden
          onChange={(e) => add(e.target.files)}
          aria-label={`Choose files to upload to ${project.name}`}
        />
      </div>
      {items.length > 0 && (
        <ul className="upload-list" aria-live="polite">
          {items.map((i) => (
            <li key={i.key} className={`upload-${i.state}`}>
              <span className="upload-name">{i.file.name}</span>
              {i.state === "uploading" && (
                <>
                  <progress
                    value={i.percent}
                    max={100}
                    aria-label={`Uploading ${i.file.name}`}
                  />
                  <span className="muted">{i.percent}%</span>
                </>
              )}
              {i.state === "done" && <span className="ok">Uploaded</span>}
              {i.state === "error" && (
                <>
                  <span className="form-error">{i.message}</span>
                  {i.file.size <= MAX_BYTES && (
                    <button
                      className="btn-link"
                      onClick={() => send(i.key, i.file)}
                    >
                      Try again
                    </button>
                  )}
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function LinkPanel({
  project,
  onAdded,
}: {
  project: Project;
  onAdded: (f: ProjectFile) => void;
}) {
  const [label, setLabel] = useState("");
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaved(false);
    setBusy(true);
    try {
      const res = await api.post<{ link: ProjectFile }>(
        `/api/projects/${project.id}/links`,
        { label, url },
      );
      onAdded(res.link);
      setLabel("");
      setUrl("");
      setSaved(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the link.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="share-card" onSubmit={submit}>
      <h4>Add Google Drive Link</h4>
      <label>
        Label
        <input
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          placeholder="e.g. Site photos, week 3"
          required
          maxLength={120}
        />
      </label>
      <label>
        Link to a file or folder
        <input
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://drive.google.com/..."
          type="url"
          required
        />
      </label>
      <p className="muted">
        In Google Drive, share the file or folder with the people who need it
        before you save the link here.
      </p>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      {saved && (
        <p className="ok" role="status">
          Link saved to {project.name}.
        </p>
      )}
      <button className="btn btn-solid" disabled={busy}>
        {busy ? "Saving..." : "Save link"}
      </button>
    </form>
  );
}

function FileList({ project }: { project: Project }) {
  if (project.files.length === 0) {
    return (
      <p className="empty">
        No files yet. Upload a file or add a Google Drive link to get started.
      </p>
    );
  }
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>File name</th>
            <th>Date added</th>
            <th>
              <span className="sr-only">Action</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {project.files.map((f) => (
            <tr key={`${f.kind}-${f.id}`}>
              <td>
                {f.name}
                {f.kind === "link" && <span className="tag">Drive link</span>}
                {f.kind === "file" && f.size !== undefined && (
                  <span className="muted"> {formatSize(f.size)}</span>
                )}
              </td>
              <td>{formatDate(f.added)}</td>
              <td className="actions">
                {f.kind === "file" ? (
                  <a
                    className="btn-link"
                    href={`/api/projects/${project.id}/files/${f.id}/download`}
                  >
                    Download
                  </a>
                ) : (
                  <a
                    className="btn-link"
                    href={f.url}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Open
                  </a>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function Dashboard() {
  const { user, demoMode, logout } = useAuth();
  const navigate = useNavigate();
  const [projects, setProjects] = useState<Project[] | null>(null);
  const [error, setError] = useState<{
    message: string;
    denied: boolean;
  } | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const data = await api.get<{ projects: Project[] }>("/api/projects");
      setProjects(data.projects);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401)
        navigate("/login", { replace: true });
      else
        setError({
          message:
            err instanceof Error ? err.message : "Could not load projects.",
          denied: err instanceof ApiError && err.status === 403,
        });
    }
  }, [navigate]);

  useEffect(() => {
    load();
  }, [load]);

  const addFile = (projectId: string) => (file: ProjectFile) =>
    setProjects(
      (list) =>
        list &&
        list.map((p) =>
          p.id === projectId ? { ...p, files: [file, ...p.files] } : p,
        ),
    );

  return (
    <main className="page">
      <div className="dash-head">
        <div>
          <p className="eyebrow">Client Dashboard</p>
          <h1>Your projects</h1>
          {user && (
            <p className="muted">
              Signed in as {user.name} ({user.email})
            </p>
          )}
        </div>
        <button
          className="btn btn-outline"
          onClick={async () => {
            await logout();
            navigate("/");
          }}
        >
          Sign out
        </button>
      </div>
      {demoMode && <DemoBanner />}

      {error ? (
        error.denied ? (
          <AccessDenied />
        ) : (
          <div className="state-card" role="alert">
            <p>{error.message}</p>
            <button className="btn btn-outline" onClick={load}>
              Try again
            </button>
          </div>
        )
      ) : projects === null ? (
        <p className="muted" role="status">
          Loading your projects...
        </p>
      ) : projects.length === 0 ? (
        <div className="state-card">
          <h2>No projects yet</h2>
          <p>
            No projects have been shared with this account. Ask Aditya
            Construction to add your Google account to your project.
          </p>
        </div>
      ) : (
        projects.map((p) => (
          <section
            key={p.id}
            className="project-card"
            aria-labelledby={`proj-${p.id}`}
          >
            <header>
              <h2 id={`proj-${p.id}`}>{p.name}</h2>
              {p.location && <p className="muted">{p.location}</p>}
            </header>
            <div className="update">
              <p className="update-label">Latest update</p>
              {p.latestUpdate ? (
                <p>
                  {p.latestUpdate.text}{" "}
                  <span className="muted">
                    {formatDate(p.latestUpdate.date)}
                  </span>
                </p>
              ) : (
                <p className="muted">No updates yet.</p>
              )}
            </div>
            <div className="share-grid">
              <UploadPanel project={p} onAdded={addFile(p.id)} />
              <LinkPanel project={p} onAdded={addFile(p.id)} />
            </div>
            <h3>Files</h3>
            <FileList project={p} />
          </section>
        ))
      )}
    </main>
  );
}
