import Phaser from 'phaser';
import { W, txt, ring, drumstickCounter, iconButton } from '../ui.js';
import { save } from '../save.js';

// RTL HUD: player 1 on the right (score, pause), drumsticks top left, wave / boss bar top center.
// Player 2 mirrored on the left under the drumsticks.
export default class HUD extends Phaser.Scene {
  constructor() { super('HUD'); }
  create(data) {
    this.g = data.game;
    const g = this.g;
    this.cache = {};
    this._wave = null; this._total = 1;
    this.pauseBtn = iconButton(this, W - 70, 66, 'icon_pause', () => g.pauseGame(), 96);
    this.drum = drumstickCounter(this, 70, 62, save.data.drumsticks, 46);

    this.blocks = g.ps.map((p) => this.playerBlock(p));

    // wave / boss bar
    this.waveText = txt(this, W / 2, 46, '', 44, { weight: 900 });
    this.barBg = this.add.graphics();
    this.bar = this.add.graphics();
    this.bossName = txt(this, W / 2, 44, 'האם הגדולה', 42, { weight: 900, color: '#ff9a7a' }).setVisible(false);

    // touch: missile button bottom-left
    this.missileBtn = iconButton(this, 110, 970, 'missile', () => { g.hudMissileTap = true; }, 150);
    this.missileBtn.icon.setAngle(-90).setScale(0.85);
    this.missileCount = txt(this, 165, 1020, '', 40, { weight: 900, color: '#ffe08a' });
    this.missileBtn.setVisible(false); this.missileCount.setVisible(false);
  }

  playerBlock(p) {
    const right = p.i === 0;
    const x = right ? W - 150 : 60;
    const oy = right ? 0 : 74;
    const ox = right ? 1 : 0;
    const score = txt(this, x, 60 + oy, '0', 52, { weight: 900, ox, color: right ? '#ffffff' : '#bfe2ff' });
    const tag = this.g.nPlayers === 2 ? txt(this, right ? x : x, 112 + oy, right ? 'שחקן 1' : 'שחקן 2', 26, { weight: 800, ox, color: right ? '#ffc070' : '#9ad4ff' }) : null;
    const rowY = (this.g.nPlayers === 2 ? 180 : 150) + oy;
    const ringX = right ? W - 90 : 90;
    const wr = ring(this, ringX, rowY + 10, 92, 0.2, 'gift_green');
    const lv = txt(this, ringX, rowY + 70, '', 24, { weight: 800 });
    const lives = [], miss = [];
    for (let k = 0; k < 3; k++) {
      lives.push(this.add.image(right ? ringX - 90 - k * 58 : ringX + 90 + k * 58, rowY - 8, 'life_ship').setScale(0.45));
      miss.push(this.add.image(right ? ringX - 90 - k * 40 : ringX + 90 + k * 40, rowY + 46, 'missile').setScale(0.32).setAngle(-90));
    }
    return { p, score, tag, wr, lv, lives, miss, last: {} };
  }

  update() {
    const g = this.g;
    if (!g || !g.sys.isActive() && !g.sys.isPaused()) return;
    const touch = g.touchMode;
    this.drum.set(save.data.drumsticks);
    for (const b of this.blocks) {
      const p = b.p;
      if (b.last.score !== p.score) { b.score.setText(p.score.toLocaleString('en-US')); b.last.score = p.score; }
      const wk = p.weapon.type + p.weapon.lvl;
      if (b.last.w !== wk) {
        b.last.w = wk;
        b.wr.icon.setTexture('gift_' + p.weapon.type);
        b.wr.setFrac(p.weapon.lvl / 5);
        b.lv.setText('רמה ' + p.weapon.lvl);
        this.tweens.add({ targets: b.wr, scale: 1.25, duration: 120, yoyo: true });
      }
      const lives = Math.max(0, p.lives - (p.alive ? 0 : 0));
      b.lives.forEach((im, k) => im.setAlpha(k < lives ? 1 : 0.18));
      b.miss.forEach((im, k) => im.setAlpha(k < p.missiles ? 1 : 0.15));
      const dim = p.out ? 0.4 : 1;
      b.score.setAlpha(dim);
    }
    // wave or boss
    this.barBg.clear(); this.bar.clear();
    if (g.boss && g.boss.state !== 'enter') {
      this.waveText.setVisible(false); this.bossName.setVisible(true);
      const f = Math.max(0, g.boss.hp / g.boss.max);
      const w = 640, x0 = W / 2 - w / 2, y = 96;
      this.barBg.fillStyle(0x1a0b33, 0.9).fillRoundedRect(x0 - 6, y - 6, w + 12, 36, 14).lineStyle(3, 0xff8a5a, 1).strokeRoundedRect(x0 - 6, y - 6, w + 12, 36, 14);
      // RTL: drains from the left, full side on the right
      this.bar.fillStyle(f < 0.4 ? 0xff4a3a : 0xff9a2a, 1).fillRoundedRect(x0 + w * (1 - f), y, Math.max(8, w * f), 24, 10);
    } else {
      this.bossName.setVisible(false);
      const wv = Math.max(1, Math.min(g.plan.length, g.waveIdx + 1));
      this.waveText.setVisible(g.phase !== 'intro').setText(`גל ${wv}/${g.plan.length}`);
      if (g.phase === 'wave' || g.phase === 'between') {
        const w = 380, x0 = W / 2 - w / 2, y = 92;
        const total = this.totalFor(g);
        const f = g.phase === 'between' ? 0 : g.enemies.count() / total;
        this.barBg.fillStyle(0x1a0b33, 0.85).fillRoundedRect(x0 - 4, y - 4, w + 8, 22, 9);
        if (f > 0) this.bar.fillStyle(0xffc533, 1).fillRoundedRect(x0 + w * (1 - f), y, Math.max(6, w * f), 14, 6);
      }
    }
    const showM = touch && g.ps[0].alive;
    this.missileBtn.setVisible(showM); this.missileCount.setVisible(showM);
    if (showM) { this.missileCount.setText(String(g.ps[0].missiles)); this.missileBtn.setAlpha(g.ps[0].missiles > 0 ? 1 : 0.45); }
  }
  totalFor(g) {
    if (this._wave !== g.waveIdx) { this._wave = g.waveIdx; this._total = Math.max(1, g.enemies.count()); }
    this._total = Math.max(this._total, g.enemies.count());
    return this._total;
  }
}
