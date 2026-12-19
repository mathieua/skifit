import { useEffect, useMemo, useRef } from 'preact/hooks';
import { duration, placeFrame, poseAt, type Joint, type Move, type Placed, type Pt, type PropShape } from './skeleton';

// World units, y up; floor at y = 0. Each move gets a frame that fits its whole loop and
// props (at least MIN_W × MIN_H, so small moves are not blown up).
const MIN_W = 124, MIN_H = 72, PAD = 7;

function propBounds(p: PropShape): [number, number, number, number] | null {
  switch (p.k) {
    case 'wall': return [p.x - 2, 0, p.x + 2, 0];
    case 'box': return [p.x, 0, p.x + p.w, p.h];
    case 'table': return [p.x, 0, p.x + p.w, p.h];
    case 'chair': return [p.x, 0, p.x + (p.w ?? 20), 0];
    case 'post': return [p.x, 0, p.x, 0];
    case 'cushion': case 'mat': return [p.x, 0, p.x + p.w, 0];
    default: return null;
  }
}

export function viewBoxFor(move: Move): { x: number; y: number; w: number; h: number } {
  let x0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const d = duration(move);
  for (let i = 0; i < 32; i++) {
    const f = poseAt(move, (d * i) / 32);
    for (const [x, y] of Object.values(f.pts)) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
    y1 = Math.max(y1, f.pts.head[1] + f.headR);
  }
  for (const p of move.props ?? []) {
    const b = propBounds(p);
    if (b) { x0 = Math.min(x0, b[0]); x1 = Math.max(x1, b[2]); y1 = Math.max(y1, b[3]); }
  }
  let w = x1 - x0 + 2 * PAD, h = y1 + PAD + 4;
  if (w < MIN_W) { x0 -= (MIN_W - w) / 2; w = MIN_W; }
  // Keep a pleasant shape: not wider than 2:1, not taller than 1:1.4.
  if (h < Math.max(MIN_H, w / 2)) h = Math.max(MIN_H, w / 2);
  if (h > w * 1.4) { x0 -= (h / 1.4 - w) / 2; w = h / 1.4; }
  return { x: x0 - PAD, y: -(h - 4), w, h };
}
const sy = (y: number) => -y;
const P = (p: Pt) => `${p[0].toFixed(1)},${sy(p[1]).toFixed(1)}`;
const line = (...pts: Pt[]) => `M${pts.map(P).join('L')}`;

function bodyPaths(f: Placed, front: boolean) {
  const j = f.pts;
  const leg = (s: 'L' | 'R') => line(j[`hip${s}`], j[`knee${s}`], j[`ankle${s}`]) + line(j[`heel${s}`], j[`toe${s}`]);
  const arm = (s: 'L' | 'R') => line(j[`sh${s}`], j[`el${s}`], j[`hand${s}`], j[`tip${s}`]);
  const torso = front ? line(j.hipL, j.hipR) + line(j.hip, j.chest, j.neck) + line(j.shL, j.shR) : line(j.hip, j.chest, j.neck) + line(j.chest, j.shL);
  return { legL: leg('L'), legR: leg('R'), armL: arm('L'), armR: arm('R'), torso, head: j.head };
}

const at = (f: Placed, a: Joint | Pt): Pt => (typeof a === 'string' ? f.pts[a] : a);

function propDynamic(p: PropShape, f: Placed): string | null {
  if (p.k === 'band') return line(at(f, p.a), at(f, p.b));
  if (p.k === 'weight') {
    const [x, y] = f.pts[p.at];
    return `M${x - 4},${sy(y)}L${x + 4},${sy(y)}`;
  }
  if (p.k === 'eyesClosed') {
    const [x, y] = f.pts.head;
    return `M${x - 4},${sy(y + 1)}L${x + 4},${sy(y + 1)}`;
  }
  return null;
}

function StaticProp({ p }: { p: PropShape }) {
  switch (p.k) {
    case 'wall': return <rect x={p.x - 2} y={sy(p.h ?? 104)} width={4} height={p.h ?? 104} class="prop" />;
    case 'box': return <rect x={p.x} y={sy(p.h)} width={p.w} height={p.h} rx={1.5} class="prop" />;
    case 'table': return <g class="prop"><rect x={p.x} y={sy(p.h)} width={p.w} height={3} /><rect x={p.x + 2} y={sy(p.h)} width={3} height={p.h} /><rect x={p.x + p.w - 5} y={sy(p.h)} width={3} height={p.h} /></g>;
    case 'chair': {
      const w = p.w ?? 20, h = 22;
      const bx = p.back === 'left' ? p.x : p.x + w - 3;
      return <g class="prop"><rect x={p.x} y={sy(h)} width={w} height={3} /><rect x={p.x + 1} y={sy(h)} width={2.5} height={h} /><rect x={p.x + w - 3.5} y={sy(h)} width={2.5} height={h} /><rect x={bx} y={sy(h + 22)} width={3} height={22} /></g>;
    }
    case 'post': return <rect x={p.x - 1.5} y={sy(p.h)} width={3} height={p.h} class="prop" />;
    case 'cushion': return <ellipse cx={p.x + p.w / 2} cy={sy(2.5)} rx={p.w / 2} ry={2.5} class="prop" />;
    case 'mat': return <rect x={p.x} y={sy(1.2)} width={p.w} height={1.2} class="prop" />;
    default: return null;
  }
}

interface Props {
  move: Move;
  /** Draw a still key pose instead of animating. */
  still?: boolean;
  label?: string;
}

const BACK_PROPS = new Set(['wall', 'box', 'table', 'chair', 'post', 'cushion', 'mat']);

export function Figure({ move, still, label }: Props) {
  const svg = useRef<SVGSVGElement>(null);
  const front = move.view === 'front';
  const reduce = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const keyFrame = move.frames[Math.min(move.key ?? 1, move.frames.length - 1)];
  const vb = useMemo(() => viewBoxFor(move), [move]);
  const first = placeFrame(move, keyFrame);

  useEffect(() => {
    const el = svg.current;
    if (!el || still || reduce || move.frames.length < 2) return;
    let raf = 0;
    let visible = true;
    const t0 = performance.now();
    const q = (n: string) => el.querySelector<SVGPathElement>(`[data-k="${n}"]`);
    const parts = ['legL', 'legR', 'armL', 'armR', 'torso'].map((k) => [k, q(k)] as const);
    const head = el.querySelector<SVGCircleElement>('[data-k="head"]');
    const dyn = (move.props ?? []).map((p, i) => [p, q(`prop${i}`)] as const).filter(([, n]) => n);
    const draw = (now: number) => {
      raf = requestAnimationFrame(draw);
      if (!visible) return;
      const f = poseAt(move, (now - t0) / 1000);
      const b = bodyPaths(f, front) as Record<string, string | Pt>;
      for (const [k, node] of parts) node?.setAttribute('d', b[k] as string);
      head?.setAttribute('cx', f.pts.head[0].toFixed(1));
      head?.setAttribute('cy', sy(f.pts.head[1]).toFixed(1));
      for (const [p, node] of dyn) node!.setAttribute('d', propDynamic(p, f) ?? '');
    };
    const io = typeof IntersectionObserver !== 'undefined'
      ? new IntersectionObserver((es) => { visible = es.some((e) => e.isIntersecting); })
      : null;
    io?.observe(el);
    raf = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(raf); io?.disconnect(); };
  }, [move, still, reduce]);

  const b = bodyPaths(first, front);
  const props = move.props ?? [];
  return (
    <svg ref={svg} viewBox={`${vb.x.toFixed(1)} ${vb.y.toFixed(1)} ${vb.w.toFixed(1)} ${vb.h.toFixed(1)}`} role="img" aria-label={label}
      style={move.flip ? 'transform:scaleX(-1)' : undefined}>
      <line x1={vb.x} x2={vb.x + vb.w} y1={0} y2={0} class="floor" />
      {props.map((p) => (BACK_PROPS.has(p.k) ? <StaticProp p={p} /> : null))}
      <g class="fig">
        <path data-k="legR" d={b.legR} class={front ? '' : 'far'} />
        <path data-k="armR" d={b.armR} class={front ? '' : 'far'} />
        <path data-k="torso" d={b.torso} />
        <circle data-k="head" cx={b.head[0]} cy={sy(b.head[1])} r={first.headR} class="head" />
        <path data-k="legL" d={b.legL} />
        <path data-k="armL" d={b.armL} />
      </g>
      {props.map((p, i) => (BACK_PROPS.has(p.k) ? null : <path data-k={`prop${i}`} d={propDynamic(p, first) ?? ''} class={`dyn ${p.k}`} />))}
    </svg>
  );
}
