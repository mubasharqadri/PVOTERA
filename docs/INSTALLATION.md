# Paradise VoteRoll — Installation Guide

**Version 1.1.0 · Web · Windows · Linux · Bilingual (English / اردو)**

Paradise VoteRoll is a Next.js 16 (App Router) application backed by PostgreSQL via Drizzle ORM.
It runs anywhere Node.js 20+ runs: a Linux server, a Windows server/workstation, or a managed web host.
The Urdu font (Noto Naskh Arabic) is **bundled** in `public/fonts/` — no extra download or system
font installation is required on any platform.

---

## 1. Prerequisites (all platforms)

| Component | Minimum | Recommended |
|---|---|---|
| Node.js | 20.x | 22 LTS |
| PostgreSQL | 14 | 16 |
| RAM | 2 GB | 4 GB |
| Disk | 2 GB free | 10 GB (photos & backups) |

You need:
- The application source folder (this repository).
- A PostgreSQL database and connection string, e.g. `postgresql://user:password@host:5432/voteroll`.

### Environment variables (`.env` in the project root)

```
DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:5432/app_db
AUTH_SECRET=replace-with-a-long-random-string-at-least-32-chars

# Optional — live NADRA Verisys (issued under your organization's NADRA agreement)
# NADRA_API_URL=https://verisys.example.nadra.gov.pk/api/verify
# NADRA_API_KEY=your-issued-key
```

> `AUTH_SECRET` signs all session tokens. **Always set a unique secret in production.**
> Without NADRA credentials the system runs clearly-labelled offline CNIC structural validation.

---

## 2. Installation on the Web (VPS / cloud / managed host)

1. **Provision** an Ubuntu 22.04+/Debian 12 VPS (or any Node-capable host) and install Node 22 + PostgreSQL 16.
2. **Create the database**
   ```bash
   sudo -u postgres psql -c "CREATE DATABASE voteroll;"
   sudo -u postgres psql -c "ALTER USER postgres PASSWORD 'strong-password';"
   ```
3. **Upload / clone** the application, then from the project root:
   ```bash
   npm install
   npx drizzle-kit push        # creates all tables
   npm run build               # production build
   ```
4. **Configure `.env`** as above (unique `AUTH_SECRET`, real `DATABASE_URL`).
5. **Start under a process manager**
   ```bash
   npm install -g pm2
   pm2 start npm --name voteroll -- start
   pm2 save && pm2 startup
   ```
6. **Reverse proxy + TLS** (Nginx example)
   ```nginx
   server {
     listen 443 ssl;
     server_name vote.example.org;
     ssl_certificate     /etc/letsencrypt/live/vote.example.org/fullchain.pem;
     ssl_certificate_key /etc/letsencrypt/live/vote.example.org/privkey.pem;
     location / {
       proxy_pass http://127.0.0.1:3000;
       proxy_set_header Host $host;
       proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
       proxy_set_header X-Forwarded-Proto https;
     }
   }
   ```
7. **First run:** open `https://vote.example.org` → you are redirected to `/login`.
   Sign in with `admin / Admin@123`, then **change the password immediately** (My Account).
   On first successful request the system auto-seeds roles, the administrator, sample
   constituencies and demo voters (idempotent — never overwrites existing data).

---

## 3. Installation on Windows

1. Install **Node.js 22 LTS** from nodejs.org (check "Add to PATH").
2. Install **PostgreSQL 16** (EDB installer). Remember the `postgres` superuser password.
3. Create the database — open *SQL Shell (psql)* or pgAdmin and run:
   ```sql
   CREATE DATABASE voteroll;
   ```
4. Open **PowerShell** in the project folder:
   ```powershell
   npm install
   notepad .env     # set DATABASE_URL=postgresql://postgres:YOURPASS@127.0.0.1:5432/voteroll and AUTH_SECRET
   npx drizzle-kit push
   npm run build
   npm start
   ```
5. Browse to `http://localhost:3000` → sign in `admin / Admin@123` → change the password.
6. **Run at boot (optional):** use `nssm install ParadiseVoteRoll` with
   - Application: `C:\Program Files\nodejs\node.exe`
   - Arguments: `node_modules\next\dist\bin\next start`
   - Startup directory: your project folder.
   Or use Task Scheduler → "At startup" → `npm start` in the project folder.
7. For LAN access allow TCP 3000 in Windows Firewall (or put IIS ARR in front for TLS).

> Urdu rendering on Windows needs nothing extra: the interface, PDF and Excel outputs use the
> bundled font / standard Excel font fallback. Windows browsers shape Urdu natively.

---

## 4. Installation on Linux (step-by-step)

```bash
# 1. Node 22 (NodeSource)
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt-get install -y nodejs

# 2. PostgreSQL
sudo apt-get install -y postgresql
sudo -u postgres psql -c "CREATE DATABASE voteroll;"
sudo -u postgres psql -c "ALTER USER postgres PASSWORD 'strong-password';"

# 3. Application
cd /opt
sudo mkdir voteroll && sudo chown $USER voteroll
git clone <your-repo-url> voteroll   # or copy the source archive here
cd voteroll
cat > .env <<'EOF'
DATABASE_URL=postgresql://postgres:strong-password@127.0.0.1:5432/voteroll
AUTH_SECRET=$(openssl rand -hex 32)
EOF
npm install
npx drizzle-kit push
npm run build

# 4. Run as a service (systemd)
sudo tee /etc/systemd/system/voteroll.service <<'EOF'
[Unit]
Description=Paradise VoteRoll
After=network.target postgresql.service

[Service]
WorkingDirectory=/opt/voteroll
ExecStart=/usr/bin/npm start
Restart=always
Environment=NODE_ENV=production
User=www-data

[Install]
WantedBy=multi-user.target
EOF
sudo systemctl enable --now voteroll
```

Then place Nginx + Let's Encrypt in front (section 2, step 6) and sign in at your domain.

> **Server-side Urdu PDF** uses the bundled TTF via pdfkit — no `fontconfig`, Pango or system
> Urdu fonts are required on headless Linux servers.

---

## 5. First-login checklist (all platforms)

1. Sign in: **admin / Admin@123** → change password (My Account).
2. **Language:** use the **اردو / English** button (top bar, and on the login page) to switch the
   whole interface. Urdu activates full right-to-left layout. Set the organization-wide
   **Default Language** in Settings for browsers with no personal preference.
3. Settings → set your **Organization name & address** (printed on every report, in either
   language) and footer note.
4. Users & Roles → create operator accounts; adjust the four seeded roles or clone new ones.
5. Constituencies → replace/extend the sample list with your real constituencies.
6. Voters → register voters or bulk-upload via **Excel Import / Export** (download the template
   first — English or Urdu headers are both accepted).
7. Settings → **Download Backup** and store it safely. Schedule regular backups.

## 6. Upgrading (1.0 → 1.1)

```bash
npm install
npx drizzle-kit push   # no schema changes in 1.1; safe to re-run
npm run build
# restart the service (pm2 restart voteroll / systemctl restart voteroll)
```

v1.1 adds bilingual UI/reports and CSV output. The new `defaultLanguage` setting is created
automatically with value `en`; existing data, roles and audit history are untouched.

## 7. Troubleshooting

| Symptom | Fix |
|---|---|
| Login says "Database schema is not initialized" | Run `npx drizzle-kit push` and retry. |
| `DATABASE_URL is required` at startup | Create `.env` in the project root. |
| Urdu shows as boxes in PDF | Ensure `public/fonts/NotoNaskhArabic.ttf` was deployed with the app. |
| Urdu CSV shows garbled in Excel | Open via Data → From Text/CSV with UTF-8, or double-click — files carry a UTF-8 BOM. |
| Camera capture blocked | Browsers require HTTPS (or localhost) for camera access; use Upload instead. |
| Session expires quickly | Settings → Session length (1–72 h); applies at next login. |
| Port 3000 busy | `npm start -- -p 3001` or set `PORT`. |
