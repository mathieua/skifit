// Pose data for every exercise, variant, warm-up move and stretch. Data only.
// Each move: a view ('side' faces right; 'front' faces you), 2–4 key poses (joint angles, see
// skeleton.ts), timing (dur = seconds into the pose, hold = seconds held) and props.
// Side view: L limbs are the near (dark) ones. Angles in degrees.
import type { Move, Pose } from './skeleton';

// ---- shared poses ----
const arms: Pose = { shL: 4, elL: 10, shR: -4, elR: 10 };
const stand: Pose = { ...arms };
const legs = (hip: number, knee: number, ankle = 0): Pose => ({ hipL: hip, kneeL: knee, ankleL: ankle, hipR: hip, kneeR: knee, ankleR: ankle });

// Lying on the back, head to the left (torso −90); neck tucks the head to the floor.
const onBack: Pose = { torso: -90, neck: 24, shL: 0, shR: 0 };
const bridgeDown: Pose = { ...onBack, ...legs(45, 105, 30) };
const bridgeUp: Pose = { torso: -115, neck: 42, shL: -25, shR: -25, ...legs(-5, 90, 20) };

// Wall sit: thighs near parallel, shins vertical, back on the wall.
const sitHigh: Pose = { ...legs(50, 36, 14), shL: 30, elL: 50, shR: 30, elR: 50 };
const sitLow: Pose = { ...legs(85, 85, 0), shL: 30, elL: 50, shR: 30, elR: 50 };

// Squat (side view, arms forward).
const squatTop: Pose = { shL: 90, shR: 90 };
const squatLow: Pose = { torso: 40, ...legs(115, 100, -25), shL: 130, shR: 130 };
const squatMid: Pose = { torso: 25, ...legs(65, 60, -15), shL: 115, shR: 115 };

// All fours, head to the right.
const fours: Pose = { torso: 90, neck: 0, ...legs(90, 90, 90), shL: 90, shR: 90 };

// Hamstring bridge: heels on a chair seat.
const hamDown: Pose = { ...onBack, ...legs(35, 15, 20) };
const hamUp: Pose = { torso: -125, neck: 45, shL: -35, shR: -35, ...legs(-20, 20, -5) };

// Incline push-up: body straight from the toes, hands stay on the support
// (arm angles solved so the hands stay put while the body lowers).
const push = (torso: number, sh: number, el: number): Pose => ({ torso, neck: -5, shL: sh, elL: el, shR: sh, elR: el, ...legs(0, 0, 0) });

// Front view: hands on hips.
const hands: Pose = { shAbdL: 32, elL: 95, shAbdR: 32, elR: 95 };

// Lateral lunge (front view): sit into the left hip, right leg straight.
const lungeL: Pose = { torso: 30, hipL: 49, kneeL: 49, abdL: 25, hipR: 10, abdR: 40, ...hands };
const lungeSmall: Pose = { torso: 20, hipL: 30, kneeL: 30, abdL: 15, hipR: 5, abdR: 22, ...hands };
const feetTogether: Pose = { abdL: 3, abdR: 3, ...hands };

// Single-leg stance (front view), left leg standing, right foot lifted behind.
const oneLeg: Pose = { hipL: 15, kneeL: 20, ankleL: -5, hipR: 5, kneeR: 95, ankleR: 20, shAbdL: 25, shAbdR: 25 };

// Skater (front view): land on one leg, the other crossed behind, lean over the stance leg.
const skateR: Pose = { torso: 25, side: -12, hipR: 45, kneeR: 62, ankleR: -10, abdR: 6, hipL: 10, kneeL: 85, abdL: -22, shL: 45, shAbdL: 15, elL: 30, shR: -10, shAbdR: 45, elR: 20 };
const skateL: Pose = { torso: 25, side: 12, hipL: 45, kneeL: 62, ankleL: -10, abdL: 6, hipR: 10, kneeR: 85, abdR: -22, shR: 45, shAbdR: 15, elR: 30, shL: -10, shAbdL: 45, elL: 20 };
const skateAir: Pose = { torso: 20, hipL: 55, kneeL: 85, abdL: 12, hipR: 55, kneeR: 85, abdR: 12, shAbdL: 40, shAbdR: 40, elL: 20, elR: 20 };

// Side plank (front view): lying on the left side, left forearm down.
const plankDown: Pose = { side: 84, shAbdL: 84, elL: 90, shR: 0, elR: 30 };
const plankUp: Pose = { side: 68, shAbdL: 68, elL: 90, shR: 0, elR: 30 };

export const moves: Record<string, Move> = {
  // ---------- A ----------
  'glute-bridge': { view: 'side', props: [{ k: 'mat', x: -60, w: 110 }], frames: [
    { p: bridgeDown, dur: 1.5, hold: 0.4, pin: { j: 'ankleL', x: 25 } },
    { p: bridgeUp, dur: 1, hold: 2, pin: { j: 'ankleL', x: 25 } },
  ] },
  'glute-bridge-short': { view: 'side', props: [{ k: 'mat', x: -60, w: 110 }], frames: [
    { p: bridgeDown, dur: 1.2, hold: 0.3, pin: { j: 'ankleL', x: 25 } },
    { p: bridgeUp, dur: 1, hold: 0.2, pin: { j: 'ankleL', x: 25 } },
  ] },
  'glute-bridge-single': { view: 'side', props: [{ k: 'mat', x: -60, w: 110 }], frames: [
    { p: { ...bridgeDown, hipR: 90, kneeR: 10, ankleR: 0 }, dur: 1.5, hold: 0.4, pin: { j: 'ankleL', x: 25 } },
    { p: { ...bridgeUp, hipR: 35, kneeR: 0, ankleR: 0 }, dur: 1, hold: 2, pin: { j: 'ankleL', x: 25 } },
  ] },

  'split-squat': { view: 'side', props: [{ k: 'wall', x: 44 }], frames: [
    { p: { hipL: 15, kneeL: 20, ankleL: -5, hipR: -18, kneeR: 30, ankleR: 25, shL: 80, elL: 10, shR: -5, elR: 10 }, dur: 1.2, hold: 0.3, pin: { j: 'ankleL', x: 8, y: 0 } },
    { p: { hipL: 70, kneeL: 75, ankleL: -5, hipR: -10, kneeR: 82, ankleR: -40, shL: 75, elL: 20, shR: -5, elR: 10 }, dur: 2, hold: 0.3, pin: { j: 'ankleL', x: 8, y: 0 } },
  ] },
  'split-squat-shallow': { view: 'side', props: [{ k: 'wall', x: 44 }], frames: [
    { p: { hipL: 15, kneeL: 20, ankleL: -5, hipR: -18, kneeR: 30, ankleR: 25, shL: 80, elL: 10, shR: -5, elR: 10 }, dur: 1.2, hold: 0.3, pin: { j: 'ankleL', x: 8, y: 0 } },
    { p: { hipL: 40, kneeL: 45, ankleL: -5, hipR: -15, kneeR: 50, ankleR: -15, shL: 78, elL: 15, shR: -5, elR: 10 }, dur: 1.5, hold: 0.3, pin: { j: 'ankleL', x: 8, y: 0 } },
  ] },
  'split-squat-db': { view: 'side', props: [{ k: 'weight', at: 'handL' }, { k: 'weight', at: 'handR' }], frames: [
    { p: { hipL: 15, kneeL: 20, ankleL: -5, hipR: -18, kneeR: 30, ankleR: 25, shL: 0, elL: 0, shR: 0, elR: 0 }, dur: 1.2, hold: 0.3, pin: { j: 'ankleL', x: 8, y: 0 } },
    { p: { hipL: 70, kneeL: 75, ankleL: -5, hipR: -10, kneeR: 82, ankleR: -40, shL: 0, elL: 0, shR: 0, elR: 0 }, dur: 2, hold: 0.3, pin: { j: 'ankleL', x: 8, y: 0 } },
  ] },

  'band-walk': { view: 'front', props: [{ k: 'band', a: 'thighL', b: 'thighR' }], frames: [
    { p: { torso: 20, hipL: 40, kneeL: 55, abdL: 7, hipR: 40, kneeR: 55, abdR: 7, ...hands }, dur: 0.6, hold: 0.2 },
    { p: { torso: 20, hipL: 40, kneeL: 55, abdL: 20, hipR: 40, kneeR: 55, abdR: 4, ...hands }, dur: 0.6, hold: 0.2, pin: { x: 4 } },
  ] },
  'band-walk-high': { view: 'front', props: [{ k: 'band', a: 'hipL', b: 'hipR' }], frames: [
    { p: { torso: 20, hipL: 40, kneeL: 55, abdL: 7, hipR: 40, kneeR: 55, abdR: 7, ...hands }, dur: 0.6, hold: 0.2 },
    { p: { torso: 20, hipL: 40, kneeL: 55, abdL: 20, hipR: 40, kneeR: 55, abdR: 4, ...hands }, dur: 0.6, hold: 0.2, pin: { x: 4 } },
  ] },
  'band-walk-ankles': { view: 'front', props: [{ k: 'band', a: 'ankleL', b: 'ankleR' }], frames: [
    { p: { torso: 20, hipL: 40, kneeL: 55, abdL: 7, hipR: 40, kneeR: 55, abdR: 7, ...hands }, dur: 0.6, hold: 0.2 },
    { p: { torso: 20, hipL: 40, kneeL: 55, abdL: 20, hipR: 40, kneeR: 55, abdR: 4, ...hands }, dur: 0.6, hold: 0.2, pin: { x: 4 } },
  ] },

  'calf-raise': { view: 'side', props: [{ k: 'wall', x: 34 }], frames: [
    { p: { shL: 70, elL: 15, shR: 70, elR: 15 }, dur: 3, hold: 0.3, pin: { j: 'toeL', x: 8 } },
    { p: { ...legs(0, 0, 35), shL: 70, elL: 15, shR: 70, elR: 15 }, dur: 1, hold: 0.5, pin: { j: 'toeL', x: 8 } },
  ] },
  'calf-raise-single': { view: 'side', props: [{ k: 'box', x: -30, w: 36, h: 16 }, { k: 'wall', x: 34 }], frames: [
    { p: { hipL: 0, kneeL: 0, ankleL: -20, hipR: 0, kneeR: 70, ankleR: 20, shL: 70, elL: 15, shR: 70, elR: 15 }, dur: 3, hold: 0.3, pin: { j: 'toeL', x: 9, y: 16 } },
    { p: { hipL: 0, kneeL: 0, ankleL: 35, hipR: 0, kneeR: 70, ankleR: 20, shL: 70, elL: 15, shR: 70, elR: 15 }, dur: 1, hold: 0.5, pin: { j: 'toeL', x: 9, y: 16 } },
  ] },

  'dead-bug': { view: 'side', props: [{ k: 'mat', x: -60, w: 110 }], frames: [
    { p: { ...onBack, ...legs(90, 90, 0), shL: 90, shR: 90 }, dur: 1, hold: 0.4, pin: { j: 'hip', x: 0 } },
    { p: { ...onBack, hipL: 90, kneeL: 90, hipR: 10, kneeR: 0, ankleR: 0, shL: 175, shR: 90 }, dur: 1.5, hold: 0.5, pin: { j: 'hip', x: 0 } },
    { p: { ...onBack, ...legs(90, 90, 0), shL: 90, shR: 90 }, dur: 1, hold: 0.4, pin: { j: 'hip', x: 0 } },
    { p: { ...onBack, hipR: 90, kneeR: 90, hipL: 10, kneeL: 0, ankleL: 0, shR: 175, shL: 90 }, dur: 1.5, hold: 0.5, pin: { j: 'hip', x: 0 } },
  ] },
  'dead-bug-legs': { view: 'side', props: [{ k: 'mat', x: -60, w: 110 }], frames: [
    { p: { ...onBack, ...legs(90, 90, 0), shL: 90, shR: 90 }, dur: 1, hold: 0.4, pin: { j: 'hip', x: 0 } },
    { p: { ...onBack, hipL: 30, kneeL: 75, ankleL: 0, hipR: 90, kneeR: 90, shL: 90, shR: 90 }, dur: 1.5, hold: 0.4, pin: { j: 'hip', x: 0 } },
    { p: { ...onBack, ...legs(90, 90, 0), shL: 90, shR: 90 }, dur: 1, hold: 0.4, pin: { j: 'hip', x: 0 } },
    { p: { ...onBack, hipR: 30, kneeR: 75, ankleR: 0, hipL: 90, kneeL: 90, shL: 90, shR: 90 }, dur: 1.5, hold: 0.4, pin: { j: 'hip', x: 0 } },
  ] },

  'side-plank': { view: 'front', props: [{ k: 'mat', x: -70, w: 120 }], frames: [
    { p: plankDown, dur: 1, hold: 0.5, pin: { j: 'hip', x: -8 } },
    { p: plankUp, dur: 1.2, hold: 3, pin: { j: 'hip', x: -8 } },
  ] },
  'side-plank-knees': { view: 'front', props: [{ k: 'mat', x: -70, w: 120 }], frames: [
    { p: { ...plankDown, ...legs(0, 90, 0) }, dur: 1, hold: 0.5, pin: { j: 'hip', x: -8 } },
    { p: { ...plankUp, ...legs(0, 90, 0) }, dur: 1.2, hold: 3, pin: { j: 'hip', x: -8 } },
  ] },
  'side-plank-leg': { view: 'front', props: [{ k: 'mat', x: -70, w: 120 }], frames: [
    { p: plankUp, dur: 1, hold: 0.5, pin: { j: 'hip', x: -8 } },
    { p: { ...plankUp, abdR: 30 }, dur: 1, hold: 2, pin: { j: 'hip', x: -8 } },
  ] },

  // ---------- B ----------
  'step-up': { view: 'side', props: [{ k: 'box', x: 10, w: 32, h: 20 }], frames: [
    { p: { torso: 5, hipL: 80, kneeL: 80, ankleL: -5, hipR: 0, kneeR: 0, ankleR: -5, shL: -15, elL: 20, shR: 20, elR: 20 }, dur: 1.2, hold: 0.4, pin: { j: 'ankleL', x: 22, y: 20 } },
    { p: { torso: 3, hipL: 3, kneeL: 0, ankleL: 0, hipR: 0, kneeR: 30, ankleR: 10, shL: 10, elL: 15, shR: -10, elR: 15 }, dur: 1.5, hold: 0.4, pin: { j: 'ankleL', x: 22, y: 20 } },
  ] },
  'step-up-low': { view: 'side', props: [{ k: 'box', x: 10, w: 32, h: 12 }], frames: [
    { p: { torso: 5, hipL: 65, kneeL: 65, ankleL: -5, hipR: 0, kneeR: 0, ankleR: -5, shL: -15, elL: 20, shR: 20, elR: 20 }, dur: 1.2, hold: 0.4, pin: { j: 'ankleL', x: 22, y: 12 } },
    { p: { torso: 3, hipL: 3, kneeL: 0, ankleL: 0, hipR: 0, kneeR: 30, ankleR: 10, shL: 10, elL: 15, shR: -10, elR: 15 }, dur: 1.5, hold: 0.4, pin: { j: 'ankleL', x: 22, y: 12 } },
  ] },
  'step-up-db': { view: 'side', props: [{ k: 'box', x: 10, w: 32, h: 24 }, { k: 'weight', at: 'handL' }, { k: 'weight', at: 'handR' }], frames: [
    { p: { torso: 8, hipL: 88, kneeL: 92, ankleL: -10, hipR: 0, kneeR: 0, ankleR: -8 }, dur: 1.2, hold: 0.4, pin: { j: 'ankleL', x: 22, y: 24 } },
    { p: { torso: 3, hipL: 3, kneeL: 0, ankleL: 0, hipR: 0, kneeR: 30, ankleR: 10 }, dur: 1.5, hold: 0.4, pin: { j: 'ankleL', x: 22, y: 24 } },
  ] },

  'wall-sit': { view: 'side', props: [{ k: 'wall', x: -9 }], frames: [
    { p: sitHigh, dur: 1, hold: 0.3, pin: { j: 'ankleL', x: 20 } },
    { p: sitLow, dur: 2, hold: 3, pin: { j: 'ankleL', x: 20 } },
  ] },
  'wall-sit-high': { view: 'side', props: [{ k: 'wall', x: -9 }], frames: [
    { p: { ...sitHigh, ...legs(30, 25, 5) }, dur: 1, hold: 0.3, pin: { j: 'ankleL', x: 15 } },
    { p: { ...sitHigh, ...legs(55, 45, 10) }, dur: 2, hold: 3, pin: { j: 'ankleL', x: 17 } },
  ] },
  'wall-sit-shift': { view: 'front', frames: [
    { p: { ...legs(85, 85, 0), abdL: 12, abdR: 12, side: -6, shAbdL: 15, shAbdR: 15 }, dur: 1.5, hold: 1, pin: { j: 'hip', x: -3 } },
    { p: { ...legs(85, 85, 0), abdL: 12, abdR: 12, side: 6, shAbdL: 15, shAbdR: 15 }, dur: 1.5, hold: 1, pin: { j: 'hip', x: 3 } },
  ] },

  'ham-bridge': { view: 'side', props: [{ k: 'chair', x: 34, w: 22, back: 'right' }, { k: 'mat', x: -60, w: 95 }], frames: [
    { p: hamDown, dur: 1.5, hold: 0.3, pin: { j: 'ankleL', x: 42, y: 24 } },
    { p: hamUp, dur: 1.2, hold: 0.6, pin: { j: 'ankleL', x: 42, y: 24 } },
  ] },
  'ham-bridge-single': { view: 'side', props: [{ k: 'chair', x: 34, w: 22, back: 'right' }, { k: 'mat', x: -60, w: 95 }], frames: [
    { p: { ...hamDown, hipR: 85, kneeR: 0, ankleR: 0 }, dur: 1.5, hold: 0.3, pin: { j: 'ankleL', x: 42, y: 24 } },
    { p: { ...hamUp, hipR: 50, kneeR: 0, ankleR: 0 }, dur: 1.2, hold: 0.6, pin: { j: 'ankleL', x: 42, y: 24 } },
  ] },

  'lateral-lunge': { view: 'front', frames: [
    { p: feetTogether, dur: 1.2, hold: 0.4, pin: { j: 'ankleR', x: -20 } },
    { p: lungeL, dur: 1.5, hold: 0.5, pin: { j: 'ankleR', x: -20 } },
  ] },
  'lateral-lunge-small': { view: 'front', frames: [
    { p: feetTogether, dur: 1.2, hold: 0.4, pin: { j: 'ankleR', x: -14 } },
    { p: lungeSmall, dur: 1.5, hold: 0.5, pin: { j: 'ankleR', x: -14 } },
  ] },
  'lateral-lunge-weight': { view: 'front', props: [{ k: 'weight', at: 'handL' }], frames: [
    { p: { ...feetTogether, shL: 60, elL: 100, shR: 60, elR: 100, shAbdL: 10, shAbdR: 10 }, dur: 1.2, hold: 0.4, pin: { j: 'ankleR', x: -20 } },
    { p: { ...lungeL, shL: 80, elL: 100, shR: 80, elR: 100, shAbdL: 10, shAbdR: 10 }, dur: 1.5, hold: 0.5, pin: { j: 'ankleR', x: -20 } },
  ] },

  'pallof': { view: 'front', props: [{ k: 'post', x: -52, h: 72 }, { k: 'band', a: [-52, 68], b: 'handL' }], frames: [
    { p: { ...legs(15, 20, -5), abdL: 8, abdR: 8, shL: 35, elL: 110, shAbdL: -20, shR: 35, elR: 110, shAbdR: -20 }, dur: 1, hold: 0.5 },
    { p: { ...legs(15, 20, -5), abdL: 8, abdR: 8, shL: 80, elL: 0, shAbdL: -14, shR: 80, elR: 0, shAbdR: -14 }, dur: 1, hold: 1.5 },
  ] },
  'face-pull': { view: 'front', props: [{ k: 'band', a: [0, 74], b: 'handL' }, { k: 'band', a: [0, 74], b: 'handR' }], frames: [
    { p: { ...legs(5, 8, -3), abdL: 6, abdR: 6, shL: 88, shAbdL: 12, elL: 0, shR: 88, shAbdR: 12, elR: 0 }, dur: 1.5, hold: 0.3 },
    { p: { ...legs(5, 8, -3), abdL: 6, abdR: 6, shL: 90, shAbdL: 85, elL: 95, shR: 90, shAbdR: 85, elR: 95 }, dur: 1, hold: 0.8 },
  ] },

  // ---------- C ----------
  'step-down': { view: 'side', props: [{ k: 'box', x: -32, w: 38, h: 15 }], frames: [
    { p: { torso: 5, hipL: 5, kneeL: 0, ankleL: 0, hipR: 15, kneeR: 5, ankleR: -10, shL: 20, shR: 20 }, dur: 1, hold: 0.3, pin: { j: 'ankleL', x: 0, y: 15 } },
    { p: { torso: 15, hipL: 75, kneeL: 85, ankleL: -25, hipR: 20, kneeR: 0, ankleR: -10, shL: 50, shR: 50 }, dur: 3, hold: 0.3, pin: { j: 'ankleL', x: 0, y: 15 } },
  ] },
  'step-down-low': { view: 'side', props: [{ k: 'box', x: -32, w: 38, h: 10 }], frames: [
    { p: { torso: 5, hipL: 5, kneeL: 0, ankleL: 0, hipR: 15, kneeR: 5, ankleR: -10, shL: 20, shR: 20 }, dur: 1, hold: 0.3, pin: { j: 'ankleL', x: 0, y: 10 } },
    { p: { torso: 15, hipL: 60, kneeL: 65, ankleL: -20, hipR: 20, kneeR: 0, ankleR: -10, shL: 45, shR: 45 }, dur: 3, hold: 0.3, pin: { j: 'ankleL', x: 0, y: 10 } },
  ] },
  'step-down-high': { view: 'side', props: [{ k: 'box', x: -32, w: 38, h: 20 }], frames: [
    { p: { torso: 5, hipL: 5, kneeL: 0, ankleL: 0, hipR: 15, kneeR: 5, ankleR: -10, shL: 20, shR: 20 }, dur: 1, hold: 0.3, pin: { j: 'ankleL', x: 0, y: 20 } },
    { p: { torso: 15, hipL: 85, kneeL: 100, ankleL: -30, hipR: 20, kneeR: 0, ankleR: -10, shL: 55, shR: 55 }, dur: 3, hold: 0.3, pin: { j: 'ankleL', x: 0, y: 20 } },
  ] },

  'skater': { view: 'front', key: 0, frames: [
    { p: skateR, dur: 0.5, hold: 1, pin: { j: 'ankleR', x: -24 } },
    { p: skateAir, dur: 0.35, pin: { j: 'hip', x: 0, y: 62 } },
    { p: skateL, dur: 0.35, hold: 1, pin: { j: 'ankleL', x: 24 } },
    { p: skateAir, dur: 0.35, pin: { j: 'hip', x: 0, y: 62 } },
  ] },
  'skater-step': { view: 'front', frames: [
    { p: skateR, dur: 0.9, hold: 1, pin: { j: 'ankleR', x: -16 } },
    { p: skateL, dur: 0.9, hold: 1, pin: { j: 'ankleL', x: 16 } },
  ] },
  'skater-hop': { view: 'front', key: 0, frames: [
    { p: skateR, dur: 0.5, hold: 1, pin: { j: 'ankleR', x: -32 } },
    { p: skateAir, dur: 0.4, pin: { j: 'hip', x: 0, y: 70 } },
    { p: skateL, dur: 0.4, hold: 1, pin: { j: 'ankleL', x: 32 } },
    { p: skateAir, dur: 0.4, pin: { j: 'hip', x: 0, y: 70 } },
  ] },

  'balance': { view: 'front', frames: [
    { p: { ...oneLeg, side: -2 }, dur: 1.5, pin: { j: 'ankleL', x: 5 } },
    { p: { ...oneLeg, side: 3, shAbdL: 30, shAbdR: 20 }, dur: 1.5, pin: { j: 'ankleL', x: 5 } },
  ] },
  'balance-wall': { view: 'front', props: [{ k: 'wall', x: -40 }], frames: [
    { p: { ...oneLeg, side: -2, shAbdR: 62, elR: 0 }, dur: 1.5, pin: { j: 'ankleL', x: 5 } },
    { p: { ...oneLeg, side: 2, shAbdR: 60, elR: 0 }, dur: 1.5, pin: { j: 'ankleL', x: 5 } },
  ] },
  'balance-cushion': { view: 'front', props: [{ k: 'cushion', x: -8, w: 26 }, { k: 'eyesClosed' }], frames: [
    { p: { ...oneLeg, side: -3 }, dur: 1.2, pin: { j: 'ankleL', x: 5, y: 5 } },
    { p: { ...oneLeg, side: 4, shAbdL: 32, shAbdR: 18 }, dur: 1.2, pin: { j: 'ankleL', x: 5, y: 5 } },
  ] },

  'tempo-squat': { view: 'side', frames: [
    { p: squatTop, dur: 1, hold: 0.5, pin: { j: 'ankleL', x: 5 } },
    { p: squatLow, dur: 3, hold: 1, pin: { j: 'ankleL', x: 5 } },
  ] },
  'squat-chair': { view: 'side', props: [{ k: 'chair', x: -32, w: 22, back: 'left' }], frames: [
    { p: squatTop, dur: 1.2, hold: 0.5, pin: { j: 'ankleL', x: 8 } },
    { p: { ...squatLow, torso: 35 }, dur: 2, hold: 0.6, pin: { j: 'ankleL', x: 8 } },
  ] },
  'squat-goblet': { view: 'side', props: [{ k: 'weight', at: 'handL' }], frames: [
    { p: { shL: 30, elL: 120, shR: 30, elR: 120 }, dur: 1, hold: 0.5, pin: { j: 'ankleL', x: 5 } },
    { p: { ...squatLow, torso: 30, shL: 40, elL: 115, shR: 40, elR: 115 }, dur: 3, hold: 1, pin: { j: 'ankleL', x: 5 } },
  ] },

  'bird-dog': { view: 'side', props: [{ k: 'mat', x: -55, w: 110 }], frames: [
    { p: fours, dur: 1, hold: 0.3, pin: { j: 'hip', x: -12 } },
    { p: { ...fours, shL: 180, hipR: 0, kneeR: 0, ankleR: 90 }, dur: 1.2, hold: 0.6, pin: { j: 'hip', x: -12 } },
    { p: fours, dur: 1, hold: 0.3, pin: { j: 'hip', x: -12 } },
    { p: { ...fours, shR: 180, hipL: 0, kneeL: 0, ankleL: 90 }, dur: 1.2, hold: 0.6, pin: { j: 'hip', x: -12 } },
  ] },
  'bird-dog-leg': { view: 'side', props: [{ k: 'mat', x: -55, w: 110 }], frames: [
    { p: fours, dur: 1, hold: 0.3, pin: { j: 'hip', x: -12 } },
    { p: { ...fours, hipR: 0, kneeR: 0, ankleR: 90 }, dur: 1.2, hold: 0.6, pin: { j: 'hip', x: -12 } },
    { p: fours, dur: 1, hold: 0.3, pin: { j: 'hip', x: -12 } },
    { p: { ...fours, hipL: 0, kneeL: 0, ankleL: 90 }, dur: 1.2, hold: 0.6, pin: { j: 'hip', x: -12 } },
  ] },
  'bird-dog-hold': { view: 'side', props: [{ k: 'mat', x: -55, w: 110 }], frames: [
    { p: fours, dur: 1, hold: 0.3, pin: { j: 'hip', x: -12 } },
    { p: { ...fours, shL: 180, hipR: 0, kneeR: 0, ankleR: 90 }, dur: 1.2, hold: 3, pin: { j: 'hip', x: -12 } },
    { p: fours, dur: 1, hold: 0.3, pin: { j: 'hip', x: -12 } },
    { p: { ...fours, shR: 180, hipL: 0, kneeL: 0, ankleL: 90 }, dur: 1.2, hold: 3, pin: { j: 'hip', x: -12 } },
  ] },

  'incline-pushup': { view: 'side', props: [{ k: 'table', x: 23, w: 42, h: 31 }], frames: [
    { p: push(50, 79, 25), dur: 1.2, hold: 0.3, pin: { j: 'toeL', x: -45, y: 0 } },
    { p: push(62, 52, 130), dur: 1.5, hold: 0.2, pin: { j: 'toeL', x: -45, y: 0 } },
  ] },
  'incline-pushup-high': { view: 'side', props: [{ k: 'table', x: 22, w: 40, h: 49 }], frames: [
    { p: push(35, 79, 25), dur: 1.2, hold: 0.3, pin: { j: 'toeL', x: -35, y: 0 } },
    { p: push(45, 52, 118), dur: 1.5, hold: 0.2, pin: { j: 'toeL', x: -35, y: 0 } },
  ] },
  'incline-pushup-low': { view: 'side', props: [{ k: 'box', x: 20, w: 30, h: 8 }], frames: [
    { p: push(68, 79, 25), dur: 1.2, hold: 0.3, pin: { j: 'toeL', x: -55, y: 0 } },
    { p: push(78, 52, 118), dur: 1.5, hold: 0.2, pin: { j: 'toeL', x: -55, y: 0 } },
  ] },

  // ---------- warm-up ----------
  'march': { view: 'side', frames: [
    { p: { hipL: 80, kneeL: 85, ankleL: 10, shL: -30, elL: 30, shR: 40, elR: 40 }, dur: 0.45, pin: { j: 'hip', x: 0 } },
    { p: { hipR: 80, kneeR: 85, ankleR: 10, shR: -30, elR: 30, shL: 40, elL: 40 }, dur: 0.45, pin: { j: 'hip', x: 0 } },
  ] },
  'leg-swing-front': { view: 'side', frames: [
    { p: { hipL: 55, kneeL: 5, ankleL: -10, shL: 70, shAbdL: 40, shR: 60, elR: 20 }, dur: 0.8, pin: { j: 'ankleR', x: 0 } },
    { p: { hipL: -35, kneeL: 10, ankleL: 15, shL: 70, shAbdL: 40, shR: 60, elR: 20 }, dur: 0.8, pin: { j: 'ankleR', x: 0 } },
  ] },
  'leg-swing-side': { view: 'front', frames: [
    { p: { abdL: 35, hipL: 5, shL: 80, elL: 20, shR: 80, elR: 20 }, dur: 0.8, pin: { j: 'ankleR', x: -5 } },
    { p: { abdL: -22, hipL: 10, shL: 80, elL: 20, shR: 80, elR: 20 }, dur: 0.8, pin: { j: 'ankleR', x: -5 } },
  ] },
  'hip-circles': { view: 'front', frames: [
    { p: { side: 8, abdL: 8, abdR: 8, shAbdL: 30, elL: 100, shAbdR: 30, elR: 100 }, dur: 0.7, pin: { j: 'hip', x: -5 } },
    { p: { torso: 10, abdL: 8, abdR: 8, shAbdL: 30, elL: 100, shAbdR: 30, elR: 100 }, dur: 0.7, pin: { j: 'hip', x: 0 } },
    { p: { side: -8, abdL: 8, abdR: 8, shAbdL: 30, elL: 100, shAbdR: 30, elR: 100 }, dur: 0.7, pin: { j: 'hip', x: 5 } },
    { p: { torso: -6, abdL: 8, abdR: 8, shAbdL: 30, elL: 100, shAbdR: 30, elR: 100 }, dur: 0.7, pin: { j: 'hip', x: 0 } },
  ] },
  'arm-circles': { view: 'front', frames: [
    { p: { abdL: 8, abdR: 8, shAbdL: 80, shAbdR: 80 }, dur: 0.35 },
    { p: { abdL: 8, abdR: 8, shAbdL: 92, shAbdR: 92, shL: 25, shR: 25 }, dur: 0.35 },
    { p: { abdL: 8, abdR: 8, shAbdL: 104, shAbdR: 104 }, dur: 0.35 },
    { p: { abdL: 8, abdR: 8, shAbdL: 92, shAbdR: 92, shL: -25, shR: -25 }, dur: 0.35 },
  ] },
  'easy-squat': { view: 'side', frames: [
    { p: squatTop, dur: 1.2, hold: 0.2, pin: { j: 'ankleL', x: 5 } },
    { p: squatMid, dur: 1.2, hold: 0.2, pin: { j: 'ankleL', x: 5 } },
  ] },

  // ---------- cool-down ----------
  'stretch-quad': { view: 'side', props: [{ k: 'wall', x: 36 }], frames: [
    { p: { hipR: 0, hipL: -2, kneeL: 120, ankleL: 30, shL: -20, elL: 30, shR: 80, elR: 10 }, dur: 1.5, hold: 0.5, pin: { j: 'ankleR', x: 0 } },
    { p: { hipR: 0, hipL: -10, kneeL: 160, ankleL: 40, shL: -25, elL: 15, shR: 80, elR: 10 }, dur: 1.5, hold: 4, pin: { j: 'ankleR', x: 0 } },
  ] },
  'stretch-hip-flexor': { view: 'side', props: [{ k: 'mat', x: -50, w: 90 }], frames: [
    { p: { hipL: 80, kneeL: 90, ankleL: -10, hipR: -5, kneeR: 85, ankleR: 90, shL: 30, elL: 40, shR: 30, elR: 40 }, dur: 1.5, hold: 0.5, pin: { j: 'kneeR', x: -10 } },
    { p: { torso: -3, hipL: 82, kneeL: 100, ankleL: -15, hipR: -23, kneeR: 70, ankleR: 90, shL: 35, elL: 35, shR: 35, elR: 35 }, dur: 1.5, hold: 4, pin: { j: 'kneeR', x: -10 } },
  ] },
  'stretch-hamstring': { view: 'side', props: [{ k: 'mat', x: -45, w: 100 }], frames: [
    { p: { torso: 15, neck: 10, hipL: 105, kneeL: 0, ankleL: 0, hipR: 90, kneeR: 120, abdR: 65, ankleR: 0, shL: 60, shR: 60, elL: 10, elR: 10 }, dur: 1.5, hold: 0.5, pin: { j: 'hip', x: -20 } },
    { p: { torso: 50, neck: 20, hipL: 140, kneeL: 0, ankleL: 0, hipR: 125, kneeR: 120, abdR: 65, ankleR: 0, shL: 90, shR: 90, elL: 5, elR: 5 }, dur: 2, hold: 4, pin: { j: 'hip', x: -20 } },
  ] },
  'stretch-calf': { view: 'side', props: [{ k: 'wall', x: 40 }], frames: [
    { p: { torso: 20, hipR: 40, kneeR: 30, ankleR: -10, hipL: -10, kneeL: 0, ankleL: -20, shL: 110, elL: 20, shR: 110, elR: 20 }, dur: 1.5, hold: 0.5, pin: { j: 'heelL', x: -30 } },
    { p: { torso: 32, hipR: 55, kneeR: 40, ankleR: -15, hipL: 2, kneeL: 0, ankleL: -30, shL: 115, elL: 25, shR: 115, elR: 25 }, dur: 1.5, hold: 4, pin: { j: 'heelL', x: -30 } },
  ] },
  'stretch-figure4': { view: 'side', props: [{ k: 'mat', x: -60, w: 110 }], frames: [
    { p: { ...onBack, hipR: 50, kneeR: 100, ankleR: 25, hipL: 55, abdL: 60, kneeL: 90, ankleL: 0, shL: 0, shR: 0 }, dur: 1.5, hold: 0.5, pin: { j: 'hip', x: -5 } },
    { p: { ...onBack, hipR: 95, kneeR: 95, ankleR: 10, hipL: 85, abdL: 60, kneeL: 90, ankleL: 0, shL: 75, elL: 35, shR: 75, elR: 35 }, dur: 1.5, hold: 4, pin: { j: 'hip', x: -5 } },
  ] },
  'stretch-adductor': { view: 'front', frames: [
    { p: { ...lungeSmall, abdR: 30, abdL: 20 }, dur: 1.5, hold: 0.5, pin: { j: 'ankleR', x: -22 } },
    { p: { ...lungeL, ...hands }, dur: 1.5, hold: 4, pin: { j: 'ankleR', x: -22 } },
  ] },
  'stretch-child': { view: 'side', props: [{ k: 'mat', x: -45, w: 100 }], frames: [
    { p: { torso: 40, neck: 10, ...legs(115, 165, 90), shL: 60, elL: 20, shR: 60, elR: 20 }, dur: 1.5, hold: 0.5, pin: { j: 'kneeL', x: 10, y: 2 } },
    { p: { torso: 100, neck: 30, ...legs(150, 140, 90), shL: 168, shR: 168 }, dur: 2, hold: 4, pin: { j: 'kneeL', x: 10, y: 2 } },
  ] },
  'stretch-forearm': { view: 'side', frames: [
    { p: { ...stand, shL: 90, elL: 0, wrL: 0, shR: 60, elR: 60 }, dur: 1.5, hold: 0.5, pin: { j: 'ankleL', x: -10 } },
    { p: { ...stand, shL: 90, elL: 0, wrL: 70, shR: 70, elR: 40 }, dur: 1.5, hold: 4, pin: { j: 'ankleL', x: -10 } },
  ] },
};

// Captions shown under the animation (player, help sheet, library), one per frame: what happens
// while moving into and holding that pose.
const SAY: Record<string, string[]> = {
  'glute-bridge': ['Lower slowly', 'Push through heels · squeeze 2 s'],
  'glute-bridge-short': ['Lower', 'Lift'],
  'glute-bridge-single': ['Lower slowly', 'Lift on one leg · squeeze'],
  'split-squat': ['Push up', 'Lower, 2 s · knee over toes'],
  'split-squat-shallow': ['Push up', 'Lower a little'],
  'split-squat-db': ['Push up', 'Lower, 2 s · knee over toes'],
  'band-walk': ['Feet together, stay low', 'Step out · knees push out'],
  'band-walk-high': ['Feet together, stay low', 'Step out'],
  'band-walk-ankles': ['Feet together, stay low', 'Step out · knees push out'],
  'calf-raise': ['Lower, 3 s', 'Rise up · pause'],
  'calf-raise-single': ['Lower below the step, 3 s', 'Rise up · pause'],
  'dead-bug': ['Back to start', 'Opposite arm and leg out · back flat', 'Back to start', 'Other side'],
  'dead-bug-legs': ['Back to start', 'Tap the heel down · back flat', 'Back to start', 'Other leg'],
  'side-plank': ['Get set', 'Lift hips · hold the line'],
  'side-plank-knees': ['Get set', 'Lift hips · hold the line'],
  'side-plank-leg': ['Hold the line', 'Lift the top leg'],
  'step-up': ['Step down slowly', 'Drive up through the heel'],
  'step-up-low': ['Step down slowly', 'Drive up through the heel'],
  'step-up-db': ['Step down slowly', 'Drive up through the heel'],
  'wall-sit': ['Slide down', 'Hold · knees over ankles'],
  'wall-sit-high': ['Slide down', 'Hold'],
  'wall-sit-shift': ['Weight left', 'Weight right'],
  'ham-bridge': ['Lower', 'Heels into the chair · lift'],
  'ham-bridge-single': ['Lower', 'One heel into the chair · lift'],
  'lateral-lunge': ['Push back to the middle', 'Sit back into the hip, 2 s'],
  'lateral-lunge-small': ['Push back to the middle', 'Small step, sit back'],
  'lateral-lunge-weight': ['Push back to the middle', 'Sit back into the hip, 2 s'],
  'pallof': ['Hands to chest', 'Press out · don\u2019t let it turn you'],
  'face-pull': ['Arms long', 'Pull to the face · elbows high'],
  'step-down': ['Stand tall', 'Lower, 3 s · tap the heel'],
  'step-down-low': ['Stand tall', 'Lower, 3 s · tap the heel'],
  'step-down-high': ['Stand tall', 'Lower, 3 s · tap the heel'],
  'skater': ['Land soft · hold 1 s', 'Jump sideways', 'Land soft · hold 1 s', 'Jump back'],
  'skater-step': ['Step and sink · hold', 'Step across · hold'],
  'skater-hop': ['Land soft · hold 1 s', 'Big jump', 'Land soft · hold 1 s', 'Big jump back'],
  'balance': ['Small wobbles are fine', 'Keep the hip level'],
  'balance-wall': ['Fingertips on the wall', 'Keep the hip level'],
  'balance-cushion': ['Eyes closed', 'Keep the hip level'],
  'tempo-squat': ['Stand up', 'Lower, 3 s · pause 1 s'],
  'squat-chair': ['Stand up', 'Sit back to the chair'],
  'squat-goblet': ['Stand up', 'Lower, 3 s · pause 1 s'],
  'bird-dog': ['Back to start', 'Reach long · back flat', 'Back to start', 'Other side'],
  'bird-dog-leg': ['Back to start', 'Leg back · back flat', 'Back to start', 'Other leg'],
  'bird-dog-hold': ['Back to start', 'Reach and hold 3 s', 'Back to start', 'Other side'],
  'incline-pushup': ['Push away', 'Lower the chest · body straight'],
  'incline-pushup-high': ['Push away', 'Lower the chest · body straight'],
  'incline-pushup-low': ['Push away', 'Lower the chest · body straight'],
  'march': ['Knee up', 'Other knee'],
  'leg-swing-front': ['Swing forward', 'Swing back'],
  'leg-swing-side': ['Swing out', 'Swing across'],
  'easy-squat': ['Stand up', 'Easy squat'],
  'stretch-quad': ['Heel to bum', 'Hold · knees together'],
  'stretch-hip-flexor': ['Kneel tall', 'Tuck the hips forward · hold'],
  'stretch-hamstring': ['Sit tall', 'Lean from the hips · hold'],
  'stretch-calf': ['Back heel down', 'Lean in · hold'],
  'stretch-figure4': ['Ankle over knee', 'Pull the thigh in · hold'],
  'stretch-adductor': ['Step wide', 'Sit into one side · hold'],
  'stretch-child': ['Sit back on the heels', 'Reach forward · breathe'],
  'stretch-forearm': ['Arm straight', 'Pull the fingers back · hold'],
};
for (const [id, says] of Object.entries(SAY)) moves[id]?.frames.forEach((f, i) => { if (says[i]) f.say = says[i]; });
