import { useEffect, useState } from 'preact/hooks';
import { useApp } from '../app';
import { deleteRun, deleteSession, listRuns, listSessions, type RunRecord, type SessionRecord } from '../db/repo';
import { fmtDate, fmtDuration, today } from '../logic/clock';
import { PAIN_LIMIT } from '../logic/player';
import { exerciseInfo } from '../logic/prescription';
import { weekStats, type WeekStats } from '../logic/stats';
import { parseDay, weekNumber } from '../logic/week';
import { program } from '../program';
import { t } from '../strings';

const H = t.history;

type Entry = { kind: 'session'; day: string; at: number; s: SessionRecord } | { kind: 'run'; day: string; at: number; r: RunRecord };

export function History() {
  const app = useApp();
  const [data, setData] = useState<{ sessions: SessionRecord[]; runs: RunRecord[] } | null>(null);
  const load = () => Promise.all([listSessions(app.profileId), listRuns(app.profileId)]).then(([sessions, runs]) => setData({ sessions, runs }));
  useEffect(() => { void load(); }, [app.profileId]);
  if (!data) return <main class="screen" />;

  const current = weekNumber(today());
  const lastLogged = Math.max(0, ...data.sessions.map((s) => weekNumber(parseDay(s.day))), ...data.runs.map((r) => weekNumber(parseDay(r.date))));
  const lastWeek = Math.max(program.weeks.length, current, lastLogged);
  const weeks: WeekStats[] = [];
  for (let w = 1; w <= lastWeek; w++) weeks.push(weekStats(w, data.sessions, data.runs));

  const entries: Entry[] = [
    ...data.sessions.map((s) => ({ kind: 'session' as const, day: s.day, at: s.startedAt, s })),
    ...data.runs.map((r) => ({ kind: 'run' as const, day: r.date, at: 0, r })),
  ].sort((a, b) => b.day.localeCompare(a.day) || b.at - a.at);

  async function remove(e: Entry) {
    if (!confirm(H.deleteConfirm)) return;
    if (e.kind === 'run') await deleteRun(e.r.id);
    else await deleteSession(e.s.id);
    await load();
  }

  return (
    <main class="screen">
      <h1>{H.title}</h1>
      <section class="card chart">
        <h2>{H.chart}</h2>
        <WeekChart weeks={weeks} current={current} />
        <KmChart weeks={weeks} />
        <WeekTable weeks={weeks} />
      </section>
      <section class="card">
        {entries.length === 0 ? <p class="muted">{H.empty}</p> : (
          <ul class="list">
            {entries.map((e) => <EntryRow e={e} onDelete={() => remove(e)} />)}
          </ul>
        )}
      </section>
    </main>
  );
}

function EntryRow({ e, onDelete }: { e: Entry; onDelete(): void }) {
  const date = fmtDate(parseDay(e.day));
  const del = <button class="small ghost" aria-label={t.common.delete} onClick={onDelete}>✕</button>;
  if (e.kind === 'run') {
    const r = e.r;
    return (
      <li class="row spread">
        <div>
          <strong>{H.run}</strong> <span class="muted">· {date}</span>
          <div class="small">{r.minutes} {t.common.min}{r.km !== undefined ? ` · ${r.km} ${t.common.km}` : ''}{r.rpe ? ` · RPE ${r.rpe}` : ''}
            {(r.kneePain ?? 0) > 0 && <span class={(r.kneePain ?? 0) > PAIN_LIMIT ? 'pain' : ''}> · {t.player.knee} {r.kneePain}</span>}</div>
          {r.note && <div class="small muted">{r.note}</div>}
        </div>
        {del}
      </li>
    );
  }
  const s = e.s;
  const flags = s.exercises.filter((x) => (x.knee ?? 0) > PAIN_LIMIT || (x.elbow ?? 0) > PAIN_LIMIT);
  const title = s.kind === 'session' ? H.session(s.sessionKey ?? '') : H.cooldown;
  return (
    <li>
      <div class="row spread">
        <details class="grow">
          <summary>
            <strong>{title}</strong> <span class="muted">· {date}</span>
            {s.status === 'partial' && <span class="chip" style="margin-left:6px">{H.partial}</span>}
            {s.practice && <span class="chip" style="margin-left:6px">{H.practice}</span>}
            <div class="small">{fmtDuration(s.activeMs)}{s.kind === 'session' ? ` · ${H.sets(s.setsDone, s.setsTotal)}` : ''}
              {flags.length > 0 && <span class="pain"> · ⚠ {H.painFlags(flags.length)}</span>}</div>
          </summary>
          <ul class="small detail">
            {s.exercises.map((x) => (
              <li>
                <strong>{exerciseInfo(x.exerciseId).name}</strong>{x.variant !== 'base' ? ` (${t.player[x.variant]})` : ''}:{' '}
                {x.skipped && x.sets.length === 0 ? t.common.skip : x.sets.map((st) => `${st.reps ?? `${st.seconds} s`}${st.side ? ` ${st.side}` : ''}`).join(', ')}
                {x.rpe !== undefined && ` · RPE ${x.rpe}`}
                {((x.knee ?? 0) > 0 || (x.elbow ?? 0) > 0) && ` · ${t.player.knee} ${x.knee ?? 0}, ${t.player.elbow} ${x.elbow ?? 0}`}
                {x.note && <div class="muted">{x.note}</div>}
              </li>
            ))}
          </ul>
        </details>
        {del}
      </div>
    </li>
  );
}

// ---- charts: grouped bars, done vs target (target = dashed outline) ----
const CW = 340, PADL = 20, PADB = 18, PADT = 6;

function WeekChart({ weeks, current }: { weeks: WeekStats[]; current: number }) {
  const h = 120;
  const max = Math.max(3, ...weeks.map((w) => Math.max(w.strengthDone.length, w.strengthTarget, w.runsDone, w.runsTarget)));
  const plotH = h - PADB - PADT;
  const slot = (CW - PADL) / weeks.length;
  const bw = Math.min(14, (slot - 8) / 2);
  const y = (v: number) => PADT + plotH - (v / max) * plotH;
  const bar = (x: number, v: number, target: number, cls: string, label: string) => (
    <g>
      {target > 0 && <rect x={x} y={y(target)} width={bw} height={plotH - (y(target) - PADT)} class="target" rx={3} />}
      {v > 0 && <path d={roundTop(x, y(v), bw, PADT + plotH - y(v))} class={cls}><title>{label}</title></path>}
    </g>
  );
  return (
    <>
      <div class="legend" aria-hidden="true">
        <span><i class="s1" />{H.sessionsVsTarget}</span>
        <span><i class="s2" />{H.runsVsTarget}</span>
        <span><i class="tg" />{H.target}</span>
      </div>
      <svg viewBox={`0 0 ${CW} ${h}`} role="img" aria-label={`${H.sessionsVsTarget} / ${H.runsVsTarget}`}>
        {Array.from({ length: max + 1 }, (_, i) => i).map((v) => (
          <g><line x1={PADL} x2={CW} y1={y(v)} y2={y(v)} class="grid" /><text x={PADL - 6} y={y(v) + 4} text-anchor="end">{v}</text></g>
        ))}
        {weeks.map((w, i) => {
          const x0 = PADL + i * slot + (slot - 2 * bw - 2) / 2;
          const strength = w.strengthDone.length;
          return (
            <g>
              {bar(x0, strength, w.strengthTarget, 's1', `${H.weekShort(w.week)} ${H.sessionsVsTarget}: ${strength}/${w.strengthTarget}`)}
              {bar(x0 + bw + 2, w.runsDone, w.runsTarget, 's2', `${H.weekShort(w.week)} ${H.runsVsTarget}: ${w.runsDone}/${w.runsTarget}`)}
              <text x={PADL + i * slot + slot / 2} y={h - 4} text-anchor="middle" class={w.week === current ? 'now' : ''}>{H.weekShort(w.week)}</text>
            </g>
          );
        })}
      </svg>
    </>
  );
}

function KmChart({ weeks }: { weeks: WeekStats[] }) {
  const h = 96;
  const max = Math.max(5, ...weeks.map((w) => w.runKm));
  const plotH = h - PADB - PADT - 10;
  const slot = (CW - PADL) / weeks.length;
  const bw = Math.min(20, slot - 10);
  const y = (v: number) => PADT + 10 + plotH - (v / max) * plotH;
  return (
    <>
      <h3 style="margin-top:12px">{H.km}</h3>
      <svg viewBox={`0 0 ${CW} ${h}`} role="img" aria-label={H.km}>
        <line x1={PADL} x2={CW} y1={y(0)} y2={y(0)} class="grid" />
        {weeks.map((w, i) => {
          const cx = PADL + i * slot + slot / 2;
          return (
            <g>
              {w.runKm > 0 && <path d={roundTop(cx - bw / 2, y(w.runKm), bw, y(0) - y(w.runKm))} class="s1"><title>{`${H.weekShort(w.week)}: ${w.runKm} km`}</title></path>}
              {w.runKm > 0 && <text x={cx} y={y(w.runKm) - 4} text-anchor="middle" class="val">{w.runKm}</text>}
              <text x={cx} y={h - 4} text-anchor="middle">{H.weekShort(w.week)}</text>
            </g>
          );
        })}
      </svg>
    </>
  );
}

/** Table view of the same numbers (readable without the chart colors). */
function WeekTable({ weeks }: { weeks: WeekStats[] }) {
  return (
    <details style="margin-top:8px">
      <summary class="small muted">{H.table}</summary>
      <table class="small">
        <thead><tr><th>{H.week}</th><th>{H.sessionsVsTarget}</th><th>{H.runsVsTarget}</th><th>km</th></tr></thead>
        <tbody>
          {weeks.map((w) => (
            <tr><td>{w.week}</td><td>{w.strengthDone.length} / {w.strengthTarget}</td><td>{w.runsDone} / {w.runsTarget}</td><td>{w.runKm || '–'}</td></tr>
          ))}
        </tbody>
      </table>
    </details>
  );
}

/** Bar with 3-unit rounded top corners, square at the baseline. */
function roundTop(x: number, y: number, w: number, h: number): string {
  const r = Math.min(3, w / 2, h);
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
}
