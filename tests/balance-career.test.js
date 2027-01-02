const test = require('node:test');
const assert = require('node:assert/strict');
const { SS, playLevel } = require('./helpers.js');

function buyCheapest(save) {
  const cost = (id) => SS.upgradeCost(id, save.teams[save.team].upgrades[id]);
  const id = Object.keys(SS.UPGRADES).sort((a, b) => cost(a) - cost(b))[0];
  return SS.buyUpgrade(save, id);
}

test('a player who spends coins as they come never gets stuck', () => {
  for (const seed of [1, 2, 3]) {
    const save = SS.cleanSave({ seed });
    const mine = save.teams[save.team];
    let tries = 0;
    while (mine.level <= 60) {
      const g = playLevel(mine.level, save.seed, mine.upgrades);
      SS.finishLevel(save, g);
      tries = g.status === 'won' ? 0 : tries + 1;
      assert.ok(tries < 8, `stuck on level ${mine.level}, seed ${seed}`);
      while (buyCheapest(save));
    }
  }
});
