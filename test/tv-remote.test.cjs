const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');

test('Controle pelo celular: injeta teclas no caminho do remote.js, atualiza campo de texto e gera ícone remote', () => {
  const events = [];
  const inputEl = {
    tagName: 'INPUT',
    type: 'text',
    value: '',
    dispatchEvent(ev) { events.push(ev.type + ':' + (ev.key || this.value)); }
  };
  const win = {
    document: {
      activeElement: inputEl,
      body: { classList: { contains: () => false }, appendChild() {} },
      readyState: 'complete',
      getElementById: () => null,
      addEventListener() {}
    },
    Event: class { constructor(t) { this.type = t; } },
    KeyboardEvent: class { constructor(t, o) { this.type = t; this.key = o.key; this.keyCode = o.keyCode; } },
    setTimeout: () => 0
  };
  win.window = win;
  const ctx = vm.createContext(win);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'public', 'cinema-icons.js'), 'utf8'), ctx);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'public', 'tv-remote.js'), 'utf8'), ctx);

  assert.ok(win.langaNavIcon('remote', true).includes('<svg'), 'ícone remote deve renderizar SVG');
  assert.equal(win.LangaRemote.injectKey('down'), true);
  assert.equal(win.LangaRemote.injectKey('ok'), true);
  assert.equal(win.LangaRemote.applyText('matrix'), true);
  assert.equal(inputEl.value, 'matrix');
  assert.equal(win.LangaRemote.injectKey('backspace'), true);
  assert.equal(inputEl.value, 'matri');
  assert.ok(events.includes('keydown:ArrowDown'));
  assert.ok(events.includes('keydown:Enter'));
  assert.ok(events.includes('input:matrix'));

  // M3: validação de IP privado e mesma /24
  assert.equal(win.LangaRemote.isPrivateIpv4('192.168.1.25'), true);
  assert.equal(win.LangaRemote.isPrivateIpv4('10.0.0.5'), true);
  assert.equal(win.LangaRemote.isPrivateIpv4('172.16.0.10'), true);
  assert.equal(win.LangaRemote.isPrivateIpv4('172.32.0.1'), false);
  assert.equal(win.LangaRemote.isPrivateIpv4('127.0.0.1'), false);
  assert.equal(win.LangaRemote.isPrivateIpv4('8.8.8.8'), false);
  assert.equal(win.LangaRemote.sameSlash24('192.168.1.25', '192.168.1.40'), true);
  assert.equal(win.LangaRemote.sameSlash24('192.168.1.25', '192.168.2.40'), false);
});

test('Controle pelo celular: botão de câmera lê QR https://example.com/?remote=123456 e chama /api/remote/pair', async () => {
  const fetchCalls = [];
  let stoppedTracks = 0;
  let intervalFn = null;
  let clearedIntervals = 0;

  function makeEl(tag) {
    const el = {
      tagName: String(tag || 'DIV').toUpperCase(),
      id: '',
      className: '',
      hidden: false,
      disabled: false,
      value: '',
      textContent: '',
      innerHTML: '',
      isConnected: true,
      readyState: 4,
      videoWidth: 320,
      videoHeight: 240,
      style: {},
      dataset: {},
      classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
      children: [],
      _attrs: {},
      setAttribute(k, v) { this._attrs[k] = v; },
      getAttribute(k) { return this._attrs[k] || null; },
      appendChild(c) { this.children.push(c); return c; },
      addEventListener() {},
      remove() { this.isConnected = false; },
      focus() {},
      play() { return Promise.resolve(); },
      getContext() { return { drawImage() {}, getImageData: () => ({ data: new Uint8ClampedArray(4) }) }; },
      querySelector(sel) {
        if (this._map && this._map[sel]) return this._map[sel];
        return null;
      },
      querySelectorAll() { return []; }
    };
    return el;
  }

  let dialogRef = null;
  const doc = {
    activeElement: null,
    body: { classList: { contains: () => false }, appendChild() {} },
    head: { appendChild() {} },
    readyState: 'complete',
    getElementById: () => null,
    querySelectorAll: () => [],
    addEventListener() {},
    createElementNS(_, tag) { return makeEl(tag); },
    createTextNode(t) { return { textContent: t }; },
    createElement(tag) {
      const el = makeEl(tag);
      if (tag === 'div') {
        Object.defineProperty(el, 'innerHTML', {
          get() { return this._html || ''; },
          set(v) {
            this._html = String(v);
            if (this._html.includes('data-pair-view')) {
              const pairView = makeEl('div');
              const padView = makeEl('div'); padView.hidden = true;
              const pairInput = makeEl('input');
              const pairStatus = makeEl('div');
              const pairBtn = makeEl('button');
              const padStatus = makeEl('div');
              const kbdBox = makeEl('div'); kbdBox.hidden = true;
              const kbdLabel = makeEl('label');
              const kbdInput = makeEl('input');
              const kbdEnter = makeEl('button');
              const discBtn = makeEl('button');
              const closeBtn = makeEl('button');
              const scanBtn = this._html.includes('data-scan-btn') ? makeEl('button') : null;
              const camBox = this._html.includes('data-cam-box') ? makeEl('div') : null;
              const video = makeEl('video');
              if (camBox) { camBox.hidden = true; camBox._map = { video }; }
              this._map = {
                '[data-pair-view]': pairView,
                '[data-pad-view]': padView,
                '[data-pair-input]': pairInput,
                '[data-pair-status]': pairStatus,
                '[data-pair-btn]': pairBtn,
                '[data-pad-status]': padStatus,
                '[data-kbd-box]': kbdBox,
                '[data-kbd-label]': kbdLabel,
                '[data-kbd-input]': kbdInput,
                '[data-kbd-enter]': kbdEnter,
                '[data-disc-btn]': discBtn,
                '[data-close-btn]': closeBtn,
                '[data-scan-btn]': scanBtn,
                '[data-cam-box]': camBox
              };
              dialogRef = this;
            }
          }
        });
      }
      return el;
    }
  };

  class FakeBarcodeDetector {
    async detect() { return [{ rawValue: 'https://example.com/?remote=123456' }]; }
  }
  class FakeWebSocket {
    constructor() { this.readyState = 1; }
    send() {}
    close() {}
  }

  const win = {
    LANGA_SYNC_API: 'https://example.com',
    document: doc,
    navigator: {
      mediaDevices: {
        async getUserMedia() {
          return { getTracks: () => [{ stop() { stoppedTracks++; } }] };
        }
      },
      vibrate() {}
    },
    BarcodeDetector: FakeBarcodeDetector,
    WebSocket: FakeWebSocket,
    fetch: async (url, opts) => {
      fetchCalls.push({ url, opts });
      return { ok: true, json: async () => ({ id: 'sess1', token: 'tok1', status: 'pending' }) };
    },
    setTimeout: () => 0,
    clearTimeout: () => {},
    setInterval(fn) { intervalFn = fn; return 1; },
    clearInterval() { clearedIntervals++; intervalFn = null; },
    addEventListener() {},
    removeEventListener() {}
  };
  win.window = win;
  const ctx = vm.createContext(win);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'public', 'tv-sync.js'), 'utf8'), ctx);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'public', 'tv-remote.js'), 'utf8'), ctx);

  const ctrl = win.LangaRemote.openPhoneRemote();
  assert.ok(dialogRef, 'diálogo do controle no celular deve abrir');
  const scanBtn = dialogRef.querySelector('[data-scan-btn]');
  assert.ok(scanBtn, 'botão de escanear QR deve existir no diálogo do controle');

  await scanBtn.onclick();
  assert.ok(typeof intervalFn === 'function', 'scanner deve iniciar leitura periódica');
  await intervalFn();

  const pairInput = dialogRef.querySelector('[data-pair-input]');
  assert.equal(pairInput.value, '123456', 'QR deve preencher o campo com 123456');
  assert.ok(stoppedTracks >= 1, 'câmera deve ser desligada após leitura');
  assert.equal(fetchCalls.length, 1, 'deve chamar /api/remote/pair automaticamente');
  assert.equal(fetchCalls[0].url, 'https://example.com/api/remote/pair');
  assert.equal(JSON.parse(fetchCalls[0].opts.body).code, '123456');

  ctrl.close();
});

test('Controle pelo celular: fallback jsQR (sem BarcodeDetector, ex. Safari iPhone) lê QR e conecta', async () => {
  const fetchCalls = [];
  let intervalFn = null;
  function makeEl(tag) {
    return {
      tagName: String(tag || 'DIV').toUpperCase(),
      id: '', className: '', hidden: false, disabled: false, value: '', textContent: '', innerHTML: '',
      isConnected: true, readyState: 4, videoWidth: 320, videoHeight: 240,
      style: {}, dataset: {}, classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
      children: [], _attrs: {},
      setAttribute(k, v) { this._attrs[k] = v; }, getAttribute(k) { return this._attrs[k] || null; },
      appendChild(c) { this.children.push(c); return c; }, addEventListener() {}, remove() { this.isConnected = false; },
      focus() {}, play() { return Promise.resolve(); },
      getContext() { return { drawImage() {}, getImageData: () => ({ data: new Uint8ClampedArray(4) }) }; },
      querySelector(sel) { return this._map && this._map[sel] || null; },
      querySelectorAll() { return []; }
    };
  }
  let dialogRef = null;
  const doc = {
    activeElement: null,
    body: { classList: { contains: () => false }, appendChild() {} },
    head: { appendChild() {} },
    readyState: 'complete',
    getElementById: () => null,
    querySelectorAll: () => [],
    addEventListener() {},
    createElementNS(_, tag) { return makeEl(tag); },
    createTextNode(t) { return { textContent: t }; },
    createElement(tag) {
      const el = makeEl(tag);
      if (tag === 'div') {
        Object.defineProperty(el, 'innerHTML', {
          get() { return this._html || ''; },
          set(v) {
            this._html = String(v);
            if (this._html.includes('data-pair-view')) {
              const camBox = makeEl('div'); camBox.hidden = true; camBox._map = { video: makeEl('video') };
              this._map = {
                '[data-pair-view]': makeEl('div'), '[data-pad-view]': Object.assign(makeEl('div'), { hidden: true }),
                '[data-pair-input]': makeEl('input'), '[data-pair-status]': makeEl('div'), '[data-pair-btn]': makeEl('button'),
                '[data-pad-status]': makeEl('div'), '[data-kbd-box]': Object.assign(makeEl('div'), { hidden: true }),
                '[data-kbd-label]': makeEl('label'), '[data-kbd-input]': makeEl('input'), '[data-kbd-enter]': makeEl('button'),
                '[data-disc-btn]': makeEl('button'), '[data-close-btn]': makeEl('button'),
                '[data-scan-btn]': makeEl('button'), '[data-cam-box]': camBox
              };
              dialogRef = this;
            }
          }
        });
      }
      return el;
    }
  };
  class FakeWebSocket { constructor() { this.readyState = 1; } send() {} close() {} }
  const win = {
    LANGA_SYNC_API: 'https://example.com',
    document: doc,
    jsQR: () => ({ data: 'https://example.com/?remote=654321' }),
    navigator: { mediaDevices: { async getUserMedia() { return { getTracks: () => [{ stop() {} }] }; } }, vibrate() {} },
    WebSocket: FakeWebSocket,
    fetch: async (url, opts) => { fetchCalls.push({ url, opts }); return { ok: true, json: async () => ({ id: 's2', token: 't2', status: 'pending' }) }; },
    setTimeout: () => 0, clearTimeout: () => {},
    setInterval(fn) { intervalFn = fn; return 1; }, clearInterval() { intervalFn = null; },
    addEventListener() {}, removeEventListener() {}
  };
  win.window = win;
  const ctx = vm.createContext(win);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'public', 'tv-sync.js'), 'utf8'), ctx);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'public', 'tv-remote.js'), 'utf8'), ctx);

  const ctrl = win.LangaRemote.openPhoneRemote();
  await dialogRef.querySelector('[data-scan-btn]').onclick();
  await intervalFn();
  assert.equal(dialogRef.querySelector('[data-pair-input]').value, '654321');
  assert.equal(fetchCalls.length, 1);
  assert.equal(JSON.parse(fetchCalls[0].opts.body).code, '654321');
  ctrl.close();
});

test('Controle pelo celular: link ?remote=123456 abre o diálogo e conecta automaticamente', async () => {
  const fetchCalls = [];
  const timers = [];
  function makeEl(tag) {
    return {
      tagName: String(tag || 'DIV').toUpperCase(),
      id: '', className: '', hidden: false, disabled: false, value: '', textContent: '', innerHTML: '',
      isConnected: true, style: {}, dataset: {},
      classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
      children: [], _attrs: {},
      setAttribute(k, v) { this._attrs[k] = v; }, getAttribute(k) { return this._attrs[k] || null; },
      appendChild(c) { this.children.push(c); return c; }, addEventListener() {}, remove() { this.isConnected = false; },
      focus() {}, querySelector(sel) { return this._map && this._map[sel] || null; }, querySelectorAll() { return []; }
    };
  }
  const doc = {
    activeElement: null,
    body: { classList: { contains: () => false }, appendChild() {} },
    readyState: 'complete',
    getElementById: () => null, querySelectorAll: () => [], addEventListener() {},
    createElement(tag) {
      const el = makeEl(tag);
      if (tag === 'div') {
        Object.defineProperty(el, 'innerHTML', {
          get() { return this._html || ''; },
          set(v) {
            this._html = String(v);
            if (this._html.includes('data-pair-view')) {
              const camBox = makeEl('div'); camBox.hidden = true; camBox._map = { video: makeEl('video') };
              this._map = {
                '[data-pair-view]': makeEl('div'), '[data-pad-view]': Object.assign(makeEl('div'), { hidden: true }),
                '[data-pair-input]': makeEl('input'), '[data-pair-status]': makeEl('div'), '[data-pair-btn]': makeEl('button'),
                '[data-pad-status]': makeEl('div'), '[data-kbd-box]': Object.assign(makeEl('div'), { hidden: true }),
                '[data-kbd-label]': makeEl('label'), '[data-kbd-input]': makeEl('input'), '[data-kbd-enter]': makeEl('button'),
                '[data-disc-btn]': makeEl('button'), '[data-close-btn]': makeEl('button'),
                '[data-scan-btn]': makeEl('button'), '[data-cam-box]': camBox
              };
            }
          }
        });
      }
      return el;
    }
  };
  class FakeWebSocket { constructor() { this.readyState = 1; } send() {} close() {} }
  const win = {
    LANGA_SYNC_API: 'https://example.com',
    location: { href: 'https://example.com/?remote=123456' },
    history: { replaceState() {} },
    URL,
    document: doc,
    WebSocket: FakeWebSocket,
    fetch: async (url, opts) => { fetchCalls.push({ url, opts }); return { ok: true, json: async () => ({ id: 's3', token: 't3', status: 'pending' }) }; },
    setTimeout(fn) { timers.push(fn); return timers.length; },
    clearTimeout() {},
    addEventListener() {}, removeEventListener() {}
  };
  win.window = win;
  const ctx = vm.createContext(win);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'public', 'tv-remote.js'), 'utf8'), ctx);
  for (const fn of timers) fn();
  await new Promise(r => setImmediate(r));
  assert.equal(fetchCalls.length, 1);
  assert.equal(fetchCalls[0].url, 'https://example.com/api/remote/pair');
  assert.equal(JSON.parse(fetchCalls[0].opts.body).code, '123456');
});
