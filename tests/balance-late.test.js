const test = require('node:test');
const assert = require('node:assert/strict');
const { SS, playLevel } = require('./helpers.js');

test('very high levels can be won with full upgrades', () => {
  const full = Object.fromEntries(Object.entries(SS.UPGRADES).map(([id, u]) => [id, u.max]));
  for (const n of [50, 200, 1000, 1e6]) {
    for (let seed = 1; seed <= 25; seed++) {
      assert.equal(playLevel(n, seed, full).status, 'won', `level ${n}, seed ${seed}`);
    }
  }
});
