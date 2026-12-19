import { PAIN_LIMIT } from '../logic/player';

interface Props { from: number; to: number; value?: number; onChange(v: number): void; pain?: boolean; label: string }

/** Row of number buttons (RPE 1–10, pain 0–10). */
export function Scale({ from, to, value, onChange, pain, label }: Props) {
  const nums = Array.from({ length: to - from + 1 }, (_, i) => from + i);
  return (
    <div role="radiogroup" aria-label={label} class="scale">
      {nums.map((n) => (
        <button type="button" role="radio" aria-checked={value === n}
          class={`${value === n ? 'on' : ''} ${pain && n > PAIN_LIMIT ? 'hi' : ''}`} onClick={() => onChange(n)}>{n}</button>
      ))}
    </div>
  );
}
