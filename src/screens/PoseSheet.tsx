// Developer aid (#/poses): every move's key poses side by side, then the animation.
import { Figure } from '../pose/Figure';
import { moves } from '../pose/moves';

export function PoseSheet() {
  const only = new URLSearchParams(location.search).get('only')?.split(',');
  const list = Object.entries(moves).filter(([id]) => !only || only.includes(id));
  return (
    <main class="screen">
      <div class="pose-sheet">
        {list.map(([id, m]) => (
          <>
            <h3>{id}</h3>
            {m.frames.slice(0, 2).map((f) => (
              <div class="visual"><Figure move={{ ...m, frames: [f] }} still /></div>
            ))}
            <div class="visual"><Figure move={m} /></div>
          </>
        ))}
      </div>
    </main>
  );
}
