# Render — API hosting (Playback)

**Now:** API on Render (free). **Web:** keep Vercel.  
**Later (more users):** move API (+ Postgres) to [DigitalOcean](./DIGITAL_OCEAN.md).

## Why Render first
- Free web service for early users  
- Socket.io online rooms work (service must stay reachable)  
- One-click from GitHub  

**Note (free plan):** the service **sleeps** after ~15 min idle — first request / join can take ~30–60s to wake. JSON file DB is **ephemeral** (redeploys and sleep wipe guest data and reaction clips). Admin re-uploads saved clips from the browser vault when you open Admin again. Fine for testing; not for production scale.

## 1) Deploy API
1. Sign up: https://dashboard.render.com  
2. **New** → **Blueprint** (uses `render.yaml`) **or** **Web Service**  
3. Connect GitHub repo `mainudeen369-blip/playback`  
4. If manual Web Service (not Blueprint):
   - Root directory: **`api`**
   - Build: `npm install`
   - Start: `npm start`
   - Health check path: `/health`
5. Env vars:

```
JWT_SECRET=<long-random-string>
ADMIN_USER=admin
ADMIN_PASS=<your-strong-password>
```

6. Deploy → copy URL, e.g. `https://playback-api.onrender.com`

## 2) Point Vercel at Render
In Vercel project → **Settings → Environment Variables**:

```
VITE_API_URL=https://YOUR-RENDER-URL
```

Redeploy the frontend (**Deployments → Redeploy**). Vite bakes `VITE_API_URL` at build time.

## 3) Test
1. Open https://playback-self.vercel.app  
2. Guest login  
3. Create Room / Join Room from two browsers (or phone + PC)  
4. Admin: `admin` / your `ADMIN_PASS`

## 4) When you outgrow free Render
| Need | Move to |
|------|---------|
| Always-on (no sleep) | Render paid **or** DigitalOcean App Platform |
| Persistent users/scores | Managed Postgres (DO or Render) |
| More control / cost | [DigitalOcean guide](./DIGITAL_OCEAN.md) |

Keep the same env names (`JWT_SECRET`, `ADMIN_*`, later `DATABASE_URL`) so the cutover is mostly DNS + `VITE_API_URL`.
