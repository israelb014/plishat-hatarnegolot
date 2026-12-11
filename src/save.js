// Progress, currency, upgrades and settings. localStorage everywhere; on Android also Capacitor Preferences
// (survives WebView storage clears), loaded once at boot.
import { platform, plugin } from './platform.js';

const KEY = 'plishat-save-v1';

export const UPGRADES = {
  weapon: { name: 'נשק', max: 2, prices: [400, 900], desc: 'רמת נשק בהתחלה' },
  shield: { name: 'מגן', max: 1, prices: [400], desc: 'פגיעה חינם בכל שלב' },
  speed: { name: 'מהירות', max: 3, prices: [150, 400, 900], desc: 'החללית זזה מהר יותר' },
  missiles: { name: 'טילים', max: 2, prices: [150, 400], desc: 'טילים בתחילת שלב' },
};

function fresh() {
  return {
    unlocked: 1,
    stars: {},
    drumsticks: 0,
    upgrades: { weapon: 0, shield: 0, speed: 0, missiles: 0 },
    best: 0,
    settings: { sound: true, music: true, vibration: true },
  };
}

function merge(raw) {
  const d = fresh();
  if (!raw || typeof raw !== 'object') return d;
  d.unlocked = Math.max(1, Math.min(10, raw.unlocked | 0 || 1));
  d.stars = raw.stars && typeof raw.stars === 'object' ? raw.stars : {};
  d.drumsticks = Math.max(0, raw.drumsticks | 0);
  d.best = Math.max(0, raw.best | 0);
  for (const k of Object.keys(d.upgrades)) d.upgrades[k] = Math.max(0, Math.min(UPGRADES[k].max, (raw.upgrades?.[k]) | 0));
  for (const k of Object.keys(d.settings)) if (typeof raw.settings?.[k] === 'boolean') d.settings[k] = raw.settings[k];
  return d;
}

export const save = {
  data: fresh(),
  async load() {
    let raw = null;
    try { raw = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { raw = null; }
    if (platform() === 'android') {
      try {
        const p = plugin('Preferences');
        const r = p && (await p.get({ key: KEY }));
        if (r?.value) {
          const nat = JSON.parse(r.value);
          // keep whichever copy has more progress
          if (!raw || (nat.unlocked | 0) > (raw.unlocked | 0) || (nat.drumsticks | 0) > (raw.drumsticks | 0)) raw = nat;
        }
      } catch { /* ignore */ }
    }
    this.data = merge(raw);
  },
  write() {
    const s = JSON.stringify(this.data);
    try { localStorage.setItem(KEY, s); } catch { /* storage full or blocked */ }
    if (platform() === 'android') plugin('Preferences')?.set({ key: KEY, value: s }).catch(() => {});
  },
  setting(k) { return this.data.settings[k]; },
  toggle(k) { this.data.settings[k] = !this.data.settings[k]; this.write(); return this.data.settings[k]; },
  completeLevel(level, stars, score) {
    const prev = this.data.stars[level] | 0;
    this.data.stars[level] = Math.max(prev, stars);
    if (level < 10) this.data.unlocked = Math.max(this.data.unlocked, level + 1);
    this.data.best = Math.max(this.data.best, score);
    this.write();
  },
  addDrumsticks(n) { this.data.drumsticks += n; this.write(); },
  recordScore(score) { if (score > this.data.best) { this.data.best = score; this.write(); return true; } return false; },
  upgradePrice(k) {
    const lv = this.data.upgrades[k];
    return lv >= UPGRADES[k].max ? null : UPGRADES[k].prices[lv];
  },
  buy(k) {
    const price = this.upgradePrice(k);
    if (price == null || this.data.drumsticks < price) return false;
    this.data.drumsticks -= price;
    this.data.upgrades[k]++;
    this.write();
    return true;
  },
};
