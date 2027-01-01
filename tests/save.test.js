const test = require('node:test');
const assert = require('node:assert/strict');
const { SS } = require('./helpers.js');

const memory = (text = null) => ({ text, getItem() { return this.text; }, setItem(k, v) { this.text = v; } });

test('progress survives saving and loading', () => {
  const box = memory();
  const save = { level: 42, coins: 900, seed: 5, muted: true, upgrades: { squad: 1, damage: 2, rate: 3 } };
  assert.equal(SS.writeSave(box, save), true);
  assert.deepEqual(SS.loadSave(box, 1), save);
});

test('a missing or damaged save starts a fresh game', () => {
  const fresh = { level: 1, coins: 0, seed: 77, muted: false, upgrades: { squad: 0, damage: 0, rate: 0 } };
  for (const text of [null, '', '{broken', '[]', '"hi"', '{"level":"x","coins":null}']) {
    assert.deepEqual(SS.loadSave(memory(text), 77), fresh, String(text));
  }
});

test('impossible values are brought back into range', () => {
  const s = SS.cleanSave({ level: -4, coins: -10, upgrades: { squad: 999, damage: -1, rate: 2.7 } });
  assert.equal(s.level, 1);
  assert.equal(s.coins, 0);
  assert.deepEqual(s.upgrades, { squad: SS.UPGRADES.squad.max, damage: 0, rate: 2 });
});

test('full storage does not crash the game', () => {
  assert.equal(SS.writeSave({ setItem() { throw new Error('full'); } }, {}), false);
});

test('upgrades cost coins, get dearer and stop at their maximum', () => {
  const s = SS.cleanSave({ coins: 45 });
  assert.equal(SS.buyUpgrade(s, 'squad'), true);
  assert.equal(s.coins, 5);
  assert.equal(SS.buyUpgrade(s, 'squad'), false);
  assert.ok(SS.upgradeCost('squad', 1) > SS.upgradeCost('squad', 0));
  const rich = SS.cleanSave({ coins: 1e12, upgrades: { squad: SS.UPGRADES.squad.max } });
  assert.equal(SS.buyUpgrade(rich, 'squad'), false);
});
