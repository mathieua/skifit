// Types for src/program.ts. Edit program.ts, not this file, to change the plan.

export type SessionKey = 'A' | 'B' | 'C';
export type Block = 'base' | 'progress' | 'taper';
/** 'leg' → "/ leg", 'side' → "/ side": the set is done left, then right. */
export type PerSide = 'leg' | 'side';

export interface Prescription {
  sets: number;
  /** Reps per set (rep exercises). */
  reps?: number;
  /** Seconds per set (timed exercises: holds, balance). */
  seconds?: number;
  /** Extra text shown with the target, e.g. "eyes closed". */
  extra?: string;
  /** Override per-side for this block/week (e.g. single-leg in week 5). */
  side?: PerSide | null;
}

export interface SessionExercise {
  exercise: string; // id in `exercises`
  /** 'reps': "Set done" button with a rep count. 'time': countdown timer. */
  kind: 'reps' | 'time';
  side?: PerSide;
  /** Core exercises use the shorter rest (45 s by default). */
  core?: boolean;
  /** The key cue for this exercise in the session. */
  cue: string;
  base: Prescription;
  progress: Prescription;
  /** Leave out if the exercise is not done in the taper week. */
  taper?: Prescription;
  /** Changes for one week only, merged over the block's prescription. */
  weeks?: Record<number, Partial<Prescription>>;
}

export interface SessionPlan {
  key: SessionKey;
  name: string;
  exercises: SessionExercise[];
}

export interface Variant {
  name: string;
  how: string;
  /** Pose animation id (src/pose/moves.ts). */
  move: string;
  /** Only offered from this week on. */
  fromWeek?: number;
}

export interface ExerciseInfo {
  id: string;
  name: string;
  goal: string;
  /** Three short steps. */
  how: [string, string, string];
  knee: string;
  elbow: string;
  /** Where you should feel it (shown behind the "?" and in the library). */
  feel: string;
  /** Common mistakes. */
  avoid: string[];
  move: string;
  easier: Variant;
  harder: Variant;
}

export interface TimedMove {
  id: string;
  name: string;
  cue: string;
  how: [string, string, string];
  seconds: number;
  /** Where you should feel it. */
  feel?: string;
  /** Done once per side (left, then right). */
  bothSides?: boolean;
  move: string;
}

export interface WeekPlan {
  week: number;
  /** Monday, YYYY-MM-DD. */
  starts: string;
  phase: string;
  focus: string;
  /** Which sets×reps column applies; null = no strength sessions. */
  block: Block | null;
  strength: SessionKey[];
  /** Minutes of each planned run. */
  runs: number[];
  runLabel: string;
  note?: string;
  /** Ski week: only the cool-down is offered. */
  cooldownOnly?: boolean;
}

export interface Program {
  title: string;
  /** Monday of week 1, YYYY-MM-DD. */
  start: string;
  weeks: WeekPlan[];
  /** Used for every week after the last one listed in `weeks`. */
  after: Omit<WeekPlan, 'week' | 'starts'>;
  /** Used before week 1 (practice). */
  practiceWeek: number;
  sessions: SessionPlan[];
  exercises: ExerciseInfo[];
  warmup: TimedMove[];
  cooldown: TimedMove[];
}
