const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');
const { createServer } = require('../server.cjs');

const root = path.join(__dirname, '..');
const tvDir = path.join(root, 'samsung');
const captureDir = process.env.LANGA_CAPTURE_1512 || '';

async function loadWorker() {
  const dir = path.join(root, '.data');
  fs.mkdirSync(dir, { recursive: true });
  const src = fs.readFileSync(path.join(root, 'worker/index.js'), 'utf8').replace("import { DurableObject } from 'cloudflare:workers';", 'class DurableObject { constructor(ctx, env) { this.ctx = ctx; this.env = env; } }');
  const file = path.join(dir, `remote-1512-${process.pid}.mjs`);
  fs.writeFileSync(file, src);
  try {
    return await import(pathToFileURL(file).href);
  } finally {
    fs.rmSync(file, { force: true });
  }
}

let browser, app, dataDir, workerTvEvent, workerRemoteEvent;
test.before(async () => {
  const w = await loadWorker();
  workerTvEvent = w.tvEvent;
  workerRemoteEvent = w.remoteEvent;
  dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'langa-1512-'));
  app = await createServer({ dataDir, startupDelayMs: 60000 });
  browser = await chromium.launch();
  if (captureDir) fs.mkdirSync(captureDir, { recursive: true });
});
test.after(async () => {
  if (browser) await browser.close();
  if (app) await app.close();
  if (dataDir) fs.rmSync(dataDir, { recursive: true, force: true });
});

async function openTvWithFakeWs(page) {
  await page.addInitScript(() => {
    window.LANGA_ANDROID_TV = true;
    window.LANGA_SYNC_API = 'https://example.com';
    window.__wsSent = [];
    window.__wsInstances = [];
    window.WebSocket = class FakeWS {
      constructor(url) {
        this.url = url;
        this.readyState = 1;
        window.__wsInstances.push(this);
        setTimeout(() => { if (this.onopen) this.onopen(); }, 10);
      }
      send(data) {
        try { window.__wsSent.push(JSON.parse(data)); } catch (e) {}
      }
      close() { this.readyState = 3; }
    };
  });
  await page.route('**/*', async (route) => {
    const u = new URL(route.request().url());
    if (u.host === 'example.com' && u.pathname.startsWith('/api/remote/decide')) {
      return route.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true }) });
    }
    if (u.host === 'example.com' && u.pathname === '/api/remote/session') {
      return route.fulfill({ contentType: 'application/json', body: JSON.stringify({ id: 'rem-1', code: '123456', token: 'tok-1', expiresAt: Date.now() + 600000 }) });
    }
    if (u.host !== 'langa-tv.test') return route.abort();
    if (u.pathname === '/api/tv-profile') {
      return route.fulfill({ contentType: 'application/json', body: JSON.stringify({ favorites: [], items: [], progress: {}, liveLatencyMode: 'balanced' }) });
    }
    if (u.pathname === '/api/tv-catalog') {
      return route.fulfill({ contentType: 'application/json', body: JSON.stringify({ items: [{ id: 'm1', name: 'Matrix', type: 'movie', group: 'Ficção', url: 'https://example.com/v/m1.m3u8' }], done: true, nextCursor: 0, snapshot: '1' }) });
    }
    if (u.pathname.startsWith('/api/')) return route.fulfill({ contentType: 'application/json', body: '{}' });
    const file = path.join(tvDir, u.pathname.slice(1));
    if (!file.startsWith(tvDir + path.sep) || !fs.existsSync(file)) return route.fulfill({ status: 404 });
    return route.fulfill({ path: file });
  });
  await page.goto('http://langa-tv.test/index.html', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.langaHomeReady === true && window.LangaRemote, { timeout: 10000 });
  // Connect fake phone via TV modal + approved
  await page.evaluate(() => window.LangaRemote.openTvModal());
  await page.waitForFunction(() => window.__wsInstances.length > 0 && typeof window.__wsInstances[window.__wsInstances.length - 1].onmessage === 'function', { timeout: 5000 });
  await page.evaluate(() => {
    const ws = window.__wsInstances[window.__wsInstances.length - 1];
    ws.onmessage({ data: JSON.stringify({ t: 'request' }) });
  });
  await page.waitForSelector('#tv-remote-confirm [data-allow-yes]', { timeout: 5000 });
  await page.click('#tv-remote-confirm [data-allow-yes]');
  await page.waitForFunction(() => {
    const b = document.getElementById('tv-remote-badge');
    return b && !b.hidden;
  }, { timeout: 5000 });
  await page.evaluate(() => {
    const modal = document.getElementById('tv-remote-modal');
    if (modal) modal.remove();
  });
}

test('1.5.12 TV: Busca e langaOpenTvKeyboard sincronizam foco/texto com celular, senha vai secure sem valor, e selo some no player', async () => {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, reducedMotion: 'reduce' });
  try {
    await openTvWithFakeWs(page);

    // 1) Abrir Busca da TV -> manda focus text:true com label Buscar
    await page.evaluate(() => {
      window.__wsSent.length = 0;
      document.getElementById('tv-global-search').click();
    });
    await page.waitForSelector('#tv-search-keyboard', { timeout: 5000 });
    await page.waitForFunction(() => window.__wsSent.some(m => m.t === 'focus' && m.text === true), { timeout: 5000 });
    const searchFocus = await page.evaluate(() => window.__wsSent.filter(m => m.t === 'focus').pop());
    assert.equal(searchFocus.text, true);
    assert.equal(searchFocus.label, 'Buscar');
    assert.equal(searchFocus.secure, false);

    // 2) Texto vindo do celular aparece na Busca e dispara busca
    await page.evaluate(() => {
      window.LangaRemote.applyText('MATRIX');
    });
    await page.waitForFunction(() => {
      const out = document.getElementById('tv-search-output')?.textContent;
      const h1 = document.querySelector('.global-search-results h1')?.textContent || '';
      return out === 'MATRIX' && h1.includes('MATRIX');
    }, { timeout: 5000 });
    const searchState = await page.evaluate(() => ({
      output: document.getElementById('tv-search-output')?.textContent,
      heading: document.querySelector('.global-search-results h1')?.textContent
    }));
    assert.equal(searchState.output, 'MATRIX');
    assert.ok(searchState.heading.includes('MATRIX'), searchState.heading);
    if (captureDir) await page.screenshot({ path: path.join(captureDir, 'tv-search-typed-1920.png') });

    // 4) Sair da Busca -> manda focus text:false
    await page.evaluate(() => {
      window.__wsSent.length = 0;
      const homeBtn = document.querySelector('#nav [data-section="home"]');
      if (homeBtn) homeBtn.click();
    });
    await page.waitForFunction(() => window.__wsSent.some(m => m.t === 'focus' && m.text === false), { timeout: 5000 });
    const leftFocus = await page.evaluate(() => window.__wsSent.filter(m => m.t === 'focus').pop());
    assert.equal(leftFocus.text, false);

    // 3 e 5) langaOpenTvKeyboard em campo de senha -> manda text:true, secure:true, value:'' e recebe texto
    await page.evaluate(() => {
      window.__wsSent.length = 0;
      const inp = document.createElement('input');
      inp.type = 'password';
      inp.setAttribute('aria-label', 'Criar senha');
      inp.value = '9999';
      document.body.appendChild(inp);
      window.__testPassInput = inp;
      window.__testOsk = window.langaOpenTvKeyboard(inp);
    });
    await page.waitForFunction(() => window.__wsSent.some(m => m.t === 'focus' && m.text === true && m.secure === true), { timeout: 5000 });
    const passFocus = await page.evaluate(() => window.__wsSent.filter(m => m.t === 'focus').pop());
    assert.equal(passFocus.text, true);
    assert.equal(passFocus.secure, true);
    assert.equal(passFocus.value, '');
    assert.equal(passFocus.label, 'Criar senha');

    await page.evaluate(() => {
      window.LangaRemote.applyText('1234');
    });
    const passVal = await page.evaluate(() => window.__testPassInput.value);
    assert.equal(passVal, '1234');

    await page.evaluate(() => {
      window.__wsSent.length = 0;
      window.__testOsk.close();
      window.__testPassInput.remove();
    });
    await page.waitForFunction(() => window.__wsSent.some(m => m.t === 'focus' && m.text === false), { timeout: 5000 });

    // 6) Selo "Celular conectado" some quando player abre (body.playing) e volta ao fechar
    const badgeBefore = await page.evaluate(() => {
      const b = document.getElementById('tv-remote-badge');
      return { exists: !!b, hidden: b?.hidden, display: b ? getComputedStyle(b).display : '' };
    });
    assert.equal(badgeBefore.exists, true);
    assert.equal(badgeBefore.hidden, false);

    await page.evaluate(() => {
      document.body.classList.add('playing');
      const pb = document.getElementById('playback');
      if (pb) pb.hidden = false;
      const now = document.getElementById('now');
      if (now) now.textContent = 'Matrix · 1080p';
    });
    await page.waitForFunction(() => {
      const b = document.getElementById('tv-remote-badge');
      return b && b.hidden === true;
    }, { timeout: 5000 });
    const badgePlaying = await page.evaluate(() => {
      const b = document.getElementById('tv-remote-badge');
      return { hidden: b.hidden, display: getComputedStyle(b).display, rects: b.getClientRects().length };
    });
    assert.equal(badgePlaying.hidden, true);
    assert.equal(badgePlaying.display, 'none');
    assert.equal(badgePlaying.rects, 0);
    if (captureDir) await page.screenshot({ path: path.join(captureDir, 'player-tv-1920.png') });

    await page.evaluate(() => {
      document.body.classList.remove('playing');
      const pb = document.getElementById('playback');
      if (pb) pb.hidden = true;
    });
    await page.waitForFunction(() => {
      const b = document.getElementById('tv-remote-badge');
      return b && b.hidden === false;
    }, { timeout: 5000 });
    const badgeAfter = await page.evaluate(() => {
      const b = document.getElementById('tv-remote-badge');
      return { hidden: b.hidden, display: getComputedStyle(b).display };
    });
    assert.equal(badgeAfter.hidden, false);
    assert.notEqual(badgeAfter.display, 'none');
  } finally {
    await page.close();
  }
});

test('1.5.12 Celular: ao receber focus text:true exibe campo Digitar na TV com Toque para digitar', async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
  try {
    await page.addInitScript(() => {
      window.__phoneWs = null;
      window.WebSocket = class FakePhoneWS {
        constructor(url) {
          this.url = url;
          this.readyState = 1;
          window.__phoneWs = this;
          setTimeout(() => { if (this.onopen) this.onopen(); }, 10);
        }
        send() {}
        close() { this.readyState = 3; }
      };
    });
    await page.route('**/api/remote/pair', route => route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({ id: 'rem-1', token: 'tok-p', approved: true })
    }));
    await page.goto(app.url, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.LangaRemote && typeof window.LangaRemote.openPhoneRemote === 'function', { timeout: 10000 });
    await page.waitForFunction(() => !document.querySelector('#langa-splash, .langa-splash'), { timeout: 10000 });
    await page.evaluate(() => window.LangaRemote.openPhoneRemote('123456', true));
    await page.waitForFunction(() => !!window.__phoneWs && typeof window.__phoneWs.onmessage === 'function', { timeout: 5000 });
    await page.evaluate(() => {
      window.__phoneWs.onmessage({ data: JSON.stringify({ t: 'approved' }) });
      window.__phoneWs.onmessage({ data: JSON.stringify({ t: 'focus', text: true, label: 'Buscar', value: '', secure: false }) });
    });
    await page.waitForFunction(() => {
      const box = document.querySelector('#phone-remote-modal [data-kbd-box]');
      return box && box.hidden === false;
    }, { timeout: 5000 });
    const kbd = await page.evaluate(() => {
      const box = document.querySelector('#phone-remote-modal [data-kbd-box]');
      const lbl = document.querySelector('#phone-remote-modal [data-kbd-label]');
      const inp = document.querySelector('#phone-remote-modal [data-kbd-input]');
      return { hidden: box?.hidden, label: lbl?.textContent, placeholder: inp?.placeholder, type: inp?.type };
    });
    assert.equal(kbd.hidden, false);
    assert.equal(kbd.label, 'Buscar');
    assert.equal(kbd.placeholder, 'Toque para digitar');
    assert.equal(kbd.type, 'text');
    if (captureDir) {
      await page.fill('#phone-remote-modal [data-kbd-input]', 'Matrix');
      await page.screenshot({ path: path.join(captureDir, 'phone-remote-kbd-390.png') });
    }

    await page.evaluate(() => {
      window.__phoneWs.onmessage({ data: JSON.stringify({ t: 'focus', text: true, label: 'Senha', value: '', secure: true }) });
    });
    await page.waitForFunction(() => {
      const inp = document.querySelector('#phone-remote-modal [data-kbd-input]');
      return inp && inp.type === 'password';
    }, { timeout: 5000 });
    const secureKbd = await page.evaluate(() => {
      const lbl = document.querySelector('#phone-remote-modal [data-kbd-label]');
      const inp = document.querySelector('#phone-remote-modal [data-kbd-input]');
      return { label: lbl?.textContent, type: inp?.type, value: inp?.value };
    });
    assert.equal(secureKbd.label, 'Senha');
    assert.equal(secureKbd.type, 'password');
    assert.equal(secureKbd.value, '');
    if (captureDir) {
      await page.fill('#phone-remote-modal [data-kbd-input]', '1234');
      await page.screenshot({ path: path.join(captureDir, 'phone-remote-kbd-secure-390.png') });
    }
  } finally {
    await page.close();
  }
});

test('1.5.12 E2E TV+Celular: fid sem vazamento (texto/senha), grade sincroniza Limpar/Apagar sem chamar focus(), Adicionar lista URL/Xtream e acessibilidade', async () => {
  const tvPage = await browser.newPage({ viewport: { width: 1920, height: 1080 }, reducedMotion: 'reduce' });
  const phonePage = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
  try {
    // Bridge WebSocket messages between tvPage and phonePage through Worker sanitization
    await tvPage.exposeFunction('__bridgeToPhone', async (raw) => {
      let clean = null;
      try { clean = workerTvEvent(JSON.parse(raw)); } catch (e) {}
      if (!clean) return;
      await phonePage.evaluate((data) => {
        if (window.__phoneWs && typeof window.__phoneWs.onmessage === 'function') {
          window.__phoneWs.onmessage({ data });
        }
      }, JSON.stringify(clean)).catch(() => {});
    });
    await phonePage.exposeFunction('__bridgeToTv', async (raw) => {
      let clean = null;
      try { clean = workerRemoteEvent(JSON.parse(raw)); } catch (e) {}
      if (!clean) return;
      await tvPage.evaluate((data) => {
        const ws = window.__wsInstances && window.__wsInstances[window.__wsInstances.length - 1];
        if (ws && typeof ws.onmessage === 'function') ws.onmessage({ data });
      }, JSON.stringify(clean)).catch(() => {});
    });

    // Setup phonePage
    await phonePage.addInitScript(() => {
      window.__phoneWs = null;
      window.WebSocket = class BridgePhoneWS {
        constructor(url) {
          this.url = url;
          this.readyState = 1;
          window.__phoneWs = this;
          setTimeout(() => { if (this.onopen) this.onopen(); }, 10);
        }
        send(data) {
          try {
            const m = JSON.parse(data);
            if (m.t === 'text' || m.t === 'key') window.__bridgeToTv(data);
          } catch (e) {}
        }
        close() { this.readyState = 3; }
      };
    });
    await phonePage.route('**/api/remote/pair', route => route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({ id: 'rem-1', token: 'tok-p', approved: true })
    }));
    await phonePage.goto(app.url, { waitUntil: 'domcontentloaded' });
    await phonePage.waitForFunction(() => window.LangaRemote && typeof window.LangaRemote.openPhoneRemote === 'function', { timeout: 10000 });
    await phonePage.waitForFunction(() => !document.querySelector('#langa-splash, .langa-splash'), { timeout: 10000 });
    await phonePage.evaluate(() => window.LangaRemote.openPhoneRemote('123456', true));
    await phonePage.waitForFunction(() => !!window.__phoneWs && typeof window.__phoneWs.onmessage === 'function', { timeout: 5000 });
    await phonePage.evaluate(() => {
      window.__phoneWs.onmessage({ data: JSON.stringify({ t: 'approved' }) });
    });

    // Setup tvPage with bridge
    await tvPage.addInitScript(() => {
      window.LANGA_ANDROID_TV = true;
      window.LANGA_SYNC_API = 'https://example.com';
      window.__wsSent = [];
      window.__wsInstances = [];
      window.WebSocket = class BridgeTvWS {
        constructor(url) {
          this.url = url;
          this.readyState = 1;
          window.__wsInstances.push(this);
          setTimeout(() => { if (this.onopen) this.onopen(); }, 10);
        }
        send(data) {
          try {
            const m = JSON.parse(data);
            window.__wsSent.push(m);
            if (m.t === 'focus') window.__bridgeToPhone(data);
          } catch (e) {}
        }
        close() { this.readyState = 3; }
      };
    });
    await tvPage.route('**/*', async (route) => {
      const u = new URL(route.request().url());
      if (u.host === 'example.com' && u.pathname.startsWith('/api/remote/decide')) {
        return route.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true }) });
      }
      if (u.host === 'example.com' && u.pathname === '/api/remote/session') {
        return route.fulfill({ contentType: 'application/json', body: JSON.stringify({ id: 'rem-1', code: '123456', token: 'tok-1', expiresAt: Date.now() + 600000 }) });
      }
      if (u.host !== 'langa-tv.test') return route.abort();
      if (u.pathname === '/api/tv-profile') {
        return route.fulfill({ contentType: 'application/json', body: JSON.stringify({ favorites: [], items: [], progress: {}, liveLatencyMode: 'balanced' }) });
      }
      if (u.pathname === '/api/tv-catalog') {
        return route.fulfill({ contentType: 'application/json', body: JSON.stringify({ items: [{ id: 'm1', name: 'Matrix', type: 'movie', group: 'Ficção', url: 'https://example.com/v/m1.m3u8' }], done: true, nextCursor: 0, snapshot: '1' }) });
      }
      if (u.pathname.startsWith('/api/')) return route.fulfill({ contentType: 'application/json', body: '{}' });
      const file = path.join(tvDir, u.pathname.slice(1));
      if (!file.startsWith(tvDir + path.sep) || !fs.existsSync(file)) return route.fulfill({ status: 404 });
      return route.fulfill({ path: file });
    });
    await tvPage.goto('http://langa-tv.test/index.html', { waitUntil: 'domcontentloaded' });
    await tvPage.waitForFunction(() => window.langaHomeReady === true && window.LangaRemote, { timeout: 10000 });
    await tvPage.evaluate(() => window.LangaRemote.openTvModal());
    await tvPage.waitForFunction(() => window.__wsInstances.length > 0 && typeof window.__wsInstances[window.__wsInstances.length - 1].onmessage === 'function', { timeout: 5000 });
    await tvPage.evaluate(() => {
      const ws = window.__wsInstances[window.__wsInstances.length - 1];
      ws.onmessage({ data: JSON.stringify({ t: 'request' }) });
    });
    await tvPage.waitForSelector('#tv-remote-confirm [data-allow-yes]', { timeout: 5000 });
    await tvPage.click('#tv-remote-confirm [data-allow-yes]');
    await tvPage.waitForFunction(() => { const b = document.getElementById('tv-remote-badge'); return b && !b.hidden; }, { timeout: 5000 });
    await tvPage.evaluate(() => { const m = document.getElementById('tv-remote-modal'); if (m) m.remove(); });

    // Acessibilidade e atributos mobile do input no celular
    const a11y = await phonePage.evaluate(() => {
      const lbl = document.querySelector('#phone-remote-modal [data-kbd-label]');
      const inp = document.querySelector('#phone-remote-modal [data-kbd-input]');
      return {
        labelId: lbl?.id,
        labelFor: lbl?.getAttribute('for'),
        inputId: inp?.id,
        labelledBy: inp?.getAttribute('aria-labelledby'),
        fontSize: parseFloat(getComputedStyle(inp).fontSize),
        autocapitalize: inp?.getAttribute('autocapitalize'),
        autocorrect: inp?.getAttribute('autocorrect'),
        spellcheck: inp?.spellcheck,
        enterkeyhint: inp?.getAttribute('enterkeyhint')
      };
    });
    assert.ok(a11y.inputId && a11y.labelFor === a11y.inputId, 'label deve ligar ao input via for/id');
    assert.equal(a11y.labelledBy, a11y.labelId);
    assert.ok(a11y.fontSize >= 16, 'fonte deve ser >= 16px para evitar zoom no iPhone');
    assert.equal(a11y.autocapitalize, 'off');
    assert.equal(a11y.autocorrect, 'off');
    assert.equal(a11y.spellcheck, false);
    assert.ok(a11y.enterkeyhint === 'go' || a11y.enterkeyhint === 'done');

    // A1) texto -> texto zera e não vaza
    await tvPage.evaluate(() => {
      const a = document.createElement('input');
      a.type = 'text'; a.setAttribute('aria-label', 'Campo A');
      const b = document.createElement('input');
      b.type = 'text'; b.setAttribute('aria-label', 'Campo B');
      document.body.appendChild(a); document.body.appendChild(b);
      window.__inpA = a; window.__inpB = b;
      a.focus();
    });
    await phonePage.waitForFunction(() => {
      const box = document.querySelector('#phone-remote-modal [data-kbd-box]');
      const lbl = document.querySelector('#phone-remote-modal [data-kbd-label]');
      return box && !box.hidden && lbl?.textContent === 'Campo A';
    }, { timeout: 5000 });
    await phonePage.fill('#phone-remote-modal [data-kbd-input]', 'abc');
    await tvPage.waitForFunction(() => window.__inpA.value === 'abc', { timeout: 5000 });

    await tvPage.evaluate(() => window.__inpB.focus());
    await phonePage.waitForFunction(() => {
      const lbl = document.querySelector('#phone-remote-modal [data-kbd-label]');
      const inp = document.querySelector('#phone-remote-modal [data-kbd-input]');
      return lbl?.textContent === 'Campo B' && inp?.value === '';
    }, { timeout: 5000 });
    await phonePage.type('#phone-remote-modal [data-kbd-input]', 'd');
    await tvPage.waitForFunction(() => window.__inpB.value === 'd', { timeout: 5000 });
    assert.equal(await tvPage.evaluate(() => window.__inpB.value), 'd');

    // A2) senha -> senha não vaza
    await tvPage.evaluate(() => {
      const p1 = document.createElement('input');
      p1.type = 'password'; p1.setAttribute('aria-label', 'Senha atual');
      const p2 = document.createElement('input');
      p2.type = 'password'; p2.setAttribute('aria-label', 'Nova senha');
      document.body.appendChild(p1); document.body.appendChild(p2);
      window.__p1 = p1; window.__p2 = p2;
      p1.focus();
    });
    await phonePage.waitForFunction(() => {
      const lbl = document.querySelector('#phone-remote-modal [data-kbd-label]');
      const inp = document.querySelector('#phone-remote-modal [data-kbd-input]');
      return lbl?.textContent === 'Senha atual' && inp?.type === 'password' && inp?.value === '';
    }, { timeout: 5000 });
    await phonePage.type('#phone-remote-modal [data-kbd-input]', 's3cret');
    await tvPage.waitForFunction(() => window.__p1.value === 's3cret', { timeout: 5000 });

    await tvPage.evaluate(() => window.__p2.focus());
    await phonePage.waitForFunction(() => {
      const lbl = document.querySelector('#phone-remote-modal [data-kbd-label]');
      const inp = document.querySelector('#phone-remote-modal [data-kbd-input]');
      return lbl?.textContent === 'Nova senha' && inp?.type === 'password' && inp?.value === '';
    }, { timeout: 5000 });
    await phonePage.type('#phone-remote-modal [data-kbd-input]', 'X');
    await tvPage.waitForFunction(() => window.__p2.value === 'X', { timeout: 5000 });
    assert.equal(await tvPage.evaluate(() => window.__p2.value), 'X');
    await tvPage.evaluate(() => { window.__inpA.remove(); window.__inpB.remove(); window.__p1.remove(); window.__p2.remove(); });

    // B + F) Grade da TV (Apagar/Limpar) atualiza celular, digitar depois não ressuscita texto antigo, e focus() não roda a cada tecla
    await tvPage.click('#tv-global-search');
    await tvPage.waitForSelector('#tv-search-keyboard', { timeout: 5000 });
    await phonePage.waitForFunction(() => document.querySelector('#phone-remote-modal [data-kbd-label]')?.textContent === 'Buscar', { timeout: 5000 });
    await phonePage.fill('#phone-remote-modal [data-kbd-input]', 'matri');
    await tvPage.waitForFunction(() => document.getElementById('tv-search-output')?.textContent === 'matri', { timeout: 5000 });
    await phonePage.waitForTimeout(1050);

    // Instrument focus() on phone input
    await phonePage.evaluate(() => {
      const inp = document.querySelector('#phone-remote-modal [data-kbd-input]');
      window.__kbdFocusCalls = 0;
      const orig = inp.focus.bind(inp);
      inp.focus = function() { window.__kbdFocusCalls++; return orig(); };
    });

    // Click X, X, Apagar, Limpar on TV search keyboard
    await tvPage.evaluate(() => {
      const btns = Array.from(document.querySelectorAll('#tv-search-keyboard button'));
      const find = (t) => btns.find(b => b.textContent.trim() === t);
      find('X')?.click();
      find('X')?.click();
      find('Apagar')?.click();
      find('Limpar')?.click();
    });
    await tvPage.waitForFunction(() => document.getElementById('tv-search-output')?.textContent === 'O que vamos assistir?', { timeout: 5000 });
    await phonePage.waitForFunction(() => document.querySelector('#phone-remote-modal [data-kbd-input]')?.value === '', { timeout: 5000 });
    const focusCallsDuringGrid = await phonePage.evaluate(() => window.__kbdFocusCalls);
    assert.equal(focusCallsDuringGrid, 0, 'focus() do celular não deve ser chamado a cada tecla da grade');

    await phonePage.type('#phone-remote-modal [data-kbd-input]', 'a');
    await tvPage.waitForFunction(() => document.getElementById('tv-search-output')?.textContent === 'a', { timeout: 5000 });
    assert.equal(await tvPage.evaluate(() => document.getElementById('tv-search-output')?.textContent), 'a');

    // C) Adicionar lista: URL e Xtream (usuário e senha) recebem texto do celular, senha secure sem valor
    await tvPage.evaluate(() => window.langaOpenSources('url'));
    await tvPage.waitForSelector('#source-panel form', { timeout: 5000 });
    await tvPage.evaluate(() => {
      const labels = Array.from(document.querySelectorAll('#source-panel label'));
      const ch = labels.find(l => l.textContent.includes('Canais e rádios'));
      ch?.querySelector('button')?.click();
    });
    await tvPage.waitForSelector('#source-panel .source-keyboard', { timeout: 5000 });
    await phonePage.waitForFunction(() => {
      const box = document.querySelector('#phone-remote-modal [data-kbd-box]');
      const lbl = document.querySelector('#phone-remote-modal [data-kbd-label]');
      return box && !box.hidden && lbl?.textContent === 'Canais e rádios';
    }, { timeout: 5000 });
    await phonePage.fill('#phone-remote-modal [data-kbd-input]', 'https://example.com/canais.m3u');
    await tvPage.waitForFunction(() => document.querySelector('#source-panel .source-keyboard-value')?.textContent === 'https://example.com/canais.m3u', { timeout: 5000 });
    if (captureDir) {
      await phonePage.screenshot({ path: path.join(captureDir, 'phone-remote-source-url-390.png') });
      await tvPage.screenshot({ path: path.join(captureDir, 'tv-source-url-1920.png') });
    }
    await phonePage.click('#phone-remote-modal [data-kbd-enter]');
    await tvPage.waitForFunction(() => document.querySelector('#source-panel input[name="channels"]')?.value === 'https://example.com/canais.m3u', { timeout: 5000 });

    // Xtream usuário e senha
    await tvPage.evaluate(() => {
      window.langaOpenSources();
    });
    await tvPage.waitForSelector('#source-panel .source-actions button', { timeout: 5000 });
    await tvPage.evaluate(() => {
      const btn = Array.from(document.querySelectorAll('#source-panel button')).find(b => b.textContent.trim() === 'Xtream Codes');
      btn?.click();
    });
    await tvPage.waitForSelector('#source-panel input[name="username"]', { state: 'attached', timeout: 5000 });
    // Usuário
    await tvPage.evaluate(() => {
      const lbl = Array.from(document.querySelectorAll('#source-panel label')).find(l => l.textContent.includes('Usuário'));
      lbl?.querySelector('button')?.click();
    });
    await phonePage.waitForFunction(() => document.querySelector('#phone-remote-modal [data-kbd-label]')?.textContent === 'Usuário', { timeout: 5000 });
    await phonePage.fill('#phone-remote-modal [data-kbd-input]', 'joao');
    await phonePage.click('#phone-remote-modal [data-kbd-enter]');
    await tvPage.waitForFunction(() => document.querySelector('#source-panel input[name="username"]')?.value === 'joao', { timeout: 5000 });

    // Senha (secure sem valor) + Limpar na TV zera o celular (não concatena senha antiga)
    await tvPage.evaluate(() => {
      const lbl = Array.from(document.querySelectorAll('#source-panel label')).find(l => l.textContent.includes('Senha'));
      lbl?.querySelector('button')?.click();
    });
    await phonePage.waitForFunction(() => {
      const lbl = document.querySelector('#phone-remote-modal [data-kbd-label]');
      const inp = document.querySelector('#phone-remote-modal [data-kbd-input]');
      return lbl?.textContent === 'Senha' && inp?.type === 'password' && inp?.value === '';
    }, { timeout: 5000 });
    await phonePage.fill('#phone-remote-modal [data-kbd-input]', 's3cr3tXtr');
    await tvPage.waitForFunction(() => document.querySelector('#source-panel .source-keyboard-value')?.textContent === '•••••••••', { timeout: 5000 });
    await tvPage.evaluate(() => {
      const btn = Array.from(document.querySelectorAll('#source-panel .source-actions button')).find(b => b.textContent.trim() === 'Limpar');
      btn?.click();
    });
    await phonePage.waitForFunction(() => document.querySelector('#phone-remote-modal [data-kbd-input]')?.value === '', { timeout: 5000 });
    await phonePage.type('#phone-remote-modal [data-kbd-input]', 'novaS');
    await phonePage.click('#phone-remote-modal [data-kbd-enter]');
    await tvPage.waitForFunction(() => document.querySelector('#source-panel input[name="password"]')?.value === 'novaS', { timeout: 5000 });
    await phonePage.waitForFunction(() => document.querySelector('#phone-remote-modal [data-kbd-box]')?.hidden === true, { timeout: 5000 });

    // Plano B sem fid: senha -> senha com o mesmo rótulo zera o celular
    await phonePage.evaluate(() => {
      window.__phoneWs.onmessage({ data: JSON.stringify({ t: 'focus', text: true, label: 'Senha', value: '', secure: true }) });
    });
    await phonePage.waitForFunction(() => document.querySelector('#phone-remote-modal [data-kbd-input]')?.value === '', { timeout: 5000 });
    await phonePage.type('#phone-remote-modal [data-kbd-input]', 'antiga');
    await phonePage.evaluate(() => {
      window.__phoneWs.onmessage({ data: JSON.stringify({ t: 'focus', text: true, label: 'Senha', value: '', secure: true }) });
    });
    await phonePage.waitForFunction(() => document.querySelector('#phone-remote-modal [data-kbd-input]')?.value === '', { timeout: 5000 });
  } finally {
    await tvPage.close();
    await phonePage.close();
  }
});

test('1.5.12 Latência: digitar rápido no celular com atraso de 300ms TV->celular não perde letras (30, 80 e 120ms)', async () => {
  const tvPage = await browser.newPage({ viewport: { width: 1920, height: 1080 }, reducedMotion: 'reduce' });
  const phonePage = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
  try {
    await tvPage.exposeFunction('__bridgeToPhone', async (raw) => {
      let clean = null;
      try { clean = workerTvEvent(JSON.parse(raw)); } catch (e) {}
      if (!clean) return;
      setTimeout(() => {
        phonePage.evaluate((data) => {
          if (window.__phoneWs && typeof window.__phoneWs.onmessage === 'function') {
            window.__phoneWs.onmessage({ data });
          }
        }, JSON.stringify(clean)).catch(() => {});
      }, 300);
    });
    await phonePage.exposeFunction('__bridgeToTv', async (raw) => {
      let clean = null;
      try { clean = workerRemoteEvent(JSON.parse(raw)); } catch (e) {}
      if (!clean) return;
      await tvPage.evaluate((data) => {
        const ws = window.__wsInstances && window.__wsInstances[window.__wsInstances.length - 1];
        if (ws && typeof ws.onmessage === 'function') ws.onmessage({ data });
      }, JSON.stringify(clean)).catch(() => {});
    });

    await phonePage.addInitScript(() => {
      window.__phoneWs = null;
      window.WebSocket = class LatPhoneWS {
        constructor(url) {
          this.url = url; this.readyState = 1; window.__phoneWs = this;
          setTimeout(() => { if (this.onopen) this.onopen(); }, 10);
        }
        send(data) {
          try { const m = JSON.parse(data); if (m.t === 'text' || m.t === 'key') window.__bridgeToTv(data); } catch (e) {}
        }
        close() { this.readyState = 3; }
      };
    });
    await phonePage.route('**/api/remote/pair', route => route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({ id: 'rem-lat', token: 'tok-lat', approved: true })
    }));
    await phonePage.goto(app.url, { waitUntil: 'domcontentloaded' });
    await phonePage.waitForFunction(() => window.LangaRemote && typeof window.LangaRemote.openPhoneRemote === 'function', { timeout: 10000 });
    await phonePage.waitForFunction(() => !document.querySelector('#langa-splash, .langa-splash'), { timeout: 10000 });
    await phonePage.evaluate(() => window.LangaRemote.openPhoneRemote('123456', true));
    await phonePage.waitForFunction(() => !!window.__phoneWs && typeof window.__phoneWs.onmessage === 'function', { timeout: 5000 });
    await phonePage.evaluate(() => { window.__phoneWs.onmessage({ data: JSON.stringify({ t: 'approved' }) }); });

    await tvPage.addInitScript(() => {
      window.LANGA_ANDROID_TV = true;
      window.LANGA_SYNC_API = 'https://example.com';
      window.__wsInstances = [];
      window.WebSocket = class LatTvWS {
        constructor(url) {
          this.url = url; this.readyState = 1; window.__wsInstances.push(this);
          setTimeout(() => { if (this.onopen) this.onopen(); }, 10);
        }
        send(data) {
          try { const m = JSON.parse(data); if (m.t === 'focus') window.__bridgeToPhone(data); } catch (e) {}
        }
        close() { this.readyState = 3; }
      };
    });
    await tvPage.route('**/*', async (route) => {
      const u = new URL(route.request().url());
      if (u.host === 'example.com' && u.pathname.startsWith('/api/remote/decide')) return route.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true }) });
      if (u.host === 'example.com' && u.pathname === '/api/remote/session') return route.fulfill({ contentType: 'application/json', body: JSON.stringify({ id: 'rem-lat', code: '123456', token: 'tok-1', expiresAt: Date.now() + 600000 }) });
      if (u.host !== 'langa-tv.test') return route.abort();
      if (u.pathname === '/api/tv-profile') return route.fulfill({ contentType: 'application/json', body: JSON.stringify({ favorites: [], items: [], progress: {}, liveLatencyMode: 'balanced' }) });
      if (u.pathname === '/api/tv-catalog') return route.fulfill({ contentType: 'application/json', body: JSON.stringify({ items: [{ id: 'm1', name: 'Matrix', type: 'movie', group: 'Ficção', url: 'https://example.com/v/m1.m3u8' }], done: true, nextCursor: 0, snapshot: '1' }) });
      if (u.pathname.startsWith('/api/')) return route.fulfill({ contentType: 'application/json', body: '{}' });
      const file = path.join(tvDir, u.pathname.slice(1));
      if (!file.startsWith(tvDir + path.sep) || !fs.existsSync(file)) return route.fulfill({ status: 404 });
      return route.fulfill({ path: file });
    });
    await tvPage.goto('http://langa-tv.test/index.html', { waitUntil: 'domcontentloaded' });
    await tvPage.waitForFunction(() => window.langaHomeReady === true && window.LangaRemote, { timeout: 10000 });
    await tvPage.evaluate(() => window.LangaRemote.openTvModal());
    await tvPage.waitForFunction(() => window.__wsInstances.length > 0 && typeof window.__wsInstances[window.__wsInstances.length - 1].onmessage === 'function', { timeout: 5000 });
    await tvPage.evaluate(() => { window.__wsInstances[window.__wsInstances.length - 1].onmessage({ data: JSON.stringify({ t: 'request' }) }); });
    await tvPage.waitForSelector('#tv-remote-confirm [data-allow-yes]', { timeout: 5000 });
    await tvPage.click('#tv-remote-confirm [data-allow-yes]');
    await tvPage.waitForFunction(() => { const b = document.getElementById('tv-remote-badge'); return b && !b.hidden; }, { timeout: 5000 });
    await tvPage.evaluate(() => { const m = document.getElementById('tv-remote-modal'); if (m) m.remove(); });

    await tvPage.click('#tv-global-search');
    await tvPage.waitForSelector('#tv-search-keyboard', { timeout: 5000 });
    await phonePage.waitForFunction(() => document.querySelector('#phone-remote-modal [data-kbd-label]')?.textContent === 'Buscar', { timeout: 5000 });

    const expected = 'abcdefghijklmnop';
    for (const delay of [30, 80, 120]) {
      await phonePage.fill('#phone-remote-modal [data-kbd-input]', '');
      await tvPage.waitForFunction(() => document.getElementById('tv-search-output')?.textContent === 'O que vamos assistir?', { timeout: 5000 });
      await phonePage.type('#phone-remote-modal [data-kbd-input]', expected, { delay });
      await phonePage.waitForTimeout(450);
      const tvVal = await tvPage.evaluate(() => document.getElementById('tv-search-output')?.textContent);
      const phoneVal = await phonePage.evaluate(() => document.querySelector('#phone-remote-modal [data-kbd-input]')?.value);
      assert.equal(tvVal, expected, `TV perdeu letras com delay=${delay}ms: ${tvVal}`);
      assert.equal(phoneVal, expected, `Celular perdeu letras com delay=${delay}ms: ${phoneVal}`);
    }
  } finally {
    await tvPage.close();
    await phonePage.close();
  }
});
