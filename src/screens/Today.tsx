import { useEffect, useState } from 'preact/hooks';
import { useApp } from '../app';
import { getActive, listRuns, listSessions, saveActive, uid } from '../db/repo';
import { today, fmtDate } from '../logic/clock';
import { buildCooldown, buildSession, type PlayerState } from '../logic/player';
import { sessionPlan } from '../logic/prescription';
import { nextSession, weekStats, type WeekStats } from '../logic/stats';
import { daysUntilStart, isoDay, weekContext, weekStart } from '../logic/week';
import { applyUpdate, onUpdateReady } from '../platform/pwa';
import { unlock } from '../platform/sound';
import type { SessionKey } from '../programTypes';
import { go } from '../router';
import { t } from '../strings';

export function Today() {
  const app = useApp();
  const now = today();
  const ctx = weekContext(now);
  const [stats, setStats] = useState<WeekStats | null>(null);
  const [active, setActive] = useState<PlayerState | null | undefined>(undefined);
  const [update, setUpdate] = useState(false);
  useEffect(() => onUpdateReady(setUpdate), []);

  useEffect(() => {
    void (async () => {
      const [sessions, runs, act] = await Promise.all([listSessions(app.profileId), listRuns(app.profileId), getActive(app.profileId)]);
      setStats(weekStats(ctx.calendarWeek, sessions, runs));
      setActive(act ?? null);
    })();
  }, [app.profileId]);

  if (!stats || active === undefined) return <main class="screen" />;
  const plan = ctx.plan;
  const suggested = nextSession(ctx.week, stats.strengthDone);
  const profile = app.profiles.find((p) => p.id === app.profileId);

  async function start(kind: 'session' | 'cooldown', key?: SessionKey) {
    unlock();
    const o = {
      id: uid(), profileId: app.profileId, week: ctx.week, practice: ctx.practice, day: isoDay(now),
      restDefault: app.settings.restDefault, restCore: app.settings.restCore, now: Date.now(),
    };
    const s = kind === 'session' && key ? buildSession(key, o) : buildCooldown(o);
    await saveActive(s);
    go('/play');
  }

  const ws = weekStart(Math.max(ctx.calendarWeek, 1));
  const we = new Date(ws.getFullYear(), ws.getMonth(), ws.getDate() + 6);
  const allDone = plan.strength.length > 0 && plan.strength.every((k) => stats.strengthDone.includes(k));

  return (
    <main class="screen">
      <div class="row spread" style="margin-bottom:8px">
        <span class="muted small">{fmtDate(now, { weekday: 'long', day: 'numeric', month: 'long' })}</span>
        <a class="chip" href="#/settings" aria-label={t.today.profile}>{profile?.name}</a>
      </div>

      {update && !active && (
        <button class="small" style="width:100%;margin-bottom:12px" onClick={() => applyUpdate()}>{t.today.update}</button>
      )}
      <section class="week-head card">
        <div class="phase">{plan.phase}</div>
        <h1>{ctx.practice ? t.today.practiceTitle : t.today.week(ctx.week)}</h1>
        {!ctx.practice && <p class="muted small">{fmtDate(ws, { day: 'numeric', month: 'short' })} – {fmtDate(we, { day: 'numeric', month: 'short' })}</p>}
        <p><strong>{plan.focus}</strong></p>
        {ctx.practice && <p class="note">{t.today.practice(daysUntilStart(now))}</p>}
        {plan.note && !ctx.practice && <p class="note">{plan.note}</p>}
      </section>

      {plan.strength.length > 0 && (
        <section class="card">
          <div class="row spread"><h2>{t.today.strength}</h2><strong>{stats.strengthDone.filter((k) => plan.strength.includes(k)).length} / {stats.strengthTarget}</strong></div>
          <div class="progress-dots">
            {plan.strength.map((k) => <span class={`dot ${stats.strengthDone.includes(k) ? 'done' : ''}`}>{k}</span>)}
          </div>
        </section>
      )}
      {plan.runs.length > 0 && (
        <section class="card">
          <div class="row spread"><h2>{t.today.runs}</h2><strong>{stats.runsDone} / {stats.runsTarget}</strong></div>
          <p class="muted">{t.today.runTarget(plan.runLabel)}</p>
          <div class="progress-dots">
            {plan.runs.map((m, i) => <span class={`dot ${i < stats.runsDone ? 'done' : ''}`}>{m}</span>)}
          </div>
        </section>
      )}

      <div class="stack" style="margin-top:16px">
        {active ? (
          <button class="primary" onClick={() => { unlock(); go('/play'); }}>
            {active.kind === 'session' ? t.today.resume(active.sessionKey!) : t.today.resumeCooldown}
          </button>
        ) : plan.cooldownOnly || !suggested ? (
          <button class="primary" onClick={() => start('cooldown')}>{t.today.startCooldown}</button>
        ) : (
          <>
            <button class="primary" onClick={() => start('session', suggested)}>
              {t.today.start(suggested)}
              <span style="font-weight:500;font-size:1rem">· {sessionPlan(suggested).name}</span>
            </button>
            {allDone && <p class="muted small center">{t.today.allDone}</p>}
            <div class="row wrap" style="justify-content:center">
              <span class="muted small">{t.today.other}:</span>
              {plan.strength.filter((k) => k !== suggested).map((k) => (
                <button class="small" onClick={() => start('session', k)}>{t.today.sessionName(k, sessionPlan(k).name)}</button>
              ))}
            </div>
          </>
        )}
        {!active && (
          <div class="btn-row">
            {plan.runs.length > 0 && <button onClick={() => go('/run')}>{t.today.logRun}</button>}
            {!plan.cooldownOnly && <button onClick={() => start('cooldown')}>{t.today.cooldownOnly}</button>}
          </div>
        )}
      </div>
    </main>
  );
}
