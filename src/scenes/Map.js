import Phaser from 'phaser';
import { W, H, txt, title, background, go, enter, Button, Nav, iconButton, drumstickCounter } from '../ui.js';
import { save } from '../save.js';
import { music, sfx } from '../audio.js';

// Level 1 on the right (RTL), the path curls to the left and ends at the boss planet.
const NODES = [
  [1740, 820], [1530, 650], [1330, 820], [1120, 650], [930, 800],
  [740, 610], [560, 770], [380, 590], [220, 760], [300, 420],
];
const BOSS_NODE = [560, 280];

export default class MapScene extends Phaser.Scene {
  constructor() { super('Map'); }
  create(data) {
    this._leaving = false;
    this.players = data?.players || 1;
    enter(this);
    music.play('menu');
    background(this, 'purple_nebula', { dim: 0.15 });
    title(this, W / 2 + 120, 95, 'מפת הגלקסיה', 84);
    drumstickCounter(this, 90, 70, save.data.drumsticks, 48);

    // dotted path through all nodes (Catmull-Rom)
    const pts = [...NODES, BOSS_NODE].map(([x, y]) => new Phaser.Math.Vector2(x, y));
    const curve = new Phaser.Curves.Spline(pts);
    const g = this.add.graphics();
    const total = curve.getLength();
    const unlockedT = (save.data.unlocked - 1) / (pts.length - 1);
    for (let d = 0; d < total; d += 26) {
      const t = d / total;
      const p = curve.getPointAt(t);
      const lit = t <= unlockedT + 0.001;
      g.fillStyle(lit ? 0xffc533 : 0x9a86d8, lit ? 0.95 : 0.45).fillCircle(p.x, p.y, lit ? 7 : 5);
    }

    const buttons = [];
    let focusBtn = null;
    NODES.forEach(([x, y], i) => {
      const lv = i + 1;
      const locked = lv > save.data.unlocked;
      const boss = lv === 5 || lv === 10;
      const key = 'planet_' + String(lv).padStart(2, '0');
      const node = new Button(this, x, y, '', { square: true, w: 170, h: 170, icon: key, iconSize: boss ? 175 : 155, onPress: () => this.startLevel(lv, locked) });
      node.bg.setVisible(false);
      node.glow.setPosition(0, 0);
      if (locked) {
        node.icon.setTint(0x55506a);
        const lock = this.add.image(0, 0, 'icon_lock').setScale(0.75);
        node.add(lock);
      } else {
        this.tweens.add({ targets: node.icon, angle: 360, duration: 30000 + i * 3000, repeat: -1 });
      }
      const label = txt(this, x, y - 112, boss ? `שלב ${lv} - בוס` : `שלב ${lv}`, 34, { weight: 800, color: locked ? '#a79ccc' : '#ffffff' });
      label.setDepth(2);
      // stars under completed planets
      const st = save.data.stars[lv] | 0;
      if (st > 0) {
        for (let s = 0; s < 3; s++) {
          this.add.image(x + (s - 1) * 46, y + 105 + (s === 1 ? 8 : 0), s < st ? 'star_filled' : 'star_empty').setScale(0.42);
        }
      }
      buttons.push(node);
      if (lv === Math.min(save.data.unlocked, 10)) focusBtn = node;
    });
    // final boss planet (part of level 10)
    const bossLocked = save.data.unlocked < 10;
    const bp = this.add.image(BOSS_NODE[0], BOSS_NODE[1], 'planet_boss').setScale(1.25);
    if (bossLocked) bp.setTint(0x6a5a7a);
    this.tweens.add({ targets: bp, scale: 1.33, duration: 1200, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    txt(this, BOSS_NODE[0], BOSS_NODE[1] - 120, 'האם הגדולה', 38, { color: '#ff8a7a' });

    // ship marker hovering over the current level
    if (focusBtn) {
      const m = this.add.image(focusBtn.x + 120, focusBtn.y + 10, 'p1_ship').setScale(0.45).setAngle(-15);
      this.tweens.add({ targets: m, y: m.y - 14, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }

    const back = iconButton(this, W - 90, 90, 'icon_back', () => go(this, 'Menu'));
    const hang = new Button(this, 150, H - 80, 'האנגר', { kind: 'purple', w: 260, h: 100, icon: 'icon_wrench', iconX: 80, iconSize: 64, labelX: -25, size: 40, onPress: () => go(this, 'Hangar', { from: 'Map', players: this.players }) });
    this.nav = new Nav(this, [...buttons, back, hang], { initial: focusBtn || buttons[0], onBack: () => go(this, 'Menu') });
  }
  startLevel(lv, locked) {
    if (locked) { sfx.move(); return; }
    go(this, 'Game', { level: lv, players: this.players });
  }
}
