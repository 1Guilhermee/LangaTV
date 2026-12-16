const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');

function makeTvEnv() {
  const winListeners = [];
  let activeEl = null;
  const bodyChildren = [];

  function makeNode(tag) {
    const el = {
      tagName: String(tag || 'DIV').toUpperCase(),
      id: '',
      className: '',
      type: 'text',
      value: '',
      textContent: '',
      disabled: false,
      readOnly: false,
      hidden: false,
      maxLength: 256,
      isConnected: true,
      children: [],
      dataset: {},
      _attrs: {},
      _events: [],
      setAttribute(k, v) { this._attrs[k] = String(v); },
      getAttribute(k) { return Object.prototype.hasOwnProperty.call(this._attrs, k) ? this._attrs[k] : null; },
      appendChild(c) { c.parentNode = this; this.children.push(c); return c; },
      remove() {
        this.isConnected = false;
        const i = bodyChildren.indexOf(this);
        if (i >= 0) bodyChildren.splice(i, 1);
      },
      focus() { activeEl = this; },
      click() { if (typeof this.onclick === 'function') this.onclick(); },
      dispatchEvent(ev) { this._events.push(ev.type); },
      closest() { return null; },
      getClientRects() { return this.hidden || !this.isConnected ? [] : [1]; },
      getBoundingClientRect() { return { top: 100, left: 100, width: 100, height: 44, bottom: 144, right: 200 }; },
      querySelector(sel) { return this.querySelectorAll(sel)[0] || null; },
      querySelectorAll(sel) {
        const out = [];
        const walk = (n) => {
          for (const c of (n.children || [])) {
            if (sel === 'button' && c.tagName === 'BUTTON') out.push(c);
            else if (sel.startsWith('[') && sel.endsWith(']')) {
              const inner = sel.slice(1, -1);
              const eq = inner.indexOf('=');
              if (eq >= 0) {
                const k = inner.slice(0, eq);
                const v = inner.slice(eq + 1).replace(/^"|"$/g, '');
                if (c.getAttribute && c.getAttribute(k) === v) out.push(c);
              } else if (c.getAttribute && c.getAttribute(inner) !== null) {
                out.push(c);
              }
            }
            walk(c);
          }
        };
        walk(this);
        return out;
      }
    };
    return el;
  }

  const doc = {
    get activeElement() { return activeEl; },
    readyState: 'complete',
    body: {
      classList: { contains: (c) => c === 'shell-tv' },
      appendChild(el) { el.parentNode = this; bodyChildren.push(el); return el; }
    },
    getElementById(id) { return bodyChildren.find(c => c.id === id) || null; },
    querySelector(sel) {
      if (sel === '#tv-osk-modal') return bodyChildren.find(c => c.id === 'tv-osk-modal') || null;
      return null;
    },
    querySelectorAll(sel) {
      if (sel === '.tv-sync-modal') return bodyChildren.filter(c => String(c.className || '').includes('tv-sync-modal'));
      return [];
    },
    createElement(tag) { return makeNode(tag); },
    addEventListener() {}
  };

  const win = {
    document: doc,
    Event: class { constructor(t) { this.type = t; } },
    addEventListener(t, fn) { winListeners.push({ t, fn }); },
    removeEventListener(t, fn) {
      const i = winListeners.findIndex(l => l.t === t && l.fn === fn);
      if (i >= 0) winListeners.splice(i, 1);
    },
    setTimeout: () => 0,
    clearTimeout: () => {},
    setInterval: () => 0,
    clearInterval: () => {}
  };
  win.window = win;
  const ctx = vm.createContext(win);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'public', 'langa-layout.js'), 'utf8'), ctx);

  function pressKey(keyCode, key) {
    const ev = { keyCode, key: key || '', repeat: false, preventDefault() {}, stopPropagation() {}, stopImmediatePropagation() {} };
    for (const l of winListeners.slice()) {
      if (l.t === 'keydown') l.fn(ev);
    }
  }

  return { win, doc, makeNode, pressKey };
}

test('TV teclado na tela: preenche Criar senha e Confirmar nova senha (1234) e cria senha no Controle parental', () => {
  const { doc, makeNode, pressKey } = makeTvEnv();
  const createInput = makeNode('input');
  createInput.type = 'password';
  createInput.setAttribute('aria-label', 'Criar senha');
  const confirmInput = makeNode('input');
  confirmInput.type = 'password';
  confirmInput.setAttribute('aria-label', 'Confirmar nova senha');

  // Foco em "Criar senha" -> OK abre teclado -> digita 1234 -> Concluir
  createInput.focus();
  pressKey(13, 'Enter');
  const modal1 = doc.getElementById('tv-osk-modal');
  assert.ok(modal1, 'teclado na tela deve abrir com OK no campo Criar senha');
  for (const d of ['1', '2', '3', '4']) {
    const btn = modal1.querySelector('[data-osk-key="' + d + '"]');
    assert.ok(btn, 'tecla ' + d + ' deve existir');
    btn.click();
  }
  assert.equal(modal1.querySelector('[data-osk-preview]').textContent, '••••', 'campo de senha deve exibir pontos');
  modal1.querySelector('[data-osk-toggle-pass]').click();
  assert.equal(modal1.querySelector('[data-osk-preview]').textContent, '1234', 'Mostrar senha deve exibir dígitos');
  modal1.querySelector('[data-osk-done]').click();
  assert.equal(createInput.value, '1234');
  assert.equal(doc.activeElement, createInput, 'foco deve voltar ao campo após fechar teclado');

  // Foco em "Confirmar nova senha" -> OK abre teclado -> digita 1234 -> Back fecha
  confirmInput.focus();
  pressKey(13, 'Enter');
  const modal2 = doc.getElementById('tv-osk-modal');
  assert.ok(modal2, 'teclado na tela deve abrir em Confirmar nova senha');
  for (const d of ['1', '2', '3', '4']) modal2.querySelector('[data-osk-key="' + d + '"]').click();
  pressKey(27, 'Escape');
  assert.equal(doc.getElementById('tv-osk-modal'), null, 'Back/Escape deve fechar o teclado');
  assert.equal(confirmInput.value, '1234');
  assert.equal(doc.activeElement, confirmInput, 'foco deve voltar para Confirmar nova senha');

  // Confirmação simulada com os dois valores iguais
  assert.equal(createInput.value === confirmInput.value && createInput.value.length === 4, true);
});

test('TV teclado na tela: preenche campo de URL em Minhas listas', () => {
  const { doc, makeNode, pressKey } = makeTvEnv();
  const urlInput = makeNode('input');
  urlInput.type = 'url';
  urlInput.placeholder = 'https://example.com/lista.m3u';
  urlInput.focus();
  pressKey(13, 'Enter');
  const modal = doc.getElementById('tv-osk-modal');
  assert.ok(modal, 'teclado deve abrir em campo de URL de Minhas listas');
  for (const ch of ['h', 't', 't', 'p', ':', '/', '/', 'a', '.', 'b']) {
    const btn = modal.querySelector('[data-osk-key="' + ch + '"]');
    assert.ok(btn, 'tecla ' + ch + ' deve existir para digitar URL');
    btn.click();
  }
  modal.querySelector('[data-osk-done]').click();
  assert.equal(urlInput.value, 'http://a.b');
});
