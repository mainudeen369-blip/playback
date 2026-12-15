# Playback

Nostalgic childhood games — web now, Android later (Capacitor).

## Live

- GitHub: https://github.com/mainudeen369-blip/playback  
- Web (Vercel): https://playback-self.vercel.app  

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
**Default language:** Tamil (asked on first launch)  
**Auth:** Guest or Create account  
**Raja Rani:** pass-and-play or online room + points on unfold  

## DigitalOcean

See [docs/DIGITAL_OCEAN.md](docs/DIGITAL_OCEAN.md) — recommended for API + future Postgres. Keep frontend on Vercel.

## Folders

| Path | Purpose |
|------|---------|
| `app/` | React web + Capacitor Android |
| `api/` | Game API (JSON DB for now) |
| `design-1/` / `design-2/` | UI reference exports |
