const test = require('node:test');
const assert = require('node:assert/strict');
const { SS } = require('./helpers.js');

const numbers = [...Array.from({ length: 300 }, (_, i) => i + 1), 5000, 1e6, 1e9];

test('the same seed and number always give the same level', () => {
  assert.deepEqual(SS.generateLevel(12, 99), SS.generateLevel(12, 99));
});

test('different numbers and different seeds give different levels', () => {
  const layouts = new Set();
  for (let n = 1; n <= 200; n++) layouts.add(JSON.stringify(SS.generateLevel(n, 7).events));
  for (let s = 100; s < 300; s++) layouts.add(JSON.stringify(SS.generateLevel(5, s).events));
  assert.equal(layouts.size, 400);
});

test('every level, however high, is well formed', () => {
  for (const n of numbers) {
    const { events } = SS.generateLevel(n, 3);
    assert.ok(events.length > 10);
    assert.equal(events.filter((e) => e.boss).length, 1, `level ${n} has one boss`);
    for (let i = 1; i < events.length; i++) assert.ok(events[i].t >= events[i - 1].t, 'events are in order');
    for (const e of events.flatMap((ev) => ev.enemies || [])) {
      assert.ok(Number.isSafeInteger(e.hp) && e.hp >= 1, `level ${n} enemy health`);
      assert.ok(Math.abs(e.x) < SS.CONFIG.roadHalf && e.z >= 0, 'enemy is on the road');
      assert.ok(SS.ENEMIES[e.kind], 'enemy kind exists');
    }
  }
});

test('every pair of gates offers at least one good choice', () => {
  for (const n of numbers) {
    for (const e of SS.generateLevel(n, 11).events.filter((ev) => ev.type === 'gates')) {
      assert.ok(SS.isGoodGate(e.left) || SS.isGoodGate(e.right), `level ${n}`);
    }
  }
});

test('the gold football can be reached in every level from 12 on', () => {
  for (const n of numbers.filter((v) => v >= 12)) {
    const crates = SS.generateLevel(n, 4).events.filter((e) => e.type === 'crate').length;
    assert.equal(crates, SS.BALLS.length - 1, `level ${n}`);
  }
});

test('difficulty keeps rising but never passes its ceiling', () => {
  assert.ok(SS.difficulty(1) < SS.difficulty(10) && SS.difficulty(10) < SS.difficulty(50));
  assert.ok(SS.difficulty(1e9) <= 8);
});

test('after a loss the same level comes back with slightly weaker opponents', () => {
  const health = (losses) => SS.generateLevel(9, 5, losses).events.flatMap((e) => e.enemies || []).reduce((s, e) => s + e.hp, 0);
  const layout = (losses) => SS.generateLevel(9, 5, losses).events.map((e) => [e.t, e.type, e.side, e.left, e.right, e.cards]);
  assert.ok(health(1) < health(0) && health(3) < health(1));
  assert.ok(health(100) > health(0) / 2, 'but never much weaker');
  assert.deepEqual(layout(3), layout(0));
});

test('tougher enemies are introduced gradually', () => {
  const kinds = (n) => {
    const found = new Set();
    for (let s = 0; s < 40; s++) {
      for (const ev of SS.generateLevel(n, s).events) for (const e of ev.enemies || []) found.add(e.kind);
    }
    return [...found].sort();
  };
  assert.deepEqual(kinds(1), ['boss', 'runner']);
  assert.deepEqual(kinds(3), ['boss', 'brute', 'runner', 'sprinter']);
});

test('every level has split fields, with the cards and the crowd on different halves', () => {
  for (const n of numbers) {
    const { events } = SS.generateLevel(n, 6);
    const rows = events.filter((e) => e.type === 'cards');
    assert.ok(rows.length >= 3, `level ${n}`);
    for (const row of rows) {
      const crowd = events.find((e) => e.type === 'wave' && e.t === row.t).enemies;
      assert.ok(crowd.length >= 40 && crowd.length <= 170, `level ${n} crowd of ${crowd.length}`);
      assert.ok(crowd.every((e) => e.x * row.side < 0), `level ${n} keeps them apart`);
      assert.ok(row.cards.every((card) => card.value >= 1 && card.limit > card.value));
    }
    assert.ok(events.find((e) => e.boss).enemies.length > 40, 'the boss brings a crowd');
  }
});
