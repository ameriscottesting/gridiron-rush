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
  let best = null;
  let soonest = Infinity;
  for (const e of g.enemies) {
    const eta = e.z / e.speed;
    if (eta < soonest) { soonest = eta; best = e; }
  }
  const crate = g.crates[0];
  if (crate && crate.z < 44 && soonest > 2) return crate.x;
  return best ? best.x : 0;
}

function playLevel(n, seed = 1, upgrades = {}, control = botTarget) {
  const g = SS.createGame(SS.generateLevel(n, seed), upgrades);
  let ticks = 0;
  while (g.status === 'playing' && ticks++ < 60 * 240) {
    SS.stepGame(g, DT, control(g));
    g.fx.length = 0;
  }
  return g;
}

module.exports = { SS, DT, botTarget, playLevel };
