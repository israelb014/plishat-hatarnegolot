// All sound is synthesized with WebAudio: no audio files.
import { save } from './save.js';

let ctx = null, master, sfxBus, musicBus, noiseBuf;
const last = {};

function init() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain(); master.gain.value = 0.8; master.connect(ctx.destination);
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; comp.connect(master);
  sfxBus = ctx.createGain(); sfxBus.gain.value = save.setting('sound') ? 0.9 : 0; sfxBus.connect(comp);
  musicBus = ctx.createGain(); musicBus.gain.value = 0.55; musicBus.connect(comp);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return ctx;
}

export function unlockAudio() {
  const c = init();
  if (c && c.state === 'suspended') c.resume().catch(() => {});
}
['pointerdown', 'keydown', 'touchstart'].forEach((ev) => window.addEventListener(ev, unlockAudio, { passive: true }));

export function setSuspended(s) {
  if (!ctx) return;
  if (s) ctx.suspend().catch(() => {}); else ctx.resume().catch(() => {});
}

function ok(name, gap = 0) {
  if (!init() || ctx.state !== 'running' || !save.setting('sound')) return false;
  const t = performance.now();
  if (gap && last[name] && t - last[name] < gap) return false;
  last[name] = t;
  return true;
}

function env(g, t, a, peak, d) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
}

function tone(type, f0, f1, dur, vol, when = 0, bus = sfxBus) {
  const t = ctx.currentTime + when;
  const o = ctx.createOscillator(); o.type = type;
  o.frequency.setValueAtTime(f0, t);
  if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  const g = ctx.createGain(); env(g, t, 0.005, vol, dur);
  o.connect(g); g.connect(bus);
  o.start(t); o.stop(t + dur + 0.05);
}

function noise(dur, vol, fType, f0, f1, when = 0, bus = sfxBus) {
  const t = ctx.currentTime + when;
  const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
  const f = ctx.createBiquadFilter(); f.type = fType; f.frequency.setValueAtTime(f0, t);
  if (f1 !== f0) f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  const g = ctx.createGain(); env(g, t, 0.004, vol, dur);
  s.connect(f); f.connect(g); g.connect(bus);
  s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05);
}

export const sfx = {
  laser(kind) {
    if (!ok('laser', 70)) return;
    if (kind === 'red') { tone('square', 980, 320, 0.09, 0.05); }
    else if (kind === 'blue') { tone('sawtooth', 1500, 520, 0.13, 0.045); tone('sine', 2200, 900, 0.1, 0.03); }
    else { tone('triangle', 1300, 820, 0.06, 0.07); }
  },
  cluck() {
    if (!ok('cluck', 90)) return;
    const t = ctx.currentTime;
    const o = ctx.createOscillator(); o.type = 'square';
    o.frequency.setValueAtTime(520, t); o.frequency.linearRampToValueAtTime(900, t + 0.04); o.frequency.linearRampToValueAtTime(480, t + 0.1);
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1100; f.Q.value = 3;
    const g = ctx.createGain(); env(g, t, 0.005, 0.18, 0.11);
    o.connect(f); f.connect(g); g.connect(sfxBus); o.start(t); o.stop(t + 0.15);
  },
  pop() {
    if (!ok('pop', 40)) return;
    tone('sine', 420, 70, 0.16, 0.22);
    noise(0.1, 0.12, 'highpass', 2500, 1200);
  },
  coin() {
    if (!ok('coin', 45)) return;
    tone('square', 988, 988, 0.06, 0.05);
    tone('square', 1319, 1319, 0.12, 0.05, 0.06);
  },
  powerup() {
    if (!ok('powerup')) return;
    [523, 659, 784, 1047, 1319].forEach((f, i) => tone('triangle', f, f, 0.12, 0.12, i * 0.06));
  },
  explosion(big = false) {
    if (!ok('explosion', 60)) return;
    noise(big ? 1.2 : 0.55, big ? 0.6 : 0.35, 'lowpass', big ? 2600 : 1800, 60);
    tone('sine', big ? 120 : 160, 30, big ? 0.9 : 0.4, big ? 0.5 : 0.3);
  },
  hurt() {
    if (!ok('hurt')) return;
    tone('square', 600, 90, 0.5, 0.12);
    noise(0.6, 0.35, 'lowpass', 1500, 80);
  },
  roar() {
    if (!ok('roar')) return;
    const t = ctx.currentTime;
    const o = ctx.createOscillator(); o.type = 'sawtooth';
    o.frequency.setValueAtTime(190, t); o.frequency.exponentialRampToValueAtTime(48, t + 1.3);
    const lfo = ctx.createOscillator(); lfo.frequency.value = 22; const lg = ctx.createGain(); lg.gain.value = 25;
    lfo.connect(lg); lg.connect(o.frequency);
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(1400, t); f.frequency.exponentialRampToValueAtTime(200, t + 1.3);
    const g = ctx.createGain(); env(g, t, 0.06, 0.35, 1.3);
    o.connect(f); f.connect(g); g.connect(sfxBus);
    o.start(t); lfo.start(t); o.stop(t + 1.45); lfo.stop(t + 1.45);
  },
  missile() {
    if (!ok('missile')) return;
    noise(0.5, 0.25, 'bandpass', 400, 2400);
  },
  shield() {
    if (!ok('shield')) return;
    tone('sine', 900, 300, 0.35, 0.18);
    tone('triangle', 1400, 600, 0.3, 0.08);
  },
  click() {
    if (!ok('click', 30)) return;
    tone('square', 1250, 900, 0.04, 0.06);
  },
  move() {
    if (!ok('move', 40)) return;
    tone('triangle', 700, 760, 0.04, 0.05);
  },
  star(i = 0) {
    if (!ok('star' + i)) return;
    tone('triangle', 784 * Math.pow(1.26, i), 1568 * Math.pow(1.26, i), 0.18, 0.13);
  },
  bossEgg() {
    if (!ok('bossEgg', 80)) return;
    tone('square', 260, 140, 0.12, 0.07);
  },
};

// ---- chiptune music: a tiny step sequencer ----
const TRACKS = {
  menu: {
    bpm: 112,
    lead: [72, 76, 79, 76, 72, 76, 79, 84, 81, 79, 76, 72, 69, 72, 76, 0, 77, 81, 84, 81, 77, 76, 74, 72, 74, 79, 83, 79, 74, 0, 79, 0],
    bass: [36, 48, 36, 48, 36, 48, 36, 48, 45, 57, 45, 57, 45, 57, 45, 57, 41, 53, 41, 53, 41, 53, 41, 53, 43, 55, 43, 55, 43, 55, 43, 55],
    drums: 'k...h...s...h.h.k...h.k.s...h...',
  },
  game: {
    bpm: 138,
    lead: [69, 72, 76, 72, 81, 76, 72, 76, 77, 72, 69, 72, 77, 81, 77, 72, 76, 79, 84, 79, 76, 72, 76, 79, 79, 74, 71, 74, 79, 83, 86, 0],
    bass: [45, 45, 57, 45, 45, 57, 45, 57, 41, 41, 53, 41, 41, 53, 41, 53, 48, 48, 60, 48, 48, 60, 48, 60, 43, 43, 55, 43, 43, 55, 43, 55],
    drums: 'k.h.s.h.k.k.s.h.k.h.s.h.k.h.s.hh',
  },
  boss: {
    bpm: 162,
    lead: [74, 77, 81, 77, 74, 73, 74, 0, 70, 74, 77, 74, 82, 81, 77, 74, 72, 76, 79, 76, 84, 83, 79, 76, 73, 76, 81, 76, 73, 69, 73, 76],
    bass: [38, 50, 38, 50, 38, 50, 38, 50, 34, 46, 34, 46, 34, 46, 34, 46, 36, 48, 36, 48, 36, 48, 36, 48, 33, 45, 33, 45, 33, 45, 33, 45],
    drums: 'k.hks.h.k.hks.hhk.hks.h.kkhks.hs',
  },
};

const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
let cur = null, step = 0, nextTime = 0, timer = null;

function playStep(tr, i, t) {
  const eighth = (i % 2) === 0 ? i / 2 : -1;
  const sixteenth = 60 / tr.bpm / 4;
  if (eighth >= 0) {
    const ln = tr.lead[eighth % tr.lead.length];
    if (ln) {
      const o = ctx.createOscillator(); o.type = 'square'; o.frequency.value = mtof(ln);
      const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.045, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + sixteenth * 1.8);
      o.connect(g); g.connect(musicBus); o.start(t); o.stop(t + sixteenth * 2);
    }
    const bn = tr.bass[eighth % tr.bass.length];
    if (bn) {
      const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = mtof(bn);
      const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.16, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + sixteenth * 1.9);
      o.connect(g); g.connect(musicBus); o.start(t); o.stop(t + sixteenth * 2);
    }
  }
  const d = tr.drums[i % tr.drums.length];
  if (d === 'k') {
    const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.12);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.35, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
    o.connect(g); g.connect(musicBus); o.start(t); o.stop(t + 0.2);
  } else if (d === 's' || d === 'h') {
    const s = ctx.createBufferSource(); s.buffer = noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = d === 's' ? 1500 : 7000;
    const g = ctx.createGain(); const dur = d === 's' ? 0.12 : 0.03;
    g.gain.setValueAtTime(d === 's' ? 0.16 : 0.05, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(musicBus); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
  }
}

function tick() {
  if (!cur || !ctx || ctx.state !== 'running') return;
  const tr = TRACKS[cur];
  const sixteenth = 60 / tr.bpm / 4;
  if (nextTime < ctx.currentTime) nextTime = ctx.currentTime + 0.05;
  while (nextTime < ctx.currentTime + 0.15) {
    playStep(tr, step, nextTime);
    step = (step + 1) % 64;
    nextTime += sixteenth;
  }
}

export const music = {
  want: null,
  play(name) {
    this.want = name;
    if (!save.setting('music')) { this.stop(true); return; }
    if (!init()) return;
    if (cur === name && timer) return;
    cur = name; step = 0; nextTime = 0;
    if (!timer) timer = setInterval(tick, 25);
  },
  stop(keepWant = false) {
    if (!keepWant) this.want = null;
    cur = null;
    if (timer) { clearInterval(timer); timer = null; }
  },
  refresh() {
    if (sfxBus) sfxBus.gain.value = save.setting('sound') ? 0.9 : 0;
    if (save.setting('music') && this.want) this.play(this.want); else this.stop(true);
  },
};
