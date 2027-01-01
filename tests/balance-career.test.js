const test = require('node:test');
const assert = require('node:assert/strict');
const { SS, playLevel } = require('./helpers.js');

function buyCheapest(save) {
  const cost = (id) => SS.upgradeCost(id, save.upgrades[id]);
  const id = Object.keys(SS.UPGRADES).sort((a, b) => cost(a) - cost(b))[0];
  return SS.buyUpgrade(save, id);
}

test('a player who spends coins as they come never gets stuck', () => {
  for (const seed of [1, 2, 3]) {
    const save = SS.cleanSave({ seed });
    let tries = 0;
    while (SS.levelOf(save) <= 60) {
      const g = playLevel(SS.levelOf(save), save.seed, save.upgrades);
      SS.finishLevel(save, g);
      tries = g.status === 'won' ? 0 : tries + 1;
      assert.ok(tries < 8, `stuck on level ${SS.levelOf(save)}, seed ${seed}`);
      while (buyCheapest(save));
    }
  }
});
