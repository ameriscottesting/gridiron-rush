const path = require('node:path');

const game = path.join(__dirname, '../app/src/main/assets/game');
for (const f of ['rng', 'config', 'teams', 'levels', 'engine', 'save', 'pictures']) require(path.join(game, `${f}.js`));
const SS = globalThis.SS;
const DT = 1 / 60;

// A simple player: takes the better gate, otherwise lines up on the nearest threat.
function botTarget(g) {
  const gate = g.gates.find((q) => q.z < 22);
  if (gate) {
    const score = (s) => (s.op === 'rate' || s.op === 'power' ? g.squad * 1.2 : SS.applyGate(g.squad, s));
    return score(gate.sides[0]) >= score(gate.sides[1]) ? -2.2 : 2.2;
  }
  // Split field: collect cards for as long as the crowd can still be stopped.
  const crowd = g.enemies.filter((e) => e.lane);
  const loose = g.enemies.filter((e) => !e.lane && e.z < 20).sort((a, b) => a.z / a.speed - b.z / b.speed)[0];
  if (loose) return loose.x;
  if (g.cards.length && !crowd.length && !g.enemies.some((e) => e.z < 25)) return g.cards[0].side * 2.6;
  if (g.cards.length && crowd.length) {
    const box = g.crates.find((c) => c.z < 28);
    if (box) return box.x;
    const dps = g.squad * SS.ballDps(SS.BALLS[g.ball]) * g.damageMul * g.rateMul;
    const need = crowd.filter((e) => e.kind !== 'boss').reduce((s, e) => s + e.hp, 0) / dps;
    const front = Math.min(...crowd.map((e) => e.z / e.speed));
    const depth = crowd.length / 6 / SS.CONFIG.crowdSpeed;
    const cards = g.cards[0].side * 2.6;
    return g.cards[0].z < 12 && need < front + depth * 0.5 ? cards : -cards;
  }
  let best = null;
  let soonest = Infinity;
  for (const e of g.enemies) {
    const eta = e.z / e.speed;
    if (eta < soonest) { soonest = eta; best = e; }
  }
  const crate = g.crates[0];
  if (crate && crate.z < 28 && soonest > 2) return crate.x;
  return best ? best.x : 0;
}

function playLevel(n, seed = 1, upgrades = {}, control = botTarget, losses = 0) {
  const g = SS.createGame(SS.generateLevel(n, seed, losses), upgrades);
  let ticks = 0;
  let aim = 0;
  while (g.status === 'playing' && ticks++ < 60 * 240) {
    if (ticks % 4 === 1) aim = control(g); // about as quick as a person
    SS.stepGame(g, DT, aim);
    g.fx.length = 0;
  }
  return g;
}

// Someone clumsier: sees things almost half a second late, aims a little off, and
// never plays a level the same way twice (`luck` is the seed).
function person(luck) {
  const rng = SS.createRng(luck);
  let calls = 0;
  let aim = 0;
  let next = 0;
  return (g) => {
    if (calls++ % 6 === 0) {
      aim = next;
      next = botTarget(g) + rng.range(-0.8, 0.8);
    }
    return aim;
  };
}

module.exports = { SS, DT, botTarget, person, playLevel };
