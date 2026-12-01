// Aditya Construction - public site + client dashboard API.
// One server, one domain: it serves the React build and the JSON API.
//
// Modes:
//   - Live: GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET are set, clients sign in
//     with Google and only see projects that list their email in
//     data/projects.json.
//   - Demo: no Google credentials. Sample clients sign in from the login page,
//     and the UI says so. Uploads and Drive links still work for real, but the
//     sign-in and the project access list are demo-only.

import express from 'express';
import session from 'express-session';
import multer from 'multer';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { google } from 'googleapis';

import * as projects from './projects.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = process.env.PORT || 4000;
const CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:5173';
const REDIRECT_URI = process.env.GOOGLE_REDIRECT_URI || `http://localhost:${PORT}/api/auth/google/callback`;
const DEMO_MODE = !(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
const IS_PROD = process.env.NODE_ENV === 'production';

if (DEMO_MODE) {
  console.log('[aditya-construction] No Google credentials found - sign-in and project access are DEMO only.');
}
if (IS_PROD && !process.env.SESSION_SECRET) {
  console.error('[aditya-construction] SESSION_SECRET must be set in production.');
  process.exit(1);
}

const app = express();
app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use(express.json({ limit: '50kb' }));
app.use(
  session({
    secret: process.env.SESSION_SECRET || 'dev-only-secret-change-me',
    resave: false,
    saveUninitialized: false,
    cookie: { httpOnly: true, sameSite: 'lax', secure: IS_PROD, maxAge: 7 * 24 * 60 * 60 * 1000 },
  })
);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: projects.MAX_FILE_BYTES, files: 1 },
  fileFilter: (req, file, cb) => {
    if (!projects.ALLOWED_EXTENSIONS.has(projects.extensionOf(file.originalname))) {
      const err = new Error('This file type is not allowed.');
      err.status = 415;
      return cb(err);
    }
    cb(null, true);
  },
});

const asyncRoute = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

function requireAuth(req, res, next) {
  if (!req.session.user) return res.status(401).json({ error: 'Sign in required' });
  next();
}

// Every project route goes through this. A project the user cannot see gets
// the same 403 as one that does not exist, so ids cannot be probed.
function requireProject(req, res, next) {
  const project = projects.projectIfAllowed(req.session.user, DEMO_MODE, req.params.projectId);
  if (!project) return res.status(403).json({ error: 'Access denied' });
  req.project = project;
  next();
}

const publicUser = (u) => ({ email: u.email, name: u.name, role: u.role });

function oauthClient() {
  return new google.auth.OAuth2(process.env.GOOGLE_CLIENT_ID, process.env.GOOGLE_CLIENT_SECRET, REDIRECT_URI);
}

// --- auth ---

app.get('/api/auth/google', (req, res) => {
  if (DEMO_MODE) return res.redirect(CLIENT_URL + '/login?error=demo_mode');
  const url = oauthClient().generateAuthUrl({ scope: ['openid', 'email', 'profile'], prompt: 'select_account' });
  res.redirect(url);
});

app.get(
  '/api/auth/google/callback',
  asyncRoute(async (req, res) => {
    if (DEMO_MODE) return res.redirect(CLIENT_URL + '/login');
    if (!req.query.code) return res.redirect(CLIENT_URL + '/login?error=missing_code');
    try {
      const client = oauthClient();
      const { tokens } = await client.getToken(String(req.query.code));
      client.setCredentials(tokens);
      const { data } = await google.oauth2({ version: 'v2', auth: client }).userinfo.get();
      if (!data.email || data.verified_email === false) throw new Error('Unverified Google account');
      const email = data.email.toLowerCase();
      req.session.user = { email, name: data.name || email, role: projects.isAdmin(email) ? 'admin' : 'client' };
      res.redirect(CLIENT_URL + '/dashboard');
    } catch (err) {
      console.error('OAuth callback failed:', err.message);
      res.redirect(CLIENT_URL + '/login?error=oauth_failed');
    }
  })
);

app.post('/api/auth/demo-login', (req, res) => {
  if (!DEMO_MODE) return res.status(400).json({ error: 'Demo sign-in is only available in demo mode' });
  const persona = projects.DEMO_PERSONAS.find((p) => p.email === req.body?.email);
  if (!persona) return res.status(400).json({ error: 'Unknown demo sign-in' });
  req.session.user = { email: persona.email, name: persona.name, role: persona.role };
  res.json({ user: publicUser(req.session.user), demoMode: true });
});

app.get('/api/auth/personas', (req, res) => {
  res.json({ personas: DEMO_MODE ? projects.DEMO_PERSONAS : [] });
});

app.get('/api/auth/me', (req, res) => {
  res.json({ user: req.session.user ? publicUser(req.session.user) : null, demoMode: DEMO_MODE });
});

app.post('/api/auth/logout', (req, res) => {
  req.session.destroy(() => res.json({ ok: true }));
});

// --- projects (only the ones this user may see) ---

app.get('/api/projects', requireAuth, (req, res) => {
  const list = projects.projectsFor(req.session.user, DEMO_MODE).map((p) => ({
    ...projects.publicProject(p),
    files: projects.filesFor(p.id),
  }));
  res.json({ projects: list });
});

app.post(
  '/api/projects/:projectId/files',
  requireAuth,
  requireProject,
  (req, res, next) => {
    upload.single('file')(req, res, (err) => {
      if (!err) return next();
      if (err.code === 'LIMIT_FILE_SIZE') return res.status(413).json({ error: 'That file is larger than 25 MB.' });
      if (err.status === 415) return res.status(415).json({ error: err.message });
      next(err);
    });
  },
  (req, res) => {
    if (!req.file) return res.status(400).json({ error: 'Choose a file to upload.' });
    const record = projects.addFile(req.project, req.session.user, {
      originalName: Buffer.from(req.file.originalname, 'latin1').toString('utf8'),
      mimeType: req.file.mimetype,
      buffer: req.file.buffer,
    });
    res.status(201).json({ file: { kind: 'file', id: record.id, name: record.name, size: record.size, added: record.added } });
  }
);

app.get('/api/projects/:projectId/files/:fileId/download', requireAuth, requireProject, (req, res) => {
  const found = projects.findFile(req.project.id, req.params.fileId);
  if (!found || !fs.existsSync(found.filePath)) return res.status(404).json({ error: 'File not found' });
  // Always a download. Uploaded files are never rendered by the browser from
  // our origin, so an uploaded HTML or SVG file cannot run script on this site.
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'private, no-store');
  res.download(found.filePath, found.record.name);
});

app.post('/api/projects/:projectId/links', requireAuth, requireProject, (req, res) => {
  const label = String(req.body?.label || '').trim();
  const url = projects.parseDriveLink(req.body?.url);
  if (!label) return res.status(400).json({ error: 'Add a label for this link.' });
  if (!url) return res.status(400).json({ error: 'Paste a Google Drive or Google Docs link that starts with https://.' });
  const record = projects.addLink(req.project, req.session.user, { label, url });
  res.status(201).json({ link: { kind: 'link', id: record.id, name: record.label, url: record.url, added: record.added } });
});

// --- API error handler ---

app.use('/api', (err, req, res, next) => {
  console.error('API error:', err.message);
  res.status(500).json({ error: 'Something went wrong. Please try again.' });
});

// --- serve the React build (same domain as the public site) ---

const distDir = path.join(__dirname, '..', '..', 'client', 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('*', (req, res) => res.sendFile(path.join(distDir, 'index.html')));
}

app.listen(PORT, () => {
  console.log(`[aditya-construction] listening on http://localhost:${PORT} (${DEMO_MODE ? 'demo' : 'live'} mode)`);
});
