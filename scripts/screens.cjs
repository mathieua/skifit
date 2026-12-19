// Playwright pass on an iPhone-sized viewport: walks through every screen and saves
// screenshots to screenshots/. Needs a running server: `npm run build && npm run preview`.
// Usage: node scripts/screens.cjs [baseUrl]
const { chromium, devices } = require('playwright');
const fs = require('fs');
const path = require('path');

const BASE = process.argv[2] || 'http://localhost:4173/';
const OUT = path.join(__dirname, '..', 'screenshots');
fs.mkdirSync(OUT, { recursive: true });

// Sample log for profile p1: weeks 1–2 complete, one session in week 3.
function sampleBackup() {
  const sessions = [];
  const add = (key, day, done = 20) => sessions.push({
    id: `sample-${key}-${day}`, profileId: 'p1', kind: 'session', sessionKey: key, week: 1, practice: false, day,
    startedAt: new Date(`${day}T18:00:00`).getTime(), endedAt: new Date(`${day}T18:40:00`).getTime(), activeMs: 38 * 60000,
    status: done >= 20 ? 'done' : 'partial', setsDone: done, setsTotal: 20, warmupDone: 8, cooldownDone: 15,
    exercises: [{ exerciseId: 'glute-bridge', variant: 'base', target: { exerciseId: 'glute-bridge', kind: 'reps', sets: 2, reps: 12, side: null, core: false, cue: '' },
      sets: [{ set: 1, reps: 12, at: 0 }, { set: 2, reps: 12, at: 0 }], rpe: 6, knee: day === '2027-01-06' ? 4 : 1, elbow: 0 }],
  });
  add('A', '2026-12-29'); add('B', '2026-12-31'); add('C', '2027-01-02');
  add('A', '2027-01-04'); add('B', '2027-01-06'); add('C', '2027-01-08');
  add('A', '2027-01-11');
  const run = (date, minutes, km) => ({ id: `run-${date}`, profileId: 'p1', date, minutes, km, rpe: 4, kneePain: 0 });
  return {
    app: 'skifit', schemaVersion: 1, exportedAt: new Date().toISOString(),
    profiles: [{ id: 'p1', name: 'Me' }, { id: 'p2', name: 'Partner' }],
    settings: { soundOn: true, beepOnSilent: true, restDefault: 60, restCore: 45 },
    sessions, runs: [run('2026-12-30', 20, 2.9), run('2027-01-03', 20, 3.0), run('2027-01-05', 25, 3.6), run('2027-01-09', 25, 3.7)],
  };
}

const results = [];
function check(name, ok, detail = '') {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ` (${detail})` : ''}`);
}

(async () => {
  const browser = await chromium.launch();
  for (const scheme of ['light', 'dark']) {
    const ctx = await browser.newContext({ ...devices['iPhone 13'], colorScheme: scheme });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    await page.clock.install({ time: new Date('2027-01-12T18:00:00') });
    const shot = async (name) => page.screenshot({ path: path.join(OUT, `${scheme}-${name}.png`) });
    const click = (text) => page.getByRole('button', { name: text, exact: true }).first().click();
    const q = '?date=2027-01-12';

    await page.goto(`${BASE}${q}#/`);
    await page.getByText('Week 3').waitFor();
    await shot('01-today');
    check(`${scheme}: today shows week 3`, await page.getByText('Progress: add a set').isVisible());

    if (scheme === 'dark') {
      // Dark pass: just the main screens.
      for (const [route, name] of [['library', '07-library'], ['history', '06-history'], ['settings', '09-settings']]) {
        await page.goto(`${BASE}${q}#/${route}`);
        await page.waitForTimeout(300);
        await shot(name);
      }
      check(`${scheme}: no console errors`, errors.length === 0, errors.join(' | '));
      await ctx.close();
      continue;
    }

    // ---- Session player ----
    await page.getByRole('button', { name: /Start session A/ }).click();
    await page.getByText('Brisk march in place').first().waitFor();
    await shot('02-warmup');
    await click('Start warm-up');
    await page.clock.runFor(1000);
    await shot('03-warmup-lead');
    await page.clock.runFor(10_000);
    const tv = Number(await page.locator('.timer').textContent());
    check(`${scheme}: warm-up timer counts down`, tv >= 51 && tv <= 53, String(tv));
    // Skip the rest of the warm-up
    while (await page.getByText('Warm-up', { exact: true }).isVisible()) await click('Skip');
    await page.getByText('Glute bridge').first().waitFor();
    await shot('04-exercise-intro');
    await click('Easier');
    check(`${scheme}: easier variant swaps in`, await page.getByText('Today: Shorter hold').isVisible());
    await click('Easier');
    await click('Begin sets');
    await shot('05-set-reps');
    await page.getByRole('button', { name: 'How to do Glute bridge' }).click();
    const sheet = page.getByRole('dialog', { name: 'Glute bridge' });
    await sheet.waitFor();
    check(`${scheme}: "?" opens the help sheet`, await sheet.getByText('Where you should feel it').isVisible());
    await page.clock.runFor(2500);
    await shot('05a-help');
    await page.keyboard.press('Escape');
    await sheet.waitFor({ state: 'detached' });
    check(`${scheme}: Escape closes the help sheet`, !(await sheet.isVisible()));
    await page.getByRole('button', { name: '+1' }).click();
    check(`${scheme}: rep counter adjusts`, (await page.locator('.counter .value').textContent()) === '16');
    await click('Set done');
    await shot('05b-rest');
    check(`${scheme}: rest is 60 s`, (await page.locator('.timer').textContent()) === '1:00');
    await click('+15 s');
    await page.clock.runFor(75_500);
    check(`${scheme}: rest ends into set 2`, await page.getByText('Set 2 of 3').isVisible());
    await click('Set done');
    await click('Skip');
    await click('Set done');
    await page.getByText('Quick check').first().waitFor();
    await page.getByRole('radiogroup', { name: 'Knee pain 0–10' }).getByRole('radio', { name: '5' }).click();
    await shot('05c-check-pain');
    check(`${scheme}: pain warning shows`, await page.getByText('check with a doctor or physio').isVisible());
    await click('Easier version next');
    check(`${scheme}: next exercise uses the easier variant`, await page.getByText('Today: Shorter range').isVisible());

    // Resume after a reload
    await click('Begin sets');
    await click('Set done'); // left
    await page.clock.runFor(10_000);
    await page.reload();
    await page.getByText('Session restored').waitFor();
    check(`${scheme}: resumes on the same step after reload`, await page.getByText('Right leg').isVisible());
    await shot('05d-restored');
    await click('Resume');
    await click('Set done');
    // Timed set: skip ahead to the side plank
    for (let guard = 0; guard < 40; guard++) {
      if (await page.getByText('Side plank (forearm)').first().isVisible()) break;
      for (const b of ['Skip exercise', 'Continue', 'Skip']) {
        const btn = page.getByRole('button', { name: b, exact: true });
        if (await btn.isVisible()) { await btn.click(); break; }
      }
    }
    await click('Begin sets');
    await click('Start');
    await page.clock.runFor(2000);
    await shot('05e-set-timed-lead');
    await page.clock.runFor(3000);
    await shot('05f-set-timed');
    await page.clock.runFor(34_000);
    check(`${scheme}: right side starts by itself`, await page.getByText('Switch sides').isVisible());
    await page.clock.runFor(40_000);
    check(`${scheme}: after both sides comes the rest`, await page.getByText('Rest', { exact: true }).isVisible());
    page.once('dialog', (d) => d.accept());
    await click('End');
    await page.getByText('Partial session saved').waitFor();
    await shot('05g-summary');
    await click('Done');
    await page.getByText('Week 3').waitFor();

    // ---- Log a run ----
    await page.getByRole('button', { name: 'Log a run' }).click();
    await page.getByText('This week: 25 + 30 min').waitFor();
    check(`${scheme}: run minutes prefilled from the plan`, (await page.getByLabel('Minutes').inputValue()) === '25');
    await page.getByLabel('Distance (km)').fill('3,4');
    await page.getByRole('radiogroup', { name: 'Effort (RPE 1–10)' }).getByRole('radio', { name: '5' }).click();
    await shot('10-log-run');
    await click('Save run');
    await page.getByText('Week 3').waitFor();
    check(`${scheme}: run counted on Today`, (await page.locator('section.card', { hasText: 'Runs' }).locator('strong').first().textContent()).trim() === '1 / 2');

    // ---- Settings: import a sample backup ----
    await page.goto(`${BASE}${q}#/settings`);
    await page.getByText('Profiles').waitFor();
    page.once('dialog', (d) => d.accept());
    await page.locator('input[type=file]').setInputFiles({ name: 'sample.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(sampleBackup())) });
    await page.getByText(/Imported \d+ sessions/).waitFor();
    await shot('09-settings');
    check(`${scheme}: import merges the backup`, await page.getByText('Imported 7 sessions and 4 runs.').isVisible());
    const dl = page.waitForEvent('download');
    await click('Export log (CSV)');
    const file = await dl;
    const csv = fs.readFileSync(await file.path(), 'utf8');
    check(`${scheme}: CSV export`, file.suggestedFilename().startsWith('skifit-log-') && csv.startsWith('profile,type,date,week'), file.suggestedFilename());
    const dl2 = page.waitForEvent('download');
    await click('Export backup (JSON)');
    const json = JSON.parse(fs.readFileSync(await (await dl2).path(), 'utf8'));
    check(`${scheme}: JSON backup export`, json.app === 'skifit' && json.sessions.length === 8 && json.runs.length === 5, `${json.sessions.length} sessions`);

    // ---- History ----
    await page.goto(`${BASE}${q}#/history`);
    await page.getByText('Per week').waitFor();
    await shot('06-history');
    await page.locator('details summary', { hasText: 'Session A' }).first().click();
    await shot('06b-history-detail');
    check(`${scheme}: history lists sessions and runs`, (await page.locator('ul.list > li').count()) === 13);
    check(`${scheme}: week 2 shows 3/3 in the table`, await page.locator('table').evaluate((t) => t.rows[2].textContent.includes('3 / 3')));

    // ---- Profiles: the partner has an empty log ----
    await page.goto(`${BASE}${q}#/settings`);
    await page.getByRole('button', { name: 'Use' }).click();
    await page.goto(`${BASE}${q}#/history`);
    check(`${scheme}: second profile has its own log`, await page.getByText('Nothing logged yet.').waitFor({ timeout: 5000 }).then(() => true, () => false));
    await page.goto(`${BASE}${q}#/settings`);
    await page.getByRole('button', { name: 'Use' }).click();

    // ---- Library ----
    await page.goto(`${BASE}${q}#/library`);
    await page.getByText('Exercise library').waitFor();
    await shot('07-library');
    await page.getByText('Eccentric step-down').click();
    await page.getByText('Key knee rehab move').waitFor();
    await page.clock.runFor(1500);
    await shot('08-library-detail');
    check(`${scheme}: library shows variants`, await page.getByText('Easier: Lower step').isVisible());
    const figures = await page.locator('.visual svg').count();
    check(`${scheme}: detail has 3 animated figures`, figures === 3, String(figures));

    // ---- Other weeks ----
    await page.goto(`${BASE}?date=2026-12-19#/`);
    await page.getByText('Practice', { exact: true }).waitFor();
    await shot('01b-today-practice');
    check(`${scheme}: practice before the start`, await page.getByText('in 9 days').isVisible());
    await page.goto(`${BASE}?date=2027-02-03#/`);
    await page.getByText('Week 6').waitFor();
    check(`${scheme}: week 6 targets 2 strength sessions`, (await page.locator('.dot', { hasText: /^[ABC]$/ }).count()) === 2);
    await page.goto(`${BASE}?date=2027-02-09#/`);
    await page.getByText('Week 7').waitFor();
    await shot('01c-today-ski-week');
    await click('Start stretching');
    await click('Start cool-down');
    await page.clock.runFor(8000);
    await shot('05h-stretch');
    check(`${scheme}: ski week offers the cool-down alone`, await page.getByText('Standing quad stretch').first().isVisible());
    page.once('dialog', (d) => d.accept());
    await click('End');
    await click('Done');

    check(`${scheme}: no console errors`, errors.length === 0, errors.join(' | '));
    await ctx.close();
  }

  // ---- Offline (service worker) and screen wake lock ----
  {
    const ctx = await browser.newContext({ ...devices['iPhone 13'] });
    await ctx.addInitScript(() => {
      window.__wl = { requested: 0, released: 0 };
      Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request: async () => {
        window.__wl.requested++;
        const s = { released: false, release: async () => { s.released = true; window.__wl.released++; } };
        return s;
      } } });
    });
    const page = await ctx.newPage();
    await page.goto(`${BASE}#/`);
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload();
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    await ctx.setOffline(true);
    await page.reload();
    const todayOk = await page.getByRole('button', { name: /Start session/ }).waitFor({ timeout: 5000 }).then(() => true, () => false);
    check('offline: the app loads with no network', todayOk);
    await page.getByRole('button', { name: /Start session/ }).click();
    await page.getByText('Start warm-up').waitFor();
    check('wake lock requested when a session starts', (await page.evaluate(() => window.__wl.requested)) >= 1);
    page.once('dialog', (d) => d.accept());
    await page.getByRole('button', { name: 'End', exact: true }).click();
    await page.getByRole('button', { name: 'Done', exact: true }).click();
    await page.getByRole('button', { name: /Start session/ }).waitFor();
    check('wake lock released after the session', (await page.evaluate(() => window.__wl.released)) >= 1);
    await page.goto(`${BASE}#/library/skater`);
    check('offline: library and animations work', await page.locator('.visual svg').first().isVisible());
    await ctx.close();
  }

  await browser.close();
  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
  process.exit(failed.length ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
