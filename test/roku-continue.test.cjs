'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const cp = require('node:child_process');

test('Roku: Continuar assistindo junta séries, avança e remove', () => {
  const scene = fs.readFileSync('roku/components/MainScene.brs', 'utf8');
  const start = scene.indexOf('function continueText(');
  const end = scene.indexOf('\nfunction readProfileMap(');
  assert.ok(start > 0 && end > start);
  fs.mkdirSync('.data', { recursive: true });
  const file = '.data/roku-continue-under-test.brs';
  fs.writeFileSync(file, scene.slice(start, end));
  try {
    const r = cp.spawnSync(process.execPath, ['node_modules/@rokucommunity/brs/bin/cli.js', file, 'test/roku-continue.brs'], { encoding: 'utf8', windowsHide: true, timeout: 120000 });
    assert.ok(r.status === 0 && r.stdout.includes('ROKU_CONTINUE_OK'), (r.stdout || '') + (r.stderr || ''));
  } finally {
    fs.rmSync(file, { force: true });
  }
});

test('Roku: remoção confirmada, botão em Detalhes e selo Assistido', () => {
  const scene = fs.readFileSync('roku/components/MainScene.brs', 'utf8');
  const xml = fs.readFileSync('roku/components/MainScene.xml', 'utf8');
  const item = fs.readFileSync('roku/components/EpisodeItem.xml', 'utf8');
  const itemCode = fs.readFileSync('roku/components/EpisodeItem.brs', 'utf8');
  assert.ok(scene.includes('dialog.title = "Remover do Continuar assistindo?"'));
  assert.ok(scene.includes('dialog.buttons = ["Remover", "Cancelar"]'));
  assert.ok(/key = "options"[\s\S]*?askRemoveContinue\(/.test(scene));
  assert.ok(scene.includes('m.homeRows.jumpToRowItem = [0, index]'));
  assert.ok(xml.includes('id="detailsRemove"') && xml.includes('text="Remover do Continuar assistindo"'));
  assert.ok(scene.includes('watched: isWatched(full, m.progress, m.watched)'));
  assert.ok(item.includes('id="watchedBadge"') && item.includes('text="Assistido"'));
  assert.ok(itemCode.includes('m.top.findNode("watchedBadge").visible = watched'));
  assert.ok(scene.includes('profileKey("watched")') && scene.includes('profileKey("continueHidden")'));
  assert.ok(scene.includes('m.registry.Write(profileKey("progress"), FormatJson(m.progress))'));
});
