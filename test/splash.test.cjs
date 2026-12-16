const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { chromium } = require('playwright');
const { createServer } = require('../server.cjs');

const root = path.join(__dirname, '..');
const captureDir = process.env.LANGA_SPLASH_CAPTURES;
const overlay = '.langa-splash';
let browser, app, data;

test.before(async () => {
  data = fs.mkdtempSync(path.join(os.tmpdir(), 'langa-splash-'));
  app = await createServer({ dataDir: data, startupDelayMs: 60000 });
  browser = await chromium.launch();
  if (captureDir) fs.mkdirSync(captureDir, { recursive: true });
});

test.after(async () => {
  if (browser) await browser.close();
  if (app) await app.close();
  if (data) fs.rmSync(data, { recursive: true, force: true });
});

async function screenshot(page, name) {
  if (captureDir) await page.screenshot({ path: path.join(captureDir, name + '.png') });
}

for (const [width, height] of [[360, 800], [1440, 900]]) {
  test('Abertura no desktop em ' + width + ' px é única e deixa foco útil', async () => {
    const page = await browser.newPage({ viewport: { width, height }, isMobile: width === 360, hasTouch: width === 360 });
    try {
      await page.goto(app.url, { waitUntil: 'domcontentloaded' });
      await page.locator(overlay).waitFor();
      await page.locator(overlay).waitFor({ state: 'detached' });
      await page.waitForFunction(() => !document.querySelector('#main .skeleton'));
      const home = 'button[data-page=home]';
      await page.waitForFunction(selector => document.activeElement.matches(selector), home);
      await screenshot(page, 'motor-a-' + width + '-foco');
      await page.evaluate(() => { location.hash = 'settings'; });
      assert.equal(await page.evaluate(() => window.LangaSplash.mount()), false);
      assert.equal(await page.locator(overlay).count(), 0);
      await page.reload({ waitUntil: 'domcontentloaded' });
      await page.locator(overlay).waitFor();
    } finally {
      await page.close();
    }
  });
}

test('Abertura na TV em 720p consome OK até soltar e preserva o foco do controle', async () => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  try {
    const tv = path.join(root, 'samsung');
    await page.route('**/*', async route => {
      const url = new URL(route.request().url());
      if (url.host !== 'langa-tv.test') return route.abort();
      const file = path.join(tv, url.pathname.slice(1));
      if (!file.startsWith(tv + path.sep) || !fs.existsSync(file)) return route.fulfill({ status: 404 });
      return route.fulfill({ path: file });
    });
    await page.goto('http://langa-tv.test/index.html', { waitUntil: 'domcontentloaded' });
    await page.locator(overlay + '.langa-splash--running').waitFor();
    await page.evaluate(() => {
      window.splashKeyLog = [];
      for (const type of ['keydown', 'keyup']) document.addEventListener(type, event => window.splashKeyLog.push(event.type), true);
    });
    await page.keyboard.down('Enter');
    await page.keyboard.down('Enter');
    await page.keyboard.up('Enter');
    assert.equal(await page.locator(overlay).count(), 0);
    assert.deepEqual(await page.evaluate(() => window.splashKeyLog), []);
    await page.waitForFunction(() => document.activeElement && document.activeElement.dataset && document.activeElement.dataset.section === 'home');
    const after = await page.evaluate(() => ({
      text: document.activeElement.textContent, section: document.activeElement.dataset.section,
    }));
    assert.equal(after.section, 'home');
    assert.ok(after.text && after.text.trim().length > 0);
    await screenshot(page, 'motor-b-720p-foco');
    await page.keyboard.press('Tab');
    assert.deepEqual(await page.evaluate(() => window.splashKeyLog), ['keydown', 'keyup']);
  } finally {
    await page.close();
  }
});

test('Movimento reduzido tem só um fade de 500 ms no app', async () => {
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  try {
    await page.goto(app.url, { waitUntil: 'domcontentloaded' });
    assert.deepEqual(await page.locator(overlay).evaluate(el => ({
      name: getComputedStyle(el).animationName,
      duration: getComputedStyle(el).animationDuration,
      parts: Array.from(el.querySelectorAll('g, path, rect')).map(node => getComputedStyle(node).animationName),
      outlinesOpacity: Array.from(el.querySelectorAll('.langa-outline, .langa-play-outline')).map(node => getComputedStyle(node).opacity),
    })), { name: 'langa-short-fade', duration: '0.5s', parts: Array(7).fill('none'), outlinesOpacity: ['0', '0'] });
    await page.locator(overlay).waitFor({ state: 'detached' });
  } finally {
    await page.close();
  }
});

test('Abertura desenha o contorno do L e do play com stroke-dashoffset', async () => {
  const page = await browser.newPage({ viewport: { width: 360, height: 800 }, isMobile: true, hasTouch: true });
  try {
    await page.goto(app.url, { waitUntil: 'domcontentloaded' });
    await page.locator(overlay + '.langa-splash--running').waitFor();
    const outlines = await page.locator(overlay).evaluate(el => {
      const l = el.querySelector('.langa-outline');
      const play = el.querySelector('.langa-play-outline');
      return {
        hasL: !!l,
        hasPlay: !!play,
        lAnim: l ? getComputedStyle(l).animationName : '',
        playAnim: play ? getComputedStyle(play).animationName : '',
        lDash: l ? getComputedStyle(l).strokeDasharray : '',
        playDash: play ? getComputedStyle(play).strokeDasharray : '',
      };
    });
    assert.equal(outlines.hasL, true);
    assert.equal(outlines.hasPlay, true);
    assert.match(outlines.lAnim, /langa-draw/);
    assert.match(outlines.playAnim, /langa-play-draw/);
    assert.match(outlines.lDash, /608/);
    assert.match(outlines.playDash, /220/);
  } finally {
    await page.close();
  }
});

test('Palavra LangaTV cabe inteira no viewBox e fica centralizada em celular retrato e paisagem', async () => {
  for (const [width, height] of [[360, 800], [390, 844], [844, 390]]) {
    const page = await browser.newPage({ viewport: { width, height }, isMobile: true, hasTouch: true });
    try {
      await page.goto(app.url, { waitUntil: 'domcontentloaded' });
      await page.locator(overlay).waitFor();
      const metrics = await page.locator(overlay + ' .langa-logo').evaluate(logo => {
        const svg = logo.querySelector('svg');
        const vb = svg.viewBox.baseVal;
        const word = logo.querySelector('.langa-word').getBBox();
        const rect = logo.getBoundingClientRect();
        return {
          vbWidth: vb.width,
          vbHeight: vb.height,
          wordLeft: word.x,
          wordRight: word.x + word.width,
          wordTop: word.y,
          wordBottom: word.y + word.height,
          svgLeft: rect.left,
          svgRight: rect.right,
          svgWidth: rect.width,
          svgHeight: rect.height,
          vw: window.innerWidth,
          vh: window.innerHeight,
        };
      });
      assert.ok(metrics.wordLeft >= 0, 'palavra começa dentro do viewBox');
      assert.ok(metrics.wordRight <= metrics.vbWidth, `palavra (${metrics.wordRight}) cabe no viewBox (${metrics.vbWidth})`);
      assert.ok(metrics.wordTop >= 0 && metrics.wordBottom <= metrics.vbHeight, 'palavra cabe na altura do viewBox');
      assert.ok(metrics.svgLeft >= 0 && metrics.svgRight <= metrics.vw, 'SVG não transborda a largura da tela');
      assert.ok(metrics.svgHeight <= metrics.vh * 0.5, 'SVG respeita a altura da tela');
      const centerDiff = Math.abs((metrics.svgLeft + metrics.svgRight) / 2 - metrics.vw / 2);
      assert.ok(centerDiff <= 2, `SVG centralizado (diferença ${centerDiff}px)`);
    } finally {
      await page.close();
    }
  }
});

test('Logo completa (ladrilho + palavra) fica no centro óptico do viewBox', async () => {
  const page = await browser.newPage({ viewport: { width: 360, height: 800 }, isMobile: true, hasTouch: true });
  try {
    await page.goto(app.url, { waitUntil: 'domcontentloaded' });
    await page.locator(overlay).waitFor();
    const m = await page.locator(overlay + ' .langa-logo').evaluate(logo => {
      const vb = logo.querySelector('svg').viewBox.baseVal;
      const tile = logo.querySelector('.langa-tile').getBBox();
      const word = logo.querySelector('.langa-word text').getBBox();
      const left = Math.min(tile.x, word.x);
      const right = Math.max(tile.x + tile.width, word.x + word.width);
      return { left, right, vbLeft: vb.x, vbRight: vb.x + vb.width, center: (left + right) / 2, vbCenter: vb.x + vb.width / 2 };
    });
    assert.ok(m.left >= m.vbLeft && m.right <= m.vbRight, 'logo inteira dentro do viewBox');
    assert.ok(Math.abs(m.center - m.vbCenter) <= 2, `logo centralizada (diferença ${m.center - m.vbCenter})`);
  } finally {
    await page.close();
  }
});

test('Palavra LangaTV mantém largura fixa e não corta com fonte larga ou estreita', async () => {
  const page = await browser.newPage({ viewport: { width: 360, height: 800 }, isMobile: true, hasTouch: true });
  try {
    await page.goto(app.url, { waitUntil: 'domcontentloaded' });
    await page.locator(overlay).waitFor();
    for (const family of ['Verdana, sans-serif', '"Arial Narrow", "Roboto Condensed", sans-serif']) {
      const box = await page.locator(overlay + ' .langa-logo').evaluate((logo, font) => {
        const text = logo.querySelector('.langa-word text');
        text.setAttribute('font-family', font);
        const vb = logo.querySelector('.langa-word-layer').viewBox.baseVal;
        const b = text.getBBox();
        return { x: b.x, width: b.width, right: b.x + b.width, vbWidth: vb.width };
      }, family);
      assert.ok(box.right <= box.vbWidth, `${family}: ${box.right} <= ${box.vbWidth}`);
      assert.ok(box.width >= 420 && box.width <= 436, `${family}: largura fixa esperada (~430), veio ${box.width}`);
    }
  } finally {
    await page.close();
  }
});

test('Deslize da logo e do nome acontece em camadas próprias, sem camada dentro do SVG', async () => {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 2 });
  try {
    await page.goto(app.url, { waitUntil: 'domcontentloaded' });
    await page.locator(overlay + '.langa-splash--running').waitFor();
    const m = await page.locator(overlay + ' .langa-logo').evaluate(logo => {
      const mark = logo.querySelector('.langa-mark-layer');
      const word = logo.querySelector('.langa-word-layer');
      const inner = Array.from(logo.querySelectorAll('svg *')).map(node => getComputedStyle(node).willChange);
      const box = el => { const r = el.getBoundingClientRect(); return [r.width, r.height].map(Math.round); };
      for (const a of document.getAnimations()) { a.pause(); a.currentTime = 1180; }
      const start = mark.getBoundingClientRect().left - logo.getBoundingClientRect().left;
      const unit = logo.getBoundingClientRect().width / mark.viewBox.baseVal.width;
      for (const a of document.getAnimations()) a.currentTime = 1700;
      return {
        markAnim: getComputedStyle(mark).animationName,
        wordAnim: getComputedStyle(word).animationName,
        markWill: getComputedStyle(mark).willChange,
        inner: inner.filter(v => v !== 'auto'),
        sameBox: JSON.stringify(box(mark)) === JSON.stringify(box(word)) && JSON.stringify(box(mark)) === JSON.stringify(box(logo)),
        sameViewBox: mark.getAttribute('viewBox') === word.getAttribute('viewBox'),
        startUnits: start / unit,
        endMark: getComputedStyle(mark).transform,
        endWord: getComputedStyle(word).transform,
      };
    });
    assert.equal(m.markAnim, 'langa-align');
    assert.equal(m.wordAnim, 'langa-word');
    assert.match(m.markWill, /transform/);
    assert.deepEqual(m.inner, []);
    assert.equal(m.sameBox, true);
    assert.equal(m.sameViewBox, true);
    assert.ok(Math.abs(m.startUnits - 231) < 0.5, 'logo começa 231 unidades à direita, veio ' + m.startUnits);
    assert.ok(/^(none|matrix\(1, 0, 0, 1, 0, 0\))$/.test(m.endMark), m.endMark);
    assert.ok(/^(none|matrix\(1, 0, 0, 1, 0, 0\))$/.test(m.endWord), m.endWord);
  } finally {
    await page.close();
  }
});

test('Entrada Android TV consome a tecla nativa e suas repetições até a soltura', async () => {
  const page = await browser.newPage();
  try {
    await page.goto(app.url, { waitUntil: 'domcontentloaded' });
    assert.deepEqual(await page.evaluate(() => {
      const key = window.LangaSplash.nativeKey;
      return [
        key('android-23', 'down'), key('android-23', 'down'),
        key('android-23', 'up'), key('android-23', 'down'),
      ];
    }), [true, true, true, false]);
    assert.equal(await page.locator(overlay).count(), 0);
  } finally {
    await page.close();
  }
});

test('Roku mantém a abertura no foco até a soltura da tecla que pulou', () => {
  const result = spawnSync(process.execPath, [
    'node_modules/@rokucommunity/brs/bin/cli.js',
    'roku/components/LangaSplash.brs',
    'test/roku-splash.brs',
  ], { cwd: root, encoding: 'utf8', windowsHide: true });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /ROKU_SPLASH_OK/);
});
