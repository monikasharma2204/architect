// Shared configuration: sites, roles, file rules.

export const SITES = [
  { id: 'site-a', name: 'Site A' },
  { id: 'site-b', name: 'Site B' },
  { id: 'site-c', name: 'Site C' },
  { id: 'site-d', name: 'Site D' },
];

// Folder created inside the owner's Google Drive. Uploads land in
// Projects / <Site name> / <Section name>.
export const ROOT_FOLDER_NAME = 'Projects';

// App metadata (sections, file records, version history, access grants)
// is stored as this JSON file inside the owner's Drive, in the Projects
// folder. There is no separate database.
export const META_FILE_NAME = 'aditya-projects-app-data.json';

// The only accounts that can become Admin. Set in server/.env.
export const ADMIN_EMAILS = (process.env.ADMIN_EMAILS || '')
  .split(',')
  .map((e) => e.trim().toLowerCase())
  .filter(Boolean);

export const isAdminEmail = (email) => ADMIN_EMAILS.includes((email || '').toLowerCase());

export function findSite(siteId) {
  return SITES.find((s) => s.id === siteId) || null;
}

export const ALLOWED_EXTENSIONS = new Set([
  'pdf', 'doc', 'docx', 'xls', 'xlsx', 'jpg', 'jpeg', 'png', 'webp',
]);

export const MAX_FILE_BYTES = 25 * 1024 * 1024;

// File types the browser may preview inline. Everything else downloads.
export const PREVIEWABLE = new Set(['pdf', 'jpg', 'jpeg', 'png', 'webp']);

export function extensionOf(name) {
  const m = /\.([a-z0-9]+)$/i.exec(String(name || '').trim());
  return m ? m[1].toLowerCase() : '';
}

export function safeName(name) {
  const base = String(name || 'file')
    .split(/[\\/]/)
    .pop()
    .replace(/[\u0000-\u001f\u007f"]/g, '')
    .trim();
  return base.slice(0, 180) || 'file';
}
