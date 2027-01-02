const test = require('node:test');
const assert = require('node:assert/strict');
const { SS, person, playLevel } = require('./helpers.js');

function buyCheapest(save) {
  const cost = (id) => SS.upgradeCost(id, save.teams[save.team].upgrades[id]);
  const id = Object.keys(SS.UPGRADES).sort((a, b) => cost(a) - cost(b))[0];
  return SS.buyUpgrade(save, id);
}

test('a clumsy player who spends coins as they come loses now and then, but never gets stuck', () => {
  let losses = 0;
  for (const seed of [1, 2, 3]) {
    const save = SS.cleanSave({ seed });
    const mine = save.teams[save.team];
    let games = 0;
    while (mine.level <= 40) {
      const g = playLevel(mine.level, seed, mine.upgrades, person(seed * 1000 + ++games), mine.losses);
      if (g.status === 'lost') losses++;
      SS.finishLevel(save, g);
      assert.ok(mine.losses < 10, `stuck on level ${mine.level}, seed ${seed}`);
      while (buyCheapest(save));
    }
  }
  assert.ok(losses >= 12, `too easy: only ${losses} losses in 120 levels`);
});
