import Phaser from 'phaser';
import { W, H, title, background, go, enter, Button, Nav, drumstickCounter, showDialog, txt } from '../ui.js';
import { save } from '../save.js';
import { music } from '../audio.js';
import { platform, checkForUpdate, plugin } from '../platform.js';

let updateChecked = false;

export default class Menu extends Phaser.Scene {
  constructor() { super('Menu'); }
  create() {
    this._leaving = false;
    enter(this);
    music.play('menu');
    background(this, 'earth', { dim: 0.2 });

    // title + mascot
    const logo = this.add.image(W / 2, 175, 'mascot_logo_ring').setScale(1.2);
    this.tweens.add({ targets: logo, y: 160, duration: 1600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    title(this, W / 2, 355, 'פלישת התרנגולות', 132);
    const mascot = this.add.image(330, 760, 'mascot_laughing').setScale(2.2);
    this.tweens.add({ targets: mascot, angle: { from: -5, to: 5 }, duration: 1300, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    const ch = this.add.image(1600, 720, 'chicken_wings_up').setScale(1.15);
    let flap = false;
    this.time.addEvent({ delay: 150, loop: true, callback: () => { flap = !flap; ch.setTexture(flap ? 'chicken_wings_down' : 'chicken_wings_up'); } });
    this.tweens.add({ targets: ch, y: 690, x: 1630, duration: 1100, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    const ship = this.add.image(1620, 940, 'p1_ship').setScale(1);
    this.tweens.add({ targets: ship, y: 925, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });

    // drumsticks total, top (RTL: currency on the left)
    drumstickCounter(this, 90, 70, save.data.drumsticks, 52);

    const y0 = 585, gap = 125;
    const b1 = new Button(this, W / 2, y0, 'שחקן אחד', { kind: 'orange', icon: 'icon_user', iconX: 200, iconSize: 78, labelX: -20, onPress: () => go(this, 'Map', { players: 1 }) });
    const b2 = new Button(this, W / 2, y0 + gap, 'שני שחקנים', { kind: 'orange', icon: 'icon_two_users', iconX: 200, iconSize: 78, labelX: -20, onPress: () => go(this, 'TwoPlayer') });
    const b3 = new Button(this, W / 2, y0 + gap * 2, 'האנגר', { kind: 'purple', icon: 'icon_wrench', iconX: 200, iconSize: 78, labelX: -20, onPress: () => go(this, 'Hangar', { from: 'Menu' }) });
    const b4 = new Button(this, W / 2, y0 + gap * 3, 'הגדרות', { kind: 'purple', icon: 'icon_settings', iconX: 200, iconSize: 78, labelX: -20, onPress: () => go(this, 'Settings') });
    const items = [b1, b2, b3, b4];
    [b1, b2, b3, b4].forEach((b, i) => { b.setAlpha(0); b.x += 80; this.tweens.add({ targets: b, alpha: 1, x: W / 2, duration: 380, delay: 120 + i * 80, ease: 'Back.easeOut' }); });
    if (platform() === 'web') {
      const d = new Button(this, W - 210, H - 80, 'הורדה למחשב ולטלפון', { kind: 'blue', w: 360, h: 90, size: 32, onPress: () => { window.location.href = './download.html'; } });
      items.push(d);
    }
    // best score
    if (save.data.best > 0) {
      const tr = this.add.image(W - 250, 70, 'icon_trophy').setScale(0.7);
      txt(this, W - 300, 70, 'שיא: ' + save.data.best.toLocaleString('en-US'), 40, { ox: 1, color: '#ffe08a' });
      tr.x = W - 80;
    }
    this.nav = new Nav(this, items, {
      onBack: () => { if (platform() === 'android') plugin('App')?.exitApp(); },
    });

    if (!updateChecked) {
      updateChecked = true;
      checkForUpdate((u) => {
        showDialog(this.scene.isActive() ? this : this.scene.get('Menu'), {
          title: 'גרסה חדשה זמינה',
          text: `גרסה ${u.version} מוכנה להורדה.\nלעדכן עכשיו?`,
          buttons: [
            { label: 'עדכן עכשיו', kind: 'orange', onPress: (dlg) => {
              dlg.setText('מוריד את העדכון...\nזה יכול לקחת דקה.');
              dlg.btns.forEach((b) => b.setVisible(false));
              Promise.resolve(u.apply((p) => dlg.setText(`מוריד את העדכון... ${Math.round(p)}%`)))
                .then(() => { if (platform() === 'android') dlg.close(); })
                .catch(() => { dlg.setText('ההורדה נכשלה. ננסה שוב בפעם הבאה.'); this.time.delayedCall(2500, () => dlg.close()); });
            } },
            { label: 'אחר כך', kind: 'purple' },
          ],
        });
      });
    }
  }
}
