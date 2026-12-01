// Studio Mira - architect portfolio + private drawing dashboard.
// One server, one domain: it serves the React app and the JSON API.
//
// Modes:
//   - Live mode when GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET are set:
//     real Google sign-in and real Google Drive storage.
//   - Demo mode otherwise: persona sign-in and in-memory sample data so the
//     product can be previewed end to end. The UI labels this clearly.

import express from 'express';
import session from 'express-session';
import multer from 'multer';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

import { SITES, SECTIONS, isAdmin, findSite, findSection } from './config.js';
import * as gdrive from './drive.js';
import * as demo from './demo.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = process.env.PORT || 4000;
const CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:5173';
const DEMO_MODE = !(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);

if (DEMO_MODE) {
  console.log('[studio-mira] No Google credentials found - running in DEMO mode (sample data).');
}

const app = express();
app.set('trust proxy', 1);
app.use(express.json());
app.use(
  session({
    secret: process.env.SESSION_SECRET || 'dev-only-secret-change-me',
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    },
  })
);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 100 * 1024 * 1024 },
});

const asyncRoute = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// --- helpers ---

function publicUser(user) {
  return { email: user.email, name: user.name, picture: user.picture || null, role: user.role };
}

function requireAuth(req, res, next) {
  if (!req.session.user) return res.status(401).json({ error: 'Sign in required' });
  next();
}

function requireAdmin(req, res, next) {
  if (!req.session.user) return res.status(401).json({ error: 'Sign in required' });
  if (req.session.user.role !== 'architect') return res.status(403).json({ error: 'Access denied' });
  next();
}

function validSiteSection(req, res) {
  const site = findSite(req.params.siteId);
  const section = findSection(req.params.sectionId);
  if (!site || !section) {
    res.status(404).json({ error: 'Unknown site or section' });
    return null;
  }
  return { site, section };
}

// Live mode: Drive client for the signed-in user. Their own token does the
// talking, so Drive enforces sharing on every request.
function userDrive(req) {
  return gdrive.driveFor(req.session.tokens);
}

async function persistRefreshedTokens(req, client) {
  // googleapis mutates credentials on refresh; keep the session copy fresh.
  req.session.tokens = client.credentials || req.session.tokens;
}

// Resolve a section folder for READ access, enforcing permissions:
//   architect -> resolve/create against their Drive
//   contractor -> only via the registry + a Drive read with their own token
async function readableFolder(req, res, siteId, sectionId, { create = false } = {}) {
  const role = req.session.user.role;
  const drive = userDrive(req);
  if (role === 'architect') {
    const folderId = await gdrive.resolveSectionFolder(drive, siteId, sectionId, { create });
    if (!folderId) {
      res.status(404).json({ error: 'Unknown site or section' });
      return null;
    }
    return { drive, folderId };
  }
  const folderId = gdrive.registryGet(siteId, sectionId);
  if (!folderId) {
    res.status(403).json({ error: 'Access denied' });
    return null;
  }
  const allowed = await gdrive.contractorCanRead(drive, folderId);
  if (!allowed) {
    res.status(403).json({ error: 'Access denied' });
    return null;
  }
  return { drive, folderId };
}

// --- auth ---

app.get('/api/auth/google', (req, res) => {
  if (DEMO_MODE) return res.status(400).json({ error: 'Demo mode: use demo sign-in' });
  const client = gdrive.oauthClient();
  const url = client.generateAuthUrl({
    access_type: 'offline',
    prompt: 'consent',
    scope: gdrive.SCOPES,
  });
  res.redirect(url);
});

app.get(
  '/api/auth/google/callback',
  asyncRoute(async (req, res) => {
    if (DEMO_MODE) return res.redirect(CLIENT_URL + '/login');
    const code = req.query.code;
    if (!code) return res.redirect(CLIENT_URL + '/login?error=missing_code');
    try {
      const client = gdrive.oauthClient();
      const { tokens } = await client.getToken(code);
      const profile = await gdrive.fetchProfile(tokens);
      req.session.tokens = tokens;
      req.session.user = {
        email: profile.email,
        name: profile.name || profile.email,
        picture: profile.picture || null,
        role: isAdmin(profile.email) ? 'architect' : 'contractor',
      };
      res.redirect(CLIENT_URL + '/dashboard');
    } catch (err) {
      console.error('OAuth callback failed:', err.message);
      res.redirect(CLIENT_URL + '/login?error=oauth_failed');
    }
  })
);

// Demo-mode sign-in: pick a persona, no Google involved.
app.post('/api/auth/demo-login', (req, res) => {
  if (!DEMO_MODE) return res.status(400).json({ error: 'Demo sign-in is only available in demo mode' });
  const persona = demo.demoUser(req.body?.email);
  if (!persona) return res.status(400).json({ error: 'Unknown demo persona' });
  req.session.user = { email: persona.email, name: persona.name, picture: null, role: persona.role };
  res.json({ user: publicUser(req.session.user), demoMode: true });
});

app.get('/api/auth/personas', (req, res) => {
  res.json({ personas: DEMO_MODE ? demo.DEMO_PERSONAS : [] });
});

app.get('/api/auth/me', (req, res) => {
  res.json({ user: req.session.user ? publicUser(req.session.user) : null, demoMode: DEMO_MODE });
});

app.post('/api/auth/logout', (req, res) => {
  req.session.destroy(() => res.json({ ok: true }));
});

// --- config ---

app.get('/api/config', (req, res) => {
  res.json({ demoMode: DEMO_MODE, sites: SITES, sections: SECTIONS });
});

// --- dashboard summary ---

app.get(
  '/api/dashboard',
  requireAuth,
  asyncRoute(async (req, res) => {
    const user = req.session.user;

    if (user.role === 'architect') {
      // The architect sees the full matrix; folder ids resolve lazily.
      res.json({
        role: 'architect',
        sites: SITES.map((site) => ({
          ...site,
          sections: SECTIONS.map((section) => ({
            ...section,
            link: `/dashboard/${site.id}/${section.id}`,
          })),
        })),
      });
      return;
    }

    // Contractor: only sections actually shared with their account.
    if (DEMO_MODE) {
      const assignments = demo.contractorAssignments(user.email).map(({ siteId, sectionId }) => ({
        site: findSite(siteId),
        section: findSection(sectionId),
        link: `/dashboard/${siteId}/${sectionId}`,
      }));
      res.json({ role: 'contractor', assignments });
      return;
    }

    const drive = userDrive(req);
    const registry = gdrive.registryAll();
    const checks = await Promise.all(
      Object.entries(registry).map(async ([k, folderId]) => {
        const [siteId, sectionId] = k.split('/');
        const ok = await gdrive.contractorCanRead(drive, folderId);
        return ok ? { site: findSite(siteId), section: findSection(sectionId), link: `/dashboard/${siteId}/${sectionId}` } : null;
      })
    );
    res.json({ role: 'contractor', assignments: checks.filter(Boolean) });
  })
);

// --- file list ---

app.get(
  '/api/sites/:siteId/sections/:sectionId/files',
  requireAuth,
  asyncRoute(async (req, res) => {
    const found = validSiteSection(req, res);
    if (!found) return;
    const { site, section } = found;

    if (DEMO_MODE) {
      if (req.session.user.role !== 'architect' && !demo.contractorCanRead(site.id, section.id, req.session.user.email)) {
        return res.status(403).json({ error: 'Access denied' });
      }
      return res.json({ site, section, files: demo.listFiles(site.id, section.id) });
    }

    const ctx = await readableFolder(req, res, site.id, section.id);
    if (!ctx) return;
    const files = await gdrive.listFiles(ctx.drive, ctx.folderId);
    res.json({ site, section, files });
  })
);

// --- upload (architect only) ---

app.post(
  '/api/sites/:siteId/sections/:sectionId/files',
  requireAdmin,
  upload.single('file'),
  asyncRoute(async (req, res) => {
    const found = validSiteSection(req, res);
    if (!found) return;
    const { site, section } = found;
    if (!req.file) return res.status(400).json({ error: 'No file received' });

    if (DEMO_MODE) {
      const drawing = demo.uploadFile(site.id, section.id, req.file);
      return res.status(201).json({ file: drawing });
    }

    const drive = userDrive(req);
    const folderId = await gdrive.resolveSectionFolder(drive, site.id, section.id, { create: true });
    const drawing = await gdrive.uploadFile(drive, folderId, req.file);
    res.status(201).json({ file: drawing });
  })
);

// --- file-level admin actions ---

async function assertManagedLiveFile(req, res) {
  const drive = userDrive(req);
  const meta = await gdrive.getFileMeta(drive, req.params.fileId).catch(() => null);
  if (!meta || meta.trashed || !gdrive.isManagedParent(meta.parents)) {
    res.status(404).json({ error: 'Drawing not found' });
    return null;
  }
  return { drive, meta };
}

app.patch(
  '/api/files/:fileId/rename',
  requireAdmin,
  asyncRoute(async (req, res) => {
    const name = (req.body?.name || '').trim();
    if (!name) return res.status(400).json({ error: 'Name is required' });

    if (DEMO_MODE) {
      const drawing = demo.renameFile(req.params.fileId, name);
      if (!drawing) return res.status(404).json({ error: 'Drawing not found' });
      return res.json({ file: drawing });
    }

    const ctx = await assertManagedLiveFile(req, res);
    if (!ctx) return;
    const drawing = await gdrive.renameFile(ctx.drive, req.params.fileId, name);
    res.json({ file: drawing });
  })
);

app.post(
  '/api/files/:fileId/replace',
  requireAdmin,
  upload.single('file'),
  asyncRoute(async (req, res) => {
    if (!req.file) return res.status(400).json({ error: 'No file received' });

    if (DEMO_MODE) {
      const drawing = demo.replaceFile(req.params.fileId, req.file);
      if (!drawing) return res.status(404).json({ error: 'Drawing not found' });
      return res.json({ file: drawing });
    }

    const ctx = await assertManagedLiveFile(req, res);
    if (!ctx) return;
    const drawing = await gdrive.replaceFile(ctx.drive, req.params.fileId, req.file);
    res.json({ file: drawing });
  })
);

app.delete(
  '/api/files/:fileId',
  requireAdmin,
  asyncRoute(async (req, res) => {
    if (DEMO_MODE) {
      if (!demo.trashFile(req.params.fileId)) return res.status(404).json({ error: 'Drawing not found' });
      return res.json({ ok: true });
    }

    const ctx = await assertManagedLiveFile(req, res);
    if (!ctx) return;
    await gdrive.trashFile(ctx.drive, req.params.fileId);
    res.json({ ok: true });
  })
);

// --- download / open (both roles, permission-checked) ---

app.get(
  '/api/files/:fileId/download',
  requireAuth,
  asyncRoute(async (req, res) => {
    if (DEMO_MODE) {
      // Find which section the demo file belongs to, then enforce access.
      const payload = demo.getFileForDownload(req.params.fileId);
      if (!payload) return res.status(404).json({ error: 'Drawing not found' });
      if (req.session.user.role !== 'architect') {
        const owned = demo
          .contractorAssignments(req.session.user.email)
          .some(({ siteId, sectionId }) =>
            demo.listFiles(siteId, sectionId).some((f) => f.id === req.params.fileId)
          );
        if (!owned) return res.status(403).json({ error: 'Access denied' });
      }
      const disposition = req.query.inline === '1' ? 'inline' : 'attachment';
      res.setHeader('Content-Type', payload.mimeType || 'application/octet-stream');
      res.setHeader('Content-Disposition', `${disposition}; filename="${encodeURIComponent(payload.name)}"`);
      return res.send(payload.body);
    }

    const drive = userDrive(req);
    const meta = await gdrive.getFileMeta(drive, req.params.fileId).catch(() => null);
    // Contractors: Drive itself refuses files that were never shared, so a
    // failed metadata read already lands here as "not found / denied".
    if (!meta || meta.trashed) return res.status(404).json({ error: 'Drawing not found' });
    if (req.session.user.role === 'architect' && !gdrive.isManagedParent(meta.parents)) {
      return res.status(404).json({ error: 'Drawing not found' });
    }
    const disposition = req.query.inline === '1' ? 'inline' : 'attachment';
    res.setHeader('Content-Type', meta.mimeType || 'application/octet-stream');
    res.setHeader('Content-Disposition', `${disposition}; filename="${encodeURIComponent(meta.name)}"`);
    const stream = await gdrive.downloadFile(drive, req.params.fileId);
    stream.pipe(res);
  })
);

// --- access management (architect only) ---

app.get(
  '/api/sites/:siteId/sections/:sectionId/access',
  requireAdmin,
  asyncRoute(async (req, res) => {
    const found = validSiteSection(req, res);
    if (!found) return;
    const { site, section } = found;

    if (DEMO_MODE) {
      return res.json({ permissions: demo.listAccess(site.id, section.id) });
    }

    const drive = userDrive(req);
    const folderId = await gdrive.resolveSectionFolder(drive, site.id, section.id, { create: true });
    const permissions = await gdrive.listAccess(drive, folderId);
    res.json({ permissions: permissions.filter((p) => p.emailAddress !== req.session.user.email) });
  })
);

app.post(
  '/api/sites/:siteId/sections/:sectionId/access',
  requireAdmin,
  asyncRoute(async (req, res) => {
    const found = validSiteSection(req, res);
    if (!found) return;
    const { site, section } = found;
    const email = (req.body?.email || '').trim().toLowerCase();
    if (!email || !email.includes('@')) return res.status(400).json({ error: 'A valid Google account email is required' });

    if (DEMO_MODE) {
      const permission = demo.grantAccess(site.id, section.id, email);
      return res.status(201).json({ permission });
    }

    const drive = userDrive(req);
    const folderId = await gdrive.resolveSectionFolder(drive, site.id, section.id, { create: true });
    const permission = await gdrive.grantAccess(drive, folderId, email);
    res.status(201).json({ permission });
  })
);

app.delete(
  '/api/sites/:siteId/sections/:sectionId/access/:permissionId',
  requireAdmin,
  asyncRoute(async (req, res) => {
    const found = validSiteSection(req, res);
    if (!found) return;
    const { site, section } = found;

    if (DEMO_MODE) {
      demo.revokeAccess(site.id, section.id, req.params.permissionId);
      return res.json({ ok: true });
    }

    const drive = userDrive(req);
    const folderId = gdrive.registryGet(site.id, section.id);
    if (!folderId) return res.status(404).json({ error: 'Section not found' });
    await gdrive.revokeAccess(drive, folderId, req.params.permissionId);
    res.json({ ok: true });
  })
);

// --- API error handler ---

app.use('/api', (err, req, res, next) => {
  console.error('API error:', err.message);
  const status = err.code === 403 || err.status === 403 ? 403 : 500;
  res.status(status).json({ error: status === 403 ? 'Access denied' : 'Something went wrong. Please try again.' });
});

// --- serve the React build (same domain as the portfolio) ---

const distDir = path.join(__dirname, '..', '..', 'client', 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('*', (req, res) => res.sendFile(path.join(distDir, 'index.html')));
}

app.listen(PORT, () => {
  console.log(`[studio-mira] listening on http://localhost:${PORT} (${DEMO_MODE ? 'demo' : 'live'} mode)`);
});
