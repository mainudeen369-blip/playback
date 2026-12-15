# Playback

Nostalgic childhood games (Raja Rani, Finger Cricket, Book Cricket, Dots & Boxes) — **web + Android**, with both AI UI designs kept switchable.

## App

Unified app lives in [`app/`](app/):

| | |
|---|---|
| Design 1 | Figma Make React UI (`app/src/designs/design1`) |
| Design 2 | Stitch UI ported to React (`app/src/designs/design2`) |
| Switcher | Top-right **Design 1 / Design 2** (saved in `localStorage`) |
| Android | Capacitor (`app/android`) |

Reference exports (read-only): `design-1/`, `design-2/`.

## Run (web)

```bash
cd app
npm install
npm run dev
```

Open http://127.0.0.1:5173/ and toggle designs.

## Android

```bash
cd app
npm run build
npx cap sync android
npx cap open android
```

Or from repo root: `npm run android` (after `app` deps are installed).

Requires Android Studio / SDK.
