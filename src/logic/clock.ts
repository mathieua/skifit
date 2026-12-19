// "Today", overridable with ?date=YYYY-MM-DD in the URL to preview another week.
import { parseDay } from './week';

export function today(): Date {
  const m = /[?&]date=(\d{4}-\d{2}-\d{2})/.exec(location.search);
  if (!m) return new Date();
  const d = parseDay(m[1]);
  const now = new Date();
  d.setHours(now.getHours(), now.getMinutes());
  return d;
}

export function fmtDuration(ms: number): string {
  const m = Math.round(ms / 60000);
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`;
}

export function fmtClock(sec: number): string {
  if (sec < 60) return String(sec);
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
}

export function fmtDate(d: Date, opts: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric', month: 'short' }): string {
  return d.toLocaleDateString('en-GB', opts);
}
