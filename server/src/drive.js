// Google Drive integration (live mode).
//
// Drawings and all file metadata live in the architect's Google Drive:
//
//   Projects / Site A / Plumbing
//   Projects / Site A / Electrical
//   ...
//
// The only thing kept outside Drive is .folder-registry.json, a small
// server-side cache mapping "site-a/plumbing" -> Drive folder ID. It holds
// no drawing data and no user data; it exists so contractors (who cannot see
// the parent folders) can be pointed at the exact shared section folder.
// Actual access enforcement always happens against Drive itself: a
// contractor's request uses their own Google token, so Drive refuses folders
// that were never shared with them and the app returns Access denied.

import { google } from 'googleapis';
import { Readable } from 'node:stream';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SITES, SECTIONS, ROOT_FOLDER_NAME } from './config.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REGISTRY_PATH = path.join(__dirname, '..', '.folder-registry.json');

export const SCOPES = [
  'openid',
  'email',
  'profile',
  'https://www.googleapis.com/auth/drive',
];

export function oauthClient() {
  return new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    process.env.GOOGLE_REDIRECT_URI || 'http://localhost:4000/api/auth/google/callback'
  );
}

export function driveFor(tokens) {
  const client = oauthClient();
  client.setCredentials(tokens);
  return google.drive({ version: 'v3', auth: client });
}

// --- folder registry (ID cache only, not a drawing database) ---

function loadRegistry() {
  try {
    return JSON.parse(fs.readFileSync(REGISTRY_PATH, 'utf8'));
  } catch {
    return {};
  }
}

function saveRegistry(registry) {
  fs.writeFileSync(REGISTRY_PATH, JSON.stringify(registry, null, 2));
}

export function registryGet(siteId, sectionId) {
  return loadRegistry()[`${siteId}/${sectionId}`] || null;
}

export function registryAll() {
  return loadRegistry();
}

function registrySet(siteId, sectionId, folderId) {
  const registry = loadRegistry();
  registry[`${siteId}/${sectionId}`] = folderId;
  saveRegistry(registry);
}

// --- folder resolution ---

function escapeQuery(value) {
  return value.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

async function findFolder(drive, name, parentId) {
  const q = [
    `name = '${escapeQuery(name)}'`,
    "mimeType = 'application/vnd.google-apps.folder'",
    'trashed = false',
  ];
  if (parentId) q.push(`'${parentId}' in parents`);
  const res = await drive.files.list({ q: q.join(' and '), fields: 'files(id,name)', spaces: 'drive' });
  return res.data.files?.[0]?.id || null;
}

async function createFolder(drive, name, parentId) {
  const res = await drive.files.create({
    requestBody: {
      name,
      mimeType: 'application/vnd.google-apps.folder',
      ...(parentId ? { parents: [parentId] } : {}),
    },
    fields: 'id',
  });
  return res.data.id;
}

// Resolve the section folder for the architect, creating Projects/Site/Section
// on first use. Returns null for unknown site/section ids.
export async function resolveSectionFolder(drive, siteId, sectionId, { create = false } = {}) {
  const cached = registryGet(siteId, sectionId);
  if (cached) return cached;
  const site = SITES.find((s) => s.id === siteId);
  const section = SECTIONS.find((s) => s.id === sectionId);
  if (!site || !section) return null;
  if (!create) return null;

  let root = await findFolder(drive, ROOT_FOLDER_NAME, null);
  if (!root) root = await createFolder(drive, ROOT_FOLDER_NAME, null);

  let siteFolder = await findFolder(drive, site.name, root);
  if (!siteFolder) siteFolder = await createFolder(drive, site.name, root);

  let sectionFolder = await findFolder(drive, section.name, siteFolder);
  if (!sectionFolder) sectionFolder = await createFolder(drive, section.name, siteFolder);

  registrySet(siteId, sectionId, sectionFolder);
  return sectionFolder;
}

// --- files ---

function toDrawing(f) {
  return {
    id: f.id,
    name: f.name,
    modified: f.modifiedTime,
    size: Number(f.size || 0),
    mimeType: f.mimeType,
    status: 'Uploaded',
  };
}

export async function listFiles(drive, folderId) {
  const res = await drive.files.list({
    q: `'${folderId}' in parents and trashed = false`,
    fields: 'files(id,name,modifiedTime,size,mimeType)',
    orderBy: 'name',
    pageSize: 200,
  });
  return (res.data.files || []).map(toDrawing);
}

export async function uploadFile(drive, folderId, file) {
  const res = await drive.files.create({
    requestBody: { name: file.originalname, parents: [folderId] },
    media: {
      mimeType: file.mimetype || 'application/octet-stream',
      body: Readable.from(file.buffer),
    },
    fields: 'id,name,modifiedTime,size,mimeType',
  });
  return toDrawing(res.data);
}

export async function replaceFile(drive, fileId, file) {
  const res = await drive.files.update({
    fileId,
    media: {
      mimeType: file.mimetype || 'application/octet-stream',
      body: Readable.from(file.buffer),
    },
    fields: 'id,name,modifiedTime,size,mimeType',
  });
  return toDrawing(res.data);
}

export async function renameFile(drive, fileId, name) {
  const res = await drive.files.update({
    fileId,
    requestBody: { name },
    fields: 'id,name,modifiedTime,size,mimeType',
  });
  return toDrawing(res.data);
}

export async function trashFile(drive, fileId) {
  await drive.files.update({ fileId, requestBody: { trashed: true } });
}

export async function getFileMeta(drive, fileId) {
  const res = await drive.files.get({ fileId, fields: 'id,name,mimeType,parents,trashed' });
  return res.data;
}

export async function downloadFile(drive, fileId) {
  const res = await drive.files.get({ fileId, alt: 'media' }, { responseType: 'stream' });
  return res.data;
}

// A file is managed by this app only when its parent folder is one of the
// registered section folders. Prevents file-level actions on arbitrary Drive
// files the signed-in account happens to own.
export function isManagedParent(parents) {
  const known = new Set(Object.values(loadRegistry()));
  return (parents || []).some((p) => known.has(p));
}

// --- sharing ---

export async function grantAccess(drive, folderId, email) {
  const res = await drive.permissions.create({
    fileId: folderId,
    requestBody: { type: 'user', role: 'reader', emailAddress: email },
    sendNotificationEmail: false,
    fields: 'id,emailAddress,role,type',
  });
  return res.data;
}

export async function listAccess(drive, folderId) {
  const res = await drive.permissions.list({
    fileId: folderId,
    fields: 'permissions(id,emailAddress,role,type,displayName)',
  });
  return (res.data.permissions || []).filter((p) => p.type === 'user');
}

export async function revokeAccess(drive, folderId, permissionId) {
  await drive.permissions.delete({ fileId: folderId, permissionId });
}

// Contractor-side check: try to read the folder with the contractor's own
// token. Drive itself decides; anything Drive refuses becomes Access denied.
export async function contractorCanRead(drive, folderId) {
  try {
    await drive.files.get({ fileId: folderId, fields: 'id' });
    return true;
  } catch {
    return false;
  }
}

// --- identity ---

export async function fetchProfile(tokens) {
  const client = oauthClient();
  client.setCredentials(tokens);
  const oauth2 = google.oauth2({ version: 'v2', auth: client });
  const res = await oauth2.userinfo.get();
  return { email: res.data.email, name: res.data.name, picture: res.data.picture };
}
