'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const { pathToFileURL } = require('node:url');

const ROOT = path.join(__dirname, '..');

function loadPlaywright() {
  try {
    return require('playwright');
  } catch {
    return null;
  }
}

async function loadWorker() {
  const dir = path.join(ROOT, '.data');
  fs.mkdirSync(dir, { recursive: true });
  const src = fs.readFileSync(path.join(ROOT, 'worker/index.js'), 'utf8')
    .replace("import { DurableObject } from 'cloudflare:workers';", 'class DurableObject { constructor(ctx, env) { this.ctx = ctx; this.env = env; } }');
  const file = path.join(dir, `e2e-worker-${process.pid}-${Date.now()}.mjs`);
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

function wsFrameText(text) {
  const payload = Buffer.from(String(text), 'utf8');
  if (payload.length < 126) return Buffer.concat([Buffer.from([0x81, payload.length]), payload]);
  const hdr = Buffer.alloc(4);
  hdr[0] = 0x81; hdr[1] = 126; hdr.writeUInt16BE(payload.length, 2);
  return Buffer.concat([hdr, payload]);
}

function wsFrameClose(code) {
  const buf = Buffer.alloc(4);
  buf[0] = 0x88; buf[1] = 2; buf.writeUInt16BE(code || 1000, 2);
  return buf;
}

function parseWsFrames(buf, onText, onClose) {
  let off = 0;
  while (off + 2 <= buf.length) {
    const opcode = buf[off] & 0x0f;
    const masked = (buf[off + 1] & 0x80) !== 0;
    let len = buf[off + 1] & 0x7f;
    let pos = off + 2;
    if (len === 126) { if (pos + 2 > buf.length) break; len = buf.readUInt16BE(pos); pos += 2; }
    else if (len === 127) { if (pos + 8 > buf.length) break; len = Number(buf.readBigUInt64BE(pos)); pos += 8; }
    const maskLen = masked ? 4 : 0;
    if (pos + maskLen + len > buf.length) break;
    let payload = buf.subarray(pos + maskLen, pos + maskLen + len);
    if (masked) {
      const mask = buf.subarray(pos, pos + 4);
      const out = Buffer.alloc(len);
      for (let i = 0; i < len; i++) out[i] = payload[i] ^ mask[i % 4];
      payload = out;
    }
    off = pos + maskLen + len;
    if (opcode === 0x1) onText(payload.toString('utf8'));
    else if (opcode === 0x8) onClose();
  }
  return buf.subarray(off);
}

async function startHarness() {
  const mod = await loadWorker();
  const rooms = new Map();
  let lastSocket = null;
  const env = {
    SYNC_SECRET: 'e2e-sync-secret-local-test-key-32b',
    ROOM: {
      idFromName: (n) => n,
      get: (n) => {
        if (!rooms.has(n)) {
          const sockets = [];
          const ctx = {
            sockets,
            storage: { sql: fakeSql(), getAlarm: async () => null, setAlarm: async () => {} },
            acceptWebSocket(ws) { sockets.push(ws); },
            getWebSockets() { return sockets.filter((s) => !s.closed); },
          };
          const r = new mod.RemoteRoom(ctx, env);
          r.pollWaitMs = 200;
          r.upgrade = () => ({ status: 101, headers: new Headers() });
          rooms.set(n, r);
        }
        return rooms.get(n);
      },
    },
  };
  const store = new mod.SyncStore({ storage: { sql: fakeSql(), getAlarm: async () => null, setAlarm: async () => {} } }, env);
  env.SYNC = { idFromName: (n) => n, get: () => store };
  env.ASSETS = { fetch: async () => new Response('not found', { status: 404 }) };

  global.WebSocketPair = function () {
    const serverWs = {
      att: null,
      closed: false,
      tcp: null,
      send(data) { if (!this.closed && this.tcp && !this.tcp.destroyed) this.tcp.write(wsFrameText(data)); },
      close(code) { if (!this.closed) { this.closed = true; if (this.tcp && !this.tcp.destroyed) { try { this.tcp.write(wsFrameClose(code)); this.tcp.end(); } catch {} } } },
      serializeAttachment(v) { this.att = JSON.parse(JSON.stringify(v)); },
      deserializeAttachment() { return this.att; },
    };
    lastSocket = serverWs;
    return { 0: {}, 1: serverWs };
  };

  const sockets = new Set();
  const server = http.createServer(async (req, res) => {
    const u = new URL(req.url, 'http://127.0.0.1');
    if (u.pathname.startsWith('/api/')) {
      const chunks = [];
      for await (const c of req) chunks.push(c);
      const body = chunks.length ? Buffer.concat(chunks) : undefined;
      const headers = new Headers();
      for (const [k, v] of Object.entries(req.headers)) {
        if (v !== undefined) headers.set(k, Array.isArray(v) ? v.join(', ') : v);
      }
      headers.set('CF-Connecting-IP', '127.0.0.1');
      const wReq = new Request('https://langatv.guilhermelanga11.workers.dev' + u.pathname + u.search, {
        method: req.method,
        headers,
        body: req.method === 'GET' || req.method === 'HEAD' ? undefined : body,
      });
      const wRes = await mod.default.fetch(wReq, env);
      const outHeaders = {};
      wRes.headers.forEach((val, key) => { outHeaders[key] = val; });
      res.writeHead(wRes.status, outHeaders);
      res.end(Buffer.from(await wRes.arrayBuffer()));
      return;
    }
    if (u.pathname === '/tv.html') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(`<!doctype html><html><body class="shell-tv"><div id="tv-home"></div><nav id="nav"></nav><input id="tv-search" type="text" placeholder="Buscar"/><div id="tv-sync-host"></div><script src="/vendor/qrcode.js"></script><script src="/tv-sync.js"></script><script src="/tv-remote.js"></script></body></html>`);
      return;
    }
    if (u.pathname === '/phone.html') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(`<!doctype html><html><body><script src="/tv-sync.js"></script><script src="/tv-remote.js"></script></body></html>`);
      return;
    }
    const safe = path.normalize(u.pathname).replace(/^(\.\.[/\\])+/, '');
    const fp = path.join(ROOT, 'public', safe);
    if (fs.existsSync(fp) && fs.statSync(fp).isFile()) {
      const ext = path.extname(fp);
      const ct = ext === '.js' ? 'application/javascript; charset=utf-8' : ext === '.css' ? 'text/css; charset=utf-8' : 'application/octet-stream';
      res.writeHead(200, { 'Content-Type': ct });
      res.end(fs.readFileSync(fp));
      return;
    }
    res.writeHead(404); res.end('not found');
  });

  server.on('upgrade', async (req, tcpSocket) => {
    sockets.add(tcpSocket);
    tcpSocket.on('close', () => sockets.delete(tcpSocket));
    const u = new URL(req.url, 'http://127.0.0.1');
    const headers = new Headers();
    for (const [k, v] of Object.entries(req.headers)) {
      if (v !== undefined) headers.set(k, Array.isArray(v) ? v.join(', ') : v);
    }
    headers.set('CF-Connecting-IP', '127.0.0.1');
    lastSocket = null;
    const wReq = new Request('https://langatv.guilhermelanga11.workers.dev' + u.pathname + u.search, { method: 'GET', headers });
    const wRes = await mod.default.fetch(wReq, env);
    if (wRes.status !== 101 || !lastSocket) {
      tcpSocket.write(`HTTP/1.1 ${wRes.status} Error\r\n\r\n`);
      tcpSocket.destroy();
      return;
    }
    const key = req.headers['sec-websocket-key'];
    const accept = crypto.createHash('sha1').update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
    tcpSocket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`);
    const srvWs = lastSocket;
    srvWs.tcp = tcpSocket;
    const roomId = u.searchParams.get('id');
    const room = rooms.get(roomId);
    let acc = Buffer.alloc(0);
    tcpSocket.on('data', (chunk) => {
      acc = parseWsFrames(
        Buffer.concat([acc, chunk]),
        (text) => { if (room) room.webSocketMessage(srvWs, text); },
        () => { if (!srvWs.closed) { srvWs.closed = true; if (room) room.webSocketClose(srvWs); } }
      );
    });
    tcpSocket.on('close', () => {
      if (!srvWs.closed) { srvWs.closed = true; if (room) room.webSocketClose(srvWs); }
    });
  });

  server.unref();
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const port = server.address().port;
  return {
    base: `http://127.0.0.1:${port}`,
    close: () => new Promise((r) => {
      for (const s of sockets) { try { s.destroy(); } catch {} }
      sockets.clear();
      if (typeof server.closeAllConnections === 'function') server.closeAllConnections();
      const done = setTimeout(r, 1500);
      done.unref();
      server.close(() => { clearTimeout(done); r(); });
    }),
  };
}

test('E2E Playwright contra worker/index.js: sync QR, código, recusar, controle, teclas, texto e desconectar', { timeout: 30000 }, async (t) => {
  const pw = loadPlaywright();
  if (!pw) { t.skip('Playwright indisponível neste ambiente'); return; }
  const h = await startHarness();
  let browser;
  try {
    browser = await pw.chromium.launch({ headless: true });
    const ctx = await browser.newContext();
    const tv = await ctx.newPage();
    const phone = await ctx.newPage();
    tv.setDefaultTimeout(5000);
    phone.setDefaultTimeout(5000);

    await tv.addInitScript((base) => {
      window.LANGA_SYNC_API = base;
      window.LANGA_SITE_URL = base + '/phone.html';
      window.__imported = [];
      window.__keys = [];
      window.__changed = 0;
      window.langaSourcesChanged = async () => { window.__changed++; };
      window.LangaSources = {
        connect: async (src, onProgress) => {
          if (typeof onProgress === 'function') onProgress({ message: 'Importando… 12 itens' });
          const el = document.querySelector('[data-sync-status]');
          if (el && !window.__busy) window.__busy = { cls: el.classList.contains('is-busy'), spin: !!el.querySelector('.tv-sync-busy-mark'), text: el.textContent };
          window.__imported.push(src);
        },
      };
      window.addEventListener('keydown', (e) => { window.__keys.push(e.key); });
    }, h.base);

    await phone.addInitScript((base) => {
      window.LANGA_SYNC_API = base;
      window.LangaSources = {
        sources: async () => [{ name: 'Minha Lista', type: 'm3u', url: 'https://example.com/playlist.m3u' }],
      };
    }, h.base);

    // 1. Sync por código (aceitar)
    let step = '1-tv-goto';
    try {
    await tv.goto(h.base + '/tv.html');
    step = '1-tv-ctrl';
    await tv.evaluate(() => { window.__ctrl = window.LangaSync.createTvController(document.getElementById('tv-sync-host')); });
    step = '1-tv-code';
    await tv.waitForFunction(() => /\d{3}\s\d{3}/.test(document.querySelector('[data-sync-code]').textContent), null, { timeout: 5000 });
    const code1 = (await tv.textContent('[data-sync-code]')).replace(/\D/g, '');
    assert.equal(code1.length, 6);

    // Abre o celular com código e envia (fluxo sync por código)
    step = '1-phone-send';
    await phone.goto(h.base + '/phone.html');
    await phone.evaluate((c) => window.LangaSync.openMobileSend(c), code1);
    await phone.waitForSelector('[data-src-idx="0"]', { timeout: 5000 });
    await phone.click('[data-send-btn]');
    step = '1-tv-confirm';
    await tv.waitForSelector('[data-confirm-accept]', { timeout: 8000 });
    await tv.click('[data-confirm-accept]');
    step = '1-tv-imported';
    await tv.waitForFunction(() => window.__imported.length === 1, null, { timeout: 8000 });
    step = '1-tv-refresh';
    await tv.waitForFunction(() => window.__changed === 1, null, { timeout: 5000 });
    step = '1-tv-visible-status';
    const tvStatus = await tv.evaluate(() => { const el = document.querySelector('[data-sync-status]'); return { busy: window.__busy, ok: el.classList.contains('is-ok'), mark: !!el.querySelector('.tv-sync-ok-mark svg'), text: el.textContent }; });
    assert.equal(tvStatus.busy.cls, true, 'importação aparece em destaque na TV');
    assert.equal(tvStatus.busy.spin, true);
    assert.match(tvStatus.busy.text, /Importando sua lista/);
    assert.match(tvStatus.busy.text, /12 itens/);
    assert.equal(tvStatus.ok, true, 'fim da importação com sinal de confirmado');
    assert.equal(tvStatus.mark, true);
    assert.match(tvStatus.text, /Lista sincronizada com sucesso!/);
    await phone.waitForFunction(() => { const el = document.querySelector('[data-mobile-status]'); return el && el.classList.contains('is-ok') && /Listas enviadas para a TV!/.test(el.textContent); }, null, { timeout: 8000 });
    step = '1-tv-renew-after-sync';
    await tv.click('[data-sync-renew]');
    await tv.waitForFunction(() => { const card = document.querySelector('.tv-sync-card'); const code = document.querySelector('[data-sync-code]'); const qr = document.querySelector('[data-sync-qr] svg'); return card && !card.classList.contains('has-sync-note') && code && /\d/.test(code.textContent) && !!qr && getComputedStyle(qr.parentNode).display !== 'none'; }, null, { timeout: 8000 });
    step = '1-tv-no-duplicate';
    const cards = await tv.evaluate(() => { window.__ctrl.stop(); window.LangaSync.createTvController(document.getElementById('tv-sync-host')); return document.getElementById('tv-sync-host').querySelectorAll('.tv-sync-card').length; });
    assert.equal(cards, 1, 'recriar o cartão no mesmo lugar não pode deixar dois QR Codes');

    // 2. Sync por QR (recusar na TV -> celular recebe declined via ticket)
    step = '2-tv-qr';
    await tv.goto(h.base + '/tv.html');
    const sess2 = await tv.evaluate(async () => {
      const origFetch = window.fetch;
      window.fetch = async function (url, opts) {
        const r = await origFetch.apply(this, arguments);
        if (String(url).includes('/api/sync/session') && opts && opts.method === 'POST') {
          const clone = r.clone();
          const d = await clone.json();
          window.__lastSid = d.id;
        }
        return r;
      };
      window.LangaSync.createTvController(document.getElementById('tv-sync-host'));
      return true;
    });
    assert.ok(sess2);
    await tv.waitForFunction(() => !!window.__lastSid, null, { timeout: 5000 });
    const sid2 = await tv.evaluate(() => window.__lastSid);
    assert.match(sid2, /^[a-z2-7]{12}$/);

    step = '2-phone-qr';
    await phone.goto(h.base + '/phone.html?s=' + sid2);
    await phone.waitForSelector('[data-src-idx="0"]', { timeout: 5000 });
    step = '2-phone-info';
    await phone.waitForFunction(() => /Confira o código na sua TV:/.test(document.querySelector('[data-mobile-status]').textContent), null, { timeout: 5000 });
    await phone.click('[data-send-btn]');
    step = '2-phone-wait';
    await phone.waitForFunction(() => /Aguardando a TV aceitar/.test(document.querySelector('[data-mobile-status]').textContent), null, { timeout: 5000 });
    step = '2-tv-reject';
    await tv.waitForSelector('[data-confirm-reject]', { timeout: 8000 });
    await tv.click('[data-confirm-reject]');
    step = '2-phone-declined';
    await phone.waitForFunction(() => /recusou/i.test(document.querySelector('[data-mobile-status]').textContent), null, { timeout: 8000 });

    // 3. Controle remoto: pareamento, permissão na TV, teclas, texto e desconectar
    step = '3-tv-remote';
    await tv.goto(h.base + '/tv.html');
    await tv.evaluate(() => window.LangaRemote.openTvModal());
    await tv.waitForFunction(() => /\d{3}\s\d{3}/.test(document.querySelector('[data-remote-code]').textContent), null, { timeout: 5000 });
    const rCode = (await tv.textContent('[data-remote-code]')).replace(/\D/g, '');
    assert.equal(rCode.length, 6);

    step = '3-phone-pair';
    await phone.goto(h.base + '/phone.html');
    await phone.evaluate((c) => window.LangaRemote.openPhoneRemote(c), rCode);
    await phone.click('[data-pair-btn]');
    step = '3-phone-wait-allow';
    await phone.waitForFunction(() => /Aguardando a TV permitir/.test(document.querySelector('[data-pad-status]').textContent), null, { timeout: 5000 });

    step = '3-tv-allow';
    await tv.waitForSelector('[data-allow-yes]', { timeout: 5000 });
    await tv.click('[data-allow-yes]');
    step = '3-phone-approved';
    await phone.waitForFunction(() => /Conectado à TV/.test(document.querySelector('[data-pad-status]').textContent), null, { timeout: 5000 });

    // Tecla OK -> Enter na TV
    step = '3-key';
    await phone.click('[data-k="ok"]');
    await tv.waitForFunction(() => window.__keys.includes('Enter'), null, { timeout: 5000 });

    // Foco em campo de texto na TV -> teclado no celular -> texto chega na TV
    step = '3-text';
    await tv.click('[data-remote-close]');
    await tv.click('#tv-search');
    await phone.waitForFunction(() => !document.querySelector('[data-kbd-box]').hidden, null, { timeout: 5000 });
    await phone.fill('[data-kbd-input]', 'filme teste');
    await tv.waitForFunction(() => document.getElementById('tv-search').value === 'filme teste', null, { timeout: 5000 });

    // Desconectar
    step = '3-disconnect';
    await phone.click('[data-disc-btn]');
    await tv.waitForFunction(() => document.getElementById('tv-remote-badge').hidden === true, null, { timeout: 5000 });
    } catch (err) {
      throw new Error(`Falha na etapa ${step}: ${err && err.message ? err.message : err}`);
    }
  } finally {
    if (browser) { try { await browser.close(); } catch {} }
    await h.close();
  }
});
