// Exercise illustration. Milestone 1: text placeholder (replaced by the SVG pose animation).
interface Props { move: string; label: string; compact?: boolean }

export function Visual({ label, compact }: Props) {
  return <div class={`visual placeholder ${compact ? 'compact' : ''}`}>{label}</div>;
}
