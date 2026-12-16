'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');

function startMockSyncServer() {
  const sessions = new Map();
  let seq = 0;
  const server = http.createServer((req, res) => {
    const u = new URL(req.url, 'http://127.0.0.1');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
    if (req.method === 'OPTIONS') { res.writeHead(204); res.end(); return; }

    let body = '';
    req.on('data', c => { body += c; });
    req.on('end', () => {
      if (req.method === 'POST' && u.pathname === '/api/sync/session') {
        seq++;
        const id = ('abcdefghij' + String(seq).padStart(2, '2')).slice(0, 12);
        const code = String(100000 + seq);
        const token = 'tok-' + seq;
        const expiresAt = Date.now() + 600000;
        const qrUrl = `http://127.0.0.1:${server.address().port}/?s=${id}`;
        sessions.set(id, { id, code, token, expiresAt, lists: null });
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ id, code, token, expiresAt, pollMs: 50, qrUrl }));
        return;
      }
      if (req.method === 'POST' && u.pathname === '/api/sync/send') {
        const data = JSON.parse(body || '{}');
        let hit = null;
        for (const s of sessions.values()) {
          if ((data.id && s.id === data.id) || (data.code && s.code === data.code)) { hit = s; break; }
        }
        if (!hit) {
          res.writeHead(404, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'not_found', message: 'Código inválido ou expirado.' }));
          return;
        }
        hit.lists = data.lists || [];
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true, count: hit.lists.length }));
        return;
      }
      if (req.method === 'GET' && u.pathname === '/api/sync/poll') {
        const id = u.searchParams.get('id');
        const auth = req.headers.authorization || '';
        const s = sessions.get(id);
        if (!s || auth !== 'Bearer ' + s.token) {
          res.writeHead(404, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'not_found', message: 'Sessão não encontrada.' }));
          return;
        }
        if (!s.lists) {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ status: 'waiting' }));
          return;
        }
        const lists = s.lists;
        sessions.delete(id);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ status: 'ready', lists }));
        return;
      }
      if (req.method === 'DELETE' && u.pathname === '/api/sync/session') {
        const id = u.searchParams.get('id');
        sessions.delete(id);
        res.writeHead(204);
        res.end();
        return;
      }
      res.writeHead(404);
      res.end();
    });
  });
  return new Promise(resolve => server.listen(0, '127.0.0.1', () => resolve({ server, port: server.address().port, sessions })));
}

test('Sync TV <-> celular: gera QR SVG, extrai codigo/id e valida contrato /api/sync/*', async () => {
  const { server, port, sessions } = await startMockSyncServer();
  try {
    const base = `http://127.0.0.1:${port}`;
    const ctx = {
      fetch,
      URL,
      setTimeout,
      clearTimeout,
      setInterval,
      clearInterval,
      LANGA_SYNC_API: base,
      location: { href: 'http://127.0.0.1/' }
    };
    ctx.window = ctx;
    vm.createContext(ctx);
    vm.runInContext(fs.readFileSync(path.join(ROOT, 'public', 'vendor', 'qrcode.js'), 'utf8'), ctx);
    vm.runInContext(fs.readFileSync(path.join(ROOT, 'public', 'tv-sync.js'), 'utf8'), ctx);

    assert.equal(typeof ctx.LangaSync.renderQrSvg, 'function');
    const svg = ctx.LangaSync.renderQrSvg(base + '/?s=abcdefghij22');
    assert.ok(svg.includes('<svg'), 'deve gerar SVG do QR localmente com /?s=');
    const svgCompat = ctx.LangaSync.renderQrSvg(base + '/sync?s=abcdefghij22');
    assert.ok(svgCompat.includes('<svg'), 'compatibilidade /sync?s=');
    assert.equal(ctx.LangaSync.formatCode('123456'), '123 456');
    assert.equal(ctx.LangaSync.extractCode('https://example.com/?sync=654321'), '654321');
    assert.equal(ctx.LangaSync.extractCode('https://example.com/filme-654321'), '');
    assert.equal(ctx.LangaSync.extractHost('https://user:pass@example.com/a.m3u'), 'example.com');
    assert.equal(ctx.LangaSync.hasCredentials({ url: 'https://u:p@example.com/a.m3u' }), true);
    assert.equal(ctx.LangaSync.hasCredentials({ url: 'https://example.com/a.m3u' }), false);

    // Fluxo completo contra servidor simulado com fixture example.com
    const sess = await fetch(base + '/api/sync/session', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }).then(r => r.json());
    assert.equal(sess.code.length, 6);
    assert.equal(sess.id.length, 12);

    const waiting = await fetch(base + '/api/sync/poll?id=' + sess.id, { headers: { Authorization: 'Bearer ' + sess.token } }).then(r => r.json());
    assert.equal(waiting.status, 'waiting');

    const sent = await fetch(base + '/api/sync/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: sess.code, lists: [{ type: 'm3u', name: 'Lista Exemplo', url: 'https://example.com/demo.m3u' }] })
    }).then(r => r.json());
    assert.equal(sent.ok, true);
    assert.equal(sent.count, 1);

    const ready = await fetch(base + '/api/sync/poll?id=' + sess.id, { headers: { Authorization: 'Bearer ' + sess.token } }).then(r => r.json());
    assert.equal(ready.status, 'ready');
    assert.equal(ready.lists[0].url, 'https://example.com/demo.m3u');

    // Sessão apagada após consumo
    const after = await fetch(base + '/api/sync/poll?id=' + sess.id, { headers: { Authorization: 'Bearer ' + sess.token } });
    assert.equal(after.status, 404);
    assert.equal(sessions.size, 0);
  } finally {
    server.close();
  }
});

test('1.5.7: sessão 404 não é reaproveitada, fechar um controlador não derruba o outro, e saimo-channels/saimo-vod passam no envio', async () => {
  let postCount = 0;
  let deleteCount = 0;
  let pollStep = 0;
  let lastSentBody = null;
  const intervals = [];
  function makeEl() {
    const el = {
      className: '', innerHTML: '', textContent: '', children: [], isConnected: true, hidden: false,
      appendChild(c) { this.children.push(c); return c; },
      addEventListener() {}, removeEventListener() {}, closest() { return null; },
      querySelector(sel) {
        if (sel === '.tv-sync-card') return this.children.find(c => c.className === 'tv-sync-card') || null;
        return { textContent: '', innerHTML: '', onclick: null, addEventListener() {} };
      }
    };
    return el;
  }
  const ctx = {
    URL,
    setTimeout,
    clearTimeout,
    setInterval(fn) { intervals.push(fn); return intervals.length; },
    clearInterval() {},
    LANGA_SYNC_API: 'http://127.0.0.1:9999',
    location: { href: 'http://127.0.0.1/' },
    document: { createElement: makeEl, addEventListener() {}, removeEventListener() {} },
    addEventListener() {},
    removeEventListener() {},
    fetch: async (url, opts = {}) => {
      const u = String(url);
      if (u.includes('/api/sync/session') && opts.method === 'POST') {
        postCount++;
        return { ok: true, status: 200, json: async () => ({ id: 'sess' + postCount + 'abcdef12', code: '10000' + postCount, token: 'tok' + postCount, url: 'https://example.com/?s=sess' + postCount, expiresAt: Date.now() + 600000 }) };
      }
      if (u.includes('/api/sync/session') && opts.method === 'DELETE') {
        deleteCount++;
        return { ok: true, status: 200, json: async () => ({ ok: true }) };
      }
      if (u.includes('/api/sync/poll')) {
        pollStep++;
        if (pollStep === 1) return { ok: false, status: 404, json: async () => ({ error: 'not_found' }) };
        return { ok: true, status: 200, json: async () => ({ status: 'waiting' }) };
      }
      if (u.includes('/api/sync/send')) {
        lastSentBody = JSON.parse(opts.body);
        if (lastSentBody.lists[0].type === 'invalid') return { ok: false, status: 400, json: async () => ({ error: 'bad_request' }) };
        return { ok: true, status: 200, json: async () => ({ ok: true, count: lastSentBody.lists.length }) };
      }
      return { ok: true, status: 200, json: async () => ({}) };
    }
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'public', 'vendor', 'qrcode.js'), 'utf8'), ctx);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'public', 'tv-sync.js'), 'utf8'), ctx);

  // Dois controladores compartilham 1 sessão; fechar o segundo NÃO chama DELETE
  const c1 = ctx.LangaSync.createTvController(makeEl(), {});
  const c2 = ctx.LangaSync.createTvController(makeEl(), {});
  await new Promise(r => setTimeout(r, 30));
  assert.equal(postCount, 1);
  c2.stop();
  assert.equal(deleteCount, 0, 'fechar um controlador não pode derrubar a sessão do outro');

  // Poll retorna 404 -> tick() deve invalidar cache e pedir NOVA sessão (POST #2)
  await intervals[0]();
  await new Promise(r => setTimeout(r, 30));
  assert.equal(postCount, 2, 'após 404 no poll, deve pedir sessão nova em vez de reaproveitar cache');

  // Fechar o último controlador agora sim cancela a sessão
  c1.stop();
  assert.equal(deleteCount, 1);

  // Envio de saimo-channels e saimo-vod preserva type e url
  const sendRes = await ctx.LangaSync.pushSources({ code: '100002' }, [
    { name: 'Canais', type: 'saimo-channels', url: 'https://example.com/canais.json' },
    { name: 'VOD', type: 'saimo-vod', url: 'https://example.com/vod.json' }
  ]);
  assert.equal(sendRes.ok, true);
  assert.equal(lastSentBody.lists[0].type, 'saimo-channels');
  assert.equal(lastSentBody.lists[1].type, 'saimo-vod');

  // Erro 400 retorna mensagem amigável
  await assert.rejects(
    () => ctx.LangaSync.pushSources({ code: '100002' }, [{ name: 'Ruim', type: 'invalid', url: 'https://example.com/x' }]),
    /Confira o endereço dela em Minhas listas/
  );
});
