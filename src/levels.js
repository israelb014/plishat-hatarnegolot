// Level plans and wave layouts. Pure data/functions (tested in tests/levels.test.js).
export const LEVEL_COUNT = 10;
export const isBossLevel = (l) => l === 5 || l === 10;

const PLANS = {
  1: ['grid', 'swoop', 'grid', 'spiral', 'swoop'],
  2: ['swoop', 'grid', 'divers', 'spiral', 'grid'],
  3: ['grid', 'swoop', 'mixed', 'divers', 'spiral'],
  4: ['spiral', 'mixed', 'divers', 'swoop', 'mixed'],
  5: ['grid', 'swoop', 'mixed'],
  6: ['mixed', 'spiral', 'divers', 'swoop', 'mixed'],
  7: ['swoop', 'mixed', 'divers', 'spiral', 'mixed'],
  8: ['spiral', 'divers', 'mixed', 'swoop', 'mixed'],
  9: ['mixed', 'divers', 'spiral', 'mixed', 'divers'],
  10: ['mixed', 'divers', 'spiral'],
};
export const wavePlan = (level) => PLANS[level] || PLANS[1];

export function levelBackground(level) {
  if (level === 1) return 'earth';
  return level % 2 === 0 ? 'blue_nebula' : 'purple_nebula';
}

// Difficulty knobs: forgiving at the start (this is played by kids too).
export function difficulty(level) {
  const k = 1 + 0.11 * (level - 1);
  return {
    eggMin: 5200 / k,
    eggMax: 11500 / k,
    eggSpeed: 290 + 14 * level,
    maxEggs: 4 + level,
    diveEvery: Math.max(1300, 4300 - level * 280),
    maxDivers: 1 + Math.floor(level / 3),
    diveDur: Math.max(1.05, 1.7 - level * 0.05),
    sway: 0.5 + level * 0.03,
  };
}

export function bossStats(level) {
  const hard = level === 10;
  return {
    hp: hard ? 300 : 150,
    attackEvery: hard ? 1.35 : 2.2,
    spreadMin: hard ? 7 : 5,
    spreadMax: hard ? 9 : 7,
    eggSpeed: hard ? 400 : 330,
    moveSpeed: hard ? 0.75 : 0.5,
  };
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// Returns { type, entry, slots: [{ x, y, kind, row, col }] }
export function buildWave(level, idx, type) {
  let rows = clamp(3 + Math.floor((level - 1) / 4) + (idx >= 3 ? 1 : 0), 3, 4);
  let cols = clamp(6 + Math.floor((level - 1) / 2) + (idx % 2), 6, 10);
  if (type === 'divers') rows = 3;
  const dx = 150, dy = 112;
  const x0 = 960 - ((cols - 1) * dx) / 2;
  const y0 = 170;
  const slots = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      let kind = 'chicken';
      if (type === 'mixed') {
        if (r === 0 && level >= 3) kind = 'armored';
        else if (r === rows - 1 && (c + level) % 2 === 0) kind = 'fast';
      } else if (type === 'divers') {
        if (r === rows - 1 && level >= 2) kind = 'fast';
        else if (r === 0 && level >= 4 && c % 2 === 0) kind = 'armored';
      } else if (level >= 3 && r === 0 && idx % 2 === 0) {
        kind = 'armored';
      } else if (level >= 5 && r === rows - 1 && c % 4 === 1) {
        kind = 'fast';
      }
      // armored ones at level 3 are rarer: every other column
      if (kind === 'armored' && level === 3 && c % 2 === 1) kind = 'chicken';
      slots.push({ x: x0 + c * dx + (r % 2 ? 0 : 0), y: y0 + r * dy, kind, row: r, col: c });
    }
  }
  let entry = type;
  if (type === 'divers') entry = 'swoop';
  if (type === 'mixed') entry = idx % 2 ? 'spiral' : 'swoop';
  return { type, entry, slots };
}

export function starsFor(livesLost) {
  if (livesLost <= 0) return 3;
  if (livesLost === 1) return 2;
  return 1;
}

export const ENEMY = {
  chicken: { hp: 1, score: 100, tex: ['chicken_wings_up', 'chicken_wings_down'], scale: 0.78, r: 46 },
  armored: { hp: 4, score: 250, tex: ['armored_chicken_wings_up', 'armored_chicken_wings_down'], scale: 0.82, r: 50 },
  fast: { hp: 1, score: 150, tex: ['fast_chicken_wings_up', 'fast_chicken_wings_down'], scale: 0.8, r: 42 },
};

// Weapon tables, level 1..5
export const WEAPONS = {
  red: { // spread: orange lasers in a fan
    count: [3, 4, 5, 6, 7], fan: [22, 30, 40, 50, 60], interval: [250, 235, 220, 205, 190], speed: 1350, dmg: [1, 1, 1, 1, 1.25],
  },
  blue: { // piercing straight bolts
    count: [1, 2, 2, 3, 3], gap: 44, interval: [300, 270, 240, 215, 190], speed: 1600, dmg: [1, 1, 1.5, 1.5, 2], pierce: [3, 4, 5, 6, 8],
  },
  green: { // rapid double stream
    count: [2, 2, 3, 4, 4], gap: 34, interval: [175, 140, 125, 110, 92], speed: 1450, dmg: [1, 1, 1, 1, 1.25],
  },
};
