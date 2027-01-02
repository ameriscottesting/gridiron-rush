// Level generator. Level N exists for every N, forever. It follows how strong a
// decent player should be at each moment and sizes enemies against that, so
// random levels stay beatable instead of being a dice roll.
(function () {
  const SS = (globalThis.SS = globalThis.SS || {});

  SS.difficulty = (n) => 0.45 + 6.8 * (1 - Math.exp(-(n - 1) / 22));

  SS.isGoodGate = (g) => g.op === 'rate' || g.op === 'power'
    || (g.op === 'add' && g.value > 0) || (g.op === 'mul' && g.value >= 1);

  SS.applyGate = function (squad, gate) {
    let n = squad;
    if (gate.op === 'add') n = squad + gate.value;
    if (gate.op === 'mul') n = Math.round(squad * gate.value);
    return Math.max(0, Math.min(SS.CONFIG.maxSquad, n));
  };

  function makeGates(rng, expected, index) {
    const add = () => ({ op: 'add', value: Math.max(1, Math.round(expected * rng.range(0.15, 0.35))) });
    const mul = () => ({ op: 'mul', value: rng.chance(0.2) ? 2 : 1.5 });
    const boost = () => ({ op: rng.pick(['rate', 'power']), value: 0.2 });
    const bad = () => (rng.chance(0.7)
      ? { op: 'add', value: -Math.max(1, Math.round(expected * rng.range(0.15, 0.4))) }
      : { op: 'mul', value: 0.5 });

    const roll = rng.next();
    let good;
    let other;
    if (index === 0) { good = add(); other = add(); }
    else if (roll < 0.4) { good = add(); other = bad(); }
    else if (roll < 0.55) { good = mul(); other = bad(); }
    else if (roll < 0.75) { good = add(); other = mul(); }
    else if (roll < 0.9) { good = add(); other = boost(); }
    else { good = add(); other = add(); }

    const pair = rng.chance(0.5) ? [good, other] : [other, good];
    // Shooting an add gate raises its number, up to `limit`.
    return pair.map((g) => ({
      ...g,
      limit: g.op === 'add' ? g.value + Math.max(1, Math.round(expected * 0.15)) : g.value,
    }));
  }

  // Each wave draws its own numbers, so its size never changes the rest of the level.
  const fork = (rng) => SS.createRng(rng.int(0, 4294967295));

  function makeWave(rng, n, totalHp, expected) {
    const kinds = ['runner'];
    if (n >= 2) kinds.push('sprinter');
    if (n >= 3) kinds.push('brute');
    const main = rng.pick(kinds);
    const most = 16 + Math.min(24, n);
    const count = main === 'brute' ? rng.int(2, 5) : Math.max(rng.int(9, 16), Math.min(most, Math.round(totalHp / 2)));
    const shape = rng.pick(['cluster', 'line', 'scatter', 'column']);
    const centre = rng.range(-2.8, 2.8);
    const small = kinds.filter((k) => k !== 'brute');
    const list = [];
    for (let i = 0; i < count; i++) {
      let kind = main;
      if (main !== 'brute' && rng.chance(0.15)) kind = rng.pick(small);
      let x;
      let z;
      if (shape === 'cluster') { x = centre + rng.range(-1.6, 1.6); z = rng.range(0, 7); }
      else if (shape === 'line') { x = -4 + (8 * (i % 7)) / 6; z = Math.floor(i / 7) * 2.6; }
      else if (shape === 'scatter') { x = rng.range(-4.3, 4.3); z = rng.range(0, 13); }
      else { x = centre + ((i % 3) - 1) * 1.1; z = Math.floor(i / 3) * 1.6; }
      if (kind === 'brute') z *= 1.8;
      list.push({ kind, x: Math.max(-4.4, Math.min(4.4, x)), z });
    }
    const weight = list.reduce((s, e) => s + SS.ENEMIES[e.kind].hp, 0);
    const powerWeight = list.reduce((s, e) => s + SS.ENEMIES[e.kind].power, 0);
    for (const e of list) {
      const def = SS.ENEMIES[e.kind];
      e.hp = Math.max(1, Math.round((totalHp * def.hp) / weight));
      e.power = (expected * 1.4 * def.power) / powerWeight;
    }
    return list;
  }

  // Half the field packed with defenders, shoulder to shoulder.
  function makeCrowd(rng, n, totalHp, expected, side) {
    const count = Math.max(40, Math.min(90 + Math.min(70, n * 5), Math.round(totalHp)));
    const list = [];
    for (let i = 0; i < count; i++) {
      const kind = n >= 3 && i % 23 === 17 ? 'brute' : 'runner';
      const x = side * (0.75 + (i % 6) * 0.74) + rng.range(-0.12, 0.12);
      list.push({ kind, x, z: Math.floor(i / 6) * 0.95 + rng.range(0, 0.4), speed: SS.CONFIG.crowdSpeed, lane: true });
    }
    const weight = list.reduce((s, e) => s + SS.ENEMIES[e.kind].hp, 0);
    const powerWeight = list.reduce((s, e) => s + SS.ENEMIES[e.kind].power, 0);
    for (const e of list) {
      e.hp = Math.max(1, Math.round((totalHp * SS.ENEMIES[e.kind].hp) / weight));
      e.power = (expected * 2 * SS.ENEMIES[e.kind].power) / powerWeight;
    }
    return list;
  }

  // Opponents lose some health each time you lose to them, so no level is a wall.
  SS.tired = (losses) => Math.pow(0.92, Math.min(losses, 7));

  SS.generateLevel = function (n, seed = 1, losses = 0) {
    n = Math.max(1, Math.floor(n));
    const rng = SS.createRng(SS.hashSeed('level', seed, n));
    const tired = SS.tired(losses);
    const diff = SS.difficulty(n) * tired;
    const events = [];
    // Later levels have more crates; from level 12 you can reach the gold ball.
    const crates = Math.min(SS.BALLS.length - 1, 2 + Math.floor(n / 3));
    const segments = Math.max(crates + 1, 5 + Math.min(2, Math.floor(n / 6)) + rng.int(0, 1));
    let squad = SS.CONFIG.startSquad;
    let tier = 0;
    let boost = 1;
    let t = 0.3;
    const dps = () => squad * SS.ballDps(SS.BALLS[tier]) * boost;
    const crateAt = new Set(Array.from({ length: crates }, (_, k) => 1 + Math.floor((k * (segments - 1)) / crates)));

    // A split field: plus cards on one half, a crowd on the other. You cannot do
    // both at once, so every second is a choice between growing and fighting.
    function split(seconds, extra = []) {
      const side = rng.chance(0.5) ? 1 : -1;
      const start = squad;
      const count = rng.int(10, 13);
      const value = Math.max(1, Math.round((squad * 0.22) / count));
      const cards = Array.from({ length: count }, () => ({ value, limit: value + Math.ceil(value * 0.5) }));
      const taken = tier === 0 ? value : (value + cards[0].limit) / 2; // the first ball is too slow to raise them
      events.push({ t, type: 'cards', side: -side, cards, charge: Math.max(1, (dps() * 0.28) / (value + 1)) });
      squad = Math.min(SS.CONFIG.maxSquad * 0.6, squad + count * taken * 0.8);
      // The cards only help from halfway on, so the crowd is sized for a squad in between.
      // The first crowd meets only a few players, and costs fewer.
      const middle = (start + squad) / 2;
      const crowd = makeCrowd(fork(rng), n, (dps() * middle * seconds * diff) / squad, tier === 0 ? start : middle, side);
      const others = extra.map((e) => ({ ...e, x: side * 2.6, lane: true }));
      events.push({ t, type: 'wave', boss: others.length > 0, enemies: [...crowd, ...others] });
      return side;
    }

    for (let i = 0; i < segments; i++) {
      if (i % 2 === 1) {
        const side = split(Math.min(4, 2.5 + n * 0.05));
        if (crateAt.has(i)) {
          events.push({ t, type: 'crate', x: side * 2.6, hp: Math.max(5, Math.round(dps() * 0.6)) });
          tier = Math.min(SS.BALLS.length - 1, tier + 1);
        }
        t += rng.range(10.5, 11.5);
        continue;
      }
      const [left, right] = makeGates(rng, squad, i);
      events.push({ t, type: 'gates', left, right, charge: Math.max(1, dps() * 0.12) });

      // Assume the player raises the better gate, takes it and loses a few teammates.
      const raised = (gate) => SS.applyGate(squad, i > 0 && gate.op === 'add' && gate.value > 0 ? { op: 'add', value: gate.limit } : gate);
      const best = Math.max(raised(left), raised(right));
      if (best <= squad * 1.15) boost *= 1.2;
      squad = Math.min(SS.CONFIG.maxSquad * 0.6, Math.max(squad, best * 0.93));

      // The first wave meets one or two players, so it must not cost them all.
      events.push({ t: t + 2.6, type: 'wave', enemies: makeWave(fork(rng), n, dps() * 2.1 * diff, i === 0 ? 1 : squad) });

      if (crateAt.has(i)) {
        events.push({ t: t + 5.2, type: 'crate', x: rng.pick([-3, 0, 3]), hp: Math.max(5, Math.round(dps() * 0.75)) });
        tier = Math.min(SS.BALLS.length - 1, tier + 1);
        t += 1.6;
      }
      t += rng.range(6.6, 7.8);
    }

    t += 1.5;
    split(Math.min(2.6, 1.6 + n * 0.04), [{ kind: 'boss', z: 4, hp: Math.round(dps() * 5 * Math.pow(SS.difficulty(n), 0.6) * tired), power: SS.ENEMIES.boss.power }]);
    if (n >= 4) events.push({ t: t + 11, type: 'wave', enemies: makeWave(fork(rng), n, dps() * 0.6 * diff, squad * 0.5) });

    events.sort((a, b) => a.t - b.t);
    return { number: n, seed, theme: (n - 1) % 5, events, length: t };
  };
})();
