import Phaser from 'phaser';
import { W, H, txt, background, enter, go } from '../ui.js';
import { input } from '../input.js';
import { save } from '../save.js';
import { sfx, music } from '../audio.js';
import { debug, isCoarse, vibrate } from '../platform.js';
import { wavePlan, buildWave, difficulty, bossStats, isBossLevel, levelBackground, ENEMY, WEAPONS, starsFor } from '../levels.js';

const ZONE_TOP = Math.round(H * 0.65);
const ZONE_BOTTOM = H - 64;
const SHIP_SCALE = 0.8;
const PLAYER_R = 155 * SHIP_SCALE * 0.3; // 60% of the sprite width as the hit circle diameter
const GIFT_COLORS = ['red', 'blue', 'green'];

const cubic = (a, b, c, d, t) => {
  const u = 1 - t;
  return u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d;
};
const smooth = (e0, e1, x) => { const t = Phaser.Math.Clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };

class Pool {
  constructor(scene, n, tex, depth) {
    this.scene = scene; this.tex = tex; this.depth = depth; this.items = []; this.free = [];
    for (let i = 0; i < n; i++) this.make();
  }
  make() {
    const o = this.scene.add.image(-500, -500, this.tex).setActive(false).setVisible(false).setDepth(this.depth);
    this.items.push(o); this.free.push(o);
    return o;
  }
  get(tex) {
    const o = this.free.pop() || (this.free.push(this.make()), this.free.pop());
    o.setActive(true).setVisible(true).setTexture(tex || this.tex).setAlpha(1).setAngle(0).setScale(1).clearTint().setBlendMode(Phaser.BlendModes.NORMAL);
    o.d = {};
    return o;
  }
  release(o) {
    if (!o.active) return;
    o.setActive(false).setVisible(false).setPosition(-500, -500);
    this.free.push(o);
  }
  each(fn) { const it = this.items; for (let i = 0; i < it.length; i++) if (it[i].active) fn(it[i]); }
  count() { return this.items.length - this.free.length; }
  clear() { this.each((o) => this.release(o)); }
}

export default class Game extends Phaser.Scene {
  constructor() { super('Game'); }

  init(data) {
    this.level = Phaser.Math.Clamp(data?.level || 1, 1, 10);
    this.nPlayers = data?.players === 2 ? 2 : 1;
  }

  create() {
    this._leaving = false;
    this.ended = false;
    this.diff = difficulty(this.level);
    this.plan = wavePlan(this.level);
    this.bossLevel = isBossLevel(this.level);
    this.waveIdx = -1;
    this.phase = 'intro';
    this.elapsed = 0;
    this.formT = 0;
    this.combo = { n: 0, t: -9999 };
    this.levelDrumsticks = 0;
    this.killsSinceGift = 0;
    this.touchMode = isCoarse();
    this.touch = null;
    this.boss = null;
    this.bossDone = false;
    this.vacuum = false;
    this.hudMissileTap = false;
    this.diveTimer = 2;

    enter(this);
    this.bg = background(this, levelBackground(this.level), { dim: 0.18, speed: 1.4 });
    music.play('game');

    // pools
    this.bullets = new Pool(this, 80, 'laser_orange', 20);
    this.eggs = new Pool(this, 40, 'egg', 30);
    this.drops = new Pool(this, 50, 'drumstick', 25);
    this.splats = new Pool(this, 12, 'egg_splat', 5);
    this.enemies = new Pool(this, 44, 'chicken_wings_up', 15);
    this.missiles = new Pool(this, 6, 'missile', 21);
    this.popups = [];
    for (let i = 0; i < 12; i++) {
      const t = txt(this, 0, 0, '', 40, { weight: 900, color: '#ffe27a' }).setDepth(60).setVisible(false).setActive(false);
      this.popups.push(t);
    }

    this.makeEmitters();
    this.makePlayers();

    // touch: drag anywhere, ship follows the finger with an offset above it
    this.input.on('pointerdown', (p) => {
      if ((p.x < 260 && p.y > 860) || (p.x > W - 170 && p.y < 170)) return; // HUD buttons
      if (p.wasTouch || this.touchMode) { this.touchMode = true; this.touch = { id: p.id, x: p.x, y: p.y }; }
    });
    this.input.on('pointermove', (p) => { if (this.touch && this.touch.id === p.id && p.isDown) { this.touch.x = p.x; this.touch.y = p.y; } });
    this.input.on('pointerup', (p) => { if (this.touch && this.touch.id === p.id) this.touch = null; });

    this.scene.launch('HUD', { game: this });
    this.scene.bringToTop('HUD');

    if (debug.wave) this.waveIdx = Math.min(debug.wave, this.plan.length) - 2;
    if (debug.boss && this.bossLevel) this.waveIdx = this.plan.length - 1;
    this.banner(this.bossLevel && this.level === 10 ? `שלב ${this.level} - הקרב האחרון` : `שלב ${this.level}`, 1500, () => this.nextWave());
    this.events.once('shutdown', () => { this.input.removeAllListeners(); });
    window.__state = () => this.snapshot();
  }

  snapshot() {
    return {
      level: this.level, wave: this.waveIdx + 1, waves: this.plan.length, phase: this.phase,
      enemies: this.enemies.count(), eggs: this.eggs.count(), boss: this.boss ? Math.round(this.boss.hp) : null,
      players: this.ps.map((p) => ({ lives: p.lives, score: p.score, alive: p.alive, weapon: p.weapon.type + p.weapon.lvl, missiles: p.missiles })),
      drumsticks: this.levelDrumsticks, ended: this.ended,
    };
  }

  // ---------------------------------------------------------------- setup
  makeEmitters() {
    const P = (tex, cfg) => this.add.particles(0, 0, tex, { emitting: false, ...cfg });
    this.fxFeathers = P('feather', {
      speed: { min: 60, max: 280 }, angle: { min: 0, max: 360 }, gravityY: 320, lifespan: { min: 800, max: 1300 },
      scale: { start: 0.3, end: 0.16 }, alpha: { start: 1, end: 0 },
      rotate: { onEmit: () => Phaser.Math.Between(0, 360), onUpdate: (p, k, t, v) => v + (p.velocityX > 0 ? 6 : -6) },
    }).setDepth(40);
    this.fxSparks = P('spark', {
      speed: { min: 180, max: 520 }, angle: { min: 0, max: 360 }, lifespan: 260, scale: { start: 0.9, end: 0 },
      tint: [0xfff3c0, 0xc8d8ff, 0xffffff], blendMode: 'ADD',
    }).setDepth(41);
    this.fxFire = P('fire', {
      speed: { min: 40, max: 300 }, angle: { min: 0, max: 360 }, lifespan: { min: 380, max: 650 },
      scale: { start: 0.7, end: 1.9 }, alpha: { start: 1, end: 0 }, blendMode: 'ADD',
    }).setDepth(42);
    this.fxSmoke = P('smoke', {
      speed: { min: 20, max: 90 }, angle: { min: 200, max: 340 }, lifespan: { min: 800, max: 1300 }, gravityY: -40,
      scale: { start: 0.5, end: 1.8 }, alpha: { start: 0.7, end: 0 },
    }).setDepth(39);
    this.fxTrail = P('fire', {
      speed: { min: 20, max: 60 }, angle: { min: 70, max: 110 }, lifespan: 260, scale: { start: 0.35, end: 0 }, alpha: { start: 0.9, end: 0 },
      blendMode: 'ADD', frequency: 16,
    }).setDepth(19);
  }

  makePlayers() {
    const up = save.data.upgrades;
    this.ps = [];
    for (let i = 0; i < this.nPlayers; i++) {
      const key = i === 0 ? 'p1' : 'p2';
      const x = this.nPlayers === 1 ? W / 2 : (i === 0 ? W / 2 + 220 : W / 2 - 220);
      const flame = this.add.image(x, H + 200, 'fire').setBlendMode(Phaser.BlendModes.ADD).setDepth(9).setTint(i ? 0x8ac8ff : 0xffb050);
      const sprite = this.add.image(x, H + 160, key + '_ship').setScale(SHIP_SCALE).setDepth(10);
      const bubble = this.add.image(x, H + 160, 'shield_bubble').setDepth(11).setScale(1.55).setAlpha(0.85).setVisible(false);
      this.ps.push({
        i, key, sprite, flame, bubble,
        x, y: ZONE_BOTTOM - 70, vx: 0,
        alive: true, lives: 3, out: false, respawnAt: 0, invUntil: 0,
        score: 0, livesLost: 0, shots: 0, hits: 0,
        weapon: { type: 'green', lvl: 1 + up.weapon },
        missiles: 1 + up.missiles,
        shield: up.shield,
        speed: 640 + up.speed * 110,
        cd: 0, missileOut: false,
      });
    }
    // fly in
    this.ps.forEach((p) => {
      p.entering = true;
      this.tweens.add({ targets: p.sprite, y: p.y, duration: 900, ease: 'Back.easeOut', onComplete: () => { p.entering = false; } });
    });
  }

  // ---------------------------------------------------------------- flow
  banner(text, ms, then, color = '#ffd23a') {
    const t = txt(this, W / 2, H / 2 - 60, text, 110, { weight: 900, color }).setDepth(70).setScale(0.4).setAlpha(0);
    this.tweens.add({ targets: t, scale: 1, alpha: 1, duration: 320, ease: 'Back.easeOut' });
    this.tweens.add({ targets: t, alpha: 0, scale: 1.15, delay: ms - 300, duration: 300, onComplete: () => { t.destroy(); then && then(); } });
    return t;
  }

  nextWave() {
    if (this.ended) return;
    this.waveIdx++;
    // a downed co-op partner rejoins at the next wave
    for (const p of this.ps) if (p.out && this.ps.some((q) => q !== p && (q.alive || q.lives > 0))) { p.out = false; p.lives = 2; this.respawn(p); }
    if (this.waveIdx >= this.plan.length) {
      if (this.bossLevel && !this.bossDone) this.startBoss();
      else this.levelComplete();
      return;
    }
    this.phase = 'wave';
    this.spawnWave(buildWave(this.level, this.waveIdx, this.plan[this.waveIdx]));
  }

  spawnWave(w) {
    const n = w.slots.length;
    w.slots.forEach((s, i) => {
      const e = this.enemies.get(ENEMY[s.kind].tex[0]);
      const def = ENEMY[s.kind];
      Object.assign(e.d, {
        kind: s.kind, hp: def.hp, slot: { x: s.x, y: s.y }, state: 'wait', t: 0, flap: Math.random() * 150, up: true,
        phase: Math.random() * 6.28, eggT: Phaser.Math.Between(this.diff.eggMin, this.diff.eggMax) / 1000 + 1.5,
        sq: 0, flash: -1, r: def.r,
      });
      e.setScale(def.scale).setDepth(15).setVisible(false);
      e.d.base = def.scale;
      let delay, dur, path;
      if (w.entry === 'grid') {
        delay = s.row * 0.18 + Math.abs(s.col - 4.5) * 0.05; dur = 1.15;
        path = (t) => ({ x: s.x, y: cubic(s.y - 700, s.y - 420, s.y - 60, s.y, t) });
      } else if (w.entry === 'spiral') {
        delay = i * 0.11; dur = 2.5;
        const ph = (i % 2) * Math.PI;
        path = (t) => {
          const a = t * Math.PI * 3.2 + ph, r = 60 + 300 * t;
          const sx = 960 + Math.cos(a) * r, sy = -120 + 560 * t + Math.sin(a) * r * 0.55;
          const k = smooth(0.62, 1, t);
          return { x: sx + (s.x - sx) * k, y: sy + (s.y - sy) * k };
        };
      } else {
        const side = i % 2 ? -1 : 1;
        delay = Math.floor(i / 2) * 0.13; dur = 1.9;
        const x0 = side < 0 ? -140 : W + 140, x1 = side < 0 ? 520 : W - 520;
        path = (t) => ({ x: cubic(x0, x1, s.x - side * 260, s.x, t), y: cubic(560, 40, 760, s.y, t) });
      }
      e.d.delay = delay; e.d.dur = dur; e.d.path = path;
      void n;
    });
  }

  startBoss() {
    this.phase = 'bosswarn';
    music.play('boss');
    sfx.roar();
    this.bg.setKey('red_nebula_boss');
    this.cameras.main.flash(400, 120, 20, 20);
    this.banner('האם הגדולה מגיעה!', 1800, () => this.spawnBoss(), '#ff8a6a');
  }

  spawnBoss() {
    const st = bossStats(this.level);
    const img = this.add.image(W / 2, -220, 'boss_hen').setScale(1.3).setDepth(16);
    this.boss = { img, st, hp: st.hp, max: st.hp, t: 0, atk: st.attackEvery + 1, step: 0, flash: -1, damaged: false, state: 'enter', x: W / 2, y: -220, smokeT: 0 };
    this.phase = 'boss';
    this.tweens.add({ targets: this.boss, y: 270, duration: 1800, ease: 'Sine.easeOut', onComplete: () => { if (this.boss) this.boss.state = 'fight'; } });
  }

  levelComplete() {
    if (this.ended) return;
    this.ended = true;
    this.phase = 'complete';
    this.vacuum = true;
    save.write();
    // let the last drumsticks fly into the ship first (at most 4 seconds)
    const t0 = this.time.now;
    const waitDrops = () => {
      if (this.drops.count() > 0 && this.time.now - t0 < 4000) { this.time.delayedCall(200, waitDrops); return; }
      this.finishLevel();
    };
    waitDrops();
  }

  finishLevel() {
    save.write();
    this.time.delayedCall(600, () => {
      // ships fly up and away
      this.ps.forEach((p) => { if (p.alive) this.tweens.add({ targets: p.sprite, y: -200, duration: 900, ease: 'Quad.easeIn' }); });
      sfx.powerup();
    });
    this.time.delayedCall(1600, () => {
      const lost = this.ps.reduce((a, p) => a + p.livesLost, 0);
      const stars = starsFor(lost);
      const score = this.ps.reduce((a, p) => a + p.score, 0);
      const shots = this.ps.reduce((a, p) => a + p.shots, 0), hits = this.ps.reduce((a, p) => a + p.hits, 0);
      save.completeLevel(this.level, stars, score);
      this.scene.pause('HUD');
      this.scene.pause();
      this.scene.launch('Results', {
        level: this.level, players: this.nPlayers, stars, score, scores: this.ps.map((p) => p.score),
        drumsticks: this.levelDrumsticks, accuracy: shots ? hits / shots : 0,
      });
    });
  }

  gameOver() {
    if (this.ended) return;
    this.ended = true;
    this.phase = 'over';
    save.write();
    this.time.delayedCall(1400, () => {
      const score = this.ps.reduce((a, p) => a + p.score, 0);
      const record = save.recordScore(score);
      this.scene.pause('HUD');
      this.scene.pause();
      this.scene.launch('GameOver', { level: this.level, players: this.nPlayers, score, record });
    });
  }

  canPause() { return !this.ended && !this._leaving; }
  pauseGame() {
    if (!this.canPause() || this.scene.isActive('Pause')) return;
    this.touch = null;
    this.scene.pause('HUD');
    this.scene.pause();
    this.scene.launch('Pause', { level: this.level, players: this.nPlayers });
    this.scene.bringToTop('Pause');
  }

  // ---------------------------------------------------------------- update
  update(time, dms) {
    const dt = Math.min(dms, 50) / 1000;
    this.elapsed += dt;
    this.formT += dt * this.diff.sway;
    if (input.nav.pause && !this.ended) { this.pauseGame(); return; }

    this.updatePlayers(dt);
    this.updateEnemies(dt);
    if (this.boss) this.updateBoss(dt);
    this.updateBullets(dt);
    this.updateMissiles(dt);
    this.updateEggs(dt);
    this.updateDrops(dt);
    this.updateSplats(dt);

    if (this.phase === 'wave' && this.enemies.count() === 0) {
      this.phase = 'between';
      save.write();
      const last = this.waveIdx >= this.plan.length - 1;
      if (last && !this.bossLevel) this.nextWave();
      else this.banner('הגל הושלם!', 1400, () => this.nextWave());
    }
    if (!this.ended && this.ps.every((p) => p.out)) this.gameOver();
  }

  // ---------------------------------------------------------------- players
  controlsFor(p) {
    const c = input.player(p.i, this.nPlayers);
    if (p.i === 0 && debug.bot) return this.botControls(p);
    if (p.i === 0 && this.touchMode) c.fire = true;
    return c;
  }

  botControls(p) {
    let tx = W / 2;
    let target = null, best = -1;
    if (this.boss && this.boss.state === 'fight') tx = this.boss.x;
    else {
      this.enemies.each((e) => { if (e.d.state !== 'wait' && e.y > best && e.y < ZONE_TOP) { best = e.y; target = e; } });
      if (target) tx = target.x;
    }
    // dodge eggs and divers above the ship
    let dodge = 0;
    const threat = (x, y) => {
      const dy = p.y - y;
      if (dy > -40 && dy < 340 && Math.abs(x - p.x) < 95) dodge += x > p.x ? -1 : 1;
    };
    this.eggs.each((g) => threat(g.x, g.y));
    this.enemies.each((e) => { if (e.d.state === 'dive') threat(e.x, e.y); });
    let x = Phaser.Math.Clamp((tx - p.x) / 120, -1, 1);
    if (dodge) x = Math.sign(dodge);
    const y = Phaser.Math.Clamp((ZONE_BOTTOM - 60 - p.y) / 80, -1, 1);
    const missile = !!(this.boss && this.boss.state === 'fight' && p.missiles > 0 && this.elapsed % 6 < 0.03);
    return { x, y, fire: true, missile };
  }

  updatePlayers(dt) {
    const now = this.elapsed;
    for (const p of this.ps) {
      const s = p.sprite;
      if (!p.alive) {
        p.flame.setVisible(false); p.bubble.setVisible(false);
        if (!p.out && p.lives > 0 && p.respawnAt && now >= p.respawnAt) this.respawn(p);
        continue;
      }
      if (p.entering || this.phase === 'complete') {
        p.flame.setPosition(s.x, s.y + 62).setScale(0.5 + Math.random() * 0.15, 0.8 + Math.random() * 0.3).setVisible(true);
        p.bubble.setVisible(false);
        continue;
      }
      const c = this.controlsFor(p);
      let vx = 0, vy = 0;
      if (p.i === 0 && this.touch) {
        const tx = this.touch.x, ty = this.touch.y - 150;
        const dx = tx - p.x, dy = ty - p.y, d = Math.hypot(dx, dy);
        const maxStep = 2600 * dt;
        if (d > 1) { const k = Math.min(1, maxStep / d); p.x += dx * k; p.y += dy * k; vx = dx / Math.max(dt, 0.001) * k; }
      } else {
        vx = c.x * p.speed; vy = c.y * p.speed;
        p.x += vx * dt; p.y += vy * dt;
      }
      p.x = Phaser.Math.Clamp(p.x, 70, W - 70);
      p.y = Phaser.Math.Clamp(p.y, ZONE_TOP, ZONE_BOTTOM);
      p.vx = p.vx * 0.7 + vx * 0.3;
      const tex = p.vx < -160 ? p.key + '_ship_left' : p.vx > 160 ? p.key + '_ship_right' : p.key + '_ship';
      if (s.texture.key !== tex) s.setTexture(tex);
      s.setPosition(p.x, p.y);
      p.flame.setPosition(p.x, p.y + 62).setScale(0.45 + Math.random() * 0.15, 0.7 + Math.random() * 0.35 + (vy < 0 ? 0.3 : 0)).setVisible(true);

      const inv = now < p.invUntil;
      s.setAlpha(inv ? (Math.floor(now * 12) % 2 ? 0.35 : 1) : 1);
      p.bubble.setVisible(inv || p.shield > 0).setPosition(p.x, p.y);
      p.bubble.setAlpha(inv ? 0.55 + 0.3 * Math.sin(now * 20) : 0.75);

      p.cd -= dt;
      if (c.fire && p.cd <= 0) this.fire(p);
      if (c.missile) this.launchMissile(p);
      if (this.touchMode && p.i === 0 && this.hudMissileTap) { this.hudMissileTap = false; this.launchMissile(p); }
    }
  }

  respawn(p) {
    p.alive = true;
    p.x = this.nPlayers === 1 ? W / 2 : (p.i === 0 ? W / 2 + 220 : W / 2 - 220);
    p.y = ZONE_BOTTOM - 70;
    p.sprite.setPosition(p.x, H + 120).setVisible(true).setTexture(p.key + '_ship');
    p.entering = true;
    this.tweens.add({ targets: p.sprite, y: p.y, duration: 500, ease: 'Back.easeOut', onComplete: () => { p.entering = false; } });
    p.invUntil = this.elapsed + 2.5;
  }

  hitPlayer(p) {
    if (!p.alive || p.entering || this.elapsed < p.invUntil || debug.god || this.ended) return;
    if (p.shield > 0) {
      p.shield--;
      p.invUntil = this.elapsed + 1.2;
      sfx.shield();
      vibrate(60);
      this.fxSparks.setParticleTint(0x9ad8ff); this.fxSparks.explode(24, p.x, p.y);
      const ring = this.add.image(p.x, p.y, 'shield_bubble').setDepth(12).setScale(1.5);
      this.tweens.add({ targets: ring, scale: 3, alpha: 0, duration: 400, onComplete: () => ring.destroy() });
      return;
    }
    p.alive = false;
    p.lives--;
    p.livesLost++;
    p.weapon.lvl = Math.max(1, p.weapon.lvl - 1);
    p.sprite.setVisible(false);
    this.explosion(p.x, p.y, 1.3);
    sfx.hurt();
    vibrate(180);
    this.cameras.main.shake(260, 0.008);
    if (p.lives > 0) p.respawnAt = this.elapsed + 1.5;
    else { p.out = true; p.respawnAt = 0; }
  }

  // ---------------------------------------------------------------- weapons
  fire(p) {
    const w = WEAPONS[p.weapon.type];
    const L = p.weapon.lvl - 1;
    p.cd = w.interval[L] / 1000;
    const x = p.x, y = p.y - 60;
    const shoot = (bx, by, ang, tex, tint, scale) => {
      const b = this.bullets.get(tex);
      const rad = Phaser.Math.DegToRad(ang - 90);
      b.setPosition(bx, by).setAngle(ang - 90).setScale(scale);
      if (tint) b.setTint(tint);
      b.setBlendMode(Phaser.BlendModes.ADD);
      Object.assign(b.d, { vx: Math.cos(rad) * w.speed, vy: Math.sin(rad) * w.speed, dmg: w.dmg[L], pierce: w.pierce ? w.pierce[L] : 1, hit: null, owner: p, counted: false });
      p.shots++;
    };
    if (p.weapon.type === 'red') {
      const n = w.count[L], fan = w.fan[L];
      for (let i = 0; i < n; i++) shoot(x, y, n === 1 ? 0 : -fan / 2 + (fan * i) / (n - 1), 'laser_orange', 0, 0.6);
    } else if (p.weapon.type === 'blue') {
      const n = w.count[L];
      for (let i = 0; i < n; i++) shoot(x + (i - (n - 1) / 2) * w.gap, y, 0, 'laser_blue', 0, 0.72);
    } else {
      const n = w.count[L];
      for (let i = 0; i < n; i++) shoot(x + (i - (n - 1) / 2) * w.gap, y, n > 2 ? (i - (n - 1) / 2) * 3 : 0, 'laser_blue', 0x8dff5e, 0.5);
    }
    sfx.laser(p.weapon.type);
  }

  launchMissile(p) {
    if (p.missiles <= 0 || p.missileOut || !p.alive) return;
    p.missiles--;
    p.missileOut = true;
    const m = this.missiles.get('missile');
    m.setPosition(p.x, p.y - 70).setAngle(-90).setScale(0.75);
    Object.assign(m.d, { vy: -380, owner: p, t: 0 });
    m.trail = this.add.particles(0, 0, 'fire', {
      speed: { min: 20, max: 70 }, angle: { min: 70, max: 110 }, lifespan: 300, scale: { start: 0.45, end: 0 }, alpha: { start: 0.9, end: 0 },
      blendMode: 'ADD', frequency: 14, follow: m, followOffset: { x: 0, y: 50 },
    }).setDepth(19);
    sfx.missile();
  }

  updateBullets(dt) {
    const enemies = this.enemies.items;
    this.bullets.each((b) => {
      const d = b.d;
      b.x += d.vx * dt; b.y += d.vy * dt;
      if (b.y < -60 || b.x < -60 || b.x > W + 60) { this.bullets.release(b); return; }
      // head of the bolt
      const hx = b.x, hy = b.y - 20;
      for (let i = 0; i < enemies.length; i++) {
        const e = enemies[i];
        if (!e.active || e.d.state === 'wait' || e.d.dead) continue;
        const dx = e.x - hx, dy = e.y - hy, r = e.d.r + 14;
        if (dx * dx + dy * dy > r * r) continue;
        if (d.hit && d.hit.has(e)) continue;
        this.damageEnemy(e, d.dmg, d.owner, hx, hy);
        if (!d.counted) { d.owner.hits++; d.counted = true; }
        d.pierce--;
        if (d.pierce > 0) { (d.hit || (d.hit = new Set())).add(e); continue; }
        this.bullets.release(b);
        return;
      }
      const bo = this.boss;
      if (bo && bo.state === 'fight' && Math.abs(hx - bo.x) < 150 && hy - bo.y < 80 && hy - bo.y > -120) {
        this.damageBoss(d.dmg, d.owner, hx, hy);
        if (!d.counted) { d.owner.hits++; d.counted = true; }
        this.bullets.release(b);
      }
    });
  }

  updateMissiles(dt) {
    this.missiles.each((m) => {
      const d = m.d;
      d.t += dt;
      d.vy -= 1500 * dt;
      m.y += d.vy * dt;
      let boom = m.y < 230 || d.t > 1.6;
      if (!boom) this.enemies.each((e) => { if (!boom && e.d.state !== 'wait' && Math.abs(e.x - m.x) < 60 && Math.abs(e.y - m.y) < 70) boom = true; });
      const bo = this.boss;
      if (!boom && bo && bo.state === 'fight' && Math.abs(m.x - bo.x) < 160 && Math.abs(m.y - bo.y) < 110) boom = true;
      if (boom) this.detonate(m);
    });
  }

  detonate(m) {
    const p = m.d.owner;
    p.missileOut = false;
    const x = m.x, y = m.y;
    m.trail?.stop(); const tr = m.trail; this.time.delayedCall(400, () => tr?.destroy()); m.trail = null;
    this.missiles.release(m);
    sfx.explosion(true);
    vibrate(120);
    this.cameras.main.shake(420, 0.012);
    this.cameras.main.flash(220, 255, 230, 180);
    const sh = this.add.image(x, y, 'shock').setDepth(45).setScale(0.3).setBlendMode(Phaser.BlendModes.ADD);
    this.tweens.add({ targets: sh, scale: 16, alpha: 0, duration: 700, ease: 'Cubic.easeOut', onComplete: () => sh.destroy() });
    this.fxFire.explode(40, x, y);
    // damage every enemy on screen
    this.enemies.each((e) => {
      if (e.d.state === 'wait' || e.d.dead || e.y < -40 || e.y > H + 40 || e.x < -40 || e.x > W + 40) return;
      this.damageEnemy(e, 6, p, e.x, e.y);
    });
    if (this.boss && this.boss.state === 'fight') this.damageBoss(this.boss.max * 0.15, p, this.boss.x, this.boss.y + 40);
    // and pop the eggs in the air
    this.eggs.each((g) => { this.fxSparks.setParticleTint(0xfff6d0); this.fxSparks.explode(4, g.x, g.y); this.eggs.release(g); });
  }

  // ---------------------------------------------------------------- enemies
  updateEnemies(dt) {
    const off = this.formOffset();
    let divers = 0;
    this.enemies.each((e) => { if (e.d.state === 'dive' || e.d.state === 'return') divers++; });
    this.diveTimer -= dt;
    let wantDive = false;
    if (this.diveTimer <= 0 && this.phase === 'wave') {
      this.diveTimer = this.diff.diveEvery / 1000 * (0.7 + Math.random() * 0.6);
      wantDive = divers < this.diff.maxDivers;
    }
    const alive = this.ps.filter((p) => p.alive);
    const eggsOk = this.eggs.count() < this.diff.maxEggs;
    this.enemies.each((e) => {
      const d = e.d;
      if (d.dead) return;
      if (d.state === 'wait') {
        d.delay -= dt;
        if (d.delay <= 0) { d.state = 'enter'; d.t = 0; e.setVisible(true); }
        else return;
      }
      // wing flap every 150ms + bob
      d.flap += dt * 1000;
      if (d.flap >= 150) { d.flap -= 150; d.up = !d.up; e.setTexture(ENEMY[d.kind].tex[d.up ? 0 : 1]); }
      const bob = Math.sin(this.elapsed * 4 + d.phase) * 6;
      if (d.state === 'enter') {
        d.t += dt / d.dur;
        const t = Math.min(1, d.t);
        const q = d.path(t);
        const k = t * t;
        e.setPosition(q.x + off.x * k, q.y + off.y * k + bob * k);
        if (d.t >= 1) d.state = 'form';
      } else if (d.state === 'form') {
        e.setPosition(d.slot.x + off.x, d.slot.y + off.y + bob);
        if (wantDive && d.kind === 'fast' && alive.length) { wantDive = false; this.startDive(e, alive); }
      } else if (d.state === 'dive' || d.state === 'return') {
        d.t += dt / d.dur;
        const t = Math.min(1, d.t);
        const c = d.curve;
        let x = cubic(c[0], c[2], c[4], c[6], t), y = cubic(c[1], c[3], c[5], c[7], t);
        if (d.state === 'return') { const k = t * t; x += off.x * k; y += off.y * k; }
        e.setPosition(x, y);
        if (d.t >= 1) {
          if (d.state === 'dive') this.startReturn(e);
          else d.state = 'form';
        }
      }
      // egg dropping
      if (d.state === 'form' || d.state === 'dive') {
        d.eggT -= dt;
        if (d.eggT <= 0) {
          d.eggT = Phaser.Math.Between(this.diff.eggMin, this.diff.eggMax) / 1000;
          if (eggsOk && e.y > 40 && e.y < ZONE_TOP - 40 && this.phase === 'wave') this.dropEgg(e.x, e.y + 40, this.diff.eggSpeed, 0, 'egg');
        }
      }
      // flash and squash
      if (d.flash > -1) { const was = d.flash; d.flash -= dt; if (was > 0 && d.flash <= 0) e.clearTint(); }
      if (d.sq > 0) d.sq = Math.max(0, d.sq - dt * 6);
      const sc = d.base;
      e.setScale(sc * (1 + 0.18 * d.sq), sc * (1 - 0.18 * d.sq));
      e.setAngle(d.state === 'dive' ? Phaser.Math.Clamp((d.curve[6] - e.x) * 0.02, -20, 20) : Math.sin(this.elapsed * 3 + d.phase) * 4);
      // body contact with a ship
      if (d.state !== 'enter') {
        for (const p of this.ps) {
          if (!p.alive) continue;
          const dx = p.x - e.x, dy = p.y - e.y, r = PLAYER_R + d.r * 0.8;
          if (dx * dx + dy * dy < r * r) {
            if (this.elapsed >= p.invUntil && !p.entering && !debug.god) { this.hitPlayer(p); this.killEnemy(e, null); }
          }
        }
      }
    });
  }

  formOffset() {
    const t = this.formT;
    return { x: Math.sin(t) * 150, y: Math.sin(t * 1.6) * 14 };
  }

  startDive(e, alive) {
    const p = alive[Math.floor(Math.random() * alive.length)];
    const side = e.x < p.x ? 1 : -1;
    const sx = e.x, sy = e.y, tx = p.x;
    e.d.state = 'dive'; e.d.t = 0; e.d.dur = this.diff.diveDur;
    e.d.curve = [sx, sy, sx - side * 220, sy + 260, tx - side * 140, ZONE_TOP + 120, tx + side * 160, H + 140];
    sfx.cluck();
  }

  startReturn(e) {
    const s = e.d.slot;
    const side = Math.random() < 0.5 ? -1 : 1;
    e.d.state = 'return'; e.d.t = 0; e.d.dur = 1.4;
    e.d.curve = [s.x + side * 380, -120, s.x + side * 260, 60, s.x - side * 80, s.y - 140, s.x, s.y];
    e.setPosition(s.x + side * 380, -120);
  }

  damageEnemy(e, dmg, owner, hx, hy) {
    const d = e.d;
    if (d.dead) return;
    d.hp -= dmg;
    if (d.flash <= -0.06) { e.setTintFill(0xffffff); d.flash = 0.06; }
    d.sq = 1;
    if (d.kind === 'armored') { this.fxSparks.setParticleTint(0xfff0b0); this.fxSparks.explode(6, hx, hy); }
    if (d.hp <= 0) this.killEnemy(e, owner);
    else {
      this.fxFeathers.explode(Phaser.Math.Between(3, 6), e.x, e.y);
      sfx.cluck();
    }
  }

  killEnemy(e, owner) {
    const d = e.d;
    if (d.dead) return;
    d.dead = true;
    this.fxFeathers.explode(Phaser.Math.Between(12, 18), e.x, e.y);
    const pop = this.add.image(e.x, e.y, 'glow').setBlendMode(Phaser.BlendModes.ADD).setDepth(41).setScale(0.4).setTint(0xfff2c0);
    this.tweens.add({ targets: pop, scale: 1.6, alpha: 0, duration: 260, onComplete: () => pop.destroy() });
    sfx.pop();
    this.cameras.main.shake(70, 0.0025);
    // loot
    this.spawnDrop('drumstick', e.x, e.y);
    if (Math.random() < 0.25) this.spawnDrop('drumstick', e.x + 30, e.y - 10);
    this.killsSinceGift++;
    if (Math.random() < 0.04 || this.killsSinceGift >= 32) {
      this.killsSinceGift = 0;
      const owner0 = owner || this.ps[0];
      // bias towards a color the player does not hold, so it is a real choice
      const c = Math.random() < 0.45 ? owner0.weapon.type : Phaser.Utils.Array.GetRandom(GIFT_COLORS);
      this.spawnDrop('gift_' + c, e.x, e.y);
    }
    if (owner) {
      const now = this.elapsed;
      this.combo.n = now - this.combo.t < 1 ? this.combo.n + 1 : 1;
      this.combo.t = now;
      const mult = Math.min(this.combo.n, 8);
      const pts = ENEMY[d.kind].score * mult;
      owner.score += pts;
      this.popup(e.x, e.y - 30, mult > 1 ? `${pts}  x${mult}` : String(pts), mult > 1 ? '#ffb347' : '#ffffff');
    }
    this.enemies.release(e);
    e.clearTint();
  }

  dropEgg(x, y, speed, vx, tex) {
    const g = this.eggs.get(tex);
    g.setPosition(x, y).setScale(tex === 'boss_egg' ? 0.42 : 0.4).setDepth(30);
    g.d.vx = vx; g.d.vy = speed; g.d.r = tex === 'boss_egg' ? 20 : 13; g.d.spin = (Math.random() - 0.5) * 120;
    return g;
  }

  updateEggs(dt) {
    this.eggs.each((g) => {
      g.x += g.d.vx * dt; g.y += g.d.vy * dt;
      g.angle += g.d.spin * dt;
      if (g.y > H - 34) {
        const s = this.splats.get('egg_splat');
        s.setPosition(g.x, H - 34).setScale(0.55).setDepth(5);
        s.d.life = 1;
        this.eggs.release(g);
        return;
      }
      if (g.x < -60 || g.x > W + 60) { this.eggs.release(g); return; }
      for (const p of this.ps) {
        if (!p.alive) continue;
        const dx = p.x - g.x, dy = p.y - g.y, r = PLAYER_R + g.d.r;
        if (dx * dx + dy * dy < r * r && this.elapsed >= p.invUntil && !p.entering) {
          this.hitPlayer(p);
          this.eggs.release(g);
          return;
        }
      }
    });
  }

  updateSplats(dt) {
    this.splats.each((s) => { s.d.life -= dt; s.setAlpha(Math.min(1, s.d.life * 2.5)); if (s.d.life <= 0) this.splats.release(s); });
  }

  // ---------------------------------------------------------------- drops
  spawnDrop(tex, x, y) {
    const o = this.drops.get(tex);
    const gift = tex.startsWith('gift');
    o.setPosition(x, y).setScale(gift ? 0.62 : 0.5).setDepth(25);
    Object.assign(o.d, { gift, vy: gift ? 170 : 150 + Math.random() * 70, vx: (Math.random() - 0.5) * 120, spin: gift ? 0 : (Math.random() - 0.5) * 360, t: 0 });
    if (gift) {
      const halo = this.add.image(x, y, 'glow').setBlendMode(Phaser.BlendModes.ADD).setDepth(24).setScale(1.3).setTint(tex === 'gift_red' ? 0xff7050 : tex === 'gift_blue' ? 0x60a8ff : 0x70ff70);
      o.halo = halo;
    }
    return o;
  }

  updateDrops(dt) {
    this.drops.each((o) => {
      const d = o.d;
      d.t += dt;
      d.vx *= 1 - 1.5 * dt;
      // magnet toward the nearest ship within 120px
      let near = null, nd = 1e9;
      for (const p of this.ps) {
        if (!p.alive) continue;
        const dd = Math.hypot(p.x - o.x, p.y - o.y);
        if (dd < nd) { nd = dd; near = p; }
      }
      if (near && nd < 70 + (d.gift ? 15 : 0)) { this.collect(o, near); return; }
      if (near && this.vacuum) {
        const k = Math.min(1, (1500 * dt) / nd);
        o.x += (near.x - o.x) * k; o.y += (near.y - o.y) * k;
      } else if (near && nd < 120 + 50) {
        const k = Math.min(1, (900 * dt) / nd);
        o.x += (near.x - o.x) * k; o.y += (near.y - o.y) * k;
      } else {
        o.x += d.vx * dt; o.y += d.vy * dt;
        if (d.gift) o.x += Math.sin(d.t * 3) * 40 * dt;
      }
      o.angle += d.spin * dt;
      if (o.halo) { o.halo.setPosition(o.x, o.y).setAlpha(0.45 + 0.25 * Math.sin(d.t * 6)); }
      if (o.y > H + 60) this.releaseDrop(o);
    });
  }

  releaseDrop(o) {
    if (o.halo) { o.halo.destroy(); o.halo = null; }
    this.drops.release(o);
  }

  collect(o, p) {
    const x = o.x, y = o.y;
    if (o.d.gift) {
      const color = o.texture.key.replace('gift_', '');
      if (color === p.weapon.type) {
        p.weapon.lvl = Math.min(5, p.weapon.lvl + 1);
        this.popup(x, y - 40, p.weapon.lvl === 5 ? 'נשק מקסימלי!' : 'נשק משודרג!', '#7dffb0');
      } else {
        p.weapon.type = color;
        this.popup(x, y - 40, color === 'red' ? 'ירי מניפה!' : color === 'blue' ? 'קרן חודרת!' : 'ירי מהיר!', '#7dffb0');
      }
      p.score += 500;
      sfx.powerup();
      vibrate(40);
      this.fxSparks.setParticleTint(0xb0ffb0); this.fxSparks.explode(18, x, y);
    } else {
      this.levelDrumsticks++;
      save.data.drumsticks++;
      p.score += 10;
      sfx.coin();
    }
    this.releaseDrop(o);
  }

  popup(x, y, text, color) {
    const t = this.popups.find((q) => !q.active);
    if (!t) return;
    y = Math.max(230, y); x = Phaser.Math.Clamp(x, 160, W - 160);
    t.setActive(true).setVisible(true).setText(text).setColor(color).setPosition(x, y).setAlpha(1).setScale(0.6);
    this.tweens.add({ targets: t, y: y - 70, scale: 1, duration: 300, ease: 'Back.easeOut' });
    this.tweens.add({ targets: t, alpha: 0, delay: 550, duration: 300, onComplete: () => t.setActive(false).setVisible(false) });
  }

  explosion(x, y, s = 1) {
    this.fxFire.explode(Math.round(22 * s), x, y);
    this.fxSparks.setParticleTint(0xffd080); this.fxSparks.explode(Math.round(20 * s), x, y);
    this.fxSmoke.explode(Math.round(8 * s), x, y);
    const fl = this.add.image(x, y, 'glow').setBlendMode(Phaser.BlendModes.ADD).setDepth(43).setScale(0.5 * s).setTint(0xffe0a0);
    this.tweens.add({ targets: fl, scale: 3 * s, alpha: 0, duration: 380, onComplete: () => fl.destroy() });
    sfx.explosion(s > 1.5);
  }

  // ---------------------------------------------------------------- boss
  updateBoss(dt) {
    const b = this.boss;
    b.t += dt;
    if (b.state === 'fight') {
      b.x = W / 2 + Math.sin(b.t * b.st.moveSpeed) * 620;
      b.y = 270 + Math.sin(b.t * 1.3) * 30;
      b.atk -= dt;
      if (b.atk <= 0) {
        b.atk = b.st.attackEvery * (b.damaged ? 0.8 : 1);
        this.bossAttack(b);
      }
    }
    b.img.setPosition(b.x, b.y + Math.sin(b.t * 5) * 6);
    if (b.flash > -1) { const was = b.flash; b.flash -= dt; if (was > 0 && b.flash <= 0) b.img.clearTint(); }
    if (b.damaged && b.state !== 'dead') {
      b.smokeT -= dt;
      if (b.smokeT <= 0) { b.smokeT = 0.08; this.fxSmoke.explode(1, b.x + Phaser.Math.Between(-110, 110), b.y - 30 + Phaser.Math.Between(-30, 30)); }
    }
  }

  bossAttack(b) {
    const order = ['spread', 'aimed', 'spread', 'summon', 'aimed'];
    let a = order[b.step++ % order.length];
    if (a === 'summon' && this.enemies.count() > 6) a = 'aimed';
    const ex = b.x, ey = b.y + 70;
    if (a === 'spread') {
      const n = Phaser.Math.Between(b.st.spreadMin, b.st.spreadMax);
      const fan = 70;
      for (let i = 0; i < n; i++) {
        const ang = Phaser.Math.DegToRad(90 - fan / 2 + (fan * i) / (n - 1));
        this.dropEgg(ex, ey, Math.sin(ang) * b.st.eggSpeed, Math.cos(ang) * b.st.eggSpeed, 'boss_egg');
      }
      sfx.bossEgg();
    } else if (a === 'aimed') {
      const alive = this.ps.filter((p) => p.alive);
      const p = alive.length ? alive[Math.floor(Math.random() * alive.length)] : { x: W / 2, y: H };
      for (let k = 0; k < 3; k++) {
        this.time.delayedCall(k * 160, () => {
          if (!this.boss || this.boss.state !== 'fight') return;
          const bx = this.boss.x, by = this.boss.y + 70;
          const dx = p.x - bx, dy = p.y - by, dd = Math.hypot(dx, dy) || 1;
          const sp = b.st.eggSpeed * 1.15;
          this.dropEgg(bx, by, (dy / dd) * sp, (dx / dd) * sp, 'boss_egg');
          sfx.bossEgg();
        });
      }
    } else {
      sfx.cluck();
      const slots = [[-300, 430], [-100, 470], [100, 470], [300, 430]];
      slots.forEach(([dx, y], i) => {
        const e = this.enemies.get('chicken_wings_up');
        const def = ENEMY.chicken;
        const sx = Phaser.Math.Clamp(W / 2 + dx, 200, W - 200);
        Object.assign(e.d, {
          kind: 'chicken', hp: def.hp, slot: { x: sx, y }, state: 'wait', t: 0, flap: 0, up: true, phase: Math.random() * 6, sq: 0, flash: -1, r: def.r,
          eggT: Phaser.Math.Between(this.diff.eggMin, this.diff.eggMax) / 1000, base: def.scale, delay: i * 0.12, dur: 1.3,
        });
        e.setScale(def.scale).setDepth(15).setVisible(false);
        const x0 = b.x, y0 = b.y;
        e.d.path = (t) => ({ x: cubic(x0, x0 + (sx - x0) * 0.2, sx, sx, t), y: cubic(y0, y0 + 200, y + 120, y, t) });
      });
    }
  }

  damageBoss(dmg, owner, hx, hy) {
    const b = this.boss;
    if (!b || b.state !== 'fight') return;
    b.hp -= dmg;
    owner.score += Math.round(dmg * 20);
    if (b.flash <= -0.08) { b.img.setTint(0xff8f8f); b.flash = 0.05; }
    this.fxSparks.setParticleTint(0xffe0a0); this.fxSparks.explode(3, hx, hy);
    if (Math.random() < 0.3) this.fxFeathers.explode(1, hx, hy);
    if (!b.damaged && b.hp < b.max * 0.4) {
      b.damaged = true;
      b.img.setTexture('boss_hen_damaged');
      sfx.roar();
      this.cameras.main.shake(300, 0.008);
      this.explosion(b.x, b.y, 1.2);
    }
    if (b.hp <= 0) this.killBoss(owner);
  }

  killBoss(owner) {
    const b = this.boss;
    b.state = 'dead';
    owner.score += 5000 * (this.level === 10 ? 2 : 1);
    this.popup(b.x, b.y - 120, '+' + 5000 * (this.level === 10 ? 2 : 1), '#ffd23a');
    this.eggs.each((g) => this.eggs.release(g));
    sfx.roar();
    for (let i = 0; i < 14; i++) {
      this.time.delayedCall(i * 150, () => {
        this.explosion(b.x + Phaser.Math.Between(-140, 140), b.y + Phaser.Math.Between(-70, 70), 1 + Math.random());
        this.fxFeathers.explode(8, b.x, b.y);
        this.cameras.main.shake(140, 0.01);
        b.img.setAlpha(1 - i / 16);
      });
    }
    this.time.delayedCall(2200, () => {
      this.explosion(b.x, b.y, 2.6);
      this.cameras.main.flash(500, 255, 240, 200);
      vibrate(300);
      b.img.destroy();
      for (let i = 0; i < 20; i++) {
        this.time.delayedCall(i * 60, () => this.spawnDrop('drumstick', b.x + Phaser.Math.Between(-260, 260), b.y + Phaser.Math.Between(-40, 60)));
      }
      this.enemies.each((e) => this.killEnemy(e, owner));
    });
    this.time.delayedCall(3400, () => { this.vacuum = true; });
    this.time.delayedCall(4200, () => {
      this.boss = null;
      this.bossDone = true;
      this.levelComplete();
    });
  }
}
