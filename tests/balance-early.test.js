const test = require('node:test');
const assert = require('node:assert/strict');
const { playLevel } = require('./helpers.js');

test('the first two levels can be won by one player without any upgrades', () => {
  for (const n of [1, 2]) {
    for (let seed = 1; seed <= 25; seed++) {
      assert.equal(playLevel(n, seed).status, 'won', `level ${n}, seed ${seed}`);
    }
  }
});

test('the squad does not grow without end', () => {
  for (let seed = 1; seed <= 25; seed++) {
    const { squad } = playLevel(1, seed);
    assert.ok(squad >= 30 && squad <= 150, `${squad} players at the end of level 1, seed ${seed}`);
  }
});
