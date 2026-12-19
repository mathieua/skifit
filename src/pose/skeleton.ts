// Shared skeleton and pose system. A pose is a set of joint angles (degrees); the figure is
// built by forward kinematics in 3D, then projected for a side view (x, y) or a front view (z, y).
// Units: about 100 = standing height. y is up, x is forward (the way the figure faces in side
// view), z is toward the figure's left.

export type Side = 'L' | 'R';

/** Angle names. Missing angles are 0 (standing straight, arms hanging). */
export interface Pose {
  /** Torso lean: + forward, − backward (−90 = lying on the back, head toward −x). */
  torso?: number;
  /** Torso side bend: + toward the figure's left. */
  side?: number;
  /** Head nod: + chin down. */
  neck?: number;
  /** Hip flexion (thigh forward), knee flexion, ankle plantar-flexion (toes down), hip abduction (outward). */
  hipL?: number; kneeL?: number; ankleL?: number; abdL?: number;
  hipR?: number; kneeR?: number; ankleR?: number; abdR?: number;
  /** Shoulder flexion (arm forward/up), elbow flexion, shoulder abduction (outward). */
  shL?: number; elL?: number; shAbdL?: number;
  shR?: number; elR?: number; shAbdR?: number;
  /** Wrist flexion (hand bends down/forward). */
  wrL?: number; wrR?: number;
}
export type Angle = keyof Pose;

export type Joint =
  | 'hip' | 'chest' | 'neck' | 'head'
  | 'hipL' | 'kneeL' | 'ankleL' | 'toeL' | 'heelL'
  | 'hipR' | 'kneeR' | 'ankleR' | 'toeR' | 'heelR'
  | 'shL' | 'elL' | 'handL' | 'shR' | 'elR' | 'handR'
  | 'thighL' | 'thighR' | 'tipL' | 'tipR';

export type Vec3 = [number, number, number];
export type Pt = [number, number];
export type Skeleton = Record<Joint, Vec3>;

export const BONES = {
  torso: 30, neck: 4, headR: 7, upperArm: 17, forearm: 13, hand: 4, thigh: 25, shin: 24, foot: 9, heel: 3,
  hipHalf: 5, shoulderHalf: 8,
};

const rad = (d: number) => (d * Math.PI) / 180;
const add = (a: Vec3, b: Vec3, k = 1): Vec3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];

/** Torso frame: side bend about x, then lean about z. */
function torsoRot(p: Pose) {
  const lean = rad(-(p.torso ?? 0));
  const sb = rad(p.side ?? 0);
  const cl = Math.cos(lean), sl = Math.sin(lean), cs = Math.cos(sb), ss = Math.sin(sb);
  return (v: Vec3): Vec3 => {
    // side bend: rotate about x (y toward +z)
    const y1 = v[1] * cs - v[2] * ss;
    const z1 = v[1] * ss + v[2] * cs;
    // lean: rotate about z
    return [v[0] * cl - y1 * sl, v[0] * sl + y1 * cl, z1];
  };
}

/** Limb direction in the torso frame: flexion f (forward from hanging), abduction a, side s. */
function limb(f: number, a: number, s: number): Vec3 {
  const fr = rad(f), ar = rad(a);
  return [Math.sin(fr) * Math.cos(ar), -Math.cos(fr) * Math.cos(ar), s * Math.sin(ar)];
}

/** Forward kinematics with the pelvis at the origin. */
export function fk(p: Pose): Skeleton {
  const R = torsoRot(p);
  const B = BONES;
  const hip: Vec3 = [0, 0, 0];
  const up = R([0, 1, 0]);
  const chest = add(hip, up, B.torso);
  const n = rad(p.neck ?? 0);
  const neckDir = R([Math.sin(n), Math.cos(n), 0]);
  const neck = add(chest, neckDir, B.neck);
  const head = add(neck, neckDir, B.headR);
  const out = { hip, chest, neck, head } as Skeleton;
  for (const [S, s] of [['L', 1], ['R', -1]] as const) {
    const hf = p[`hip${S}`] ?? 0, kf = p[`knee${S}`] ?? 0, af = p[`ankle${S}`] ?? 0, ab = p[`abd${S}`] ?? 0;
    const hj = add(hip, R([0, 0, s * B.hipHalf]));
    const knee = add(hj, R(limb(hf, ab, s)), B.thigh);
    const ankle = add(knee, R(limb(hf - kf, ab, s)), B.shin);
    const footDir = R(limb(hf - kf + 90 - af, 0, s));
    out[`hip${S}`] = hj;
    out[`thigh${S}`] = add(hj, R(limb(hf, ab, s)), B.thigh * 0.55);
    out[`knee${S}`] = knee;
    out[`ankle${S}`] = ankle;
    out[`toe${S}`] = add(ankle, footDir, B.foot);
    out[`heel${S}`] = add(ankle, footDir, -B.heel);
    const sf = p[`sh${S}`] ?? 0, ef = p[`el${S}`] ?? 0, sa = p[`shAbd${S}`] ?? 0;
    const sh = add(chest, R([0, -2, s * B.shoulderHalf]));
    const el = add(sh, R(limb(sf, sa, s)), B.upperArm);
    out[`sh${S}`] = sh;
    out[`el${S}`] = el;
    // The forearm leaves the abduction plane as the elbow bends.
    const fa = sa * Math.cos(rad(ef));
    const hand = add(el, R(limb(sf + ef, fa, s)), B.forearm);
    out[`hand${S}`] = hand;
    out[`tip${S}`] = add(hand, R(limb(sf + ef + (p[`wr${S}`] ?? 0), fa, s)), B.hand);
  }
  return out;
}

export type View = 'side' | 'front';
export const project = (v: Vec3, view: View): Pt => (view === 'side' ? [v[0], v[1]] : [v[2], v[1]]);

/** Where the figure is placed. Default: lowest point on the floor (y = 0), joint `j` at x. */
export interface Pin {
  j?: Joint;
  x?: number;
  /** Fixed height for joint j; leave out to stand on the floor. */
  y?: number;
}

export interface Frame {
  p: Pose;
  /** Seconds to move into this pose from the previous one. */
  dur?: number;
  /** Seconds to hold this pose. */
  hold?: number;
  pin?: Pin;
  /** Short caption shown while moving into and holding this pose, e.g. "Lower, 3 s". */
  say?: string;
}

export type PropShape =
  | { k: 'wall'; x: number; h?: number }
  | { k: 'box'; x: number; w: number; h: number }
  | { k: 'chair'; x: number; w?: number; back?: 'left' | 'right' }
  | { k: 'table'; x: number; w: number; h: number }
  | { k: 'post'; x: number; h: number }
  | { k: 'cushion'; x: number; w: number }
  | { k: 'mat'; x: number; w: number }
  | { k: 'band'; a: Joint | Pt; b: Joint | Pt }
  | { k: 'weight'; at: Joint }
  | { k: 'eyesClosed' };

export interface Move {
  view: View;
  frames: Frame[];
  props?: PropShape[];
  /** Mirror left/right in the drawing (e.g. to face the other way). */
  flip?: boolean;
  /** Frame shown when animation is off (default 1, the second pose). */
  key?: number;
  /** Frame drawn as a faint ghost to show the range of motion (default: the other pose of a
   * 2-pose move; none for longer loops). false = no ghost. */
  ghost?: number | false;
}

const BODY_POINTS: Joint[] = ['hip', 'kneeL', 'kneeR', 'heelL', 'heelR', 'toeL', 'toeR', 'ankleL', 'ankleR', 'tipL', 'tipR', 'elL', 'elR', 'shL', 'shR', 'chest'];

export interface Placed {
  pts: Record<Joint, Pt>;
  /** Depth of each joint toward the viewer (side view: the figure's left; front view: forward). */
  depth: Record<Joint, number>;
  headR: number;
}

function rootFor(sk: Skeleton, view: View, pin: Pin = {}): Pt {
  const j = pin.j ?? (view === 'side' ? 'ankleL' : 'hip');
  const pj = project(sk[j], view);
  const x = (pin.x ?? 0) - pj[0];
  let y: number;
  if (pin.y !== undefined) y = pin.y - pj[1];
  else {
    let min = Infinity;
    for (const b of BODY_POINTS) min = Math.min(min, project(sk[b], view)[1]);
    min = Math.min(min, project(sk.head, view)[1] - BONES.headR);
    y = -min;
  }
  return [x, y];
}

function place(sk: Skeleton, view: View, root: Pt): Omit<Placed, 'headR'> {
  const pts = {} as Record<Joint, Pt>;
  const depth = {} as Record<Joint, number>;
  for (const k of Object.keys(sk) as Joint[]) {
    const p = project(sk[k], view);
    pts[k] = [p[0] + root[0], p[1] + root[1]];
    depth[k] = view === 'side' ? sk[k][2] : sk[k][0];
  }
  return { pts, depth };
}

const ease = (t: number) => 0.5 - Math.cos(Math.PI * t) / 2;

export function lerpPose(a: Pose, b: Pose, t: number): Pose {
  const out: Pose = {};
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]) as Set<Angle>;
  for (const k of keys) out[k] = (a[k] ?? 0) + ((b[k] ?? 0) - (a[k] ?? 0)) * t;
  return out;
}

/** Loop length in seconds. */
export function duration(m: Move): number {
  return m.frames.reduce((s, f) => s + (f.dur ?? 1) + (f.hold ?? 0), 0);
}

/** Figure at time `sec` (looped). */
export function poseAt(m: Move, sec: number): Placed {
  const fr = m.frames;
  if (fr.length === 1) return placeFrame(m, fr[0]);
  let t = sec % duration(m);
  // Timeline: for i = 1..n-1 then 0: tween (dur_i) then hold (hold_i). Frame 0's hold comes first.
  const order = [0, ...fr.map((_, i) => i).slice(1)];
  let prev = fr.length - 1;
  for (const i of order) {
    const f = fr[i];
    const d = i === 0 ? 0 : f.dur ?? 1;
    if (t < d) return between(m, fr[prev], f, ease(t / d));
    t -= d;
    if (t < (f.hold ?? 0)) return placeFrame(m, f);
    t -= f.hold ?? 0;
    prev = i;
  }
  // Return to frame 0.
  const d0 = fr[0].dur ?? 1;
  return between(m, fr[prev], fr[0], ease(Math.min(1, t / d0)));
}

/** Index of the frame being moved into or held at time `sec` (looped). */
export function phaseAt(m: Move, sec: number): number {
  const fr = m.frames;
  if (fr.length === 1) return 0;
  let t = sec % duration(m);
  const order = [0, ...fr.map((_, i) => i).slice(1)];
  for (const i of order) {
    const f = fr[i];
    t -= (i === 0 ? 0 : f.dur ?? 1) + (f.hold ?? 0);
    if (t < 0) return i;
  }
  return 0;
}

export function ghostFrame(m: Move): number | null {
  if (m.ghost === false) return null;
  if (m.ghost !== undefined) return m.ghost;
  if (m.frames.length !== 2) return null;
  return (m.key ?? 1) === 1 ? 0 : 1;
}

export function placeFrame(m: Move, f: Frame): Placed {
  const sk = fk(f.p);
  return { ...place(sk, m.view, rootFor(sk, m.view, f.pin)), headR: BONES.headR };
}

function between(m: Move, a: Frame, b: Frame, t: number): Placed {
  const sk = fk(lerpPose(a.p, b.p, t));
  const pa = a.pin ?? {}, pb = b.pin ?? {};
  let root: Pt;
  const sameJoint = (pa.j ?? '') === (pb.j ?? '');
  if (sameJoint && (pa.y === undefined) === (pb.y === undefined)) {
    const pin: Pin = { j: pa.j, x: (pa.x ?? 0) + ((pb.x ?? 0) - (pa.x ?? 0)) * t };
    if (pa.y !== undefined) pin.y = pa.y + (pb.y! - pa.y) * t;
    root = rootFor(sk, m.view, pin);
  } else {
    const ra = rootFor(fk(a.p), m.view, a.pin), rb = rootFor(fk(b.p), m.view, b.pin);
    root = [ra[0] + (rb[0] - ra[0]) * t, ra[1] + (rb[1] - ra[1]) * t];
  }
  return { ...place(sk, m.view, root), headR: BONES.headR };
}
