// Metadata model for the private area: sections, file records with version
// history, and per-section access grants.
//
// The metadata object is plain JSON. Where it lives depends on the mode:
//   - Live mode: a JSON file inside the owner's Google Drive (drive.js).
//   - Demo mode: a local JSON file (demo.js).
// There is no database either way.

import crypto from 'node:crypto';
import { SITES, findSite, safeName } from './config.js';

const newId = (prefix) => `${prefix}_${crypto.randomBytes(9).toString('hex')}`;
const now = () => new Date().toISOString();

export function emptyMeta() {
  return { version: 1, sections: [], files: [], access: {} };
}

function normalize(meta) {
  const m = meta && typeof meta === 'object' ? meta : emptyMeta();
  if (!Array.isArray(m.sections)) m.sections = [];
  if (!Array.isArray(m.files)) m.files = [];
  if (!m.access || typeof m.access !== 'object') m.access = {};
  return m;
}

// What a file list row looks like for the UI: the record plus its current
// version flattened on top. History stays in `versions` and is only sent to
// the admin (see routes).
export function fileSummary(record) {
  const current = record.versions[record.versions.length - 1];
  return {
    id: record.id,
    sectionId: record.sectionId,
    name: current.name,
    revision: current.n,
    size: current.size,
    mimeType: current.mimeType,
    uploadedAt: current.uploadedAt,
    uploadedBy: current.uploadedBy,
    createdAt: record.createdAt,
    trashedAt: record.trashedAt || null,
  };
}

export class Store {
  // backend: { loadMeta(), saveMeta(meta), uploadToSection(section, file),
  //            fetchFile(ref), renameRemote(ref, name), ready() }
  constructor(backend) {
    this.backend = backend;
    this.meta = null;
  }

  async load() {
    if (!this.meta) {
      this.meta = normalize(await this.backend.loadMeta());
    }
    return this.meta;
  }

  async save() {
    await this.backend.saveMeta(this.meta);
  }

  async ready() {
    return this.backend.ready();
  }

  // --- sections ---

  async sectionsForSite(siteId, { includeTrashed = false } = {}) {
    const meta = await this.load();
    return meta.sections
      .filter((s) => s.siteId === siteId && (includeTrashed || !s.trashedAt))
      .map((s) => ({ ...s, fileCount: meta.files.filter((f) => f.sectionId === s.id && !f.trashedAt).length }))
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }

  async getSection(sectionId) {
    const meta = await this.load();
    return meta.sections.find((s) => s.id === sectionId) || null;
  }

  async createSection(siteId, name, description, byEmail) {
    if (!findSite(siteId)) return null;
    const meta = await this.load();
    const section = {
      id: newId('sec'),
      siteId,
      name: safeName(name).slice(0, 80),
      description: String(description || '').trim().slice(0, 500),
      createdAt: now(),
      createdBy: byEmail,
      trashedAt: null,
      folderId: null,
    };
    meta.sections.push(section);
    await this.save();
    return section;
  }

  async updateSection(sectionId, { name, description }) {
    const meta = await this.load();
    const section = meta.sections.find((s) => s.id === sectionId);
    if (!section) return null;
    if (name !== undefined) section.name = safeName(name).slice(0, 80);
    if (description !== undefined) section.description = String(description).trim().slice(0, 500);
    await this.save();
    return section;
  }

  async trashSection(sectionId) {
    const meta = await this.load();
    const section = meta.sections.find((s) => s.id === sectionId);
    if (!section || section.trashedAt) return null;
    section.trashedAt = now();
    await this.save();
    return section;
  }

  async restoreSection(sectionId) {
    const meta = await this.load();
    const section = meta.sections.find((s) => s.id === sectionId);
    if (!section || !section.trashedAt) return null;
    section.trashedAt = null;
    await this.save();
    return section;
  }

  async trashedSections() {
    const meta = await this.load();
    return meta.sections
      .filter((s) => s.trashedAt)
      .map((s) => ({
        ...s,
        fileCount: meta.files.filter((f) => f.sectionId === s.id).length,
      }));
  }

  // --- files ---

  async filesForSection(sectionId, { includeTrashed = false } = {}) {
    const meta = await this.load();
    return meta.files
      .filter((f) => f.sectionId === sectionId && (includeTrashed || !f.trashedAt))
      .map(fileSummary)
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  async getFile(fileId) {
    const meta = await this.load();
    return meta.files.find((f) => f.id === fileId) || null;
  }

  async addFile(sectionId, version, byEmail) {
    const meta = await this.load();
    const record = {
      id: newId('fil'),
      sectionId,
      createdAt: version.uploadedAt,
      createdBy: byEmail,
      trashedAt: null,
      lastReplacedAt: null,
      versions: [{ n: 1, ...version }],
    };
    meta.files.push(record);
    await this.save();
    return record;
  }

  async addVersion(fileId, version, { replacement = false } = {}) {
    const meta = await this.load();
    const record = meta.files.find((f) => f.id === fileId);
    if (!record) return null;
    record.versions.push({ n: record.versions.length + 1, ...version });
    if (replacement) {
      record.lastReplacedAt = version.uploadedAt;
      record.trashedAt = null;
    }
    await this.save();
    return record;
  }

  // Renaming only changes the current version's display name. Every
  // timestamp (first upload, each version) stays exactly as it was.
  async renameFile(fileId, name) {
    const meta = await this.load();
    const record = meta.files.find((f) => f.id === fileId);
    if (!record) return null;
    record.versions[record.versions.length - 1].name = safeName(name);
    await this.save();
    return record;
  }

  async trashFile(fileId) {
    const meta = await this.load();
    const record = meta.files.find((f) => f.id === fileId);
    if (!record || record.trashedAt) return null;
    record.trashedAt = now();
    await this.save();
    return record;
  }

  async restoreFile(fileId) {
    const meta = await this.load();
    const record = meta.files.find((f) => f.id === fileId);
    if (!record || !record.trashedAt) return null;
    record.trashedAt = null;
    await this.save();
    return record;
  }

  async trashedFiles() {
    const meta = await this.load();
    return meta.files
      .filter((f) => f.trashedAt)
      .map((f) => {
        const section = meta.sections.find((s) => s.id === f.sectionId);
        return {
          ...fileSummary(f),
          site: section ? findSite(section.siteId) : null,
          sectionName: section ? section.name : 'Unknown section',
          versions: f.versions,
        };
      });
  }

  // --- access grants ---

  async accessList(sectionId) {
    const meta = await this.load();
    return [...(meta.access[sectionId] || [])].sort();
  }

  async grant(sectionId, email) {
    const meta = await this.load();
    const clean = String(email || '').trim().toLowerCase();
    if (!clean) return null;
    if (!meta.access[sectionId]) meta.access[sectionId] = [];
    if (!meta.access[sectionId].includes(clean)) {
      meta.access[sectionId].push(clean);
      await this.save();
    }
    return clean;
  }

  async revoke(sectionId, email) {
    const meta = await this.load();
    const clean = String(email || '').trim().toLowerCase();
    const list = meta.access[sectionId] || [];
    const next = list.filter((e) => e !== clean);
    if (next.length === list.length) return false;
    meta.access[sectionId] = next;
    await this.save();
    return true;
  }

  // Every section a contractor email can read, as { site, section } pairs.
  async contractorAssignments(email) {
    const meta = await this.load();
    const clean = (email || '').toLowerCase();
    const out = [];
    for (const [sectionId, emails] of Object.entries(meta.access)) {
      if (!emails.includes(clean)) continue;
      const section = meta.sections.find((s) => s.id === sectionId);
      if (!section || section.trashedAt) continue;
      out.push({ site: findSite(section.siteId), section });
    }
    return out.sort((a, b) => a.site.name.localeCompare(b.site.name) || a.section.name.localeCompare(b.section.name));
  }

  async canReadSection(email, sectionId) {
    const meta = await this.load();
    return (meta.access[sectionId] || []).includes((email || '').toLowerCase());
  }

  async hasAnyAccess(email) {
    const meta = await this.load();
    const clean = (email || '').toLowerCase();
    return Object.values(meta.access).some((emails) => emails.includes(clean));
  }

  // Admin overview: every site with its live section count.
  async siteOverview() {
    const meta = await this.load();
    return SITES.map((site) => ({
      ...site,
      sectionCount: meta.sections.filter((s) => s.siteId === site.id && !s.trashedAt).length,
    }));
  }
}
