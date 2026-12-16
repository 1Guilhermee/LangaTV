const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');

function loadSyncEnv(opts = {}) {
  const timers = new Set();
  let nextId = 1;
  const statusEl = { textContent: '', innerHTML: '', className: '', scrollIntoView() {} };
  const camBox = { hidden: true };
  const video = {
    srcObject: null,
    readyState: 4,
    videoWidth: 320,
    videoHeight: 240,
    play: opts.play || (() => Promise.resolve())
  };
  const sandbox = {
    window: {},
    document: {
      createElement: (tag) => {
        if (tag === 'canvas') {
          return { width: 0, height: 0, getContext: () => ({ drawImage() {}, getImageData: () => ({ data: new Uint8ClampedArray(4) }) }) };
        }
        return { setAttribute() {}, appendChild() {}, style: {} };
      },
      head: { appendChild() {} },
      getElementById: () => null,
      addEventListener() {}
    },
    navigator: {
      mediaDevices: {
        getUserMedia: opts.getUserMedia
      }
    },
    location: { origin: 'https://example.com', href: 'https://example.com/' },
    URL,
    setInterval(fn) { const id = nextId++; timers.add(id); return id; },
    clearInterval(id) { timers.delete(id); },
    setTimeout,
    clearTimeout,
    Promise,
    console
  };
  sandbox.window = sandbox;
  sandbox.BarcodeDetector = function () { this.detect = async () => []; };
  const code = fs.readFileSync(path.join(root, 'public', 'tv-sync.js'), 'utf8');
  vm.runInNewContext(code, sandbox);
  return { sandbox, statusEl, camBox, video, timers };
}

function makeStream() {
  const track = { readyState: 'live', stop() { this.readyState = 'ended'; } };
  return { track, stream: { getTracks: () => [track] } };
}

test('createQrScanner: (a) stop durante getUserMedia pendente para trilhas ao resolver', async () => {
  let resolveGum;
  const created = makeStream();
  const env = loadSyncEnv({
    getUserMedia: () => new Promise((r) => { resolveGum = r; })
  });
  const scanner = env.sandbox.LangaSync.createQrScanner({
    camBox: env.camBox, video: env.video, statusEl: env.statusEl
  });
  const p = scanner.toggle();
  scanner.stop();
  resolveGum(created.stream);
  await p;
  assert.equal(created.track.readyState, 'ended');
  assert.equal(env.camBox.hidden, true);
  assert.equal(env.timers.size, 0);
});

test('createQrScanner: (b) toque duplo ignora segundo getUserMedia e não vaza trilha', async () => {
  let gumCalls = 0;
  let resolveGum;
  const created = makeStream();
  const env = loadSyncEnv({
    getUserMedia: () => {
      gumCalls++;
      return new Promise((r) => { resolveGum = r; });
    }
  });
  const scanner = env.sandbox.LangaSync.createQrScanner({
    camBox: env.camBox, video: env.video, statusEl: env.statusEl
  });
  const p1 = scanner.toggle();
  const p2 = scanner.toggle();
  resolveGum(created.stream);
  await Promise.all([p1, p2]);
  assert.equal(gumCalls, 1);
  scanner.stop();
  assert.equal(created.track.readyState, 'ended');
  assert.equal(env.timers.size, 0);
});

test('createQrScanner: (c) stop durante video.play não deixa timer vivo nem reabre camBox', async () => {
  let resolvePlay;
  const created = makeStream();
  const env = loadSyncEnv({
    getUserMedia: async () => created.stream,
    play: () => new Promise((r) => { resolvePlay = r; })
  });
  const scanner = env.sandbox.LangaSync.createQrScanner({
    camBox: env.camBox, video: env.video, statusEl: env.statusEl
  });
  const p = scanner.toggle();
  await new Promise((r) => setTimeout(r, 10));
  scanner.stop();
  resolvePlay();
  await p;
  assert.equal(created.track.readyState, 'ended');
  assert.equal(env.camBox.hidden, true);
  assert.equal(env.timers.size, 0);
});

test('createQrScanner: mensagens distintas para NotAllowedError, NotFoundError e NotReadableError', async () => {
  for (const [errName, expectedPart] of [
    ['NotAllowedError', 'permissão'],
    ['NotFoundError', 'Nenhuma câmera'],
    ['NotReadableError', 'em uso']
  ]) {
    const env = loadSyncEnv({
      getUserMedia: async () => { const e = new Error('fail'); e.name = errName; throw e; }
    });
    const scanner = env.sandbox.LangaSync.createQrScanner({
      camBox: env.camBox, video: env.video, statusEl: env.statusEl
    });
    await scanner.toggle();
    assert.ok(env.statusEl.textContent.includes(expectedPart), `${errName}: ${env.statusEl.textContent}`);
  }
});

test('extractRemoteCode: aceita mesma origem e 6 dígitos puros; recusa outro domínio e QR de sync', () => {
  const sandbox = {
    window: {},
    LANGA_SYNC_API: 'https://example.com',
    location: { origin: 'https://example.com', href: 'https://example.com/', search: '', hash: '' },
    document: { addEventListener() {}, getElementById: () => null },
    navigator: {},
    URL,
    setTimeout,
    clearTimeout,
    console
  };
  sandbox.window = sandbox;
  const code = fs.readFileSync(path.join(root, 'public', 'tv-remote.js'), 'utf8');
  vm.runInNewContext(code, sandbox);
  const extract = sandbox.LangaRemote.extractRemoteCode;

  assert.equal(extract('https://example.com/?remote=123456'), '123456');
  assert.equal(extract('123456'), '123456');
  assert.equal(extract('123 456'), '123456');
  assert.equal(extract('123-456'), '123456');

  assert.equal(extract('https://outro.example.net/?remote=123456'), '');
  assert.equal(extract('https://example.com/?sync=123456'), '');
  assert.equal(extract('langa-sync:123456'), '');
  assert.equal(extract('pedido #123456'), '');
});

test('Continuar assistindo TV: D-pad chega ao ✕ (data-cw-remove) e abre Remover; Enter no card abre player', () => {
  const createRemote = require(path.join(root, 'samsung', 'remote.js'));
  let activeEl = null;
  let removed = false;
  let played = false;

  function makeEl(tag, rect, attrs = {}) {
    const el = {
      tagName: tag.toUpperCase(),
      disabled: false,
      dataset: attrs.dataset || {},
      attrs: attrs.attrs || {},
      getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; },
      getClientRects: () => [rect],
      getBoundingClientRect: () => rect,
      closest: () => null,
      focus() { activeEl = this; },
      click() { if (this.onclick) this.onclick({ stopPropagation() {} }); }
    };
    return el;
  }

  const searchBtn = makeEl('button', { left: 1600, top: 40, width: 120, height: 48, right: 1720, bottom: 88 });
  const cardBtn = makeEl('button', { left: 260, top: 420, width: 280, height: 180, right: 540, bottom: 600 }, { dataset: { cwHold: '1' } });
  cardBtn.onclick = () => { played = true; };
  const rmBtn = makeEl('span', { left: 504, top: 428, width: 28, height: 28, right: 532, bottom: 456 }, { attrs: { 'data-cw-remove': '1', role: 'button', tabindex: '0' } });
  rmBtn.onclick = () => { removed = true; };

  const allNodes = [searchBtn, cardBtn, rmBtn];
  const doc = {
    get activeElement() { return activeEl; },
    body: {},
    documentElement: {},
    defaultView: { innerWidth: 1920, innerHeight: 1080, getComputedStyle: () => ({ visibility: 'visible' }) }
  };
  const scope = {
    contains: (el) => allNodes.includes(el),
    querySelectorAll: (sel) => sel.includes('[data-cw-remove]') ? allNodes : [searchBtn, cardBtn]
  };
  const remote = createRemote({ document: doc, scope: () => scope, playing: () => false, back() {}, toggle() {}, seek() {}, favorite() {} });

  // 1) Down from Buscar lands on card (not ✕)
  activeEl = searchBtn;
  remote.handle({ keyCode: 40, preventDefault() {} });
  assert.equal(activeEl, cardBtn);

  // 2) Enter sintético no card abre player
  remote.handle({ keyCode: 13, _synthetic: true, preventDefault() {} });
  assert.equal(played, true);

  // 3) ArrowRight do card chega no ✕ e Enter abre Remover
  remote.handle({ keyCode: 39, preventDefault() {} });
  assert.equal(activeEl, rmBtn);
  remote.handle({ keyCode: 13, _synthetic: true, preventDefault() {} });
  assert.equal(removed, true);
});
