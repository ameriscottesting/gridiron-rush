const test = require('node:test');
const assert = require('node:assert/strict');
const { playLevel } = require('./helpers.js');

test('early random levels can be won without any upgrades', () => {
  for (let n = 1; n <= 6; n++) {
    for (let seed = 1; seed <= 25; seed++) {
      assert.equal(playLevel(n, seed).status, 'won', `level ${n}, seed ${seed}`);
    }
  }
});
