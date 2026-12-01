# Studio Mira — Architect Portfolio + Private Drawing Dashboard

One website, one domain: a warm, minimal, photo-led public portfolio with a
**Project Login** that opens a permission-based drawing dashboard backed by
Google Drive.

- **Frontend:** React 18 + TypeScript (Vite), React Router
- **Backend:** Node.js + Express
- **Storage:** Google Drive API (drawings + file metadata — no separate database)
- **Auth:** Google sign-in (OAuth 2.0), role by account (architect vs contractor)

> The frontend is React.js and the backend is Node/Express, so it sits in the
> MERN family — MongoDB is intentionally left out because drawings and their
> metadata live in Google Drive instead of a database.

## What's inside

### Public portfolio
- Home with a full-bleed featured project image, architect's name and introduction
- Selected Work with photos, descriptions and locations
- Services, About and Contact pages
- Warm, minimal design: off-white background, charcoal text, large images, generous spacing (original design, in the spirit of Norm Architects / GP Architecture)
- **Project Login** button in the header

### Admin dashboard (architect)
- Four project sites (Site A–D), each with Plumbing, Electrical, Interior and Structural sections
- Upload flow: Site A → Plumbing → Upload Drawing → choose file → live progress bar → file appears after Drive confirms
- File list with name, last modified date, size and upload status
- Rename, Replace (new revision, keeps file identity), Move to Trash (with confirmation)
- Grant / revoke view access for a specific contractor's Google account per section
- Copy a section link to share with a contractor

### Contractor dashboard (read-only)
- Lists only the sites/sections shared with the signed-in Google account
- Open or download drawings
- No Upload / Rename / Delete / Manage Access controls
- Opening a section that was never shared (or a forwarded link on the wrong account) shows an **Access denied** screen

### Google Drive layout
```
Projects/
  Site A/
    Plumbing/
    Electrical/
    Interior/
    Structural/
  Site B/
  ...
```
Folders are created on first use, stay **Restricted**, and only the relevant
section folder is shared with a contractor's Google account. Every file list,
download, upload, edit and delete is permission-checked by the server — and in
live mode Drive itself enforces sharing, because each request uses the
signed-in user's own Google token.

## Demo mode vs live mode

**Without Google credentials the app runs in demo mode** so you can preview the
whole product immediately:

- Persona sign-in screen (architect, electrician, plumber) instead of Google
- Sample drawings and sample sharing, stored in memory (resets on restart)
- A clearly visible "Demo preview" banner explains that Google sign-in and
  Drive uploads need to be connected for real use

**Demo personas:**

| Persona | Email | Sees |
| --- | --- | --- |
| Mira Rao (Architect) | architect@studiomira.demo | Full admin dashboard |
| Dev Patel (Electrician) | electrician@brightwire.demo | Site A → Electrical only |
| Ana Torres (Plumber) | plumber@clearflow.demo | Site A → Plumbing only |

Try it: sign in as the electrician, open Site A → Electrical, then paste the
Plumbing link — you get Access denied. Sign in as the architect, grant the
electrician view access to Plumbing, and the same link starts working.

## Run it

```bash
# 1. backend
cd server
npm install
npm run dev          # http://localhost:4000

# 2. frontend (in a second terminal)
cd client
npm install
npm run dev          # http://localhost:5173 (proxies /api to 4000)
```

Open http://localhost:5173 — you're in demo mode until you connect Google.

### Production-style run (single origin)

```bash
cd client && npm run build    # outputs client/dist
cd ../server && npm start     # serves the built app + API together on :4000
```

## Connect real Google sign-in + Drive

1. **Google Cloud Console** → create a project → enable the **Google Drive API**.
2. **OAuth consent screen** → External → fill app name/contact email → add the
   scope `https://www.googleapis.com/auth/drive` (plus email/profile/openid).
   While the app is in "Testing", add the architect's and contractors' Gmail
   addresses as **test users**.
3. **Credentials** → Create **OAuth client ID** (Web application):
   - Authorised JavaScript origin: `http://localhost:4000` (and your domain later)
   - Authorised redirect URI: `http://localhost:4000/api/auth/google/callback`
4. Copy `server/.env.example` to `server/.env` and fill it in:

```
GOOGLE_CLIENT_ID=...apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=...
GOOGLE_REDIRECT_URI=http://localhost:4000/api/auth/google/callback
ADMIN_EMAILS=the-architects-google-account@gmail.com
CLIENT_URL=http://localhost:5173
SESSION_SECRET=a-long-random-string
```

`ADMIN_EMAILS` decides who gets the architect dashboard; every other Google
account lands on the contractor dashboard. Restart the server — the demo banner
disappears and uploads go to real Drive folders.

> Publishing note: the Drive scope is a sensitive scope, so a public
> production app needs Google's OAuth verification. For a portfolio demo or a
> private tool with test users, the consent screen's Testing mode is enough.

## Security notes

- Google credentials live only in `server/.env` (never committed, never sent to the browser)
- Sessions use httpOnly cookies; tokens stay server-side
- File-level actions verify the file belongs to a managed section folder
- Private drawings are only reachable through permission-checked API routes — the public portfolio never touches Drive
- For production: set `NODE_ENV=production` (secure cookies), use HTTPS, and swap the in-memory session store for a persistent one (e.g. connect-mongo or Redis)

## Project structure

```
client/            React + TypeScript (Vite)
  public/images/   portfolio photography
  src/pages/       Home, Work, Services, About, Contact, Login,
                   Dashboard, SiteSections, SectionPage
  src/components/  Header, Footer, DemoBanner, AccessDenied
server/            Express API
  src/config.js    sites, sections, admin list
  src/drive.js     Google Drive + OAuth helpers
  src/demo.js      demo-mode in-memory stand-in for Drive
  src/index.js     routes + permission enforcement
```
