import type { SessionKey } from '../programTypes';
import { countsForWeek } from './player';
import { parseDay, weekNumber, weekPlan } from './week';

interface SessionLike { kind: string; sessionKey?: SessionKey; day: string; startedAt: number; setsDone: number; setsTotal: number }
interface RunLike { date: string; minutes: number; km?: number }

export interface WeekStats {
  week: number;
  strengthDone: SessionKey[];
  strengthTarget: number;
  runsDone: number;
  runsTarget: number;
  runKm: number;
  runMinutes: number;
}

/** Calendar week a session counts in (≤ 0 for practice before the start). */
const sessionWeek = (s: SessionLike) => weekNumber(parseDay(s.day));

export function weekStats(week: number, sessions: SessionLike[], runs: RunLike[]): WeekStats {
  const plan = weekPlan(week);
  const strengthDone = sessions
    .filter((s) => sessionWeek(s) === week && countsForWeek(s) && s.sessionKey)
    .sort((a, b) => a.startedAt - b.startedAt)
    .map((s) => s.sessionKey!);
  const wr = runs.filter((r) => weekNumber(parseDay(r.date)) === week);
  return {
    week, strengthDone, strengthTarget: plan.strength.length,
    runsDone: wr.length, runsTarget: plan.runs.length,
    runKm: Math.round(wr.reduce((a, r) => a + (r.km ?? 0), 0) * 10) / 10,
    runMinutes: wr.reduce((a, r) => a + r.minutes, 0),
  };
}

/**
 * Next strength session to suggest: the first of the week's list (A → B → C) not done yet;
 * once all are done, the one after the last done, wrapping around.
 */
export function nextSession(week: number, done: SessionKey[]): SessionKey | null {
  const list = weekPlan(week).strength;
  if (list.length === 0) return null;
  const missing = list.find((k) => !done.includes(k));
  if (missing) return missing;
  const last = done[done.length - 1];
  return list[(list.indexOf(last) + 1) % list.length];
}
