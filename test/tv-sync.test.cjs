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
