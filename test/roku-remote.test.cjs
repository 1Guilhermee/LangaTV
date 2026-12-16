'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const cp = require('node:child_process');

function slice(text, from, to) {
  const a = text.indexOf(from);
  const b = text.indexOf(to, a + 1);
  assert.ok(a >= 0 && b > a, from);
  return text.slice(a, b);
}

test('Roku: controle pelo celular com servidor simulado', () => {
  const task = fs.readFileSync('roku/components/RemoteTask.brs', 'utf8');
  const scene = fs.readFileSync('roku/components/MainScene.brs', 'utf8');
  const code = [
    task.slice(0, task.indexOf('function remoteRequest(')).replace(/sub init\(\)[\s\S]*?end sub\n/, ''),
    slice(scene, 'function syncText(', '\nsub syncListsReceived('),
    slice(scene, 'function remoteRokuKey(', '\nsub remoteApply('),
    slice(scene, 'function remoteNativeKey(', '\nfunction remoteFieldValue('),
  ].join('\n');
  fs.mkdirSync('.data', { recursive: true });
  const file = '.data/roku-remote-under-test.brs';
  fs.writeFileSync(file, code);
  try {
    const r = cp.spawnSync(process.execPath, ['node_modules/@rokucommunity/brs/bin/cli.js', file, 'test/roku-remote.brs'], { encoding: 'utf8', windowsHide: true, timeout: 120000 });
    assert.ok(r.status === 0 && r.stdout.includes('ROKU_REMOTE_FLOW_OK'), (r.stdout || '') + (r.stderr || ''));
  } finally {
    fs.rmSync(file, { force: true });
  }
});

test('Roku: botão Controle no menu, oferta após o QR e nada digitado em log', () => {
  const scene = fs.readFileSync('roku/components/MainScene.brs', 'utf8');
  const task = fs.readFileSync('roku/components/RemoteTask.brs', 'utf8');
  assert.ok(scene.includes('{title: "Controle", icon: "remote"}'));
  assert.ok(fs.existsSync('roku/images/menu-remote-normal.png') && fs.existsSync('roku/images/menu-remote-active.png'));
  assert.ok(/if n = 12\s+showRemotePanel\(\)/.test(scene));
  assert.ok(scene.includes('dialog.title = "Controlar pelo celular?"'));
  assert.ok(/if not remoteNativeKey\(remoteFocused\(\), key\) then onKeyEvent\(key, true\)/.test(scene));
  assert.ok(/if not state.secure then state.value/.test(scene), 'senha não vai ao celular');
  assert.ok(!/print/i.test(task));
  assert.ok(task.includes('"/api/remote/decide?id=" + id + "&allow=" + flag'), 'decisão da TV vai ao servidor');
  assert.ok(scene.includes('"Permitir que um celular controle esta TV?"'));
  assert.ok(/"Receber " \+ [^\n]+ \+ " listas de um celular\?"/.test(scene) || scene.includes('listas de um celular?'));
  assert.ok(!/\.text = [^\n]*token/i.test(scene));
  assert.ok(fs.readFileSync('roku/components/RemoteTask.xml', 'utf8').includes('<field id="cancel" type="boolean"'));
});
