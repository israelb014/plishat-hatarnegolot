import Phaser from 'phaser';
import { W, H, txt, title, background, go, enter, Button, Nav, iconButton, panel } from '../ui.js';
import { save } from '../save.js';
import { music, sfx } from '../audio.js';
import { VERSION, platform, isCoarse } from '../platform.js';

export default class Settings extends Phaser.Scene {
  constructor() { super('Settings'); }
  create() {
    this._leaving = false;
    enter(this);
    music.play('menu');
    background(this, 'purple_nebula', { dim: 0.25 });
    title(this, W / 2, 95, 'הגדרות', 96);
    panel(this, 1310, 560, 920, 720);
    panel(this, 480, 560, 760, 720);

    const rows = [
      { k: 'sound', label: 'צלילים' },
      { k: 'music', label: 'מוזיקה' },
    ];
    if (platform() === 'android' || isCoarse()) rows.push({ k: 'vibration', label: 'רטט' });
    const btns = rows.map((r, i) => {
      const y = 330 + i * 170;
      txt(this, 1560, y, r.label, 54, { ox: 1, weight: 800 });
      const b = new Button(this, 1130, y, ' ', { kind: 'orange', w: 330, h: 110, size: 44, onPress: () => { save.toggle(r.k); music.refresh(); this.paint(); sfx.click(); } });
      b.rowKey = r.k;
      if (r.k !== 'vibration') {
        b.ic = this.add.image(-110, 0, 'icon_sound_on').setScale(0.7);
        b.add(b.ic);
      }
      return b;
    });
    this.btns = btns;
    this.paint();

    // control hints
    txt(this, 480, 270, 'שליטה', 54, { weight: 900, color: '#ffd23a' });
    const hints = [
      ['שחקן 1', 'חיצים, רווח לירי, Enter לטיל'],
      ['שחקן 2', 'WASD, ירי F, טיל G'],
      ['בקר', 'סטיק, A או R2 לירי, B לטיל'],
      ['מגע', 'גוררים את האצבע, ירי אוטומטי'],
      ['השהיה', 'Esc או P או Start'],
    ];
    hints.forEach(([a, b], i) => {
      const y = 370 + i * 105;
      txt(this, 800, y, a, 36, { ox: 1, weight: 900, color: '#ffc070' });
      txt(this, 800, y + 42, b, 30, { ox: 1, weight: 500 });
    });

    txt(this, 1310, 850, 'גרסה ' + VERSION, 30, { weight: 500, color: '#b9a8ee' });
    const back = new Button(this, 1310, 990, 'חזרה', { kind: 'orange', w: 380, h: 110, onPress: () => go(this, 'Menu') });
    this.nav = new Nav(this, [...btns, back], { onBack: () => go(this, 'Menu') });
  }
  paint() {
    for (const b of this.btns) {
      const on = save.setting(b.rowKey);
      b.label.setText(on ? 'פועל' : 'כבוי');
      b.label.x = b.ic ? 30 : 0;
      b.bg.setTint(on ? 0xffffff : 0x6f5f95);
      if (b.ic) b.ic.setTexture(on ? 'icon_sound_on' : 'icon_sound_off');
    }
  }
}
