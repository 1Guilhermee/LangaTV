'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');
const KEY = 'a'.repeat(64);

function load(search, stored, fetchImpl) {
  const store = new Map(stored ? [['langa.exportKey', stored]] : []);
  const replaced = [];
  const ctx = {
    URL, URLSearchParams, setTimeout, clearTimeout, setInterval, clearInterval,
    fetch: fetchImpl || (async () => ({ ok: false })),
    location: { href: 'http://127.0.0.1:5000/' + search, pathname: '/', search, hash: '#home' },
    history: { state: null, replaceState: (s, t, u) => replaced.push(u) },
    sessionStorage: { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)) },
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'public', 'tv-sync.js'), 'utf8'), ctx);
  return { ctx, store, replaced };
}

test('export local: segredo sai da URL, fica na sessão e vai só no cabeçalho da rota', async () => {
  const calls = [];
  const fetchImpl = async (url, opts) => {
    calls.push({ url, opts });
    return { ok: true, json: async () => ({ sources: [{ name: 'L', type: 'm3u', url: 'https://example.com/a.m3u' }] }) };
  };
  const first = load('?lx=' + KEY, null, fetchImpl);
  assert.equal(first.store.get('langa.exportKey'), KEY);
  assert.deepEqual(first.replaced, ['/#home'], 'segredo tirado da barra');
  const list = await first.ctx.LangaSync.loadLocalSources();
  assert.equal(list.length, 1);
  assert.equal(calls[0].url, '/api/sources/export');
  assert.equal(calls[0].opts.headers['X-Langa-Export'], KEY);

  const reload = load('', KEY, fetchImpl);
  assert.deepEqual(reload.replaced, []);
  await reload.ctx.LangaSync.loadLocalSources();
  assert.equal(calls[1].opts.headers['X-Langa-Export'], KEY, 'continua depois de recarregar');

  const outside = [];
  const none = load('', null, async (url, opts) => { outside.push(url); return { ok: false, json: async () => ({}) }; });
  await none.ctx.LangaSync.loadLocalSources();
  assert.ok(!outside.includes('/api/sources/export'), 'sem segredo não chama a rota');

  const bad = load('?lx=nao-hex&x=1', null);
  assert.equal(bad.store.has('langa.exportKey'), false);
  assert.deepEqual(bad.replaced, ['/?x=1#home']);
});

test('hasCredentials detecta credencial na query da URL', () => {
  const { ctx } = load('', null);
  const has = ctx.LangaSync.hasCredentials;
  for (const q of ['username=demo&password=x', 'user=demo', 'pass=x', 'token=abc', 'key=abc', 'api_key=abc', 'PASSWORD=x'])
    assert.equal(has({ url: 'https://example.com/get.php?' + q }), true, q);
  assert.equal(has({ url: 'https://example.com/get.php?type=m3u_plus&output=ts' }), false);
  assert.equal(has({ url: 'https://example.com/get.php?token=' }), false, 'parâmetro vazio');
  assert.equal(has({ url: 'https://u:p@example.com/a.m3u' }), true);
  assert.equal(has({ type: 'xtream', server: 'http://example.com', username: 'demo', password: 'x' }), true);
});
