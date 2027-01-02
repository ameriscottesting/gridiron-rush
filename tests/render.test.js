const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { SS, DT, botTarget } = require('./helpers.js');

// A pretend canvas that draws nothing, but refuses what a real browser refuses.
// One refused shape stops the whole game, so every level must end without any.
const finite = (name, values) => {
  for (const v of values) if (!Number.isFinite(v)) throw new TypeError(`${name}: ${v} is not a number`);
};
const notNegative = (name, ...sizes) => {
  for (const s of sizes) if (s < 0) throw new RangeError(`${name}: the radius ${s} is negative`);
};
const gradient = () => ({
  addColorStop(at, color) {
    if (!(at >= 0 && at <= 1)) throw new RangeError(`addColorStop: ${at}`);
    if (!/^(#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})|rgba?\([\d., %]+\))$/i.test(color)) throw new SyntaxError(`Color: ${color}`);
  },
});
const strict = {
  ellipse: (x, y, rx, ry) => notNegative('ellipse', rx, ry),
  arc: (x, y, r) => notNegative('arc', r),
  createLinearGradient: (...a) => { finite('createLinearGradient', a); return gradient(); },
  createRadialGradient: (...a) => { finite('createRadialGradient', a); notNegative('createRadialGradient', a[2], a[5]); return gradient(); },
  drawImage: (img) => { if (!img || !(img.width > 0) || !(img.height > 0)) throw new TypeError('drawImage: nothing to draw'); },
  measureText: () => ({ width: 10 }),
};
function fakeCanvas() {
  const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : strict[k] || (() => {})) });
  return { width: 300, height: 150, clientWidth: 400, clientHeight: 860, getContext: () => ctx };
}
globalThis.document = { createElement: fakeCanvas };
globalThis.Path2D = class {};
globalThis.devicePixelRatio = 3;
for (const f of ['players', 'render']) require(path.join(__dirname, `../app/src/main/assets/game/${f}.js`));
const images = Object.fromEntries(SS.PLAYER_IMAGES.map((name) => [name, { width: 1536, height: 1536 }]));

// Plays and draws a level the way the app does, then draws on for a while.
function watchLevel(level, upgrades, fps = 60, control = botTarget) {
  const view = SS.createRenderer(fakeCanvas(), images);
  view.setTeams(SS.teamById('new-england'), SS.opponentFor(level, 1, 'new-england'), { width: 190, height: 90 });
  const g = SS.createGame(SS.generateLevel(level, 1), upgrades);
  const seen = new Set();
  let after = 0;
  for (let frame = 0; after < 2 && frame < fps * 240; frame++) {
    for (let i = 0; i < 60 / fps && g.status === 'playing'; i++) SS.stepGame(g, DT, control(g));
    for (const fx of g.fx) { seen.add(fx.kind === 'boss' ? 'boss down' : fx.type); view.on(fx, g); }
    g.fx.length = 0;
    view.draw(g, 1 / fps);
    if (g.status !== 'playing') after += 1 / fps;
  }
  return { status: g.status, seen };
}

// One level for each kind of weather.
for (const [level, fps] of [[1, 60], [2, 30], [3, 60], [4, 60], [5, 60]]) {
  test(`level ${level} can be drawn from the kickoff until after the boss is down`, () => {
    const { status, seen } = watchLevel(level, { squad: 4, damage: 4, rate: 4 }, fps);
    assert.equal(status, 'won');
    for (const type of ['throw', 'hit', 'kill', 'gate', 'card', 'boss', 'boss down']) assert.ok(seen.has(type), type);
  });
}

test('a lost level can be drawn until after the end', () => {
  assert.equal(watchLevel(30, {}, 60, () => 0).status, 'lost');
});
