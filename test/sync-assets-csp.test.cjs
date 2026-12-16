'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createServer } = require('../server.cjs');

const ROOT = path.join(__dirname, '..');
const REQUIRED_FILES = [
  'tv-sync.js',
  'tv-sync.css',
  'tv-remote.js',
  'tv-remote.css',
  'vendor/qrcode.js',
  'vendor/jsQR.js',
  'vendor/LICENSE-qrcode-generator.txt',
  'vendor/LICENSE-jsqr.txt',
];

test('server.cjs serve todos os arquivos de sync/controle/vendor com 200 e libera Worker no CSP', async () => {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'langa-csp-'));
  const srv = await createServer({ dataDir, port: 0, syncIntervalMs: 600000, startupDelayMs: 600000 });
  try {
    for (const file of REQUIRED_FILES) {
      const res = await fetch(`${srv.url}/${file}`);
      assert.equal(res.status, 200, `Esperado 200 para /${file}, recebeu ${res.status}`);
      const csp = res.headers.get('content-security-policy') || '';
      assert.match(csp, /connect-src 'self' https:\/\/langatv\.guilhermelanga11\.workers\.dev wss:\/\/langatv\.guilhermelanga11\.workers\.dev/);
      const text = await res.text();
      assert.ok(text.length > 0, `Arquivo /${file} veio vazio`);
    }
  } finally {
    await srv.close();
    fs.rmSync(dataDir, { recursive: true, force: true });
  }
});

test('LibraryServer.java, AndroidManifest.xml e build-pages.cjs liberam assets de sync/controle e câmera', () => {
  const java = fs.readFileSync(path.join(ROOT, 'mobile/android/src/tv/langa/app/LibraryServer.java'), 'utf8');
  for (const file of REQUIRED_FILES) {
    assert.ok(java.includes(`"${file}"`), `LibraryServer.java não lista "${file}"`);
  }
  const manifest = fs.readFileSync(path.join(ROOT, 'mobile/android/AndroidManifest.xml'), 'utf8');
  assert.ok(manifest.includes('android:usesCleartextTraffic="true"'));
  assert.ok(manifest.includes('android.permission.CAMERA'));
  const pages = fs.readFileSync(path.join(ROOT, 'scripts/build-pages.cjs'), 'utf8');
  assert.ok(pages.includes('camera=(self)'));
});
