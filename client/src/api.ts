import type { DrawingFile } from './types';

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(path, {
    credentials: 'include',
    headers: options.body && !(options.body instanceof FormData) ? { 'Content-Type': 'application/json' } : undefined,
    ...options,
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({} as { error?: string }));
    throw new ApiError(body.error || `Request failed (${res.status})`, res.status);
  }
  return res.json() as Promise<T>;
}

export const api = {
  get: <T>(path: string) => request<T>(path),
  post: <T>(path: string, body?: unknown) =>
    request<T>(path, { method: 'POST', body: body === undefined ? undefined : JSON.stringify(body) }),
  patch: <T>(path: string, body: unknown) => request<T>(path, { method: 'PATCH', body: JSON.stringify(body) }),
  del: <T>(path: string) => request<T>(path, { method: 'DELETE' }),
};

// Upload with real progress events (fetch cannot report upload progress).
export function uploadDrawing(
  siteId: string,
  sectionId: string,
  file: File,
  onProgress: (percent: number) => void
): Promise<DrawingFile> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `/api/sites/${siteId}/sections/${sectionId}/files`);
    xhr.withCredentials = true;

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100));
    };

    xhr.onload = () => {
      try {
        const body = JSON.parse(xhr.responseText || '{}');
        if (xhr.status >= 200 && xhr.status < 300) resolve(body.file as DrawingFile);
        else reject(new ApiError(body.error || 'Upload failed', xhr.status));
      } catch {
        reject(new ApiError('Upload failed', xhr.status));
      }
    };
    xhr.onerror = () => reject(new ApiError('Upload failed', 0));

    const form = new FormData();
    form.append('file', file);
    xhr.send(form);
  });
}

export function replaceDrawing(fileId: string, file: File): Promise<DrawingFile> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `/api/files/${fileId}/replace`);
    xhr.withCredentials = true;
    xhr.onload = () => {
      try {
        const body = JSON.parse(xhr.responseText || '{}');
        if (xhr.status >= 200 && xhr.status < 300) resolve(body.file as DrawingFile);
        else reject(new ApiError(body.error || 'Replace failed', xhr.status));
      } catch {
        reject(new ApiError('Replace failed', xhr.status));
      }
    };
    xhr.onerror = () => reject(new ApiError('Replace failed', 0));
    const form = new FormData();
    form.append('file', file);
    xhr.send(form);
  });
}

export function formatSize(bytes: number): string {
  if (!bytes) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatDate(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}
