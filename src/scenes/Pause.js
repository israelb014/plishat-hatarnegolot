import Phaser from 'phaser';
import { W, H, txt, panel, Button, Nav, go } from '../ui.js';
import { save } from '../save.js';

export default class Pause extends Phaser.Scene {
  constructor() { super('Pause'); }
  create(data) {
    this._leaving = false;
    this.data0 = data;
    const shade = this.add.rectangle(W / 2, H / 2, W, H, 0x05010f, 0).setInteractive();
    this.tweens.add({ targets: shade, fillAlpha: 0.65, duration: 180 });
    const box = this.add.container(W / 2, H / 2);
    box.add(panel(this, 0, 0, 760, 820));
    box.add(txt(this, 0, -320, 'הפסקה', 84, { weight: 900, color: '#ffd23a' }));
    const mk = (y, label, kind, fn) => { const b = new Button(this, 0, y, label, { kind, w: 500, h: 116, onPress: fn }); box.add(b); return b; };
    const b1 = mk(-170, 'המשך', 'orange', () => this.resume());
    const b2 = mk(-30, 'התחל מחדש', 'purple', () => { save.write(); go(this, 'Game', { level: data.level, players: data.players }); });
    const b3 = mk(110, 'מפה', 'purple', () => { save.write(); go(this, 'Map', { players: data.players }); });
    const b4 = mk(250, 'תפריט ראשי', 'red', () => { save.write(); go(this, 'Menu'); });
    box.setScale(0.7).setAlpha(0);
    this.tweens.add({ targets: box, scale: 1, alpha: 1, duration: 220, ease: 'Back.easeOut' });
    this.nav = new Nav(this, [b1, b2, b3, b4], { onBack: () => this.resume() });
    this.openedAt = this.time.now;
  }
  resume() {
    if (this._leaving || this.time.now - this.openedAt < 150) return;
    this._leaving = true;
    this.scene.resume('HUD');
    this.scene.resume('Game');
    this.scene.stop();
  }
}
