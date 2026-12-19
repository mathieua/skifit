import { describe, expect, it } from 'vitest';
import { program } from '../src/program';
import { moves } from '../src/pose/moves';
import { duration, fk, ghostFrame, phaseAt, poseAt, lerpPose } from '../src/pose/skeleton';

const used = new Set<string>();
for (const e of program.exercises) [e.move, e.easier.move, e.harder.move].forEach((m) => used.add(m));
for (const m of [...program.warmup, ...program.cooldown]) used.add(m.move);

describe('pose system', () => {
  it('every exercise, variant, warm-up move and stretch has an animation', () => {
    const missing = [...used].filter((id) => !moves[id]);
    expect(missing).toEqual([]);
  });
  it('standing pose is upright and about 100 units tall', () => {
    const sk = fk({});
    expect(sk.ankleL[1]).toBeCloseTo(-49, 0);
    expect(sk.head[1]).toBeGreaterThan(40);
    expect(sk.kneeL[0]).toBeCloseTo(0, 5);
  });
  it('tweens joint angles', () => {
    expect(lerpPose({ kneeL: 0 }, { kneeL: 90, hipL: 40 }, 0.5)).toEqual({ kneeL: 45, hipL: 20 });
  });
  it('every move loops, stays on screen and never sinks under the floor', () => {
    const bad: string[] = [];
    for (const [id, m] of Object.entries(moves)) {
      const d = duration(m);
      if (!(d > 0)) bad.push(`${id}: duration`);
      for (let i = 0; i <= 40; i++) {
        const f = poseAt(m, (d * i) / 40);
        for (const [j, [x, y]] of Object.entries(f.pts)) {
          if (!Number.isFinite(x) || !Number.isFinite(y)) bad.push(`${id} ${j} NaN`);
          else if (x < -80 || x > 80 || y < -1.5 || y > 134) bad.push(`${id} ${j} ${x.toFixed(0)},${y.toFixed(0)}`);
        }
      }
    }
    expect([...new Set(bad.map((b) => b.replace(/ -?\d+,-?\d+$/, '')))]).toEqual([]);
  });
  it('the pinned foot stays put while the body moves (no sliding)', () => {
    const m = moves['tempo-squat'];
    const a = poseAt(m, 0.2).pts.ankleL, b = poseAt(m, 2.5).pts.ankleL;
    expect(a[0]).toBeCloseTo(b[0], 5);
    const top = poseAt(m, 0.2).pts.hip[1], mid = poseAt(m, 2.5).pts.hip[1];
    expect(mid).toBeLessThan(top);
  });
  it('every exercise animation has step captions', () => {
    const ids = program.exercises.flatMap((e) => [e.move, e.easier.move, e.harder.move]);
    const bare = ids.filter((id) => moves[id].frames.some((f) => !f.say));
    expect(bare).toEqual([]);
  });
  it('the caption follows the pose being moved into', () => {
    const m = moves['glute-bridge']; // down: hold 0.4; up: dur 1 + hold 2; back down: dur 1.5
    expect(phaseAt(m, 0.2)).toBe(0);
    expect(phaseAt(m, 0.6)).toBe(1);
    expect(phaseAt(m, 3.3)).toBe(1);
    expect(phaseAt(m, 3.5)).toBe(0);
    expect(phaseAt(m, duration(m) + 0.6)).toBe(1);
  });
  it('the ghost shows the other end of a two-pose move', () => {
    expect(ghostFrame(moves['glute-bridge'])).toBe(0);
    expect(ghostFrame(moves['skater'])).toBe(null);
  });
});
