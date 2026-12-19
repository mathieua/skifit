// Keep the screen on during a session. Falls back to doing nothing (the UI shows a hint).
type Sentinel = { release(): Promise<void>; released: boolean };
let sentinel: Sentinel | null = null;
let wanted = false;

export const wakeLockSupported = () => typeof navigator !== 'undefined' && 'wakeLock' in navigator;

async function acquire() {
  if (!wakeLockSupported() || document.visibilityState !== 'visible') return;
  try {
    sentinel = await (navigator as unknown as { wakeLock: { request(t: 'screen'): Promise<Sentinel> } }).wakeLock.request('screen');
  } catch {
    sentinel = null;
  }
}

function onVisible() {
  if (wanted && document.visibilityState === 'visible' && (!sentinel || sentinel.released)) void acquire();
}

export async function keepAwake(on: boolean) {
  wanted = on;
  if (on) {
    document.addEventListener('visibilitychange', onVisible);
    await acquire();
  } else {
    document.removeEventListener('visibilitychange', onVisible);
    const s = sentinel;
    sentinel = null;
    await s?.release().catch(() => undefined);
  }
}
