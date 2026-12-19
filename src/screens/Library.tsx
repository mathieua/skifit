import { Visual } from '../components/Visual';
import { program } from '../program';
import type { ExerciseInfo, TimedMove, Variant } from '../programTypes';
import { t } from '../strings';

const L = t.library;

function sessionsOf(id: string): string {
  return program.sessions.filter((s) => s.exercises.some((e) => e.exercise === id)).map((s) => s.key).join(', ');
}

export function Library({ id }: { id?: string }) {
  if (id) {
    const ex = program.exercises.find((e) => e.id === id);
    if (ex) return <ExerciseDetail ex={ex} />;
    const tm = [...program.warmup, ...program.cooldown].find((m) => m.id === id);
    if (tm) return <TimedDetail m={tm} />;
  }
  return (
    <main class="screen">
      <h1>{L.title}</h1>
      <section class="card">
        <h2>{L.strength}</h2>
        <ul class="list">
          {program.exercises.map((e) => (
            <li><a class="item" href={`#/library/${e.id}`}>
              <div class="thumb"><Visual move={e.move} label={e.name} still /></div>
              <div><strong>{e.name}</strong><div class="muted small">{e.goal} · {sessionsOf(e.id)}</div></div>
            </a></li>
          ))}
        </ul>
      </section>
      {([[L.warmup, program.warmup], [L.cooldown, program.cooldown]] as const).map(([title, list]) => (
        <section class="card">
          <h2>{title}</h2>
          <ul class="list">
            {list.map((m) => (
              <li><a class="item" href={`#/library/${m.id}`}>
                <div class="thumb"><Visual move={m.move} label={m.name} still /></div>
                <div><strong>{m.name}</strong><div class="muted small">{m.cue}</div></div>
              </a></li>
            ))}
          </ul>
        </section>
      ))}
    </main>
  );
}

function VariantCard({ title, v }: { title: string; v: Variant }) {
  return (
    <div class="card">
      <h3>{title}: {v.name} {v.fromWeek && <span class="chip">{L.variantFrom(v.fromWeek)}</span>}</h3>
      <Visual move={v.move} label={v.name} compact />
      <p style="margin-top:8px">{v.how}</p>
    </div>
  );
}

function ExerciseDetail({ ex }: { ex: ExerciseInfo }) {
  const cues = program.sessions.flatMap((s) => s.exercises.filter((e) => e.exercise === ex.id).map((e) => e.cue));
  return (
    <main class="screen">
      <a href="#/library" class="muted">← {t.common.back}</a>
      <h1 style="margin-top:8px">{ex.name}</h1>
      <Visual move={ex.move} label={ex.name} />
      <div class="card" style="margin-top:12px">
        <p><strong>{t.player.goal}:</strong> {ex.goal}</p>
        <ol class="steps">{ex.how.map((h) => <li>{h}</li>)}</ol>
      </div>
      <dl class="notes card">
        {cues[0] && <><dt>{t.player.cue}</dt><dd><strong>{cues[0]}</strong></dd></>}
        <dt>{t.player.knee}</dt><dd>{ex.knee}</dd>
        <dt>{t.player.elbow}</dt><dd>{ex.elbow}</dd>
      </dl>
      <VariantCard title={t.player.easier} v={ex.easier} />
      <VariantCard title={t.player.harder} v={ex.harder} />
    </main>
  );
}

function TimedDetail({ m }: { m: TimedMove }) {
  return (
    <main class="screen">
      <a href="#/library" class="muted">← {t.common.back}</a>
      <h1 style="margin-top:8px">{m.name}</h1>
      <Visual move={m.move} label={m.name} />
      <div class="card" style="margin-top:12px">
        <p><strong>{m.cue}</strong></p>
        <ol class="steps">{m.how.map((h) => <li>{h}</li>)}</ol>
        <p class="muted">{t.player.holdFor(m.seconds)}{m.bothSides ? `, ${L.perSide}` : ''}</p>
      </div>
    </main>
  );
}
