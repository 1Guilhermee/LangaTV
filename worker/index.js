// Worker langatv: /api/sync/* via Durable Object (SQLite); demais rotas seguem para os assets.
import { DurableObject } from 'cloudflare:workers';

export const SITE = 'https://langatv.guilhermelanga11.workers.dev';
export const LIMITS = {
  ttlMs: 600000,
  pollMs: 3000,
  minPollMs: 1500,
  bodyBytes: 32768,
  maxLists: 20,
  windowMs: 600000,
  createPerIp: 20,
  qrPerIp: 120,
  sendPerIp: 30,
  failPerIp: 8,
  failPerSession: 5,
  failGlobal: 300,
};
const ALLOWED_ORIGINS = new Set([SITE, 'https://langatv.vercel.app', 'null', 'file://', 'https://localhost']);
const LOCAL_ORIGIN = /^http:\/\/(localhost|127\.0\.0\.1)(:\d{1,5})?$/;
const ID_RE = /^[a-z2-7]{12}$/;
const CODE_RE = /^\d{6}$/;
const ROOM_ID_RE = /^[a-z2-7]{28}$/;
const MESSAGES = {
  bad_request: 'Dados inválidos.',
  forbidden_origin: 'Origem não permitida.',
  not_found: 'Código inválido ou expirado. Gere um novo código na TV.',
  method_not_allowed: 'Método não permitido.',
  too_large: 'Envio grande demais.',
  rate_limited: 'Muitas tentativas. Aguarde alguns minutos.',
  not_approved: 'Aguardando a TV permitir.',
  unavailable: 'Serviço indisponível. Tente de novo.',
};

export function originAllowed(origin) {
  if (origin === null || origin === undefined) return true;
  return ALLOWED_ORIGINS.has(origin) || LOCAL_ORIGIN.test(origin);
}

function corsHeaders(origin) {
  if (!origin || !originAllowed(origin)) return {};
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Max-Age': '600',
    Vary: 'Origin',
  };
}

function reply(origin, status, body, extra) {
  const headers = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...corsHeaders(origin), ...(extra || {}) };
  return new Response(JSON.stringify(body), { status, headers });
}

function fail(origin, status, error, extra) {
  return reply(origin, status, { error, message: MESSAGES[error] }, extra);
}

function outcome(origin, r) {
  if (r.error) return fail(origin, r.status, r.error, r.retryAfter ? { 'Retry-After': String(r.retryAfter) } : null);
  return reply(origin, r.status || 200, r.body);
}

async function readCapped(request, cap) {
  const declared = Number(request.headers.get('Content-Length') || 0);
  if (declared > cap) return null;
  if (!request.body) return '';
  const reader = request.body.getReader();
  const parts = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > cap) {
      await reader.cancel();
      return null;
    }
    parts.push(value);
  }
  const all = new Uint8Array(size);
  let at = 0;
  for (const p of parts) {
    all.set(p, at);
    at += p.byteLength;
  }
  return new TextDecoder().decode(all);
}

function bearer(request) {
  const h = request.headers.get('Authorization') || '';
  return h.startsWith('Bearer ') ? h.slice(7).trim() : '';
}

function store(env) {
  return env.SYNC.get(env.SYNC.idFromName('sync'));
}

export async function handleSync(request, env) {
  const url = new URL(request.url);
  const origin = request.headers.get('Origin');
  if (!originAllowed(origin)) return fail(null, 403, 'forbidden_origin');
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders(origin) });
  const ip = request.headers.get('CF-Connecting-IP') || '0.0.0.0';
  const site = env.SYNC_SITE || SITE;
  const path = url.pathname;
  try {
    const db = store(env);
    if (path === '/api/sync/session') {
      if (request.method === 'POST') return outcome(origin, await db.create(ip, site));
      if (request.method === 'DELETE') return outcome(origin, await db.cancel(url.searchParams.get('id') || '', bearer(request)));
      return fail(origin, 405, 'method_not_allowed');
    }
    if (path === '/api/sync/send') {
      if (request.method !== 'POST') return fail(origin, 405, 'method_not_allowed');
      const text = await readCapped(request, LIMITS.bodyBytes);
      if (text === null) return fail(origin, 413, 'too_large');
      let body;
      try {
        body = JSON.parse(text);
      } catch {
        return fail(origin, 400, 'bad_request');
      }
      return outcome(origin, await db.send(ip, body));
    }
    if (path === '/api/sync/poll') {
      if (request.method !== 'GET') return fail(origin, 405, 'method_not_allowed');
      return outcome(origin, await db.poll(ip, url.searchParams.get('id') || '', bearer(request)));
    }
    if (path === '/api/sync/decide') {
      if (request.method !== 'POST') return fail(origin, 405, 'method_not_allowed');
      const text = await readCapped(request, 1024);
      if (text === null) return fail(origin, 413, 'too_large');
      let body = {};
      try {
        body = text ? JSON.parse(text) : {};
      } catch {
        return fail(origin, 400, 'bad_request');
      }
      const flag = url.searchParams.get('accept');
      const accept = flag !== null ? flag === '1' || flag === 'true' : body && body.accept === true;
      return outcome(origin, await db.decide(ip, url.searchParams.get('id') || '', bearer(request), accept));
    }
    if (path === '/api/sync/info') {
      if (request.method !== 'GET') return fail(origin, 405, 'method_not_allowed');
      return outcome(origin, await db.info(ip, url.searchParams.get('id') || ''));
    }
    if (path === '/api/sync/result') {
      if (request.method !== 'GET') return fail(origin, 405, 'method_not_allowed');
      return outcome(origin, await db.result(ip, url.searchParams.get('id') || '', bearer(request)));
    }
    const qr = path.match(/^\/api\/sync\/qr\/([a-z2-7]{12})\.(png|svg)$/);
    if (qr) {
      if (request.method !== 'GET') return fail(origin, 405, 'method_not_allowed');
      const seen = await db.exists(qr[1], ip);
      if (seen === 'limited') return fail(origin, 429, 'rate_limited');
      if (!seen) return fail(origin, 404, 'not_found');
      const matrix = qrMatrix(`${site}/?s=${qr[1]}`);
      const headers = { 'Cache-Control': 'no-store', ...corsHeaders(origin) };
      if (qr[2] === 'svg') return new Response(qrSvg(matrix), { headers: { ...headers, 'Content-Type': 'image/svg+xml' } });
      const size = Math.min(600, Math.max(120, Number(url.searchParams.get('size')) || 360));
      return new Response(await qrPng(matrix, size), { headers: { ...headers, 'Content-Type': 'image/png' } });
    }
    return fail(origin, 404, 'not_found');
  } catch {
    return fail(origin, 503, 'unavailable');
  }
}

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname.startsWith('/api/sync/')) return handleSync(request, env);
    if (pathname.startsWith('/api/remote/')) return handleRemote(request, env);
    return env.ASSETS.fetch(request);
  },
};

// Validação do envio
const text = (v, max) => (typeof v === 'string' ? v.trim() : '').slice(0, max + 1);

export function normalizeLists(input) {
  if (!Array.isArray(input) || input.length === 0) return { error: 'bad_request' };
  if (input.length > LIMITS.maxLists) return { error: 'too_large' };
  const out = [];
  for (const raw of input) {
    if (!raw || typeof raw !== 'object') return { error: 'bad_request' };
    const name = text(raw.name, 80);
    if (name.length > 80) return { error: 'bad_request' };
    if (raw.type === 'm3u') {
      const url = text(raw.url, 2048);
      if (url.length > 2048 || !/^https?:\/\/\S+$/i.test(url)) return { error: 'bad_request' };
      out.push({ type: 'm3u', name, url });
    } else if (raw.type === 'xtream') {
      const server = text(raw.server, 512);
      const username = text(raw.username, 256);
      const password = typeof raw.password === 'string' ? raw.password.slice(0, 257) : '';
      if (!server || server.length > 512 || /\s/.test(server)) return { error: 'bad_request' };
      // Só http(s) ou host sem esquema: nada de file:, javascript:, ftp: etc. vindos de quem digitou o código.
      if (/^[a-z][a-z0-9+.-]*:\/\//i.test(server) && !/^https?:\/\//i.test(server)) return { error: 'bad_request' };
      if (/^(?!https?:)[a-z][a-z0-9+.-]*:(?!\d)/i.test(server)) return { error: 'bad_request' };
      if (!username || username.length > 256 || !password || password.length > 256) return { error: 'bad_request' };
      out.push({ type: 'xtream', name, server, username, password });
    } else return { error: 'bad_request' };
  }
  return { lists: out };
}

function listHost(value) {
  try {
    return new URL(/^https?:\/\//i.test(value) ? value : 'http://' + value).host.slice(0, 120);
  } catch {
    return '';
  }
}

// Resumo para a TV confirmar: nome, tipo e host, sem usuário nem senha.
export function listSummary(lists) {
  return lists.map((l) => ({ type: l.type, name: l.name, host: listHost(l.type === 'm3u' ? l.url : l.server) }));
}

// Aleatoriedade e hash
const B32 = 'abcdefghijklmnopqrstuvwxyz234567';
function randomId() {
  const b = crypto.getRandomValues(new Uint8Array(12));
  let s = '';
  for (const x of b) s += B32[x & 31];
  return s;
}
function randomCode() {
  const buf = new Uint32Array(1);
  for (;;) {
    crypto.getRandomValues(buf);
    if (buf[0] < 4294000000) return String(buf[0] % 1000000).padStart(6, '0');
  }
}
function randomToken() {
  const b = crypto.getRandomValues(new Uint8Array(32));
  let s = '';
  for (const x of b) s += String.fromCharCode(x);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
async function sha256(value) {
  const d = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value)));
  return Array.from(d, (x) => x.toString(16).padStart(2, '0')).join('');
}
async function hmacB32(secret, value, chars) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(value)));
  let s = '';
  for (let i = 0; i < chars; i++) s += B32[mac[i] & 31];
  return s;
}

// Id de sala do controle: 12 letras aleatórias + 16 de assinatura HMAC com env.SYNC_SECRET.
export async function signRoomId(secret) {
  const base = randomId();
  return base + (await hmacB32(secret, 'room:' + base, 16));
}

export async function roomIdValid(secret, id) {
  if (!secret || typeof id !== 'string' || !ROOM_ID_RE.test(id)) return false;
  return sameText(id.slice(12), await hmacB32(secret, 'room:' + id.slice(0, 12), 16));
}

function sameText(a, b) {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

// IPv6: quem tem um bloco /64 controla bilhões de endereços; o limite vale para o bloco inteiro.
export function ipBucket(ip) {
  const value = String(ip || '').toLowerCase();
  if (!value.includes(':')) return value;
  const mapped = /^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/.exec(value);
  if (mapped) return mapped[1];
  const [head, tail] = value.split('::');
  const first = head ? head.split(':') : [];
  const rest = tail === undefined ? [] : tail ? tail.split(':') : [];
  const groups = tail === undefined ? first : first.concat(Array(Math.max(0, 8 - first.length - rest.length)).fill('0'), rest);
  return groups.slice(0, 4).map((g) => g.replace(/^0+(?=.)/, '')).join(':') + '::/64';
}

export class SyncStore extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.now = () => Date.now();
    this.sql.exec(`CREATE TABLE IF NOT EXISTS sessions (id TEXT PRIMARY KEY, code TEXT NOT NULL UNIQUE, token TEXT NOT NULL, expires INTEGER NOT NULL, payload TEXT, fails INTEGER NOT NULL DEFAULT 0, polled INTEGER NOT NULL DEFAULT 0, ticket TEXT, decision TEXT)`);
    this.sql.exec(`CREATE TABLE IF NOT EXISTS hits (k TEXT PRIMARY KEY, start INTEGER NOT NULL, n INTEGER NOT NULL)`);
    // Sem índice, o purge() lê todas as linhas a cada pedido e gasta a cota de leitura do plano gratuito.
    this.sql.exec('CREATE INDEX IF NOT EXISTS sessions_expires ON sessions (expires)');
    this.sql.exec('CREATE INDEX IF NOT EXISTS hits_start ON hits (start)');
  }

  row(query, ...args) {
    const rows = this.sql.exec(query, ...args).toArray();
    return rows.length ? rows[0] : null;
  }

  purge() {
    const now = this.now();
    this.sql.exec('DELETE FROM sessions WHERE expires <= ?', now);
    this.sql.exec('DELETE FROM hits WHERE start <= ?', now - LIMITS.windowMs);
  }

  // Janela fixa por chave; retorna segundos de espera ou 0.
  blocked(key, limit) {
    const r = this.row('SELECT start, n FROM hits WHERE k = ?', key);
    if (!r || this.now() - r.start >= LIMITS.windowMs || r.n < limit) return 0;
    return Math.max(1, Math.ceil((r.start + LIMITS.windowMs - this.now()) / 1000));
  }

  count(key) {
    const now = this.now();
    const r = this.row('SELECT start FROM hits WHERE k = ?', key);
    if (!r || now - r.start >= LIMITS.windowMs) this.sql.exec('INSERT OR REPLACE INTO hits (k, start, n) VALUES (?, ?, 1)', key, now);
    else this.sql.exec('UPDATE hits SET n = n + 1 WHERE k = ?', key);
  }

  // Teto global de códigos errados, somando todos os IPs: acima dele só o id do QR é aceito.
  codesLocked() {
    return this.blocked('g:code', LIMITS.failGlobal);
  }

  async ipKey(prefix, ip) {
    return prefix + (await sha256('ip:' + ipBucket(ip))).slice(0, 24);
  }

  async create(ip, site) {
    this.purge();
    const key = await this.ipKey('c:', ip);
    const wait = this.blocked(key, LIMITS.createPerIp);
    if (wait) return { status: 429, error: 'rate_limited', retryAfter: wait };
    this.count(key);
    let id = randomId();
    while (this.row('SELECT id FROM sessions WHERE id = ?', id)) id = randomId();
    let code = randomCode();
    while (this.row('SELECT id FROM sessions WHERE code = ?', code)) code = randomCode();
    const token = randomToken();
    const expires = this.now() + LIMITS.ttlMs;
    this.sql.exec('INSERT INTO sessions (id, code, token, expires) VALUES (?, ?, ?, ?)', id, code, await sha256(token), expires);
    await this.schedule(expires);
    return {
      status: 201,
      body: { id, code, token, expiresAt: expires, ttl: LIMITS.ttlMs / 1000, pollMs: LIMITS.pollMs, qrUrl: `${site}/?s=${id}`, qrPng: `${site}/api/sync/qr/${id}.png`, qrSvg: `${site}/api/sync/qr/${id}.svg` },
    };
  }

  async schedule(at) {
    const storage = this.ctx.storage;
    if (!storage.getAlarm || !storage.setAlarm) return;
    const current = await storage.getAlarm();
    if (current === null || current > at + 1000) await storage.setAlarm(at + 1000);
  }

  async alarm() {
    this.purge();
    const next = this.row('SELECT MIN(expires) AS e FROM sessions');
    if (next && next.e) await this.ctx.storage.setAlarm(next.e + 1000);
  }

  async send(ip, body) {
    this.purge();
    const failKey = await this.ipKey('f:', ip);
    const sendKey = await this.ipKey('s:', ip);
    const wait = this.blocked(failKey, LIMITS.failPerIp) || this.blocked(sendKey, LIMITS.sendPerIp);
    if (wait) return { status: 429, error: 'rate_limited', retryAfter: wait };
    this.count(sendKey);
    const code = body && typeof body.code === 'string' ? body.code.trim() : '';
    const id = body && typeof body.id === 'string' ? body.id.trim().toLowerCase() : '';
    if (!CODE_RE.test(code) && !ID_RE.test(id)) return { status: 400, error: 'bad_request' };
    const byCode = CODE_RE.test(code);
    if (byCode) {
      const locked = this.codesLocked();
      if (locked) return { status: 429, error: 'rate_limited', retryAfter: locked };
    }
    const session = byCode ? this.row('SELECT id, payload, fails, decision FROM sessions WHERE code = ?', code) : this.row('SELECT id, payload, fails, decision FROM sessions WHERE id = ?', id);
    if (!session || session.payload !== null || session.decision !== null) {
      this.count(failKey);
      if (byCode) this.count('g:code');
      return { status: 404, error: 'not_found' };
    }
    const result = normalizeLists(body.lists);
    if (result.error) {
      if (session.fails + 1 >= LIMITS.failPerSession) this.sql.exec('DELETE FROM sessions WHERE id = ?', session.id);
      else this.sql.exec('UPDATE sessions SET fails = fails + 1 WHERE id = ?', session.id);
      return { status: result.error === 'too_large' ? 413 : 400, error: result.error };
    }
    const ticket = randomToken();
    this.sql.exec('UPDATE sessions SET payload = ?, ticket = ? WHERE id = ?', JSON.stringify(result.lists), await sha256(ticket), session.id);
    return { status: 200, body: { ok: true, id: session.id, count: result.lists.length, status: 'review', ticket } };
  }

  async owned(id, token) {
    if (!ID_RE.test(id) || !token) return null;
    const session = this.row('SELECT id, token, expires, payload, polled FROM sessions WHERE id = ?', id);
    if (!session || !sameText(session.token, await sha256(token))) return null;
    return session;
  }

  async poll(ip, id, token) {
    this.purge();
    const failKey = await this.ipKey('f:', ip);
    const wait = this.blocked(failKey, LIMITS.failPerIp);
    if (wait) return { status: 429, error: 'rate_limited', retryAfter: wait };
    const session = await this.owned(id, token);
    if (!session) {
      this.count(failKey);
      return { status: 404, error: 'not_found' };
    }
    const now = this.now();
    if (session.polled && now - session.polled < LIMITS.minPollMs) return { status: 429, error: 'rate_limited', retryAfter: 2 };
    this.sql.exec('UPDATE sessions SET polled = ? WHERE id = ?', now, id);
    if (session.payload === null) return { status: 200, body: { status: 'waiting', expiresAt: session.expires } };
    const lists = JSON.parse(session.payload);
    return { status: 200, body: { status: 'review', count: lists.length, lists: listSummary(lists), expiresAt: session.expires } };
  }

  // A TV aceita ou recusa o envio; as listas completas só saem depois do aceite.
  async decide(ip, id, token, accept) {
    this.purge();
    const failKey = await this.ipKey('f:', ip);
    const wait = this.blocked(failKey, LIMITS.failPerIp);
    if (wait) return { status: 429, error: 'rate_limited', retryAfter: wait };
    const session = await this.owned(id, token);
    if (!session || session.payload === null) {
      if (!session) this.count(failKey);
      return { status: 404, error: 'not_found' };
    }
    const decision = accept ? 'accepted' : 'declined';
    this.sql.exec("UPDATE sessions SET payload = NULL, token = '', decision = ? WHERE id = ?", decision, id);
    if (!accept) return { status: 200, body: { status: 'declined' } };
    return { status: 200, body: { status: 'ready', lists: JSON.parse(session.payload) } };
  }

  // O celular confere a resposta da TV com o ticket recebido no envio.
  // O celular que abriu o QR mostra o código para o usuário conferir com o da TV.
  async info(ip, id) {
    this.purge();
    const failKey = await this.ipKey('f:', ip);
    const wait = this.blocked(failKey, LIMITS.failPerIp);
    if (wait) return { status: 429, error: 'rate_limited', retryAfter: wait };
    const row = ID_RE.test(id) ? this.row('SELECT code, expires, payload, decision FROM sessions WHERE id = ?', id) : null;
    if (!row || row.payload || row.decision) {
      this.count(failKey);
      return { status: 404, error: 'not_found' };
    }
    return { status: 200, body: { code: row.code, expiresAt: row.expires } };
  }

  async result(ip, id, ticket) {
    this.purge();
    const failKey = await this.ipKey('f:', ip);
    const wait = this.blocked(failKey, LIMITS.failPerIp);
    if (wait) return { status: 429, error: 'rate_limited', retryAfter: wait };
    const row = ID_RE.test(id) && ticket ? this.row('SELECT ticket, decision FROM sessions WHERE id = ?', id) : null;
    if (!row || !row.ticket || !sameText(row.ticket, await sha256(ticket))) {
      this.count(failKey);
      return { status: 404, error: 'not_found' };
    }
    return { status: 200, body: { status: row.decision || 'pending' } };
  }

  async cancel(id, token) {
    this.purge();
    if (await this.owned(id, token)) this.sql.exec('DELETE FROM sessions WHERE id = ?', id);
    return { status: 200, body: { ok: true } };
  }

  // Limite por IP: o QR é desenhado com CPU pesada e o id aparece em QR codes de TVs.
  async exists(id, ip) {
    this.purge();
    if (ip) {
      const key = await this.ipKey('q:', ip);
      if (this.blocked(key, LIMITS.qrPerIp)) return 'limited';
      this.count(key);
    }
    return !!(ID_RE.test(id) && this.row('SELECT id FROM sessions WHERE id = ?', id));
  }

  remoteTable() {
    if (this.remoteReady) return;
    this.sql.exec('CREATE TABLE IF NOT EXISTS remote_codes (code TEXT PRIMARY KEY, room TEXT NOT NULL, expires INTEGER NOT NULL)');
    this.remoteReady = true;
  }

  async remoteCreate(ip, lanIp) {
    this.purge();
    this.remoteTable();
    this.sql.exec('DELETE FROM remote_codes WHERE expires <= ?', this.now());
    if (!this.env || !this.env.SYNC_SECRET) return { status: 503, error: 'unavailable' };
    const key = await this.ipKey('r:', ip);
    const wait = this.blocked(key, LIMITS.createPerIp);
    if (wait) return { status: 429, error: 'rate_limited', retryAfter: wait };
    this.count(key);
    const id = await signRoomId(this.env.SYNC_SECRET);
    let code = randomCode();
    while (this.row('SELECT room FROM remote_codes WHERE code = ?', code)) code = randomCode();
    const token = randomToken();
    const expires = this.now() + LIMITS.ttlMs;
    this.sql.exec('INSERT INTO remote_codes (code, room, expires) VALUES (?, ?, ?)', code, id, expires);
    await room(this.env, id).init(await sha256(token), expires, validLanIp(lanIp));
    await this.schedule(expires);
    return { status: 201, body: { id, code, token, expiresAt: expires, ttl: LIMITS.ttlMs / 1000, pollWaitMs: REMOTE.pollWaitMs } };
  }

  async remotePair(ip, body) {
    this.purge();
    this.remoteTable();
    this.sql.exec('DELETE FROM remote_codes WHERE expires <= ?', this.now());
    const failKey = await this.ipKey('f:', ip);
    const wait = this.blocked(failKey, LIMITS.failPerIp);
    if (wait) return { status: 429, error: 'rate_limited', retryAfter: wait };
    const code = body && typeof body.code === 'string' ? body.code.trim() : '';
    if (!CODE_RE.test(code)) return { status: 400, error: 'bad_request' };
    const locked = this.codesLocked();
    if (locked) return { status: 429, error: 'rate_limited', retryAfter: locked };
    const found = this.row('SELECT room FROM remote_codes WHERE code = ?', code);
    if (!found) {
      this.count(failKey);
      this.count('g:code');
      return { status: 404, error: 'not_found' };
    }
    this.sql.exec('DELETE FROM remote_codes WHERE code = ?', code);
    const token = randomToken();
    const paired = await room(this.env, found.room).pair(await sha256(token));
    if (!paired) return { status: 404, error: 'not_found' };
    return { status: 200, body: { id: found.room, token, status: 'pending' } };
  }
}

// Controle remoto pelo celular (docs/REMOTE.md)
export const REMOTE = {
  pollWaitMs: 20000,
  sessionMs: 43200000,
  messageBytes: 1024,
  textChars: 256,
  ratePerSec: 20,
  burst: 40,
  queueMax: 64,
  authWaitMs: 5000,
  pendingSockets: 8,
};
const KEYS = new Set(['up', 'down', 'left', 'right', 'ok', 'back', 'home', 'play', 'rev', 'fwd', 'replay', 'info', 'backspace', 'search', 'enter']);

function validLanIp(value) {
  if (typeof value !== 'string') return '';
  const m = value.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (!m || m.slice(1).some((n) => Number(n) > 255)) return '';
  const [a, b] = [Number(m[1]), Number(m[2])];
  const lan = a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168);
  return lan ? value : '';
}

function room(env, id) {
  return env.ROOM.get(env.ROOM.idFromName(id));
}

// Valida uma mensagem do celular; devolve o evento limpo ou null.
export function remoteEvent(raw) {
  if (!raw || typeof raw !== 'object') return null;
  if (raw.t === 'key' && typeof raw.k === 'string' && KEYS.has(raw.k)) return { t: 'key', k: raw.k };
  if (raw.t === 'text' && typeof raw.v === 'string' && raw.v.length <= REMOTE.textChars) return { t: 'text', v: raw.v };
  return null;
}

function tvEvent(raw) {
  if (!raw || typeof raw !== 'object') return null;
  if (raw.t === 'focus') {
    const value = typeof raw.value === 'string' ? raw.value.slice(0, REMOTE.textChars) : '';
    const label = typeof raw.label === 'string' ? raw.label.slice(0, 60) : '';
    return { t: 'focus', text: raw.text === true, value, label, secure: raw.secure === true };
  }
  return null;
}

export async function handleRemote(request, env) {
  const url = new URL(request.url);
  const origin = request.headers.get('Origin');
  if (!originAllowed(origin)) return fail(null, 403, 'forbidden_origin');
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders(origin) });
  const ip = request.headers.get('CF-Connecting-IP') || '0.0.0.0';
  const path = url.pathname;
  const id = url.searchParams.get('id') || '';
  const readJson = async () => {
    const text = await readCapped(request, REMOTE.messageBytes * 4);
    if (text === null) return { error: 'too_large' };
    try {
      return { body: text ? JSON.parse(text) : {} };
    } catch {
      return { error: 'bad_request' };
    }
  };
  try {
    if (path === '/api/remote/session' && request.method === 'POST') {
      const r = await readJson();
      if (r.error) return fail(origin, r.error === 'too_large' ? 413 : 400, r.error);
      return outcome(origin, await store(env).remoteCreate(ip, r.body && r.body.lanIp));
    }
    if (path === '/api/remote/pair') {
      if (request.method !== 'POST') return fail(origin, 405, 'method_not_allowed');
      const r = await readJson();
      if (r.error) return fail(origin, r.error === 'too_large' ? 413 : 400, r.error);
      return outcome(origin, await store(env).remotePair(ip, r.body));
    }
    if (!(await roomIdValid(env.SYNC_SECRET, id))) return fail(origin, 404, 'not_found');
    const target = room(env, id);
    if (path === '/api/remote/status') {
      if (request.method !== 'GET') return fail(origin, 405, 'method_not_allowed');
      return outcome(origin, await target.status(bearer(request)));
    }
    if (path === '/api/remote/decide') {
      if (request.method !== 'POST') return fail(origin, 405, 'method_not_allowed');
      const r = await readJson();
      if (r.error) return fail(origin, r.error === 'too_large' ? 413 : 400, r.error);
      const flag = url.searchParams.get('allow');
      const allow = flag !== null ? flag === '1' || flag === 'true' : !!(r.body && r.body.allow === true);
      return outcome(origin, await target.decide(bearer(request), allow));
    }
    if (path === '/api/remote/ws') {
      if (request.method !== 'GET' || (request.headers.get('Upgrade') || '').toLowerCase() !== 'websocket') return fail(origin, 426, 'bad_request', { Upgrade: 'websocket' });
      return target.fetch(request);
    }
    if (path === '/api/remote/session' && request.method === 'DELETE') return outcome(origin, await target.end(bearer(request)));
    if (path === '/api/remote/poll') {
      if (request.method !== 'GET') return fail(origin, 405, 'method_not_allowed');
      return outcome(origin, await target.poll(bearer(request), Number(url.searchParams.get('since')) || 0));
    }
    if (path === '/api/remote/state' || path === '/api/remote/send') {
      if (request.method !== 'POST') return fail(origin, 405, 'method_not_allowed');
      const r = await readJson();
      if (r.error) return fail(origin, r.error === 'too_large' ? 413 : 400, r.error);
      const call = path === '/api/remote/state' ? target.state(bearer(request), r.body) : target.send(bearer(request), r.body);
      return outcome(origin, await call);
    }
    return fail(origin, 404, 'not_found');
  } catch {
    return fail(origin, 503, 'unavailable');
  }
}

export class RemoteRoom extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.now = () => Date.now();
    this.pollWaitMs = REMOTE.pollWaitMs;
    this.authWaitMs = REMOTE.authWaitMs;
    this.queue = [];
    this.seq = 0;
    this.waiters = [];
    this.buckets = new Map();
    this.sql.exec('CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT)');
    try {
      ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('{"t":"ping"}', '{"t":"pong"}'));
    } catch {
      // sem suporte no ambiente de teste
    }
  }

  get(k) {
    const rows = this.sql.exec('SELECT v FROM meta WHERE k = ?', k).toArray();
    return rows.length ? rows[0].v : null;
  }

  put(k, v) {
    if (v === null) this.sql.exec('DELETE FROM meta WHERE k = ?', k);
    else this.sql.exec('INSERT OR REPLACE INTO meta (k, v) VALUES (?, ?)', k, String(v));
  }

  live() {
    const tv = this.get('tv');
    if (!tv) return false;
    if (Number(this.get('expires')) > this.now()) return true;
    this.wipe('expired');
    return false;
  }

  approved() {
    return this.get('approved') === '1';
  }

  async init(tvHash, expires, lanIp) {
    this.put('tv', tvHash);
    this.put('expires', expires);
    this.put('lan', lanIp || '');
    await this.ctx.storage.setAlarm(expires);
    return true;
  }

  // O celular entra pendente: nada chega à TV até ela permitir.
  async pair(phoneHash) {
    if (!this.live()) return null;
    const old = this.get('phone');
    if (old) this.closeRole('phone', 4001, 'replaced');
    this.put('phone', phoneHash);
    this.put('approved', '0');
    this.toTv({ t: 'request' });
    return { status: 'pending' };
  }

  async role(token) {
    if (!token || !this.live()) return null;
    const hash = await sha256(token);
    if (sameText(hash, this.get('tv') || '')) return 'tv';
    const phone = this.get('phone');
    if (phone && sameText(hash, phone)) return 'phone';
    return null;
  }

  roleOf(ws) {
    try {
      const a = ws.deserializeAttachment();
      return a && a.role ? a.role : '';
    } catch {
      return '';
    }
  }

  sockets(tag) {
    try {
      return this.ctx.getWebSockets().filter((ws) => this.roleOf(ws) === tag);
    } catch {
      return [];
    }
  }

  sendTo(tag, msg) {
    const data = JSON.stringify(msg);
    for (const ws of this.sockets(tag)) {
      try {
        ws.send(data);
      } catch {
        // socket fechado
      }
    }
  }

  closeRole(tag, code, reason) {
    for (const ws of this.sockets(tag)) {
      try {
        ws.send(JSON.stringify({ t: 'disconnected', reason }));
        ws.close(code, reason);
      } catch {
        // socket fechado
      }
    }
  }

  toTv(msg) {
    this.sendTo('tv', msg);
    this.seq += 1;
    this.queue.push({ seq: this.seq, ...msg });
    if (this.queue.length > REMOTE.queueMax) this.queue.splice(0, this.queue.length - REMOTE.queueMax);
    const waiters = this.waiters;
    this.waiters = [];
    for (const w of waiters) w();
  }

  allow(key) {
    const now = this.now();
    const b = this.buckets.get(key) || { tokens: REMOTE.burst, at: now };
    b.tokens = Math.min(REMOTE.burst, b.tokens + ((now - b.at) / 1000) * REMOTE.ratePerSec);
    b.at = now;
    this.buckets.set(key, b);
    if (b.tokens < 1) return false;
    b.tokens -= 1;
    return true;
  }

  fromPhone(raw) {
    if (!this.approved()) return 'not_approved';
    if (!this.allow('phone')) return 'rate_limited';
    const list = raw && Array.isArray(raw.events) ? raw.events.slice(0, 20) : [raw];
    let delivered = 0;
    for (const item of list) {
      const ev = remoteEvent(item);
      // O primeiro evento já pagou uma ficha; cada evento extra do lote paga a sua.
      if (ev && delivered > 0 && !this.allow('phone')) break;
      if (ev) {
        this.toTv(ev);
        delivered += 1;
      }
    }
    return delivered ? '' : 'bad_request';
  }

  fromTv(raw) {
    if (raw && raw.t === 'bye') {
      this.wipe('tv_ended');
      return '';
    }
    if (raw && (raw.t === 'allow' || raw.t === 'deny')) return this.answer(raw.t === 'allow');
    if (!this.allow('tv')) return 'rate_limited';
    const ev = tvEvent(raw);
    if (!ev) return 'bad_request';
    this.focus = JSON.stringify(ev);
    if (this.approved()) this.sendTo('phone', ev);
    return '';
  }

  // Resposta da TV ao pedido do celular. Recusar avisa o celular e encerra a sessão.
  answer(allow) {
    if (!this.get('phone') || this.approved()) return 'bad_request';
    if (!allow) {
      this.wipe('denied');
      return '';
    }
    this.put('approved', '1');
    const expires = this.now() + REMOTE.sessionMs;
    this.put('expires', expires);
    this.ctx.storage.setAlarm(expires);
    this.sendTo('phone', { t: 'approved', lanIp: this.get('lan') || null });
    if (this.focus) this.sendTo('phone', JSON.parse(this.focus));
    this.toTv({ t: 'connected' });
    return '';
  }

  wipe(reason) {
    this.closeRole('phone', 4000, reason);
    this.closeRole('tv', 4000, reason);
    this.sql.exec('DELETE FROM meta');
    this.focus = null;
    this.queue = [{ seq: this.seq + 1, t: 'disconnected', reason }];
    this.seq += 1;
    const waiters = this.waiters;
    this.waiters = [];
    for (const w of waiters) w();
  }

  // O token não vai na URL: o primeiro frame precisa ser {t:"auth",token} em até 5 s.
  async fetch() {
    if (!this.live()) return new Response(JSON.stringify({ error: 'not_found', message: MESSAGES.not_found }), { status: 404, headers: { 'Content-Type': 'application/json; charset=utf-8' } });
    if (this.sockets('').length >= REMOTE.pendingSockets) return new Response(JSON.stringify({ error: 'rate_limited', message: MESSAGES.rate_limited }), { status: 429, headers: { 'Content-Type': 'application/json; charset=utf-8' } });
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ role: '' });
    setTimeout(() => {
      if (!this.roleOf(server)) {
        try {
          server.close(4003, 'unauthorized');
        } catch {
          // socket fechado
        }
      }
    }, this.authWaitMs);
    return this.upgrade(client);
  }

  upgrade(client) {
    return new Response(null, { status: 101, webSocket: client });
  }

  async authenticate(ws, raw) {
    const who = raw && raw.t === 'auth' && typeof raw.token === 'string' ? await this.role(raw.token) : null;
    if (!who) {
      try {
        ws.send(JSON.stringify({ t: 'error', error: 'not_found' }));
        ws.close(4003, 'unauthorized');
      } catch {
        // socket fechado
      }
      return;
    }
    if (who === 'phone') this.closeRole('phone', 4001, 'replaced');
    ws.serializeAttachment({ role: who });
    const ok = this.approved();
    ws.send(JSON.stringify({ t: 'hello', role: who, phone: !!this.get('phone'), approved: ok }));
    if (who === 'phone' && ok) {
      ws.send(JSON.stringify({ t: 'approved', lanIp: this.get('lan') || null }));
      this.toTv({ t: 'connected' });
      if (this.focus) ws.send(this.focus);
    }
    if (who === 'tv' && this.get('phone') && !ok) ws.send(JSON.stringify({ t: 'request' }));
  }

  async webSocketMessage(ws, message) {
    const who = this.roleOf(ws);
    if (typeof message !== 'string' || message.length > REMOTE.messageBytes) {
      ws.send(JSON.stringify({ t: 'error', error: 'too_large' }));
      return;
    }
    let raw;
    try {
      raw = JSON.parse(message);
    } catch {
      ws.send(JSON.stringify({ t: 'error', error: 'bad_request' }));
      return;
    }
    if (!this.get('tv')) {
      ws.close(4000, 'expired');
      return;
    }
    if (!who) {
      await this.authenticate(ws, raw);
      return;
    }
    const error = who === 'tv' ? this.fromTv(raw) : this.fromPhone(raw);
    if (error) ws.send(JSON.stringify({ t: 'error', error }));
  }

  async webSocketClose(ws) {
    if (this.roleOf(ws) === 'phone' && this.get('tv') && this.approved()) {
      const others = this.sockets('phone').filter((s) => s !== ws);
      if (!others.length) this.toTv({ t: 'disconnected', reason: 'phone_left' });
    }
  }

  async webSocketError(ws) {
    await this.webSocketClose(ws);
  }

  async poll(token, since) {
    if ((await this.role(token)) !== 'tv') return { status: 404, error: 'not_found' };
    if (since > this.seq) since = 0;
    const pending = () => this.queue.filter((e) => e.seq > since);
    if (!pending().length) {
      await new Promise((resolve) => {
        const timer = setTimeout(() => {
          this.waiters = this.waiters.filter((w) => w !== done);
          resolve();
        }, this.pollWaitMs);
        const done = () => {
          clearTimeout(timer);
          resolve();
        };
        this.waiters.push(done);
      });
    }
    const events = pending().map(({ seq, ...e }) => ({ seq, ...e }));
    if (!this.get('tv')) return { status: 200, body: { seq: this.seq, events, phone: false, ended: true } };
    return { status: 200, body: { seq: this.seq, events, phone: !!this.get('phone') && this.approved() } };
  }

  async state(token, body) {
    if ((await this.role(token)) !== 'tv') return { status: 404, error: 'not_found' };
    const error = this.fromTv(body);
    if (error) return { status: error === 'rate_limited' ? 429 : 400, error, retryAfter: 1 };
    return { status: 200, body: { ok: true } };
  }

  async decide(token, allow) {
    if ((await this.role(token)) !== 'tv') return { status: 404, error: 'not_found' };
    const error = this.answer(allow);
    if (error) return { status: 400, error };
    return { status: 200, body: { ok: true, status: allow ? 'approved' : 'denied' } };
  }

  async status(token) {
    if ((await this.role(token)) !== 'phone') return { status: 404, error: 'not_found' };
    const ok = this.approved();
    return { status: 200, body: { status: ok ? 'approved' : 'pending', lanIp: ok ? this.get('lan') || null : null } };
  }

  async send(token, body) {
    if ((await this.role(token)) !== 'phone') return { status: 404, error: 'not_found' };
    const error = this.fromPhone(body);
    if (error) return { status: error === 'rate_limited' ? 429 : error === 'not_approved' ? 403 : 400, error, retryAfter: 1 };
    return { status: 200, body: { ok: true } };
  }

  async end(token) {
    const who = await this.role(token);
    if (who === 'tv') this.wipe('tv_ended');
    else if (who === 'phone') {
      this.put('phone', null);
      this.put('approved', null);
      this.closeRole('phone', 4000, 'phone_ended');
      this.toTv({ t: 'disconnected', reason: 'phone_ended' });
    }
    return { status: 200, body: { ok: true } };
  }

  async alarm() {
    if (this.get('tv') && Number(this.get('expires')) <= this.now()) this.wipe('expired');
  }
}

// QR code (modo byte, ECC M, versões 1 a 10)
const ECC_M = [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26];
const BLOCKS_M = [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5];

function gfMul(x, y) {
  let z = 0;
  for (let i = 7; i >= 0; i--) {
    z = (z << 1) ^ ((z >>> 7) * 0x11d);
    z ^= ((y >>> i) & 1) * x;
  }
  return z & 0xff;
}
function rsDivisor(degree) {
  const r = new Array(degree).fill(0);
  r[degree - 1] = 1;
  let root = 1;
  for (let i = 0; i < degree; i++) {
    for (let j = 0; j < degree; j++) {
      r[j] = gfMul(r[j], root);
      if (j + 1 < degree) r[j] ^= r[j + 1];
    }
    root = gfMul(root, 2);
  }
  return r;
}
function rsRemainder(data, divisor) {
  const r = new Array(divisor.length).fill(0);
  for (const b of data) {
    const f = b ^ r.shift();
    r.push(0);
    for (let i = 0; i < divisor.length; i++) r[i] ^= gfMul(divisor[i], f);
  }
  return r;
}
function rawModules(v) {
  let r = (16 * v + 128) * v + 64;
  if (v >= 2) {
    const n = Math.floor(v / 7) + 2;
    r -= (25 * n - 10) * n - 55;
    if (v >= 7) r -= 36;
  }
  return r;
}
function alignPositions(v) {
  if (v === 1) return [];
  const n = Math.floor(v / 7) + 2;
  const step = Math.floor((v * 8 + n * 3 + 5) / (n * 4 - 4)) * 2;
  const out = [6];
  for (let p = v * 4 + 10; out.length < n; p -= step) out.splice(1, 0, p);
  return out;
}
const dataCodewords = (v) => Math.floor(rawModules(v) / 8) - ECC_M[v] * BLOCKS_M[v];

export function qrMatrix(value) {
  const bytes = new TextEncoder().encode(value);
  let v = 1;
  while (v <= 10 && 4 + (v < 10 ? 8 : 16) + bytes.length * 8 > dataCodewords(v) * 8) v++;
  if (v > 10) throw new Error('qr: texto longo');
  const bits = [];
  const put = (val, len) => {
    for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1);
  };
  put(4, 4);
  put(bytes.length, v < 10 ? 8 : 16);
  for (const b of bytes) put(b, 8);
  const capacity = dataCodewords(v) * 8;
  put(0, Math.min(4, capacity - bits.length));
  put(0, (8 - (bits.length % 8)) % 8);
  for (let pad = 0xec; bits.length < capacity; pad ^= 0xec ^ 0x11) put(pad, 8);
  const data = [];
  for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(''), 2));

  const numBlocks = BLOCKS_M[v];
  const eccLen = ECC_M[v];
  const raw = Math.floor(rawModules(v) / 8);
  const numShort = numBlocks - (raw % numBlocks);
  const shortLen = Math.floor(raw / numBlocks);
  const divisor = rsDivisor(eccLen);
  const blocks = [];
  for (let i = 0, k = 0; i < numBlocks; i++) {
    const dat = data.slice(k, k + shortLen - eccLen + (i < numShort ? 0 : 1));
    k += dat.length;
    const ecc = rsRemainder(dat, divisor);
    if (i < numShort) dat.push(0);
    blocks.push(dat.concat(ecc));
  }
  const codewords = [];
  for (let i = 0; i < blocks[0].length; i++) {
    blocks.forEach((b, j) => {
      if (i !== shortLen - eccLen || j >= numShort) codewords.push(b[i]);
    });
  }

  const size = v * 4 + 17;
  const mod = Array.from({ length: size }, () => new Array(size).fill(false));
  const fn = Array.from({ length: size }, () => new Array(size).fill(false));
  const set = (x, y, dark) => {
    mod[y][x] = dark;
    fn[y][x] = true;
  };
  for (let i = 0; i < size; i++) {
    set(6, i, i % 2 === 0);
    set(i, 6, i % 2 === 0);
  }
  for (const [cx, cy] of [[3, 3], [size - 4, 3], [3, size - 4]]) {
    for (let dy = -4; dy <= 4; dy++)
      for (let dx = -4; dx <= 4; dx++) {
        const x = cx + dx;
        const y = cy + dy;
        if (x < 0 || y < 0 || x >= size || y >= size) continue;
        const d = Math.max(Math.abs(dx), Math.abs(dy));
        set(x, y, d !== 2 && d !== 4);
      }
  }
  const al = alignPositions(v);
  for (let i = 0; i < al.length; i++)
    for (let j = 0; j < al.length; j++) {
      if ((i === 0 && j === 0) || (i === 0 && j === al.length - 1) || (i === al.length - 1 && j === 0)) continue;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(al[i] + dx, al[j] + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
    }
  const drawFormat = (mask) => {
    const d = (0 << 3) | mask;
    let rem = d;
    for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
    const b = ((d << 10) | rem) ^ 0x5412;
    const bit = (i) => ((b >>> i) & 1) === 1;
    for (let i = 0; i <= 5; i++) set(8, i, bit(i));
    set(8, 7, bit(6));
    set(8, 8, bit(7));
    set(7, 8, bit(8));
    for (let i = 9; i < 15; i++) set(14 - i, 8, bit(i));
    for (let i = 0; i < 8; i++) set(size - 1 - i, 8, bit(i));
    for (let i = 8; i < 15; i++) set(8, size - 15 + i, bit(i));
    set(8, size - 8, true);
  };
  drawFormat(0);
  if (v >= 7) {
    let rem = v;
    for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
    const b = (v << 12) | rem;
    for (let i = 0; i < 18; i++) {
      const dark = ((b >>> i) & 1) === 1;
      const a = size - 11 + (i % 3);
      const c = Math.floor(i / 3);
      set(a, c, dark);
      set(c, a, dark);
    }
  }
  let i = 0;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < size; vert++)
      for (let j = 0; j < 2; j++) {
        const x = right - j;
        const y = ((right + 1) & 2) === 0 ? size - 1 - vert : vert;
        if (!fn[y][x] && i < codewords.length * 8) {
          mod[y][x] = ((codewords[i >>> 3] >>> (7 - (i & 7))) & 1) === 1;
          i++;
        }
      }
  }
  const masks = [
    (x, y) => (x + y) % 2 === 0,
    (x, y) => y % 2 === 0,
    (x) => x % 3 === 0,
    (x, y) => (x + y) % 3 === 0,
    (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0,
    (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
    (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
    (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
  ];
  const applyMask = (m) => {
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (!fn[y][x] && masks[m](x, y)) mod[y][x] = !mod[y][x];
  };
  let best = 0;
  let bestScore = Infinity;
  for (let m = 0; m < 8; m++) {
    applyMask(m);
    drawFormat(m);
    const s = penalty(mod);
    if (s < bestScore) {
      bestScore = s;
      best = m;
    }
    applyMask(m);
  }
  applyMask(best);
  drawFormat(best);
  return mod;
}

function penalty(mod) {
  const n = mod.length;
  let score = 0;
  let dark = 0;
  const line = (get) => {
    let run = 1;
    for (let i = 1; i <= n; i++) {
      if (i < n && get(i) === get(i - 1)) run++;
      else {
        if (run >= 5) score += run - 2;
        run = 1;
      }
    }
    for (let i = 0; i + 7 <= n; i++) {
      const p = [1, 0, 1, 1, 1, 0, 1].every((b, k) => get(i + k) === !!b);
      if (!p) continue;
      const before = i >= 4 && [1, 2, 3, 4].every((k) => !get(i - k));
      const after = i + 11 <= n && [7, 8, 9, 10].every((k) => !get(i + k));
      if (before || after) score += 40;
    }
  };
  for (let y = 0; y < n; y++) {
    line((x) => mod[y][x]);
    line((x) => mod[x][y]);
    for (let x = 0; x < n; x++) {
      if (mod[y][x]) dark++;
      if (x + 1 < n && y + 1 < n) {
        const c = mod[y][x];
        if (c === mod[y][x + 1] && c === mod[y + 1][x] && c === mod[y + 1][x + 1]) score += 3;
      }
    }
  }
  score += Math.floor(Math.abs(dark * 20 - n * n * 10) / (n * n)) * 10;
  return score;
}

export function qrSvg(mod) {
  const n = mod.length + 8;
  let d = '';
  mod.forEach((row, y) => row.forEach((on, x) => {
    if (on) d += `M${x + 4} ${y + 4}h1v1h-1z`;
  }));
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n} ${n}" shape-rendering="crispEdges"><rect width="${n}" height="${n}" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
}

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(bytes) {
  let c = 0xffffffff;
  for (const b of bytes) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const out = new Uint8Array(12 + data.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  view.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)));
  return out;
}
async function deflate(data) {
  const stream = new Blob([data]).stream().pipeThrough(new CompressionStream('deflate'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

export async function qrPng(mod, size) {
  const n = mod.length + 8;
  const scale = Math.max(1, Math.floor(size / n));
  const w = n * scale;
  const raw = new Uint8Array((w + 1) * w);
  for (let y = 0; y < w; y++) {
    const my = Math.floor(y / scale) - 4;
    raw[y * (w + 1)] = 0;
    for (let x = 0; x < w; x++) {
      const mx = Math.floor(x / scale) - 4;
      const on = my >= 0 && mx >= 0 && my < mod.length && mx < mod.length && mod[my][mx];
      raw[y * (w + 1) + 1 + x] = on ? 0 : 255;
    }
  }
  const ihdr = new Uint8Array(13);
  const v = new DataView(ihdr.buffer);
  v.setUint32(0, w);
  v.setUint32(4, w);
  ihdr.set([8, 0, 0, 0, 0], 8);
  const parts = [new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', await deflate(raw)), chunk('IEND', new Uint8Array(0))];
  const total = parts.reduce((a, p) => a + p.length, 0);
  const png = new Uint8Array(total);
  let at = 0;
  for (const p of parts) {
    png.set(p, at);
    at += p.length;
  }
  return png;
}
