import Phaser from 'phaser';
import { W, H, txt, title, background, go, enter, Button, Nav, iconButton, drumstickCounter, panel, ring } from '../ui.js';
import { save, UPGRADES } from '../save.js';
import { music, sfx } from '../audio.js';

const CARDS = [
  { k: 'weapon', icon: 'gift_red' },
  { k: 'shield', icon: 'shield_bubble' },
  { k: 'speed', icon: 'laser_blue' },
  { k: 'missiles', icon: 'missile' },
];

export default class Hangar extends Phaser.Scene {
  constructor() { super('Hangar'); }
  create(data) {
    this._leaving = false;
    this.from = data?.from || 'Menu';
    this.players = data?.players || 1;
    enter(this);
    music.play('menu');
    background(this, 'blue_nebula', { dim: 0.2 });
    title(this, W / 2, 95, 'האנגר', 96);
    this.counter = drumstickCounter(this, 90, 70, save.data.drumsticks, 52);

    // ship on the platform (left side; cards on the right, RTL)
    const px = 470, py = 640;
    const glow = this.add.image(px, py + 40, 'glow').setTint(0x6ab8ff).setBlendMode(Phaser.BlendModes.ADD).setScale(5, 2.4).setAlpha(0.55);
    this.tweens.add({ targets: glow, alpha: 0.3, duration: 1200, yoyo: true, repeat: -1 });
    this.add.image(px, py + 110, 'hangar_platform').setScale(2.4);
    const ship = this.add.image(px, py - 60, 'p1_ship').setScale(1.3);
    this.tweens.add({ targets: ship, y: py - 90, duration: 1500, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.tweens.add({ targets: ship, angle: { from: -6, to: 6 }, duration: 2400, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.tweens.add({ targets: ship, scaleX: { from: 1.3, to: 1.12 }, duration: 2400, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });

    this.cards = [];
    const buys = [];
    CARDS.forEach((c, i) => {
      const col = i % 2, row = Math.floor(i / 2);
      const x = 1530 - col * 620, y = 380 + row * 400;
      const card = this.add.container(x, y);
      card.add(panel(this, 0, 0, 580, 360));
      const u = UPGRADES[c.k];
      card.add(txt(this, 105, -115, u.name, 56, { weight: 900, color: '#ffd23a' }));
      card.add(txt(this, 105, -45, u.desc, 28, { weight: 500, color: '#d9ccff', wrap: 330 }));
      const rg = ring(this, -175, -40, 150, 0, c.icon);
      if (c.icon === 'laser_blue' || c.icon === 'missile') rg.icon.setAngle(-90);
      card.add(rg);
      const lvl = txt(this, -175, 62, '', 30, { weight: 800 });
      card.add(lvl);
      const buy = new Button(this, 0, 0, ' ', { kind: 'orange', w: 330, h: 96, size: 40, onPress: () => this.buy(c.k) });
      buy.coin = this.add.image(95, -2, 'coin_drumstick').setScale(0.56);
      buy.add(buy.coin);
      buy.label.x = -30;
      card.add(buy);
      buy.x = 105; buy.y = 110;
      this.cards.push({ c, rg, lvl, buy });
      buys.push(buy);
    });
    const back = iconButton(this, W - 90, 90, 'icon_back', () => this.leave());
    let play = null;
    if (this.from === 'Map' || this.from === 'Results') {
      play = new Button(this, 470, 980, 'למפה', { kind: 'orange', w: 360, h: 110, onPress: () => go(this, 'Map', { players: this.players }) });
    }
    this.refresh();
    this.nav = new Nav(this, [...buys, back, ...(play ? [play] : [])], { onBack: () => this.leave() });
  }
  leave() {
    if (this.from === 'Map' || this.from === 'Results') go(this, 'Map', { players: this.players });
    else go(this, 'Menu');
  }
  refresh() {
    this.counter.set(save.data.drumsticks);
    for (const { c, rg, lvl, buy } of this.cards) {
      const u = UPGRADES[c.k];
      const lv = save.data.upgrades[c.k];
      rg.setFrac(lv / u.max);
      lvl.setText(`רמה ${lv}/${u.max}`);
      const price = save.upgradePrice(c.k);
      if (price == null) {
        buy.setLabel('מקסימום'); buy.coin.setVisible(false); buy.label.x = 0; buy.setEnabled(false);
      } else {
        buy.setLabel(String(price)); buy.coin.setVisible(true); buy.label.x = -30;
        buy.setEnabled(save.data.drumsticks >= price);
      }
    }
  }
  buy(k) {
    if (save.buy(k)) {
      sfx.powerup();
      const card = this.cards.find((x) => x.c.k === k);
      this.tweens.add({ targets: card.rg, scale: 1.25, duration: 160, yoyo: true, ease: 'Back.easeOut' });
      this.refresh();
    }
  }
}
