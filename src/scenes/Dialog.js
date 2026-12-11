import Phaser from 'phaser';
import { W, H, txt, panel, Button, Nav } from '../ui.js';

// data: { title, text, buttons: [{ label, kind, onPress(dialog) }] }
export default class Dialog extends Phaser.Scene {
  constructor() { super('Dialog'); }
  create(data) {
    this._leaving = false;
    const shade = this.add.rectangle(W / 2, H / 2, W, H, 0x05010f, 0.7).setInteractive();
    shade.alpha = 0;
    this.tweens.add({ targets: shade, alpha: 0.7, duration: 200 });
    const box = this.add.container(W / 2, H / 2);
    const p = panel(this, 0, 0, 1000, 560);
    const t = txt(this, 0, -170, data.title || '', 72, { weight: 900, color: '#ffd23a' });
    this.body = txt(this, 0, -40, data.text || '', 42, { weight: 500, wrap: 820 });
    box.add([p, t, this.body]);
    const bs = data.buttons || [{ label: 'אישור' }];
    const btns = bs.map((b, i) => {
      const x = bs.length === 1 ? 0 : (i === 0 ? 220 : -220);
      const btn = new Button(this, x, 150, b.label, { w: 380, h: 116, kind: b.kind || (i === 0 ? 'orange' : 'purple'), onPress: () => (b.onPress ? b.onPress(this) : this.close()) });
      box.add(btn);
      return btn;
    });
    this.btns = btns;
    box.setScale(0.6).setAlpha(0);
    this.tweens.add({ targets: box, scale: 1, alpha: 1, duration: 260, ease: 'Back.easeOut' });
    this.nav = new Nav(this, btns, { onBack: data.cancelable === false ? null : () => this.close() });
  }
  setText(s) { this.body.setText(s); }
  close() { this.scene.stop(); }
}
