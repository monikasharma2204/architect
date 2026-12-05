ADITYA CONSTRUCTION SITE - COMPLETE PROJECT (5 Dec 2026)
This is the WHOLE project, not just changed files. Nothing gets merged or
replaced - it works on its own in a fresh folder.

HOW TO INSTALL (about 5 minutes)
1. Make a new empty folder, for example "aditya-site-new".
   (Keep your current "architect-site" folder untouched until the new one
   works - it is your backup.)
2. Extract this ZIP into that new folder.
3. In VS Code, open the new folder. Open the terminal (Ctrl+`) and run:
     npm run setup
   (this installs the libraries for server and client - needed ONCE,
   only because this is a fresh folder)
4. Then start the site:
     npm run dev:server
     npm run dev:client
5. Open http://localhost:5173 and press Ctrl+Shift+R.
6. When it all works, you can delete your old broken "architect-site" folder.

WHAT THIS IS
- The complete site: home, about, our work + the new Project Login,
  admin and contractor dashboards, Drive uploads, version history, Trash,
  section access - everything from the last two deliveries.
- Your images, configs and package.json files are all inside.
- It runs in demo mode until you follow server/SETUP-GOOGLE.md (one-time
  Google setup for live sign-in and Drive storage).
- Admin is monika779803@gmail.com (set in server/.env.example; to go live,
  copy it to server/.env - SETUP-GOOGLE.md explains).

NOTES
- You never need npm i again after step 3 for future updates from me -
  future ZIPs will be only changed files to paste over this project.
- If you created a server/.env or client/.env with your own keys in the old
  folder, copy that one file into the new folder too (same place).
