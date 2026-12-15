# LangaTV 1.5.1 — Diagnóstico do player na TV (navegação pelo controle remoto)

Etapa somente leitura: nenhum código foi alterado. Referências `arquivo:linha` valem para a branch `redesign-1.5.1` no commit `d9d0545`.
Os arquivos de linha única minificada (`samsung/tv.js`, `public/langa-layout.js`) são citados pela linha que contém o trecho.

## 1. Resumo

| # | Problema | Gravidade | Aparelhos |
|---|----------|-----------|-----------|
| P1 | Depois que os controles somem (4 s), setas e OK são "engolidos": os controles não voltam e o foco fica preso | **Crítica (causa principal do relato)** | Samsung, LG, Android TV |
| P2 | Ao fechar o player, o foco não volta ao cartão de origem (cai no menu ou no botão "Voltar" dos detalhes) | Alta | Samsung, LG, Android TV |
| P3 | "Outra fonte" reinicia o player inteiro (some e reaparece, foco pula, controles resetam); não existe lista de fontes | Alta | Samsung, LG, Android TV (Roku tem variante) |
| P4 | Painel de legendas não prende o foco; setas saem dele para os controles atrás | Média | Samsung, LG, Android TV |
| P5 | Botão de legendas fica sempre desativado no Samsung (AVPlay) | Média | Samsung |
| P6 | No site/computador, ← → sempre avançam/voltam 10 s, então o teclado não anda entre os botões | Média | Site, Windows/desktop (não afeta TV) |
| P7 | Player da TV não tem botão de favoritar; a tecla amarela não faz nada dentro do player | Baixa | Samsung, LG, Android TV |
| P8 | Busca espacial pode pular de forma inesperada entre a barra de tempo larga e a fileira de botões | Baixa / testar | Samsung, LG, Android TV |
| R1–R4 | Roku: HUD lembra o último botão, Back fecha direto, "Outra fonte" sem retorno, teclas Replay/Options ignoradas | Baixa–média | Roku |

## 2. Caminho de uma tecla no Motor B (para ler os problemas)

```
tecla do controle
  └─ samsung/tv.js:74 keyEvent (listener em captura)
       1. browserEdition? → sai (site usa outro caminho)
       2. window.langaRecoverFocus(e)        ← public/langa-layout.js:65-68 (só no body.shell-tv)
       3. TV: digitação na busca
       4. playing → playbackUI.handle(e)      ← public/playback-ui.js:20-22
       5. picker / trilho ← →
       6. tvRemote.handle(e)                   ← samsung/remote.js:10-33
            Back 10009/461/27 → options.back() → tv.js:73 back() → stop()
            OK 13 → click no elemento focado
            setas → grade ou busca espacial (|primário| + |secundário|×4)
```

Android TV entra pelo mesmo caminho: `mobile/android/src/tv/langa/app/MainActivity.java:33-38` converte DPAD/OK em `langaRemoteKey('ArrowX'/'Enter')`, mídia em `langaMediaKey(...)` e Back em `langaBack()` (10009); as pontes ficam em `samsung/tv.js:75`.

## 3. Problemas encontrados

### P1 — Controles somem e as setas/OK param de funcionar (causa principal)

- **Onde:**
  - `public/playback-ui.js:11` `hide()`: depois de 4 s (`arm()`, linha 12) adiciona `playback-controls-hidden` em `#controls` e `#player-top` **e tira o foco** do botão focado (o foco vai para o `body`).
  - CSS do estado escondido usa `visibility:hidden`: `public/player-skin.css:1` (regra 22 do arquivo), `samsung/tv.css:6`, `samsung/cinema-tv.css:2`, `browser/browser.css:10`.
  - `samsung/tv.js:74`: `langaRecoverFocus(e)` roda **antes** de `playbackUI.handle(e)`.
  - `public/langa-layout.js:65-68`: com o foco perdido, escolhe o primeiro `#playback button` que não está "perdido". A função `lost()` (linha 71) só olha o atributo `hidden` e `getClientRects()`. Um botão com `visibility:hidden` tem retângulo, então conta como válido. O código chama `focus()` nele, **o navegador recusa** (elemento invisível não recebe foco), e mesmo assim a função devolve `true` e cancela a tecla.
- **Efeito:** `playbackUI.handle` nunca roda, então os controles nunca reaparecem. Cada seta ou OK repete o mesmo ciclo. O usuário só sai com Back (que fecha o player) ou usa teclas de mídia. Bate com "bugava e não dava pra navegar".
- **Prova:** leitura do código + teste no Chromium (Playwright): botão dentro de `visibility:hidden` → `getClientRects().length = 1`, `focus()` não muda `document.activeElement`.
- **Origem:** regressão do commit `0c9b756` ("TV: setas no player, foco recuperado"), que adicionou a recuperação de foco sem considerar o estado escondido do player.
- **Agravante:** `samsung/remote.js:5` `visible()` também usa só `getClientRects()`, então `ensure()` (linha 8) pode tentar focar botões invisíveis do player.
- **Aparelhos:** Samsung, LG, Android TV. O site não é afetado (`keyEvent` sai em `browserEdition`, e `setupTV` só roda em `shell-tv`, `langa-layout.js:84`).
- Confirma as suspeitas **2** (1ª tecla engolida, na prática todas) e **3** (foco cai em elemento invisível).

### P2 — Back fecha o player, mas o foco não volta ao cartão de origem

- **Onde:** `samsung/remote.js:12` → `options.back()` → `samsung/tv.js:73` `back()` → `stop()` (`samsung/tv.js:65`), depois `ensure()`.
- **Causa:** `stop()` tenta focar o bloco da grade (`continuousGrid.focus(index)`) ou `$('search')`. Quando o vídeo foi aberto da Home, da busca ou dos detalhes, esses elementos estão dentro de uma área escondida, o foco falha, e logo em seguida `ensure()` foca o **primeiro** candidato da tela (item do menu, ou o botão "Voltar" dos detalhes em vez de "Assistir"). `setupFocusReturn` (`public/langa-layout.js:72-80`) só devolve o foco salvo se ele estiver perdido, mas `ensure()` já o colocou em outro lugar.
- **Aparelhos:** Samsung, LG, Android TV. Confirma a suspeita **5** (Back deixa o foco no lugar errado). Back em si fecha a coisa certa: painéis e diálogos abertos são tratados antes do player na ordem de `back()`.

### P3 — "Outra fonte" reinicia tudo e não há lista de fontes

- **Onde:** `samsung/tv.js:71` `$('source').onclick=fail`; `fail()` em `samsung/tv.js:66` faz `sourceIndex++` e chama `play()`; `play()` (`samsung/tv.js:67`) começa com `stop()`.
- **Causa:** trocar de fonte passa pelo mesmo caminho de "fechar player": `#playback` some e volta (pisca), salva progresso, fecha/abre o AVPlay, o foco vai para a grade e depois para `#toggle`. Só dá para avançar para a próxima fonte, sem ver a lista; o Motor B não tem o seletor "Escolha uma fonte" que o Motor A tem.
- **Aparelhos:** Samsung, LG, Android TV.

### P4 — Painel de legendas não prende o foco

- **Onde:** `public/player-skin.js:29-33` (painel `.player-tracks-panel`, `role=dialog`), escopo do controle em `samsung/tv.js:73` (todo `#playback`).
- **Causa:** o escopo da navegação é o player inteiro, então ↑/↓ saem do painel para os botões atrás. O painel usa `ui.waiting()` como truque para impedir o auto-hide.
- **Aparelhos:** Samsung (quando funcionar), LG, Android TV.

### P5 — Legendas sempre desativadas no Samsung

- **Onde:** `public/player-skin.js:29-33` `refreshTracks` só escuta eventos do `<video>` (`loadedmetadata`, `playing`, `addtrack`); no Samsung `play()` esconde o `<video>` e usa `#av-player` (`samsung/tv.js:67`).
- **Efeito:** o botão de legendas nunca é ativado com AVPlay. **Correção para o inventário:** item 10.10 marca Samsung ✓, mas na prática não funciona.

### P6 — Site/computador: ← → sempre buscam

- **Onde:** `public/player-skin.js:35` (quando `options.keyboard`, que é `browserEdition` em `samsung/tv.js:94`).
- **Causa:** ← → avançam/voltam 10 s em qualquer foco que não seja campo de texto. Na TV isso **não** acontece: lá ← → só buscam com a barra de tempo focada (`public/playback-ui.js:22`). **Suspeita 1 descartada para TV**, confirmada só para site/desktop.

### P7 — Sem favoritar no player da TV

- **Onde:** `samsung/tv.js:94` não passa `favoriteButton` para `installLangaPlayerSkin` (`public/player-skin.js:16`); a tecla 405 (`samsung/remote.js:18`) não acha item dentro do player.
- **Correção para o inventário:** item 10.11 marca TV ✓, mas o botão não existe no player da TV.

### P8 — Geometria da fileira de botões (suspeita 4, parcial)

- **Layout atual:** linha 1 `#player-top` (← fechar, título, fonte atual); linha 2 barra de tempo (`#playback-elapsed`, `#playback-seek` larga, `#playback-duration`); linha 3 `.player-transport` (voltar 10 s, play, avançar 10 s, "Outra fonte", espaço, legendas). Regras em `public/player-skin.css:3-16`, `public/langa-layout.css:219-235`, `samsung/cinema-tv.css:47-49,119-122`.
- **Risco:** a busca espacial mede a partir do centro de cada elemento (`samsung/remote.js:27-31`). Da barra de tempo larga, ↓ tende a ir para o botão do meio, não para o primeiro; de "Outra fonte", → pula o espaçador até legendas. `.player-transport` tem `flex-wrap:wrap` (`player-skin.css`, regra 56) e em `.shell-tv` os botões passam a 80–96 px (`langa-layout.css:233-235`): se a fileira quebrar em 2 linhas em 1280×720, ↑/↓ ficam imprevisíveis. Não há botões desalinhados de forma grave; o problema é a falta de um modelo de linhas explícito.

### Suspeitas descartadas ou sem evidência no código

- **6 — AVPlay captura teclas ou cobre os controles:** sem evidência. `#av-player` é um `<object>` com `pointer-events:none` (`samsung/tv.css:48`), não é candidato de foco, e o vídeo do AVPlay é desenhado numa camada de hardware atrás da página. `setDisplayRect(0,0,1920,1080)` é fixo (`samsung/tv.js:67`). **Precisa de teste no aparelho.**
- **7 — Códigos de tecla diferentes por TV:** o código já cobre Back 10009 (Tizen), 461 (webOS), 27 (Esc) e mídia 10252/415/19/413/417/412 (`samsung/remote.js:12-18`, registro Tizen em `samsung/tv.js:76`). Android TV chega por ponte com `keyCode` próprio e **sem `repeat`**, então segurar OK repete cliques (o filtro `e.repeat` de `samsung/remote.js:21` não age; a ponte só manda OK com `repeatCount 0`, o que evita isso). LG Magic Remote em modo ponteiro: movimento de mouse mostra os controles; clique com ponteiro não passa pelo modelo de foco. **Precisa de teste no aparelho.**

### Roku (`roku/components/MainScene.brs`, `MainScene.xml:18-19`)

O Roku tem HUD próprio (5 ações: Pausar/continuar, ↶ 10s, ↷ 10s, Outra fonte, Fechar) e não sofre do P1: com o HUD escondido, qualquer seta/OK só mostra o HUD (`MainScene.brs:934-938`).

- **R1** `m.hudIndex` é iniciado só uma vez (`MainScene.brs:13`) e nunca volta a 0 ao abrir outro vídeo: se o usuário fechou pelo botão "Fechar", o próximo vídeo abre com "Fechar" selecionado e dois OKs fecham o player.
- **R2** Back sempre fecha o vídeo (`MainScene.brs:920-923`), mesmo com o HUD aberto; o esperado é Back esconder o HUD primeiro (ou manter o comportamento, mas igual em todos os aparelhos; ver modelo abaixo).
- **R3** "Outra fonte" com menos de 2 fontes não faz nada e não avisa (`MainScene.brs:912-914`); com várias, só avança em círculo, sem lista.
- **R4** ↑/↓ não fazem nada com o HUD aberto (`MainScene.brs:939-940`); não há linha de tempo focável. Teclas `replay` e `options` (*) não são tratadas (`playerKey` devolve `false`).
- Observação: o HUD foi desenhado para `ui_resolutions=hd` (1280×720, `roku/manifest:5`), o que está coerente.

## 4. Modelo de navegação proposto para o novo player (todos os aparelhos)

Princípio: o player tem **estado de foco próprio**, em linhas fixas, e trata as teclas **antes** de qualquer recuperação de foco ou navegação espacial.

```
┌──────────────────────────────────────────────────────────┐
│ LINHA 0  [ ← Fechar ]  Título · Fonte atual   [ ★ ]       │  (★ só se houver favoritar)
│                                                          │
│ LINHA 1  00:12 ━━━━━━━━━━●──────────────────────── 1:42:10 │  barra de tempo
│ LINHA 2  [↶10] [ ▶❚❚ ] [10↷]   [ Fonte ]  [ Legendas ]    │  botões
└──────────────────────────────────────────────────────────┘
```

| Estado / foco | ↑ | ↓ | ← | → | OK | Back |
|---|---|---|---|---|---|---|
| Controles escondidos | mostra, foco em Play | mostra, foco em Play | volta 10 s e mostra a barra | avança 10 s e mostra a barra | mostra, foco em Play (não pausa) | fecha o player |
| Linha 0 (topo) | — | linha 1 | item anterior | próximo item | ativa | esconde controles |
| Linha 1 (barra de tempo) | linha 0 | linha 2 (Play) | volta 10 s | avança 10 s | pausa/continua | esconde controles |
| Linha 2 (botões) | linha 1 | — | botão anterior (para no 1º) | próximo botão (para no último) | ativa | esconde controles |
| Painel "Escolha uma fonte" ou legendas | item anterior | próximo item | — | — | escolhe e fecha o painel | fecha o painel, foco volta ao botão que abriu |

Regras complementares:

1. **Auto-hide não tira o foco.** Esconder é só visual (classe no `#playback`, ex. `opacity:0` + `pointer-events:none`, nunca `visibility:hidden`/`display:none` nos botões focados). Ao reaparecer, o foco continua onde estava; ao abrir, foco em Play.
2. **Ordem das teclas:** quando `playing`, o player trata a tecla primeiro; `langaRecoverFocus` não roda com o player aberto (ou ignora elementos com `visibility:hidden`/opacidade zero).
3. **Auto-hide pausado** enquanto houver painel aberto, vídeo pausado, carregando ou erro.
4. **Teclas de mídia iguais em todos:** Play/Pause/Play-Pause (10252/415/19 e `play` no Roku), FF/RW ±10 s (417/412, `fastforward`/`rewind`), Stop (413) fecha o player, Back conforme a tabela. Mostram os controles por 4 s sem mexer no foco.
5. **Fechar o player** devolve o foco ao elemento que abriu o vídeo (cartão, "Assistir" nos detalhes, item da busca); `ensure()` não pode sobrescrever esse retorno.
6. **Botão "Fonte"** (substitui "Outra fonte", visível em todos os aparelhos, inclusive com 1 fonte, mostrando "1 fonte disponível"): abre a lista "Escolha uma fonte" com nome, qualidade e a fonte atual marcada; o painel prende o foco. A troca usa uma função nova do tipo `selectSource(i)` que troca só a mídia (guarda a posição, não chama `stop()`, não esconde `#playback`, não mexe no foco), e `fail()` continua existindo para o avanço automático em erro.
7. **Roku:** mesmo modelo com nós SceneGraph: linha de tempo focável (←→ = ±10 s), fileira de botões, `hudIndex = 0` (Play) a cada abertura, Back esconde o HUD antes de fechar, "Fonte" abre uma lista (`LabelList`/`Dialog`).
8. **Site/desktop:** ← → só buscam quando a barra de tempo está focada ou com os controles escondidos; com foco num botão, Tab/setas andam entre botões (resolve P6). Atalhos de teclado (espaço, J/L, F, M) podem continuar.

Nada disso exige mudar IDs: `#playback`, `#controls`, `#player-top`, `#back`, `#toggle`, `#previous`, `#next`, `#source`, `#now`, `#video`, `#av-player`, `#playback-seek`, `#playback-elapsed`, `#playback-duration`, `#player-fullscreen`, `#player-source-label` e os nós Roku (`video`, `playerHud`, `hudAction0..4`, `playerHudTimer`) podem ser mantidos. Novos elementos (painel de fontes) ganham IDs novos. Nenhuma rota, chave de armazenamento (`progress`, `progressInfo`, favoritos) ou função do inventário 10.1–10.16 precisa sair.

## 5. O que só dá para confirmar no aparelho

| Teste | Samsung | LG | Android TV | Roku |
|---|---|---|---|---|
| Esperar 5 s com o vídeo tocando, apertar seta e OK: controles voltam e o foco aparece (P1) | ✓ | ✓ | ✓ | ✓ |
| Back com controles abertos, escondidos e com painel aberto (P2, modelo) | ✓ (10009) | ✓ (461) | ✓ (ponte `langaBack`) | ✓ |
| Fechar o player aberto da Home, da busca e dos detalhes: foco volta ao item de origem (P2) | ✓ | ✓ | ✓ | ✓ |
| Trocar de fonte pela lista sem o player piscar, mantendo a posição (P3) | ✓ AVPlay | ✓ | ✓ | ✓ |
| Legendas com AVPlay (P5) | ✓ | — | — | — |
| Teclas de mídia físicas (Play/Pause, FF/RW, Stop) | ✓ | ✓ | ✓ | ✓ |
| AVPlay não cobre os controles nem rouba teclas (suspeita 6) | ✓ | — | — | — |
| Magic Remote em modo ponteiro (clique e movimento) | — | ✓ | — | — |
| Segurar OK/setas (repetição) | ✓ | ✓ | ✓ (sem `repeat`) | ✓ |
| Fileira de botões em 1280×720 e 1920×1080 sem quebrar linha (P8) | ✓ | ✓ | ✓ | ✓ (hd) |

## 6. Correções sugeridas ao inventário (`docs/1.5.1/inventario.md`)

- 10.10 Legendas: Samsung ✓ → ✗ na prática (P5).
- 10.11 Favoritar no player: TV ✓ → ✗ (P7).
