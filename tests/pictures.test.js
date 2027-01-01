const test = require('node:test');
const assert = require('node:assert/strict');
const { SS } = require('./helpers.js');

// Draws a picture from text: w white, r red, . clear.
function pixels(rows) {
  const colors = { w: [255, 255, 255, 255], r: [200, 0, 0, 255], '.': [0, 0, 0, 0] };
  return { data: Uint8ClampedArray.from(rows.join('').split('').flatMap((k) => colors[k])), w: rows[0].length, h: rows.length };
}
const clear = ({ data }) => Array.from(data).filter((_, i) => i % 4 === 3).map((a) => (a ? 'x' : '.')).join('');

test('a plain background is cleared, but the same colour inside the logo stays', () => {
  const p = pixels(['wwwww', 'wrrrw', 'wrwrw', 'wrrrw', 'wwwww']);
  assert.equal(SS.clearBackground(p.data, p.w, p.h), true);
  assert.equal(clear(p), '......xxx..xxx..xxx......');
  assert.deepEqual(SS.visibleBox(p.data, p.w, p.h), { x: 1, y: 1, w: 3, h: 3 });
});

test('a picture that already has a clear background is left alone', () => {
  const p = pixels(['...', '.w.', '...']);
  assert.equal(SS.clearBackground(p.data, p.w, p.h), false);
  assert.equal(clear(p), '....x....');
});

test('a photo with a busy edge is left alone', () => {
  const p = pixels(['wrr', 'wrw', 'rww']);
  assert.equal(SS.clearBackground(p.data, p.w, p.h), false);
  assert.equal(clear(p), 'xxxxxxxxx');
});

test('an empty picture has no visible box', () => {
  const p = pixels(['..', '..']);
  assert.equal(SS.visibleBox(p.data, p.w, p.h), null);
});

test('pictures are saved per team, and anything odd is ignored', () => {
  const box = { text: null, getItem() { return this.text; }, setItem(k, v) { this.text = v; } };
  const good = 'data:image/png;base64,AAAA';
  assert.deepEqual(SS.loadPictures(box), {});
  assert.equal(SS.writePictures(box, { 'new-england': good, atlantis: good, dallas: 'https://example.com/x.png' }), true);
  assert.deepEqual(SS.loadPictures(box), { 'new-england': good });
  box.text = '{broken';
  assert.deepEqual(SS.loadPictures(box), {});
  assert.equal(SS.writePictures({ setItem() { throw new Error('full'); } }, {}), false);
});
