const test = require('node:test');
const assert = require('node:assert/strict');
const { SS } = require('./helpers.js');

test('there are 32 teams with their own id, name and valid colours', () => {
  assert.equal(SS.TEAMS.length, 32);
  assert.equal(new Set(SS.TEAMS.map((t) => t.id)).size, 32);
  assert.equal(new Set(SS.TEAMS.map((t) => t.name)).size, 32);
  for (const t of SS.TEAMS.flatMap((home) => [home, home.away])) {
    for (const part of ['helmet', 'mask', 'jersey', 'number', 'sleeve', 'pants', 'side', 'socks']) assert.match(t[part], /^#[0-9a-f]{6}$/, `${t.id} ${part}`);
    assert.ok(t.stripe === null || /^#[0-9a-f]{6}$/.test(t.stripe), t.id);
    assert.ok(SS.colorGap(t.jersey, t.number) > 90, `${t.id} numbers can be read on the jersey`);
  }
});

test('teams wear their real colours', () => {
  const wears = (id) => { const t = SS.teamById(id); return [t.helmet, t.jersey, t.pants]; };
  assert.deepEqual(wears('new-england'), ['#b0b7bc', '#002244', '#b0b7bc']); // silver, navy, silver
  assert.equal(SS.teamById('new-england').mask, '#c60c30'); // red
  assert.deepEqual(wears('baltimore'), ['#101012', '#2f1a78', '#ffffff']); // black, purple, white
  assert.deepEqual(wears('green-bay'), ['#ffb612', '#203731', '#ffb612']); // gold, green, gold
  assert.deepEqual(wears('atlanta'), ['#101012', '#a71930', '#ffffff']); // black, red, white
});

test('away jerseys are white', () => {
  for (const t of SS.TEAMS) assert.equal(t.away.jersey, '#ffffff', t.id);
});

test('you never play your own team or the same team twice in a row', () => {
  for (const mine of SS.TEAMS) {
    let previous = null;
    for (let level = 1; level <= 200; level++) {
      const { id } = SS.opponentFor(level, 5, mine.id);
      assert.notEqual(id, mine.id);
      assert.notEqual(id, previous);
      previous = id;
    }
  }
});

test('you meet all 31 other teams before one comes back', () => {
  const met = new Set();
  for (let level = 1; level <= 31; level++) met.add(SS.opponentFor(level, 9, 'miami').id);
  assert.equal(met.size, 31);
});

test('opponents work at any level number and stay the same on a retry', () => {
  for (const level of [1, 32, 1e6, 1e12]) {
    assert.ok(SS.opponentFor(level, 3, 'dallas').name);
    assert.deepEqual(SS.opponentFor(level, 3, 'dallas'), SS.opponentFor(level, 3, 'dallas'));
  }
});

test('the two jerseys on the field never look alike', () => {
  for (const mine of SS.TEAMS) {
    for (const other of SS.TEAMS) {
      if (mine === other) continue;
      assert.ok(SS.colorGap(SS.visitorKit(other, mine).jersey, mine.jersey) >= 110, `${mine.id} against ${other.id}`);
    }
  }
});
