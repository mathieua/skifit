import { describe, expect, it } from 'vitest';
import { program } from '../src/program';
import { weekContext, weekNumber, weekPlan, daysUntilStart } from '../src/logic/week';
import { sessionTargets, totalSeconds } from '../src/logic/prescription';
import {
  buildSession, buildCooldown, reduce, rehydrate, currentStep, timeLeft, setsDone, setsTotal,
  countsForWeek, activeMs, painFlags, type PlayerState, type Action,
} from '../src/logic/player';

const d = (iso: string, h = 12) => { const [y, m, dd] = iso.split('-').map(Number); return new Date(y, m - 1, dd, h); };

describe('week calculation', () => {
  it('maps dates to program weeks (Monday start, local time)', () => {
    expect(weekNumber(d('2026-12-27'))).toBe(0);
    expect(weekNumber(d('2026-12-28', 0))).toBe(1);
    expect(weekNumber(d('2027-01-03', 23))).toBe(1);
    expect(weekNumber(d('2027-01-04', 0))).toBe(2);
    expect(weekNumber(d('2027-02-05'))).toBe(6);
    expect(weekNumber(d('2027-02-08'))).toBe(7);
    expect(weekNumber(d('2027-02-15'))).toBe(8);
    expect(weekNumber(d('2027-03-30'))).toBe(14);
  });
  it('is not fooled by daylight-saving changes', () => {
    expect(weekNumber(d('2027-03-29', 1))).toBe(14); // after the March DST change in Europe
  });
  it('uses practice week before the start and the placeholder after week 7', () => {
    const pre = weekContext(d('2026-12-19'));
    expect(pre.practice).toBe(true);
    expect(pre.week).toBe(1);
    expect(daysUntilStart(d('2026-12-19'))).toBe(9);
    expect(weekPlan(6).strength).toEqual(['A', 'C']);
    expect(weekPlan(7).cooldownOnly).toBe(true);
    expect(weekPlan(9).phase).toBe('Phase 2');
    expect(weekPlan(9).starts).toBe('2027-02-22');
  });
});

describe('sets per week', () => {
  it('weeks 1–2 base, 3–5 progress, 6 taper', () => {
    const a1 = sessionTargets('A', 1);
    expect(a1.map((t) => `${t.sets}×${t.reps ?? t.seconds + 's'}`)).toEqual(['2×12', '2×8', '2×10', '2×15', '2×8', '2×20s']);
    const a3 = sessionTargets('A', 3);
    expect(a3[0]).toMatchObject({ sets: 3, reps: 15 });
    expect(a3[5]).toMatchObject({ sets: 3, seconds: 35, side: 'side', core: true });
    const a6 = sessionTargets('A', 6);
    expect(a6[1]).toMatchObject({ sets: 2, reps: 6, side: 'leg' });
  });
  it('applies week overrides', () => {
    expect(sessionTargets('B', 4)[1]).toMatchObject({ seconds: 45 });
    expect(sessionTargets('B', 5)[1]).toMatchObject({ seconds: 60 });
    expect(sessionTargets('B', 4)[2].side).toBe(null);
    expect(sessionTargets('B', 5)[2]).toMatchObject({ side: 'leg', extra: 'single-leg' });
    expect(sessionTargets('C', 2)[1].extra).toBe('step');
    expect(sessionTargets('C', 3)[1].extra).toBe('small hop');
    expect(sessionTargets('C', 4)[2]).toMatchObject({ seconds: 45, extra: 'eyes closed' });
  });
  it('B has no taper; week 7 has no strength', () => {
    expect(sessionTargets('B', 6)).toEqual([]);
    expect(sessionTargets('A', 7)).toEqual([]);
    expect(sessionTargets('C', 10)[0]).toMatchObject({ sets: 3, reps: 8 });
  });
  it('warm-up is about 5 min and cool-down about 7', () => {
    expect(totalSeconds(program.warmup)).toBeGreaterThanOrEqual(240);
    expect(totalSeconds(program.warmup)).toBeLessThanOrEqual(300);
    expect(totalSeconds(program.cooldown)).toBe(450);
  });
});

// ---- player ----
const T0 = 1_000_000;
const opts = { id: 's1', profileId: 'p1', week: 1, practice: false, day: '2026-12-28', restDefault: 60, restCore: 45, now: T0 };

function run(s: PlayerState, a: Action, now: number) { return reduce(s, a, now).s; }
function skipWarmup(s: PlayerState, now: number) {
  while (currentStep(s).t === 'timed') s = run(s, { type: 'next' }, now);
  return s;
}

describe('player', () => {
  it('builds warm-up, exercises with sides and rests, cool-down, summary', () => {
    const s = buildSession('A', opts);
    const kinds = s.steps.map((x) => x.t);
    expect(kinds[0]).toBe('timed');
    expect(kinds.at(-1)).toBe('summary');
    // Split squat week 1: 2 sets × L/R with one rest between
    const ss = s.steps.filter((x) => 'ex' in x && x.ex === 1).map((x) => x.t + ('side' in x && x.side ? x.side : ''));
    expect(ss).toEqual(['intro', 'setL', 'setR', 'rest', 'setL', 'setR', 'check']);
    expect(setsTotal(s)).toBe(2 + 4 + 4 + 2 + 4 + 4);
  });

  it('uses 45 s rest for core and 60 s otherwise', () => {
    const s = buildSession('A', opts);
    const rests = s.steps.filter((x) => x.t === 'rest') as { ex: number; seconds: number }[];
    expect(rests.find((r) => r.ex === 0)!.seconds).toBe(60);
    expect(rests.find((r) => r.ex === 4)!.seconds).toBe(45);
  });

  it('warm-up timers run with a lead-in and chain automatically', () => {
    let s = buildSession('A', opts);
    expect(s.timer).toBe(null); // waits for Start
    let r = reduce(s, { type: 'start' }, T0);
    s = r.s;
    expect(s.timer!.phase).toBe('lead');
    expect(timeLeft(s, T0 + 100)).toBe(3);
    r = reduce(s, { type: 'tick' }, T0 + 3000);
    expect(r.fx).toEqual(['go']);
    expect(timeLeft(r.s, T0 + 3000)).toBe(60);
    // 60 s march ends → next move's lead starts at the exact boundary
    r = reduce(r.s, { type: 'tick' }, T0 + 63_500);
    expect(r.fx).toEqual(['end']);
    expect(r.s.i).toBe(1);
    expect(r.s.timer!.phase).toBe('lead');
    expect(r.s.timer!.endsAt).toBe(T0 + 63_000 + 3000);
  });

  it('rep sets log the adjusted reps; rest runs and can be extended or skipped', () => {
    let s = skipWarmup(buildSession('A', opts), T0);
    expect(currentStep(s).t).toBe('intro');
    s = run(s, { type: 'next' }, T0);
    expect(currentStep(s)).toMatchObject({ t: 'set', set: 1, reps: 12 });
    s = run(s, { type: 'setDone', reps: 11 }, T0 + 1000);
    expect(s.exercises[0].sets[0].reps).toBe(11);
    expect(currentStep(s).t).toBe('rest');
    expect(timeLeft(s, T0 + 1000)).toBe(60);
    s = run(s, { type: 'addRest', seconds: 15 }, T0 + 2000);
    expect(timeLeft(s, T0 + 2000)).toBe(74);
    const r = reduce(s, { type: 'tick' }, T0 + 76_000);
    expect(r.fx).toEqual(['end']);
    expect(currentStep(r.s)).toMatchObject({ t: 'set', set: 2 });
    expect(r.s.timer).toBe(null);
  });

  it('timed per-side sets: left needs Start, right starts itself after a switch lead', () => {
    let s = skipWarmup(buildSession('A', opts), T0);
    // jump to side plank (exercise 5)
    while (!(currentStep(s).t === 'set' && (currentStep(s) as { ex: number }).ex === 5)) {
      const st = currentStep(s);
      if (st.t === 'set' && st.kind === 'reps') s = run(s, { type: 'setDone' }, T0);
      else if (st.t === 'check') s = run(s, { type: 'check', rpe: 5, knee: 0, elbow: 0 }, T0);
      else s = run(s, { type: 'next' }, T0);
    }
    expect(currentStep(s)).toMatchObject({ side: 'L', seconds: 20 });
    s = run(s, { type: 'start' }, T0);
    const r = reduce(s, { type: 'tick' }, T0 + 3000 + 20_000);
    expect(r.fx).toEqual(['go', 'end']);
    expect(currentStep(r.s)).toMatchObject({ side: 'R' });
    expect(r.s.timer).toMatchObject({ phase: 'lead', endsAt: T0 + 23_000 + 5000 });
    expect(r.s.exercises[5].sets).toEqual([{ set: 1, side: 'L', seconds: 20, at: T0 + 23_000 }]);
  });

  it('pause freezes the timer; resume continues it', () => {
    let s = skipWarmup(buildSession('A', opts), T0);
    s = run(s, { type: 'next' }, T0);
    s = run(s, { type: 'setDone' }, T0); // rest 60 s
    s = run(s, { type: 'pause' }, T0 + 10_000);
    expect(timeLeft(s, T0 + 500_000)).toBe(50);
    s = run(s, { type: 'tick' }, T0 + 500_000);
    expect(currentStep(s).t).toBe('rest');
    s = run(s, { type: 'resume' }, T0 + 500_000);
    expect(timeLeft(s, T0 + 510_000)).toBe(40);
  });

  it('resumes after a reload: paused, same step, closed time not counted', () => {
    let s = skipWarmup(buildSession('A', opts), T0);
    s = run(s, { type: 'next' }, T0);
    s = run(s, { type: 'setDone' }, T0 + 1000); // rest until T0+61000
    s = run(s, { type: 'tick' }, T0 + 21_000); // last save
    const saved = JSON.parse(JSON.stringify(s)) as PlayerState;
    const back = rehydrate(saved, T0 + 3_600_000);
    expect(back.paused).toBe(true);
    expect(back.i).toBe(s.i);
    expect(timeLeft(back, T0 + 3_600_000)).toBe(40);
    const resumed = run(back, { type: 'resume' }, T0 + 3_600_000);
    expect(timeLeft(resumed, T0 + 3_610_000)).toBe(30);
    expect(activeMs(resumed, T0 + 3_610_000)).toBe(31_000);
  });

  it('after a reload, an expired hold must be restarted and an expired rest is over', () => {
    let s = buildSession('A', opts);
    s = run(s, { type: 'start' }, T0);
    s = run(s, { type: 'tick' }, T0 + 3000); // 60 s march runs until T0 + 63 s
    const back = rehydrate({ ...s, updatedAt: T0 + 70_000 }, T0 + 100_000);
    const s2 = { ...s, updatedAt: T0 + 62_000 };
    const back2 = rehydrate(s2, T0 + 100_000);
    expect(back2.timer).toMatchObject({ endsAt: null, left: 1000 });
    expect(back.timer).toBe(null);
    expect(back.paused).toBe(true);
  });

  it('pain check, skip next exercise, end early → partial with counts', () => {
    let s = skipWarmup(buildSession('A', opts), T0);
    s = run(s, { type: 'next' }, T0);
    s = run(s, { type: 'setDone' }, T0);
    s = run(s, { type: 'next' }, T0); // skip rest
    s = run(s, { type: 'setDone' }, T0);
    expect(currentStep(s).t).toBe('check');
    s = run(s, { type: 'skipExercise', ex: 1 }, T0);
    s = run(s, { type: 'check', rpe: 6, knee: 5, elbow: 0, note: 'twinge' }, T0);
    expect(painFlags(s)).toEqual([{ exerciseId: 'glute-bridge', knee: 5, elbow: 0 }]);
    expect(currentStep(s)).toMatchObject({ t: 'intro', ex: 2 });
    s = run(s, { type: 'variant', ex: 2, variant: 'easier' }, T0);
    expect(s.exercises[2].variant).toBe('easier');
    s = run(s, { type: 'end' }, T0 + 600_000);
    expect(currentStep(s).t).toBe('summary');
    expect(s.status).toBe('partial');
    expect(s.exercises[1].skipped).toBe(true);
    expect(setsDone(s)).toBe(2);
    expect(countsForWeek({ kind: 'session', setsDone: setsDone(s), setsTotal: setsTotal(s) })).toBe(false);
    expect(countsForWeek({ kind: 'session', setsDone: 10, setsTotal: 20 })).toBe(true);
  });

  it('cool-down-only session runs the stretches and finishes', () => {
    let s = buildCooldown(opts);
    expect(s.steps.filter((x) => x.t === 'timed')).toHaveLength(15);
    s = run(s, { type: 'start' }, T0);
    s = run(s, { type: 'tick' }, T0 + 10_000_000);
    expect(currentStep(s).t).toBe('summary');
    expect(s.status).toBe('done');
    expect(s.cooldownDone).toBe(15);
  });
});

import { nextSession, weekStats } from '../src/logic/stats';
describe('weekly stats', () => {
  const at = (iso: string) => d(iso).getTime();
  const sess = (key: 'A' | 'B' | 'C', iso: string, done = 20) => ({ kind: 'session', sessionKey: key, day: iso, startedAt: at(iso), setsDone: done, setsTotal: 20 });
  it('counts sessions with at least half the sets, and runs, per week', () => {
    const st = weekStats(2, [sess('A', '2027-01-04'), sess('B', '2027-01-06', 5), sess('C', '2027-01-11')],
      [{ date: '2027-01-05', minutes: 25, km: 3.2 }, { date: '2027-01-09', minutes: 25, km: 3.4 }, { date: '2027-01-12', minutes: 30 }]);
    expect(st).toMatchObject({ strengthDone: ['A'], strengthTarget: 3, runsDone: 2, runsTarget: 2, runKm: 6.6, runMinutes: 50 });
    expect(weekStats(6, [], []).strengthTarget).toBe(2);
  });
  it('suggests A → B → C, A → C in week 6, nothing in week 7', () => {
    expect(nextSession(1, [])).toBe('A');
    expect(nextSession(1, ['A'])).toBe('B');
    expect(nextSession(1, ['B'])).toBe('A');
    expect(nextSession(1, ['A', 'B', 'C'])).toBe('A');
    expect(nextSession(6, ['A'])).toBe('C');
    expect(nextSession(7, [])).toBe(null);
  });
});
