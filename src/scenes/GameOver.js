import Phaser from 'phaser';
import { W, H, txt, title, panel, Button, Nav, go } from '../ui.js';
import { save } from '../save.js';
import { music, sfx } from '../audio.js';

export default class GameOver extends Phaser.Scene {
  constructor() { super('GameOver'); }
  create(data) {
    this._leaving = false;
    this.scene.setVisible(false, 'HUD');
    music.play('menu');
    const shade = this.add.rectangle(W / 2, H / 2, W, H, 0x05010f, 0);
    this.tweens.add({ targets: shade, fillAlpha: 0.72, duration: 300 });
    const box = this.add.container(W / 2, H / 2);
    box.add(panel(this, 180, 40, 980, 760));
    const mascot = this.add.image(-560, 40, 'mascot_laughing').setScale(2.6);
    box.add(mascot);
    this.tweens.add({ targets: mascot, angle: { from: -8, to: 8 }, duration: 260, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.tweens.add({ targets: mascot, y: 10, duration: 520, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    sfx.cluck(); this.time.delayedCall(180, () => sfx.cluck()); this.time.delayedCall(380, () => sfx.cluck());
    const t = title(this, 180, -230, 'המשחק נגמר', 110);
    box.add(t);
    box.add(txt(this, 180, -90, 'ניקוד', 40, { weight: 800, color: '#d9ccff' }));
    box.add(txt(this, 180, -20, (data.score || 0).toLocaleString('en-US'), 84, { weight: 900 }));
    const bestLine = data.record ? 'שיא חדש!' : 'שיא: ' + save.data.best.toLocaleString('en-US');
    const best = txt(this, 180, 80, bestLine, 46, { weight: 900, color: data.record ? '#7dffb0' : '#ffe08a' });
    box.add(best);
    if (data.record) this.tweens.add({ targets: best, scale: 1.12, duration: 420, yoyo: true, repeat: -1 });
    const b1 = new Button(this, 400, 270, 'נסה שוב', { kind: 'orange', w: 400, h: 120, onPress: () => go(this, 'Game', { level: data.level, players: data.players }) });
    const b2 = new Button(this, -40, 270, 'תפריט ראשי', { kind: 'purple', w: 400, h: 120, onPress: () => go(this, 'Menu') });
    box.add([b1, b2]);
    box.setScale(0.6).setAlpha(0);
    this.tweens.add({ targets: box, scale: 1, alpha: 1, duration: 380, ease: 'Back.easeOut' });
    this.nav = new Nav(this, [b1, b2], { onBack: () => go(this, 'Menu') });
  }
}
