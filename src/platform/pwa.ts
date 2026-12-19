// Service worker: caches the app for offline use. A new version waits until the user taps
// "Update" on the Today screen, so an update never reloads the app in the middle of a session.
import { registerSW } from 'virtual:pwa-register';

type Listener = (ready: boolean) => void;
let updateReady = false;
let apply: ((reload?: boolean) => Promise<void>) | null = null;
const listeners = new Set<Listener>();

export function startPwa() {
  if (!('serviceWorker' in navigator)) return;
  apply = registerSW({
    immediate: true,
    onNeedRefresh() {
      updateReady = true;
      listeners.forEach((l) => l(true));
    },
  });
}

export function onUpdateReady(l: Listener): () => void {
  listeners.add(l);
  l(updateReady);
  return () => listeners.delete(l);
}

export const applyUpdate = () => apply?.(true);
