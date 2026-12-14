# LangaTV 1.5.1 · Mapa da arquitetura e recomendação técnica (etapa 1)

Base: branch `redesign-1.5.1` (1.5.0 + 5 commits). Documento só de leitura do código; nada foi alterado.
Lista de funções por aparelho: [inventario.md](inventario.md).

## 1. Resumo em uma frase

O LangaTV tem **três motores de interface**: o motor **A** (Windows e Android celular, servidor local), o motor **B** (site, Samsung, LG e Android TV, tudo no navegador) e o **Roku** (BrightScript). As TVs recebem **cópias** geradas a partir de `public/` e `samsung/`, então um novo visual deve ser escrito **uma vez nas fontes** e copiado pelos scripts que já existem.

## 2. Os três motores

| Motor | Aparelhos | Tela | Dados | Navegação por controle |
|---|---|---|---|---|
| **A** | Windows (Electron, `desktop.cjs` + `server.cjs`), `npm run web`, Android celular | `public/index.html` + `public/app.js` (+ `styles.css`, `cinema.css`, `motion.css`, `cinema-native.js`, `updates.js`) | `/api/*` em `server.cjs` (Windows) ou `LibraryServer.java` (celular) | `app.js` (modo TV opcional) |
| **B** | Site (`browser/`), Samsung (`samsung/`), LG (`webos/`), Android TV | `samsung/index.html` ou `browser/index.html` + `samsung/tv.js` + `tv-home.js` + módulos de `public/` | Arquivos `data/*.json` + listas do usuário no IndexedDB (`source-store.js`); Android TV usa `/api/tv-*` do `LibraryServer.java` | `samsung/remote.js` (navegação espacial) |
| **R** | Roku | `roku/components/MainScene.xml` (nós SceneGraph) + `MainScene.brs` (1 143 linhas) + `MediaTile`, `MenuItem` | `CatalogTask.brs` (745 linhas) + registro `LangaTV` | `onKeyEvent` em `MainScene.brs` |

Os motores A e B compartilham módulos de `public/`: perfis (`client-profiles.js`), parental (`parental-*.js`), player (`player-skin.*`, `playback-ui.js`), fileiras (`rail.js`), grade (`catalog-grid.js`), apoio (`support.js`), atraso ao vivo (`live-latency.js`), animação (`langa-motion.*`, `split-text.bundle.js`), layout (`langa-tokens.css`, `langa-layout.css/js`).

## 3. Como o código chega a cada aparelho

```mermaid
flowchart LR
  subgraph Fontes
    P[public/<br/>app.js, index.html, módulos, CSS]
    S[samsung/<br/>tv.js, tv-home.js, remote.js,<br/>catalog.js, tv.css, cinema-tv.css, index.html]
    B[browser/<br/>index.html, browser.js, cinema-browser.js,<br/>downloads.js, base.css, browser.css]
    L[lib/saimo.cjs]
    SRC[src/motion-entry.jsx<br/>SplitText.jsx]
    BT[resources/brand-tokens.json]
    AND[mobile/android/<br/>Java, tv-layout.css]
    R[roku/<br/>components, source, data]
  end
  SRC -- build-motion.cjs --> P
  BT -- brand-assets.cjs --> P & AND & R
  P -- prepare-tv.cjs copia módulos --> S
  L -- prepare-tv.cjs gera parsers.js --> S
  S -- prepare-tv.cjs copia tudo --> W[webos/]
  P -- build-android.cjs copia tudo --> CEL[APK celular]
  S -- build-android.cjs --tv --> ATV[APK Android TV]
  AND --> CEL & ATV
  S & B & P -- build-pages.cjs --> SITE[dist/pages = site]
  S -- tizen package --> WGT[.wgt Samsung]
  W -- ares-package --> IPK[.ipk LG]
  R -- prepare-roku.cjs + bsc --> ZIP[.zip Roku]
  P -- electron-builder --> EXE[Windows]
```

Ordem do `scripts/release.cjs`: `build-motion` → `test-roku-remote` → `prepare-tv --fixture` → testes → `prepare-tv` → `build-android` (celular e TV) → testes nativos → `prepare-roku` + `bsc` → LG → Samsung (assina) → Windows → `build-pages` → `verify-site` → pacote do site → `SHA256SUMS`.

### 3.1 Fonte × cópia gerada

| Pasta | Arquivos que são **fonte** (editar aqui) | Arquivos que são **cópia/gerados** (nunca editar à mão) |
|---|---|---|
| `public/` | quase tudo | `split-text.bundle.js` (de `src/` via `build-motion.cjs`), `langa-motion.css` (de `.agents/skills/transitions-dev` + `recolor-palette.cjs`), `icon.svg` (de `brand-assets.cjs`) |
| `samsung/` | `tv.js`, `tv-home.js`, `remote.js`, `catalog.js`, `updater.js`, `tv.css`, `cinema-tv.css`, `index.html`, `config.xml`, `playback-ui.js` ⚠ | todos os módulos listados em `prepare-tv.cjs` (copiados de `public/`), `parsers.js`, `hls.min.js`, `data/*`, `icon.png`, `downloads.json`. `prepare-tv.cjs` também **corrige `tv.js` no lugar** (troca `?.` por `if`) |
| `webos/` | nada | tudo (cópia de `samsung/`, sem `webapis.js`), `appinfo.json` gerado |
| `browser/` | todos | — (o site final é montado em `dist/pages/`) |
| `mobile/android/` | Java, `tv-layout.css`, manifestos, `res/` | `build/` e `build-tv/` (assets copiados) |
| `roku/` | `components/*.brs/.xml`, `source/`, `manifest`, `data/` | `images/` (ícone, splash, estrela, coração, ilha Apoiar, logo, hero, Pix) gerados por `prepare-roku.cjs` |

⚠ `playback-ui.js` existe igual em `public/` e `samsung/`, mas **não está** na lista de cópia do `prepare-tv.cjs`. Hoje os dois são idênticos; se só um for editado, as TVs ficam diferentes do Windows. Corrigir na etapa 4 (incluir na lista de cópia).

### 3.2 Como cada aparelho monta a página

| Aparelho | HTML base | Ajustes do script de build |
|---|---|---|
| Windows | `public/index.html` (`body.shell-desktop`) | nenhum |
| Android celular | `public/index.html` | injeta `window.LANGA_ANDROID_PHONE=true`; remove do `app.js` os painéis de addon e guia XMLTV |
| Site | `browser/index.html` (`body.shell-web`) | `build-pages.cjs` junta arquivos de `samsung/`, `browser/` e `public/`, gera ícones, `manifest`, `updates.json`, `_headers`, `_redirects` |
| Samsung | `samsung/index.html` (`body.shell-tv`) | `$WEBAPIS/webapis/webapis.js` para AVPlay |
| LG | cópia do Samsung sem `webapis.js`; `appinfo.json` 1920×1080 | — |
| Android TV | `samsung/index.html` | troca `webapis.js` por `window.LANGA_ANDROID_TV=true`, `<html class="android-tv">`, viewport `width=1280`, acrescenta `android-tv.css` (de `mobile/android/tv-layout.css`) e `updates.js` |

Ordem de CSS nas TVs (`samsung/index.html`): `tv.css` → `cinema.css` → `cinema-tv.css` → `player-skin.css` → `source-manager.css` → `langa-motion.css` → **`langa-tokens.css`** → **`langa-layout.css`** (o teste exige layout depois dos tokens).

## 4. Arquivos minificados ou densos

| Situação | Arquivos | O que fazer no redesign |
|---|---|---|
| **Gerado/minificado** (não editar) | `split-text.bundle.js` (355 KB, de `src/`), `hls.min.js`, `catalog-types.js` (1 linha, 102 KB) | editar a fonte (`src/`) ou não mexer |
| **Minificado à mão** (editável, mas difícil) | `styles.css` (8 linhas, 20 KB), `player-skin.css` (3 linhas), `updates.css`, `menu-scroll.js`, `cinema-icons.js`, `browser/base.css` | formatar antes de editar, em commit separado, sem mudar regras |
| **Denso** (150–900 caracteres por linha) | `samsung/tv.js`, `tv.css`, `cinema-tv.css`, `public/cinema.css` (37 KB), `client-profiles.js`, `support.js`, `source-manager.js`, `browser/*.js/css`, Java | editar com cuidado; diff difícil de revisar |
| **Legível** | `langa-tokens.css`, `langa-layout.css/js`, `langa-motion.css`, `server.cjs`, `lib/*.cjs`, Roku `.brs` | onde o novo visual deve morar |

Tamanho do CSS que hoje desenha as telas: ~127 KB em 9 arquivos, com regras do 1.4 (`styles.css`, `cinema.css`, `tv.css`) por baixo das do 1.5.0 (`langa-layout.css`). Isso é a principal fonte de conflito visual.

## 5. Controle remoto e foco

| Peça | Arquivo | Papel |
|---|---|---|
| Navegação espacial | `samsung/remote.js` (`createLangaRemote`) | escolhe o vizinho mais próximo pela posição na tela (`getBoundingClientRect`); só considera `button, input, a, select` visíveis dentro do `scope()` |
| Escopo (quem recebe o foco) | `samsung/tv.js` `scope()` | ordem: parental → listas → perfis → atualizador → teclado (`#picker`) → player → detalhes → página |
| Voltar | `tv.js` `back()` | fecha camadas na ordem do inventário 4.11 |
| Grade virtual e fileiras | `catalog-grid.js` (`[data-grid-index]`, `grid.langaGrid.move`), `rail.js` (`.cinema-rail`, `[data-rail-index]`) | setas dentro da grade/fileira antes da busca espacial |
| Foco no menu e foco perdido | `public/langa-layout.js` `setupTV` + `langaRecoverFocus` | volta para o item ativo; 1ª seta/OK reencontra um alvo visível |
| Foco ao fechar o player | `langa-layout.js` `setupFocusReturn` + `tv.js` `stop()` | volta ao cartão de origem por `id` ou `data-item-id` |
| Player | `public/playback-ui.js` `handle()` | 1ª tecla só mostra controles; ← → saltam 10 s |
| Início da TV | `samsung/tv-home.js` | cartões `.tv-home-poster`, `.tv-watch` |
| Android TV | `MainActivity.java` → `langaRemoteKey`, `langaMediaKey`, `langaBack` | ponte das teclas nativas |
| Motor A | `public/app.js` keydown (modo TV) | navegação por setas própria |
| Roku | `MainScene.brs` `onKeyEvent`, `focusLibrary` | foco por nó (`menu`, `grid`, `homeRows`, `searchKeyboard`, …) |

Consequência para o design: **a navegação depende da geometria**. Se o layout puser itens desalinhados, sobrepostos ou escondidos com `opacity:0` (em vez de `hidden`/`display:none`), o foco pula para o lugar errado. Itens focáveis precisam continuar sendo `<button>`/`<a>`/`<input>`/`<select>`.

## 6. Testes que travam estrutura (o redesign deve manter)

`npm test` roda `prepare-tv --fixture` e depois `node --test test/*.test.cjs` (26 arquivos). O Roku tem `test/roku-navigation.brs` (via `scripts/test-roku-remote.cjs`, espera `ROKU_REMOTE_OK`).

| Teste | O que trava |
|---|---|
| `layout-150` | `<body class="shell-desktop">`, `shell-web`, `shell-tv` nos 3 HTML; `langa-layout.css/js` carregados **depois** de `langa-tokens.css`; os nomes desses arquivos em `server.cjs`, `LibraryServer.java`, `build-pages.cjs` e 2× em `prepare-tv.cjs`; CSS **sem `:has(` e sem `inset:`**; `langa-layout.js` **em ES5** (sem `=>`, `let`, `const`, crase); rótulos 'Início', 'Ao vivo', 'Busca', 'Favoritos', 'Mais' |
| `tv-compat` | `samsung/tv.css` + `source-manager.css` sem `inset`, sem `width:min(`, com `grid-column-gap` e `top/left/right/bottom:0` |
| `android-tv-layout` | `MainActivity.java` com `setTextZoom(100)` etc.; `tv-layout.css` com `.android-tv #nav{…repeat(6,minmax(0,1fr))}`, `.android-tv header{display:flex}`, `min-height:44px`, **sem `zoom`, `transform`, `inset`**; `tv.js` com `document.body.dataset.section=section` |
| `tv-ui` (43 verificações) | ids `#library`, `#grid`, `#picker`, `#picker-grid`, `#search`, `#category`, `#global-search`, `#tv-search-keyboard`, `#content-details`, `#details-watch`, `#video`, `#playback-elapsed`, `#playback-duration`, `#browser-home`, `#browser-search(-form/-toggle/-close)`, `#browser-category`, `#continue-section`, `#continue-grid`, `#cinema-movies`, `#install-home`, `#install-help`, `#install-close`, `#mobile-menu`, `#season-select`, `#sidebar` |
| `cinema-features` | `#playback`, `#controls`, `#back`, `#toggle`, `#previous`, `#next`, `#source`, `#video`, `#player-top`; QR/`support-config.json` iguais em todas as cópias |
| `playback-ui`, `player-fullscreen` | `#controls`, `#toggle`, `#playback-seek/-elapsed/-duration`, `#player-fullscreen`, `#player-top`, `#playerDialog`; autoesconder em 4 s; ±10 s |
| `tv-remote`, `samsung-remote` | comportamento de `mobile/android/tv-remote.js` e `samsung/remote.js` (`#modal`, `#playerDialog`, `#video`) |
| `native-search` | `#native-search-toggle`, `#native-search-close`, `#search` (motor A) |
| `motion-runtime` | `#source-panel`; Movimento reduzido mantém o título visível e não carrega o bundle |
| `update-ui` | `#langa-update` e botões do atualizador |
| `profile-edit` | edição de perfil preserva id, favoritos e progresso |
| `release-150` | versão sincronizada e código Android maior que 1.4.1; `langa-tokens.css` carregado por todos os shells e servido pelos servidores; **paleta migrada sem cores verdes antigas**; logo com o desenho `M56 48h48v112h96v48H56zM152 40l64 36-64 36z`; Downloader com alias e código da 1.4.1 |
| `design-parental` | `#grid` e bloqueio por padrão |
| `roku-navigation.brs` | nós `menu`, `grid`, `homeGroup`, `homeRows`, `searchRows`, `searchKeyboard`, `categoryPanel`, `supportGroup`, `welcomeAdd`, `welcomeUrl`, `homePlay`, `homeDetails`, `video`, ilha Apoiar |

Regra prática: **todo `id` citado nos HTML de hoje e em `tv.js` fica**. Classes podem mudar, desde que os testes e o JS que as procura (`.tv-home-poster`, `.cinema-rail`, `.langa-update-entry`, `.profile-avatar`, `.sidebar-bottom`, `[data-section]`, `[data-page]`, `[data-item-id]`, `[data-grid-index]`, `[data-rail-index]`) sejam atualizados juntos.

## 7. Como o Roku é desenhado

- **Sem HTML/CSS.** A tela é feita de nós SceneGraph em `roku/components/MainScene.xml` (`sideRail`, `brandLogo`, `menu`, `grid`, `homeGroup`, `homeRows`, `searchRows`, `searchKeyboard`, `supportGroup`, `sourceWelcome`, `video`, `playerHud` com 5 ações, `categoryPanel`, `supportIsland`, `pageTransition`, …). Posições, cores e tamanhos estão escritos direto nos atributos XML e em `MainScene.brs`.
- Cartões e itens de menu: `MediaTile.xml/.brs`, `MenuItem.xml/.brs`.
- Resolução: `ui_resolutions=hd` (**1280×720**). O desenho do Roku deve ser feito em 720p.
- Imagens geradas por `scripts/prepare-roku.cjs` (rasteriza estrela e coração porque as fontes antigas do Roku não têm esses símbolos; ilha Apoiar com e sem foco; logo; hero; QR Pix). `brand-assets.cjs` e `recolor-palette.cjs` já trocam cores em `prepare-roku.cjs` e `roku/components`.
- `roku/manifest` ainda tem `splash_color=#071b1b` (tom antigo).
- Sem fontes próprias: usa a fonte do sistema Roku.

## 8. Recomendação técnica

**Escrever o novo design uma vez, em tokens + uma folha de layout, nos arquivos que já são copiados para todos os aparelhos; manter todos os `id` e todo o JS de comportamento.**

### 8.1 Passo a passo sugerido para as etapas 3 e 4

1. **Tokens únicos.** Ampliar `resources/brand-tokens.json` (hoje só cores) com tipografia (escala para 720p e 1080p), espaçamento, raios, anel de foco, sombras e tempos de animação. Um gerador (extensão de `brand-assets.cjs`) escreve:
   - `public/langa-tokens.css` (variáveis CSS para A e B);
   - um arquivo de constantes para o Roku (por exemplo `roku/components/Theme.brs` ou valores em `MainScene.xml`).
   Os arquivos gerados ficam commitados, como hoje.
2. **Uma folha de layout.** Colocar o visual novo em `public/langa-layout.css` (já carregada por último nos 3 HTML, já servida por `server.cjs`, `LibraryServer.java`, `build-pages.cjs` e `prepare-tv.cjs`, e já testada). Variações por aparelho só com as classes que existem: `.shell-desktop`, `.shell-web`, `.shell-tv`, `.android-tv`, `body[data-section]`. **Não criar arquivos CSS novos** sem atualizar as 4 listas de cópia e os testes.
3. **Neutralizar o CSS antigo aos poucos.** Em 1.5.1, não apagar `styles.css`, `cinema.css`, `tv.css`, `cinema-tv.css`, `browser.css`: o novo layout sobrescreve. Depois que o Auditor aprovar, remover regras mortas em commits pequenos (seguro: cada remoção é testável).
4. **HTML.** Mudar os 3 `index.html` só em estrutura visual, mantendo todos os `id`, `data-*` e a ordem dos `<script>`. Corrigir os rótulos "30 segundos" para 10 s.
5. **JS que monta tela** (`tv.js`, `tv-home.js`, `app.js`, `client-profiles.js`, `source-manager.js`, `support.js`, `player-skin.js`): trocar só nomes de classe e textos quando o design pedir. Não mexer em rotas, ações, chaves de armazenamento ou atualizador.
6. **Cópias.** Rodar `node scripts/prepare-tv.cjs` depois de cada mudança; incluir `playback-ui.js` na lista de cópia.
7. **Roku.** Redesenhar `MainScene.xml`, `MediaTile.xml`, `MenuItem.xml` usando as constantes do passo 1; regenerar imagens em `prepare-roku.cjs`; trocar `splash_color`; manter nomes de nós (teste `roku-navigation.brs`).

### 8.2 Riscos das TVs e como evitar

| Risco | Por quê | Regra para o Web Designer e o Front-end |
|---|---|---|
| **Navegador antigo** | Samsung Tizen 5.5 e LG webOS 5 rodam Chromium ~68–69 (o teste `tv-compat` mira Chromium 69) | Não usar: `:has()`, `inset`, `gap` em **flex** (só Chromium 84; usar margens), `aspect-ratio` (88; usar padding-top %), `min()`/`max()`/`clamp()` (79), `:is()`/`:where()` (88), `:focus-visible` (86; usar `:focus`), CSS aninhado, container queries, `color-mix()`, unidades `dvh/svh`, `@layer`. Em grid, escrever também `grid-column-gap`/`grid-row-gap`. Variáveis CSS, grid, `object-fit`, `position:sticky` funcionam |
| **JavaScript antigo** | mesmo motor | ES5 nos arquivos novos (como `langa-layout.js`); sem `?.` e `??` (Chromium 80). `tv.js` usa `async` e `for…of`, que funcionam |
| **Foco** | navegação por geometria (`remote.js`) | todo item focável visível, alinhado em linhas e colunas; anel de foco forte (borda ≥ 3 px + escala ≤ 1,05 sem mudar o tamanho da caixa); nunca depender de hover; esconder com `hidden`, não com `opacity` |
| **Desempenho** | GPU fraca nas TVs; listas com dezenas de milhares de itens | evitar `backdrop-filter`, `filter: blur`, sombras grandes, gradientes em tela cheia animados; animar só `transform` e `opacity`; manter a grade virtual (`catalog-grid.js`); imagens com `loading=lazy` e tamanho fixo |
| **Escala da tela** | Samsung/LG usam 1920×1080; Android TV usa viewport 1280; Roku 1280×720 | desenhar para 1280×720 e escalar; texto mínimo ≈ 16 px a 720p (24 px a 1080p); margem de segurança de 5 % nas bordas (overscan) |
| **Android TV sem `zoom`/`transform`** | trava em `android-tv-layout.test.cjs` | ajustes de tamanho só com medidas, não com `zoom` ou `transform` em `tv-layout.css` |
| **Fontes** | Inter e Space Grotesk estão nos tokens mas **não são empacotadas**; nas TVs caem na fonte do sistema | ou empacotar WOFF (subconjunto latino, licença OFL) nas 4 listas de cópia, ou desenhar aceitando a fonte do sistema. Decisão do design |
| **Roku** | sem CSS, fonte do sistema, 720p, símbolos faltando | constantes geradas dos tokens; ícones como PNG; testar com `brs` e no aparelho |
| **Dois motores web** | A e B desenham as mesmas funções com marcações diferentes | componentes com o mesmo nome de classe nos dois (ex.: `.lt-card`, `.lt-button`, `.lt-focus`), escritos uma vez em `langa-layout.css` |
| **Cópias esquecidas** | `samsung/` e `webos/` têm cópias; `playback-ui.js` não é copiado | sempre editar em `public/`; rodar `prepare-tv`; conferir com `cmp` antes de commitar |
| **Assinaturas** | `samsung/author-signature.xml`, `signature1.xml`, `.manifest.tmp` mudam no build | nunca commitar esses arquivos junto com o redesign |

### 8.3 O que não recomendo

- **Reescrever em React/novo framework** para unificar os motores: risco alto de perder funções e de não rodar em Chromium 69; fora do escopo de 1.5.1.
- **Criar um CSS por aparelho**: multiplica o trabalho e volta o problema atual de regras sobrepostas.
- **Aproveitar o Claude Design 1.5.0** (`reference/design-1.5.0/`) como base: o usuário não gostou; só o logo e o azul ficam.
