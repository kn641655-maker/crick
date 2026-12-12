# CricketRise - From Village to Professional Cricket
Node.js + Express + SQLite. Real login, database and video uploads. All files sit in ONE folder (no sub-folders).

## Files
server.js, package.json, package-lock.json, render.yaml, index.html, app.js, logo.svg, README.md
Optional: hca-logo.png (put the official HCA logo here, with HCA's permission; it shows in header and footer).

## Put it online (Render)
1. GitHub: create a new repository, click Add file > Upload files, drag all the files above, click Commit.
2. render.com: New > Blueprint > choose that repository. Enter ADMIN_EMAIL and ADMIN_PASSWORD when asked.
3. Deploy. Render gives you your public link (https://....onrender.com).
A persistent disk (needed to keep data and videos) requires a paid Render instance; render.yaml uses the starter plan.
Demo logins (password demo123): player@demo.in, coach@demo.in, scout@demo.in; admin = your ADMIN_EMAIL.
Before real players join: set SEED to off in Render and delete demo accounts in Admin > Users.

## Run on your own computer
Install Node.js 18+, open a terminal in this folder, run: npm install   then: npm start   then open http://localhost:3000
