# LangaTV 1.5.1 · Inventário de funções (etapa 1)

Base: branch `redesign-1.5.1`, versão 1.5.0 + 5 commits (até `482023b`). Levantado lendo o código; nada foi alterado.
Uso: o Auditor marca cada linha em cada aparelho depois do redesign. **Nenhuma linha marcada com ✓ pode sumir.**

## Como ler

| Coluna | Aparelho | Motor (código que desenha a tela) |
|---|---|---|
| **Win** | Windows (Electron) e `npm run web` | **A**: `public/index.html` + `public/app.js` + `server.cjs` |
| **Cel** | Android celular (`tv.langa.app`) | **A** copiado para o APK + `LibraryServer.java` (sem addons e sem guia XMLTV) |
| **Site** | Navegador / iPhone (`browser/`) | **B** em modo navegador (`window.LANGA_BROWSER`) |
| **ATV** | Android TV (`tv.langa.tv`) | **B** + `LibraryServer.java` (`window.LANGA_ANDROID_TV`) |
| **Sam** | Samsung Tizen 5.5+ (`samsung/`) | **B** com player nativo AVPlay |
| **LG** | LG webOS (`webos/`, cópia do Samsung) | **B** |
| **Roku** | Roku (`roku/`, BrightScript/SceneGraph) | **R**: `MainScene.brs/.xml` + `CatalogTask.brs` |

✓ existe · — não existe nesse aparelho · **ⓘ** ver nota. Caminhos curtos: `app.js` = `public/app.js`; `tv.js` = `samsung/tv.js`; `MS` = `roku/components/MainScene.brs`.

Total: **123 funções** em 16 grupos.

---

## 1. Listas e fontes

| # | Função | Win | Cel | Site | ATV | Sam | LG | Roku | Onde está |
|---|---|---|---|---|---|---|---|---|---|
| 1.1 | Adicionar lista M3U por link | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | — | A: `app.js` modal `addList` (aba m3u) → ação `source`; B: `public/source-manager.js` aba M3U → `source-store.js`/`source-worker.js`; ATV: `/api/user-sources` em `LibraryServer.java` |
| 1.2 | Adicionar arquivo M3U do aparelho (até 32 MB) | ✓ | ✓ | ✓ | ⓘ | ⓘ | ⓘ | — | A: `app.js` aba arquivo; B: `source-manager.js` "Ou escolha um arquivo M3U" (em TV depende de haver seletor de arquivos; conferir no aparelho) |
| 1.3 | Adicionar Xtream Codes (servidor, usuário, senha) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | — | A: `app.js` aba xtream; B: `source-manager.js` "Adicionar Xtream Codes"; parser em `lib/saimo.cjs` → `parsers.js` |
| 1.4 | Adicionar por URL (catálogo: canais/rádios + filmes/séries, `catalogo.txt`/`indice.txt`) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | A: `app.js` `saimoForm` (ids `saimo-channels`, `saimo-vod`) e atalho `.address-shortcut`; B: `source-manager.js` aba URL; Roku: `MS` `editSourceUrl`/`sourceUrlSelected` ("URL · Canais e rádios", "URL · Filmes e séries"), `CatalogTask.brs` |
| 1.5 | Minhas listas: ver listas salvas | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | A: `app.js` `lists()`; B: `source-manager.js` cria o item de menu `data-section="lists"`; Roku: Ajustes → "Minhas listas · URL" |
| 1.6 | Atualizar uma lista | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | A: botão `data-refresh` → ação `refresh`; B: `source-manager.js` "Atualizar"; Roku: Ajustes → "Atualizar listas" |
| 1.7 | Remover uma lista (com confirmação) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ⓘ | A: `data-remove` + `confirmRemove` → `remove-source`; B: `source-manager.js` "Remover"/"Apagar"; Roku: apagar a URL no teclado |
| 1.8 | Cartão da lista ativa no menu (hora da sincronização / erro) | ✓ | ✓ | — | — | — | — | — | `app.js` `#activeList` |
| 1.9 | Sincronização automática a cada 5 min (liga/desliga) | ✓ | ✓ | — | — | — | — | — | `app.js` `#autoSyncSetting`, `server.cjs` agendador |
| 1.10 | "Verificar agora" e estado da sincronização | ✓ | ✓ | — | — | — | — | — | `app.js` `sync-now`, `#syncStatus`, `/api/sync-status` |
| 1.11 | Recarregar catálogo quando a lista muda no servidor | ✓ | ✓ | — | ✓ | — | — | — | A: polling 30 s `libraryRevision`; ATV: `tv.js` polling `sync-status` 30 s |
| 1.12 | Atualização de catálogo em segundo plano (worker, 5 min parado) | — | — | ✓ | — | ✓ | ✓ | ✓ | B: `tv.js` `setInterval` + `samsung/updater.js` (só fonte legada); Roku: `refreshTimer` |
| 1.13 | Tela de boas-vindas sem lista (adicionar fonte) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | A: `app.js` home vazia com aviso "exclusivamente um reprodutor multimídia"; B: `public/source-welcome.js`; Roku: `sourceWelcome`, `welcomeAdd`, `welcomeUrl` |
| 1.14 | Teclado de TV dentro de Minhas listas (letras, Maiúsculas/minúsculas, Espaço, Apagar, Limpar) | — | — | — | ✓ | ✓ | ✓ | ✓ | `source-manager.js` (teclado próprio); Roku: `KeyboardDialog` |
| 1.15 | Instalar addon (protocolo Stremio) e remover | ✓ | — | — | — | — | — | — | `app.js` `lists()` + `data-catalog`; `server.cjs` ações `addon`/`remove-addon`. Celular remove no build (`build-android.cjs`) |
| 1.16 | Importar guia XMLTV (URL ou arquivo até 40 MB) | ✓ | — | — | — | — | — | — | `app.js` → ação `epg`; `lib/` parser XMLTV. Celular remove no build |

## 2. Perfis

| # | Função | Win | Cel | Site | ATV | Sam | LG | Roku | Onde está |
|---|---|---|---|---|---|---|---|---|---|
| 2.1 | Tela "Quem vai assistir?" | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | — | A: `app.js` modal de perfis; B: `public/client-profiles.js` `render()` |
| 2.2 | Criar perfil (até 8 no motor B) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | — | A: ação `profile`; B: `client-profiles.js` "Criar perfil" (ATV via `/api/action`) |
| 2.3 | Editar / renomear perfil | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | — | A: `rename-profile`; B: botão "Editar perfil" (`.profile-edit`) |
| 2.4 | Remover perfil (com confirmação) | ✓ | ✓ | — | — | — | — | — | `app.js` `remove-profile` |
| 2.5 | Avatar: inicial do nome + cor por posição (6 cores) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | — | `.profile-avatar[data-color]`; botão de perfil no topo (`#profileButton`, `#tv-profile`, `.cinema-profile`) |
| 2.6 | Perfil Infantil ("Somente infantil") | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | B: criado sozinho em `client-profiles.js`; Roku: "Usar perfil infantil" / "Sair do perfil infantil" (`setKidsProfile`) |
| 2.7 | Favoritos e progresso separados por perfil | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ⓘ | A: `server.cjs` por perfil; B: cópia por perfil em `langa-profiles-v1`; Roku: `profileKey()` separa só Principal/Infantil |
| 2.8 | Trocar de perfil pede senha do responsável quando sai do Infantil | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | `langaSafetyAuthorizeProfile` em `public/parental-ui.js`; Roku `askParentalPassword` |

## 3. Controle parental

| # | Função | Win | Cel | Site | ATV | Sam | LG | Roku | Onde está |
|---|---|---|---|---|---|---|---|---|---|
| 3.1 | Criar / alterar senha do responsável (4 a 64 caracteres) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | `parental-ui.js` (PBKDF2/SHA-256), A/ATV: `/api/parental` (`parental-setup`); Roku `ParentalTask.brs` |
| 3.2 | Adulto bloqueado por padrão; liberar / bloquear com senha | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | `parental-policy.js` + `parental-ui.js`; ações `parental-unlock`/`parental-lock`; Roku `ParentalPolicy.brs` |
| 3.3 | Esconder títulos bloqueados das listas, busca e início | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | `window.langaSafetyAllow` usado em `tv.js`, `tv-home.js`, `app.js` |
| 3.4 | Bloquear no momento de tocar ("Conteúdo bloqueado pelo controle parental.") | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | `tv.js` `openItem`/`startItem`; `MS` |
| 3.5 | Espera de 1 minuto após senhas erradas | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ⓘ | `parental-ui.js` "Aguarde um minuto…" |

## 4. Navegação e telas

| # | Função | Win | Cel | Site | ATV | Sam | LG | Roku | Onde está |
|---|---|---|---|---|---|---|---|---|---|
| 4.1 | Menu lateral: Início, Ao vivo, Filmes, Séries, Animes, Doramas, Rádios, Favoritos, Apoiar | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | A: `app.js` `navigation`; B: `tv.js` `labels` → `#nav`; ícones `tv-home.js` + `cinema-icons.js`; Roku `MS` `init` (`menu`) |
| 4.2 | Itens extras do menu: Guia de TV, Minhas listas, Ajustes | ✓ | ✓ | ⓘ | ⓘ | ⓘ | ⓘ | ⓘ | A: tudo no menu; B: "Minhas listas" (source-manager) + `#tv-settings`; sem Guia; Roku: Buscar e Ajustes no menu |
| 4.3 | "Continuar assistindo" como seção | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | `tv.js` `labels.continue`; Ajustes da TV → "Continuar assistindo" |
| 4.4 | Downloads no menu | — | — | ✓ | — | — | — | — | `tv.js` `labels.downloads` só com `browserEdition` |
| 4.5 | Barra inferior no celular/iPhone (Início, Ao vivo, Busca, Favoritos, Mais) | — | ✓ | ✓ | — | — | — | — | A: `app.js` `mobileNav` (`#mobileNav`); Site: `public/langa-layout.js` `#ly-tabbar` |
| 4.6 | Tela "Mais" (Filmes … Configurações, Apoiar) | — | ✓ | ✓ | — | — | — | — | `langa-layout.js` `#ly-more` (`MORE_ITEMS`), `app.js` |
| 4.7 | Menu móvel recolhível (hambúrguer) | — | ✓ | ✓ | — | — | — | — | Site `#mobile-menu`, `browser/cinema-browser.js`; A `public/cinema-native.js` |
| 4.8 | Rotas por `#hash` (abrir direto numa seção) | ✓ | ✓ | ✓ | — | — | — | — | `app.js`; `tv.js` só no navegador |
| 4.9 | Botões de rolar o menu (TV com muitos itens) | — | — | — | ✓ | ✓ | ✓ | — | `public/menu-scroll.js` |
| 4.10 | Foco volta ao item ativo do menu e foco perdido é recuperado | — | — | — | ✓ | ✓ | ✓ | ✓ | `langa-layout.js` `setupTV`/`langaRecoverFocus`; Roku `focusLibrary` |
| 4.11 | Voltar (tecla) fecha camadas na ordem: parental → legendas → listas → perfis → atualizador → teclado → player → busca → filtros → detalhes → episódios → menu | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | `tv.js` `createLangaRemote({back})`; A: `app.js` Esc; Roku `onKeyEvent` |
| 4.12 | Ilha "Apoiar" flutuante | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | `public/support.js` (2º bloco, `#support-island`); Roku `supportIsland` |
| 4.13 | Animações de entrada / título dividido (SplitText) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | `public/langa-motion.js/.css`, `split-text.bundle.js` (gerado de `src/`); Roku `pageTransition`, `homeIntro` |
| 4.14 | Aviso rápido (toast) | ✓ | ✓ | — | — | — | — | — | `app.js` `#toast` |

## 5. Início

| # | Função | Win | Cel | Site | ATV | Sam | LG | Roku | Onde está |
|---|---|---|---|---|---|---|---|---|---|
| 5.1 | Destaque (hero) com Assistir / Detalhes | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | A: `app.js` home; B: `samsung/index.html` `#tv-home` + `tv-home.js` (`featured`); Roku `homeHeadline`, `homePlay`, `homeDetails` |
| 5.2 | Fileira Continuar assistindo (barra de progresso) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | `tv-home.js` `#tv-continue` (3 cartões); Site `#continue-grid` (`browser/browser.js`); Roku `homeRows` |
| 5.3 | Remover do histórico (Continuar assistindo) | — | — | ✓ | — | — | — | — | `browser/browser.js` "Remover do histórico" |
| 5.4 | Fileira Explorar filmes | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | `tv-home.js` `#tv-movies`; Site `#cinema-movies`; Roku "Explorar filmes" |
| 5.5 | Fileira Ao vivo agora | ✓ | ✓ | — | — | — | — | — | `app.js` home |
| 5.6 | Atalhos do início (Ao vivo, Filmes, Séries, Favoritos, Busca) | ✓ | ✓ | ✓ | — | — | — | — | `app.js` (`data-ly-search`); Site `langa-layout.js` `.ly-shortcuts` |
| 5.7 | Mensagem de biblioteca vazia | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | `tv-home.js` `#tv-home-status`; `app.js` |

## 6. Ao vivo e guia

| # | Função | Win | Cel | Site | ATV | Sam | LG | Roku | Onde está |
|---|---|---|---|---|---|---|---|---|---|
| 6.1 | Ao vivo em 3 colunas: grupos com contagem · canais · prévia | ✓ | ✓ | — | ✓ | ✓ | ✓ | ⓘ | A: `app.js` `liveView` (até 400 canais); B: `tv.js` `catalogPanels` (`#live-layout`, `#live-categories`, `#grid`, `#live-summary`); Roku: grade + `categoryPanel` |
| 6.2 | Agora / a seguir com barra de progresso do programa | ✓ | ⓘ | — | ⓘ | ⓘ | ⓘ | — | A: prévia do `liveView` (precisa de guia XMLTV); B: `#live-summary` mostra só o título do programa quando a lista traz |
| 6.3 | Guia de TV (100 canais × 4 programas, por tvg-id) | ✓ | ⓘ | — | — | — | — | — | `app.js` `guide()`; no celular o item existe mas sem importar XMLTV |
| 6.4 | No celular estreito (≤719 px) tocar no canal já abre | ✓ | ✓ | — | — | — | — | — | `app.js` `liveView` |
| 6.5 | Menor atraso ao vivo: Desligado / Equilibrado / Agressivo | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | `public/live-latency.js` (`langa-live-latency`); A: `#liveLatencySetting`; TV: Ajustes; Site: `cinema-browser.js`; Roku `latencySelected` |

## 7. Catálogo: filmes, séries, episódios, rádios

| # | Função | Win | Cel | Site | ATV | Sam | LG | Roku | Onde está |
|---|---|---|---|---|---|---|---|---|---|
| 7.1 | Seções Filmes, Séries, Animes, Doramas, Rádios | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | `public/catalog-types.js` (classificação, minificado); `tv.js` `loadType`; Roku `CatalogTask.brs` |
| 7.2 | Filtro por categoria/grupo | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | A: `#groupFilter`; B: botão `#category` → `#picker`; Site `#browser-category`; Roku `showCategories` |
| 7.3 | Limpar filtros | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | — | `tv.js` `#clear`; `#browser-clear` |
| 7.4 | Grade virtualizada (dezenas de milhares de itens) | — | — | ✓ | ✓ | ✓ | ✓ | — | `public/catalog-grid.js` `createLangaGrid` (fallback com páginas `#pages`) |
| 7.5 | "Mostrar mais" (+36) | ✓ | ✓ | — | — | — | — | — | `app.js` library |
| 7.6 | Paginação / escolher pela letra | — | — | — | — | — | — | ✓ | `MS` `showPage`, "Filmes · escolha a letra", "Próxima página" |
| 7.7 | Tela de detalhes (capa, ano, grupo, sinopse, Assistir/Ver episódios, Favoritar, Voltar) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | A: modal do filme; B: `tv.js` `showDetails` (`#content-details`, `#details-watch`); Roku `homeDetails` |
| 7.8 | Assistir / Continuar / Desde o início | ✓ | ✓ | ⓘ | ⓘ | ⓘ | ⓘ | ⓘ | A: `data-restart`; B: retoma sozinho (sem botão "Desde o início") |
| 7.9 | Episódios separados por temporada ("Especiais" = temporada 0) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | A: `#episodeSeason`; B: `tv.js` `showSeriesEpisodes`, `.episode-seasons`; Site `#season-select`, `#back-series` |
| 7.10 | Cartão de episódio com imagem real ou capa da série | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | — | `public/episode-ui.js` `langaEpisodeMeta` |
| 7.11 | Voltar dos episódios para a série de origem | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | `tv.js` `seriesBackSection`, `detailsOrigin` |
| 7.12 | Fileiras horizontais com setas ← → | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | `public/rail.js` `createLangaRail`, `.rail-navigation` |

## 8. Favoritos, progresso e retomar

| # | Função | Win | Cel | Site | ATV | Sam | LG | Roku | Onde está |
|---|---|---|---|---|---|---|---|---|---|
| 8.1 | Favoritar / desfavoritar (detalhes, player) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | A: ação `favorite`, `#playerFavorite`; B: `tv.js` `favorite`; Roku "Favoritar / remover favorito" |
| 8.2 | Favoritar pelo controle (tecla amarela/405) e clique direito | — | — | ✓ | ✓ | ✓ | ✓ | ✓ | `samsung/remote.js` código 405; `tv.js` `oncontextmenu`; Roku opções (`showOptions`) |
| 8.3 | Seção Favoritos com filtro por tipo | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | A: chips Todos/Ao vivo/Filmes/Séries/Rádios |
| 8.4 | Estrela ★ no cartão favorito | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | `tv.js` `catalogTile`; Roku `menu-star.png` |
| 8.5 | Salvar progresso (a cada 5–10 s, pausa, fim) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | A: ação `progress`; B: `savePlayback` (`langa-tv-progress`); Roku `progressInfo` |
| 8.6 | Retomar de onde parou (>10 s e <95 %) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | `tv.js` `resumeTime`, `isUnfinished` |

## 9. Busca e teclado de TV

| # | Função | Win | Cel | Site | ATV | Sam | LG | Roku | Onde está |
|---|---|---|---|---|---|---|---|---|---|
| 9.1 | Busca global por tipo (Canais, Filmes, Séries, Animes, Doramas, Rádios) em fileiras | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | A: `#search`; B: `tv.js` `runGlobalSearch` (`#global-search`); Roku `showSearchRows` |
| 9.2 | Atalho "/" para buscar | ✓ | — | — | — | — | — | — | `app.js` |
| 9.3 | Campo de busca do navegador (abre/fecha) | ✓ | ✓ | ✓ | — | — | — | — | Site `#browser-search-form/-toggle/-close`; A `#native-search-toggle` (`cinema-native.js`) |
| 9.4 | Teclado de TV na tela: A–Z, 0–9, Espaço, Apagar, Limpar, Ver resultados, Voltar | — | — | — | ✓ | ✓ | ✓ | ✓ | `tv.js` `installTVSearchKeyboard` (`#tv-search-keyboard`, `#tv-search-output`); Roku `searchKeyboard` |
| 9.5 | Teclado físico / números do controle digitam na busca | — | — | — | ✓ | ✓ | ✓ | — | `tv.js` `keyEvent` (`langaTVSearchType`) |
| 9.6 | Buscar só dentro da seleção | — | — | — | — | — | — | ✓ | Roku "Buscar nesta seleção" |
| 9.7 | Busca em 42 mil títulos sem travar e com cancelamento | — | — | ✓ | ✓ | ✓ | ✓ | ✓ | `samsung/catalog.js` `createCatalog` |

## 10. Player

| # | Função | Win | Cel | Site | ATV | Sam | LG | Roku | Onde está |
|---|---|---|---|---|---|---|---|---|---|
| 10.1 | Tocar HLS/MP4 (hls.js; AVPlay no Samsung; Video node no Roku) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | A: `app.js` `play`; B: `tv.js` `play`; Roku `playSource` |
| 10.2 | Escolher fonte quando há várias ("Escolha uma fonte") | ✓ | ✓ | — | — | — | — | — | `app.js` picker de fontes |
| 10.3 | "Outra fonte" (próxima) e troca automática se falhar | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | `#source`, `tv.js` `fail()`; `player-skin.js`; Roku `nextPlayerSource` |
| 10.4 | Voltar / avançar 10 s (botões e ← →) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | `#previous`/`#next` relabel em `public/player-skin.js`; `tv.js` `seek(±10)`; Roku `seekPlayer` |
| 10.5 | Pausar / continuar (OK, Espaço, teclas de mídia) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | `#toggle`; `remote.js` 10252/415/19; Roku `togglePlayer` |
| 10.6 | Barra de posição, tempo decorrido/duração, "AO VIVO" | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | `public/playback-ui.js` (`#playback-seek`, `#playback-elapsed`, `#playback-duration`); Roku `playerHud*` |
| 10.7 | Controles somem após 4 s; 1ª seta/OK só revela | ⓘ | ⓘ | ✓ | ✓ | ✓ | ✓ | ✓ | `playback-ui.js` `autoHide`; Roku `playerHudTimer` |
| 10.8 | Tela cheia (com fallback WebKit e aviso) | ✓ | ✓ | ✓ | — | — | — | — | `player-skin.js` `createLangaFullscreen`, `#player-fullscreen`; tecla F |
| 10.9 | Volume e silenciar | ✓ | ✓ | ✓ | — | — | — | — | `player-skin.js`; A `#volumeSetting` |
| 10.10 | Legendas (escolher faixa) | ✓ | ✓ | ✓ | — | ✓ | — | — | `player-skin.js` (textTracks HTML5; AVPlay `getTotalTrackInfo` no Samsung) |
| 10.11 | Favoritar e nome do título dentro do player | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | `#playerFavorite`, `#now`, `#player-source-label` |
| 10.12 | Autoplay (configurável) | ✓ | ✓ | — | — | — | — | — | `app.js` `#autoplaySetting` |
| 10.13 | Parar ao sair do app / mudar de aba | — | — | ✓ | ✓ | ✓ | ✓ | — | `tv.js` `visibilitychange` |
| 10.14 | Foco volta ao cartão de origem ao fechar o player | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | `langa-layout.js` `setupFocusReturn`; `tv.js` `stop()` |
| 10.15 | Mensagens de erro ("Nenhuma fonte compatível respondeu.") | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | `app.js`, `tv.js`, `MS` |
| 10.16 | Proxy de mídia e reescrita HLS (cabeçalhos, Referer) | ✓ | ✓ | — | ✓ | — | — | — | `server.cjs` `/media`; `LibraryServer.java` `source-stream` |

## 11. Atualizador do aplicativo

| # | Função | Win | Cel | Site | ATV | Sam | LG | Roku | Onde está |
|---|---|---|---|---|---|---|---|---|---|
| 11.1 | Aviso "Nova versão disponível" | ✓ | ✓ | — | ✓ | — | — | — | `public/updates.js` (`#langa-update`), `/api/update` em `server.cjs` + `lib/updater.cjs` / `UpdateManager.java` |
| 11.2 | Botões **Baixar agora / Depois / Pular esta versão** | ✓ | ✓ | — | ✓ | — | — | — | `updates.js` (`primary`, `secondary[data-update-dismiss]`, `skipButton`) |
| 11.3 | Progresso do download e "Cancelar download" | ✓ | ✓ | — | ✓ | — | — | — | `updates.js` `<progress>` |
| 11.4 | "Instalar agora" (só por ação do usuário) | ✓ | ✓ | — | ✓ | — | — | — | `updates.js`; `UpdateFileProvider.java` |
| 11.5 | Entrada "Atualizações" / "Verificar atualizações" | ✓ | ✓ | — | ✓ | — | — | — | `updates.js` `.langa-update-entry`; TV: `tv-home.js` Ajustes |

## 12. Apoiar / Pix

| # | Função | Win | Cel | Site | ATV | Sam | LG | Roku | Onde está |
|---|---|---|---|---|---|---|---|---|---|
| 12.1 | Tela Apoiar com texto e QR Code Pix | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | `public/support.js` `createLangaSupport`, `support-pix.png`; Roku `supportGroup`, `images/support-pix.png` |
| 12.2 | Botão "Copiar Pix" | ✓ | ✓ | ✓ | — | — | — | — | `support.js` (só fora da TV), lê `support-config.json` |
| 12.3 | Mesmo QR e configuração Pix em todas as cópias | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | trava em `test/cinema-features.test.cjs` |

## 13. Downloads (só no site)

| # | Função | Win | Cel | Site | ATV | Sam | LG | Roku | Onde está |
|---|---|---|---|---|---|---|---|---|---|
| 13.1 | Página Downloads com cartões por aparelho | — | — | ✓ | — | — | — | — | `tv.js` `loadDownloads` (`#downloads`, `#download-grid`), `downloads.json` |
| 13.2 | Código do app Downloader + "Copiar código" | — | — | ✓ | — | — | — | — | `tv.js` `.downloader-code` |
| 13.3 | Download em partes com verificação SHA-256 e retomada | — | — | ✓ | — | — | — | — | `browser/downloads.js` `langaSaveDownload` |
| 13.4 | Instalar como app (PWA) e ajuda do iPhone | — | — | ✓ | — | — | — | — | `#install-app`, `#install-home`, `#install-help` (`cinema-browser.js`) |
| 13.5 | Janela "Plataformas" (links por aparelho) | ✓ | ✓ | — | — | — | — | — | `app.js` `#platformButton` |

## 14. Ajustes / configurações

| # | Função | Win | Cel | Site | ATV | Sam | LG | Roku | Onde está |
|---|---|---|---|---|---|---|---|---|---|
| 14.1 | Tela Ajustes | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | A: `app.js` `settings()`; B: `tv-home.js` `#tv-settings` → `#picker` "Ajustes do LangaTV"; Site: `cinema-browser.js`; Roku `settingsSelected` |
| 14.2 | Versão do app visível | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | `app.js` "Versão x", `index.html` rodapé; `tv.js` `VERSION`; Roku "LangaTV 1.5.0 · Roku" (`scripts/version.cjs` edita todos) |
| 14.3 | Modo TV (navegação por setas no Windows) | ✓ | ✓ | — | — | — | — | — | `app.js` `#tvSetting` |
| 14.4 | Movimento reduzido | ⓘ | ⓘ | ⓘ | ⓘ | ⓘ | ⓘ | ✓ | Web: segue o sistema (`prefers-reduced-motion` em `langa-motion.js/.css`, `cinema.css`, `styles.css`), Ajustes só informa; Roku: chave liga/desliga (`reduceMotion`, ligado por padrão) |
| 14.5 | **Tamanho de texto** | — | — | — | — | — | — | — | **Não existe** no código. Só há `setTextZoom(100)` fixo no Android TV. Ver "Achados" |
| 14.6 | Ajuda com atalhos de teclado (/, H/F1, Espaço, ←/→, F, Esc) | ✓ | — | — | — | — | — | — | `app.js` modal de ajuda (`#helpButton`) |
| 14.7 | Atalhos em Ajustes para Séries, Rádios, Guia, Listas | ✓ | ✓ | — | — | — | — | — | `app.js` `settings()` |

## 15. Controle remoto e teclas

| # | Função | Win | Cel | Site | ATV | Sam | LG | Roku | Onde está |
|---|---|---|---|---|---|---|---|---|---|
| 15.1 | Navegação espacial por setas + OK | ✓ | — | — | ✓ | ✓ | ✓ | ✓ | B: `samsung/remote.js`; A: `app.js` modo TV; Roku `onKeyEvent` |
| 15.2 | Voltar: Tizen 10009, webOS 461, Esc 27 | ✓ | — | ✓ | ✓ | ✓ | ✓ | ✓ | `remote.js` `handle` |
| 15.3 | Teclas de mídia (Play/Pause/Stop/FF/RW) registradas no Tizen | — | — | — | ✓ | ✓ | ✓ | ✓ | `tv.js` `tizen.tvinputdevice.registerKey`; `remote.js` |
| 15.4 | Ponte de teclas do Android TV (`langaRemoteKey`, `langaMediaKey`, `langaBack`) | — | — | — | ✓ | — | — | — | `tv.js` fim; `MainActivity.java` |
| 15.5 | OK com tecla repetida não dispara duas vezes | — | — | — | ✓ | ✓ | ✓ | — | `remote.js` (`e.repeat`) |

## 16. Sistema e dados

| # | Função | Win | Cel | Site | ATV | Sam | LG | Roku | Onde está |
|---|---|---|---|---|---|---|---|---|---|
| 16.1 | Funciona offline com service worker | ✓ | ⓘ | — | — | — | — | — | `public/sw.js` registrado em `app.js` |
| 16.2 | Biblioteca sem catálogo pré-configurado | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | `scripts/verify-site.cjs`; `resources/empty-library.json` |

---

## Dados que o redesign não pode mudar

| Tipo | Nomes |
|---|---|
| localStorage (motor B e celular) | `langa-tv-favorites`, `langa-tv-saved`, `langa-tv-progress`, `langa-profiles-v1`, `langa-parental-v1`, `langa-live-latency` |
| IndexedDB | `LangaTV-sources` (`source-store.js`) |
| Registro Roku (seção `LangaTV`) | `sourceUrls`, favoritos/progresso por `profileKey()`, `progressInfo`, `reduceMotion`, `liveLatency`, `kidsProfile`, `parentalSecret` |
| API local (`server.cjs`) | `/api/state`, `/api/action`, `/api/play`, `/api/episodes`, `/api/catalog`, `/api/sync-status`, `/api/parental`, `/api/update[/…]` |
| API Android extra | `/api/tv-catalog`, `/api/tv-profile`, `/api/user-sources`, `/api/source-fetch`, `/api/source-stream` |
| Ações (`/api/action`) | `source`, `refresh`, `remove-source`, `addon`, `remove-addon`, `epg`, `favorite`, `progress`, `profile`, `rename-profile`, `remove-profile`, `switch-profile`, `settings`, `sync-now`, `parental-setup`, `parental-unlock`, `parental-lock` |
| Funções globais usadas entre módulos | `langaOpenSafety`, `langaSafety*`, `langaProfiles*`, `langaSources*`, `langaUpdate*`, `langaRecoverFocus`, `langaTVHomePaint`, `langaInvalidateHome`, `langaBrowserPaint`, `langaHideGlobalSearch`, `langaTVSearchType`, `langaCloseDetails`, `langaPlayerFullscreen`, `langaClosePlayerTracks`, `tvRemote`, `createLanga*`, `installLanga*` |

## Achados para o Líder e o Auditor

1. **Tamanho de texto não existe hoje** (nem web, nem Android, nem Roku). Se o plano quiser essa opção, ela é função nova, não redesign; precisa de decisão.
2. **Movimento reduzido** só tem chave própria no Roku. Na web segue o sistema operacional e a tela Ajustes só informa.
3. **Rótulos velhos no HTML**: `samsung/index.html` e `browser/index.html` dizem "30 segundos" em `#previous`/`#next`; `player-skin.js` troca para 10 s em tempo de execução. O novo HTML deve dizer 10 s.
4. **Dois motores web** (A e B) desenham as mesmas funções de jeitos diferentes. O Auditor precisa testar os dois.
5. **Roku** não tem M3U, Xtream nem perfis personalizados (só Principal e Infantil). Não é regressão; é o estado atual.
6. `mobile/android/tv-remote.js` e `mobile/android/tv.css` não entram em nenhum pacote (o build do Android TV usa `samsung/remote.js` e `samsung/tv.css`), mas `test/tv-remote.test.cjs` ainda testa `tv-remote.js`. Não apagar sem decisão.
