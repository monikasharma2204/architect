# Connecting Google sign-in and Google Drive

The site works in two modes:

- **Demo mode** (no setup): if `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` are
  missing, the server runs with sample sign-ins and local sample storage.
  Everything in the private area is labelled "Demo mode".
- **Live mode**: real Google sign-in, uploads saved in the owner's Google
  Drive under `Projects / Site X / Section`, all metadata in Drive. No
  database anywhere.

One-time setup, about 15 minutes:

## 1. Create the Google Cloud project

1. Go to https://console.cloud.google.com/ and sign in with the owner Gmail
   (the one in `ADMIN_EMAILS`).
2. Create a project, for example `aditya-construction-site`.
3. In **APIs & Services > Library**, enable **Google Drive API**.

## 2. Configure the OAuth consent screen

1. **APIs & Services > OAuth consent screen** > choose **External** > Create.
2. Fill in the app name (for example "Aditya Construction Project Login") and
   the support email. No logo or domain verification is needed.
3. On the **Scopes** step, add:
   - `openid`, `email`, `profile` (under "non-sensitive scopes")
   - `https://www.googleapis.com/auth/drive.file` (Google Drive API >
     "See, edit, create and delete only the specific Google Drive files you
     use with this app"). The site can never see other files in the Drive.
4. On **Test users**, add every Google account that will sign in while the
   app is in testing mode: the owner account and each contractor account.
   (While "Publishing status" is **Testing**, only test users can sign in.
   To open it to any account later, click **Publish app**.)

## 3. Create the OAuth client

1. **APIs & Services > Credentials > Create Credentials > OAuth client ID**.
2. Application type: **Web application**.
3. Under **Authorized redirect URIs**, add:
   - `http://localhost:4000/api/auth/google/callback` (local development)
   - `https://<your-real-domain>/api/auth/google/callback` (production, when
     the server is hosted)
4. Copy the **Client ID** and **Client Secret**.

## 4. Fill in server/.env

Copy `server/.env.example` to `server/.env` and fill in:

```
GOOGLE_CLIENT_ID=<from step 3>
GOOGLE_CLIENT_SECRET=<from step 3>
GOOGLE_REDIRECT_URI=http://localhost:4000/api/auth/google/callback
ADMIN_EMAILS=<the owner's Gmail, e.g. jainravi39@gmail.com>
CLIENT_URL=http://localhost:5173
SESSION_SECRET=<any long random string>
PORT=4000
```

In production, set `GOOGLE_REDIRECT_URI` and `CLIENT_URL` to the real domain,
add the production redirect URI in step 3, and set `NODE_ENV=production`.

## 5. First sign-in

1. Start the server (`npm run dev:server`) and the client (`npm run dev:client`).
2. Open the site > **Project Login** > **Sign up with Google** with the owner
   Gmail from `ADMIN_EMAILS`. Only that account can become Admin; anyone else
   sees "This Google account hasn't been granted project access".
3. On the admin dashboard, click **Connect Google Drive** once and approve.
   This stores the Drive permission on the server
   (`server/data/owner-token.json` - never commit or share this file).
4. Create sections, upload files, and add contractor Gmail addresses per
   section. Contractors then use **Sign in with Google** with that exact
   Gmail and only see what was shared with them.

## What is verified where

- App logic (sections, uploads, versions, trash, access, IST timestamps) is
  fully exercised by the automated flow test in demo mode.
- Live Google Drive upload/download/sharing works through the official
  `googleapis` client; it activates as soon as the steps above are done.
  Until then every private screen is clearly labelled demo.
