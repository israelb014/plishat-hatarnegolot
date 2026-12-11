import Phaser from 'phaser';
import { W, H, txt, title, background, go, enter, Button, Nav, iconButton } from '../ui.js';
import { input } from '../input.js';
import { music } from '../audio.js';
import { isCoarse, platform } from '../platform.js';

export default class TwoPlayer extends Phaser.Scene {
  constructor() { super('TwoPlayer'); }
  create() {
    this._leaving = false;
    enter(this);
    music.play('menu');
    background(this, 'blue_nebula', { dim: 0.2 });
    title(this, W / 2, 100, 'שני שחקנים', 96);
    this.slots = [];
    [[1360, 'p1', 'שחקן 1', 0xffa040], [560, 'p2', 'שחקן 2', 0x5ab0ff]].forEach(([x, key, label, col], i) => {
      const glow = this.add.image(x, 640, 'glow').setTint(col).setBlendMode(Phaser.BlendModes.ADD).setScale(5.5, 2.6).setAlpha(0.5);
      this.tweens.add({ targets: glow, alpha: 0.25, duration: 1100 + i * 200, yoyo: true, repeat: -1 });
      this.add.image(x, 720, 'hangar_platform').setScale(2.3);
      const ship = this.add.image(x, 540, key + '_ship').setScale(1.25);
      this.tweens.add({ targets: ship, y: 510, duration: 1400 + i * 150, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      txt(this, x, 290, label, 64, { weight: 900, color: i ? '#9ad4ff' : '#ffc070' });
      const kb = this.add.image(x + 60, 860, 'icon_keyboard').setScale(0.95);
      const pad = this.add.image(x - 60, 860, 'icon_gamepad').setScale(0.95);
      const keys = txt(this, x, 950, i ? 'WASD  F  G' : 'חיצים  רווח  Enter', 32, { weight: 500, color: '#d9ccff' });
      this.slots.push({ kb, pad, keys });
    });
    this.note = txt(this, W / 2, 1010, '', 34, { weight: 800, color: '#ffb0a0' });
    this.touchOnly = isCoarse() && platform() !== 'desktop';
    const startB = new Button(this, W / 2, 870, 'התחל', { kind: 'orange', w: 420, h: 130, onPress: () => { if (this.canStart()) go(this, 'Map', { players: 2 }); } });
    this.startB = startB;
    const back = iconButton(this, W - 90, 90, 'icon_back', () => go(this, 'Menu'));
    this.nav = new Nav(this, [startB, back], { onBack: () => go(this, 'Menu') });
  }
  canStart() { return !this.touchOnly || input.pads.length >= 2; }
  update() {
    const n = input.pads.length;
    this.slots.forEach((s, i) => {
      const hasPad = n > i;
      s.pad.setAlpha(hasPad ? 1 : 0.28);
      s.kb.setAlpha(this.touchOnly ? 0.28 : 1);
      s.keys.setVisible(!this.touchOnly);
    });
    const ok = this.canStart();
    this.startB.setEnabled(ok);
    this.note.setText(ok ? (n < 2 ? 'אפשר לשחק עם מקלדת אחת או לחבר בקרים' : 'שני בקרים מחוברים') : 'במסך מגע צריך לחבר שני בקרים כדי לשחק בשניים');
  }
}
