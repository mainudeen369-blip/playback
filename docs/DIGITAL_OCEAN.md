# DigitalOcean — scale-up (Playback)

**Early stage:** keep the UI on Vercel and the API on [Render](./RENDER.md) (free).  
**When you have more users:** move the API here (always-on + Postgres). You can keep Vercel for the web, or host web + API on DO.

## 1) Account
1. Sign up: https://cloud.digitalocean.com  
2. Add a payment method  
3. Create a project: **Playback**

## 2) Push latest code
Repo: https://github.com/mainudeen369-blip/playback  

## 3) Deploy API (App Platform)
1. **Create** → **Apps** → **GitHub** → select `playback`  
2. Source directory: **`api`**  
3. Build command: `npm install`  
4. Run command: `npm start`  
5. HTTP port: **8080**  
6. Env vars:

```
PORT=8080
JWT_SECRET=change-this-to-a-long-random-string
ADMIN_USER=admin
ADMIN_PASS=your-strong-password
```

7. Deploy → copy the API URL (e.g. `https://playback-api-xxxxx.ondigitalocean.app`)

## 4) Deploy Web (same App or second App)
**Option A — second App Platform app**
1. New App → same GitHub repo  
2. Source directory: **`app`**  
3. Build: `npm install && npm run build`  
4. Output dir: **`dist`** (Static Site) **or** run with `npx serve dist -l $PORT`  
5. Env:

```
VITE_API_URL=https://YOUR-API-URL-FROM-STEP-3
```

**Important:** `VITE_API_URL` must be set **before** build (Vite bakes it in).

**Option B — Droplet (more control)**
1. Create Ubuntu Droplet  
2. Install Node 22  
3. Clone repo, run `api` with PM2, build `app`, serve with Nginx  
4. Point domain A records to Droplet IP  

## 5) Test
1. Open web URL  
2. Language → **English** (default)  
3. **Play as Guest**  
4. Raja Rani → unfold paper → see **English + Tamil** role + **+points**  
5. Admin login: `admin` / your `ADMIN_PASS`

## 6) Domain (optional)
1. Domains → add `play.yourdomain.com`  
2. Attach to web app  
3. Later: `api.yourdomain.com` → API app  

## 7) Later
- Managed Postgres (replace JSON file DB)  
- Backups  
- Android APK via Capacitor when games are ready  

## Cost (ballpark)
- 1–2 App Platform basic apps: low monthly  
- Postgres: add when you need it  
