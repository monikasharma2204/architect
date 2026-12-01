// Shared site/section configuration and role helpers.

export const SITES = [
  { id: 'site-a', name: 'Site A' },
  { id: 'site-b', name: 'Site B' },
  { id: 'site-c', name: 'Site C' },
  { id: 'site-d', name: 'Site D' },
];

export const SECTIONS = [
  { id: 'plumbing', name: 'Plumbing' },
  { id: 'electrical', name: 'Electrical' },
  { id: 'interior', name: 'Interior' },
  { id: 'structural', name: 'Structural' },
];

// Root folder created inside the architect's Google Drive.
export const ROOT_FOLDER_NAME = 'Projects';

export const ADMIN_EMAILS = (process.env.ADMIN_EMAILS || '')
  .split(',')
  .map((e) => e.trim().toLowerCase())
  .filter(Boolean);

export function isAdmin(email) {
  return ADMIN_EMAILS.includes((email || '').toLowerCase());
}

export function findSite(siteId) {
  return SITES.find((s) => s.id === siteId) || null;
}

export function findSection(sectionId) {
  return SECTIONS.find((s) => s.id === sectionId) || null;
}
