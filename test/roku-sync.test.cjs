'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const cp = require('node:child_process');

test('Roku: sincronização por QR/código com servidor simulado', () => {
  const task = fs.readFileSync('roku/components/SyncTask.brs', 'utf8');
  const scene = fs.readFileSync('roku/components/MainScene.brs', 'utf8');
  const cut = task.indexOf('function syncRequest(');
  const mStart = scene.indexOf('function mergeSyncLists(');
  const mEnd = scene.indexOf('\nsub syncListsReceived(');
  assert.ok(cut > 0 && mStart > 0 && mEnd > mStart);
  fs.mkdirSync('.data', { recursive: true });
  const file = '.data/roku-sync-under-test.brs';
  fs.writeFileSync(file, task.slice(0, cut).replace(/sub init\(\)[\s\S]*?end sub\n/, '') + '\n' + scene.slice(mStart, mEnd));
  try {
    const r = cp.spawnSync(process.execPath, ['node_modules/@rokucommunity/brs/bin/cli.js', file, 'test/roku-sync.brs'], { encoding: 'utf8', windowsHide: true, timeout: 120000 });
    assert.ok(r.status === 0 && r.stdout.includes('ROKU_SYNC_OK'), (r.stdout || '') + (r.stderr || ''));
  } finally {
    fs.rmSync(file, { force: true });
  }
});

test('Roku: QR na boas-vindas e em Configurações, sem token em tela', () => {
  const scene = fs.readFileSync('roku/components/MainScene.brs', 'utf8');
  const xml = fs.readFileSync('roku/components/SyncTask.xml', 'utf8');
  assert.ok(scene.includes('if empty and not hasSources() then startSync('));
  assert.ok(scene.includes('{action: "sync", title: "Receber listas do celular"'));
  assert.ok(/sub hideScreens\(\)[\s\S]*?stopSync\(\)[\s\S]*?end sub/.test(scene));
  assert.ok(scene.includes('saveSourceLists(mergeSyncLists('));
  assert.ok(!/\.text = [^\n]*token/i.test(scene));
  assert.ok(!/print[^\n]*(token|password|lists)/i.test(scene + fs.readFileSync('roku/components/SyncTask.brs', 'utf8')));
  assert.ok(xml.includes('<field id="cancel" type="boolean"'));
});
