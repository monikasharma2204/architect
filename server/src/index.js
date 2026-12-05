// Aditya Construction - public portfolio + private project file management.
// One server, one domain: it serves the React build and the JSON API.
//
// Modes:
//   - Live: GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET are set. People sign in
//     with Google. The owner's Drive holds every upload and the app's
//     metadata (see drive.js). The owner connects Drive once from the admin
//     dashboard.
//   - Demo: no Google credentials. Sample sign-ins, local sample storage
//     (demo.js), and the UI labels everything as demo.
//
// Roles are decided on the backend only:
//   - admin      -> the Google account listed in ADMIN_EMAILS (server/.env)
//   - contractor -> a Google account the admin granted to at least one section
//   - anything else -> "hasn't been granted project access"

import express from "express";
import session from "express-session";
import multer from "multer";
import path from "node:path";
import fs from "node:fs";
import { pipeline } from "node:stream/promises";
import { fileURLToPath } from "node:url";
import cors from "cors";
import {
  SITES,
  findSite,
  isAdminEmail,
  ALLOWED_EXTENSIONS,
  PREVIEWABLE,
  MAX_FILE_BYTES,
  extensionOf,
  safeName,
} from "./config.js";
import { Store, fileSummary } from "./store.js";
import {
  DriveBackend,
  oauthClient,
  fetchProfile,
  IDENTITY_SCOPES,
  DRIVE_SCOPES,
  saveOwnerToken,
  ownerInfo,
} from "./drive.js";
import { DemoBackend, DEMO_PERSONAS, isDemoAdmin } from "./demo.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = process.env.PORT || 4000;
const CLIENT_URL = process.env.CLIENT_URL || "http://localhost:5173";
const REDIRECT_URI =
  process.env.GOOGLE_REDIRECT_URI ||
  `http://localhost:${PORT}/api/auth/google/callback`;
const DEMO_MODE = !(
  process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
);
const IS_PROD = process.env.NODE_ENV === "production";

const allowedOrigins = [
  CLIENT_URL,
  ...(process.env.CORS_ORIGINS || "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean),
];

const store = new Store(DEMO_MODE ? new DemoBackend() : new DriveBackend());

if (DEMO_MODE) {
  console.log(
    "[aditya] No Google credentials found - running in DEMO mode (sample sign-ins and storage).",
  );
}
if (IS_PROD && !process.env.SESSION_SECRET) {
  console.error("[aditya] SESSION_SECRET must be set in production.");
  process.exit(1);
}

const app = express();
app.set("trust proxy", 1);
app.disable("x-powered-by");
app.use(
  cors({
    origin: allowedOrigins,
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  }),
);
app.use(express.json({ limit: "50kb" }));
app.use(
  session({
    secret: process.env.SESSION_SECRET || "dev-only-secret-change-me",
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: IS_PROD ? "none" : "lax",
      secure: IS_PROD,
      maxAge: 7 * 24 * 60 * 60 * 1000,
    },
  }),
);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_BYTES, files: 1 },
  fileFilter: (req, file, cb) => {
    if (!ALLOWED_EXTENSIONS.has(extensionOf(file.originalname))) {
      const err = new Error(
        "This file type is not allowed. Use PDF, Word, Excel, JPG, PNG or WebP.",
      );
      err.status = 415;
      return cb(err);
    }
    cb(null, true);
  },
});

const asyncRoute = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

// --- identity and roles ---

async function roleFor(email) {
  if (!email) return null;
  if (DEMO_MODE ? isDemoAdmin(email) : isAdminEmail(email)) return "admin";
  if (await store.hasAnyAccess(email)) return "contractor";
  return null;
}

async function currentUser(req) {
  if (!req.session.email) return null;
  const role = await roleFor(req.session.email);
  if (!role) return null;
  return {
    email: req.session.email,
    name: req.session.name || req.session.email,
    role,
  };
}

function requireAuth(req, res, next) {
  currentUser(req)
    .then((user) => {
      if (!user) return res.status(401).json({ error: "no_access" });
      req.user = user;
      next();
    })
    .catch(next);
}

function requireAdmin(req, res, next) {
  if (req.user.role !== "admin")
    return res.status(403).json({ error: "Only the admin can do that." });
  next();
}

// Admin can do anything. A contractor can only read a section that is live
// and granted to their verified Google account.
function loadSectionForRead(req, res, next) {
  (async () => {
    const section = await store.getSection(req.params.sectionId);
    if (!section) return res.status(404).json({ error: "Section not found" });
    if (req.user.role !== "admin") {
      if (
        section.trashedAt ||
        !(await store.canReadSection(req.user.email, section.id))
      ) {
        return res.status(403).json({ error: "no_access" });
      }
    }
    req.section = section;
    next();
  })().catch(next);
}

// Resolves a file id and checks read access through its section.
function loadFileForRead(req, res, next) {
  (async () => {
    const record = await store.getFile(req.params.fileId);
    if (!record) return res.status(404).json({ error: "File not found" });
    const section = await store.getSection(record.sectionId);
    if (!section) return res.status(404).json({ error: "File not found" });
    if (req.user.role !== "admin") {
      if (
        record.trashedAt ||
        section.trashedAt ||
        !(await store.canReadSection(req.user.email, section.id))
      ) {
        return res.status(403).json({ error: "no_access" });
      }
    }
    req.fileRecord = record;
    req.section = section;
    next();
  })().catch(next);
}

const requireDrive = (req, res, next) => {
  if (!DEMO_MODE && !ownerInfo().connected) {
    return res.status(503).json({
      error:
        "Google Drive is not connected yet. Sign in as the owner and use Connect Google Drive.",
    });
  }
  next();
};

const multerWrap = (req, res, next) => {
  upload.single("file")(req, res, (err) => {
    if (!err) return next();
    if (err.code === "LIMIT_FILE_SIZE")
      return res.status(413).json({ error: "That file is larger than 25 MB." });
    if (err.status) return res.status(err.status).json({ error: err.message });
    next(err);
  });
};

function decodedUploadName(req) {
  return safeName(
    Buffer.from(req.file.originalname, "latin1").toString("utf8"),
  );
}

// --- auth routes ---

app.get("/api/auth/google", (req, res) => {
  if (DEMO_MODE) return res.redirect(CLIENT_URL + "/login?error=demo_mode");
  const mode = req.query.mode === "signup" ? "signup" : "signin";
  const url = oauthClient().generateAuthUrl({
    scope: IDENTITY_SCOPES,
    prompt: "select_account",
    state: mode,
    redirect_uri: REDIRECT_URI,
  });
  res.redirect(url);
});

app.get(
  "/api/auth/google/callback",
  asyncRoute(async (req, res) => {
    if (DEMO_MODE) return res.redirect(CLIENT_URL + "/login");
    if (!req.query.code)
      return res.redirect(CLIENT_URL + "/login?error=oauth_failed");
    try {
      const client = oauthClient();
      const { tokens } = await client.getToken({
        code: String(req.query.code),
        redirect_uri: REDIRECT_URI,
      });
      const profile = await fetchProfile(tokens);
      if (!profile.email || !profile.verified)
        throw new Error("Unverified Google account");
      const role = await roleFor(profile.email);
      if (!role) return res.redirect(CLIENT_URL + "/login?error=no_access");
      req.session.email = profile.email;
      req.session.name = profile.name;
      res.redirect(CLIENT_URL + "/dashboard");
    } catch (err) {
      console.error("OAuth callback failed:", err.message);
      res.redirect(CLIENT_URL + "/login?error=oauth_failed");
    }
  }),
);

// Owner-only: connect Google Drive. Captures the offline refresh token the
// server uses for every Drive operation.
app.get("/api/auth/drive", requireAuth, requireAdmin, (req, res) => {
  if (DEMO_MODE) return res.redirect(CLIENT_URL + "/dashboard");
  const url = oauthClient().generateAuthUrl({
    scope: DRIVE_SCOPES,
    access_type: "offline",
    prompt: "consent",
    state: "drive",
    redirect_uri: REDIRECT_URI,
  });
  res.redirect(url);
});

app.get(
  "/api/drive/status",
  requireAuth,
  requireAdmin,
  asyncRoute(async (req, res) => {
    res.json({ drive: await store.ready() });
  }),
);

app.post("/api/auth/demo-login", (req, res) => {
  if (!DEMO_MODE)
    return res
      .status(400)
      .json({ error: "Demo sign-in is only available in demo mode" });
  const persona = DEMO_PERSONAS.find((p) => p.email === req.body?.email);
  if (!persona) return res.status(400).json({ error: "Unknown demo sign-in" });
  req.session.email = persona.email;
  req.session.name = persona.name;
  res.json({ ok: true });
});

app.get("/api/auth/personas", (req, res) => {
  res.json({ personas: DEMO_MODE ? DEMO_PERSONAS : [] });
});

app.get(
  "/api/auth/me",
  asyncRoute(async (req, res) => {
    const user = await currentUser(req);
    res.json({ user, demoMode: DEMO_MODE, drive: await store.ready() });
  }),
);

app.post("/api/auth/logout", (req, res) => {
  req.session.destroy(() => res.json({ ok: true }));
});

// --- overview ---

app.get(
  "/api/overview",
  requireAuth,
  asyncRoute(async (req, res) => {
    if (req.user.role === "admin") {
      const sites = await store.siteOverview();
      const trashedSections = await store.trashedSections();
      const trashedFiles = await store.trashedFiles();
      return res.json({
        role: "admin",
        sites,
        trashCount: trashedSections.length + trashedFiles.length,
      });
    }
    const assignments = await store.contractorAssignments(req.user.email);
    res.json({
      role: "contractor",
      assignments: assignments.map(({ site, section }) => ({
        site,
        section: {
          id: section.id,
          name: section.name,
          description: section.description,
        },
      })),
    });
  }),
);

// --- sections ---

app.get(
  "/api/sites/:siteId/sections",
  requireAuth,
  asyncRoute(async (req, res) => {
    const site = findSite(req.params.siteId);
    if (!site) return res.status(404).json({ error: "Site not found" });
    let sections = await store.sectionsForSite(site.id);
    if (req.user.role !== "admin") {
      const allowed = [];
      for (const s of sections) {
        if (await store.canReadSection(req.user.email, s.id)) allowed.push(s);
      }
      sections = allowed;
    }
    res.json({ site, sections, canManage: req.user.role === "admin" });
  }),
);

app.post(
  "/api/sites/:siteId/sections",
  requireAuth,
  requireAdmin,
  requireDrive,
  asyncRoute(async (req, res) => {
    const site = findSite(req.params.siteId);
    if (!site) return res.status(404).json({ error: "Site not found" });
    const name = String(req.body?.name || "").trim();
    if (!name)
      return res.status(400).json({ error: "Section Name is required." });
    const section = await store.createSection(
      site.id,
      name,
      req.body?.description,
      req.user.email,
    );
    res.status(201).json({ section });
  }),
);

app.get(
  "/api/sections/:sectionId",
  requireAuth,
  loadSectionForRead,
  asyncRoute(async (req, res) => {
    const files = await store.filesForSection(req.section.id);
    const out = {
      site: findSite(req.section.siteId),
      section: req.section,
      files,
      canManage: req.user.role === "admin",
    };
    if (req.user.role === "admin") {
      out.access = await store.accessList(req.section.id);
      out.fileCount = files.length;
    }
    res.json(out);
  }),
);

app.patch(
  "/api/sections/:sectionId",
  requireAuth,
  requireAdmin,
  asyncRoute(async (req, res) => {
    const before = await store.getSection(req.params.sectionId);
    if (!before) return res.status(404).json({ error: "Section not found" });
    if (req.body?.name !== undefined && !String(req.body.name).trim()) {
      return res.status(400).json({ error: "Section Name is required." });
    }
    const section = await store.updateSection(req.params.sectionId, {
      name: req.body?.name,
      description: req.body?.description,
    });
    if (!DEMO_MODE && req.body?.name && req.body.name !== before.name) {
      await store.backend.renameSectionFolder(section);
    }
    res.json({ section });
  }),
);

app.delete(
  "/api/sections/:sectionId",
  requireAuth,
  requireAdmin,
  asyncRoute(async (req, res) => {
    const section = await store.trashSection(req.params.sectionId);
    if (!section) return res.status(404).json({ error: "Section not found" });
    res.json({ section });
  }),
);

app.post(
  "/api/sections/:sectionId/restore",
  requireAuth,
  requireAdmin,
  asyncRoute(async (req, res) => {
    const section = await store.restoreSection(req.params.sectionId);
    if (!section)
      return res.status(404).json({ error: "Section not found in Trash" });
    res.json({ section });
  }),
);

// --- section access grants (admin) ---

app.post(
  "/api/sections/:sectionId/access",
  requireAuth,
  requireAdmin,
  asyncRoute(async (req, res) => {
    const section = await store.getSection(req.params.sectionId);
    if (!section) return res.status(404).json({ error: "Section not found" });
    const email = String(req.body?.email || "")
      .trim()
      .toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))
      return res
        .status(400)
        .json({ error: "Enter a valid Google email address." });
    await store.grant(section.id, email);
    res.status(201).json({ access: await store.accessList(section.id) });
  }),
);

app.delete(
  "/api/sections/:sectionId/access/:email",
  requireAuth,
  requireAdmin,
  asyncRoute(async (req, res) => {
    const removed = await store.revoke(req.params.sectionId, req.params.email);
    if (!removed)
      return res
        .status(404)
        .json({ error: "That account does not have access to this section." });
    res.json({ access: await store.accessList(req.params.sectionId) });
  }),
);

// --- files ---

app.post(
  "/api/sections/:sectionId/files",
  requireAuth,
  requireAdmin,
  requireDrive,
  multerWrap,
  asyncRoute(async (req, res) => {
    const section = await store.getSection(req.params.sectionId);
    if (!section || section.trashedAt)
      return res.status(404).json({ error: "Section not found" });
    if (!req.file)
      return res.status(400).json({ error: "Choose a file to upload." });
    const name = decodedUploadName(req);
    const stored = await store.backend.uploadToSection(section, {
      name,
      mimeType: req.file.mimetype,
      buffer: req.file.buffer,
    });
    const record = await store.addFile(
      section.id,
      {
        name,
        ref: stored.ref,
        size: stored.size,
        mimeType: req.file.mimetype || "application/octet-stream",
        uploadedAt: new Date().toISOString(),
        uploadedBy: req.user.email,
      },
      req.user.email,
    );
    res.status(201).json({ file: fileSummary(record) });
  }),
);

// Full record incl. version history. Admin only - history is private.
app.get(
  "/api/files/:fileId",
  requireAuth,
  requireAdmin,
  asyncRoute(async (req, res) => {
    const record = await store.getFile(req.params.fileId);
    if (!record) return res.status(404).json({ error: "File not found" });
    res.json({
      file: {
        ...fileSummary(record),
        versions: record.versions,
        lastReplacedAt: record.lastReplacedAt,
      },
    });
  }),
);

app.patch(
  "/api/files/:fileId",
  requireAuth,
  requireAdmin,
  asyncRoute(async (req, res) => {
    const name = String(req.body?.name || "").trim();
    if (!name) return res.status(400).json({ error: "File name is required." });
    const record = await store.renameFile(req.params.fileId, name);
    if (!record) return res.status(404).json({ error: "File not found" });
    const current = record.versions[record.versions.length - 1];
    try {
      await store.backend.renameRemote(current.ref, current.name);
    } catch (err) {
      console.warn("Drive rename failed (metadata name saved):", err.message);
    }
    res.json({ file: fileSummary(record) });
  }),
);

app.post(
  "/api/files/:fileId/versions",
  requireAuth,
  requireAdmin,
  requireDrive,
  multerWrap,
  asyncRoute(async (req, res) => {
    const record = await store.getFile(req.params.fileId);
    if (!record || record.trashedAt)
      return res.status(404).json({ error: "File not found" });
    if (!req.file)
      return res.status(400).json({ error: "Choose a file to upload." });
    const section = await store.getSection(record.sectionId);
    const name = decodedUploadName(req);
    const stored = await store.backend.uploadToSection(section, {
      name,
      mimeType: req.file.mimetype,
      buffer: req.file.buffer,
    });
    const updated = await store.addVersion(record.id, {
      name,
      ref: stored.ref,
      size: stored.size,
      mimeType: req.file.mimetype || "application/octet-stream",
      uploadedAt: new Date().toISOString(),
      uploadedBy: req.user.email,
    });
    res.status(201).json({ file: fileSummary(updated) });
  }),
);

// Upload Replacement on a trashed file: links the new upload to the same
// record (same history) and brings the record back to live.
app.post(
  "/api/files/:fileId/replacement",
  requireAuth,
  requireAdmin,
  requireDrive,
  multerWrap,
  asyncRoute(async (req, res) => {
    const record = await store.getFile(req.params.fileId);
    if (!record) return res.status(404).json({ error: "File not found" });
    if (!record.trashedAt)
      return res.status(400).json({ error: "This file is not in Trash." });
    if (!req.file)
      return res.status(400).json({ error: "Choose a file to upload." });
    const section = await store.getSection(record.sectionId);
    const name = decodedUploadName(req);
    const stored = await store.backend.uploadToSection(section, {
      name,
      mimeType: req.file.mimetype,
      buffer: req.file.buffer,
    });
    const updated = await store.addVersion(
      record.id,
      {
        name,
        ref: stored.ref,
        size: stored.size,
        mimeType: req.file.mimetype || "application/octet-stream",
        uploadedAt: new Date().toISOString(),
        uploadedBy: req.user.email,
      },
      { replacement: true },
    );
    res.status(201).json({ file: fileSummary(updated) });
  }),
);

app.delete(
  "/api/files/:fileId",
  requireAuth,
  requireAdmin,
  asyncRoute(async (req, res) => {
    const record = await store.trashFile(req.params.fileId);
    if (!record) return res.status(404).json({ error: "File not found" });
    res.json({ file: fileSummary(record) });
  }),
);

app.post(
  "/api/files/:fileId/restore",
  requireAuth,
  requireAdmin,
  asyncRoute(async (req, res) => {
    const record = await store.restoreFile(req.params.fileId);
    if (!record)
      return res.status(404).json({ error: "File not found in Trash" });
    res.json({ file: fileSummary(record) });
  }),
);

async function sendFile(req, res, disposition) {
  const record = req.fileRecord;
  const current = record.versions[record.versions.length - 1];
  const ext = extensionOf(current.name);
  const stream = await store.backend.fetchFile(current.ref);
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Cache-Control", "private, no-store");
  if (disposition === "inline") {
    res.setHeader("Content-Type", current.mimeType);
    res.setHeader(
      "Content-Disposition",
      `inline; filename*=UTF-8''${encodeURIComponent(current.name)}`,
    );
  } else {
    res.setHeader(
      "Content-Disposition",
      `attachment; filename*=UTF-8''${encodeURIComponent(current.name)}`,
    );
  }
  await pipeline(stream, res);
}

app.get(
  "/api/files/:fileId/download",
  requireAuth,
  loadFileForRead,
  asyncRoute(async (req, res) => {
    await sendFile(req, res, "attachment");
  }),
);

// Inline preview only for PDFs and images; Office files always download.
app.get(
  "/api/files/:fileId/preview",
  requireAuth,
  loadFileForRead,
  asyncRoute(async (req, res) => {
    const current = req.fileRecord.versions[req.fileRecord.versions.length - 1];
    if (!PREVIEWABLE.has(extensionOf(current.name))) {
      return sendFile(req, res, "attachment");
    }
    await sendFile(req, res, "inline");
  }),
);

// --- trash (admin) ---

app.get(
  "/api/trash",
  requireAuth,
  requireAdmin,
  asyncRoute(async (req, res) => {
    const sections = await store.trashedSections();
    const files = await store.trashedFiles();
    res.json({
      sections: sections.map((s) => ({ ...s, site: findSite(s.siteId) })),
      files,
    });
  }),
);

// --- API error handler ---

app.use("/api", (err, req, res, next) => {
  if (err.code === "DRIVE_NOT_CONNECTED") {
    return res.status(503).json({ error: err.message });
  }
  console.error("API error:", err);
  res.status(err.status || 500).json({
    error: err.status ? err.message : "Something went wrong. Please try again.",
  });
});

// --- serve the React build (same domain as the public site) ---

const distDir = path.join(__dirname, "..", "..", "client", "dist");
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get("*", (req, res, next) => {
    if (req.path.startsWith("/api/")) return next();
    res.sendFile(path.join(distDir, "index.html"));
  });
}

app.listen(PORT, () => {
  console.log(
    `[aditya] listening on http://localhost:${PORT} (${DEMO_MODE ? "demo" : "live"} mode)`,
  );
});
