// Offline support and updates, wherever the game is served from.
//
// On revision (revision.studio) the page is given `window.appUpdate`
// and revision's own service worker keeps one whole version of the app on the
// device. Anywhere else, such as GitHub Pages or `npm start`, the project's
// own sw.js does the same job. The page never reloads by itself
// (<meta name="app-update" content="manual">): a new version is taken at a
// natural pause, or when the player asks for it, and a level in progress is
// handed across the reload so nothing is lost.
const updates = window.appUpdate;
export const onRevision = !!updates;

const OLD_CACHE_PREFIX = 'runekeep-';
export const ready = (async () => {
  const sw = navigator.serviceWorker;
  if (!sw || !location.protocol.startsWith('http')) return false;
  try {
    if (onRevision) {
      await sw.register('/_revision/sw.js?skip=tests/,tools/', { scope: '/' });
      // Revision's worker replaces ours; drop the caches ours left behind, once.
      for (const name of await caches.keys()) if (name.startsWith(OLD_CACHE_PREFIX)) await caches.delete(name);
    } else {
      await sw.register('sw.js');
    }
    // On revision, offlineReady resolves once the whole version is on the device.
    await (updates?.offlineReady ?? sw.ready);
    return true;
  } catch {
    return false;
  }
})();

/** Whether someone is in the middle of something a reload would interrupt. The app says. */
let busy = () => false;
export function setBusy(check) { busy = check; }

/** What to do just before a reload, such as putting the state of play where the new page finds it. */
const before = [];
export function beforeReload(task) { before.push(task); }

/** A newer version is ready to switch to (revision only; elsewhere new files arrive on the next visit). */
export const updateWaiting = () => !!updates?.waiting;

/** Reloads to the new version now, if there is one. */
export function updateNow() {
  if (!updates?.waiting) return;
  for (const task of before) { try { task(); } catch { /* keep going */ } }
  void updates.reload();
}

/** Reloads to the new version if there is one, and nobody's in the middle of anything. */
export function updateWhenIdle() {
  if (!busy()) updateNow();
}
updates?.addEventListener('updatefound', updateWhenIdle);

/** The version this page is, as revision states it ("dev" when served elsewhere). */
export function versionLabel() {
  const meta = (name) => document.querySelector(`meta[name="${name}"]`)?.content;
  const release = meta('release'), version = meta('version');
  if (release && release !== 'dev') return release;
  return version || 'dev';
}

// A round in progress is handed across a reload in sessionStorage.
const HANDOVER_KEY = 'runekeep.handover', HANDOVER_FORMAT = 1, HANDOVER_MAX_AGE = 10 * 60 * 1000;
export function saveHandover(data) {
  sessionStorage.setItem(HANDOVER_KEY, JSON.stringify({ format: HANDOVER_FORMAT, time: Date.now(), data }));
}
/** Takes back a handed-over round if it is recent and in a format this version reads. */
export function takeHandover() {
  let entry = null;
  try {
    entry = JSON.parse(sessionStorage.getItem(HANDOVER_KEY) || 'null');
  } catch { /* unreadable: drop it */ }
  try { sessionStorage.removeItem(HANDOVER_KEY); } catch { /* storage unavailable */ }
  if (!entry || entry.format !== HANDOVER_FORMAT || Date.now() - entry.time > HANDOVER_MAX_AGE) return null;
  return entry.data;
}
