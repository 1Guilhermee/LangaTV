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
