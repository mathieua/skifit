import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { closeDb, deleteDb } from '../src/db/idb';
import {
  ensureProfiles, finishSession, getActive, getSettings, listRuns, listSessions, saveActive, saveRun, saveSettings,
} from '../src/db/repo';
import { buildBackup, importBackup, parseBackup, toCsv, ImportError } from '../src/db/backup';
import { buildSession, reduce, rehydrate, currentStep, type PlayerState } from '../src/logic/player';

const T0 = 1_800_000_000_000;
const opts = { id: 's1', profileId: 'p1', week: 3, practice: false, day: '2027-01-12', restDefault: 60, restCore: 45, now: T0 };

beforeEach(async () => {
  await deleteDb();
});

describe('storage', () => {
  it('creates two profiles and default settings', async () => {
    const p = await ensureProfiles(['Me', 'Partner']);
    expect(p.map((x) => x.name)).toEqual(['Me', 'Partner']);
    expect(await getSettings()).toEqual({ soundOn: true, beepOnSilent: true, restDefault: 60, restCore: 45 });
    await saveSettings({ soundOn: false, beepOnSilent: false, restDefault: 75, restCore: 40 });
    expect((await getSettings()).restDefault).toBe(75);
  });

  it('keeps the in-progress session across a reload and logs it when finished', async () => {
    let s: PlayerState = buildSession('A', opts);
    while (currentStep(s).t === 'timed') s = reduce(s, { type: 'next' }, T0).s;
    s = reduce(s, { type: 'next' }, T0).s;
    s = reduce(s, { type: 'setDone', reps: 14 }, T0 + 5000).s;
    await saveActive(s);
    // "Reload": read it back as the app would
    await closeDb();
    const back = rehydrate((await getActive('p1'))!, T0 + 60_000);
    expect(currentStep(back).t).toBe('rest');
    expect(back.exercises[0].sets[0].reps).toBe(14);
    const ended = reduce(reduce(back, { type: 'resume' }, T0 + 60_000).s, { type: 'end' }, T0 + 70_000).s;
    const rec = await finishSession(ended);
    expect(rec).toMatchObject({ status: 'partial', setsDone: 1, day: '2027-01-12', sessionKey: 'A' });
    expect(await getActive('p1')).toBeUndefined();
    expect(await listSessions('p1')).toHaveLength(1);
    expect(await listSessions('p2')).toHaveLength(0);
  });

  it('exports and imports a JSON backup; rejects other files', async () => {
    await ensureProfiles(['Me', 'Partner']);
    await saveRun({ id: 'r1', profileId: 'p2', date: '2027-01-13', minutes: 25, km: 3.1, rpe: 5, kneePain: 1 });
    const backup = await buildBackup(new Date('2027-01-14T10:00:00Z'));
    expect(backup).toMatchObject({ app: 'skifit', schemaVersion: 1, exportedAt: '2027-01-14T10:00:00.000Z' });
    const text = JSON.stringify(backup);
    await deleteDb();
    const counts = await importBackup(parseBackup(text));
    expect(counts).toEqual({ sessions: 0, runs: 1, profiles: 2 });
    expect(await listRuns('p2')).toHaveLength(1);
    expect(() => parseBackup('{"hello":1}')).toThrow(ImportError);
    expect(() => parseBackup('not json')).toThrow(ImportError);
  });
});

describe('CSV', () => {
  it('writes one row per set and per run, quoting where needed', () => {
    let s: PlayerState = buildSession('A', opts);
    while (currentStep(s).t === 'timed') s = reduce(s, { type: 'next' }, T0).s;
    s = reduce(s, { type: 'next' }, T0).s;
    s = reduce(s, { type: 'setDone', reps: 15 }, T0).s;
    s = reduce(s, { type: 'next' }, T0).s;
    s = reduce(s, { type: 'setDone', reps: 13 }, T0).s;
    s = reduce(s, { type: 'end' }, T0 + 1000).s;
    s.exercises[0].note = 'felt "ok", easy';
    const csv = toCsv({
      profiles: [{ id: 'p1', name: 'Me' }],
      sessions: [{ id: 's1', profileId: 'p1', kind: 'session', sessionKey: 'A', week: 3, practice: false, day: '2027-01-12', startedAt: T0, endedAt: T0 + 1000, activeMs: 1000, status: 'partial', setsDone: 2, setsTotal: 30, warmupDone: 0, cooldownDone: 0, exercises: s.exercises.slice(0, 1) }],
      runs: [{ id: 'r1', profileId: 'p1', date: '2027-01-13', minutes: 25, km: 3.1 }],
    });
    const lines = csv.trim().split('\r\n');
    expect(lines[0]).toBe('profile,type,date,week,session,status,exercise,variant,set,side,reps,seconds,rpe,knee_pain,elbow_pain,minutes,km,note');
    expect(lines[1]).toBe('Me,strength,2027-01-12,3,A,partial,Glute bridge,base,1,,15,,,,,,,"felt ""ok"", easy"');
    expect(lines[2]).toContain(',2,,13,');
    expect(lines[3]).toBe('Me,run,2027-01-13,,,,,,,,,,,,,25,3.1,');
  });
});
