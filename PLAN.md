# Ski-prep workout PWA: plan

## Stack
- Vite + TypeScript + **Preact** (about 4 kB, hooks only, no router library: a small hash router).
- One stylesheet `src/styles.css` with CSS variables, light/dark themes via `prefers-color-scheme`.
- IndexedDB through a ~60-line promise wrapper (no dependency).
- `vite-plugin-pwa` (Workbox `generateSW`) for the manifest and the offline precache. `base: './'` so the build works from any static host or subfolder.
- Tests: Vitest (+ `fake-indexeddb`) for logic, Playwright with an iPhone viewport for screenshots.

## Files
```
src/program.ts        all program data, typed, no logic (weeks, sessions A/B/C, exercises,
                      variants, warm-up, cool-down, pose references, tempo)
src/strings/en.ts     every UI string; fr.ts later must satisfy the same type
src/logic/            pure, tested: week.ts (date → week), prescription.ts (week → sets/reps),
                      player.ts (step list + state machine), timer.ts (timestamp timers)
src/db/               IndexedDB stores + export/import (JSON, CSV)
src/pose/             skeleton, forward kinematics, tween, SVG renderer, props
src/pose/moves.ts     pose data only: 2–3 key poses per move
src/screens/          Today, Player, LogRun, History, Library, Settings
src/platform/         wake lock, sound (Web Audio), vibration
```

## Screens
- **Today**: week N of 7 + phase/focus/note, strength done x/3 (x/2 in week 6), runs done x/2 with the run target, one big **Start session B** button (next in A→B→C after the last one done this week; week 6 is A→C), secondary "Log a run". Week 7 shows **Start cool-down**. A profile chip at the top.
- **Player**: one step at a time with one main button. Steps: warm-up (5 timed moves) → for each exercise: intro card (visual, goal, 3 steps, cue, knee/elbow notes, Easier/Harder) → sets (left then right for "/ leg" and "/ side") with rest between sets → quick check (RPE, knee, elbow, note; pain > 3 shows the warning with Easier/Skip) → cool-down (8 stretches, 30 s holds, both sides where needed) → summary. A top bar has Pause and End.
- **Log a run**, **History** (list + per-week SVG bar chart: sessions and runs vs target, run km), **Library** (every exercise, variant and stretch), **Settings** (profiles, sound, rest defaults, export/import).

## Data model (IndexedDB, everything has `profileId`)
- `profiles`: `{id, name}` (two at first: "Me", "Partner", renamable)
- `settings`: per profile `{soundOn, restDefault: 60, restCore: 45, activeProfileId}`
- `sessions`: `{id, profileId, sessionKey: 'A'|'B'|'C'|'cooldown', week, startedAt, endedAt, status: 'done'|'partial', exercises: [{exerciseId, variant: 'base'|'easier'|'harder', sets: [{side?, reps?, seconds?, doneAt}], rpe, kneePain, elbowPain, note, skipped}]}`
- `runs`: `{id, profileId, date, minutes, km, rpe, kneePain}`
- `active`: the in-progress player state per profile (current step index, timer `endsAt`/`pausedRemaining`, partial record). Written on every step change, so closing the app and reopening resumes exactly there.
- Export: JSON `{app, schemaVersion, exportedAt, profiles, settings, sessions, runs}`; CSV with one row per set plus one row per run (`type` column). Import JSON: merges by id after a confirmation and shows what it added.

## Session logic
- Week = `floor((localDate − 2026‑12‑28) / 7) + 1`, in local time, weeks start Monday. Before the start: "Starts in N days" and practice sessions at week‑1 targets. Week 8+: the phase‑2 placeholder.
- `program.ts` holds prescriptions per block (`base` weeks 1–2, `progress` 3–5, `taper` 6), with per‑week overrides where the plan needs them (hamstring bridge single-leg in week 5, hop on the skater from week 3, eyes closed on balance 3–5).
- The player is a pure reducer `(state, event, now) → state` over a precomputed step list. Timers store an absolute `endsAt`, never a tick count, so they stay correct when the phone sleeps or the app is reopened. Timed sets: 3‑2‑1 then countdown, beep + vibration at the end. Switching sides: 5 s "switch" timer.
- A partial session (ended early) is saved with `status: 'partial'` and counts toward the week if at least half its sets were done.

## Pose system
- One side-view skeleton: root at the pelvis, segments torso, neck/head, upper arm, forearm, thigh, shin, foot, with near and far limbs (far drawn lighter). A front-view skeleton for lateral moves (band walk, lateral lunge, skater, side plank) uses the same joint list with different angles.
- A pose is a set of joint angles plus an **anchor** (e.g. "near foot on the floor at x", "hands on the table"): the renderer runs forward kinematics, then shifts the figure so the anchor sits where it should. So pose data stays just angles.
- A move = 2–3 key poses + timing `[{pose, dur, hold, ease}]` at the exercise's tempo (e.g. 3 s down on the step-down, 2 s squeeze on the bridge), looped. Props (wall, chair, step, band, table, mat) are simple SVG shapes in the same coordinates. `prefers-reduced-motion` shows the key poses static.
- A new exercise needs only a `moves.ts` entry.

## Platform notes (iPhone)
- **Vibration does not exist in iOS Safari** (`navigator.vibrate` is missing). It works on Android; on iPhone the end of a timer will be a beep plus a full-screen flash.
- Sound: Web Audio beeps, unlocked on the first tap (iOS requirement). The silent switch mutes them.
- Wake Lock: used when available (Safari 16.4+; home-screen apps only got it reliably in recent iOS versions). Fallback: a tiny looping silent video, the usual trick.

## Milestones (stop after each)
1. Program data + Today + player with timers, text-only visuals; unit tests for week, prescriptions, timers, resume.
2. Pose system + animations for every exercise, variant and stretch; Library screen.
3. Log a run, History + chart, export/import.
4. PWA (manifest, icons, offline), wake lock, profiles, Settings; Playwright pass with screenshots; README.

## Defaults I will use unless you say otherwise
- Before 28 Dec: practice mode at week‑1 targets.
- Ranges such as wall sit "45–60 s": 45 s in weeks 3–4, 60 s in week 5. "Single-leg if easy" (calf raise) is offered as the Harder button, not forced.
- Week 8+ until phase 2 is written: weeks 3–5 targets, sessions A/B/C.
- Code in `/home/user/ski-workout` with a local git repo; nothing pushed anywhere unless you ask.
