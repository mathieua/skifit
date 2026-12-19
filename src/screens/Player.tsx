import { useEffect, useRef, useState } from 'preact/hooks';
import { useApp } from '../app';
import { Scale } from '../components/Scale';
import { Visual } from '../components/Visual';
import { ExerciseNotes, HelpButton, TimedNotes } from '../components/Help';
import { finishSession, getActive, saveActive } from '../db/repo';
import { fmtClock, fmtDuration } from '../logic/clock';
import {
  activeMs, currentStep, painFlags, PAIN_LIMIT, reduce, rehydrate, setsDone, setsTotal, timeLeft,
  type Action, type PlayerState, type Side, type Step, type VariantKind,
} from '../logic/player';
import { exerciseInfo, variantFor } from '../logic/prescription';
import { beepCount, beepEnd, beepGo, unlock, vibrate } from '../platform/sound';
import { keepAwake, wakeLockSupported } from '../platform/wakeLock';
import { program } from '../program';
import type { PerSide } from '../programTypes';
import { go } from '../router';
import { t } from '../strings';

const P = t.player;

export function Player() {
  const app = useApp();
  const [s, setS] = useState<PlayerState | null>(null);
  const [now, setNow] = useState(Date.now());
  const [restored, setRestored] = useState(false);
  const [flash, setFlash] = useState(false);
  const ref = useRef<PlayerState | null>(null);
  const lastSave = useRef(0);
  const lastCount = useRef<number | null>(null);
  const finished = useRef(false);

  // Load (and restore after a reload).
  useEffect(() => {
    void (async () => {
      const saved = await getActive(app.profileId);
      if (!saved) return go('/');
      const n = Date.now();
      let st = saved;
      if (n - saved.updatedAt > 5000 && currentStep(saved).t !== 'summary') {
        st = rehydrate(saved, n);
        setRestored(true);
      }
      ref.current = st;
      setS(st);
    })();
    void keepAwake(true);
    return () => void keepAwake(false);
  }, [app.profileId]);

  function persist(st: PlayerState, force: boolean) {
    const n = Date.now();
    if (force || n - lastSave.current > 5000) {
      lastSave.current = n;
      void saveActive(st);
    }
  }

  function dispatch(a: Action) {
    const cur = ref.current;
    if (!cur) return;
    const n = Date.now();
    const { s: next, fx } = reduce(cur, a, n);
    for (const f of fx) {
      if (f === 'go') beepGo();
      if (f === 'end') {
        beepEnd();
        vibrate();
        setFlash(true);
        setTimeout(() => setFlash(false), 900);
      }
    }
    const changed = next.i !== cur.i || next.timer?.phase !== cur.timer?.phase || next.paused !== cur.paused;
    ref.current = next;
    setS(next);
    setNow(n);
    persist(next, a.type !== 'tick' || changed);
    if (a.type !== 'tick') setRestored(false);
  }

  // Clock: tick while a timer runs; also when the app comes back to the front.
  useEffect(() => {
    const id = setInterval(() => {
      const cur = ref.current;
      if (cur?.timer && !cur.paused) dispatch({ type: 'tick' });
    }, 200);
    const vis = () => {
      if (document.visibilityState === 'visible') dispatch({ type: 'tick' });
      else if (ref.current) void saveActive(ref.current);
    };
    document.addEventListener('visibilitychange', vis);
    window.addEventListener('pagehide', vis);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', vis); window.removeEventListener('pagehide', vis); };
  }, []);

  // 3-2-1 beeps during the lead-in and at the end of a rest.
  const left = s ? timeLeft(s, now) : null;
  useEffect(() => {
    if (!s || left === null || s.paused) { lastCount.current = null; return; }
    const step = currentStep(s);
    const counting = s.timer?.phase === 'lead' || (step.t === 'rest' && s.timer?.phase === 'run');
    if (counting && left >= 1 && left <= 3 && lastCount.current !== left) beepCount();
    lastCount.current = left;
  }, [left, s?.timer?.phase, s?.paused]);

  // Save the finished session once.
  useEffect(() => {
    if (s && currentStep(s).t === 'summary' && !finished.current) {
      finished.current = true;
      void finishSession(s);
      void keepAwake(false);
    }
  }, [s]);

  if (!s) return <main class="screen player" />;
  const step = currentStep(s);
  const total = s.steps.length - 1;

  function endEarly() {
    if (confirm(P.endConfirm)) dispatch({ type: 'end' });
  }

  return (
    <main class="screen player">
      {flash && <div class="flash go" />}
      {step.t !== 'summary' && (
        <>
          <div class="p-top">
            <span class="label">{sectionLabel(s, step)}</span>
            <button class="small" onClick={() => dispatch({ type: s.paused ? 'resume' : 'pause' })}>{s.paused ? P.resume : P.pause}</button>
            <button class="small warn" onClick={endEarly}>{P.end}</button>
          </div>
          <div class="bar"><div style={{ width: `${(s.i / total) * 100}%` }} /></div>
        </>
      )}
      {restored && <p class="note">{P.resumed}</p>}
      {!wakeLockSupported() && step.t !== 'summary' && s.i === 0 && <p class="muted small">{P.noWakeLock}</p>}
      <StepView s={s} step={step} left={left} dispatch={dispatch} week={s.week} />
    </main>
  );
}

function sectionLabel(s: PlayerState, step: Step): string {
  if (step.t === 'timed') return step.section === 'warmup' ? P.warmup : P.cooldown;
  if ('ex' in step) return P.exercise(step.ex + 1, s.exercises.length);
  return '';
}

interface ViewProps { s: PlayerState; step: Step; left: number | null; dispatch(a: Action): void; week: number }

function StepView(p: ViewProps) {
  switch (p.step.t) {
    case 'timed': return <TimedView {...p} step={p.step} />;
    case 'intro': return <IntroView {...p} step={p.step} />;
    case 'set': return <SetView {...p} step={p.step} />;
    case 'rest': return <RestView {...p} step={p.step} />;
    case 'check': return <CheckView {...p} step={p.step} />;
    case 'summary': return <SummaryView s={p.s} />;
  }
}

function exName(s: PlayerState, ex: number) {
  const e = s.exercises[ex];
  const info = exerciseInfo(e.exerciseId);
  const variant = e.variant === 'base' ? null : info[e.variant];
  return { info, variant, move: variant?.move ?? info.move, name: info.name };
}

const sideText = (side: Side | undefined, per: PerSide | null | undefined) =>
  side ? (per ? t.common.sideLabel(side, per) : side === 'L' ? t.common.left : t.common.right) : null;

function TimerBlock({ s, left, label }: { s: PlayerState; left: number | null; label?: string }) {
  const lead = s.timer?.phase === 'lead';
  return (
    <div aria-live="polite">
      <div class={`timer ${lead ? 'lead' : ''}`}>{left === null ? '' : fmtClock(left)}</div>
      <div class="timer-sub">{s.paused ? P.paused : lead ? label ?? P.getReady : ''}</div>
    </div>
  );
}

/** Main button for a timed step: Start → Pause ⇄ Resume. */
function TimerButton({ s, dispatch, startLabel }: { s: PlayerState; dispatch(a: Action): void; startLabel: string }) {
  if (s.paused) return <button class="primary" onClick={() => { unlock(); dispatch({ type: 'resume' }); }}>{P.resume}</button>;
  if (!s.timer) return <button class="primary" onClick={() => { unlock(); dispatch({ type: 'start' }); }}>{startLabel}</button>;
  return <button class="primary" onClick={() => dispatch({ type: 'pause' })}>{P.pause}</button>;
}

function TimedView({ s, step, left, dispatch }: ViewProps & { step: Extract<Step, { t: 'timed' }> }) {
  const m = (step.section === 'warmup' ? program.warmup : program.cooldown)[step.move];
  const first = s.steps.findIndex((x) => x.t === 'timed' && x.section === step.section) === s.i;
  const start = first ? (step.section === 'warmup' ? P.startWarmup : P.startCooldown) : P.start;
  const side = sideText(step.side, null);
  return (
    <>
      <div class="p-body">
        <Visual move={m.move} label={m.name} compact captions />
        <div class="name-row"><div class="big-name">{m.name}</div><HelpButton title={m.name} move={m.move}><TimedNotes m={m} /></HelpButton></div>
        {side && <div class="side-label">{side}</div>}
        <p><strong>{m.cue}</strong> <span class="muted">· {P.holdFor(m.seconds)}</span></p>
        {s.timer ? <TimerBlock s={s} left={left} label={step.side === 'R' ? P.switchSides : undefined} /> : (
          <ol class="steps muted">{m.how.map((h) => <li>{h}</li>)}</ol>
        )}
      </div>
      <div class="p-actions">
        <TimerButton s={s} dispatch={dispatch} startLabel={start} />
        <button class="ghost" onClick={() => dispatch({ type: 'next' })}>{P.skip}</button>
      </div>
    </>
  );
}

function targetText(s: PlayerState, ex: number) {
  const tg = s.exercises[ex].target;
  return `${tg.sets} × ${P.target(tg.reps, tg.seconds, tg.side)}${tg.extra ? ` · ${tg.extra}` : ''}`;
}

function IntroView({ s, step, dispatch, week }: ViewProps & { step: Extract<Step, { t: 'intro' }> }) {
  const { info, move, variant } = exName(s, step.ex);
  const cur = s.exercises[step.ex].variant;
  const pick = (v: VariantKind) => dispatch({ type: 'variant', ex: step.ex, variant: cur === v ? 'base' : v });
  const easier = variantFor(info, 'easier', week);
  const harder = variantFor(info, 'harder', week);
  return (
    <>
      <div class="p-body">
        <Visual move={move} label={info.name} captions />
        <div class="name-row"><div class="big-name">{info.name}</div><HelpButton title={info.name} move={move}><ExerciseNotes info={info} variant={variant} cue={s.exercises[step.ex].target.cue} /></HelpButton></div>
        <div class="target">{targetText(s, step.ex)}</div>
        {variant && <span class="chip">{P.usingVariant(variant.name)}</span>}
        <div class="btn-row">
          {easier && <button class={cur === 'easier' ? 'on' : ''} aria-pressed={cur === 'easier'} onClick={() => pick('easier')}>{P.easier}</button>}
          {harder && <button class={cur === 'harder' ? 'on' : ''} aria-pressed={cur === 'harder'} onClick={() => pick('harder')}>{P.harder}</button>}
        </div>
        {variant && <p class="muted">{variant.how}</p>}
        <div class="card">
          <p><strong>{P.goal}:</strong> {info.goal}</p>
          <ol class="steps">{info.how.map((h) => <li>{h}</li>)}</ol>
        </div>
        <dl class="notes">
          <dt>{P.cue}</dt><dd><strong>{s.exercises[step.ex].target.cue}</strong></dd>
          <dt>{t.help.feel}</dt><dd>{info.feel}</dd>
          <dt>{P.knee}</dt><dd>{info.knee}</dd>
          <dt>{P.elbow}</dt><dd>{info.elbow}</dd>
        </dl>
      </div>
      <div class="p-actions">
        <button class="primary" onClick={() => { unlock(); dispatch({ type: 'next' }); }}>{P.begin}</button>
        <button class="ghost" onClick={() => dispatch({ type: 'skipExercise', ex: step.ex })}>{P.skipExercise}</button>
      </div>
    </>
  );
}

function SetView({ s, step, left, dispatch }: ViewProps & { step: Extract<Step, { t: 'set' }> }) {
  const { info, move, variant } = exName(s, step.ex);
  const tg = s.exercises[step.ex].target;
  const prev = s.exercises[step.ex].sets.filter((x) => x.side === step.side).at(-1)?.reps;
  const [reps, setReps] = useState(prev ?? step.reps ?? 0);
  useEffect(() => setReps(prev ?? step.reps ?? 0), [s.i]);
  const side = sideText(step.side, tg.side);
  return (
    <>
      <div class="p-body">
        <Visual move={move} label={info.name} compact captions />
        <div class="name-row"><div class="big-name">{info.name}</div><HelpButton title={info.name} move={move}><ExerciseNotes info={info} variant={variant} cue={tg.cue} /></HelpButton></div>
        {variant && <span class="chip">{P.usingVariant(variant.name)}</span>}
        <div class="target">{P.setOf(step.set, step.sets)} · {P.target(step.reps, step.seconds, tg.side)}</div>
        {side && <div class="side-label">{side}</div>}
        <p class="muted">{tg.cue}</p>
        {step.kind === 'reps' ? (
          <div class="counter">
            <button aria-label="−1" onClick={() => setReps(Math.max(0, reps - 1))}>−</button>
            <span class="value" aria-live="polite">{reps}</span>
            <button aria-label="+1" onClick={() => setReps(reps + 1)}>+</button>
          </div>
        ) : s.timer ? <TimerBlock s={s} left={left} label={step.side === 'R' ? P.switchSides : undefined} /> : (
          <div class="timer">{fmtClock(step.seconds ?? 0)}</div>
        )}
      </div>
      <div class="p-actions">
        {step.kind === 'reps' ? (
          s.paused ? <button class="primary" onClick={() => dispatch({ type: 'resume' })}>{P.resume}</button>
            : <button class="primary" onClick={() => dispatch({ type: 'setDone', reps })}>{P.setDone}</button>
        ) : <TimerButton s={s} dispatch={dispatch} startLabel={P.start} />}
        <button class="ghost" onClick={() => dispatch({ type: 'skipExercise', ex: step.ex })}>{P.skipExercise}</button>
      </div>
    </>
  );
}

function describeStep(s: PlayerState, st: Step | undefined): string {
  if (!st) return '';
  if (st.t === 'set') {
    const tg = s.exercises[st.ex].target;
    const side = sideText(st.side, tg.side);
    return `${P.setOf(st.set, st.sets)}${side ? ` · ${side}` : ''}`;
  }
  return '';
}

function RestView({ s, step, left, dispatch }: ViewProps & { step: Extract<Step, { t: 'rest' }> }) {
  const { info, move, variant } = exName(s, step.ex);
  return (
    <>
      <div class="p-body" style="justify-content:center">
        <h1 class="center">{P.rest}</h1>
        <TimerBlock s={s} left={left} />
        <div class="name-row center-row">
          <p class="center muted">{P.nextUp(`${info.name} · ${describeStep(s, s.steps[s.i + 1])}`)}</p>
          <HelpButton title={info.name} move={move}><ExerciseNotes info={info} variant={variant} cue={s.exercises[step.ex].target.cue} /></HelpButton>
        </div>
        <div class="row" style="justify-content:center">
          <button onClick={() => dispatch({ type: 'addRest', seconds: 15 })}>{P.plus15}</button>
        </div>
      </div>
      <div class="p-actions">
        {s.paused ? <button class="primary" onClick={() => dispatch({ type: 'resume' })}>{P.resume}</button>
          : <button class="primary" onClick={() => dispatch({ type: 'next' })}>{P.skip}</button>}
      </div>
    </>
  );
}

function CheckView({ s, step, dispatch }: ViewProps & { step: Extract<Step, { t: 'check' }> }) {
  const { info } = exName(s, step.ex);
  const [rpe, setRpe] = useState<number | undefined>(undefined);
  const [knee, setKnee] = useState(0);
  const [elbow, setElbow] = useState(0);
  const [note, setNote] = useState('');
  const pain = knee > PAIN_LIMIT || elbow > PAIN_LIMIT;
  const nextEx = s.exercises[step.ex + 1] && !s.exercises[step.ex + 1].skipped ? step.ex + 1 : null;
  const submit = () => dispatch({ type: 'check', rpe, knee, elbow, note: note.trim() || undefined });
  return (
    <>
      <div class="p-body">
        <h2>{P.check}: {info.name}</h2>
        <div><strong>{P.effort}</strong><Scale from={1} to={10} value={rpe} onChange={setRpe} label={P.effort} /></div>
        <div><strong>{P.kneePain}</strong><Scale from={0} to={10} value={knee} onChange={setKnee} pain label={P.kneePain} /></div>
        <div><strong>{P.elbowPain}</strong><Scale from={0} to={10} value={elbow} onChange={setElbow} pain label={P.elbowPain} /></div>
        {pain && (
          <div class="warning" role="alert">
            <p><strong>{P.painWarning}</strong></p>
            <div class="stack">
              {nextEx !== null && <button onClick={() => { dispatch({ type: 'variant', ex: nextEx, variant: 'easier' }); submit(); }}>{P.easierNext}</button>}
              {nextEx !== null && <button onClick={() => { dispatch({ type: 'skipExercise', ex: nextEx }); submit(); }}>{P.skipNext}</button>}
              <button class="warn" onClick={() => { submit(); dispatch({ type: 'end' }); }}>{P.endSession}</button>
            </div>
          </div>
        )}
        <label class="field"><span>{P.note}</span><input value={note} onInput={(e) => setNote((e.target as HTMLInputElement).value)} /></label>
      </div>
      <div class="p-actions">
        <button class="primary" onClick={submit}>{P.continue}</button>
      </div>
    </>
  );
}

function SummaryView({ s }: { s: PlayerState }) {
  const flags = painFlags(s);
  return (
    <>
      <div class="p-body">
        <h1>{s.status === 'done' ? P.summary : P.summaryPartial}</h1>
        <div class="card">
          <dl class="notes">
            <dt>{P.time}</dt><dd>{fmtDuration(activeMs(s, s.endedAt ?? s.updatedAt))}</dd>
            {s.kind === 'session' && <><dt>{P.sets}</dt><dd>{setsDone(s)} / {setsTotal(s)}</dd></>}
            <dt>{P.stretchesDone}</dt><dd>{s.cooldownDone}</dd>
            {s.kind === 'session' && <><dt>{P.painFlags}</dt><dd>{flags.length === 0 ? P.none : flags.map((f) => (
              <div>{exerciseInfo(f.exerciseId).name}: {P.knee} {f.knee ?? 0}, {P.elbow} {f.elbow ?? 0}</div>
            ))}</dd></>}
          </dl>
        </div>
      </div>
      <div class="p-actions">
        <button class="primary" onClick={() => go('/')}>{P.done}</button>
      </div>
    </>
  );
}
