const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');test('Android TV: escala ajustada somente no pacote TV e menu compacto em seis colunas',()=>{const java=fs.readFileSync('mobile/android/src/tv/langa/app/MainActivity.java','utf8');assert.match(java,/if\(television\)\{web.getSettings\(\).setUseWideViewPort\(true\)/);assert.match(java,/setLoadWithOverviewMode\(true\)/);assert.match(java,/setTextZoom\(100\)/);const css=fs.readFileSync('mobile/android/tv-layout.css','utf8');assert.match(css,/\.android-tv #nav\{[^}]*repeat\(6,minmax\(0,1fr\)\)/);assert.match(css,/\.android-tv header\{[^}]*display:flex/);assert.match(css,/min-height:44px/);assert.doesNotMatch(css,/\bzoom\s*:|\btransform\s*:|\binset\s*:/);assert.match(fs.readFileSync('samsung/tv.js','utf8'),/document.body.dataset.section=section/);});

test('TV Início: navegação vertical por fileira em 1920, 1280 e 960 (Buscar/Perfil -> Continuar, 5o pôster -> Continuar)', () => {
  const createRemote = require('../samsung/remote.js');
  for (const [w, h] of [[1920, 1080], [1280, 720], [960, 540]]) {
    const doc = { activeElement: null };
    function mk(name, left, top, width, height, extra = {}) {
      return {
        name, tagName: 'BUTTON', disabled: false, hidden: false,
        getClientRects() { return [1]; },
        getBoundingClientRect() { return { left, top, width, height, right: left + width, bottom: top + height }; },
        focus() { doc.activeElement = this; },
        blur() { doc.activeElement = null; },
        click() {},
        scrollIntoView() {},
        closest() { return null; },
        getAttribute(k) { return extra[k] !== undefined ? extra[k] : null; }
      };
    }
    const contentLeft = Math.round(194 + w * 0.05);
    const topY = Math.round(h * 0.05);
    const profile = mk('Perfil', w - 260, topY, 56, 56);
    const search = mk('Buscar', w - 190, topY, 140, 56);
    const cwY = topY + 220;
    const cwCard = mk('Continuar-1', contentLeft, cwY, 220, 130);
    const cwRemove = mk('Remover', contentLeft + 185, cwY + 6, 28, 28, { 'data-cw-remove': '1' });
    const moviesY = cwY + 170;
    const posters = Array.from({ length: 5 }, (_, i) => mk('Poster-' + (i + 1), contentLeft + i * 160, moviesY, 140, 200));
    const all = [profile, search, cwCard, cwRemove, ...posters];
    const scope = { querySelectorAll: () => all, contains: (el) => all.includes(el) };
    const remote = createRemote({ document: doc, scope: () => scope, playing: () => false, back: () => {}, toggle: () => {}, seek: () => {}, favorite: () => {} });

    search.focus();
    remote.handle({ keyCode: 40, preventDefault() {} });
    assert.equal(doc.activeElement, cwCard, `${w}x${h}: de Buscar para baixo deve ir para Continuar assistindo`);

    profile.focus();
    remote.handle({ keyCode: 40, preventDefault() {} });
    assert.equal(doc.activeElement, cwCard, `${w}x${h}: de Perfil para baixo deve ir para Continuar assistindo`);

    posters[4].focus();
    remote.handle({ keyCode: 38, preventDefault() {} });
    assert.equal(doc.activeElement, cwCard, `${w}x${h}: do 5o pôster para cima deve ir para Continuar assistindo`);
  }
});

test('TV Início: CSS reserva faixa do topo (#tv-top) acima do banner (.tv-hero) nas 3 resoluções', () => {
  const css = fs.readFileSync('samsung/langa-layout.css', 'utf8');
  assert.match(css, /body\.shell-tv #tv-home\{padding:calc\(5vh \+ 76px\)/, 'padding-top abaixo de #tv-top em 720p');
  assert.match(css, /body\.shell-tv #tv-home\{padding-top:calc\(5vh \+ 98px\)/, 'padding-top abaixo de #tv-top em 1080p');
  assert.match(css, /body\.shell-tv #tv-home\{padding:calc\(5vh \+ 54px\)/, 'padding-top abaixo de #tv-top em 540p');
});