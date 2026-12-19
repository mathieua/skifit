// Beeps with Web Audio (no audio files). iOS needs unlock() inside a tap handler.
let ctx: AudioContext | null = null;
let enabled = true;

export function setSoundEnabled(on: boolean) {
  enabled = on;
}

export function unlock() {
  try {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    ctx ??= new AC();
    if (ctx.state === 'suspended') void ctx.resume();
    // A silent blip finishes the unlock on iOS.
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    g.gain.value = 0;
    o.connect(g).connect(ctx.destination);
    o.start();
    o.stop(ctx.currentTime + 0.01);
  } catch {
    /* no audio: fine */
  }
}

function tone(freq: number, start: number, dur: number, vol = 0.3) {
  if (!ctx || !enabled) return;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = 'sine';
  o.frequency.value = freq;
  const t0 = ctx.currentTime + start;
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(ctx.destination);
  o.start(t0);
  o.stop(t0 + dur + 0.02);
}

/** Short tick for 3-2-1. */
export const beepCount = () => tone(660, 0, 0.12);
/** Timer starts. */
export const beepGo = () => tone(990, 0, 0.3);
/** Timer finished: three rising beeps. */
export const beepEnd = () => {
  tone(784, 0, 0.18);
  tone(988, 0.22, 0.18);
  tone(1319, 0.44, 0.4);
};

/** Vibration where supported (Android). iPhone Safari has no vibration API. */
export function vibrate(pattern: number | number[] = [200, 100, 200]) {
  try {
    navigator.vibrate?.(pattern);
  } catch {
    /* ignore */
  }
}
