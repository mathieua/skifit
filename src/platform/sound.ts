// Beeps with Web Audio (no audio files).
// iPhone rules this module works around:
// - Audio may only start inside a tap: every tap anywhere (re)unlocks it (installUnlock).
// - iOS suspends audio when the app goes to the background or the screen locks; the next tap
//   resumes it, and each beep also tries to resume it.
// - The silent switch mutes web audio unless the page asks for a "playback" audio session
//   (recent Safari only). That also pauses music from other apps, so it is an option (Settings).
let ctx: AudioContext | null = null;
let enabled = true;
let ignoreSilent = false;

type AudioSessionNav = Navigator & { audioSession?: { type: string } };

export function setSoundEnabled(on: boolean) {
  enabled = on;
}

/** Play beeps even with the silent switch on (iPhone). Pauses other apps' music while active. */
export function setIgnoreSilentSwitch(on: boolean) {
  ignoreSilent = on;
  applySession();
}

function applySession() {
  const s = (navigator as AudioSessionNav).audioSession;
  if (!s) return;
  try {
    s.type = ignoreSilent ? 'playback' : 'auto';
  } catch {
    /* not supported */
  }
}

export function unlock() {
  try {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    if (!ctx || ctx.state === 'closed') {
      applySession();
      ctx = new AC();
    }
    if (ctx.state !== 'running') void ctx.resume();
    // A silent blip inside the tap finishes the unlock on iOS.
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    g.gain.value = 0.0001;
    o.connect(g).connect(ctx.destination);
    o.start();
    o.stop(ctx.currentTime + 0.02);
  } catch {
    /* no audio: fine */
  }
}

/** Unlock audio on every tap (taps that start timers, but also "Set done", which starts a rest). */
export function installUnlock() {
  const h = () => unlock();
  document.addEventListener('touchend', h, { passive: true, capture: true });
  document.addEventListener('click', h, { capture: true });
  document.addEventListener('keydown', h, { capture: true });
}

export const soundState = (): string => (ctx ? ctx.state : 'none');

function tone(freq: number, start: number, dur: number, vol = 0.5) {
  if (!ctx || !enabled) return;
  if (ctx.state !== 'running') void ctx.resume().catch(() => undefined);
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = 'triangle';
  o.frequency.value = freq;
  const t0 = ctx.currentTime + start + 0.01;
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
  g.gain.setValueAtTime(vol, t0 + dur * 0.6);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(ctx.destination);
  o.start(t0);
  o.stop(t0 + dur + 0.05);
}

/** Short tick for 3-2-1. */
export const beepCount = () => tone(880, 0, 0.14);
/** Timer starts. */
export const beepGo = () => tone(1175, 0, 0.35);
/** Timer finished: three rising beeps. */
export const beepEnd = () => {
  tone(784, 0, 0.2);
  tone(988, 0.25, 0.2);
  tone(1319, 0.5, 0.5);
};

/** Vibration where supported (Android). iPhone Safari has no vibration API. */
export function vibrate(pattern: number | number[] = [200, 100, 200]) {
  try {
    navigator.vibrate?.(pattern);
  } catch {
    /* ignore */
  }
}
