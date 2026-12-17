'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const root = path.join(__dirname, '..');

async function loadWorker() {
  const dir = path.join(root, '.data');
  fs.mkdirSync(dir, { recursive: true });
  const src = fs.readFileSync(path.join(root, 'worker/index.js'), 'utf8').replace("import { DurableObject } from 'cloudflare:workers';", 'class DurableObject { constructor(ctx, env) { this.ctx = ctx; this.env = env; } }');
  const file = path.join(dir, `remote-fid-${process.pid}.mjs`);
  fs.writeFileSync(file, src);
  try {
    return await import(pathToFileURL(file).href);
  } finally {
    fs.rmSync(file, { force: true });
  }
}

const base = { t: 'focus', text: true, value: 'abc', label: 'Nome', secure: false };

test('fid válido chega ao celular junto com os campos antigos', async () => {
  const { tvEvent } = await loadWorker();
  assert.deepEqual(tvEvent({ ...base, fid: 'campo_Busca-01' }), { ...base, fid: 'campo_Busca-01' });
  assert.deepEqual(tvEvent({ ...base, fid: '  f1  ' }), { ...base, fid: 'f1' });
  assert.deepEqual(tvEvent({ ...base, fid: 'a'.repeat(40) }), { ...base, fid: 'a'.repeat(40) });
});

test('fid inválido é removido sem erro', async () => {
  const { tvEvent } = await loadWorker();
  for (const fid of ['a'.repeat(41), 'campo 1', 'x<y>', 'ç', 'a/b', '', '   ', 12, true, null, {}, ['a']]) {
    assert.deepEqual(tvEvent({ ...base, fid }), base, String(fid));
  }
});

test('formato antigo continua igual', async () => {
  const { tvEvent, remoteEvent } = await loadWorker();
  assert.deepEqual(tvEvent({ t: 'focus' }), { t: 'focus', text: false, value: '', label: '', secure: false });
  assert.deepEqual(tvEvent({ t: 'focus', text: true, value: 's3nha', label: 'Senha', secure: true, extra: 1 }), { t: 'focus', text: true, value: 's3nha', label: 'Senha', secure: true });
  assert.equal(tvEvent({ t: 'outro', fid: 'f1' }), null);
  assert.equal(tvEvent(null), null);
  assert.deepEqual(remoteEvent({ t: 'text', v: 'oi', fid: 'f1' }), { t: 'text', v: 'oi' });
  assert.deepEqual(remoteEvent({ t: 'key', k: 'up' }), { t: 'key', k: 'up' });
});
