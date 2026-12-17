const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const root = path.join(__dirname, '..');
const tvDir = path.join(root, 'samsung');
const captureDir = process.env.LANGA_CAPTURE_1512 || '';

function posterSvg(title, bg1, bg2) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="480" viewBox="0 0 320 480"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${bg1}"/><stop offset="100%" stop-color="${bg2}"/></linearGradient></defs><rect width="320" height="480" fill="url(#g)"/><text x="160" y="250" font-family="sans-serif" font-size="24" font-weight="700" fill="#fff" text-anchor="middle">${title}</text></svg>`;
  return 'data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64');
}

let browser;
test.before(async () => {
  browser = await chromium.launch();
  if (captureDir) fs.mkdirSync(captureDir, { recursive: true });
});
test.after(async () => {
  if (browser) await browser.close();
});

async function setupTvPage(width, height, opts = {}) {
  const page = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' });
  await page.addInitScript((o) => {
    window.LANGA_ANDROID_TV = true;
    window.LANGA_SYNC_API = 'https://example.com';
    if (o.progress) localStorage.setItem('langa-tv-progress', JSON.stringify(o.progress));
  }, opts);
  await page.route('**/*', async (route) => {
    const u = new URL(route.request().url());
    if (u.host === 'example.com' && u.pathname === '/api/sync/create') {
      return route.fulfill({ contentType: 'application/json', body: JSON.stringify({ id: 'sync-1', code: '451206', expiresAt: Date.now() + 600000 }) });
    }
    if (u.host !== 'langa-tv.test') return route.abort();
    if (u.pathname === '/api/tv-profile') {
      return route.fulfill({ contentType: 'application/json', body: JSON.stringify({ favorites: [], items: opts.items || [], progress: opts.progress || {}, liveLatencyMode: 'balanced' }) });
    }
    if (u.pathname.startsWith('/api/')) return route.fulfill({ contentType: 'application/json', body: '{}' });
    const file = path.join(tvDir, u.pathname.slice(1));
    if (!file.startsWith(tvDir + path.sep) || !fs.existsSync(file)) return route.fulfill({ status: 404 });
    return route.fulfill({ path: file });
  });
  await page.goto('http://langa-tv.test/index.html', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.langaHomeReady === true, { timeout: 10000 });
  return page;
}

for (const [w, h] of [[1920, 1080], [1280, 720], [960, 540]]) {
  test(`TV boas-vindas (estado vazio) cabe inteiro sem corte em ${w}x${h}`, async () => {
    const page = await setupTvPage(w, h);
    try {
      await page.waitForSelector('.source-welcome:not([hidden])', { timeout: 8000 });
      await page.waitForTimeout(250);
      const m = await page.evaluate(() => {
        const welcome = document.querySelector('.source-welcome');
        const note = welcome.querySelector('.source-welcome-note');
        const lastNotice = welcome.querySelector('.player-notice p:last-child');
        const syncCard = welcome.querySelector('.tv-sync-card');
        const search = document.getElementById('tv-global-search');
        const profile = document.getElementById('tv-profile');
        const addBtn = welcome.querySelector('[data-welcome-add]');
        const urlBtn = welcome.querySelector('[data-welcome-url]');
        const newCodeBtn = welcome.querySelector('.tv-sync-card button');
        return {
          vh: window.innerHeight,
          welcomeRect: welcome.getBoundingClientRect(),
          noteRect: note.getBoundingClientRect(),
          lastNoticeRect: lastNotice.getBoundingClientRect(),
          syncRect: syncCard ? syncCard.getBoundingClientRect() : null,
          searchRect: search.getBoundingClientRect(),
          profileRect: profile.getBoundingClientRect(),
          canFocusAdd: !!addBtn && addBtn.getClientRects().length > 0,
          canFocusUrl: !!urlBtn && urlBtn.getClientRects().length > 0,
          canFocusCode: !newCodeBtn || newCodeBtn.getClientRects().length > 0
        };
      });
      assert.ok(m.welcomeRect.top >= m.searchRect.bottom - 1, `welcome.top (${m.welcomeRect.top}) deve ficar abaixo de Buscar (${m.searchRect.bottom})`);
      assert.ok(m.welcomeRect.top >= m.profileRect.bottom - 1, `welcome.top (${m.welcomeRect.top}) deve ficar abaixo de Perfil (${m.profileRect.bottom})`);
      assert.ok(m.noteRect.bottom <= m.vh, `frase final (${m.noteRect.bottom}) deve caber na viewport (${m.vh})`);
      assert.ok(m.lastNoticeRect.bottom <= m.vh, `último aviso (${m.lastNoticeRect.bottom}) deve caber na viewport (${m.vh})`);
      if (m.syncRect) assert.ok(m.syncRect.bottom <= m.vh, `cartão sync (${m.syncRect.bottom}) deve caber na viewport (${m.vh})`);
      assert.equal(m.canFocusAdd, true);
      assert.equal(m.canFocusUrl, true);
      assert.equal(m.canFocusCode, true);
      if (captureDir) await page.screenshot({ path: path.join(captureDir, `welcome-${w}.png`) });
    } finally {
      await page.close();
    }
  });
}

test('TV Início com conteúdo em 1920x1080 mantém banner compacto abaixo do topo e clamp na sinopse', async () => {
  const movies = [
    { id: 'm1', name: 'A Origem', type: 'movie', group: 'Ficção', logo: posterSvg('A Origem', '#14213d', '#fca311'), url: 'https://example.com/v/m1.m3u8' },
    { id: 'm2', name: 'Blade Runner', type: 'movie', group: 'Ficção', logo: posterSvg('Blade Runner', '#2b2d42', '#d90429'), url: 'https://example.com/v/m2.m3u8' },
    { id: 'm3', name: 'O Regresso', type: 'movie', group: 'Drama', logo: posterSvg('O Regresso', '#1b4332', '#52b788'), url: 'https://example.com/v/m3.m3u8' },
    { id: 'm4', name: 'Mad Max', type: 'movie', group: 'Ação', logo: posterSvg('Mad Max', '#6a040f', '#f48c06'), url: 'https://example.com/v/m4.m3u8' },
    { id: 'm5', name: 'Parasita', type: 'movie', group: 'Suspense', logo: posterSvg('Parasita', '#240046', '#7b2cbf'), url: 'https://example.com/v/m5.m3u8' }
  ];
  const progress = {
    'ep-1': { time: 1200, duration: 2500, updated: Date.now() - 1000, item: { id: 'ep-1', name: 'O Mentalista · T3 E10', seriesName: 'O Mentalista', type: 'series', season: 3, episode: 10, logo: posterSvg('O Mentalista', '#1d3557', '#457b9d'), url: 'https://example.com/v/ep1.m3u8' } }
  };
  const page = await setupTvPage(1920, 1080, { progress, items: [progress['ep-1'].item] });
  try {
    await page.evaluate(async (list) => {
      window.LangaSources.sources = async () => [{ id: 'src-1', name: 'Lista', type: 'm3u', url: 'https://example.com/list.m3u', enabled: true, items: list }];
      window.loadPreview = async () => list;
      if (window.langaUpdateWelcome) await window.langaUpdateWelcome();
      if (window.langaInvalidateHome) window.langaInvalidateHome();
    }, movies);
    await page.waitForFunction(() => document.querySelectorAll('#tv-movies button').length >= 5, { timeout: 8000 });
    const m = await page.evaluate(() => {
      const hero = document.querySelector('.tv-hero');
      const heroP = hero.querySelector('p');
      const search = document.getElementById('tv-global-search');
      return {
        heroTop: hero.getBoundingClientRect().top,
        searchBottom: search.getBoundingClientRect().bottom,
        clamp: getComputedStyle(heroP).webkitLineClamp
      };
    });
    assert.ok(m.heroTop >= m.searchBottom, `heroTop (${m.heroTop}) deve ficar abaixo de Buscar (${m.searchBottom})`);
    assert.equal(m.clamp, '2');
    if (captureDir) await page.screenshot({ path: path.join(captureDir, 'home-1920.png') });
  } finally {
    await page.close();
  }
});
