const test = require('node:test');
const assert = require('node:assert/strict');
const { playLevel } = require('./helpers.js');

const wins = (play) => Array.from({ length: 20 }, (_, i) => play(i + 1)).filter((g) => g.status === 'won').length;

test('standing still loses, so the player matters', () => {
  const won = wins((seed) => playLevel(15, seed, {}, () => 0));
  assert.ok(won <= 4, `won ${won} of 20 without moving`);
});

test('from level 6 on you need upgrades', () => {
  for (const n of [6, 15, 60]) {
    const won = wins((seed) => playLevel(n, seed));
    assert.ok(won <= 4, `won ${won} of 20 on level ${n} with no upgrades`);
  }
});
