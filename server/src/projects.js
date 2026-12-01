// Client projects, who can see them, and the file/link store.
//
// - data/projects.json   : the list of projects, their latest update and the
//                          Google accounts allowed to see each one. Edit this
//                          file to add a project or give a client access.
// - data/store.json      : metadata for uploaded files and saved Drive links.
// - data/uploads/<project>/<file id>
//                        : the uploaded files. Not served statically; they are
//                          only reachable through the authenticated download
//                          route, which checks project access first.

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, '..', 'data');
export const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');
const PROJECTS_FILE = path.join(DATA_DIR, 'projects.json');
const STORE_FILE = path.join(DATA_DIR, 'store.json');

fs.mkdirSync(UPLOAD_DIR, { recursive: true });

export const ADMIN_EMAILS = (process.env.ADMIN_EMAILS || '')
  .split(',')
  .map((e) => e.trim().toLowerCase())
  .filter(Boolean);

export const isAdmin = (email) => ADMIN_EMAILS.includes((email || '').toLowerCase());

function readJson(file, fallback) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return fallback;
  }
}

function loadProjects() {
  return readJson(PROJECTS_FILE, { projects: [] }).projects;
}

let store = readJson(STORE_FILE, { files: [], links: [] });
function saveStore() {
  const tmp = STORE_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(store, null, 2));
  fs.renameSync(tmp, STORE_FILE);
}

// Demo mode only: sample clients and sample updates so the dashboard can be
// previewed without any Google account. Never used when Google is configured.
export const DEMO_PERSONAS = [
  { email: 'rakesh.client@demo.adityaconstruction', name: 'Rakesh (demo client)', role: 'client', blurb: 'Sees The Tapri and The Meraaki Kitchen' },
  { email: 'neha.client@demo.adityaconstruction', name: 'Neha (demo client)', role: 'client', blurb: 'Sees Vijay Lodha House only' },
  { email: 'ravi@demo.adityaconstruction', name: 'Ravi Jain (demo admin)', role: 'admin', blurb: 'Sees every project' },
];

const DEMO_ACCESS = {
  'rakesh.client@demo.adityaconstruction': ['the-tapri', 'the-meraaki-kitchen'],
  'neha.client@demo.adityaconstruction': ['vijay-lodha-house'],
};

const DEMO_UPDATES = {
  'the-tapri': { text: 'Sample update: final lighting check completed.', date: '2026-11-24' },
  'the-meraaki-kitchen': { text: 'Sample update: landscape layout shared for review.', date: '2026-11-20' },
  'vijay-lodha-house': { text: 'Sample update: handover checklist is ready.', date: '2026-11-28' },
};

export function projectsFor(user, demoMode) {
  const email = user.email.toLowerCase();
  return loadProjects()
    .filter((p) => {
      if (user.role === 'admin' || isAdmin(email)) return true;
      if (demoMode) return (DEMO_ACCESS[email] || []).includes(p.id);
      return (p.clients || []).map((c) => c.toLowerCase()).includes(email);
    })
    .map((p) => ({
      ...p,
      latestUpdate: p.latestUpdate || (demoMode ? DEMO_UPDATES[p.id] : null) || null,
    }));
}

// The one access check every project route goes through.
export function projectIfAllowed(user, demoMode, projectId) {
  return projectsFor(user, demoMode).find((p) => p.id === projectId) || null;
}

export function publicProject(project) {
  return { id: project.id, name: project.name, location: project.location || null, latestUpdate: project.latestUpdate };
}

export function filesFor(projectId) {
  const files = store.files
    .filter((f) => f.projectId === projectId)
    .map((f) => ({ kind: 'file', id: f.id, name: f.name, size: f.size, mimeType: f.mimeType, added: f.added, addedBy: f.addedBy }));
  const links = store.links
    .filter((l) => l.projectId === projectId)
    .map((l) => ({ kind: 'link', id: l.id, name: l.label, url: l.url, added: l.added, addedBy: l.addedBy }));
  return [...files, ...links].sort((a, b) => b.added.localeCompare(a.added));
}

const newId = () => crypto.randomBytes(12).toString('hex');

export const ALLOWED_EXTENSIONS = new Set([
  'pdf', 'png', 'jpg', 'jpeg', 'webp', 'gif', 'heic',
  'xls', 'xlsx', 'csv', 'doc', 'docx', 'ppt', 'pptx', 'txt', 'dwg', 'dxf',
]);

export const MAX_FILE_BYTES = 25 * 1024 * 1024;

export function extensionOf(name) {
  return path.extname(name || '').slice(1).toLowerCase();
}

export function safeName(name) {
  // Keep what the client typed, minus path parts and control characters.
  const base = path.basename(String(name || 'file')).replace(/[\u0000-\u001f\u007f"\\/]/g, '').trim();
  return base.slice(0, 180) || 'file';
}

export function addFile(project, user, { originalName, mimeType, buffer }) {
  const id = newId();
  const dir = path.join(UPLOAD_DIR, project.id);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, id), buffer, { mode: 0o600 });
  const record = {
    id,
    projectId: project.id,
    name: safeName(originalName),
    mimeType,
    size: buffer.length,
    added: new Date().toISOString(),
    addedBy: user.email,
  };
  store.files.push(record);
  saveStore();
  return record;
}

export function findFile(projectId, fileId) {
  const record = store.files.find((f) => f.id === fileId && f.projectId === projectId);
  if (!record) return null;
  return { record, filePath: path.join(UPLOAD_DIR, projectId, record.id) };
}

const DRIVE_HOSTS = new Set(['drive.google.com', 'docs.google.com']);

export function parseDriveLink(raw) {
  let url;
  try {
    url = new URL(String(raw || '').trim());
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' || !DRIVE_HOSTS.has(url.hostname)) return null;
  return url.toString();
}

export function addLink(project, user, { label, url }) {
  const record = {
    id: newId(),
    projectId: project.id,
    label: String(label).trim().slice(0, 120),
    url,
    added: new Date().toISOString(),
    addedBy: user.email,
  };
  store.links.push(record);
  saveStore();
  return record;
}
