// Keyboard + gamepads (Web Gamepad API, and Android's native pad bridge window.__ibpad) in one place.
// Polled once per frame (game 'prestep'); scenes read player controls and menu navigation edges.

const KEY_FROM_NAME = { ArrowUp: 'ArrowUp', ArrowDown: 'ArrowDown', ArrowLeft: 'ArrowLeft', ArrowRight: 'ArrowRight', Enter: 'Enter', ' ': 'Space', Escape: 'Escape', Backspace: 'Backspace' };
const held = new Set();
let queue = [];
let pressed = new Set();

function codeOf(e) {
  if (e.code) return e.code;
  return KEY_FROM_NAME[e.key] || (e.key && e.key.length === 1 ? 'Key' + e.key.toUpperCase() : e.key);
}
const GAME_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Enter', 'Tab']);
window.addEventListener('keydown', (e) => {
  const c = codeOf(e);
  if (GAME_KEYS.has(c)) e.preventDefault();
  if (!e.repeat) held.add(c);
  queue.push({ c, repeat: e.repeat });
  input.lastDevice = 'keyboard';
});
window.addEventListener('keyup', (e) => { held.delete(codeOf(e)); });
window.addEventListener('blur', () => held.clear());

// --- Android native pads: MainActivity forwards key codes and axes ---
const AK = { A: 96, B: 97, X: 99, Y: 100, L1: 102, R1: 103, L2: 104, R2: 105, START: 108, SELECT: 109, UP: 19, DOWN: 20, LEFT: 21, RIGHT: 22, CENTER: 23, BACK: 4 };
const native = new Map();
window.__ibpad = (m) => {
  let p = native.get(m.dev);
  if (!p) { p = { keys: new Set(), ax: [0, 0, 0, 0, 0, 0], order: native.size }; native.set(m.dev, p); }
  if (m.ax) p.ax = m.ax;
  if (typeof m.k === 'number') { if (m.down) p.keys.add(m.k); else p.keys.delete(m.k); }
  input.lastDevice = 'pad';
};

function readPads() {
  const out = [];
  for (const p of [...native.values()].sort((a, b) => a.order - b.order)) {
    const k = p.keys, ax = p.ax;
    out.push({
      id: 'n' + p.order,
      x: ax[0] || ax[2] || ((k.has(AK.RIGHT) ? 1 : 0) - (k.has(AK.LEFT) ? 1 : 0)),
      y: ax[1] || ax[3] || ((k.has(AK.DOWN) ? 1 : 0) - (k.has(AK.UP) ? 1 : 0)),
      a: k.has(AK.A) || k.has(AK.CENTER), b: k.has(AK.B) || k.has(AK.BACK), x2: k.has(AK.X),
      fire: k.has(AK.A) || k.has(AK.R2) || k.has(AK.R1) || (ax[5] || 0) > 0.4,
      start: k.has(AK.START),
    });
  }
  const gps = navigator.getGamepads ? [...navigator.getGamepads()] : [];
  for (const g of gps) {
    if (!g || !g.connected) continue;
    const bt = (i) => !!(g.buttons[i] && (g.buttons[i].pressed || g.buttons[i].value > 0.5));
    const dx = (bt(15) ? 1 : 0) - (bt(14) ? 1 : 0), dy = (bt(13) ? 1 : 0) - (bt(12) ? 1 : 0);
    const sx = Math.abs(g.axes[0] || 0) > 0.18 ? g.axes[0] : 0, sy = Math.abs(g.axes[1] || 0) > 0.18 ? g.axes[1] : 0;
    out.push({
      id: 'w' + g.index,
      x: dx || sx, y: dy || sy,
      a: bt(0), b: bt(1), x2: bt(2),
      fire: bt(0) || bt(7) || bt(5),
      start: bt(9),
    });
  }
  return out;
}

const prevPad = new Map();

export const input = {
  lastDevice: 'keyboard',
  pads: [],
  nav: { up: false, down: false, left: false, right: false, ok: false, back: false, pause: false },
  padEdges: [],
  poll() {
    pressed = new Set();
    let navRep = { up: false, down: false, left: false, right: false };
    for (const q of queue) {
      if (!q.repeat) pressed.add(q.c);
      if (q.c === 'ArrowUp' || q.c === 'KeyW') navRep.up = true;
      if (q.c === 'ArrowDown' || q.c === 'KeyS') navRep.down = true;
      if (q.c === 'ArrowLeft' || q.c === 'KeyA') navRep.left = true;
      if (q.c === 'ArrowRight' || q.c === 'KeyD') navRep.right = true;
    }
    queue = [];
    this.pads = readPads();
    const edges = [];
    const now = performance.now();
    for (const p of this.pads) {
      const pr = prevPad.get(p.id) || { x: 0, y: 0, a: false, b: false, start: false, x2: false, rep: 0 };
      const dir = (v, pv) => (v > 0.5 && pv <= 0.5 ? 1 : v < -0.5 && pv >= -0.5 ? -1 : 0);
      let ex = dir(p.x, pr.x), ey = dir(p.y, pr.y);
      // held-direction repeat for menus
      if ((Math.abs(p.x) > 0.5 || Math.abs(p.y) > 0.5)) {
        if (!ex && !ey && now > pr.rep) { ex = Math.abs(p.x) > 0.5 ? Math.sign(p.x) : 0; ey = Math.abs(p.y) > 0.5 ? Math.sign(p.y) : 0; pr.rep = now + 160; }
        else if (ex || ey) pr.rep = now + 420;
      }
      const e = { x: ex, y: ey, a: p.a && !pr.a, b: p.b && !pr.b, start: p.start && !pr.start, x2: p.x2 && !pr.x2, fire: p.fire };
      edges.push(e);
      if (e.a || e.b || e.start || ex || ey) this.lastDevice = 'pad';
      prevPad.set(p.id, { x: p.x, y: p.y, a: p.a, b: p.b, start: p.start, x2: p.x2, rep: pr.rep });
    }
    this.padEdges = edges;
    const anyPad = (f) => edges.some(f);
    this.nav = {
      up: navRep.up || anyPad((e) => e.y < 0),
      down: navRep.down || anyPad((e) => e.y > 0),
      left: navRep.left || anyPad((e) => e.x < 0),
      right: navRep.right || anyPad((e) => e.x > 0),
      ok: pressed.has('Enter') || pressed.has('Space') || pressed.has('NumpadEnter') || anyPad((e) => e.a),
      back: pressed.has('Escape') || pressed.has('Backspace') || anyPad((e) => e.b),
      pause: pressed.has('Escape') || pressed.has('KeyP') || anyPad((e) => e.start),
    };
  },
  key(c) { return held.has(c); },
  pressed(c) { return pressed.has(c); },
  // Controls for player i (0 or 1). In one-player mode both keyboard sets drive player 1.
  player(i, players) {
    const pad = this.pads[i];
    const edge = this.padEdges[i];
    let x = 0, y = 0, fire = false, missile = false;
    const useArrows = i === 0;
    const useWasd = i === 1 || players === 1;
    if (useArrows) {
      x += (held.has('ArrowRight') ? 1 : 0) - (held.has('ArrowLeft') ? 1 : 0);
      y += (held.has('ArrowDown') ? 1 : 0) - (held.has('ArrowUp') ? 1 : 0);
      fire = fire || held.has('Space');
      missile = missile || pressed.has('Enter') || pressed.has('NumpadEnter');
    }
    if (useWasd) {
      x += (held.has('KeyD') ? 1 : 0) - (held.has('KeyA') ? 1 : 0);
      y += (held.has('KeyS') ? 1 : 0) - (held.has('KeyW') ? 1 : 0);
      fire = fire || held.has('KeyF');
      missile = missile || pressed.has('KeyG');
    }
    if (pad) {
      if (Math.abs(pad.x) > Math.abs(x)) x = pad.x;
      if (Math.abs(pad.y) > Math.abs(y)) y = pad.y;
      fire = fire || pad.fire;
      missile = missile || !!(edge && (edge.b || edge.x2));
    }
    x = Math.max(-1, Math.min(1, x)); y = Math.max(-1, Math.min(1, y));
    return { x, y, fire, missile, hasPad: !!pad };
  },
};

export function installInput(game) {
  game.events.on('prestep', () => input.poll());
}
