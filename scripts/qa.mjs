// QA run against a served build: screenshots of every screen + a bot play-through of level 1.
// usage: node scripts/qa.mjs http://127.0.0.1:4327/ shots [what...]
import { chromium } from 'playwright-core';
import { mkdirSync } from 'fs';

const base = process.argv[2] || 'http://127.0.0.1:4327/';
const out = process.argv[3] || 'shots';
const only = process.argv.slice(4);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', args: ['--autoplay-policy=no-user-gesture-required', '--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist'] });
const errors = [];
async function page(q) {
  const ctx = await browser.newContext({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(q + ': ' + e.message));
  p.on('console', (m) => { if (m.type() === 'error') errors.push(q + ': ' + m.text()); });
  await p.goto(base + (q.startsWith('download') ? q : '?noupdate&' + q));
  return p;
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const shot = (p, n) => p.screenshot({ path: `${out}/${n}.png` });
const want = (n) => !only.length || only.includes(n);
const state = (p) => p.evaluate(() => window.__state && window.__state());
const scene = async (p, k, t = 15000) => { console.log('wait', k); await p.waitForFunction((k) => window.__game && window.__game.scene.isActive(k) && !window.__game.scene.getScene(k)._leaving, k, { timeout: t }); await wait(900); };
const key = async (p, k, n = 1) => { for (let i = 0; i < n; i++) { await p.keyboard.press(k); await wait(250); } };

if (want('menu')) {
  const p = await page('');
  await scene(p, 'Splash'); await wait(400); await shot(p, '01-splash');
  await scene(p, 'Menu'); await wait(600); await shot(p, '02-menu');
  await key(p, 'ArrowDown'); await wait(300); await shot(p, '02b-menu-focus');
  await key(p, 'ArrowUp'); await key(p, 'Enter'); await scene(p, 'Map'); await shot(p, '03-map');
  await key(p, 'Escape'); await scene(p, 'Menu');
  await key(p, 'ArrowDown', 2); await key(p, 'Enter'); await scene(p, 'Hangar'); await shot(p, '04-hangar');
  await key(p, 'Escape'); await scene(p, 'Menu');
  await key(p, 'ArrowDown', 3); await key(p, 'Enter'); await scene(p, 'Settings'); await shot(p, '05-settings');
  await key(p, 'Escape'); await scene(p, 'Menu');
  await key(p, 'ArrowDown', 1); await key(p, 'Enter'); await scene(p, 'TwoPlayer'); await shot(p, '06-twoplayer');
  await p.close();
}
if (want('download')) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const p = await ctx.newPage();
  await p.goto(base + 'download.html'); await wait(800);
  await p.screenshot({ path: `${out}/07-download.png`, fullPage: true });
  console.log('download links', await p.$$eval('a.card', (as) => as.map((a) => a.href)));
  await p.close();
}
if (want('play')) {
  const p = await page('level=1&bot');
  const t0 = Date.now();
  await wait(9000); await shot(p, '10-gameplay');
  await wait(6000); await shot(p, '11-gameplay2');
  let s;
  while (Date.now() - t0 < 360000) {
    s = await state(p);
    if (!s || s.ended) break;
    await wait(2000);
  }
  console.log('level1 bot', Math.round((Date.now() - t0) / 1000) + 's', JSON.stringify(s));
  await wait(4500); await shot(p, '12-results');
  await p.close();
}
if (want('boss')) {
  const p = await page('level=5&boss&bot&god');
  await wait(7000); await shot(p, '20-boss');
  await wait(8000); await shot(p, '21-boss2');
  console.log('boss', JSON.stringify(await state(p)));
  await p.keyboard.press('Escape'); await wait(600); await shot(p, '22-pause');
  await p.close();
}
if (want('bosskill')) {
  for (const lv of [5, 10]) {
    const p = await page(`level=${lv}&boss&bot&god`);
    const t0 = Date.now(); let s;
    while (Date.now() - t0 < 180000) { s = await state(p); if (s && s.ended) break; await wait(2000); }
    console.log('boss level', lv, Math.round((Date.now() - t0) / 1000) + 's', JSON.stringify(s));
    await wait(4500); await shot(p, `23-boss${lv}-results`);
    await p.close();
  }
}
if (want('gameover')) {
  const p = await page('level=2');
  await wait(4500);
  await p.evaluate(() => { const g = window.__game.scene.getScene('Game'); g.ps[0].lives = 1; g.hitPlayer(g.ps[0]); });
  await wait(3500); await shot(p, '30-gameover');
  await p.close();
}
if (want('two')) {
  const p = await page('level=3&players=2');
  await wait(8000); await shot(p, '40-twoplayers');
  await p.close();
}
console.log('errors', errors.length ? errors.join('\n') : 'none');
await browser.close();
