import { useEffect, useState } from 'preact/hooks';
import { useApp } from '../app';
import { Scale } from '../components/Scale';
import { listRuns, saveRun, uid } from '../db/repo';
import { today } from '../logic/clock';
import { PAIN_LIMIT } from '../logic/player';
import { isoDay, parseDay, weekContext, weekNumber } from '../logic/week';
import { go } from '../router';
import { t } from '../strings';

const R = t.run;

export function LogRun() {
  const app = useApp();
  const now = today();
  const ctx = weekContext(now);
  const [date, setDate] = useState(isoDay(now));
  const [minutes, setMinutes] = useState('');
  const [km, setKm] = useState('');
  const [rpe, setRpe] = useState<number | undefined>(undefined);
  const [knee, setKnee] = useState(0);
  const [note, setNote] = useState('');

  // Suggest the planned length of the next run this week.
  useEffect(() => {
    void listRuns(app.profileId).then((runs) => {
      const done = runs.filter((r) => weekNumber(parseDay(r.date)) === ctx.calendarWeek).length;
      const planned = ctx.plan.runs[Math.min(done, ctx.plan.runs.length - 1)];
      if (planned) setMinutes((m) => m || String(planned));
    });
  }, [app.profileId]);

  const mins = Number(minutes);
  const kmNum = km.trim() === '' ? undefined : Number(km.replace(',', '.'));
  const valid = mins > 0 && mins < 600 && /^\d{4}-\d{2}-\d{2}$/.test(date) && (kmNum === undefined || (kmNum >= 0 && kmNum < 200));

  async function save() {
    if (!valid) return;
    await saveRun({ id: uid(), profileId: app.profileId, date, minutes: Math.round(mins), km: kmNum, rpe, kneePain: knee, note: note.trim() || undefined });
    go('/');
  }

  return (
    <main class="screen">
      <a href="#/" class="muted">← {t.common.back}</a>
      <h1 style="margin-top:8px">{R.title}</h1>
      {ctx.plan.runs.length > 0 && <p class="note">{R.target(ctx.plan.runLabel)}</p>}
      <form class="card" onSubmit={(e) => { e.preventDefault(); void save(); }}>
        <label class="field"><span>{R.date}</span>
          <input type="date" value={date} onInput={(e) => setDate((e.target as HTMLInputElement).value)} required /></label>
        <div class="row">
          <label class="field grow"><span>{R.minutes}</span>
            <input type="number" inputMode="numeric" min={1} max={600} value={minutes} onInput={(e) => setMinutes((e.target as HTMLInputElement).value)} required /></label>
          <label class="field grow"><span>{R.km}</span>
            <input type="text" inputMode="decimal" placeholder="0.0" value={km} onInput={(e) => setKm((e.target as HTMLInputElement).value)} /></label>
        </div>
        <div class="field"><span><strong>{R.rpe}</strong></span><Scale from={1} to={10} value={rpe} onChange={setRpe} label={R.rpe} /></div>
        <div class="field"><span><strong>{R.knee}</strong></span><Scale from={0} to={10} value={knee} onChange={setKnee} pain label={R.knee} /></div>
        {knee > PAIN_LIMIT && <p class="warning" role="alert">{t.player.painWarning}</p>}
        <label class="field"><span>{R.note}</span>
          <input value={note} onInput={(e) => setNote((e.target as HTMLInputElement).value)} /></label>
        <button class="primary" type="submit" disabled={!valid}>{R.save}</button>
      </form>
    </main>
  );
}
