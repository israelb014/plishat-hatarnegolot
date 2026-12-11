// Which shell runs the game (browser, Android via Capacitor, desktop via Electron) + update checks.
export const VERSION = __APP_VERSION__;
export const REPO = 'israelb014/plishat-hatarnegolot';
export const PAGES = 'https://israelb014.github.io/plishat-hatarnegolot/';

export function platform() {
  if (window.desktop) return 'desktop';
  if (window.Capacitor?.isNativePlatform?.()) return 'android';
  return 'web';
}
export const isNative = () => platform() !== 'web';
export const isCoarse = () => !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches) || platform() === 'android';

export const params = new URLSearchParams(location.search);
export const debug = {
  level: parseInt(params.get('level') || '0', 10) || 0,
  players: params.get('players') === '2' ? 2 : 1,
  bot: params.has('bot'),
  god: params.has('god'),
  scene: params.get('scene') || '',
  wave: parseInt(params.get('wave') || '0', 10) || 0,
  boss: params.has('boss'),
  noupdate: params.has('noupdate'),
};

export function cmpVersion(a, b) {
  const p = (v) => String(v).replace(/^v/, '').split('.').map((x) => parseInt(x, 10) || 0);
  const x = p(a), y = p(b);
  for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) - (y[i] || 0);
  return 0;
}

export function plugin(name) {
  return window.Capacitor?.Plugins?.[name];
}

export function vibrate(ms = 40) {
  const h = plugin('Haptics');
  if (platform() === 'android' && h) h.vibrate({ duration: ms }).catch(() => {});
  else if (navigator.vibrate && isCoarse()) navigator.vibrate(ms);
}

// Native builds: look for a newer GitHub Release. Calls onFound({version, apply}) when there is one.
export async function checkForUpdate(onFound) {
  if (debug.noupdate) return;
  const kind = platform();
  if (kind === 'desktop' && window.desktop?.checkUpdates) {
    window.desktop.onUpdate((u) => onFound({
      version: u.version,
      // never resolves on success: the app restarts into the new version
      apply: (progress) => new Promise((_res, rej) => { window.desktop.onProgress(progress); window.desktop.onError(() => rej(new Error('update'))); window.desktop.installUpdate(); }),
    }));
    window.desktop.checkUpdates();
    return;
  }
  if (kind === 'android') {
    try {
      const r = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, { headers: { Accept: 'application/vnd.github+json' } });
      if (!r.ok) return;
      const j = await r.json();
      const asset = (j.assets || []).find((a) => /\.apk$/.test(a.name));
      if (!asset || cmpVersion(j.tag_name, VERSION) <= 0) return;
      onFound({
        version: String(j.tag_name).replace(/^v/, ''),
        apply: async () => plugin('ApkUpdater').downloadAndInstall({ url: asset.browser_download_url }),
      });
    } catch { /* offline: try on the next launch */ }
  }
}

// Web: a service worker caches the build; when a new version's worker takes over, reload once.
export function registerServiceWorker() {
  if (platform() !== 'web' || !('serviceWorker' in navigator) || location.hostname === 'localhost' || location.hostname === '127.0.0.1') return;
  const hadController = !!navigator.serviceWorker.controller;
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || reloaded) return;
    reloaded = true;
    location.reload();
  });
  navigator.serviceWorker.register('./sw.js').then((reg) => {
    setInterval(() => reg.update().catch(() => {}), 30 * 60 * 1000);
  }).catch(() => {});
}
