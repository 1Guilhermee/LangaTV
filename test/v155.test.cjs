'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');

test('1.5.5: fechar player reabre detalhe do filme ou lista de episodios na mesma temporada', () => {
  const appJs = fs.readFileSync(path.join(root, 'public', 'app.js'), 'utf8');
  assert.match(appJs, /playerReturn\s*=\s*\{id:activeDetail\.id/);
  assert.match(appJs, /if\(ret\)\{openItem\(ret\.id,\{season:ret\.season,focusEpisodeId:ret\.episodeId,focusPlay:ret\.type!=='series'\}\);/);
  assert.match(appJs, /function episodeMarkup\(episodes,item,selectedSeason,focusEpisodeId\)/);

  const tvJs = fs.readFileSync(path.join(root, 'samsung', 'tv.js'), 'utf8');
  const webosTvJs = fs.readFileSync(path.join(root, 'webos', 'tv.js'), 'utf8');
  assert.equal(tvJs, webosTvJs, 'samsung/tv.js e webos/tv.js devem ser identicos');
  assert.match(tvJs, /if\(section==='details'&&detailsItem\)\{showDetails\(detailsItem,true\);\}/);
});

test('1.5.5: app celular usa #mobileNav sem hamburguer e exibe logo icon.svg no topo', () => {
  const css = fs.readFileSync(path.join(root, 'public', 'langa-layout.css'), 'utf8');
  assert.equal(css, fs.readFileSync(path.join(root, 'samsung', 'langa-layout.css'), 'utf8'));
  assert.equal(css, fs.readFileSync(path.join(root, 'webos', 'langa-layout.css'), 'utf8'));
  assert.match(css, /\.shell-desktop #cinema-menu\{display:none!important\}/);
  assert.match(css, /\.shell-desktop \.brand-mobile-icon\{/);

  const html = fs.readFileSync(path.join(root, 'public', 'index.html'), 'utf8');
  assert.match(html, /<span class="brand-mobile"><img class="brand-mobile-icon" src="\/icon\.svg"/);
});
