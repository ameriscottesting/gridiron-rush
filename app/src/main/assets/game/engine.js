// Game rules with no drawing and no browser, so tests can play whole levels.
(function () {
  const SS = (globalThis.SS = globalThis.SS || {});
  const C = SS.CONFIG;

  SS.squadRadius = (n) => Math.min(2.1, 0.3 * Math.sqrt(Math.max(1, n)));

  SS.createGame = function (level, upgrades = {}) {
    return {
      level,
      time: 0,
      nextEvent: 0,
      status: 'playing',
      x: 0,
      squad: C.startSquad + (upgrades.squad || 0),
      ball: 0,
      damageMul: 1 + 0.08 * (upgrades.damage || 0),
      rateMul: 1 + 0.05 * (upgrades.rate || 0),
      cooldown: 0,
      kills: 0,
      enemies: [],
      gates: [],
      cards: [], // the row of plus cards on one half of a split field
      crates: [],
      bruise: 0, // part of a player lost so far
      throws: [],
      fx: [], // things that happened, for sound and particles
      nextId: 1,
    };
  };

  function spawn(g, ev) {
    if (ev.type === 'wave') {
      for (const e of ev.enemies) {
        const { radius, size } = SS.ENEMIES[e.kind];
        const speed = e.speed || SS.ENEMIES[e.kind].speed;
        g.enemies.push({ ...e, id: g.nextId++, z: C.spawnZ + e.z, maxHp: e.hp, speed, radius, size, hit: 0 });
      }
      if (ev.boss) g.fx.push({ type: 'boss' });
    } else if (ev.type === 'gates') {
      g.gates.push({ z: C.spawnZ, charge: ev.charge, sides: [{ ...ev.left, stored: 0 }, { ...ev.right, stored: 0 }] });
    } else if (ev.type === 'cards') {
      ev.cards.forEach((card, i) => g.cards.push({
        ...card, op: 'add', side: ev.side, z: C.spawnZ + i * C.cardGap, charge: ev.charge, stored: 0,
      }));
    } else if (ev.type === 'crate') {
      g.crates.push({ x: ev.x, z: C.spawnZ, hp: ev.hp, maxHp: ev.hp, radius: 1.1, hit: 0 });
    }
  }

  // A big squad throws at most `maxStreams` balls at once; each one carries
  // the strength of several players, which keeps phones fast.
  function throwBalls(g) {
    const w = SS.BALLS[g.ball];
    const streams = Math.min(C.maxStreams, g.squad);
    const r = SS.squadRadius(g.squad);
    const damage = (w.damage * g.damageMul * g.squad) / streams;
    for (let i = 0; i < streams; i++) {
      const off = streams === 1 ? 0 : -r + (2 * r * i) / (streams - 1);
      const z = 0.5 + (((i * 7) % streams) / streams) * 5; // not all in one line
      for (let p = 0; p < w.count; p++) {
        const vx = (p - (w.count - 1) / 2) * 1.6;
        g.throws.push({ x: g.x + off, z, vx, damage, pierce: w.pierce, splash: w.splash, ball: g.ball, seen: [] });
      }
    }
    g.fx.push({ type: 'throw', ball: g.ball });
  }

  function hurt(g, e, damage) {
    if (e.hp <= 0) return;
    g.fx.push({ type: 'hit', x: e.x, z: e.z, size: e.size, damage: Math.min(damage, e.hp), target: e });
    e.hp -= damage;
    e.hit = 0.09;
    if (e.hp <= 0) {
      g.kills++;
      g.fx.push({ type: 'kill', x: e.x, z: e.z, kind: e.kind, size: e.size, id: e.id });
    }
  }

  function chargeGate(gate, side, damage) {
    if (side.op !== 'add') return;
    side.stored += damage;
    while (side.stored >= gate.charge && side.value < side.limit) {
      side.stored -= gate.charge;
      side.value++;
    }
  }

  function breakCrate(g, c) {
    if (g.ball < SS.BALLS.length - 1) g.ball++;
    else g.damageMul *= 1.2;
    g.fx.push({ type: 'ball', x: c.x, z: c.z, ball: g.ball });
  }

  // Enemies by distance, so each ball only looks at the few it can reach.
  function sortIntoRows(enemies) {
    const rows = [];
    for (const e of enemies) (rows[Math.max(0, Math.floor(e.z))] ??= []).push(e);
    return rows;
  }

  // Returns true when the ball is used up. `back` is where it was last tick.
  function collide(g, b, back, rows) {
    for (const gate of g.gates) {
      if (b.z >= gate.z && back <= gate.z + 0.5) {
        chargeGate(gate, gate.sides[b.x < 0 ? 0 : 1], b.damage);
        g.fx.push({ type: 'tap', x: b.x, z: gate.z });
        return true;
      }
    }
    for (const card of g.cards) { // nearest first
      if (card.z > b.z) break;
      if (back <= card.z + 0.5 && b.x * card.side > 0) {
        chargeGate(card, card, b.damage);
        g.fx.push({ type: 'tap', x: b.x, z: card.z });
        return true;
      }
    }
    for (const c of g.crates) {
      if (c.hp > 0 && Math.abs(b.x - c.x) < c.radius && b.z >= c.z - 0.5 && back <= c.z + 0.5) {
        g.fx.push({ type: 'hit', x: c.x, z: c.z, size: 1.2, damage: Math.min(b.damage, c.hp), target: c });
        c.hp -= b.damage;
        c.hit = 0.09;
        if (c.hp <= 0) breakCrate(g, c);
        return true;
      }
    }
    const last = Math.floor(b.z + 0.5);
    for (let row = Math.max(0, Math.floor(back - 0.5)); row <= last; row++) {
      if (rows[row] && hitRow(g, b, back, rows[row])) return true;
    }
    return false;
  }

  function hitRow(g, b, back, row) {
    for (const e of row) {
      if (e.hp <= 0 || Math.abs(b.x - e.x) > e.radius + 0.12) continue;
      if (b.z < e.z - 0.5 || back > e.z + 0.5 || b.seen.includes(e.id)) continue;
      const left = b.damage - e.hp;
      hurt(g, e, b.damage);
      if (b.splash) {
        g.fx.push({ type: 'boom', x: e.x, z: e.z });
        for (const o of g.enemies) {
          if (o !== e && Math.hypot(o.x - e.x, o.z - e.z) < b.splash + o.radius) hurt(g, o, b.damage * 0.5);
        }
        b.splash = 0;
      }
      // A ball keeps flying with whatever strength the last hit did not use.
      if (b.pierce > 0) b.pierce--;
      else if (left > 0.01) b.damage = left;
      else return true;
      b.seen.push(e.id);
    }
    return false;
  }

  function losePlayers(g, n, x) {
    g.bruise += n;
    const whole = Math.floor(g.bruise + 1e-9);
    g.bruise -= whole;
    const lost = Math.min(g.squad, whole);
    g.squad -= lost;
    if (lost > 0) g.fx.push({ type: 'hurt', lost, x });
  }

  function passGate(g, gate) {
    const side = gate.sides[g.x < 0 ? 0 : 1];
    const before = g.squad;
    g.squad = SS.applyGate(g.squad, side);
    if (side.op === 'rate') g.rateMul *= 1 + side.value;
    if (side.op === 'power') g.damageMul *= 1 + side.value;
    g.fx.push({ type: 'gate', good: SS.isGoodGate(side), change: g.squad - before, op: side.op });
  }

  SS.stepGame = function (g, dt, targetX) {
    if (g.status !== 'playing') return g;
    g.time += dt;
    const events = g.level.events;
    while (g.nextEvent < events.length && events[g.nextEvent].t <= g.time) spawn(g, events[g.nextEvent++]);

    const limit = C.roadHalf - SS.squadRadius(g.squad) * 0.85;
    const goal = Math.max(-limit, Math.min(limit, Number.isFinite(targetX) ? targetX : g.x));
    const maxMove = C.moveSpeed * dt;
    g.x += Math.max(-maxMove, Math.min(maxMove, goal - g.x));

    g.cooldown -= dt;
    if (g.cooldown <= 0) {
      throwBalls(g);
      g.cooldown += 1 / (SS.BALLS[g.ball].rate * g.rateMul);
    }

    for (const e of g.enemies) {
      e.z -= e.speed * dt;
      e.hit = Math.max(0, e.hit - dt);
      if (e.z < (e.lane ? 5 : 16)) e.x += Math.max(-1, Math.min(1, g.x - e.x)) * 2.2 * dt;
    }
    for (const gate of g.gates) gate.z -= C.scrollSpeed * dt;
    for (const card of g.cards) card.z -= C.scrollSpeed * dt;
    for (const c of g.crates) {
      c.z -= C.scrollSpeed * dt;
      c.hit = Math.max(0, c.hit - dt);
    }

    const rows = sortIntoRows(g.enemies);
    g.throws = g.throws.filter((b) => {
      const back = b.z;
      b.z += C.throwSpeed * dt;
      b.x += b.vx * dt;
      return !collide(g, b, back, rows) && b.z < C.throwRange;
    });

    for (const gate of g.gates) if (gate.z <= 0) passGate(g, gate);
    g.gates = g.gates.filter((gate) => gate.z > 0);

    while (g.cards.length && g.cards[0].z <= 0) {
      const card = g.cards.shift();
      if (g.x * card.side <= 0) continue;
      const before = g.squad;
      g.squad = SS.applyGate(g.squad, card);
      g.fx.push({ type: 'card', change: g.squad - before, x: g.x });
    }

    for (const c of g.crates) {
      if (c.hp > 0 && c.z <= 0) {
        const touching = Math.abs(c.x - g.x) < c.radius + SS.squadRadius(g.squad) * 0.6;
        if (touching) losePlayers(g, Math.ceil(g.squad * 0.15), c.x);
        c.hp = 0;
      }
    }
    g.crates = g.crates.filter((c) => c.hp > 0);

    for (const e of g.enemies) {
      if (e.hp > 0 && e.z <= 0.4) {
        losePlayers(g, e.power, e.x);
        e.hp = 0;
      }
    }
    g.enemies = g.enemies.filter((e) => e.hp > 0);

    if (g.squad <= 0) {
      g.status = 'lost';
      g.fx.push({ type: 'lost' });
    } else if (g.nextEvent >= events.length && g.enemies.length === 0) {
      g.status = 'won';
      g.fx.push({ type: 'won' });
    }
    return g;
  };

  SS.progress = (g) => (g.status === 'won' ? 1 : Math.min(0.99, g.time / (g.level.length + 12)));

  SS.reward = function (g) {
    const full = 40 + Math.min(g.level.number, 60) * 6;
    return g.status === 'won' ? full + Math.min(100, g.squad) : Math.round(full * 0.7 * SS.progress(g));
  };
})();
