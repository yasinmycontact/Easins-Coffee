# Easins Coffee — Specialty Roastery & Artisan Bakery

Official full-stack web experience for **Easins Coffee** (Satarkul, Uttar Badda, Kazibari, Dhaka).

## Features
- **5 Core Pages:** `index.html`, `about.html`, `menu.html`, `gallery.html`, `contact.html`
- **Executive Store Ops (`/admin`):** Password-protected operations console (`admin.html`) for managing orders, table reservations, contact inquiries, menu stock, and newsletter subscribers
- **Scroll Choreography:** Lenis smooth scroll + GSAP ScrollTrigger Pinned Portal, 5-Act Pinned Theatre, 72-frame scroll-scrubbed canvas, Bento grid, and depth parallax
- **Backend & Database:** Zero-dependency Node.js HTTP server (`server.js`) + SQLite (`db.js` / `coffee_shop.db`)

## Run Locally
```bash
node server.js
```
Open: `http://localhost:3000/` (Admin console: `http://localhost:3000/admin`)

## Push to GitHub & Host Live
1. Create a new repository on GitHub (e.g., `easins-coffee`).
2. Push this folder:
   ```bash
   git remote add origin https://github.com/<YOUR_USERNAME>/easins-coffee.git
   git push -u origin main
   ```
3. **Frontend (GitHub Pages):** Repo **Settings → Pages → Source: Deploy from a branch (`main` / `/root`) → Save**.
4. **Full Backend (Render / Railway):** Connect the same GitHub repository as a Web Service (`Start Command: node server.js`).
