import { useEffect, useMemo, useRef } from 'preact/hooks';
import { duration, ghostFrame, phaseAt, placeFrame, poseAt, type Joint, type Move, type Placed, type Pt, type PropShape } from './skeleton';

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
  /** Show the frame captions ("Lower, 3 s") in step with the animation. */
  captions?: boolean;
}

const BACK_PROPS = new Set(['wall', 'box', 'table', 'chair', 'post', 'cushion', 'mat']);
const LIMBS = ['legL', 'legR', 'armL', 'armR'] as const;
type Limb = (typeof LIMBS)[number];

/** Which limbs are behind the body. Side view: always the right ones. Front view: whichever
 * of a pair is clearly further back (a leg crossed behind, a foot lifted behind). */
function farLimbs(f: Placed, front: boolean): Record<Limb, boolean> {
  if (!front) return { legL: false, legR: true, armL: false, armR: true };
  const d = f.depth;
  const leg = (d.kneeL + d.ankleL) - (d.kneeR + d.ankleR);
  const arm = (d.elL + d.handL) - (d.elR + d.handR);
  return { legL: leg < -10, legR: leg > 10, armL: arm < -12, armR: arm > 12 };
}

/** Eyes: show which way the figure faces. Side view: one eye toward the face; front: two. */
function eyes(f: Placed, front: boolean): Pt[] {
  const h = f.pts.head, n = f.pts.neck, r = f.headR;
  if (front) return [[h[0] - 2.4, h[1] + 0.8], [h[0] + 2.4, h[1] + 0.8]];
  const ux = h[0] - n[0], uy = h[1] - n[1], l = Math.hypot(ux, uy) || 1;
  const u: Pt = [ux / l, uy / l], fw: Pt = [u[1], -u[0]];
  return [[h[0] + fw[0] * r * 0.5 + u[0] * r * 0.15, h[1] + fw[1] * r * 0.5 + u[1] * r * 0.15]];
}

const shadowX = (f: Placed) => f.pts.hip[0];

export function Figure({ move, still, label, captions }: Props) {
  const svg = useRef<SVGSVGElement>(null);
  const cap = useRef<HTMLParagraphElement>(null);
  const front = move.view === 'front';
  const reduce = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const keyIdx = Math.min(move.key ?? 1, move.frames.length - 1);
  const keyFrame = move.frames[keyIdx];
  const vb = useMemo(() => viewBoxFor(move), [move]);
  const first = placeFrame(move, keyFrame);
  const animate = !still && !reduce && move.frames.length > 1;
  const gi = animate ? ghostFrame(move) : null;
  const ghost = gi !== null ? placeFrame(move, move.frames[gi]) : null;
  const showEyes = !(move.props ?? []).some((p) => p.k === 'eyesClosed');
  const hasSay = captions && move.frames.some((f) => f.say);

  useEffect(() => {
    const el = svg.current;
    if (!el || !animate) return;
    let raf = 0;
    let visible = true;
    let phase = -1;
    const t0 = performance.now();
    const q = (n: string) => el.querySelector<SVGPathElement>(`[data-k="${n}"]`);
    const parts = ['legL', 'legR', 'armL', 'armR', 'torso'].map((k) => [k, q(k)] as const);
    const head = el.querySelector<SVGCircleElement>('[data-k="head"]');
    const eyeNodes = Array.from(el.querySelectorAll<SVGCircleElement>('[data-k="eye"]'));
    const shadow = el.querySelector<SVGEllipseElement>('[data-k="shadow"]');
    const dyn = (move.props ?? []).map((p, i) => [p, q(`prop${i}`)] as const).filter(([, n]) => n);
    const draw = (now: number) => {
      raf = requestAnimationFrame(draw);
      if (!visible) return;
      const sec = (now - t0) / 1000;
      const f = poseAt(move, sec);
      const b = bodyPaths(f, front) as Record<string, string | Pt>;
      const far = farLimbs(f, front);
      for (const [k, node] of parts) {
        node?.setAttribute('d', b[k] as string);
        if (front && k !== 'torso') node?.classList.toggle('far', far[k as Limb]);
      }
      head?.setAttribute('cx', f.pts.head[0].toFixed(1));
      head?.setAttribute('cy', sy(f.pts.head[1]).toFixed(1));
      eyes(f, front).forEach((e, i) => { eyeNodes[i]?.setAttribute('cx', e[0].toFixed(1)); eyeNodes[i]?.setAttribute('cy', sy(e[1]).toFixed(1)); });
      shadow?.setAttribute('cx', shadowX(f).toFixed(1));
      for (const [p, node] of dyn) node!.setAttribute('d', propDynamic(p, f) ?? '');
      if (hasSay && cap.current) {
        const ph = phaseAt(move, sec);
        if (ph !== phase) { phase = ph; cap.current.textContent = move.frames[ph].say ?? ''; }
      }
    };
    const io = typeof IntersectionObserver !== 'undefined'
      ? new IntersectionObserver((es) => { visible = es.some((e) => e.isIntersecting); })
      : null;
    io?.observe(el);
    raf = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(raf); io?.disconnect(); };
  }, [move, animate, hasSay]);

  const b = bodyPaths(first, front);
  const far = farLimbs(first, front);
  const g = ghost ? bodyPaths(ghost, front) : null;
  const props = move.props ?? [];
  // Draw order: far limbs first, so the near ones stay on top.
  const order = (LIMBS as readonly Limb[]).slice().sort((x, y) => Number(far[y]) - Number(far[x]));
  return (
    <>
      <svg ref={svg} viewBox={`${vb.x.toFixed(1)} ${vb.y.toFixed(1)} ${vb.w.toFixed(1)} ${vb.h.toFixed(1)}`} role="img" aria-label={label}
        style={move.flip ? 'transform:scaleX(-1)' : undefined}>
        <ellipse data-k="shadow" cx={shadowX(first)} cy={0.6} rx={16} ry={2.2} class="shadow" />
        <line x1={vb.x} x2={vb.x + vb.w} y1={0} y2={0} class="floor" />
        {props.map((p) => (BACK_PROPS.has(p.k) ? <StaticProp p={p} /> : null))}
        {g && ghost && (
          <g class="ghost" aria-hidden="true">
            {LIMBS.map((k) => <path d={g[k]} />)}
            <path d={g.torso} />
            <circle cx={g.head[0]} cy={sy(g.head[1])} r={ghost.headR} />
          </g>
        )}
        <g class="fig">
          {order.filter((k) => far[k]).map((k) => <path data-k={k} d={b[k]} class="far" />)}
          <path data-k="torso" d={b.torso} />
          <circle data-k="head" cx={b.head[0]} cy={sy(b.head[1])} r={first.headR} class="head" />
          {showEyes && eyes(first, front).map((e) => <circle data-k="eye" cx={e[0]} cy={sy(e[1])} r={1.25} class="eye" />)}
          {order.filter((k) => !far[k]).map((k) => <path data-k={k} d={b[k]} />)}
        </g>
        {props.map((p, i) => (BACK_PROPS.has(p.k) ? null : <path data-k={`prop${i}`} d={propDynamic(p, first) ?? ''} class={`dyn ${p.k}`} />))}
      </svg>
      {hasSay && <p ref={cap} class="say" aria-hidden="true">{keyFrame.say ?? ''}</p>}
    </>
  );
}
