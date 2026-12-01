// Demo mode: an in-memory stand-in for Google Drive so the whole product can
// be previewed before Google Cloud credentials are connected. Everything the
// UI shows in demo mode is sample data, and the UI labels it as such.
//
// Demo personas:
//   architect@studiomira.demo    -> architect (admin) dashboard
//   electrician@brightwire.demo  -> contractor, sees Site A / Electrical
//   plumber@clearflow.demo       -> contractor, sees Site A / Plumbing

import { findSite, findSection } from './config.js';

export const DEMO_PERSONAS = [
  {
    email: 'architect@studiomira.demo',
    name: 'Mira Rao',
    role: 'architect',
    blurb: 'Architect - full admin dashboard',
  },
  {
    email: 'electrician@brightwire.demo',
    name: 'Dev Patel',
    role: 'contractor',
    blurb: 'Electrician - sees Site A / Electrical only',
  },
  {
    email: 'plumber@clearflow.demo',
    name: 'Ana Torres',
    role: 'contractor',
    blurb: 'Plumber - sees Site A / Plumbing only',
  },
];

let seq = 1;
const nextId = () => `demo-file-${seq++}`;

// files: "siteId/sectionId" -> drawing[]
const files = new Map();
// access: "siteId/sectionId" -> Set of contractor emails
const access = new Map();

function key(siteId, sectionId) {
  return `${siteId}/${sectionId}`;
}

function demoContent(siteId, sectionId, name) {
  const site = findSite(siteId)?.name || siteId;
  const section = findSection(sectionId)?.name || sectionId;
  return [
    'STUDIO MIRA - DEMO DRAWING',
    '',
    `File: ${name}`,
    `Location: ${site} / ${section}`,
    '',
    'This is sample content served by demo mode.',
    'Connect Google credentials to store and serve real drawings from Google Drive.',
  ].join('\n');
}

function seedFile(siteId, sectionId, name, daysAgo, sizeKb) {
  const k = key(siteId, sectionId);
  if (!files.has(k)) files.set(k, []);
  files.get(k).push({
    id: nextId(),
    name,
    modified: new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000).toISOString(),
    size: sizeKb * 1024,
    mimeType: name.endsWith('.pdf') ? 'application/pdf' : 'application/octet-stream',
    status: 'Uploaded',
    content: demoContent(siteId, sectionId, name),
  });
}

function seedAccess(siteId, sectionId, emails) {
  access.set(key(siteId, sectionId), new Set(emails));
}

seedFile('site-a', 'plumbing', 'Plumbing-Layout-R2.pdf', 2, 482);
seedFile('site-a', 'plumbing', 'Drainage-Details-R1.pdf', 9, 358);
seedFile('site-a', 'electrical', 'Lighting-Plan-R3.pdf', 1, 511);
seedFile('site-a', 'electrical', 'Wiring-Schedule-R1.pdf', 6, 274);
seedFile('site-a', 'interior', 'Joinery-Elevations-R1.pdf', 4, 640);
seedFile('site-b', 'structural', 'Foundation-Plan-R2.pdf', 12, 705);

seedAccess('site-a', 'electrical', ['electrician@brightwire.demo']);
seedAccess('site-a', 'plumbing', ['plumber@clearflow.demo']);

export function demoUser(email) {
  return DEMO_PERSONAS.find((p) => p.email === email) || null;
}

export function listFiles(siteId, sectionId) {
  return (files.get(key(siteId, sectionId)) || []).map(({ content, ...rest }) => rest);
}

export function uploadFile(siteId, sectionId, file) {
  const k = key(siteId, sectionId);
  if (!files.has(k)) files.set(k, []);
  const drawing = {
    id: nextId(),
    name: file.originalname,
    modified: new Date().toISOString(),
    size: file.size,
    mimeType: file.mimetype || 'application/octet-stream',
    status: 'Uploaded',
    content: demoContent(siteId, sectionId, file.originalname),
  };
  files.get(k).push(drawing);
  const { content, ...rest } = drawing;
  return rest;
}

function findDrawing(fileId) {
  for (const [k, list] of files) {
    const idx = list.findIndex((f) => f.id === fileId);
    if (idx !== -1) return { k, idx, drawing: list[idx] };
  }
  return null;
}

export function renameFile(fileId, name) {
  const found = findDrawing(fileId);
  if (!found) return null;
  found.drawing.name = name;
  found.drawing.modified = new Date().toISOString();
  const { content, ...rest } = found.drawing;
  return rest;
}

export function replaceFile(fileId, file) {
  const found = findDrawing(fileId);
  if (!found) return null;
  found.drawing.modified = new Date().toISOString();
  found.drawing.size = file.size;
  found.drawing.mimeType = file.mimetype || found.drawing.mimeType;
  const [siteId, sectionId] = found.k.split('/');
  found.drawing.content = demoContent(siteId, sectionId, found.drawing.name);
  const { content, ...rest } = found.drawing;
  return rest;
}

export function trashFile(fileId) {
  const found = findDrawing(fileId);
  if (!found) return false;
  files.get(found.k).splice(found.idx, 1);
  return true;
}

export function getFileForDownload(fileId) {
  const found = findDrawing(fileId);
  if (!found) return null;
  return {
    name: found.drawing.name,
    mimeType: found.drawing.mimeType,
    body: found.drawing.content,
  };
}

export function grantAccess(siteId, sectionId, email) {
  const k = key(siteId, sectionId);
  if (!access.has(k)) access.set(k, new Set());
  access.get(k).add(email.toLowerCase());
  return { id: `perm-${email.toLowerCase()}`, emailAddress: email.toLowerCase(), role: 'reader', type: 'user' };
}

export function listAccess(siteId, sectionId) {
  const set = access.get(key(siteId, sectionId)) || new Set();
  return [...set].map((email) => ({ id: `perm-${email}`, emailAddress: email, role: 'reader', type: 'user' }));
}

export function revokeAccess(siteId, sectionId, permissionId) {
  const set = access.get(key(siteId, sectionId));
  if (!set) return;
  const email = permissionId.replace(/^perm-/, '');
  set.delete(email);
}

export function contractorCanRead(siteId, sectionId, email) {
  const set = access.get(key(siteId, sectionId));
  return !!set && set.has((email || '').toLowerCase());
}

// Every site/section a contractor can currently read.
export function contractorAssignments(email) {
  const result = [];
  for (const [k, set] of access) {
    if (set.has((email || '').toLowerCase())) {
      const [siteId, sectionId] = k.split('/');
      result.push({ siteId, sectionId });
    }
  }
  return result;
}
