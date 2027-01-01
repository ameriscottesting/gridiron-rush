// Guards the promises of the app itself: no ads, no tracking, nothing missing.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const main = path.join(__dirname, '../app/src/main');
const game = path.join(main, 'assets/game');
const read = (f) => fs.readFileSync(f, 'utf8');

test('the app asks for no permissions, so it cannot reach the internet', () => {
  assert.doesNotMatch(read(path.join(main, 'AndroidManifest.xml')), /uses-permission/);
});

test('the app has no third-party libraries', () => {
  assert.doesNotMatch(read(path.join(__dirname, '../app/build.gradle')), /dependencies\s*\{/);
});

test('game files never use the network', () => {
  for (const f of fs.readdirSync(game).filter((name) => !name.endsWith('.png'))) {
    assert.doesNotMatch(read(path.join(game, f)), /https?:|fetch\(|XMLHttpRequest|WebSocket|sendBeacon/i, f);
  }
});

test('every file the page loads exists, and every element the code uses is on the page', () => {
  const html = read(path.join(game, 'index.html'));
  const files = [...html.matchAll(/(?:src|href)="([^"]+)"/g)].map((m) => m[1]);
  assert.ok(files.length >= 10);
  for (const f of files) assert.ok(fs.existsSync(path.join(game, f)), f);
  for (const [, list] of read(path.join(game, 'players.js')).matchAll(/NUMBERS = \{([\s\S]*?)\}/g)) {
    for (const [, name] of list.matchAll(/'(player-[a-z]+)'/g)) assert.ok(fs.existsSync(path.join(game, `${name}.png`)), name);
  }
  for (const [, id] of read(path.join(game, 'main.js')).matchAll(/\$\('([^']+)'\)/g)) {
    assert.ok(html.includes(`id="${id}"`), id);
  }
});
