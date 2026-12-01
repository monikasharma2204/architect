# Aditya Construction

One-page site (Home, About Us, Our Work, contact) plus a private Client Dashboard.
React + Vite in `client/`, Express in `server/`.

## Run

    cd server && npm install && cp .env.example .env && npm start
    cd client && npm install && npm run dev      # or `npm run build`, the server serves client/dist

## Configuration (server/.env)

- GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET: Google sign-in. Without them the dashboard runs in demo mode with sample clients and says so on screen.
- SESSION_SECRET: long random string.
- ADMIN_EMAILS: comma separated emails that can see every project.

## Clients and projects

Edit `server/data/projects.json`. Each project has `id`, `name`, `location`, `latestUpdate` and a `clients` list of Google emails. A client sees only projects that list their email.

## Files

Uploads are saved in `server/data/uploads/<project>/` and are never served as static files. Every list, upload, download and Drive link route checks project access on the server. Drive links are stored as links only; the client must share the file in Drive.
