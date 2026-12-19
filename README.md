# SkiFit

A small workout web app that guides you through ski-prep training sessions on your phone:
warm-up, strength exercises with timers and animated stick figures, rest timers, quick pain
checks, cool-down stretching, runs and a weekly history.

- Mobile-first, installable to the iPhone home screen (PWA), works offline once loaded.
- No backend, no accounts: everything stays on the device (IndexedDB). Export/import JSON,
  export a CSV log.
- Two profiles, each with its own log.
- Vite + TypeScript + Preact, one stylesheet (light/dark follow the system).

## Run it

Needs Node 20 or later.

```bash
npm install
```

```bash
npm run dev
```

Open the address it prints. `npm run dev` listens on your network too, so you can open the
"Network" address on your phone (same Wi-Fi). Offline mode only exists in the built app
(`npm run build && npm run preview`), and it and the screen wake lock need HTTPS or `localhost`:
on a plain `http://192.168…` address the app works, but online only.

To preview another week, add `?date=YYYY-MM-DD` before the `#`, e.g.
`http://localhost:5173/?date=2027-01-12#/`.

### Tests

```bash
npm test
```

Unit tests (Vitest): week calculation, sets per week, rest and hold timers, pause, resume after a
reload, partial sessions, weekly counts, storage, export/import, CSV, and the pose data (every
move exists, stays on screen, feet don't slide).

```bash
npm run build && npm run preview
```

Then, in another terminal, the Playwright pass on an iPhone-sized screen (light and dark),
which walks through every screen, checks offline mode and the wake lock, and saves screenshots
to `screenshots/`:

```bash
npm run screens
```

It needs Playwright (`npm i -D playwright` and `npx playwright install chromium` once) and takes
the preview address as an optional argument (default `http://localhost:4173/`).

## Editing the program: `src/program.ts`

All training content is in `src/program.ts`, as typed data (types in `src/programTypes.ts`).
The UI reads everything from it; `npm run build` (or your editor) tells you if something is
missing or mistyped.

- `start`: Monday of week 1. The current week is computed from today's date.
- `weeks`: one entry per week: phase, focus, `block` (which sets×reps column applies:
  `'base'`, `'progress'`, `'taper'`, or `null` for no strength), `strength` (which sessions,
  in suggestion order), `runs` (minutes of each planned run), `runLabel`, an optional `note`,
  and `cooldownOnly` for the ski week.
- `after`: the plan used for every week after the last listed one (phase 2 placeholder).
  Replace it, or add more weeks to `weeks`, when phase 2 is written.
- `sessions`: A, B and C, each a list of exercises with:
  - `kind`: `'reps'` (Set done + rep counter) or `'time'` (countdown).
  - `side`: `'leg'` or `'side'` to do each set left then right.
  - `core: true` to use the shorter core rest.
  - `base`, `progress`, `taper`: `{ sets, reps }` or `{ sets, seconds }`, plus an optional
    `extra` text (e.g. `'eyes closed'`). Leave `taper` out to skip the exercise in the taper week.
  - `weeks`: changes for a single week, e.g. `weeks: { 5: { seconds: 60 } }`.
  - `cue`: the key cue shown during the sets.
- `exercises`: name, goal, three `how` steps, knee and elbow notes, `move` (the animation),
  and `easier` / `harder` variants (each with its own `move`; `fromWeek` hides a variant before
  that week).
- `warmup` and `cooldown`: timed moves with `seconds`, `bothSides`, a cue, three steps and a `move`.

### Animations: `src/pose/moves.ts`

Each `move` id points to an entry in `src/pose/moves.ts`: a view (`'side'` or `'front'`), 2–4
key poses as joint angles, timing (`dur` seconds into a pose, `hold` seconds in it), a `pin`
(which joint stays put, e.g. the standing foot) and props (wall, box, chair, table, band, post,
weight, cushion, mat). The skeleton, angles and conventions are documented at the top of
`src/pose/skeleton.ts`. To check a new move, open `#/poses` (or `?only=my-move#/poses`)
to see its key poses side by side and the animation.

Captions under the animation ("Lower, 3 s") are in the `SAY` table at the end of `moves.ts`,
one per key pose. The other key pose of a two-pose move is drawn as a faint ghost, so you can see
the range of motion.

The "?" next to an exercise name in the player opens a sheet with the big animation, the steps,
`feel` (where you should feel it) and `avoid` (common mistakes) from `program.ts`.

### UI text: `src/strings/en.ts`

Every UI string is in `src/strings/en.ts`. For French, copy it to `fr.ts`, translate the
values (TypeScript checks that no key is missing), and register it in `src/strings/index.ts`.
Program content (exercise names, steps) lives in `program.ts`.

## Deploy (static files)

```bash
npm run build
```

Upload the `dist/` folder to any static host: GitHub Pages, Netlify, Cloudflare Pages, an S3
bucket, your own server. The build uses relative paths, so it works at the root of a domain or
in a subfolder. It must be served over HTTPS (needed for offline mode, install and wake lock).

The app holds no personal data: each phone keeps its own data in the browser.

### GitHub Pages

`.github/workflows/pages.yml` runs the tests, builds the app and publishes it on every push to
`main`. One-time setup: in the repository's Settings → Pages → Source, choose "GitHub Actions".
The site is then at `https://<owner>.github.io/<repo>/`. (On a private repository, GitHub Pages
needs a paid GitHub plan; the published site itself is always public.)

### Install on the iPhone

Open the site in Safari → Share → Add to Home Screen. Open it once while online; after that it
works offline. Updates download in the background; the Today screen then shows "A new version
is ready" (it never reloads in the middle of a session).

Keep a backup now and then (Settings → Export backup): deleting the home-screen app, or
clearing Safari's website data, deletes its data.

## Limits on the iPhone

- **No vibration**: Safari on iPhone does not support the Vibration API. Timers end with three
  beeps and a screen flash instead. (Vibration works on Android.)
- **Sounds**: audio can only start after a tap, so the beeps start after your first tap in the
  app (any tap). With *Beep when the phone is on silent* on (the default, Settings), the beeps play
  even with the silent switch on, but music from other apps pauses while SkiFit is open. Turn it
  off to keep your music; then the silent switch mutes the beeps. The volume buttons still apply.
- **Screen wake lock** needs a recent iOS version; if it's missing, the player shows a tip to set
  Auto-Lock to Never during the session.

## Project layout

```
src/program.ts         the training plan (data only)
src/programTypes.ts    its types
src/strings/en.ts      UI strings
src/logic/             week calculation, prescriptions, session state machine, weekly stats
src/db/                IndexedDB, repository, backup/CSV
src/pose/              skeleton, animation player, move data
src/screens/           Today, Player, LogRun, History, Library, Settings
src/platform/          sounds, wake lock, service worker
tests/                 unit tests
scripts/screens.cjs    Playwright walkthrough + screenshots
scripts/icons.cjs      renders public/icons/icon.svg to PNG icons
```
