import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildWave, wavePlan, starsFor, isBossLevel, difficulty } from '../src/levels.js';

test('every level has its waves and fits the screen', () => {
  for (let l = 1; l <= 10; l++) {
    const plan = wavePlan(l);
    assert.equal(plan.length, isBossLevel(l) ? 3 : 5);
    plan.forEach((type, i) => {
      const w = buildWave(l, i, type);
      assert.ok(w.slots.length >= 12 && w.slots.length <= 40, `level ${l} wave ${i}: ${w.slots.length}`);
      for (const s of w.slots) { assert.ok(s.x > 150 && s.x < 1770); assert.ok(s.y < 600); }
      if (l < 3) assert.ok(w.slots.every((s) => s.kind !== 'armored'));
      if (l === 1) assert.ok(w.slots.every((s) => s.kind === 'chicken'));
    });
  }
});
test('stars from lives lost', () => {
  assert.equal(starsFor(0), 3); assert.equal(starsFor(1), 2); assert.equal(starsFor(4), 1);
});
test('difficulty rises', () => {
  assert.ok(difficulty(10).eggMin < difficulty(1).eggMin);
  assert.ok(difficulty(10).eggSpeed > difficulty(1).eggSpeed);
});
