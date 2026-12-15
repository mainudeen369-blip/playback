# Playback

Nostalgic childhood games — web now, Android later (Capacitor).

## Live

- GitHub: https://github.com/mainudeen369-blip/playback  
- Web (Vercel): https://playback-self.vercel.app  
- API: **Render** (see [docs/RENDER.md](docs/RENDER.md)) — set `VITE_API_URL` on Vercel after first deploy  

## Run locally

```bash
# API (auth, rooms, points, admin)
cd api
npm install
npm run dev
# http://127.0.0.1:8787

# Web UI
cd app
npm install
npm run dev
# http://127.0.0.1:5173
```

**Admin:** `admin` / `playback123`  
**Default language:** English (asked on first launch)  
**Auth:** Guest or Create account  
**Games:** Raja Rani (local + online rooms), Finger Cricket, Book Cricket, Dots & Boxes (pass-and-play)  
**Friends:** Create/join room with shareable code → Raja Rani online  

## Hosting

| Stage | Web | API |
|-------|-----|-----|
| Now | Vercel | [Render](docs/RENDER.md) (free) |
| More users | Vercel or DO | [DigitalOcean](docs/DIGITAL_OCEAN.md) + Postgres |

## DigitalOcean (later)

See [docs/DIGITAL_OCEAN.md](docs/DIGITAL_OCEAN.md) when you outgrow free Render.

## Folders

| Path | Purpose |
|------|---------|
| `app/` | React web + Capacitor Android |
| `api/` | Game API (JSON DB for now) |
| `design-1/` / `design-2/` | UI reference exports |
