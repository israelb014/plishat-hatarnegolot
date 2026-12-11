import Phaser from 'phaser';
import { W, H, title, background, go, txt } from '../ui.js';
import { input } from '../input.js';

export default class Splash extends Phaser.Scene {
  constructor() { super('Splash'); }
  create() {
    this._leaving = false;
    background(this, 'earth', { dim: 0.45 });
    const logo = this.add.image(W / 2, H / 2 - 110, 'mascot_logo_ring').setScale(0.2).setAlpha(0);
    const glow = this.add.image(W / 2, H / 2 - 110, 'glow').setTint(0xffa63a).setBlendMode(Phaser.BlendModes.ADD).setScale(0).setAlpha(0.7);
    this.tweens.add({ targets: logo, scale: 2.3, alpha: 1, duration: 900, ease: 'Back.easeOut' });
    this.tweens.add({ targets: glow, scale: 6, duration: 1100, ease: 'Sine.easeOut' });
    this.tweens.add({ targets: logo, angle: { from: -4, to: 4 }, duration: 1400, yoyo: true, repeat: -1, ease: 'Sine.easeInOut', delay: 900 });
    const t = title(this, W / 2, H / 2 + 230, 'פלישת התרנגולות', 150).setScale(0.3).setAlpha(0);
    this.tweens.add({ targets: t, scale: 1, alpha: 1, duration: 700, delay: 550, ease: 'Back.easeOut' });
    const by = txt(this, W / 2, H - 60, 'IB Fix', 30, { weight: 500, color: '#cdbaff' }).setAlpha(0);
    this.tweens.add({ targets: by, alpha: 0.8, duration: 600, delay: 1200 });
    this.time.delayedCall(2600, () => go(this, 'Menu'));
    this.input.on('pointerdown', () => { if (this.time.now > 600) go(this, 'Menu'); });
    this.cameras.main.fadeIn(400, 7, 3, 26);
  }
  update() {
    if (input.nav.ok || input.nav.back) go(this, 'Menu');
  }
}
