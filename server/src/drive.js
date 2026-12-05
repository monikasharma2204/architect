// Live Google Drive backend.
//
// Everything lives in the owner's Google Drive; the server holds the owner's
// OAuth refresh token (data/owner-token.json, written once when the owner
// clicks "Connect Google Drive") and uses it for every Drive operation.
// Contractors never get Drive access: they sign in with Google for identity
// only, and this server decides what they may read from the metadata's
// access grants. Drive folders stay private to the owner's account.
//
// Layout in the owner's Drive:
//   Projects /                         <- created by this app
//     aditya-projects-app-data.json    <- sections, file records, versions, access
//     Site A / Plumbing / drawing.pdf  <- one folder per section
//
// The app uses the drive.file scope: it can only see files and folders it
// created itself, nothing else in the owner's Drive.

import { google } from 'googleapis';
import { Readable } from 'node:stream';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ROOT_FOLDER_NAME, META_FILE_NAME, findSite } from './config.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, '..', 'data');
const OWNER_TOKEN_PATH = path.join(DATA_DIR, 'owner-token.json');

export const IDENTITY_SCOPES = ['openid', 'email', 'profile'];
export const DRIVE_SCOPES = ['openid', 'email', 'profile', 'https://www.googleapis.com/auth/drive.file'];

export function oauthClient() {
  return new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    process.env.GOOGLE_REDIRECT_URI || 'http://localhost:4000/api/auth/google/callback'
  );
}

export async function fetchProfile(tokens) {
  const client = oauthClient();
  client.setCredentials(tokens);
  const { data } = await google.oauth2({ version: 'v2', auth: client }).userinfo.get();
  return { email: (data.email || '').toLowerCase(), name: data.name || data.email, verified: data.verified_email !== false };
}

// --- owner token (server-side only) ---

export function ownerInfo() {
  try {
    const saved = JSON.parse(fs.readFileSync(OWNER_TOKEN_PATH, 'utf8'));
    return saved.refresh_token ? { connected: true, email: saved.email || null } : { connected: false };
  } catch {
    return { connected: false };
  }
}

export function saveOwnerToken(tokens, email) {
  if (!tokens.refresh_token) throw new Error('Google did not return a refresh token. Try Connect Google Drive again.');
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(OWNER_TOKEN_PATH, JSON.stringify({ refresh_token: tokens.refresh_token, email }, null, 2), { mode: 0o600 });
}

function ownerDrive() {
  let saved;
  try {
    saved = JSON.parse(fs.readFileSync(OWNER_TOKEN_PATH, 'utf8'));
  } catch {
    const err = new Error('Google Drive is not connected yet. Sign in as the owner and use Connect Google Drive.');
    err.status = 503;
    err.code = 'DRIVE_NOT_CONNECTED';
    throw err;
  }
  const client = oauthClient();
  client.setCredentials({ refresh_token: saved.refresh_token });
  return google.drive({ version: 'v3', auth: client });
}

// --- Drive helpers ---

function escapeQuery(value) {
  return value.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

async function findChild(drive, name, parentId, mimeType) {
  const q = [`name = '${escapeQuery(name)}'`, 'trashed = false'];
  if (parentId) q.push(`'${parentId}' in parents`);
  if (mimeType) q.push(`mimeType = '${mimeType}'`);
  const res = await drive.files.list({ q: q.join(' and '), fields: 'files(id,name)', spaces: 'drive', pageSize: 5 });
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

async function rootFolder(drive, { create }) {
  let id = await findChild(drive, ROOT_FOLDER_NAME, null, 'application/vnd.google-apps.folder');
  if (!id && create) id = await createFolder(drive, ROOT_FOLDER_NAME, null);
  return id;
}

// The section's Drive folder, created on first upload:
// Projects / <Site name> / <Section name>. The folder id is cached on the
// section record in the metadata.
async function sectionFolder(drive, section) {
  if (section.folderId) return section.folderId;
  const site = findSite(section.siteId);
  const root = await rootFolder(drive, { create: true });
  let siteFolder = await findChild(drive, site.name, root, 'application/vnd.google-apps.folder');
  if (!siteFolder) siteFolder = await createFolder(drive, site.name, root);
  let folder = await findChild(drive, section.name, siteFolder, 'application/vnd.google-apps.folder');
  if (!folder) folder = await createFolder(drive, section.name, siteFolder);
  return folder;
}

async function readJsonFile(drive, fileId) {
  const res = await drive.files.get({ fileId, alt: 'media' }, { responseType: 'text' });
  return typeof res.data === 'string' ? JSON.parse(res.data) : res.data;
}

// --- the backend the Store talks to ---

export class DriveBackend {
  constructor() {
    this.metaFileId = null;
  }

  ready() {
    const info = ownerInfo();
    return { connected: info.connected, email: info.email || null, demo: false };
  }

  async loadMeta() {
    if (!ownerInfo().connected) return null; // nothing exists before the owner connects Drive
    const drive = ownerDrive();
    const root = await rootFolder(drive, { create: false });
    if (!root) return null;
    this.metaFileId = await findChild(drive, META_FILE_NAME, root, 'application/json');
    if (!this.metaFileId) return null;
    try {
      return await readJsonFile(drive, this.metaFileId);
    } catch {
      return null;
    }
  }

  async saveMeta(meta) {
    const drive = ownerDrive();
    const root = await rootFolder(drive, { create: true });
    const media = { mimeType: 'application/json', body: Readable.from([JSON.stringify(meta, null, 2)]) };
    if (!this.metaFileId) {
      this.metaFileId = await findChild(drive, META_FILE_NAME, root, 'application/json');
    }
    if (this.metaFileId) {
      await drive.files.update({ fileId: this.metaFileId, media });
    } else {
      const res = await drive.files.create({
        requestBody: { name: META_FILE_NAME, parents: [root] },
        media,
        fields: 'id',
      });
      this.metaFileId = res.data.id;
    }
  }

  // Upload one file into the section's Drive folder. Returns the Drive file
  // id and size only after Drive has confirmed the upload.
  async uploadToSection(section, file) {
    const drive = ownerDrive();
    const folderId = await sectionFolder(drive, section);
    const res = await drive.files.create({
      requestBody: { name: file.name, parents: [folderId] },
      media: { mimeType: file.mimeType || 'application/octet-stream', body: Readable.from(file.buffer) },
      fields: 'id,name,size,mimeType',
    });
    // Remember the folder id on the section record so the next upload skips
    // the folder lookups. The caller saves the metadata.
    section.folderId = folderId;
    return { ref: res.data.id, size: Number(res.data.size || file.buffer.length), folderId };
  }

  async renameRemote(ref, name) {
    const drive = ownerDrive();
    await drive.files.update({ fileId: ref, requestBody: { name } });
  }

  // Rename the section's Drive folder too, if it exists yet. Best effort:
  // the app works from the metadata either way.
  async renameSectionFolder(section) {
    if (!section.folderId || !ownerInfo().connected) return;
    try {
      const drive = ownerDrive();
      await drive.files.update({ fileId: section.folderId, requestBody: { name: section.name } });
    } catch (err) {
      console.warn('Could not rename Drive folder:', err.message);
    }
  }

  async fetchFile(ref) {
    const drive = ownerDrive();
    const res = await drive.files.get({ fileId: ref, alt: 'media' }, { responseType: 'stream' });
    return res.data;
  }
}
