const test = require('node:test');
const assert = require('node:assert/strict');
const { playLevel } = require('./helpers.js');

const wins = (play) => Array.from({ length: 20 }, (_, i) => play(i + 1)).filter((g) => g.status === 'won').length;

test('standing still loses, so the player matters', () => {
  const won = wins((seed) => playLevel(15, seed, {}, () => 0));
  assert.ok(won <= 4, `won ${won} of 20 without moving`);
});

test('high levels need upgrades', () => {
  const won = wins((seed) => playLevel(60, seed));
  assert.ok(won <= 2, `won ${won} of 20 with no upgrades`);
});
