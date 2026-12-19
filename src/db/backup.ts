// Export (JSON backup, CSV log) and import (JSON) of everything stored on the device.
import { get, getAll, put } from './idb';
import { DEFAULT_SETTINGS, type Profile, type RunRecord, type SessionRecord, type Settings } from './repo';
import { exerciseInfo } from '../logic/prescription';

export const SCHEMA_VERSION = 1;

export interface Backup {
  app: 'skifit';
  schemaVersion: number;
  exportedAt: string;
  profiles: Profile[];
  settings: Settings;
  sessions: SessionRecord[];
  runs: RunRecord[];
}

export async function buildBackup(now = new Date()): Promise<Backup> {
  const [profiles, sessions, runs, settings] = await Promise.all([
    getAll<Profile>('profiles'), getAll<SessionRecord>('sessions'), getAll<RunRecord>('runs'), get<Settings>('kv', 'settings'),
  ]);
  return {
    app: 'skifit', schemaVersion: SCHEMA_VERSION, exportedAt: now.toISOString(),
    profiles, settings: { ...DEFAULT_SETTINGS, ...(settings ?? {}) }, sessions, runs,
  };
}

export class ImportError extends Error {}

export function parseBackup(text: string): Backup {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new ImportError('not json');
  }
  const b = data as Partial<Backup>;
  if (!b || b.app !== 'skifit' || typeof b.schemaVersion !== 'number' || b.schemaVersion > SCHEMA_VERSION
    || !Array.isArray(b.sessions) || !Array.isArray(b.runs) || !Array.isArray(b.profiles)) {
    throw new ImportError('not a backup');
  }
  const okId = (x: { id?: unknown; profileId?: unknown }) => typeof x?.id === 'string' && typeof x?.profileId === 'string';
  if (!b.sessions.every(okId) || !b.runs.every(okId) || !b.profiles.every((p) => typeof p?.id === 'string' && typeof p?.name === 'string')) {
    throw new ImportError('bad records');
  }
  return b as Backup;
}

/** Merge a backup into the database: records with the same id are replaced. */
export async function importBackup(b: Backup): Promise<{ sessions: number; runs: number; profiles: number }> {
  for (const p of b.profiles) await put('profiles', p);
  for (const s of b.sessions) await put('sessions', s);
  for (const r of b.runs) await put('runs', r);
  if (b.settings) await put('kv', { ...DEFAULT_SETTINGS, ...b.settings }, 'settings');
  return { sessions: b.sessions.length, runs: b.runs.length, profiles: b.profiles.length };
}

// ---- CSV ----
const COLUMNS = ['profile', 'type', 'date', 'week', 'session', 'status', 'exercise', 'variant', 'set', 'side', 'reps', 'seconds',
  'rpe', 'knee_pain', 'elbow_pain', 'minutes', 'km', 'note'] as const;
type Row = Partial<Record<(typeof COLUMNS)[number], string | number | undefined>>;

function cell(v: string | number | undefined): string {
  if (v === undefined || v === null) return '';
  const s = String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function nameOf(id: string): string {
  try {
    return exerciseInfo(id).name;
  } catch {
    return id;
  }
}

/** One row per set (plus a row for a skipped exercise), one row per run. */
export function toCsv(b: Pick<Backup, 'profiles' | 'sessions' | 'runs'>): string {
  const pname = (id: string) => b.profiles.find((p) => p.id === id)?.name ?? id;
  const rows: Row[] = [];
  const sessions = [...b.sessions].sort((x, y) => x.startedAt - y.startedAt);
  for (const s of sessions) {
    const base: Row = {
      profile: pname(s.profileId), type: s.kind === 'session' ? 'strength' : 'stretching', date: s.day,
      week: s.practice ? 'practice' : s.week, session: s.sessionKey ?? '', status: s.status,
    };
    if (s.kind === 'cooldown' || s.exercises.length === 0) {
      rows.push({ ...base, minutes: Math.round(s.activeMs / 60000) });
      continue;
    }
    for (const e of s.exercises) {
      const ex: Row = { ...base, exercise: nameOf(e.exerciseId), variant: e.variant, rpe: e.rpe, knee_pain: e.knee, elbow_pain: e.elbow, note: e.note };
      if (e.sets.length === 0) rows.push({ ...ex, status: e.skipped ? 'skipped' : base.status });
      for (const st of e.sets) rows.push({ ...ex, set: st.set, side: st.side, reps: st.reps, seconds: st.seconds });
    }
  }
  for (const r of [...b.runs].sort((x, y) => x.date.localeCompare(y.date))) {
    rows.push({ profile: pname(r.profileId), type: 'run', date: r.date, minutes: r.minutes, km: r.km, rpe: r.rpe, knee_pain: r.kneePain, note: r.note });
  }
  return [COLUMNS.join(','), ...rows.map((r) => COLUMNS.map((c) => cell(r[c])).join(','))].join('\r\n') + '\r\n';
}

/** Save a file: the share sheet where it can take files (iPhone), else a download. */
export async function saveFile(name: string, type: string, text: string): Promise<void> {
  const file = new File([text], name, { type });
  const nav = navigator as Navigator & { canShare?: (d: { files: File[] }) => boolean };
  if (nav.canShare?.({ files: [file] }) && nav.share) {
    try {
      await nav.share({ files: [file], title: name });
      return;
    } catch (e) {
      if ((e as Error).name === 'AbortError') return;
    }
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
