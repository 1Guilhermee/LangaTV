const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

test('Motor A: normalizeState blinda biblioteca contra campos ausentes', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'public', 'app.js'), 'utf8');
  const match = src.match(/function normalizeState\(raw\)\{[^\r\n]+\}/);
  assert.ok(match, 'normalizeState deve existir em public/app.js');
  const fn = vm.runInNewContext(`(${match[0]})`);
  const empty = fn({});
  assert.equal(empty.items.length, 0);
  assert.equal(empty.sources.length, 0);
  assert.equal(empty.addons.length, 0);
  assert.equal(empty.epg.length, 0);
  assert.equal(empty.profiles.length, 1);
  assert.equal(empty.profiles[0].favorites.length, 0);
  const partial = fn({ items: [{ id: '1' }], sources: null, profiles: [{ id: 'p1', name: 'Teste' }] });
  assert.equal(partial.items.length, 1);
  assert.equal(partial.sources.length, 0);
  assert.equal(partial.profiles[0].favorites.length, 0);
});
