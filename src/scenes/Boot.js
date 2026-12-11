import Phaser from 'phaser';
import { W, H } from '../ui.js';
import { debug } from '../platform.js';

const SPRITES = import.meta.glob('../../assets/sprites/**/*.png', { eager: true, query: '?url', import: 'default' });

export default class Boot extends Phaser.Scene {
  constructor() { super('Boot'); }

  preload() {
    const bar = this.add.rectangle(W / 2 - 300, H / 2, 4, 18, 0xffc533).setOrigin(0, 0.5);
    this.add.rectangle(W / 2, H / 2, 608, 26).setStrokeStyle(3, 0x8a5cff);
    this.load.on('progress', (p) => { bar.width = 600 * p; });
    for (const [path, url] of Object.entries(SPRITES)) {
      const key = path.split('/').pop().replace('.png', '');
      this.load.image(key, url);
    }
  }

  create() {
    this.makeBackgrounds();
    this.makeStars();
    this.makeFx();
    for (const k of this.textures.getTextureKeys()) {
      const t = this.textures.get(k);
      if (t && t.setFilter) t.setFilter(Phaser.Textures.FilterMode.LINEAR);
    }
    if (debug.scene) this.scene.start(debug.scene, { level: debug.level || 1, players: debug.players });
    else if (debug.level) this.scene.start('Game', { level: debug.level, players: debug.players });
    else this.scene.start('Splash');
  }

  // Small background art scaled to cover and blurred once, at half resolution.
  makeBackgrounds() {
    for (const k of ['bg_earth', 'bg_purple_nebula', 'bg_blue_nebula', 'bg_red_nebula_boss']) {
      const src = this.textures.get(k).getSourceImage();
      const cw = W / 2, ch = H / 2;
      const c = document.createElement('canvas'); c.width = cw; c.height = ch;
      const g = c.getContext('2d');
      const sc = Math.max(cw / src.width, ch / src.height) * 1.08;
      const dw = src.width * sc, dh = src.height * sc;
      g.filter = 'blur(6px) saturate(1.15)';
      g.drawImage(src, (cw - dw) / 2, (ch - dh) / 2, dw, dh);
      g.filter = 'none';
      {
        // soft vignette
        const v = g.createRadialGradient(cw / 2, ch / 2, ch * 0.3, cw / 2, ch / 2, cw * 0.7);
        v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(5,0,20,0.55)');
        g.fillStyle = v; g.fillRect(0, 0, cw, ch);
      }
      this.textures.addCanvas('bgb_' + k.replace('bg_', ''), c);
    }
  }

  makeStars() {
    const rnd = new Phaser.Math.RandomDataGenerator(['plishat']);
    const layers = [[260, 0.8, 1.4, 0.5], [120, 1.2, 2.2, 0.8], [45, 1.8, 3.2, 1]];
    layers.forEach(([n, r0, r1, a], i) => {
      const s = 1024;
      const c = document.createElement('canvas'); c.width = s; c.height = s;
      const g = c.getContext('2d');
      for (let k = 0; k < n; k++) {
        const x = rnd.between(0, s), y = rnd.between(0, s), r = rnd.realInRange(r0, r1);
        const tint = rnd.pick(['255,255,255', '200,220,255', '255,236,200', '230,200,255']);
        if (i === 2 && k % 3 === 0) {
          const gr = g.createRadialGradient(x, y, 0, x, y, r * 4);
          gr.addColorStop(0, `rgba(${tint},${a * 0.6})`); gr.addColorStop(1, `rgba(${tint},0)`);
          g.fillStyle = gr; g.fillRect(x - r * 4, y - r * 4, r * 8, r * 8);
        }
        g.fillStyle = `rgba(${tint},${a * rnd.realInRange(0.5, 1)})`;
        g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
      }
      this.textures.addCanvas('stars' + (i + 1), c);
    });
  }

  makeFx() {
    const radial = (key, size, stops) => {
      const c = document.createElement('canvas'); c.width = size; c.height = size;
      const g = c.getContext('2d');
      const gr = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
      stops.forEach(([o, col]) => gr.addColorStop(o, col));
      g.fillStyle = gr; g.fillRect(0, 0, size, size);
      this.textures.addCanvas(key, c);
    };
    radial('glow', 128, [[0, 'rgba(255,255,255,1)'], [0.25, 'rgba(255,255,255,0.75)'], [1, 'rgba(255,255,255,0)']]);
    radial('spark', 32, [[0, 'rgba(255,255,255,1)'], [0.4, 'rgba(255,255,255,0.9)'], [1, 'rgba(255,255,255,0)']]);
    radial('smoke', 96, [[0, 'rgba(120,110,130,0.9)'], [0.5, 'rgba(80,70,95,0.55)'], [1, 'rgba(60,50,70,0)']]);
    radial('fire', 96, [[0, 'rgba(255,250,220,1)'], [0.3, 'rgba(255,200,80,0.95)'], [0.7, 'rgba(255,90,20,0.5)'], [1, 'rgba(200,30,0,0)']]);
    // ring shockwave
    const c = document.createElement('canvas'); c.width = 256; c.height = 256;
    const g = c.getContext('2d');
    g.strokeStyle = 'rgba(255,230,160,1)'; g.lineWidth = 10; g.shadowColor = 'rgba(255,160,40,1)'; g.shadowBlur = 18;
    g.beginPath(); g.arc(128, 128, 100, 0, Math.PI * 2); g.stroke();
    this.textures.addCanvas('shock', c);
  }
}
