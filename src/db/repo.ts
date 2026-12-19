import { del, get, getAll, getAllBy, put } from './idb';
import { activeMs, setsDone, setsTotal, type ExerciseLog, type PlayerState } from '../logic/player';
import type { SessionKey } from '../programTypes';

export interface Profile { id: string; name: string }

export interface Settings {
  soundOn: boolean;
  /** iPhone: beep even with the silent switch on (pauses other apps' music). */
  beepOnSilent: boolean;
  restDefault: number;
  restCore: number;
}
export const DEFAULT_SETTINGS: Settings = { soundOn: true, beepOnSilent: true, restDefault: 60, restCore: 45 };

export interface SessionRecord {
  id: string;
  profileId: string;
  kind: 'session' | 'cooldown';
  sessionKey?: SessionKey;
  week: number;
  practice: boolean;
  /** YYYY-MM-DD */
  day: string;
  startedAt: number;
  endedAt: number;
  activeMs: number;
  status: 'done' | 'partial';
  setsDone: number;
  setsTotal: number;
  warmupDone: number;
  cooldownDone: number;
  exercises: ExerciseLog[];
}

export interface RunRecord {
  id: string;
  profileId: string;
  /** YYYY-MM-DD */
  date: string;
  minutes: number;
  km?: number;
  rpe?: number;
  kneePain?: number;
  note?: string;
}

export const uid = (): string =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

// ---- profiles ----
export async function ensureProfiles(defaultNames: [string, string]): Promise<Profile[]> {
  let list = await getAll<Profile>('profiles');
  if (list.length === 0) {
    list = [{ id: 'p1', name: defaultNames[0] }, { id: 'p2', name: defaultNames[1] }];
    for (const p of list) await put('profiles', p);
  }
  return list.sort((a, b) => a.id.localeCompare(b.id));
}
export const saveProfile = (p: Profile) => put('profiles', p);
export async function getActiveProfileId(): Promise<string> {
  return (await get<string>('kv', 'activeProfile')) ?? 'p1';
}
export const setActiveProfileId = (id: string) => put('kv', id, 'activeProfile');

// ---- settings ----
export async function getSettings(): Promise<Settings> {
  return { ...DEFAULT_SETTINGS, ...((await get<Partial<Settings>>('kv', 'settings')) ?? {}) };
}
export const saveSettings = (s: Settings) => put('kv', s, 'settings');

// ---- active (in-progress) session ----
export const getActive = (profileId: string) => get<PlayerState>('kv', `active:${profileId}`);
export const saveActive = (s: PlayerState) => put('kv', s, `active:${s.profileId}`);
export const clearActive = (profileId: string) => del('kv', `active:${profileId}`);

export function recordFromState(s: PlayerState): SessionRecord {
  const endedAt = s.endedAt ?? s.updatedAt;
  return {
    id: s.id, profileId: s.profileId, kind: s.kind, sessionKey: s.sessionKey, week: s.week, practice: s.practice, day: s.day,
    startedAt: s.startedAt, endedAt, activeMs: activeMs(s, endedAt), status: s.status ?? 'partial',
    setsDone: setsDone(s), setsTotal: setsTotal(s), warmupDone: s.warmupDone, cooldownDone: s.cooldownDone,
    exercises: s.exercises,
  };
}

/** Save a finished (or ended) session to the log and clear the in-progress copy. */
export async function finishSession(s: PlayerState): Promise<SessionRecord> {
  const rec = recordFromState(s);
  await put('sessions', rec);
  await clearActive(s.profileId);
  return rec;
}

// ---- log ----
export const listSessions = (profileId: string) => getAllBy<SessionRecord>('sessions', profileId);
export const listRuns = (profileId: string) => getAllBy<RunRecord>('runs', profileId);
export const saveRun = (r: RunRecord) => put('runs', r);
export const deleteRun = (id: string) => del('runs', id);
export const deleteSession = (id: string) => del('sessions', id);
