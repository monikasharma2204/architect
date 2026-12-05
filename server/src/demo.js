// Demo backend: same interface as the Google Drive backend, but stores
// metadata in data/demo-data.json and uploaded bytes in data/demo-uploads/.
// Used only when GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET are missing, so the
// whole workflow can be previewed without any Google setup. Everything in
// this mode is sample data and the UI says so.

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, '..', 'data');
const DEMO_FILE = path.join(DATA_DIR, 'demo-data.json');
const UPLOAD_DIR = path.join(DATA_DIR, 'demo-uploads');

export const DEMO_PERSONAS = [
  {
    email: 'owner@demo.adityaconstruction',
    name: 'Ravi Jain (demo owner)',
    role: 'admin',
    blurb: 'Admin - manages every site, section, file and access grant',
  },
  {
    email: 'electrician@demo.adityaconstruction',
    name: 'Dev Patel (demo contractor)',
    role: 'contractor',
    blurb: 'Contractor - sees Site A / Electrical only',
  },
];

const DEMO_ADMIN_EMAILS = ['owner@demo.adityaconstruction'];

export const isDemoAdmin = (email) => DEMO_ADMIN_EMAILS.includes((email || '').toLowerCase());

function daysAgo(n, h = 0) {
  return new Date(Date.now() - n * 86400000 - h * 3600000).toISOString();
}

function seedMeta() {
  const secPlumbing = { id: 'sec_demo_plumbing', siteId: 'site-a', name: 'Plumbing', description: 'Water supply and drainage drawings', createdAt: daysAgo(30), createdBy: DEMO_ADMIN_EMAILS[0], trashedAt: null, folderId: null };
  const secElectrical = { id: 'sec_demo_electrical', siteId: 'site-a', name: 'Electrical', description: 'Lighting and wiring plans', createdAt: daysAgo(28), createdBy: DEMO_ADMIN_EMAILS[0], trashedAt: null, folderId: null };
  const secStructural = { id: 'sec_demo_structural', siteId: 'site-b', name: 'Structural', description: 'Foundation and framing drawings', createdAt: daysAgo(20), createdBy: DEMO_ADMIN_EMAILS[0], trashedAt: null, folderId: null };

  const demoNote = (name) =>
    [
      'ADITYA CONSTRUCTION - DEMO FILE',
      '',
      `File: ${name}`,
      '',
      'This is sample content from demo mode.',
      'Connect Google credentials and the uploaded bytes are the real file.',
    ].join('\n');

  const files = [
    {
      id: 'fil_demo_plumbing_layout',
      sectionId: secPlumbing.id,
      createdAt: daysAgo(14),
      createdBy: DEMO_ADMIN_EMAILS[0],
      trashedAt: null,
      lastReplacedAt: null,
      versions: [
        { n: 1, name: 'plumbing-layout.pdf', ref: 'demo_plumbing_layout_v1.txt', size: 482113, mimeType: 'application/pdf', uploadedAt: daysAgo(14), uploadedBy: DEMO_ADMIN_EMAILS[0] },
        { n: 2, name: 'plumbing-layout-revised.pdf', ref: 'demo_plumbing_layout_v2.txt', size: 496002, mimeType: 'application/pdf', uploadedAt: daysAgo(3), uploadedBy: DEMO_ADMIN_EMAILS[0] },
      ],
    },
    {
      id: 'fil_demo_lighting',
      sectionId: secElectrical.id,
      createdAt: daysAgo(6),
      createdBy: DEMO_ADMIN_EMAILS[0],
      trashedAt: null,
      lastReplacedAt: null,
      versions: [
        { n: 1, name: 'lighting-plan.pdf', ref: 'demo_lighting_plan_v1.txt', size: 511488, mimeType: 'application/pdf', uploadedAt: daysAgo(6), uploadedBy: DEMO_ADMIN_EMAILS[0] },
      ],
    },
    {
      id: 'fil_demo_foundation',
      sectionId: secStructural.id,
      createdAt: daysAgo(12),
      createdBy: DEMO_ADMIN_EMAILS[0],
      trashedAt: null,
      lastReplacedAt: null,
      versions: [
        { n: 1, name: 'foundation-plan.pdf', ref: 'demo_foundation_plan_v1.txt', size: 705331, mimeType: 'application/pdf', uploadedAt: daysAgo(12), uploadedBy: DEMO_ADMIN_EMAILS[0] },
      ],
    },
  ];

  return {
    version: 1,
    demo: true,
    sections: [secPlumbing, secElectrical, secStructural],
    files,
    access: { [secElectrical.id]: ['electrician@demo.adityaconstruction'] },
    _notes: files.flatMap((f) => f.versions.map((v) => [v.ref, demoNote(v.name)])),
  };
}

export class DemoBackend {
  ready() {
    return { connected: true, email: null, demo: true };
  }

  async loadMeta() {
    fs.mkdirSync(UPLOAD_DIR, { recursive: true });
    let meta;
    try {
      meta = JSON.parse(fs.readFileSync(DEMO_FILE, 'utf8'));
    } catch {
      meta = seedMeta();
      this.writeMeta(meta);
    }
    // Materialise seeded demo content on disk (stored in the JSON so one file
    // carries the whole seed).
    for (const [ref, content] of meta._notes || []) {
      const p = path.join(UPLOAD_DIR, ref);
      if (!fs.existsSync(p)) fs.writeFileSync(p, content, { mode: 0o600 });
    }
    return meta;
  }

  writeMeta(meta) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const tmp = DEMO_FILE + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(meta, null, 2));
    fs.renameSync(tmp, DEMO_FILE);
  }

  async saveMeta(meta) {
    this.writeMeta(meta);
  }

  async uploadToSection(section, file) {
    fs.mkdirSync(UPLOAD_DIR, { recursive: true });
    const ref = `upload_${crypto.randomBytes(9).toString('hex')}`;
    fs.writeFileSync(path.join(UPLOAD_DIR, ref), file.buffer, { mode: 0o600 });
    return { ref, size: file.buffer.length };
  }

  async renameRemote() {
    // Demo refs are random ids; the display name lives in the metadata only.
  }

  async renameSectionFolder() {}

  async fetchFile(ref) {
    if (!/^[a-z0-9_]+$/i.test(ref)) {
      const err = new Error('File not found');
      err.status = 404;
      throw err;
    }
    return fs.createReadStream(path.join(UPLOAD_DIR, ref));
  }
}
