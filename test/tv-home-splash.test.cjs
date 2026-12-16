const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');

function runTvHome(withSplash) {
  let splashDoneCb = null;
  let movieFetches = 0;
  const moviesChildren = [];
  const continueChildren = [];

  function makeEl(id, childrenRef) {
    return {
      id,
      hidden: false,
      textContent: '',
      innerHTML: '',
      dataset: {},
      className: '',
      children: childrenRef || [],
      appendChild(c) { this.children.push(c); return c; },
      insertBefore(c) { this.children.push(c); return c; },
      querySelector: () => null,
      addEventListener() {},
      setAttribute() {},
      classList: { add() {}, remove() {}, contains: () => false }
    };
  }

  const els = {
    'nav': makeEl('nav', []),
    'tv-settings': makeEl('tv-settings', []),
    'tv-home': makeEl('tv-home', []),
    'tv-continue': makeEl('tv-continue', continueChildren),
    'tv-continue-section': makeEl('tv-continue-section', []),
    'tv-movies': makeEl('tv-movies', moviesChildren),
    'tv-home-status': makeEl('tv-home-status', []),
    'tv-global-search': makeEl('tv-global-search', []),
    'tv-profile': makeEl('tv-profile', [])
  };

  const win = {
    $: (id) => els[id] || null,
    section: 'home',
    labels: { home: 'Início', live: 'Ao vivo' },
    progressMap: {},
    androidTV: false,
    VERSION: '1.5.11',
    langaNavIcon: () => '',
    button: (label) => makeEl('btn-' + label, []),
    showSearch: () => {},
    markNavSection: () => {},
    navigate: () => {},
    openItem: () => {},
    getContinueItems: async () => [],
    loadPreview: async () => {
      movieFetches++;
      return [{ id: 'm1', name: 'Filme 1' }, { id: 'm2', name: 'Filme 2' }];
    },
    document: {
      querySelector: () => null,
      createElement: (t) => makeEl(t, [])
    }
  };
  if (withSplash) {
    win.LangaSplash = {
      whenDone(fn) { splashDoneCb = fn; }
    };
  }
  win.window = win;
  const ctx = vm.createContext(win);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'samsung', 'tv-home.js'), 'utf8'), ctx);

  return {
    getMovieFetches: () => movieFetches,
    getMoviesCount: () => moviesChildren.length,
    finishSplash: () => { if (splashDoneCb) splashDoneCb(); }
  };
}

test('TV Início: com abertura ativa, fetch começa na hora mas montagem do DOM espera LangaSplash.whenDone', async () => {
  const env = runTvHome(true);
  await new Promise(r => setImmediate(r));
  assert.equal(env.getMovieFetches(), 1, 'busca de dados deve começar na hora');
  assert.equal(env.getMoviesCount(), 0, 'montagem dos pôsteres deve aguardar LangaSplash.whenDone');
  env.finishSplash();
  await new Promise(r => setImmediate(r));
  assert.equal(env.getMoviesCount(), 2, 'após whenDone os pôsteres devem ser montados');
});

test('TV Início: sem LangaSplash, montagem do DOM acontece na hora', async () => {
  const env = runTvHome(false);
  await new Promise(r => setImmediate(r));
  assert.equal(env.getMovieFetches(), 1);
  assert.equal(env.getMoviesCount(), 2, 'sem abertura a montagem deve ocorrer imediatamente');
});
