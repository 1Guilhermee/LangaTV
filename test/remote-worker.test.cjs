'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const { pathToFileURL } = require('node:url');

const root = path.join(__dirname, '..');
const BASE = 'https://langatv.guilhermelanga11.workers.dev';

async function loadWorker() {
  const dir = path.join(root, '.data');
  fs.mkdirSync(dir, { recursive: true });
  const src = fs.readFileSync(path.join(root, 'worker/index.js'), 'utf8').replace("import { DurableObject } from 'cloudflare:workers';", 'class DurableObject { constructor(ctx, env) { this.ctx = ctx; this.env = env; } }');
  const file = path.join(dir, `remote-worker-${process.pid}.mjs`);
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

class FakeSocket {
  constructor() { this.sent = []; this.closed = null; this.att = null; }
  send(data) { if (this.closed) throw new Error('closed'); this.sent.push(JSON.parse(data)); }
  close(code, reason) { this.closed = { code, reason }; }
  last() { return this.sent[this.sent.length - 1]; }
  serializeAttachment(v) { this.att = JSON.parse(JSON.stringify(v)); }
  deserializeAttachment() { return this.att; }
}
global.WebSocketPair = function () { return { 0: new FakeSocket(), 1: new FakeSocket() }; };

function fakeCtx() {
  const sockets = [];
  return {
    sockets,
    storage: { sql: fakeSql(), getAlarm: async () => null, setAlarm: async () => {} },
    acceptWebSocket(ws) { sockets.push(ws); },
    getWebSockets() { return sockets.filter((s) => !s.closed); },
  };
}

async function setup() {
  const mod = await loadWorker();
  const clock = { t: 1765000000000 };
  const rooms = new Map();
  const created = { n: 0 };
  const env = { SYNC_SECRET: 'segredo-so-de-teste', ROOM: { idFromName: (n) => n, get: (n) => {
    created.n += 1;
    if (!rooms.has(n)) {
      const r = new mod.RemoteRoom(fakeCtx(), env);
      r.now = () => clock.t;
      r.pollWaitMs = 200;
      r.authWaitMs = 40;
      r.upgrade = (client) => ({ status: 101, client, headers: new Headers() });
      rooms.set(n, r);
    }
    return rooms.get(n);
  } } };
  const store = new mod.SyncStore({ storage: { sql: fakeSql(), getAlarm: async () => null, setAlarm: async () => {} } }, env);
  store.now = () => clock.t;
  env.SYNC = { idFromName: (n) => n, get: () => store };
  env.ASSETS = { fetch: async () => new Response('asset') };
  const call = async (method, p, { body, origin, ip = '198.51.100.1', token, ws } = {}) => {
    const headers = { 'CF-Connecting-IP': ip };
    if (origin !== undefined) headers.Origin = origin;
    if (token) headers.Authorization = 'Bearer ' + token;
    if (ws) headers.Upgrade = 'websocket';
    const res = await mod.default.fetch(new Request(BASE + p, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined }), env);
    if (res.status === 101) return { status: 101, client: res.client };
    const type = res.headers.get('Content-Type') || '';
    return { res, status: res.status, json: type.includes('json') ? await res.json() : null };
  };
  const roleOf = (s) => (s.att && s.att.role) || '';
  const roomSocket = (id, who) => rooms.get(id).ctx.sockets.filter((s) => roleOf(s) === who && !s.closed).pop();
  // Abre o WebSocket sem token na URL e manda o primeiro frame de autenticação.
  const connect = async (id, token, opts = {}) => {
    const r = await call('GET', `/api/remote/ws?id=${id}`, { ws: true, ...opts });
    if (r.status !== 101) return { status: r.status };
    const room = rooms.get(id);
    const sock = room.ctx.sockets[room.ctx.sockets.length - 1];
    if (token !== undefined) await room.webSocketMessage(sock, JSON.stringify({ t: 'auth', token }));
    return { status: 101, sock };
  };
  return { mod, call, clock, rooms, roomSocket, connect, created };
}

async function paired(t, lanIp, { approve = true } = {}) {
  const tv = await t.call('POST', '/api/remote/session', { body: lanIp ? { lanIp } : {} });
  const phone = await t.call('POST', '/api/remote/pair', { body: { code: tv.json.code }, origin: 'https://langatv.vercel.app' });
  if (approve) await t.call('POST', `/api/remote/decide?id=${tv.json.id}&allow=1`, { token: tv.json.token });
  return { tv: tv.json, phone: phone.json, pairRes: phone };
}

test('remote: pareamento, uso único e IP local só depois de a TV permitir', async () => {
  const t = await setup();
  const { tv, phone, pairRes } = await paired(t, '192.168.0.20', { approve: false });
  assert.match(tv.code, /^\d{6}$/);
  assert.match(tv.id, /^[a-z2-7]{28}$/);
  assert.equal(pairRes.status, 200);
  assert.equal(phone.id, tv.id);
  assert.equal(phone.status, 'pending');
  assert.equal(phone.lanIp, undefined, 'IP local não sai no pareamento');
  assert.notEqual(phone.token, tv.token);
  assert.equal(pairRes.res.headers.get('Access-Control-Allow-Origin'), 'https://langatv.vercel.app');
  const st = await t.call('GET', `/api/remote/status?id=${tv.id}`, { token: phone.token });
  assert.deepEqual(st.json, { status: 'pending', lanIp: null });
  const early = await t.call('POST', `/api/remote/send?id=${tv.id}`, { token: phone.token, body: { t: 'key', k: 'ok' } });
  assert.equal(early.status, 403);
  assert.equal(early.json.error, 'not_approved');
  const poll = await t.call('GET', `/api/remote/poll?id=${tv.id}&since=0`, { token: tv.token });
  assert.deepEqual(poll.json.events.map((e) => e.t), ['request']);
  assert.equal(poll.json.phone, false);
  assert.equal((await t.call('POST', `/api/remote/decide?id=${tv.id}&allow=1`, { token: phone.token })).status, 404, 'só a TV decide');
  const ok = await t.call('POST', `/api/remote/decide?id=${tv.id}&allow=1`, { token: tv.token });
  assert.deepEqual(ok.json, { ok: true, status: 'approved' });
  assert.deepEqual((await t.call('GET', `/api/remote/status?id=${tv.id}`, { token: phone.token })).json, { status: 'approved', lanIp: '192.168.0.20' });
  assert.equal((await t.call('POST', `/api/remote/decide?id=${tv.id}&allow=1`, { token: tv.token })).status, 400, 'decisão só uma vez');
  const again = await t.call('POST', '/api/remote/pair', { body: { code: tv.code }, ip: '198.51.100.2' });
  assert.equal(again.status, 404);
  const pub = await t.call('POST', '/api/remote/session', { body: { lanIp: '8.8.8.8' } });
  const p2 = (await t.call('POST', '/api/remote/pair', { body: { code: pub.json.code } })).json;
  await t.call('POST', `/api/remote/decide?id=${pub.json.id}`, { token: pub.json.token, body: { allow: true } });
  assert.equal((await t.call('GET', `/api/remote/status?id=${pub.json.id}`, { token: p2.token })).json.lanIp, null, 'IP público é descartado');
});

test('remote: TV recusa, o celular é avisado e a sessão acaba', async () => {
  const t = await setup();
  const { tv, phone } = await paired(t, '192.168.0.20', { approve: false });
  const ph = await t.connect(tv.id, phone.token);
  assert.deepEqual(ph.sock.sent[0], { t: 'hello', role: 'phone', phone: true, approved: false });
  const tvWs = await t.connect(tv.id, tv.token);
  assert.deepEqual(tvWs.sock.sent.map((m) => m.t), ['hello', 'request']);
  await t.rooms.get(tv.id).webSocketMessage(tvWs.sock, '{"t":"deny"}');
  assert.deepEqual(ph.sock.last(), { t: 'disconnected', reason: 'denied' });
  assert.equal(ph.sock.closed.code, 4000);
  assert.ok(!ph.sock.sent.some((m) => m.t === 'approved'), 'IP local nunca chegou ao celular');
  assert.equal((await t.call('GET', `/api/remote/status?id=${tv.id}`, { token: phone.token })).status, 404);
  assert.equal((await t.call('GET', `/api/remote/poll?id=${tv.id}`, { token: tv.token })).status, 404);
  const b = await paired(t, null, { approve: false });
  assert.deepEqual((await t.call('POST', `/api/remote/decide?id=${b.tv.id}&allow=0`, { token: b.tv.token })).json, { ok: true, status: 'denied' });
  assert.equal((await t.call('POST', `/api/remote/send?id=${b.tv.id}`, { token: b.phone.token, body: { t: 'key', k: 'ok' } })).status, 404);
});

test('remote: código errado e expirado têm a mesma resposta, com limite por IP', async () => {
  const t = await setup();
  const tv = (await t.call('POST', '/api/remote/session')).json;
  const wrong = tv.code === '000000' ? '000001' : '000000';
  const missing = await t.call('POST', '/api/remote/pair', { body: { code: wrong } });
  t.clock.t += 600000;
  const expired = await t.call('POST', '/api/remote/pair', { body: { code: tv.code } });
  assert.equal(missing.status, 404);
  assert.deepEqual(expired.json, missing.json);
  assert.equal((await t.call('GET', `/api/remote/poll?id=${tv.id}`, { token: tv.token })).status, 404, 'sessão sem par expira com 404');
  for (let i = 0; i < t.mod.LIMITS.failPerIp; i++) await t.call('POST', '/api/remote/pair', { body: { code: String(100000 + i) }, ip: '203.0.113.5' });
  const blocked = await t.call('POST', '/api/remote/pair', { body: { code: '999999' }, ip: '203.0.113.5' });
  assert.equal(blocked.status, 429);
  assert.equal((await t.call('POST', '/api/remote/pair', { body: { code: '12a' } })).status, 400);
});

test('remote: ids sem assinatura não criam sala', async () => {
  const t = await setup();
  const { webcrypto } = require('node:crypto');
  const abc = 'abcdefghijklmnopqrstuvwxyz234567';
  const paths = ['/api/remote/poll', '/api/remote/state', '/api/remote/send', '/api/remote/status', '/api/remote/decide', '/api/remote/ws', '/api/remote/session'];
  for (let i = 0; i < 60; i++) {
    const bytes = webcrypto.getRandomValues(new Uint8Array(28));
    const id = Array.from(bytes, (b) => abc[b & 31]).join('');
    const p = paths[i % paths.length];
    const method = p.endsWith('poll') || p.endsWith('status') || p.endsWith('ws') ? 'GET' : p.endsWith('session') ? 'DELETE' : 'POST';
    const r = await t.call(method, `${p}?id=${id}`, { token: 'x', ws: p.endsWith('ws'), body: method === 'POST' ? {} : undefined });
    assert.equal(r.status, 404, `${p} ${id}`);
  }
  assert.equal(t.created.n, 0, 'nenhuma sala criada');
  const real = (await t.call('POST', '/api/remote/session')).json;
  const forged = real.id.slice(0, 12) + (real.id[12] === 'a' ? 'b' : 'a') + real.id.slice(13);
  const before = t.created.n;
  assert.equal((await t.call('GET', `/api/remote/poll?id=${forged}`, { token: real.token })).status, 404);
  assert.equal(t.created.n, before, 'assinatura alterada também não chega à sala');
  assert.equal(t.mod.ROOM_ID_RE === undefined || t.mod.ROOM_ID_RE.test(real.id), true);
});

test('remote: sem SYNC_SECRET a criação falha fechada', async () => {
  const t = await setup();
  const r = await t.call('POST', '/api/remote/session', {});
  assert.equal(r.status, 201);
  delete t.rooms.get(r.json.id).env.SYNC_SECRET;
  const off = await t.call('POST', '/api/remote/session');
  assert.equal(off.status, 503);
  assert.equal(t.created.n, 1);
});

test('remote: WebSocket autentica no primeiro frame, nos dois sentidos, foco e Origin', async () => {
  const t = await setup();
  const { tv, phone } = await paired(t);
  const tvWs = await t.connect(tv.id, tv.token, { origin: 'file://' });
  assert.equal(tvWs.status, 101);
  const room = t.rooms.get(tv.id);
  const tvSock = tvWs.sock;
  assert.deepEqual(tvSock.sent[0], { t: 'hello', role: 'tv', phone: true, approved: true });
  await room.webSocketMessage(tvSock, JSON.stringify({ t: 'focus', text: true, value: 'bat', label: 'Busca' }));
  const evil = await t.call('GET', `/api/remote/ws?id=${tv.id}`, { ws: true, origin: 'https://example.com' });
  assert.equal(evil.status, 403, 'Origin conferido no WebSocket');
  const bad = await t.connect(tv.id, 'errado');
  assert.deepEqual(bad.sock.last(), { t: 'error', error: 'not_found' });
  assert.equal(bad.sock.closed.code, 4003);
  const nofirst = await t.connect(tv.id, undefined);
  await room.webSocketMessage(nofirst.sock, JSON.stringify({ t: 'key', k: 'ok' }));
  assert.equal(nofirst.sock.closed.code, 4003, 'primeiro frame precisa ser auth');
  const slow = await t.connect(tv.id, undefined);
  await new Promise((r) => setTimeout(r, 80));
  assert.deepEqual(slow.sock.closed, { code: 4003, reason: 'unauthorized' }, 'prazo curto para autenticar');
  assert.equal((await t.call('GET', `/api/remote/ws?id=${tv.id}`)).status, 426);
  const ph = await t.connect(tv.id, phone.token, { origin: BASE });
  const phSock = ph.sock;
  assert.deepEqual(phSock.sent[1], { t: 'approved', lanIp: null });
  assert.deepEqual(phSock.sent[2], { t: 'focus', text: true, value: 'bat', label: 'Busca', secure: false }, 'celular recebe o foco atual');
  assert.deepEqual(tvSock.last(), { t: 'connected' });
  await room.webSocketMessage(phSock, JSON.stringify({ t: 'key', k: 'ok' }));
  assert.deepEqual(tvSock.last(), { t: 'key', k: 'ok' });
  await room.webSocketMessage(phSock, JSON.stringify({ t: 'text', v: 'batman' }));
  assert.deepEqual(tvSock.last(), { t: 'text', v: 'batman' });
  await room.webSocketMessage(phSock, JSON.stringify({ t: 'key', k: 'rm -rf' }));
  assert.deepEqual(phSock.last(), { t: 'error', error: 'bad_request' });
  await room.webSocketMessage(phSock, JSON.stringify({ t: 'text', v: 'x'.repeat(1100) }));
  assert.equal(phSock.last().error, 'too_large', 'mensagem acima de 1024 bytes');
  await room.webSocketMessage(phSock, JSON.stringify({ t: 'text', v: 'y'.repeat(257) }));
  assert.equal(phSock.last().error, 'bad_request', 'texto acima de 256');
  const stored = JSON.stringify(room.sql.exec('SELECT * FROM meta').toArray());
  assert.ok(!stored.includes('batman') && !stored.includes('bat"'), 'texto não vai para o disco');
});

test('remote: limite de mensagens por segundo', async () => {
  const t = await setup();
  const { tv, phone } = await paired(t);
  const room = t.rooms.get(tv.id);
  const phSock = (await t.connect(tv.id, phone.token)).sock;
  for (let i = 0; i < 40; i++) await room.webSocketMessage(phSock, '{"t":"key","k":"down"}');
  assert.equal(phSock.sent.filter((m) => m.t === 'error').length, 0, 'rajada de 40');
  await room.webSocketMessage(phSock, '{"t":"key","k":"down"}');
  assert.deepEqual(phSock.last(), { t: 'error', error: 'rate_limited' });
  t.clock.t += 1000;
  const before = phSock.sent.length;
  await room.webSocketMessage(phSock, '{"t":"key","k":"down"}');
  assert.equal(phSock.sent.length, before, 'volta após 1 s');
});

test('remote: long-poll da Roku, várias teclas por resposta, estado e reserva HTTP', async () => {
  const t = await setup();
  const { tv, phone } = await paired(t);
  const first = await t.call('GET', `/api/remote/poll?id=${tv.id}&since=0`, { token: tv.token });
  assert.deepEqual(first.json.events.map((e) => e.t), ['request', 'connected']);
  const since = first.json.seq;
  const started = Date.now();
  const waiting = t.call('GET', `/api/remote/poll?id=${tv.id}&since=${since}`, { token: tv.token });
  await new Promise((r) => setTimeout(r, 20));
  const sent = await t.call('POST', `/api/remote/send?id=${tv.id}`, { token: phone.token, body: { events: [{ t: 'key', k: 'up' }, { t: 'key', k: 'ok' }, { t: 'text', v: 'abc' }] } });
  assert.equal(sent.status, 200);
  const got = (await waiting).json;
  assert.ok(Date.now() - started < 150, 'responde na hora, sem esperar o tempo todo');
  assert.deepEqual(got.events.map((e) => e.k || e.v), ['up', 'ok', 'abc']);
  assert.equal(got.phone, true);
  const idle = await t.call('GET', `/api/remote/poll?id=${tv.id}&since=${got.seq}`, { token: tv.token });
  assert.deepEqual(idle.json.events, [], 'sem eventos após a espera');
  assert.equal((await t.call('GET', `/api/remote/poll?id=${tv.id}`, { token: phone.token })).status, 404, 'celular não lê a fila da TV');
  assert.equal((await t.call('GET', `/api/remote/poll?id=${tv.id}`, { token: 'errado' })).status, 404, 'token inválido recebe 404');
  assert.equal((await t.call('GET', `/api/remote/poll?id=${tv.id}`)).status, 404, 'sem token recebe 404');
  await t.connect(tv.id, phone.token);
  assert.equal((await t.call('POST', `/api/remote/state?id=${tv.id}`, { token: tv.token, body: { t: 'focus', text: true, value: '' } })).status, 200);
  assert.equal(t.roomSocket(tv.id, 'phone').last().t, 'focus');
  assert.equal((await t.call('POST', `/api/remote/state?id=${tv.id}`, { token: phone.token, body: { t: 'focus' } })).status, 404);
});

test('remote: um celular por vez e desconexões', async () => {
  const t = await setup();
  const tvRes = (await t.call('POST', '/api/remote/session')).json;
  const p1 = (await t.call('POST', '/api/remote/pair', { body: { code: tvRes.code } })).json;
  await t.call('POST', `/api/remote/decide?id=${tvRes.id}&allow=1`, { token: tvRes.token });
  const s1 = (await t.connect(tvRes.id, p1.token)).sock;
  const tvSock = (await t.connect(tvRes.id, tvRes.token)).sock;
  const room = t.rooms.get(tvRes.id);
  await t.connect(tvRes.id, p1.token);
  assert.deepEqual(s1.closed, { code: 4001, reason: 'replaced' });
  await room.webSocketClose(t.roomSocket(tvRes.id, 'phone'));
  t.roomSocket(tvRes.id, 'phone').close(1000, '');
  assert.deepEqual(tvSock.last(), { t: 'disconnected', reason: 'phone_left' });
  assert.equal((await t.call('DELETE', `/api/remote/session?id=${tvRes.id}`, { token: p1.token })).status, 200);
  assert.deepEqual(tvSock.last(), { t: 'disconnected', reason: 'phone_ended' });
  assert.equal((await t.call('POST', `/api/remote/send?id=${tvRes.id}`, { token: p1.token, body: { t: 'key', k: 'ok' } })).status, 404, 'token do celular perde valor');
  await room.webSocketMessage(tvSock, '{"t":"bye"}');
  assert.equal(tvSock.closed.reason, 'tv_ended');
  assert.equal((await t.call('GET', `/api/remote/poll?id=${tvRes.id}`, { token: tvRes.token })).status, 404, 'sessão encerrada recebe 404');
  assert.equal(room.sql.exec('SELECT COUNT(*) AS n FROM meta').toArray()[0].n, 0);
  assert.equal((await t.call('GET', '/api/remote/poll?id=INVALIDO', { token: 'x' })).status, 404);
});

test('remote: poll em espera recebe ended quando a sessão acaba', async () => {
  const t = await setup();
  const { tv } = await paired(t);
  const first = (await t.call('GET', `/api/remote/poll?id=${tv.id}&since=0`, { token: tv.token })).json;
  const waiting = t.call('GET', `/api/remote/poll?id=${tv.id}&since=${first.seq}`, { token: tv.token });
  await new Promise((r) => setTimeout(r, 20));
  await t.call('DELETE', `/api/remote/session?id=${tv.id}`, { token: tv.token });
  const got = (await waiting).json;
  assert.equal(got.ended, true);
  assert.deepEqual(got.events.map((e) => e.reason), ['tv_ended']);
});

test('remote: CORS de pré-voo e rotas de assets intactas', async () => {
  const t = await setup();
  assert.equal((await t.call('OPTIONS', '/api/remote/pair', { origin: 'https://langatv.vercel.app' })).status, 204);
  assert.equal((await t.call('OPTIONS', '/api/remote/pair', { origin: 'https://example.com' })).status, 403);
  assert.equal((await t.call('POST', '/api/remote/session', { origin: 'https://example.com' })).status, 403);
  assert.equal((await t.call('GET', '/updates.json')).status, 200);
});

test('remote: lote de teclas gasta uma ficha por tecla', async () => {
  const t = await setup();
  const { tv, phone } = await paired(t);
  const batch = { events: Array.from({ length: 20 }, () => ({ t: 'key', k: 'down' })) };
  let accepted = 0;
  for (let i = 0; i < 10; i++) if ((await t.call('POST', `/api/remote/send?id=${tv.id}`, { token: phone.token, body: batch })).status === 200) accepted += 1;
  const polled = await t.call('GET', `/api/remote/poll?id=${tv.id}&since=0`, { token: tv.token });
  const keys = polled.json.events.filter((e) => e.t === 'key').length;
  assert.ok(keys <= 41, `no máximo o balde cheio (40) mais um respingo; veio ${keys}`);
  assert.ok(accepted >= 1);
});

test('remote: polls 404 com token errado não bloqueiam o pareamento; códigos errados bloqueiam', async () => {
  const t = await setup();
  const ip = '203.0.113.130';
  const tv = (await t.call('POST', '/api/remote/session', { ip: '192.0.2.130' })).json;
  for (let i = 0; i < t.mod.LIMITS.failPerIp + 10; i++) {
    assert.equal((await t.call('GET', `/api/remote/poll?id=${tv.id}`, { token: 'errado', ip })).status, 404);
    assert.equal((await t.call('GET', '/api/sync/poll?id=abcdefghijkm', { token: 'errado', ip })).status, 404);
  }
  const ok = await t.call('POST', '/api/remote/pair', { body: { code: tv.code }, ip });
  assert.equal(ok.status, 200, 'código certo do mesmo IP pareia');
  const tv2 = (await t.call('POST', '/api/remote/session', { ip: '192.0.2.131' })).json;
  for (let i = 0; i < t.mod.LIMITS.failPerIp; i++) {
    const code = String((Number(tv2.code) + 1 + i) % 1000000).padStart(6, '0');
    assert.equal((await t.call('POST', '/api/remote/pair', { body: { code }, ip })).status, 404);
  }
  const blocked = await t.call('POST', '/api/remote/pair', { body: { code: tv2.code }, ip });
  assert.equal(blocked.status, 429, 'códigos errados ainda bloqueiam');
  assert.ok(Number(blocked.res.headers.get('Retry-After')) > 0);
});
