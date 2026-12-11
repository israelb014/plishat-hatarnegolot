// Shared UI: Hebrew text, gold titles, nine-slice buttons and panels, keyboard/gamepad focus navigation,
// backgrounds with parallax stars, scene transitions and a modal dialog.
import Phaser from 'phaser';
import { input } from './input.js';
import { sfx } from './audio.js';

export const W = 1920, H = 1080;
export const FONT = 'Rubik, Arial, sans-serif';

export function txt(scene, x, y, str, size = 48, o = {}) {
  const t = scene.add.text(x, y, str, {
    fontFamily: FONT, fontSize: size + 'px', fontStyle: String(o.weight || 800),
    color: o.color || '#ffffff', stroke: o.stroke ?? '#2a0f4f', strokeThickness: o.strokeThickness ?? Math.round(size * 0.12),
    align: o.align || 'center', rtl: true, padding: { x: Math.round(size * 0.2), y: Math.round(size * 0.12) },
    wordWrap: o.wrap ? { width: o.wrap, useAdvancedWrap: true } : undefined, lineSpacing: o.lineSpacing || 0,
  });
  t.setOrigin(o.ox ?? 0.5, o.oy ?? 0.5);
  if (o.shadow !== false) t.setShadow(0, Math.round(size * 0.06), 'rgba(10,0,30,0.65)', Math.round(size * 0.1), true, true);
  return t;
}

// Rubik 900, gold vertical gradient, thick dark purple stroke, soft glow.
export function title(scene, x, y, str, size = 140) {
  const t = scene.add.text(x, y, str, {
    fontFamily: FONT, fontSize: size + 'px', fontStyle: '900', color: '#ffd23a',
    stroke: '#2b0b52', strokeThickness: Math.round(size * 0.16), rtl: true, align: 'center',
    padding: { x: Math.round(size * 0.35), y: Math.round(size * 0.3) },
  }).setOrigin(0.5);
  t.setShadow(0, 0, 'rgba(255,170,40,0.85)', Math.round(size * 0.28), true, false);
  const g = t.context.createLinearGradient(0, t.padding.top || size * 0.3, 0, t.height - (t.padding.bottom || size * 0.3));
  g.addColorStop(0, '#fff8c4');
  g.addColorStop(0.45, '#ffd23a');
  g.addColorStop(0.75, '#ff9d1a');
  g.addColorStop(1, '#e06a00');
  t.setFill(g);
  return t;
}

// ---- backgrounds: blurred cover image + 3 parallax star layers ----
export function background(scene, key, opts = {}) {
  const img = scene.add.image(W / 2, H / 2, 'bgb_' + key).setDisplaySize(W, H).setDepth(-100);
  const dark = scene.add.rectangle(W / 2, H / 2, W, H, 0x07031a, opts.dim ?? 0.25).setDepth(-99);
  const layers = [
    scene.add.tileSprite(W / 2, H / 2, W, H, 'stars1').setDepth(-98).setAlpha(0.55),
    scene.add.tileSprite(W / 2, H / 2, W, H, 'stars2').setDepth(-97).setAlpha(0.8),
    scene.add.tileSprite(W / 2, H / 2, W, H, 'stars3').setDepth(-96),
  ];
  const speeds = [6, 14, 30].map((s) => s * (opts.speed ?? 1));
  const upd = (_t, dt) => { layers.forEach((l, i) => { l.tilePositionY -= speeds[i] * dt / 1000; }); };
  scene.events.on('update', upd);
  scene.events.once('shutdown', () => scene.events.off('update', upd));
  return {
    img, dark, layers,
    setKey(k) { img.setTexture('bgb_' + k); },
    setSpeed(m) { [6, 14, 30].forEach((s, i) => { speeds[i] = s * m; }); },
  };
}

// ---- transitions: fade + slight zoom ----
export function go(scene, key, data) {
  if (scene._leaving) return;
  scene._leaving = true;
  const cam = scene.cameras.main;
  scene.tweens.add({ targets: cam, zoom: 1.05, duration: 260, ease: 'Sine.easeIn' });
  cam.fadeOut(260, 7, 3, 26);
  cam.once('camerafadeoutcomplete', () => {
    for (const k of ['Game', 'HUD', 'Pause', 'Results', 'GameOver', 'Dialog']) {
      if (k === scene.scene.key) continue;
      const st = scene.scene.get(k)?.sys.settings.status;
      if (st >= Phaser.Scenes.START && st <= Phaser.Scenes.SLEEPING) scene.scene.stop(k);
    }
    scene.scene.start(key, data);
  });
}
export function enter(scene) {
  const cam = scene.cameras.main;
  cam.setZoom(1.05);
  cam.fadeIn(300, 7, 3, 26);
  scene.tweens.add({ targets: cam, zoom: 1, duration: 340, ease: 'Sine.easeOut' });
}

// ---- panels and buttons ----
export function panel(scene, x, y, w, h, s = 2) {
  return scene.add.nineslice(x, y, 'panel', null, w / s, h / s, 34, 34, 34, 34).setScale(s);
}

export class Button extends Phaser.GameObjects.Container {
  constructor(scene, x, y, label, o = {}) {
    super(scene, x, y);
    this.w = o.w || 520; this.h = o.h || 124;
    const s = o.s || 1.6;
    this.kind = o.kind || 'orange';
    this.bg = o.square
      ? scene.add.image(0, 0, 'button_square').setDisplaySize(this.w, this.h)
      : scene.add.nineslice(0, 0, 'button_' + this.kind, null, this.w / s, this.h / s, 30, 30, 28, 30).setScale(s);
    this.glow = scene.add.graphics();
    this.add([this.glow, this.bg]);
    if (o.icon) {
      this.icon = scene.add.image(o.iconX ?? 0, o.iconY ?? 0, o.icon);
      const isz = o.iconSize || this.h * 0.62;
      this.icon.setScale(isz / Math.max(this.icon.width, this.icon.height));
      this.add(this.icon);
    }
    if (label) {
      this.label = txt(scene, o.labelX ?? 0, o.labelY ?? -3, label, o.size || Math.round(this.h * 0.4), { weight: 800 });
      this.add(this.label);
    }
    this.onPress = o.onPress || (() => {});
    this.enabled = true;
    this.focused = false;
    this.setSize(this.w, this.h);
    this.setInteractive({ useHandCursor: true });
    this.on('pointerover', () => { if (this.nav) this.nav.focus(this); });
    this.on('pointerdown', () => { this.squash(); });
    this.on('pointerup', () => { this.press(); });
    scene.add.existing(this);
    this.drawGlow();
  }
  drawGlow() {
    const g = this.glow; g.clear();
    if (!this.focused) return;
    const w = this.w + 26, h = this.h + 26, r = Math.min(40, h / 2);
    g.lineStyle(18, 0xffc83a, 0.22).strokeRoundedRect(-w / 2, -h / 2, w, h, r);
    g.lineStyle(6, 0xffe27a, 0.95).strokeRoundedRect(-w / 2 + 4, -h / 2 + 4, w - 8, h - 8, r - 4);
  }
  setFocus(f) {
    if (this.focused === f) return;
    this.focused = f;
    this.drawGlow();
    this.focusTween?.stop();
    this.focusTween = this.scene.tweens.add({ targets: this, scale: f ? 1.08 : 1, duration: 140, ease: 'Back.easeOut' });
    if (f) {
      this.glowTween?.stop();
      this.glowTween = this.scene.tweens.add({ targets: this.glow, alpha: { from: 1, to: 0.45 }, duration: 600, yoyo: true, repeat: -1 });
    } else { this.glowTween?.stop(); this.glow.setAlpha(1); }
  }
  setEnabled(e) {
    this.enabled = e;
    this.bg.setTint(e ? 0xffffff : 0x777788);
    this.bg.setAlpha(e ? 1 : 0.75);
    this.icon?.setAlpha(e ? 1 : 0.6);
    this.label?.setAlpha(e ? 1 : 0.65);
    return this;
  }
  setLabel(s) { this.label?.setText(s); return this; }
  squash() {
    this.scene.tweens.add({ targets: this, scaleX: (this.focused ? 1.08 : 1) * 1.06, scaleY: (this.focused ? 1.08 : 1) * 0.88, duration: 70, yoyo: true, ease: 'Quad.easeOut' });
  }
  press() {
    if (!this.enabled) { sfx.move(); this.scene.tweens.add({ targets: this, x: this.x + 10, duration: 50, yoyo: true, repeat: 2 }); return; }
    if (this.scene._leaving) return;
    sfx.click();
    this.squash();
    this.onPress(this);
  }
}

// Spatial keyboard / gamepad focus between buttons, plus a back action.
export class Nav {
  constructor(scene, items = [], o = {}) {
    this.scene = scene; this.items = []; this.cur = null; this.onBack = o.onBack; this.active = true;
    items.forEach((b) => this.add(b));
    if (this.items.length && o.focus !== false) this.focus(o.initial || this.items[0], true);
    scene.events.on('update', this.update, this);
    scene.events.once('shutdown', () => scene.events.off('update', this.update, this));
  }
  add(b) { b.nav = this; this.items.push(b); return b; }
  remove(b) { this.items = this.items.filter((x) => x !== b); if (this.cur === b) this.cur = null; }
  focus(b, silent) {
    if (this.cur === b) return;
    this.cur?.setFocus(false);
    this.cur = b;
    b?.setFocus(true);
    if (!silent) sfx.move();
  }
  pos(b) { const m = b.getWorldTransformMatrix(); return { x: m.tx, y: m.ty }; }
  move(dx, dy) {
    if (!this.cur) { this.focus(this.items[0]); return; }
    const p = this.pos(this.cur);
    let best = null, bd = Infinity;
    for (const b of this.items) {
      if (b === this.cur || !b.visible) continue;
      const q = this.pos(b);
      const vx = q.x - p.x, vy = q.y - p.y;
      const along = vx * dx + vy * dy;
      if (along <= 10) continue;
      const across = Math.abs(vx * dy - vy * dx);
      const d = along + across * 2.2;
      if (d < bd) { bd = d; best = b; }
    }
    if (best) this.focus(best);
  }
  update() {
    if (!this.active || this.scene._leaving || !this.scene.scene.isActive()) return;
    if (this.scene.scene.key !== 'Dialog' && this.scene.scene.isActive('Dialog')) return;
    const n = input.nav;
    if (n.up) this.move(0, -1);
    else if (n.down) this.move(0, 1);
    else if (n.left) this.move(-1, 0);
    else if (n.right) this.move(1, 0);
    if (n.ok && this.cur) this.cur.press();
    else if (n.back && this.onBack) { sfx.click(); this.onBack(); }
  }
}

export function iconButton(scene, x, y, icon, onPress, size = 110) {
  return new Button(scene, x, y, '', { square: true, w: size, h: size, icon, iconSize: size * 0.98, onPress });
}

export function drumstickCounter(scene, x, y, value, size = 54) {
  const c = scene.add.container(x, y);
  const ic = scene.add.image(0, 0, 'coin_drumstick').setScale((size * 1.5) / 100);
  const t = txt(scene, size * 0.95, 0, String(value), size, { ox: 0, weight: 900, color: '#ffe08a' });
  c.add([ic, t]);
  c.icon = ic; c.text = t;
  c.set = (v) => t.setText(String(v));
  return c;
}

// The progress ring from the asset pack with a gold arc showing a fraction.
export function ring(scene, x, y, size, frac, iconKey) {
  const c = scene.add.container(x, y);
  const r = scene.add.image(0, 0, 'progress_ring').setScale(size / 112);
  const g = scene.add.graphics();
  const ic = iconKey ? scene.add.image(0, 0, iconKey) : null;
  if (ic) ic.setScale((size * 0.52) / Math.max(ic.width, ic.height));
  c.add([r, g]);
  if (ic) c.add(ic);
  c.ringImg = r; c.icon = ic;
  c.setFrac = (f) => {
    g.clear();
    const rad = size * 0.405;
    g.lineStyle(size * 0.1, 0x2a1a55, 1).beginPath().arc(0, 0, rad, 0, Math.PI * 2).strokePath();
    if (f > 0) {
      g.lineStyle(size * 0.1, 0xffc533, 1).beginPath().arc(0, 0, rad, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, f), false).strokePath();
      g.lineStyle(size * 0.035, 0xfff3b0, 0.9).beginPath().arc(0, 0, rad, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, f), false).strokePath();
    }
  };
  c.setFrac(frac);
  return c;
}

// Modal dialog drawn by the 'Dialog' scene on top of whatever runs.
export function showDialog(scene, opts) {
  if (scene.scene.isActive('Dialog')) return;
  scene.scene.launch('Dialog', opts);
  scene.scene.bringToTop('Dialog');
}
