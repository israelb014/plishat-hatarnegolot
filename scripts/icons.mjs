// App icon, Android launcher icons, TV banner and web icons, drawn from the mascot sprite.
import { chromium } from 'playwright-core';
import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'fs';

const mascot = 'data:image/png;base64,' + readFileSync('assets/sprites/mascot/mascot_logo_ring.png').toString('base64');
const b = await chromium.launch({ channel: 'chrome' });
const p = await b.newPage();
await p.setContent('<html><body></body></html>');
async function render(w, h, out, mode) {
  const b64 = await p.evaluate(async ([src, w, h, mode]) => {
    const img = new Image(); img.src = src; await img.decode();
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d'); g.imageSmoothingQuality = 'high';
    const bg = () => {
      const gr = g.createRadialGradient(w * 0.5, h * 0.42, 0, w * 0.5, h * 0.5, Math.max(w, h) * 0.75);
      gr.addColorStop(0, '#5a2fb0'); gr.addColorStop(0.6, '#2a1260'); gr.addColorStop(1, '#0d0526');
      g.fillStyle = gr;
    };
    if (mode === 'rounded') { bg(); const r = w * 0.22; g.beginPath(); g.roundRect(0, 0, w, h, r); g.fill(); }
    else if (mode !== 'transparent') { bg(); g.fillRect(0, 0, w, h); }
    // stars
    if (mode !== 'transparent') {
      g.fillStyle = 'rgba(255,255,255,0.85)';
      [[0.14, 0.2, 0.012], [0.85, 0.16, 0.009], [0.8, 0.82, 0.013], [0.18, 0.8, 0.008], [0.5, 0.08, 0.007]].forEach(([x, y, r]) => { g.beginPath(); g.arc(x * w, y * h, r * Math.min(w, h), 0, 7); g.fill(); });
    }
    const s = mode === 'transparent' ? 0.6 : mode === 'banner' ? 0.95 : 0.92;
    const iw = Math.min(w, h * (img.width / img.height)) * s, ih = iw * img.height / img.width;
    const x = mode === 'banner' ? w * 0.27 - iw / 2 : (w - iw) / 2;
    g.shadowColor = 'rgba(255,170,60,0.8)'; g.shadowBlur = w * 0.05;
    g.drawImage(img, x, (h - ih) / 2, iw, ih);
    if (mode === 'banner') {
      g.shadowBlur = 0;
      const gr = g.createLinearGradient(0, h * 0.3, 0, h * 0.7);
      gr.addColorStop(0, '#fff8c4'); gr.addColorStop(0.5, '#ffd23a'); gr.addColorStop(1, '#ff8a00');
      g.font = `900 ${h * 0.2}px Arial`; g.textAlign = 'center'; g.direction = 'rtl';
      g.lineWidth = h * 0.05; g.strokeStyle = '#2b0b52';
      g.strokeText('פלישת', w * 0.7, h * 0.45); g.fillStyle = gr; g.fillText('פלישת', w * 0.7, h * 0.45);
      g.strokeText('התרנגולות', w * 0.7, h * 0.72); g.fillText('התרנגולות', w * 0.7, h * 0.72);
    }
    return c.toDataURL('image/png').split(',')[1];
  }, [mascot, w, h, mode]);
  writeFileSync(out, Buffer.from(b64, 'base64'));
}
mkdirSync('build', { recursive: true }); mkdirSync('public', { recursive: true });
await render(1024, 1024, 'build/icon.png', 'rounded');
await render(192, 192, 'public/icon-192.png', 'rounded');
await render(512, 512, 'public/icon-512.png', 'rounded');
const res = 'android/app/src/main/res';
if (existsSync(res)) {
  const sizes = { mdpi: 48, hdpi: 72, xhdpi: 96, xxhdpi: 144, xxxhdpi: 192 };
  for (const [d, s] of Object.entries(sizes)) {
    mkdirSync(`${res}/mipmap-${d}`, { recursive: true });
    await render(s, s, `${res}/mipmap-${d}/ic_launcher.png`, 'rounded');
    await render(s, s, `${res}/mipmap-${d}/ic_launcher_round.png`, 'rounded');
    await render(Math.round(s * 2.25), Math.round(s * 2.25), `${res}/mipmap-${d}/ic_launcher_foreground.png`, 'square');
  }
  mkdirSync(`${res}/drawable-xhdpi`, { recursive: true });
  await render(320, 180, `${res}/drawable-xhdpi/banner.png`, 'banner');
}
await b.close();
console.log('icons done');
