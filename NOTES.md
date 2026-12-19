# Milestone notes

The plan in PLAN.md was approved as written (by me, as asked), with the defaults it lists.
Each milestone below says what works, what to try on the phone, and decisions you may want to change.

To try any milestone on your phone from a computer on the same Wi-Fi:

```bash
npm install
npm run build && npm run preview
```

Then open the "Network" address it prints, on the phone. Add `?date=2027-01-12` to the address
(before the `#`) to preview another week, e.g. `http://192.168.1.20:4173/?date=2027-01-12#/`.

---

## Update: sound fix, richer animations, "?" help

**Sound.** Two likely reasons the beeps were silent on the iPhone:
1. **The silent switch.** It mutes web audio. The app now asks iOS for a "playback" audio session,
   so beeps play on silent. Side effect: music from other apps pauses while SkiFit is open. It's
   a setting: *Settings → Beep when the phone is on silent*, on by default.
2. **Audio was only unlocked by some buttons.** iOS only lets audio start inside a tap, and it
   suspends audio when the app goes to the background. Now every tap anywhere unlocks or resumes it,
   and each beep also tries to resume it. The beeps are also louder and less thin (triangle wave).

I can't test this on a real iPhone from here. To try: open Settings → *Test sound*, with the
switch on silent, then off. If you still hear nothing, tell me your iOS version. The
"playback" session needs a recent iOS; on older versions, turn the silent switch off to hear beeps.

**Animations.**
- A faint **ghost** of the other key pose shows the range of motion (two-pose moves).
- A **caption** under the figure changes with the movement ("Lower, 3 s", "Squeeze 2 s").
  Captions show in the player, the "?" sheet and the library.
- Small **eyes** show which way the figure faces. A soft **shadow** grounds it.
- In front views, a leg or arm that goes **behind** the body is drawn in grey, like in side
  views (skater, single-leg balance).
- **Reworked poses:** face pull and Pallof press are now drawn from the front, child's pose
  is a proper fold, and the lifted foot in single-leg balance is higher.

**"?" help.** A round "?" next to the exercise name (warm-up, cool-down, sets, and the
"next up" line during rest) opens a sheet. It shows the big animation with captions, then:
- the steps;
- **where you should feel it**;
- **what to avoid** (2–4 common mistakes);
- the knee and elbow notes.

Close it with *Close*, a tap outside it, or Escape. The new text is in `program.ts` (`feel`,
`avoid`). The library detail shows it too.

**Decisions you might want to change**
- Beep-on-silent is on by default because the beeps matter during sets. Turn it off if you
  train with music.
- The "where to feel it" and "avoid" texts are general coaching cues I wrote. Check that they
  match what you were told.

---

## Milestone 1: program data, Today, session player (text-only visuals)

**What works**
- `src/program.ts` holds the whole plan: 7 weeks + the phase 2 placeholder, sessions A/B/C with
  the three sets×reps columns, week-specific changes, every exercise's details and variants,
  the warm-up (4 min 40 s of timers) and the cool-down (8 stretches, 7 min 30 s of holds).
- Today: the week (from the date), phase, focus, note, strength done vs target, runs done vs target,
  one big "Start session X" (next in A → B → C), the other sessions as small buttons,
  "Stretching only". Before 28 Dec it says "Practice" and uses week-1 targets.
- Session player: warm-up (timed, chains automatically after the first Start) → each exercise:
  intro (goal, 3 steps, key cue, knee and elbow notes, Easier/Harder) → sets (rep counter with −/+,
  or a timer with 3-2-1 lead-in) → left then right for "/ leg" and "/ side" → rest (60 s or 45 s
  core, +15 s, Skip) → quick check (RPE, knee, elbow, note; pain > 3 shows the warning with
  "Easier version next", "Skip next exercise", "End session") → cool-down → summary.
- Pause/Resume, End (a partial session is saved), and resume after closing the app
  (state is saved on every step; timers store their end time, so they stay right if the phone sleeps).
- Sounds: 3-2-1 ticks, a "go" beep, three rising beeps at the end of a timer, a screen flash,
  vibration where the phone supports it.
- Tests: 19 unit tests (`npm test`) for the week calculation, sets per week, timers, rest, sides,
  pause, resume after reload, skip/easier, partial sessions, weekly counts and A → B → C.
  Playwright walkthrough (`node scripts/screens.cjs`): 14 checks, screenshots in `screenshots/`.

**Try on the phone**
- Start session A, tap "Start warm-up", let one timer run to hear the beeps, then Skip through.
- Do a set, watch the rest timer, try +15 s.
- In the quick check, set knee pain to 5 to see the warning.
- Close the app in the middle of a rest, reopen it: it comes back paused on the same step.

**Decisions you might want to change**
- **A session counts toward the week** when at least half its sets are done (each side counts as a set).
- **Pain > 3 warning:** the check comes *after* an exercise, so "Easier" and "Skip" apply to the *next*
  exercise; "End session" is also offered. The Easier/Harder buttons on each exercise's intro
  screen still let you switch any exercise.
- **RPE is optional** in the quick check (knee and elbow default to 0), so "Continue" is always one tap.
- **Timed steps:** the first warm-up move and the first stretch wait for "Start"; the rest chain by
  themselves. Each has a 3 s "get ready", and 5 s to switch sides. A timed set's left side needs
  "Start"; its right side starts by itself after the 5 s switch.
- **No rest between left and right** of a rep set; the rest comes after both sides.
- **No rest between exercises**: the intro and the quick check give a natural break.
- **After a reload** the session is always paused; a hold that ran out while the app was closed must be
  started again; a rest that ran out is simply over. Time while closed does not count in the session time.
- **Rep counter** starts at the target, then at what you did on the previous set of that side.
- **Seated hamstring stretch** is done one leg at a time (both sides), so the cool-down is 7.5 min.
- **"Single-leg if easy"** on the week 3–5 calf raise is shown as text; the Harder button is the single-leg version.
- **Hamstring bridge, week 5:** "3×10 single-leg" is read as 10 per leg (left then right).
- **Week 8+:** sessions A/B/C with the weeks 3–5 targets, 2 × 30 min runs, until phase 2 is written.
- **Wake lock fallback:** I dropped the silent-video trick from the plan (it needs a video file and is
  fragile on iOS). Where the Wake Lock API is missing, the player shows a one-line tip to turn off
  Auto-Lock. Recent iOS versions support Wake Lock, home-screen apps included.

---

## Milestone 2: SVG pose system and animations

**What works**
- One shared skeleton (`src/pose/skeleton.ts`): a pose is a set of joint angles (torso lean and
  side bend, neck, hips, knees, ankles, shoulders, elbows, wrists, plus hip/shoulder abduction).
  The figure is built in 3D and drawn from the side (near limbs dark, far limbs light) or from the
  front (lateral moves: band walk, lateral lunge, skater, side plank, balance, leg swings, hip and
  arm circles, adductor stretch).
- Each move (`src/pose/moves.ts`, data only) is 2–4 key poses with timing in seconds (`dur` into
  the pose, `hold` in it) and a `pin` that keeps a foot (or a knee, the toes, the hip) in place,
  so feet don't slide; by default the lowest point sits on the floor. Tweens use ease-in-out at the
  exercise's tempo: 3 s down on the step-down, tempo squat and calf raise, 2 s squeeze on the bridge.
- Props as simple shapes: wall, box/step, chair, table, band (follows the joints), anchor post,
  dumbbells, cushion, mat; a line over the eyes for "eyes closed".
- 61 animations: the 18 exercises, 29 of the 36 variants (the other 7 only change the load or the
  band, and reuse the base animation), the 6 warm-up moves and the 8 stretches.
- Library screen: every exercise with its animation, goal, 3 steps, key cue, knee and elbow notes,
  and the Easier and Harder variants animated; warm-up moves and stretches with their cue and steps.
- The player shows the animation on the exercise intro, sets, warm-up and stretches; it follows the
  Easier/Harder choice.
- With "Reduce motion" on (iPhone: Settings → Accessibility → Motion), figures are shown still.
- Off-screen figures stop animating (saves battery in the library).
- Tests: every move referenced in program.ts exists; every frame of every loop stays on screen and
  above the floor; pinned feet don't slide. 24 unit tests in all.
- Developer aid: open `#/poses` to see every move's key poses side by side (`?only=id1,id2` to filter).

**Try on the phone**
- Library → tap a few exercises; watch the step-down (3 s down), the skater (hop and land),
  the dead bug (opposite arm and leg).
- Start a session: the intro screen shows the move; tap Easier and the picture changes.

**Decisions you might want to change**
- Stick figures are deliberately simple; a few front-view poses (figure-4 stretch, face pull,
  skater's crossed leg) are approximations, since a stick figure can't show rotation well.
- The Pallof press is drawn from the side with the band anchor beside the body; the anti-rotation
  idea is in the cue text.
- Each move's picture is framed to fit its own loop, so lying moves are zoomed a little more than
  standing ones.
- Variants that only change the load or band strength (dead bug with band, Pallof closer/farther,
  lighter band, ham bridge shorter hold, face-pull pause, calf raise two legs) reuse the base
  animation; the text says what changes.

---

## Milestone 3: log a run, history, export/import

**What works**
- **Log a run** (from Today): date (today by default), minutes (pre-filled with the next planned
  run of the week), km (comma or point), RPE, knee pain (the pain warning shows above 3), note.
  The week's target is shown on top ("This week: 25 + 30 min").
- **History**: a per-week chart of strength sessions and runs done against the target (dashed
  outline), a run-km chart, and the same numbers as a table (tap "Table"). Below, every session and
  run, newest first; tap a session to see each exercise's sets, variant, RPE and pain; ✕ deletes an
  entry (after a confirmation). Partial and practice sessions are marked.
- **Export** (Settings → Data): "Export backup (JSON)" with all profiles, settings, sessions and
  runs; "Export log (CSV)" with one row per set and one per run (opens in Numbers/Excel/Sheets).
  On the iPhone both open the share sheet (Save to Files, AirDrop, Mail…).
- **Import** (Settings → Data): picks a JSON backup, checks it is a SkiFit backup, asks to confirm,
  then merges it (entries with the same id are replaced, nothing is deleted).
- Settings also already has the two profiles (rename, switch), sounds on/off with a test beep, and
  the rest-time defaults (milestone 4 finishes the profile/PWA side).
- Tests: storage round-trip with resume after a "reload", JSON export/import, CSV format and
  quoting (28 unit tests). The Playwright pass now logs a run, imports a sample backup, exports
  CSV and JSON, checks the history and that the second profile has its own empty log (24 checks).

**Try on the phone**
- Log a run, then look at Today (runs 1/2) and History.
- Settings → Export backup: save it to Files. Then Import it again: it says how many entries it merged.

**Decisions you might want to change**
- **Import merges** rather than replacing everything (safer: importing an old backup cannot delete
  newer entries). To start from scratch you would delete entries in History first.
- **Which week a run or session counts in** is its calendar date (Monday to Sunday), not the date it was logged.
- **The CSV** has one row per set (so it's long), plus a row for an exercise skipped with no sets,
  a row per stretching-only session and a row per run. Columns: profile, type, date, week, session,
  status, exercise, variant, set, side, reps, seconds, rpe, knee_pain, elbow_pain, minutes, km, note.
- **Chart colors**: blue for strength, orange for runs; the table view carries the same numbers for
  anyone who can't tell the colors apart.

---

## Milestone 4: install (PWA), offline, wake lock, profiles

**What works**
- **Installable**: web app manifest (name, icons including a maskable one and the iPhone
  home-screen icon, standalone display, theme colors). Safari → Share → Add to Home Screen.
- **Offline**: a service worker caches the whole app (about 175 KB) on the first visit; after that
  it starts and works with no network. Checked in the Playwright pass: offline reload, a session,
  the library and its animations.
- **Updates never interrupt a workout**: a new version downloads in the background, and Today shows
  "A new version is ready. Tap to update." (not shown while a session is in progress).
- **Screen wake lock** while the player is open, re-acquired when you come back to the app, released
  at the end. Where the API is missing, the player shows a tip to set Auto-Lock to Never.
  Checked in the Playwright pass with a stand-in wake lock.
- **Profiles**: two profiles ("Me", "Partner"), names editable in Settings, "Use" to switch; each
  has its own log and its own session in progress. The active profile's name is the chip at the top
  right of Today (tap it to go to Settings).
- **README.md**: how to run it, test it, edit `src/program.ts` (and the animations and strings),
  deploy the `dist/` folder to any static HTTPS host, and install it on the iPhone.
- Playwright pass: 31 checks, screenshots of every screen in light and dark in `screenshots/`
  (`light-*` is the full walkthrough; `dark-*` covers Today, Library, History, Settings).

**Try on the phone**
- Deploy `dist/` (see README) or run `npm run build && npm run preview` and open it from the phone
  (offline and wake lock need HTTPS, so try those on the deployed copy).
- Add to Home Screen, open it once, then turn on Airplane mode and open it again.
- Start a session and leave the phone on the table: the screen should stay on.
- Settings → rename the profiles; switch to the partner's and back.

**Decisions you might want to change**
- **The icon** is a simple white figure on blue drawn in SVG (`public/icons/icon.svg`;
  `node scripts/icons.cjs` re-renders the PNGs).
- **Settings (sounds, rest times) are shared** by both profiles on the phone; only the logs and
  in-progress sessions are per profile. Simplest for one phone shared by two people.
- **Orientation is locked to portrait** in the installed app.
- **`#/poses`** (the pose sheet) is still reachable by its address; it isn't in the menus.

## Overall status

All four milestones are done and pushed to the `claude/skifit-pwa` branch. Not tested on a real
iPhone: sounds with the silent switch, the share sheet for exports and the wake lock in a
home-screen app depend on the iOS version and are worth a quick check on your phone.
