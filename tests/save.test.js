const test = require('node:test');
const assert = require('node:assert/strict');
const { SS } = require('./helpers.js');

const memory = (text = null) => ({ text, getItem() { return this.text; }, setItem(k, v) { this.text = v; } });

test('progress survives saving and loading', () => {
  const box = memory();
  const save = { levels: { chicago: 42, miami: 3 }, coins: 900, seed: 5, muted: true, team: 'chicago', upgrades: { squad: 1, damage: 2, rate: 3 } };
  assert.equal(SS.writeSave(box, save), true);
  assert.deepEqual(SS.loadSave(box, 1), save);
});

test('a missing or damaged save starts a fresh game', () => {
  const fresh = { levels: {}, coins: 0, seed: 77, muted: false, team: 'new-england', upgrades: { squad: 0, damage: 0, rate: 0 } };
  for (const text of [null, '', '{broken', '[]', '"hi"', '{"level":"x","coins":null}', '{"levels":{"atlantis":5,"miami":"x","dallas":-3}}', '{"levels":7}']) {
    assert.deepEqual(SS.loadSave(memory(text), 77), fresh, String(text));
  }
});

test('losing keeps you on the same level with some coins, winning moves you on', () => {
  const save = SS.cleanSave({ level: 9, coins: 10 });
  const game = SS.createGame(SS.generateLevel(9, 1));
  game.time = 30;
  game.status = 'lost';
  assert.ok(SS.finishLevel(save, game) > 0);
  assert.equal(SS.levelOf(save), 9);
  assert.ok(save.coins > 10);
  game.status = 'won';
  SS.finishLevel(save, game);
  assert.equal(SS.levelOf(save), 10);
});

test('every team has its own level, and a new team starts at level 1', () => {
  const box = memory();
  const save = SS.cleanSave({ team: 'dallas', levels: { dallas: 6 }, coins: 50, upgrades: { squad: 2 } });
  const won = SS.createGame(SS.generateLevel(1, 1));
  won.status = 'won';
  save.team = 'miami';
  assert.equal(SS.levelOf(save), 1);
  SS.finishLevel(save, won);
  assert.equal(SS.levelOf(save), 2);
  SS.writeSave(box, save);
  const later = SS.loadSave(box);
  assert.equal(SS.levelOf(later), 2);
  later.team = 'dallas';
  assert.equal(SS.levelOf(later), 6);
  assert.equal(SS.levelOf(later, 'chicago'), 1);
  assert.ok(later.coins > 50); // coins and upgrades are shared
  assert.equal(later.upgrades.squad, 2);
});

test('a save from before teams had their own level gives it to the chosen team', () => {
  const old = memory('{"level":5,"coins":320,"seed":9,"muted":false,"team":"new-england","upgrades":{"squad":1,"damage":1,"rate":0}}');
  const save = SS.loadSave(old, 1);
  assert.deepEqual(save.levels, { 'new-england': 5 });
  assert.equal(save.coins, 320);
  SS.writeSave(old, save);
  assert.deepEqual(SS.loadSave(old, 1), save);
});

test('impossible values are brought back into range', () => {
  const s = SS.cleanSave({ level: -4, coins: -10, upgrades: { squad: 999, damage: -1, rate: 2.7 } });
  assert.equal(SS.levelOf(s), 1);
  assert.equal(s.coins, 0);
  assert.deepEqual(s.upgrades, { squad: SS.UPGRADES.squad.max, damage: 0, rate: 2 });
});

test('you start with New England, also when the saved team does not exist', () => {
  assert.equal(SS.cleanSave(null).team, 'new-england');
  assert.equal(SS.cleanSave({ team: 'atlantis' }).team, 'new-england');
  assert.equal(SS.cleanSave({ team: 'dallas' }).team, 'dallas');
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
