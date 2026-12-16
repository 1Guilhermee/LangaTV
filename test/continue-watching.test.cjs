'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const episodeMeta = require('../public/episode-ui.js');
const CW = episodeMeta.continueWatching;

const SERIES = { id: 'ser-1', name: 'Série Exemplo', type: 'series', logo: 'https://example.com/ser.jpg' };
const EP1 = { id: 'ep-1', name: 'Série Exemplo · T1 E1', type: 'movie', parentId: 'ser-1', season: 1, episode: 1, parentSeries: SERIES };
const EP2 = { id: 'ep-2', name: 'Série Exemplo · T1 E2', type: 'movie', parentId: 'ser-1', season: 1, episode: 2, parentSeries: SERIES };
const EP4 = { id: 'ep-4', name: 'Série Exemplo · T1 E4', type: 'movie', parentId: 'ser-1', season: 1, episode: 4, parentSeries: SERIES };
const EP5 = { id: 'ep-5', name: 'Série Exemplo · T1 E5', type: 'movie', parentId: 'ser-1', season: 1, episode: 5, parentSeries: SERIES };
const MOVIE = { id: 'mov-1', name: 'Filme Exemplo', type: 'movie' };

test('Continuar assistindo: junta duplicados da mesma série e mantém episódio mais à frente', () => {
  const list = CW.buildList([
    { id: 'ep-1', item: EP1, time: 1800, duration: 2000, updated: 3000 }, // visto até o fim (90%)
    { id: 'ep-4', item: EP4, time: 600, duration: 2000, updated: 2000 },  // mais à frente (30%)
    { id: 'ep-2', item: EP2, time: 500, duration: 2000, updated: 4000 },  // revisto depois, mas anterior ao E4
    { id: 'mov-1', item: MOVIE, time: 400, duration: 3600, updated: 1000 },
  ], { profileId: 'principal', dismissedMap: {} });

  assert.equal(list.length, 2, 'Série deve aparecer uma única vez + 1 filme');
  assert.equal(list[0].id, 'ep-4', 'Card da série aponta para T1 E4, não volta para T1 E2');
  assert.equal(list[0].continueKey, 'ser-1');
  assert.equal(list[1].id, 'mov-1');
});

test('Continuar assistindo: episódio visto (>= 90%) aponta para o próximo com "Próximo: T1 E5" ou sai se não houver', () => {
  const withNext = CW.buildList([
    { id: 'ep-4', item: EP4, time: 1850, duration: 2000, updated: 5000 },
  ], {
    profileId: 'principal',
    dismissedMap: {},
    getNextEpisode: (best) => (best.season === 1 && best.episode === 4 ? EP5 : null),
  });
  assert.equal(withNext.length, 1);
  assert.equal(withNext[0].id, 'ep-5');
  assert.equal(withNext[0].isNext, true);
  assert.equal(withNext[0].nextLabel, 'Próximo: T1 E5');

  const withoutNext = CW.buildList([
    { id: 'ep-5', item: EP5, time: 1900, duration: 2000, updated: 6000 },
  ], {
    profileId: 'principal',
    dismissedMap: {},
    getNextEpisode: () => null,
  });
  assert.equal(withoutNext.length, 0, 'Sem próximo episódio, a série sai do Continuar assistindo');
});

test('Continuar assistindo: remover oculta a série da fileira sem apagar marcas de assistido dos episódios', () => {
  const dismissedMap = { principal: { 'ser-1': 5500 } };
  const list = CW.buildList([
    { id: 'ep-1', item: EP1, time: 1900, duration: 2000, updated: 3000 },
    { id: 'ep-4', item: EP4, time: 700, duration: 2000, updated: 5000 },
  ], { profileId: 'principal', dismissedMap });
  assert.equal(list.length, 0);
  assert.equal(CW.episodeStatus({ time: 1900, duration: 2000 }).watched, true);
  assert.equal(CW.episodeStatus({ time: 1900, duration: 2000 }).label, 'Assistido');
  assert.equal(CW.episodeStatus({ time: 700, duration: 2000 }).inProgress, true);
  assert.equal(CW.episodeStatus({ time: 700, duration: 2000 }).pct, 35);
});

test('TV Samsung/LG: série em >= 90% mostra Próximo: T E e sai quando não há próximo', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const vm = require('node:vm');
  const tvSrc = fs.readFileSync(path.join(__dirname, '..', 'samsung/tv.js'), 'utf8');
  const m = tvSrc.match(/function findNextTvEpisode\(entry\)\{[\s\S]*?\n\}/);
  assert.ok(m, 'findNextTvEpisode deve existir em samsung/tv.js');
  const ep1 = { id: 'ep-1', parentId: 'ser-tv', season: 1, episode: 1, name: 'E1' };
  const ep2 = { id: 'ep-2', parentId: 'ser-tv', season: 1, episode: 2, name: 'E2' };
  const ctx = {
    episodeItems: [ep1, ep2],
    savedItems: {},
    progressMap: { 'ep-1': { item: ep1, time: 1900, duration: 2000, updated: 1000 } }
  };
  vm.createContext(ctx);
  vm.runInContext(m[0], ctx);

  const listWithNext = CW.buildList([
    { id: 'ep-1', item: ep1, seriesId: 'ser-tv', season: 1, episode: 1, time: 1900, duration: 2000, updated: 1000 }
  ], { profileId: 'principal', dismissedMap: {}, getNextEpisode: ctx.findNextTvEpisode });
  assert.equal(listWithNext.length, 1);
  assert.equal(listWithNext[0].item.id, 'ep-2');
  assert.equal(listWithNext[0].nextLabel, 'Próximo: T1 E2');

  const listNoNext = CW.buildList([
    { id: 'ep-2', item: ep2, seriesId: 'ser-tv', season: 1, episode: 2, time: 1950, duration: 2000, updated: 2000 }
  ], { profileId: 'principal', dismissedMap: {}, getNextEpisode: ctx.findNextTvEpisode });
  assert.equal(listNoNext.length, 0);
});

test('card de série no Continuar assistindo exibe nome da série (em andamento e Próximo)', () => {
  const ep1 = { id: 'ep-1', name: 'O Começo', seriesName: 'Horizonte Azul', parentId: 'ser-1', season: 1, episode: 1 };
  const ep2 = { id: 'ep-2', name: 'A Travessia', seriesName: 'Horizonte Azul', parentId: 'ser-1', season: 1, episode: 2 };

  const inProgress = CW.buildList([
    { id: 'ep-2', item: ep2, seriesId: 'ser-1', season: 1, episode: 2, time: 900, duration: 2000, updated: 2000 }
  ], { profileId: 'principal', dismissedMap: {} });
  assert.equal(inProgress.length, 1);
  assert.equal(inProgress[0].displayTitle, 'Horizonte Azul');
  assert.equal(inProgress[0].episodeLabel, 'T1 E2');

  const nextList = CW.buildList([
    { id: 'ep-1', item: ep1, seriesId: 'ser-1', season: 1, episode: 1, time: 1900, duration: 2000, updated: 3000 }
  ], {
    profileId: 'principal',
    dismissedMap: {},
    getNextEpisode: () => ep2
  });
  assert.equal(nextList.length, 1);
  assert.equal(nextList[0].displayTitle, 'Horizonte Azul');
  assert.equal(nextList[0].nextLabel, 'Próximo: T1 E2');
  assert.equal(nextList[0].episodeLabel, 'Próximo: T1 E2');
});

test('N3: dois mounts do cartão de sincronização na mesma abertura disparam exatamente 1 POST', async () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const vm = require('node:vm');
  let postCount = 0;
  function makeEl(tag) {
    const el = {
      tagName: String(tag || 'DIV').toUpperCase(),
      className: '',
      innerHTML: '',
      textContent: '',
      children: [],
      isConnected: true,
      hidden: false,
      appendChild(c) { this.children.push(c); return c; },
      addEventListener() {},
      removeEventListener() {},
      closest() { return null; },
      querySelector(sel) {
        if (sel === '.tv-sync-card') return this.children.find(c => c.className === 'tv-sync-card') || null;
        return { textContent: '', innerHTML: '', onclick: null, addEventListener() {} };
      }
    };
    return el;
  }
  const ctx = {
    URL,
    setTimeout,
    clearTimeout,
    setInterval: () => 1,
    clearInterval: () => {},
    LANGA_SYNC_API: 'http://127.0.0.1:9999',
    location: { href: 'http://127.0.0.1/' },
    document: { createElement: makeEl, addEventListener() {}, removeEventListener() {} },
    fetch: async (url, opts) => {
      if (String(url).includes('/api/sync/session') && opts && opts.method === 'POST') postCount++;
      return {
        ok: true,
        status: 200,
        json: async () => ({ id: 'abc234def567ghi234jkl567mno2', code: '123456', token: 'tok', url: 'https://example.com/?s=abc234def567ghi234jkl567mno2', expiresAt: Date.now() + 600000 })
      };
    }
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'public/vendor/qrcode.js'), 'utf8'), ctx);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'public/tv-sync.js'), 'utf8'), ctx);

  const c1 = makeEl('div');
  const c2 = makeEl('div');
  ctx.LangaSync.createTvController(c1, {});
  ctx.LangaSync.createTvController(c2, {});
  await new Promise(r => setTimeout(r, 30));
  assert.equal(postCount, 1, 'deve disparar exatamente 1 POST /api/sync/session mesmo com 2 mounts');
});

test('Item 4: nextEpisode salvo no progresso mantém "Próximo: T1 E5" após reabertura sem episódios carregados', () => {
  const ep4 = { id: 'ep-4', name: 'A Tempestade', seriesName: 'Horizonte Azul', parentId: 'ser-1', season: 1, episode: 4 };
  const ep5 = { id: 'ep-5', name: 'O Retorno', seriesName: 'Horizonte Azul', parentId: 'ser-1', season: 1, episode: 5 };
  const list = CW.buildList([
    { id: 'ep-4', item: ep4, seriesId: 'ser-1', season: 1, episode: 4, time: 1900, duration: 2000, updated: 5000, nextEpisode: ep5 }
  ], {
    profileId: 'principal',
    dismissedMap: {},
    getNextEpisode: () => null
  });
  assert.equal(list.length, 1);
  assert.equal(list[0].item.id, 'ep-5');
  assert.equal(list[0].displayTitle, 'Horizonte Azul');
  assert.equal(list[0].nextLabel, 'Próximo: T1 E5');
});

test('Itens 1, 3 e 7: confirmRemove anexa no dialog[open], bloqueia reentrada dupla e Esc devolve foco à origem', async () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const vm = require('node:vm');
  let listeners = [];
  let appendedToDialog = 0;
  let appendedToBody = 0;
  let originFocused = 0;
  const originBtn = { isConnected: true, focus() { originFocused++; } };
  let modalEl = null;
  let yesBtn = null;
  const openDialog = {
    appendChild(el) { appendedToDialog++; modalEl = el; el.isConnected = true; return el; }
  };
  const doc = {
    activeElement: originBtn,
    body: { appendChild(el) { appendedToBody++; modalEl = el; el.isConnected = true; return el; } },
    getElementById(id) { return id === 'langa-continue-confirm' && modalEl && modalEl.isConnected ? modalEl : null; },
    querySelector(sel) { return sel === 'dialog[open]' ? openDialog : null; },
    createElement() {
      const btnYes = { focused: false, focus() { this.focused = true; doc.activeElement = this; }, onclick: null };
      const btnNo = { focused: false, focus() { this.focused = true; doc.activeElement = this; }, onclick: null };
      yesBtn = btnYes;
      return {
        id: '', className: '', innerHTML: '', isConnected: false,
        setAttribute() {},
        addEventListener() {},
        remove() { this.isConnected = false; },
        querySelector(sel) {
          if (sel === '[data-cw-yes]') return btnYes;
          if (sel === '[data-cw-no]') return btnNo;
          return { tabIndex: 0, focus() {} };
        }
      };
    }
  };
  const ctx = {
    document: doc,
    window: null,
    addEventListener(type, fn) { if (type === 'keydown') listeners.push(fn); },
    removeEventListener(type, fn) { if (type === 'keydown') listeners = listeners.filter(f => f !== fn); },
    setTimeout
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'public/episode-ui.js'), 'utf8'), ctx);

  const p1 = ctx.LangaContinue.confirmRemove('Horizonte Azul');
  const p2 = ctx.LangaContinue.confirmRemove('Horizonte Azul');
  assert.equal(await p2, false, 'segunda chamada simultânea deve ser bloqueada pela guarda de reentrada');
  assert.equal(appendedToDialog, 1, 'confirmação deve ser anexada dentro do dialog[open]');
  assert.equal(appendedToBody, 0);
  assert.equal(yesBtn.focused, true);

  let prevented = false;
  listeners.slice().forEach(fn => fn({ key: 'Escape', keyCode: 27, preventDefault() { prevented = true; }, stopPropagation() {}, stopImmediatePropagation() {} }));
  assert.equal(await p1, false);
  assert.equal(prevented, true);
  assert.equal(originFocused, 1, 'Esc deve devolver o foco ao botão de origem');
});

test('Item 2: remote.js mantém foco dentro do modal aberto após click() e ensure()', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const vm = require('node:vm');
  let modalOpen = false;
  const yesBtn = {
    tagName: 'BUTTON', disabled: false,
    getClientRects: () => [{ width: 100, height: 40 }],
    closest: () => null,
    focus() { doc.activeElement = this; }
  };
  const modal = {
    contains: (el) => el === yesBtn,
    querySelectorAll: () => [yesBtn]
  };
  const detailsBtn = {
    tagName: 'BUTTON', disabled: false, dataset: {},
    getClientRects: () => [{ width: 100, height: 40 }],
    closest: () => null,
    focus() { doc.activeElement = this; },
    click() { modalOpen = true; yesBtn.focus(); }
  };
  const backBtn = {
    tagName: 'BUTTON', disabled: false,
    getClientRects: () => [{ width: 100, height: 40 }],
    closest: () => null,
    focus() { doc.activeElement = this; }
  };
  const detailsScope = {
    contains: (el) => el === detailsBtn || el === backBtn,
    querySelectorAll: () => [backBtn, detailsBtn]
  };
  const doc = { activeElement: detailsBtn, body: {}, documentElement: {}, defaultView: null };
  const ctx = {};
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'samsung/remote.js'), 'utf8'), ctx);
  const remote = ctx.createLangaRemote({
    document: doc,
    scope: () => (modalOpen ? modal : detailsScope),
    playing: () => false,
    back: () => {},
    toggle: () => {},
    seek: () => {},
    favorite: () => {}
  });
  remote.handle({ keyCode: 13, preventDefault() {} });
  assert.equal(doc.activeElement, yesBtn, 'após abrir confirmação pelo OK, foco deve permanecer no botão Remover do modal');
});

test('Continuar assistindo: remover pelos Detalhes tira série e filme da fileira', () => {
  const store = {};
  const prev = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } } });
  try {
    const entries = [
      { id: 'ep-4', item: EP4, time: 600, duration: 2000, updated: 2000 },
      { id: 'mov-1', item: MOVIE, time: 400, duration: 3600, updated: 1000 },
    ];
    assert.equal(CW.buildList(entries, { profileId: 'principal' }).length, 2);
    const seriesKey = CW.continueKey({ id: SERIES.id, seriesId: SERIES.id, item: SERIES });
    const movieKey = CW.continueKey({ id: MOVIE.id, item: MOVIE });
    assert.equal(seriesKey, 'ser-1');
    assert.equal(movieKey, 'mov-1');
    CW.hideKey(seriesKey, 'principal', 3000);
    assert.equal(CW.isHidden(seriesKey, 'principal'), true);
    let list = CW.buildList(entries, { profileId: 'principal' });
    assert.deepEqual(list.map(e => e.id), ['mov-1'], 'Série removida pelos Detalhes some da fileira');
    CW.hideKey(movieKey, 'principal', 3000);
    list = CW.buildList(entries, { profileId: 'principal' });
    assert.equal(list.length, 0, 'Filme removido pelos Detalhes some da fileira');
    assert.deepEqual(JSON.parse(store[CW.DISMISS_KEY]), { principal: { 'ser-1': 3000, 'mov-1': 3000 } }, 'Mesmo formato usado pelo X do card');
    assert.equal(CW.buildList(entries, { profileId: 'outro' }).length, 2, 'Outro perfil não é afetado');
  } finally {
    if (prev) Object.defineProperty(globalThis, 'localStorage', prev); else delete globalThis.localStorage;
  }
});
