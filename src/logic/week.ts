import { program } from '../program';
import type { Program, WeekPlan } from '../programTypes';

const DAY = 86_400_000;

/** Local calendar date → day number (timezone-safe, ignores DST). */
export function dayNumber(d: Date): number {
  return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY);
}

export function parseDay(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function isoDay(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** Week number for a date: 1 = the week starting program.start. ≤ 0 before the start. */
export function weekNumber(date: Date, prog: Program = program): number {
  const diff = dayNumber(date) - dayNumber(parseDay(prog.start));
  return Math.floor(diff / 7) + 1;
}

/** Monday of week n. */
export function weekStart(n: number, prog: Program = program): Date {
  const s = parseDay(prog.start);
  return new Date(s.getFullYear(), s.getMonth(), s.getDate() + (n - 1) * 7);
}

export function daysUntilStart(date: Date, prog: Program = program): number {
  return dayNumber(parseDay(prog.start)) - dayNumber(date);
}

/** The plan for week n (n ≥ 1). Weeks past the list use `program.after`. */
export function weekPlan(n: number, prog: Program = program): WeekPlan {
  const listed = prog.weeks.find((w) => w.week === n);
  if (listed) return listed;
  if (n < 1) return weekPlan(prog.practiceWeek, prog);
  return { ...prog.after, week: n, starts: isoDay(weekStart(n, prog)) };
}

export interface WeekContext {
  /** Calendar week (≤ 0 before the start). */
  calendarWeek: number;
  /** The week whose targets apply (practice week before the start). */
  week: number;
  plan: WeekPlan;
  practice: boolean;
}

export function weekContext(date: Date, prog: Program = program): WeekContext {
  const calendarWeek = weekNumber(date, prog);
  const practice = calendarWeek < 1;
  const week = practice ? prog.practiceWeek : calendarWeek;
  return { calendarWeek, week, plan: weekPlan(week, prog), practice };
}
