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
