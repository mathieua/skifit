import { program } from '../program';
import type { ExerciseInfo, PerSide, Prescription, Program, SessionExercise, SessionKey, SessionPlan, TimedMove, Variant } from '../programTypes';
import { weekPlan } from './week';

export interface Target {
  exerciseId: string;
  kind: 'reps' | 'time';
  sets: number;
  reps?: number;
  seconds?: number;
  side: PerSide | null;
  core: boolean;
  cue: string;
  extra?: string;
}

export function sessionPlan(key: SessionKey, prog: Program = program): SessionPlan {
  const s = prog.sessions.find((x) => x.key === key);
  if (!s) throw new Error(`Unknown session ${key}`);
  return s;
}

export function exerciseInfo(id: string, prog: Program = program): ExerciseInfo {
  const e = prog.exercises.find((x) => x.id === id);
  if (!e) throw new Error(`Unknown exercise ${id}`);
  return e;
}

/** Prescription of one session exercise for week n, or null if it is not done that week. */
export function targetFor(se: SessionExercise, week: number, prog: Program = program): Target | null {
  const block = weekPlan(week, prog).block;
  if (!block) return null;
  const base: Prescription | undefined = se[block];
  if (!base) return null;
  const p: Prescription = { ...base, ...(se.weeks?.[week] ?? {}) };
  const side = p.side !== undefined ? p.side : se.side ?? null;
  return {
    exerciseId: se.exercise, kind: se.kind, sets: p.sets, reps: p.reps, seconds: p.seconds,
    side, core: !!se.core, cue: se.cue, extra: p.extra,
  };
}

/** All targets of a session in week n (exercises not done that week are left out). */
export function sessionTargets(key: SessionKey, week: number, prog: Program = program): Target[] {
  return sessionPlan(key, prog).exercises
    .map((se) => targetFor(se, week, prog))
    .filter((t): t is Target => t !== null);
}

/** Variant for the week, or null if it is not offered yet. */
export function variantFor(info: ExerciseInfo, which: 'easier' | 'harder', week: number): Variant | null {
  const v = info[which];
  if (v.fromWeek && week < v.fromWeek) return null;
  return v;
}

export function totalSeconds(moves: TimedMove[]): number {
  return moves.reduce((s, m) => s + m.seconds * (m.bothSides ? 2 : 1), 0);
}
