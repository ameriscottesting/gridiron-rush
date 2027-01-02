const test = require('node:test');
const assert = require('node:assert/strict');
const { SS } = require('./helpers.js');

const memory = (text = null) => ({ text, getItem() { return this.text; }, setItem(k, v) { this.text = v; } });

const nothing = { level: 1, losses: 0, coins: 0, upgrades: { squad: 0, damage: 0, rate: 0 } };
const mine = (save) => save.teams[save.team];
// A save in today's form in which only these teams have been played.
const made = (played, rest = {}) => SS.cleanSave({ teams: played, ...rest });

test('progress survives saving and loading', () => {
  const box = memory();
  const chicago = { level: 42, losses: 2, coins: 900, upgrades: { squad: 1, damage: 2, rate: 3 } };
  const save = made({ chicago, miami: { level: 3 } }, { seed: 5, muted: true, team: 'chicago' });
  assert.equal(SS.writeSave(box, save), true);
  const again = SS.loadSave(box, 1);
  assert.deepEqual(again, save);
  assert.deepEqual(mine(again), chicago);
  assert.equal(again.teams.miami.level, 3);
});

test('a missing or damaged save starts a fresh game', () => {
  const broken = [null, '', '{broken', '[]', '"hi"', '{"level":"x","coins":null}', '{"levels":7}',
    '{"levels":{"atlantis":5,"miami":"x","dallas":-3}}', '{"teams":{"miami":4,"atlantis":{"level":5},"dallas":{"level":-3,"upgrades":1}}}'];
  for (const text of broken) {
    const save = SS.loadSave(memory(text), 77);
    assert.equal(save.seed, 77);
    assert.equal(save.team, 'new-england');
    assert.equal(Object.keys(save.teams).length, 32);
    for (const team of Object.values(save.teams)) assert.deepEqual(team, nothing, String(text));
  }
});

test('losing keeps you on the same level with some coins, winning moves you on', () => {
  const save = made({ 'new-england': { level: 9, coins: 10 } });
  const game = SS.createGame(SS.generateLevel(9, 1));
  game.time = 30;
  game.status = 'lost';
  assert.ok(SS.finishLevel(save, game) > 0);
  assert.equal(mine(save).level, 9);
  assert.ok(mine(save).coins > 10);
  assert.equal(mine(save).losses, 1);
  game.status = 'won';
  SS.finishLevel(save, game);
  assert.equal(mine(save).level, 10);
  assert.equal(mine(save).losses, 0);
});

test('every team starts from scratch and keeps its own level, coins and upgrades', () => {
  const box = memory();
  const dallas = { level: 6, losses: 1, coins: 50, upgrades: { squad: 2, damage: 0, rate: 1 } };
  const save = made({ dallas }, { team: 'dallas' });
  const won = SS.createGame(SS.generateLevel(1, 1));
  won.status = 'won';
  save.team = 'miami';
  assert.deepEqual(mine(save), nothing);
  SS.finishLevel(save, won);
  const earned = mine(save).coins;
  const price = SS.upgradeCost('squad', 0);
  assert.ok(earned >= price);
  assert.equal(SS.buyUpgrade(save, 'squad'), true);
  SS.writeSave(box, save);
  const later = SS.loadSave(box);
  assert.deepEqual(mine(later), { level: 2, losses: 0, coins: earned - price, upgrades: { squad: 1, damage: 0, rate: 0 } });
  later.team = 'dallas';
  assert.deepEqual(mine(later), dallas);
  assert.deepEqual(later.teams.chicago, nothing);
});

test('what teams shared in older saves goes to the chosen team, and every level is kept', () => {
  const shared = '"coins":320,"seed":9,"muted":false,"upgrades":{"squad":1,"damage":1,"rate":0}';
  const kept = { level: 5, losses: 0, coins: 320, upgrades: { squad: 1, damage: 1, rate: 0 } };
  const first = SS.loadSave(memory(`{"level":5,"team":"miami",${shared}}`), 1);
  assert.deepEqual(first.teams, made({ miami: kept }).teams);
  const second = SS.loadSave(memory(`{"levels":{"miami":5,"dallas":3},"team":"miami",${shared}}`), 1);
  assert.deepEqual(second.teams, made({ miami: kept, dallas: { level: 3 } }).teams);
  const unplayed = SS.loadSave(memory(`{"levels":{"dallas":3},"team":"miami",${shared}}`), 1);
  assert.deepEqual(unplayed.teams.miami, { ...kept, level: 1 });
  const box = memory();
  SS.writeSave(box, second);
  assert.deepEqual(SS.loadSave(box, 1), second);
});

test('impossible values are brought back into range', () => {
  const s = mine(made({ 'new-england': { level: -4, coins: -10, upgrades: { squad: 999, damage: -1, rate: 2.7 } } }));
  assert.equal(s.level, 1);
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
  const price = SS.upgradeCost('squad', 0);
  const s = made({ 'new-england': { coins: price + 5 } });
  assert.equal(SS.buyUpgrade(s, 'squad'), true);
  assert.equal(mine(s).coins, 5);
  assert.equal(SS.buyUpgrade(s, 'squad'), false);
  assert.ok(SS.upgradeCost('squad', 1) > price);
  const rich = made({ 'new-england': { coins: 1e12, upgrades: { squad: SS.UPGRADES.squad.max } } });
  assert.equal(SS.buyUpgrade(rich, 'squad'), false);
});
