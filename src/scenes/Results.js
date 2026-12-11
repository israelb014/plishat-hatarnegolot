import Phaser from 'phaser';
import { W, H, txt, panel, Button, Nav, go, ring } from '../ui.js';
import { sfx } from '../audio.js';

export default class Results extends Phaser.Scene {
  constructor() { super('Results'); }
  create(data) {
    this._leaving = false;
    this.scene.setVisible(false, 'HUD');
    const shade = this.add.rectangle(W / 2, H / 2, W, H, 0x05010f, 0);
    this.tweens.add({ targets: shade, fillAlpha: 0.6, duration: 300 });
    const box = this.add.container(W / 2, H / 2 + 40);
    box.add(panel(this, 0, 0, 1100, 820));
    // banner
    const ban = this.add.image(0, -420, 'banner').setScale(3.4);
    const bt = txt(this, 0, -440, 'השלב הושלם!', 72, { weight: 900, color: '#fff3c0', stroke: '#13306b' });
    box.add([ban, bt]);
    // stars pop in
    const stars = [];
    for (let i = 0; i < 3; i++) {
      const x = (1 - i) * 190, y = -230 + (i === 1 ? -30 : 0);
      box.add(this.add.image(x, y, 'star_empty').setScale(1.5));
      const s = this.add.image(x, y, 'star_filled').setScale(0).setAngle(-30);
      box.add(s); stars.push(s);
    }
    for (let i = 0; i < data.stars; i++) {
      this.time.delayedCall(500 + i * 380, () => {
        sfx.star(i);
        this.tweens.add({ targets: stars[i], scale: 1.6, angle: 0, duration: 380, ease: 'Back.easeOut' });
        const fl = this.add.image(W / 2 + stars[i].x, H / 2 + 40 + stars[i].y, 'glow').setBlendMode(Phaser.BlendModes.ADD).setScale(0.5).setTint(0xffe27a);
        this.tweens.add({ targets: fl, scale: 3.5, alpha: 0, duration: 500, onComplete: () => fl.destroy() });
      });
    }
    // score, drumsticks, accuracy
    const sx = 230;
    box.add(txt(this, sx, -60, 'ניקוד', 40, { weight: 800, color: '#d9ccff' }));
    const sc = txt(this, sx, 0, '0', 72, { weight: 900, color: '#ffffff' });
    box.add(sc);
    const tw = { v: 0 };
    this.tweens.add({ targets: tw, v: data.score, duration: 1100, delay: 400, ease: 'Cubic.easeOut', onUpdate: () => sc.setText(Math.round(tw.v).toLocaleString('en-US')) });
    if (data.players === 2) box.add(txt(this, sx, 60, `שחקן 1: ${data.scores[0].toLocaleString('en-US')}   שחקן 2: ${data.scores[1].toLocaleString('en-US')}`, 28, { weight: 500, color: '#cdbaff' }));
    box.add(this.add.image(sx + 60, 140, 'coin_drumstick').setScale(0.7));
    box.add(txt(this, sx - 20, 140, String(data.drumsticks), 52, { weight: 900, color: '#ffe08a', ox: 1 }));
    const acc = Math.round(data.accuracy * 100);
    const rg = ring(this, -260, 30, 230, 0);
    box.add(rg);
    const at = txt(this, -260, 30, '0%', 56, { weight: 900 });
    box.add(at);
    box.add(txt(this, -260, 175, 'דיוק', 40, { weight: 800, color: '#d9ccff' }));
    const ta = { v: 0 };
    this.tweens.add({ targets: ta, v: acc, duration: 1100, delay: 500, onUpdate: () => { rg.setFrac(ta.v / 100); at.setText(Math.round(ta.v) + '%'); } });

    const b1 = new Button(this, 220, 310, 'המשך', { kind: 'orange', w: 420, h: 120, onPress: () => go(this, 'Map', { players: data.players }) });
    const b2 = new Button(this, -220, 310, 'האנגר', { kind: 'purple', w: 420, h: 120, icon: 'icon_wrench', iconX: 130, iconSize: 70, labelX: -20, onPress: () => go(this, 'Hangar', { from: 'Results', players: data.players }) });
    box.add([b1, b2]);
    box.setScale(0.6).setAlpha(0);
    this.tweens.add({ targets: box, scale: 1, alpha: 1, duration: 360, ease: 'Back.easeOut' });
    this.nav = new Nav(this, [b1, b2], {});
  }
}
