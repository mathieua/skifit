// Session player: a pure state machine. The UI sends actions with the current time;
// nothing here reads the clock, so it is fully testable and survives reloads
// (timers store an absolute end time, not a tick count).
import { program } from '../program';
import type { Program, SessionKey, TimedMove } from '../programTypes';
import { sessionTargets, type Target } from './prescription';

export type Side = 'L' | 'R';
export type VariantKind = 'base' | 'easier' | 'harder';

export type Step =
  | { t: 'timed'; section: 'warmup' | 'cooldown'; move: number; side?: Side; seconds: number; lead: number; auto: boolean }
  | { t: 'intro'; ex: number }
  | { t: 'set'; ex: number; set: number; sets: number; side?: Side; kind: 'reps' | 'time'; reps?: number; seconds?: number; lead: number; auto: boolean }
  | { t: 'rest'; ex: number; seconds: number }
  | { t: 'check'; ex: number }
  | { t: 'summary' };

export interface Timer {
  phase: 'lead' | 'run';
  /** Absolute end time (ms) while running; null while paused. */
  endsAt: number | null;
  /** Remaining ms, valid while paused. */
  left: number;
  /** Length of the run phase in ms. */
  runMs: number;
}

export interface SetLog { set: number; side?: Side; reps?: number; seconds?: number; at: number }

export interface ExerciseLog {
  exerciseId: string;
  target: Target;
  variant: VariantKind;
  sets: SetLog[];
  rpe?: number;
  knee?: number;
  elbow?: number;
  note?: string;
  skipped?: boolean;
}

export interface PlayerState {
  v: 1;
  id: string;
  profileId: string;
  kind: 'session' | 'cooldown';
  sessionKey?: SessionKey;
  week: number;
  practice: boolean;
  /** Calendar day the session counts for, YYYY-MM-DD. */
  day: string;
  startedAt: number;
  updatedAt: number;
  steps: Step[];
  i: number;
  timer: Timer | null;
  paused: boolean;
  pausedAt: number | null;
  pausedTotal: number;
  exercises: ExerciseLog[];
  /** Warm-up moves skipped / stretches done counts. */
  warmupDone: number;
  cooldownDone: number;
  endedAt?: number;
  status?: 'done' | 'partial';
}

export type Action =
  | { type: 'tick' }
  | { type: 'start' }
  | { type: 'setDone'; reps?: number }
  | { type: 'next' }
  | { type: 'addRest'; seconds: number }
  | { type: 'pause' }
  | { type: 'resume' }
  | { type: 'check'; rpe?: number; knee: number; elbow: number; note?: string }
  | { type: 'variant'; ex: number; variant: VariantKind }
  | { type: 'skipExercise'; ex: number }
  | { type: 'end' };

/** Side effects for the UI: 'go' = timer run starts, 'end' = a timer finished. */
export type Fx = 'go' | 'end';

export const PAIN_LIMIT = 3;
export const LEAD_S = 3;
export const SWITCH_S = 5;

export interface BuildOptions {
  id: string;
  profileId: string;
  week: number;
  practice: boolean;
  day: string;
  restDefault: number;
  restCore: number;
  now: number;
}

function timedSteps(moves: TimedMove[], section: 'warmup' | 'cooldown'): Step[] {
  const out: Step[] = [];
  moves.forEach((m, idx) => {
    const sides: (Side | undefined)[] = m.bothSides ? ['L', 'R'] : [undefined];
    for (const side of sides) {
      out.push({ t: 'timed', section, move: idx, side, seconds: m.seconds, lead: side === 'R' ? SWITCH_S : LEAD_S, auto: out.length > 0 });
    }
  });
  return out;
}

export function buildSession(key: SessionKey, o: BuildOptions, prog: Program = program): PlayerState {
  const targets = sessionTargets(key, o.week, prog);
  const steps: Step[] = [...timedSteps(prog.warmup, 'warmup')];
  targets.forEach((tg, ex) => {
    steps.push({ t: 'intro', ex });
    const sides: (Side | undefined)[] = tg.side ? ['L', 'R'] : [undefined];
    for (let s = 1; s <= tg.sets; s++) {
      for (const side of sides) {
        steps.push({
          t: 'set', ex, set: s, sets: tg.sets, side, kind: tg.kind, reps: tg.reps, seconds: tg.seconds,
          lead: side === 'R' ? SWITCH_S : LEAD_S, auto: side === 'R' && tg.kind === 'time',
        });
      }
      if (s < tg.sets) steps.push({ t: 'rest', ex, seconds: tg.core ? o.restCore : o.restDefault });
    }
    steps.push({ t: 'check', ex });
  });
  steps.push(...timedSteps(prog.cooldown, 'cooldown'));
  steps.push({ t: 'summary' });
  return base(o, 'session', steps, targets, key);
}

export function buildCooldown(o: BuildOptions, prog: Program = program): PlayerState {
  return base(o, 'cooldown', [...timedSteps(prog.cooldown, 'cooldown'), { t: 'summary' }], []);
}

function base(o: BuildOptions, kind: PlayerState['kind'], steps: Step[], targets: Target[], key?: SessionKey): PlayerState {
  return {
    v: 1, id: o.id, profileId: o.profileId, kind, sessionKey: key, week: o.week, practice: o.practice, day: o.day,
    startedAt: o.now, updatedAt: o.now, steps, i: 0, timer: null, paused: false, pausedAt: null, pausedTotal: 0,
    exercises: targets.map((t) => ({ exerciseId: t.exerciseId, target: t, variant: 'base', sets: [] })),
    warmupDone: 0, cooldownDone: 0,
  };
}

export const currentStep = (s: PlayerState): Step => s.steps[s.i];

/** Seconds left on the timer (ceil), or null. */
export function timeLeft(s: PlayerState, now: number): number | null {
  if (!s.timer) return null;
  const ms = s.timer.endsAt === null ? s.timer.left : s.timer.endsAt - now;
  return Math.max(0, Math.ceil(ms / 1000));
}

function stepRunMs(step: Step): number {
  if (step.t === 'timed') return step.seconds * 1000;
  if (step.t === 'set') return (step.seconds ?? 0) * 1000;
  if (step.t === 'rest') return step.seconds * 1000;
  return 0;
}

function startTimer(step: Step, at: number, withLead: boolean): Timer {
  const runMs = stepRunMs(step);
  const lead = 'lead' in step ? step.lead : 0;
  if (withLead && lead > 0) return { phase: 'lead', endsAt: at + lead * 1000, left: lead * 1000, runMs };
  return { phase: 'run', endsAt: at + runMs, left: runMs, runMs };
}

/** Move to step i and start its timer if it starts by itself. */
function enter(s: PlayerState, i: number, at: number): PlayerState {
  const step = s.steps[i];
  let timer: Timer | null = null;
  if (step.t === 'rest') timer = startTimer(step, at, false);
  else if ((step.t === 'timed' || step.t === 'set') && step.auto && stepRunMs(step) > 0) timer = startTimer(step, at, true);
  let next: PlayerState = { ...s, i, timer };
  if (step.t === 'summary') next = finish(next, at, true);
  return next;
}

function finish(s: PlayerState, at: number, completed: boolean): PlayerState {
  const summaryIdx = s.steps.findIndex((x) => x.t === 'summary');
  return {
    ...s, i: summaryIdx, timer: null, paused: false, pausedAt: null, pausedTotal: pausedUntil(s, at),
    endedAt: at, status: completed ? 'done' : 'partial',
  };
}

function logSet(s: PlayerState, step: Extract<Step, { t: 'set' }>, at: number, reps?: number): PlayerState {
  const exercises = s.exercises.slice();
  const e = exercises[step.ex];
  const entry: SetLog = { set: step.set, side: step.side, at };
  if (step.kind === 'reps') entry.reps = reps ?? step.reps;
  else entry.seconds = step.seconds;
  exercises[step.ex] = { ...e, sets: [...e.sets, entry] };
  return { ...s, exercises };
}

/** The current step is complete: record it and move on. */
function complete(s: PlayerState, at: number): PlayerState {
  const step = currentStep(s);
  let n = s;
  if (step.t === 'timed') n = step.section === 'warmup' ? { ...s, warmupDone: s.warmupDone + 1 } : { ...s, cooldownDone: s.cooldownDone + 1 };
  if (step.t === 'set' && step.kind === 'time') n = logSet(s, step, at);
  return enter({ ...n, timer: null }, s.i + 1, at);
}

/** Advance all timers that have run out by `now`, chaining at exact boundaries. */
function tick(s: PlayerState, now: number, fx: Fx[]): PlayerState {
  let cur = s;
  for (let guard = 0; guard < 500; guard++) {
    const tm = cur.timer;
    if (!tm || tm.endsAt === null || tm.endsAt > now || cur.paused) break;
    const at = tm.endsAt;
    if (tm.phase === 'lead') {
      cur = { ...cur, timer: { phase: 'run', endsAt: at + tm.runMs, left: tm.runMs, runMs: tm.runMs } };
      fx.push('go');
    } else {
      fx.push('end');
      cur = complete(cur, at);
    }
  }
  return cur;
}

function exerciseEnd(s: PlayerState, ex: number): number {
  // Index of the first step after exercise ex (its check included).
  const j = s.steps.findIndex((x) => x.t === 'check' && x.ex === ex);
  return j < 0 ? s.steps.length - 1 : j + 1;
}

export function reduce(s: PlayerState, a: Action, now: number): { s: PlayerState; fx: Fx[] } {
  const fx: Fx[] = [];
  let n = tick(s, now, fx);
  const step = currentStep(n);
  switch (a.type) {
    case 'tick':
      break;
    case 'start':
      if ((step.t === 'timed' || step.t === 'set') && !n.timer && stepRunMs(step) > 0) {
        n = { ...n, timer: startTimer(step, now, true), paused: false };
      }
      break;
    case 'setDone':
      if (step.t === 'set' && step.kind === 'reps') n = enter(logSet(n, step, now, a.reps), n.i + 1, now);
      else if (step.t === 'set' && step.kind === 'time' && n.timer) n = complete(n, now);
      break;
    case 'next':
      if (step.t !== 'summary' && step.t !== 'check') n = enter({ ...n, timer: null, paused: false, pausedTotal: pausedUntil(n, now), pausedAt: null }, n.i + 1, now);
      break;
    case 'addRest':
      if (step.t === 'rest' && n.timer) {
        const add = a.seconds * 1000;
        n = { ...n, timer: n.timer.endsAt === null ? { ...n.timer, left: n.timer.left + add } : { ...n.timer, endsAt: n.timer.endsAt + add } };
      }
      break;
    case 'pause':
      if (!n.paused && step.t !== 'summary') {
        const timer = n.timer && n.timer.endsAt !== null ? { ...n.timer, left: Math.max(0, n.timer.endsAt - now), endsAt: null } : n.timer;
        n = { ...n, paused: true, pausedAt: now, timer };
      }
      break;
    case 'resume':
      if (n.paused) {
        const timer = n.timer ? { ...n.timer, endsAt: now + n.timer.left } : null;
        n = { ...n, paused: false, pausedAt: null, pausedTotal: pausedUntil(n, now), timer };
      }
      break;
    case 'check':
      if (step.t === 'check') {
        const exercises = n.exercises.slice();
        exercises[step.ex] = { ...exercises[step.ex], rpe: a.rpe, knee: a.knee, elbow: a.elbow, note: a.note || undefined };
        n = enter({ ...n, exercises }, n.i + 1, now);
      }
      break;
    case 'variant':
      if (n.exercises[a.ex]) {
        const exercises = n.exercises.slice();
        exercises[a.ex] = { ...exercises[a.ex], variant: a.variant };
        n = { ...n, exercises };
      }
      break;
    case 'skipExercise': {
      const e = n.exercises[a.ex];
      if (!e) break;
      const exercises = n.exercises.slice();
      exercises[a.ex] = { ...e, skipped: true };
      n = { ...n, exercises };
      const curEx = 'ex' in step ? step.ex : -1;
      if (curEx === a.ex && step.t !== 'check') n = enter({ ...n, timer: null }, exerciseEnd(n, a.ex), now);
      else if (curEx < a.ex) {
        // Skip a later exercise: remove its steps (keep its check out too).
        n = { ...n, steps: n.steps.filter((x) => !('ex' in x) || x.ex !== a.ex) };
      }
      break;
    }
    case 'end':
      if (step.t !== 'summary') n = finish(n, now, false);
      break;
  }
  return { s: { ...n, updatedAt: now }, fx };
}

function pausedUntil(s: PlayerState, now: number): number {
  return s.pausedTotal + (s.paused && s.pausedAt !== null ? now - s.pausedAt : 0);
}

/**
 * After a reload: the session comes back paused, and the time the app was closed counts
 * as paused. A timer keeps the time it had left when the app closed; a hold that ran out
 * while closed must be started again; an expired rest is simply over.
 */
export function rehydrate(s: PlayerState, now: number): PlayerState {
  if (currentStep(s).t === 'summary') return s;
  const closedAt = Math.min(s.updatedAt, now);
  let n = s.paused ? s : { ...s, paused: true, pausedAt: closedAt };
  const tm = n.timer;
  if (tm && tm.endsAt !== null) {
    const left = tm.endsAt - closedAt;
    if (left > 0) n = { ...n, timer: { ...tm, endsAt: null, left } };
    else if (currentStep(n).t === 'rest') n = enter({ ...n, timer: null }, n.i + 1, now);
    else n = { ...n, timer: null };
  }
  return { ...n, updatedAt: now };
}

/** Planned sets (each side counts as one), from the targets. */
export function setsTotal(s: PlayerState): number {
  return s.exercises.reduce((a, e) => a + e.target.sets * (e.target.side ? 2 : 1), 0);
}
export function setsDone(s: PlayerState): number {
  return s.exercises.reduce((a, e) => a + e.sets.length, 0);
}

export function activeMs(s: PlayerState, now: number): number {
  const end = s.endedAt ?? now;
  return end - s.startedAt - pausedUntil(s, end);
}

export interface PainFlag { exerciseId: string; knee?: number; elbow?: number }
export function painFlags(s: PlayerState): PainFlag[] {
  return s.exercises
    .filter((e) => (e.knee ?? 0) > PAIN_LIMIT || (e.elbow ?? 0) > PAIN_LIMIT)
    .map((e) => ({ exerciseId: e.exerciseId, knee: e.knee, elbow: e.elbow }));
}

/** Does this session count toward the week's strength target? At least half its sets done. */
export function countsForWeek(s: { kind: string; setsDone: number; setsTotal: number }): boolean {
  return s.kind === 'session' && s.setsTotal > 0 && s.setsDone * 2 >= s.setsTotal;
}
