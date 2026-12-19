// Playwright pass on an iPhone-sized viewport: walks through every screen and saves
// screenshots to screenshots/. Needs a running server: `npm run build && npm run preview`.
// Usage: node scripts/screens.cjs [baseUrl]
const { chromium, devices } = require('playwright');
const fs = require('fs');
const path = require('path');

const BASE = process.argv[2] || 'http://localhost:4173/';
const OUT = path.join(__dirname, '..', 'screenshots');
fs.mkdirSync(OUT, { recursive: true });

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

    check(`${scheme}: no console errors`, errors.length === 0, errors.join(' | '));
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
