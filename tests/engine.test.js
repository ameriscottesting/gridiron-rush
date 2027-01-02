const test = require('node:test');
const assert = require('node:assert/strict');
const { SS, DT } = require('./helpers.js');

// Four players and nothing else but what the test adds; `later` keeps it running.
function arena(events = [], upgrades) {
  const later = { t: 1e6, type: 'wave', enemies: [] };
  const g = SS.createGame({ number: 1, theme: 0, length: 60, events: [...events, later] }, upgrades);
  g.squad += 3;
  return g;
}
function run(g, seconds, x = g.x) {
  for (let i = 0; i < seconds * 60 && g.status === 'playing'; i++) SS.stepGame(g, DT, x);
  return g;
}
const gates = (left, right) => ({
  t: 0, type: 'gates', charge: 1, left: { limit: left.value, ...left }, right: { limit: right.value, ...right },
});
const wave = (...enemies) => ({ t: 0, type: 'wave', enemies });

test('the squad follows the finger but stays on the road', () => {
  assert.ok(Math.abs(run(arena(), 1, 2).x - 2) < 0.01);
  const g = run(arena(), 2, 999);
  assert.ok(g.x > 3 && g.x < SS.CONFIG.roadHalf);
  assert.ok(Number.isFinite(run(arena(), 1, NaN).x));
});

test('the squad gets the gate on its own side', () => {
  const pair = () => gates({ op: 'add', value: 10 }, { op: 'mul', value: 2 });
  assert.equal(run(arena([pair()]), 7, -3).squad, 14);
  assert.equal(run(arena([pair()]), 7, 3).squad, 8);
});

test('gates can take players away and can end the run', () => {
  const g = run(arena([gates({ op: 'add', value: -2 }, { op: 'add', value: -50 })]), 7, 3);
  assert.equal(g.squad, 0);
  assert.equal(g.status, 'lost');
  assert.equal(SS.applyGate(10, { op: 'mul', value: 0.5 }), 5);
});

test('hitting a plus gate raises its number up to its limit', () => {
  const g = run(arena([gates({ op: 'add', value: 2, limit: 9 }, { op: 'add', value: 2, limit: 9 })]), 5, -3);
  assert.equal(g.gates[0].sides[0].value, 9);
  assert.equal(g.gates[0].sides[1].value, 2);
});

test('the squad never grows past the cap', () => {
  assert.equal(SS.applyGate(900, { op: 'mul', value: 2 }), SS.CONFIG.maxSquad);
});

test('speed and power gates improve the throws', () => {
  const g = run(arena([gates({ op: 'rate', value: 0.2 }, { op: 'power', value: 0.2 })]), 7, -3);
  assert.ok(Math.abs(g.rateMul - 1.2) < 1e-9);
  assert.equal(g.damageMul, 1);
});

test('thrown balls take out enemies in front and miss enemies to the side', () => {
  const g = run(arena([wave(
    { kind: 'runner', x: 0, z: 0, hp: 3, power: 1 },
    { kind: 'runner', x: 4.4, z: 0, hp: 3, power: 1 },
  )]), 5, 0);
  assert.equal(g.kills, 1);
  assert.equal(g.enemies.length, 1);
});

test('an enemy that gets through costs players once', () => {
  const g = run(arena([wave({ kind: 'runner', x: 0, z: 0, hp: 1e6, power: 3 })]), 10, 0);
  assert.equal(g.squad, 1);
  assert.equal(g.enemies.length, 0);
});

test('losing every player loses the level, and nothing moves afterwards', () => {
  const g = run(arena([wave({ kind: 'boss', x: 0, z: 0, hp: 1e9, power: 9999 })]), 30, 0);
  assert.equal(g.status, 'lost');
  const time = g.time;
  SS.stepGame(g, DT, 3);
  assert.equal(g.time, time);
});

test('clearing the last enemy wins the level', () => {
  const events = [wave({ kind: 'runner', x: 0, z: 0, hp: 1, power: 1 })];
  const g = run(SS.createGame({ number: 1, theme: 0, length: 1, events }), 20, 0);
  assert.equal(g.status, 'won');
  assert.equal(SS.progress(g), 1);
});

test('breaking a crate gives the next football', () => {
  const g = run(arena([{ t: 0, type: 'crate', x: 0, hp: 5 }]), 6, 0);
  assert.equal(SS.BALLS[g.ball].id, 'pro');
});

test('running into an unbroken crate hurts, and dodging it does not', () => {
  const crate = { t: 0, type: 'crate', x: 0, hp: 1e6 };
  assert.equal(run(arena([crate]), 7, 0).squad, 3);
  assert.equal(run(arena([crate]), 7, 4).squad, 4);
});

test('a crate at the gold football gives extra power instead', () => {
  const g = arena([{ t: 0, type: 'crate', x: 0, hp: 5 }]);
  g.ball = SS.BALLS.length - 1;
  run(g, 6, 0);
  assert.equal(g.ball, SS.BALLS.length - 1);
  assert.ok(g.damageMul > 1);
});

test('one red or gold ball can take out two opponents, one green ball cannot', () => {
  const outsFromOneThrow = (id) => {
    const g = arena([wave(
      { kind: 'runner', x: 0, z: 0, hp: 1, power: 1 },
      { kind: 'runner', x: 0, z: 0.9, hp: 1, power: 1 },
    )]);
    g.squad = 1;
    g.ball = SS.BALLS.findIndex((w) => w.id === id);
    g.cooldown = 4; // hold fire until the pair is well within range
    while (g.throws.length === 0) SS.stepGame(g, DT, 0);
    g.cooldown = 99;
    return run(g, 1, 0).kills;
  };
  assert.equal(outsFromOneThrow('red'), 2);
  assert.equal(outsFromOneThrow('gold'), 2);
  assert.equal(outsFromOneThrow('green'), 1);
});

test('a bigger squad does more damage without throwing endless balls', () => {
  const shoot = (squad) => {
    const g = arena();
    g.squad = squad;
    SS.stepGame(g, DT, 0);
    return { count: g.throws.length, total: g.throws.reduce((s, b) => s + b.damage, 0) };
  };
  assert.equal(shoot(500).count, SS.CONFIG.maxStreams);
  assert.ok(Math.abs(shoot(500).total - 500) < 1e-6);
  assert.ok(Math.abs(shoot(5).total - 5) < 1e-6);
});

test('later footballs are stronger than earlier ones', () => {
  const dps = SS.BALLS.map(SS.ballDps);
  for (let i = 1; i < dps.length; i++) assert.ok(dps[i] > dps[i - 1], SS.BALLS[i].name);
});

test('upgrades change the starting squad and throws', () => {
  const level = SS.generateLevel(1, 1);
  assert.equal(SS.createGame(level).squad, 1);
  const g = SS.createGame(level, { squad: 3, damage: 5, rate: 2 });
  assert.equal(g.squad, 4);
  assert.ok(g.damageMul > 1.39 && g.rateMul > 1.09);
});

const cards = (side, count, extra = {}) => ({
  t: 0, type: 'cards', side, charge: 1e9, cards: Array.from({ length: count }, () => ({ value: 1, limit: 3 })), ...extra,
});

test('each plus card adds players, but only on its own half of the field', () => {
  assert.equal(run(arena([cards(1, 5)]), 9, 3).squad, 9);
  assert.equal(run(arena([cards(1, 5)]), 9, -3).squad, 4);
});

test('hitting plus cards raises them up to their limit', () => {
  assert.equal(run(arena([cards(1, 2, { charge: 1 })]), 9, 3).squad, 10);
});

test('a strong ball keeps going until its strength is used up', () => {
  const line = Array.from({ length: 8 }, (_, i) => ({ kind: 'runner', x: 0, z: i, hp: 1, power: 1 }));
  const g = arena([wave(...line)]);
  Object.assign(g, { squad: 1, damageMul: 5, cooldown: 4 });
  while (g.throws.length === 0) SS.stepGame(g, DT, 0);
  g.cooldown = 99;
  assert.equal(run(g, 1, 0).kills, 5);
});

test('a big crowd getting through costs its total strength, not one player each', () => {
  const crowd = Array.from({ length: 10 }, () => ({ kind: 'runner', x: 4, z: 0, hp: 1e6, power: 0.25, lane: true }));
  assert.equal(run(arena([wave(...crowd)]), 10, -3).squad, 2);
});

test('every hit reports its damage, and the numbers add up to the health lost', () => {
  const g = arena([wave({ kind: 'brute', x: 0, z: 0, hp: 6, power: 1 })]);
  let shown = 0;
  while (g.kills === 0 && g.time < 20) {
    SS.stepGame(g, DT, 0);
    shown += g.fx.filter((fx) => fx.type === 'hit').reduce((s, fx) => s + fx.damage, 0);
    g.fx.length = 0;
  }
  assert.ok(Math.abs(shown - 6) < 1e-6);
});
