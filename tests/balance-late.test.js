const test = require('node:test');
const assert = require('node:assert/strict');
const { SS, playLevel } = require('./helpers.js');

test('very high levels can be won with full upgrades, mostly at the first try', () => {
  const full = Object.fromEntries(Object.entries(SS.UPGRADES).map(([id, u]) => [id, u.max]));
  let first = 0;
  for (const n of [50, 200, 1000, 1e6]) {
    for (let seed = 1; seed <= 25; seed++) {
      let losses = 0;
      while (playLevel(n, seed, full, undefined, losses).status !== 'won') {
        losses++;
        assert.ok(losses < 8, `level ${n}, seed ${seed}`);
      }
      if (losses === 0) first++;
    }
  }
  assert.ok(first >= 75, `${first} of 100 at the first try`);
});
