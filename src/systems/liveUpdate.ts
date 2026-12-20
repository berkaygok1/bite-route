import { CapacitorUpdater } from '@capgo/capacitor-updater';

declare const __BUILD__: string; // commit sha, injected by vite.config.ts
const REMOTE = 'https://berkaygok1.github.io/bite-route/';

/**
 * APK only: pull the newest web build from GitHub Pages (CI publishes version.json + bundle.zip there)
 * and switch to it the next time the app goes to background. The bundle is served from the same
 * local origin, so the localStorage save carries over.
 */
export async function liveUpdate() {
  await CapacitorUpdater.notifyAppReady(); // a bundle that never reaches this line is rolled back automatically
  const res = await fetch(REMOTE + 'version.json', { cache: 'no-store' });
  if (!res.ok) return;
  const { version, checksum } = (await res.json()) as { version: string; checksum?: string };
  if (!version || version === __BUILD__) return;
  // tell the game a new version exists: the home screen offers the APK download right away
  (window as unknown as { __updateAvailable?: string }).__updateAvailable = version;
  window.dispatchEvent(new CustomEvent('br-update', { detail: version }));
  const have = (await CapacitorUpdater.list()).bundles.find((b) => b.version === version && b.status === 'success');
  const bundle = have ?? (await CapacitorUpdater.download({ url: REMOTE + 'bundle.zip', version, checksum }));
  await CapacitorUpdater.next({ id: bundle.id });
}
