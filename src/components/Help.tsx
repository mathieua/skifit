// The "?" button and the help sheet it opens: big animation with step captions, the steps,
// where to feel it, mistakes to avoid, and the knee/elbow notes.
import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { program } from '../program';
import type { ExerciseInfo, TimedMove, Variant } from '../programTypes';
import { t } from '../strings';
import { Visual } from './Visual';

const H = t.help;

/** Exercise details shared by the help sheet and the library. */
export function ExerciseNotes({ info, variant, cue }: { info: ExerciseInfo; variant?: Variant | null; cue?: string }) {
  return (
    <>
      {variant && <p class="chip">{H.doing(variant.name)}</p>}
      {variant && <p>{variant.how}</p>}
      <p><strong>{t.player.goal}:</strong> {info.goal}</p>
      <ol class="steps">{info.how.map((h) => <li>{h}</li>)}</ol>
      <dl class="notes">
        {cue && <><dt>{t.player.cue}</dt><dd><strong>{cue}</strong></dd></>}
        <dt>{H.feel}</dt><dd>{info.feel}</dd>
        <dt>{H.avoid}</dt><dd><ul class="avoid">{info.avoid.map((a) => <li>{a}</li>)}</ul></dd>
        <dt>{t.player.knee}</dt><dd>{info.knee}</dd>
        <dt>{t.player.elbow}</dt><dd>{info.elbow}</dd>
      </dl>
      <p class="muted small">{H.pain}</p>
    </>
  );
}

export function TimedNotes({ m }: { m: TimedMove }) {
  const stretch = program.cooldown.includes(m);
  return (
    <>
      <p><strong>{m.cue}</strong></p>
      <ol class="steps">{m.how.map((h) => <li>{h}</li>)}</ol>
      {m.feel && <dl class="notes"><dt>{H.feel}</dt><dd>{m.feel}</dd></dl>}
      <p class="muted small">{t.player.holdFor(m.seconds)}{m.bothSides ? `, ${t.library.perSide}` : ''}{stretch ? ` · ${H.stretch}` : ''}</p>
    </>
  );
}

interface SheetProps { title: string; move: string; children: ComponentChildren }

/** "?" button that opens a modal sheet (native <dialog>: Escape and the close button close it). */
export function HelpButton({ title, move, children }: SheetProps) {
  const [open, setOpen] = useState(false);
  const dlg = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = dlg.current;
    if (!d) return;
    if (open && !d.open) {
      if (typeof d.showModal === 'function') d.showModal();
      else d.setAttribute('open', '');
    }
  }, [open]);
  const close = () => { dlg.current?.close?.(); setOpen(false); };
  return (
    <>
      <button type="button" class="help-btn" aria-label={H.open(title)} aria-haspopup="dialog" onClick={() => setOpen(true)}>?</button>
      {open && (
        <dialog ref={dlg} class="sheet" aria-label={title} onClose={() => setOpen(false)}
          onClick={(e) => { if (e.target === dlg.current) close(); }}>
          <div class="sheet-body">
            <div class="row spread">
              <h2>{title}</h2>
              <button type="button" class="small" onClick={close}>{H.close}</button>
            </div>
            <Visual move={move} label={title} captions />
            {children}
          </div>
        </dialog>
      )}
    </>
  );
}
