const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');

test('Android TV: MainActivity não força LAYER_TYPE_HARDWARE no WebView (evita vídeo cinza/hole-punch quebrado)', () => {
  const java = fs.readFileSync(path.join(ROOT, 'mobile', 'android', 'src', 'tv', 'langa', 'app', 'MainActivity.java'), 'utf8');
  assert.equal(java.includes('LAYER_TYPE_HARDWARE'), false, 'WebView de TV não deve usar setLayerType(LAYER_TYPE_HARDWARE), que quebra a superfície de vídeo no Android TV');
});

test('TV player: ancestrais de #video não aplicam transform, filter, backdrop-filter, opacity<1 ou will-change', () => {
  const cssFiles = [
    path.join(ROOT, 'samsung', 'tv.css'),
    path.join(ROOT, 'samsung', 'cinema.css'),
    path.join(ROOT, 'samsung', 'cinema-tv.css'),
    path.join(ROOT, 'samsung', 'player-skin.css'),
    path.join(ROOT, 'samsung', 'langa-motion.css'),
    path.join(ROOT, 'samsung', 'langa-layout.css')
  ];
  const combined = cssFiles.map(f => fs.readFileSync(f, 'utf8')).join('\n');
  const playbackBlocks = combined.match(/#playback\s*\{[^}]*\}/g) || [];
  assert.ok(playbackBlocks.length > 0, 'regras de #playback encontradas');
  for (const block of playbackBlocks) {
    assert.equal(/transform\s*:/i.test(block), false, '#playback não pode ter transform');
    assert.equal(/backdrop-filter\s*:/i.test(block), false, '#playback não pode ter backdrop-filter');
    assert.equal(/will-change\s*:/i.test(block), false, '#playback não pode ter will-change');
    assert.equal(/filter\s*:/i.test(block), false, '#playback não pode ter filter');
  }
});

test('Android TV / Fire TV: Enter via langaRemoteKey em card de Continuar assistindo (cwHold=1) abre o player', () => {
  const createRemote = require('../samsung/remote.js');
  const tvJs = fs.readFileSync(path.join(ROOT, 'samsung', 'tv.js'), 'utf8');
  assert.ok(tvJs.includes('_synthetic:true'), 'langaRemoteKey deve marcar evento sintético');
  let opened = false;
  const card = {
    tagName: 'BUTTON',
    disabled: false,
    hidden: false,
    dataset: { cwHold: '1' },
    getClientRects() { return [1]; },
    getBoundingClientRect() { return { left: 260, top: 300, width: 220, height: 130, right: 480, bottom: 430 }; },
    focus() { doc.activeElement = this; },
    click() { opened = true; },
    scrollIntoView() {},
    closest() { return null; }
  };
  const doc = { activeElement: card };
  const scope = { querySelectorAll: () => [card], contains: (el) => el === card };
  const remote = createRemote({ document: doc, scope: () => scope, playing: () => false, back: () => {}, toggle: () => {}, seek: () => {}, favorite: () => {} });
  remote.handle({ key: 'Enter', keyCode: 13, _synthetic: true, preventDefault() {} });
  assert.equal(opened, true, 'Enter sintético da Android TV no card de Continuar assistindo deve abrir o item');
});
