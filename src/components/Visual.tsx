import { Figure } from '../pose/Figure';
import { moves } from '../pose/moves';

interface Props { move: string; label: string; compact?: boolean; still?: boolean; captions?: boolean }

/** Animated stick-figure illustration of a move (falls back to the name if no pose data). */
export function Visual({ move, label, compact, still, captions }: Props) {
  const m = moves[move];
  if (!m) return <div class={`visual placeholder ${compact ? 'compact' : ''}`}>{label}</div>;
  return (
    <div class={`visual ${compact ? 'compact' : ''}`}>
      <Figure move={m} still={still} label={label} captions={captions} />
    </div>
  );
}
