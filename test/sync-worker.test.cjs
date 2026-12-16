'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const { pathToFileURL } = require('node:url');

const root = path.join(__dirname, '..');
const SITE = 'https://langatv.guilhermelanga11.workers.dev';

async function loadWorker() {
  const dir = path.join(root, '.data');
  fs.mkdirSync(dir, { recursive: true });
  const src = fs.readFileSync(path.join(root, 'worker/index.js'), 'utf8').replace("import { DurableObject } from 'cloudflare:workers';", 'class DurableObject { constructor(ctx, env) { this.ctx = ctx; this.env = env; } }');
  const file = path.join(dir, `sync-worker-${process.pid}.mjs`);
  fs.writeFileSync(file, src);
  try {
    return await import(pathToFileURL(file).href);
  } finally {
    fs.rmSync(file, { force: true });
  }
}

function fakeSql() {
  const db = new DatabaseSync(':memory:');
  return {
    exec(query, ...args) {
      const stmt = db.prepare(query);
      const rows = /^\s*select/i.test(query) ? stmt.all(...args) : (stmt.run(...args), []);
      return { toArray: () => rows };
    },
  };
}

async function setup() {
  const mod = await loadWorker();
  let alarm = null;
  const ctx = { storage: { sql: fakeSql(), getAlarm: async () => alarm, setAlarm: async (t) => { alarm = t; } } };
  const storeObj = new mod.SyncStore(ctx, {});
  const clock = { t: 1765000000000 };
  storeObj.now = () => clock.t;
  const assets = [];
  const env = {
    SYNC: { idFromName: (n) => n, get: () => storeObj },
    ASSETS: { fetch: async (req) => { assets.push(new URL(req.url).pathname); return new Response('asset'); } },
  };
  const call = async (method, p, { body, origin, ip = '198.51.100.1', token, raw } = {}) => {
    const headers = { 'CF-Connecting-IP': ip };
    if (origin !== undefined) headers.Origin = origin;
    if (token) headers.Authorization = 'Bearer ' + token;
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    const res = await mod.default.fetch(new Request('https://langatv.guilhermelanga11.workers.dev' + p, { method, headers, body: raw !== undefined ? raw : body !== undefined ? JSON.stringify(body) : undefined }), env);
    const type = res.headers.get('Content-Type') || '';
    return { res, status: res.status, json: type.includes('json') ? await res.json() : null };
  };
  return { mod, call, clock, assets, storeObj, getAlarm: () => alarm };
}

const LISTS = [
  { type: 'm3u', name: 'Teste', url: 'https://example.com/lista.m3u', extra: 'x' },
  { type: 'xtream', server: 'http://example.com:8080', username: 'demo', password: 'segredo' },
];

test('sync: criar, enviar por código, receber uma vez', async () => {
  const { call, assets } = await setup();
  const a = await call('POST', '/api/sync/session');
  const b = await call('POST', '/api/sync/session');
  assert.equal(a.status, 201);
  assert.match(a.json.id, /^[a-z2-7]{12}$/);
  assert.match(a.json.code, /^\d{6}$/);
  assert.notEqual(a.json.id, b.json.id);
  assert.notEqual(a.json.code, b.json.code);
  assert.equal(a.json.qrUrl, `${SITE}/?s=${a.json.id}`);
  assert.ok(!a.json.qrUrl.includes(a.json.token) && !a.json.qrUrl.includes(a.json.code));
  assert.equal(a.res.headers.get('Cache-Control'), 'no-store');
  const wait = await call('GET', `/api/sync/poll?id=${a.json.id}`, { token: a.json.token });
  assert.deepEqual(wait.json, { status: 'waiting', expiresAt: a.json.expiresAt });
  const sent = await call('POST', '/api/sync/send', { body: { code: a.json.code, lists: LISTS } });
  assert.equal(sent.json.ok, true);
  assert.equal(sent.json.count, 2);
  assert.equal(sent.json.status, 'review');
  assert.equal(sent.json.id, a.json.id, 'envio por código devolve o id para consultar o resultado');
  assert.match(sent.json.ticket, /^[A-Za-z0-9_-]{20,}$/);
  const again = await call('POST', '/api/sync/send', { body: { code: a.json.code, lists: LISTS }, ip: '198.51.100.9' });
  assert.equal(again.status, 404);
  const early = await call('GET', `/api/sync/poll?id=${a.json.id}`, { token: a.json.token });
  assert.equal(early.status, 429, 'poll mais rápido que 1500 ms');
  assert.equal(assets.length, 0);
});

test('sync: envio pelo QR, entrega e apagamento', async () => {
  const { call, clock, storeObj } = await setup();
  const s = (await call('POST', '/api/sync/session')).json;
  const sent = await call('POST', '/api/sync/send', { body: { id: s.id, lists: LISTS }, origin: 'https://langatv.vercel.app' });
  assert.equal(sent.status, 200);
  assert.equal(sent.res.headers.get('Access-Control-Allow-Origin'), 'https://langatv.vercel.app');
  clock.t += 3000;
  const wrong = await call('GET', `/api/sync/poll?id=${s.id}`, { token: 'x' + s.token.slice(1) });
  assert.equal(wrong.status, 404);
  const review = await call('GET', `/api/sync/poll?id=${s.id}`, { token: s.token });
  assert.equal(review.json.status, 'review');
  assert.equal(review.json.count, 2);
  assert.deepEqual(review.json.lists, [
    { type: 'm3u', name: 'Teste', host: 'example.com' },
    { type: 'xtream', name: '', host: 'example.com:8080' },
  ]);
  assert.ok(!JSON.stringify(review.json).includes('segredo') && !JSON.stringify(review.json).includes('demo'), 'resumo sem usuário e senha');
  const pending = await call('GET', `/api/sync/result?id=${s.id}`, { token: sent.json.ticket });
  assert.equal(pending.json.status, 'pending');
  assert.equal((await call('POST', `/api/sync/decide?id=${s.id}&accept=1`, { token: 'x' + s.token.slice(1) })).status, 404);
  const got = await call('POST', `/api/sync/decide?id=${s.id}&accept=1`, { token: s.token });
  assert.equal(got.json.status, 'ready');
  assert.deepEqual(got.json.lists, [
    { type: 'm3u', name: 'Teste', url: 'https://example.com/lista.m3u' },
    { type: 'xtream', name: '', server: 'http://example.com:8080', username: 'demo', password: 'segredo' },
  ]);
  const row = storeObj.sql.exec('SELECT payload, token FROM sessions').toArray()[0];
  assert.equal(row.payload, null, 'listas apagadas após aceitar');
  assert.equal(row.token, '');
  assert.equal((await call('GET', `/api/sync/result?id=${s.id}`, { token: sent.json.ticket })).json.status, 'accepted');
  assert.equal((await call('GET', `/api/sync/result?id=${s.id}`, { token: 'errado' })).status, 404);
  assert.equal((await call('POST', `/api/sync/decide?id=${s.id}&accept=1`, { token: s.token })).status, 404, 'decisão só uma vez');
  clock.t += 3000;
  const gone = await call('GET', `/api/sync/poll?id=${s.id}`, { token: s.token });
  assert.equal(gone.status, 404);
  const tokenRow = JSON.stringify(storeObj.sql.exec('SELECT * FROM hits').toArray());
  assert.ok(!tokenRow.includes('198.51.100.1'), 'IP guardado só como hash');
});

test('sync: expiração tem a mesma resposta de código inexistente', async () => {
  const { call, clock, getAlarm } = await setup();
  const s = (await call('POST', '/api/sync/session')).json;
  assert.equal(getAlarm(), s.expiresAt + 1000);
  const fake = s.code === '000000' ? '000001' : '000000';
  const missing = await call('POST', '/api/sync/send', { body: { code: fake, lists: LISTS } });
  clock.t += 600000;
  const expired = await call('POST', '/api/sync/send', { body: { code: s.code, lists: LISTS } });
  assert.equal(missing.status, 404);
  assert.deepEqual(expired.json, missing.json);
  assert.deepEqual([...expired.res.headers].sort(), [...missing.res.headers].sort());
  assert.equal((await call('GET', `/api/sync/poll?id=${s.id}`, { token: s.token })).status, 404);
  assert.equal((await call('GET', `/api/sync/qr/${s.id}.png`)).status, 404);
});

test('sync: limite de tentativas por IP e por sessão', async () => {
  const { call, mod } = await setup();
  const s = (await call('POST', '/api/sync/session')).json;
  let last;
  for (let i = 0; i < mod.LIMITS.failPerIp; i++) {
    const code = String((Number(s.code) + 1 + i) % 1000000).padStart(6, '0');
    last = await call('POST', '/api/sync/send', { body: { code, lists: LISTS }, ip: '203.0.113.7' });
    assert.equal(last.status, 404);
  }
  const blocked = await call('POST', '/api/sync/send', { body: { code: s.code, lists: LISTS }, ip: '203.0.113.7' });
  assert.equal(blocked.status, 429);
  assert.ok(Number(blocked.res.headers.get('Retry-After')) > 0);
  const other = await call('POST', '/api/sync/send', { body: { code: s.code, lists: [{ type: 'm3u', url: 'ftp://example.com' }] }, ip: '203.0.113.8' });
  assert.equal(other.status, 400, 'outro IP segue liberado');
  for (let i = 1; i < mod.LIMITS.failPerSession; i++) await call('POST', '/api/sync/send', { body: { code: s.code, lists: [] }, ip: `203.0.113.${20 + i}` });
  const dropped = await call('POST', '/api/sync/send', { body: { code: s.code, lists: LISTS }, ip: '203.0.113.50' });
  assert.equal(dropped.status, 404, 'sessão derrubada após falhas');
  for (let i = 0; i < mod.LIMITS.createPerIp; i++) await call('POST', '/api/sync/session', { ip: '192.0.2.1' });
  assert.equal((await call('POST', '/api/sync/session', { ip: '192.0.2.1' })).status, 429);
});

test('sync: limite de tamanho e validação', async () => {
  const { call } = await setup();
  const s = (await call('POST', '/api/sync/session')).json;
  const big = await call('POST', '/api/sync/send', { raw: JSON.stringify({ code: s.code, lists: LISTS, pad: 'x'.repeat(40000) }) });
  assert.equal(big.status, 413);
  const many = await call('POST', '/api/sync/send', { body: { code: s.code, lists: Array(21).fill(LISTS[0]) } });
  assert.equal(many.status, 413);
  assert.equal((await call('POST', '/api/sync/send', { raw: '{nope' })).status, 400);
  assert.equal((await call('POST', '/api/sync/send', { body: { code: '12ab56', lists: LISTS } })).status, 400);
  assert.equal((await call('POST', '/api/sync/send', { body: { code: s.code, lists: [{ type: 'xtream', server: 'http://example.com', username: 'a', password: '' }] } })).status, 400);
  assert.equal((await call('GET', '/api/sync/send')).status, 405);
  assert.equal((await call('POST', '/api/sync/send', { body: { code: s.code, lists: LISTS } })).status, 200, 'sessão continua válida após erros abaixo do limite');
});

test('sync: CORS e rotas de assets', async () => {
  const { call, assets } = await setup();
  for (const origin of [SITE, 'https://langatv.vercel.app', 'null', 'file://', 'http://127.0.0.1:8765', 'http://localhost']) {
    const pre = await call('OPTIONS', '/api/sync/send', { origin });
    assert.equal(pre.status, 204, origin);
    assert.equal(pre.res.headers.get('Access-Control-Allow-Origin'), origin);
  }
  for (const origin of ['https://example.com', 'https://langatv.vercel.app.example.com', 'http://localhost.example.com']) {
    const pre = await call('OPTIONS', '/api/sync/send', { origin });
    assert.equal(pre.status, 403, origin);
    assert.equal(pre.res.headers.get('Access-Control-Allow-Origin'), null);
    assert.equal((await call('POST', '/api/sync/session', { origin })).status, 403);
  }
  assert.equal((await call('POST', '/api/sync/session')).status, 201, 'sem Origin (Roku)');
  await call('GET', '/updates.json');
  await call('GET', '/');
  await call('GET', '/api/other');
  assert.deepEqual(assets, ['/updates.json', '/', '/api/other']);
});

test('sync: cancelar e QR', async () => {
  const { call, mod } = await setup();
  const s = (await call('POST', '/api/sync/session')).json;
  const png = await call('GET', `/api/sync/qr/${s.id}.png?size=300`);
  assert.equal(png.status, 200);
  assert.equal(png.res.headers.get('Content-Type'), 'image/png');
  const bytes = new Uint8Array(await png.res.arrayBuffer());
  assert.deepEqual([...bytes.slice(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
  const svg = await call('GET', `/api/sync/qr/${s.id}.svg`);
  assert.match(await svg.res.text(), /^<svg /);
  const matrix = mod.qrMatrix(s.qrUrl);
  assert.equal(s.qrUrl, `${SITE}/?s=${s.id}`, 'QR aponta para a raiz do site');
  assert.ok(!s.qrUrl.includes('/sync'), 'sem página /sync');
  assert.equal(matrix.length, 33, 'versão 4');
  let jsQR = null;
  try { jsQR = require('jsqr'); } catch { jsQR = null; }
  if (jsQR) {
    const scale = 4, n = (matrix.length + 8) * scale, data = new Uint8ClampedArray(n * n * 4).fill(255);
    matrix.forEach((row, y) => row.forEach((on, x) => {
      if (!on) return;
      for (let dy = 0; dy < scale; dy++) for (let dx = 0; dx < scale; dx++) {
        const i = (((y + 4) * scale + dy) * n + (x + 4) * scale + dx) * 4;
        data[i] = data[i + 1] = data[i + 2] = 0;
      }
    }));
    assert.equal(jsQR(data, n, n).data, s.qrUrl);
  }
  for (const text of ['https://example.com/a', 'https://example.com/' + 'b'.repeat(150)]) assert.ok(mod.qrMatrix(text).length >= 21);
  assert.equal((await call('DELETE', `/api/sync/session?id=${s.id}`, { token: 'errado' })).status, 200);
  assert.equal((await call('GET', `/api/sync/qr/${s.id}.svg`)).status, 200, 'token errado não cancela');
  assert.equal((await call('DELETE', `/api/sync/session?id=${s.id}`, { token: s.token })).status, 200);
  assert.equal((await call('POST', '/api/sync/send', { body: { id: s.id, lists: LISTS } })).status, 404);
});

test('sync: worker sem logs de dados', () => {
  const src = fs.readFileSync(path.join(root, 'worker/index.js'), 'utf8');
  assert.ok(!/console\./.test(src));
});

test('sync: IPv6 do mesmo bloco /64 divide o mesmo limite de tentativas', async () => {
  const t = await setup();
  const created = (await t.call('POST', '/api/sync/session', { body: {} })).json;
  const wrong = created.code === '000000' ? '000001' : '000000';
  let blocked = 0;
  for (let i = 0; i < t.mod.LIMITS.failPerIp + 10; i++) {
    const r = await t.call('POST', '/api/sync/send', { body: { code: wrong, lists: LISTS }, ip: `2001:db8:1:2:${(0x1000 + i).toString(16)}::1` });
    if (r.status === 429) blocked += 1;
  }
  assert.ok(blocked >= 10, 'endereços diferentes do mesmo /64 precisam cair no mesmo contador');
  const other = await t.call('POST', '/api/sync/send', { body: { code: wrong, lists: LISTS }, ip: '2001:db8:9:9::1' });
  assert.equal(other.status, 404, 'outro bloco /64 não é afetado');
  const { ipBucket } = t.mod;
  assert.equal(ipBucket('2001:db8:1:2::5'), ipBucket('2001:0db8:0001:0002:aaaa:bbbb:cccc:dddd'));
  assert.equal(ipBucket('::ffff:203.0.113.7'), '203.0.113.7');
  assert.equal(ipBucket('203.0.113.7'), '203.0.113.7');
});

test('sync: servidor Xtream só aceita http(s) ou host simples', async () => {
  const t = await setup();
  for (const server of ['file:///etc/passwd', 'javascript:alert(1)', 'ftp://example.com', 'data:text/plain,x']) {
    const s = (await t.call('POST', '/api/sync/session', { body: {} })).json;
    const r = await t.call('POST', '/api/sync/send', { body: { code: s.code, lists: [{ type: 'xtream', server, username: 'demo', password: 'segredo' }] } });
    assert.equal(r.status, 400, server);
  }
  for (const server of ['http://example.com:8080', 'https://example.com', 'example.com:8080', 'example.com']) {
    const s = (await t.call('POST', '/api/sync/session', { body: {} })).json;
    const r = await t.call('POST', '/api/sync/send', { body: { code: s.code, lists: [{ type: 'xtream', server, username: 'demo', password: 'segredo' }] } });
    assert.equal(r.status, 200, server);
  }
});

test('sync: QR tem limite por IP', async () => {
  const t = await setup();
  const s = (await t.call('POST', '/api/sync/session', { body: {} })).json;
  let last = 0;
  for (let i = 0; i < 125; i++) last = (await t.call('GET', `/api/sync/qr/${s.id}.svg`, { ip: '203.0.113.50' })).status;
  assert.equal(last, 429);
  assert.equal((await t.call('GET', `/api/sync/qr/${s.id}.svg`, { ip: '203.0.113.51' })).status, 200);
});

test('sync: TV recusa e o celular fica sabendo', async () => {
  const { call, clock, storeObj } = await setup();
  const s = (await call('POST', '/api/sync/session')).json;
  const sent = (await call('POST', '/api/sync/send', { body: { id: s.id, lists: LISTS } })).json;
  const no = await call('POST', `/api/sync/decide?id=${s.id}`, { token: s.token, body: { accept: false } });
  assert.deepEqual(no.json, { status: 'declined' });
  assert.equal(storeObj.sql.exec('SELECT payload FROM sessions').toArray()[0].payload, null);
  assert.equal((await call('GET', `/api/sync/result?id=${s.id}`, { token: sent.ticket })).json.status, 'declined');
  clock.t += 3000;
  assert.equal((await call('GET', `/api/sync/poll?id=${s.id}`, { token: s.token })).status, 404);
  assert.equal((await call('POST', '/api/sync/send', { body: { id: s.id, lists: LISTS } })).status, 404, 'sessão recusada não recebe de novo');
});

test('sync: teto global de códigos errados com IPs variados', async () => {
  const t = await setup();
  const s = (await t.call('POST', '/api/sync/session', { ip: '192.0.2.200' })).json;
  const wrong = s.code === '000000' ? '000001' : '000000';
  for (let i = 0; i < t.mod.LIMITS.failGlobal; i++) {
    const ip = `10.${(i >> 8) & 255}.${i & 255}.1`;
    const r = await t.call('POST', '/api/sync/send', { body: { code: wrong, lists: LISTS }, ip });
    assert.equal(r.status, 404, `falha ${i}`);
  }
  const locked = await t.call('POST', '/api/sync/send', { body: { code: s.code, lists: LISTS }, ip: '198.51.100.77' });
  assert.equal(locked.status, 429, 'código certo de IP novo também espera');
  assert.ok(Number(locked.res.headers.get('Retry-After')) > 0);
  const pair = await t.call('POST', '/api/remote/pair', { body: { code: '123456' }, ip: '198.51.100.78' });
  assert.equal(pair.status, 429, 'pareamento do controle usa o mesmo teto');
  const qr = await t.call('POST', '/api/sync/send', { body: { id: s.id, lists: LISTS }, ip: '198.51.100.79' });
  assert.equal(qr.status, 200, 'envio pelo QR segue funcionando');
  t.clock.t += 600001;
  const s2 = (await t.call('POST', '/api/sync/session', { ip: '192.0.2.202' })).json;
  assert.equal((await t.call('POST', '/api/sync/send', { body: { code: s2.code, lists: LISTS }, ip: '198.51.100.80' })).status, 200, 'libera após 10 min');
});

test('sync: info do QR mostra só código e validade', async () => {
  const t = await setup();
  const s = (await t.call('POST', '/api/sync/session')).json;
  const info = await t.call('GET', `/api/sync/info?id=${s.id}`, { origin: 'https://langatv.vercel.app' });
  assert.equal(info.status, 200);
  assert.deepEqual(info.json, { code: s.code, expiresAt: s.expiresAt });
  assert.equal(info.res.headers.get('Cache-Control'), 'no-store');
  assert.equal((await t.call('POST', `/api/sync/info?id=${s.id}`)).status, 405);
  const missing = await t.call('GET', '/api/sync/info?id=abcdefghijkm', { ip: '203.0.113.90' });
  const bad = await t.call('GET', '/api/sync/info?id=x', { ip: '203.0.113.90' });
  assert.equal(missing.status, 404);
  assert.deepEqual(bad.json, missing.json);
  await t.call('POST', '/api/sync/send', { body: { id: s.id, lists: LISTS } });
  assert.equal((await t.call('GET', `/api/sync/info?id=${s.id}`)).status, 404, 'some depois do envio');
  for (let i = 0; i < t.mod.LIMITS.failPerIp; i++) await t.call('GET', '/api/sync/info?id=abcdefghijkm', { ip: '203.0.113.91' });
  const s2 = (await t.call('POST', '/api/sync/session')).json;
  assert.equal((await t.call('GET', `/api/sync/info?id=${s2.id}`, { ip: '203.0.113.91' })).status, 200, 'id do QR não entra no limite de falhas por IP');
  t.clock.t += 600000;
  assert.equal((await t.call('GET', `/api/sync/info?id=${s2.id}`)).status, 404, 'expirada');
});

test('sync: polls 404 da casa não bloqueiam o envio por código; códigos errados bloqueiam', async () => {
  const t = await setup();
  const ip = '203.0.113.120';
  const old = (await t.call('POST', '/api/sync/session', { ip })).json;
  await t.call('DELETE', `/api/sync/session?id=${old.id}`, { token: old.token, ip });
  for (let i = 0; i < t.mod.LIMITS.failPerIp + 10; i++) {
    t.clock.t += 2000;
    assert.equal((await t.call('GET', `/api/sync/poll?id=${old.id}`, { token: old.token, ip })).status, 404);
    assert.equal((await t.call('GET', `/api/sync/result?id=${old.id}`, { token: 'errado', ip })).status, 404);
    assert.equal((await t.call('GET', '/api/sync/info?id=abcdefghijkm', { ip })).status, 404);
  }
  const s = (await t.call('POST', '/api/sync/session', { ip })).json;
  const sent = await t.call('POST', '/api/sync/send', { body: { code: s.code, lists: LISTS }, ip });
  assert.equal(sent.status, 200, 'envio por código válido do mesmo IP passa');
  const s2 = (await t.call('POST', '/api/sync/session', { ip })).json;
  for (let i = 0; i < t.mod.LIMITS.failPerIp; i++) {
    const code = String((Number(s2.code) + 1 + i) % 1000000).padStart(6, '0');
    assert.equal((await t.call('POST', '/api/sync/send', { body: { code, lists: LISTS }, ip })).status, 404);
  }
  const blocked = await t.call('POST', '/api/sync/send', { body: { code: s2.code, lists: LISTS }, ip });
  assert.equal(blocked.status, 429, 'códigos errados ainda bloqueiam');
  assert.equal(blocked.json.error, 'rate_limited');
  assert.ok(Number(blocked.res.headers.get('Retry-After')) > 0);
});

test('sync: listas por URL (saimo-channels e saimo-vod) chegam na TV com o tipo original', async () => {
  const t = await setup();
  const s = (await t.call('POST', '/api/sync/session')).json;
  const lists = [
    { type: 'saimo-channels', name: 'Minha lista', url: 'https://example.com/canais/' },
    { type: 'saimo-vod', name: 'Minha lista', url: 'https://example.com/vod/' },
  ];
  const sent = await t.call('POST', '/api/sync/send', { body: { code: s.code, lists } });
  assert.equal(sent.status, 200);
  t.clock.t += 3000;
  const review = await t.call('GET', `/api/sync/poll?id=${s.id}`, { token: s.token });
  assert.deepEqual(review.json.lists, [
    { type: 'saimo-channels', name: 'Minha lista', host: 'example.com' },
    { type: 'saimo-vod', name: 'Minha lista', host: 'example.com' },
  ]);
  const got = await t.call('POST', `/api/sync/decide?id=${s.id}&accept=1`, { token: s.token });
  assert.deepEqual(got.json.lists, lists);
  const s2 = (await t.call('POST', '/api/sync/session')).json;
  assert.equal((await t.call('POST', '/api/sync/send', { body: { code: s2.code, lists: [{ type: 'addon', url: 'https://example.com/x' }] } })).status, 400, 'tipo desconhecido');
  assert.equal((await t.call('POST', '/api/sync/send', { body: { code: s2.code, lists: [{ type: 'saimo-vod', url: 'ftp://example.com/x' }] } })).status, 400, 'URL sem http(s)');
  assert.equal((await t.call('POST', '/api/sync/send', { body: { code: s2.code, lists } })).status, 200, 'erros do cliente não derrubam a sessão logo');
});
