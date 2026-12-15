# LangaTV 1.5.1 · Direção visual e sistema de interface

**Estado:** proposta para revisão do usuário, 14/12/2026. As telas em HTML são maquetes estáticas; títulos, canais, programação, fontes e estados são exemplos inventados. Nenhum catálogo, pôster real ou download foi incluído. A identidade conserva **a logo atual L + play** de `resources/brand/` e os azuis **#2A64F5 / #7EA1FF** aprovados.

## Ideia

**Uma biblioteca em sintonia.** A interface tem ritmo de programação: uma área de destaque clara, faixas de conteúdo com alinhamento firme e um guia que organiza o tempo. A TV deixa de ser uma coluna de ícones e mosaicos escuros: os nomes das seções ficam visíveis na lateral, a seleção ganha contorno branco amplo e o painel azul profundo sustenta textos legíveis a distância. Cartazes de exemplo são blocos tipográficos originais, não imagens de filmes. O player escurece apenas para assistir.

Não reproduzir a composição de `reference/design-1.5.0` nem a dos serviços citados em `referencias.md`. A logo não é redesenhada. Nos mockups, a cópia exata de `resources/brand/logo-horizontal.svg` está em `assets/` para funcionar sem o app.

## Tokens de base

| Token | Valor | Papel |
| --- | --- | --- |
| `bg` | `#09162F` | fundo de navegação e biblioteca |
| `surface` | `#102143` | painéis e destaque |
| `surface-raised` | `#182B50` | tecla, campo e linha ativa |
| `line` | `#47618D` | divisão e contorno neutro |
| `text` | `#F4F7FF` | texto principal |
| `text-secondary` | `#BCCBE9` | ajuda e metadado |
| `brand` | `#2A64F5` | seleção, botão primário, progresso |
| `brand-light` | `#7EA1FF` | detalhe de marca e foco auxiliar |
| `focus-stroke` | `#FFFFFF` | contorno do foco, 3 px |
| `success` | `#B9E6D3` | sucesso com rótulo |
| `warning` | `#FFE0A3` | atenção com rótulo |
| `error` | `#FFB1B1` | erro com rótulo |
| `player-bg` | `#071022` | vídeo sem imagem ou enquanto carrega |

Contraste calculado sobre cores sólidas: `text/bg` **16,78:1**; `text-secondary/bg` **11,01:1**; `text/surface` **14,84:1**; branco/`brand` **4,95:1**; `text`/`brand` **4,62:1**. Cada rótulo de estado deve manter pelo menos 4,5:1, e nenhum estado depende só de cor. O foco tem **contorno branco, 2 px de distância e preenchimento azul**; em vídeo, usar placa azul opaca atrás da seleção. Não usar brilho borrado, glass ou sombra grande.

## Tipografia, espaço e forma

- **Source Sans 3 Regular/Semibold**, arquivos locais em `fonts/`, sob **SIL Open Font License 1.1** (`fonts/OFL-SourceSans3.txt`). Uma família basta para interface, nomes e dados; fonte de sistema Roku é exceção técnica. Não depender de CDN. Numerais de tempo/progresso usam largura fixa (`tabular-nums`).
- TV 1280×720: título de seção 38 px/42; título de destaque 39/41; cabeçalho de painel 24/29; linha e ação 18/24; metadado essencial ≥16 px; nota não essencial 14 px. Em 1920×1080, escalar tudo por **1,5** (54–59 px para títulos, 24–27 px para controles).
- Computador 1440×900: título 40 px; texto 18 px; legenda 15 px. Tablet 768–1023 px: rail pode virar barra curta, preservando rótulos. Celular ≥320 px: título 29 px, texto 16 px, controle ≥44 px; navegação principal de cinco itens na base, “Mais” abre demais seções. Área útil respeita recorte e barra do sistema.
- Espaço TV em múltiplos de 8 px: 8, 16, 24, 32, 48, 64. Desktop: 4, 8, 12, 16, 24, 32, 48. Celular: 4, 8, 12, 16, 20, 24, 32.
- Raio de 4–5 px em teclas, campos, cartões e painéis. Avatar é circular. Superfícies planas, separadas por valor e divisória. Nenhuma sombra é necessária na TV; sobreposição pode ter placa opaca.
- Área segura TV **5%**: 64 px nas laterais e 36 px no alto/baixo do canvas 1280×720. Em 1920×1080: 96 × 54 px. Fundos podem sangrar até a borda; texto, ação e foco não.

## Grade espacial da TV

Canvas 1280×720. Topo `x=64,y=36,h=54`. Conteúdo `x=64,y=115,w=1152,h≤569`. Rail de texto `w=206`, linha vertical, página começando em `x=294` e terminando em `x=1216`. A lateral mostra seções por nome; `Apoiar` e `Minhas listas` continuam visíveis. Em um app real, se a altura não comportar todas, o rail rola e mostra indicação de continuidade; jamais sobrepor o último item ao perfil. O perfil também está no topo direito.

As linhas, teclas e cartões se alinham em colunas explícitas. Uma seta move ao vizinho mais próximo **na mesma faixa**, sem saltos diagonais. Ao chegar ao fim de uma fileira, a seta não teletransporta o foco; botão visível de próxima fileira/página quando aplicável. `OK` ativa uma vez, mesmo com repetição da tecla. Ao fechar camada, foco retorna ao botão que a abriu; ao sair do player, ao cartão de origem. Se conteúdo some por atualização de lista, foco vai ao primeiro item visível do mesmo grupo, e só então ao menu.

**Voltar** fecha na ordem preservada no inventário, com a nova camada de fontes antes do player: parental → legendas → listas → perfis → atualizador → teclado → **lista de fontes** → player → busca → filtros → detalhes → episódios → menu. Restaurar posição de rolagem. Toda camada tem título, ação de fechar e foco inicial definido. Não deixar nós invisíveis focalizáveis.

### Teclado da TV

- Busca: **A–Z**, Espaço, Apagar, Limpar e Buscar. Não mostrar modo numérico na busca. Campo com valor digitado fica acima da grade e nunca sai da tela; resultados aparecem à direita, sem cobrir o campo.
- Listas: grade **A–Z e 0–9**, modo de maiúsculas/minúsculas, atalhos **`https://`**, **`.`**, **`/`**, **`:`**, **`@`**, **`-`**, **`_`**, Espaço, Apagar, Limpar e Concluir. **Símbolos** troca a mesma grade para `?`, `&`, `=`, `%`, `#`, `+`, `~` e demais caracteres aceitos em URL, sem deslocar o foco para uma grade nova. Para M3U e Xtream, o mesmo teclado completo abre no campo editado; senha é mascarada, com controle explícito de mostrar temporariamente.
- Em 720p, tecla **58×54 px**, vão horizontal e vertical **10 px**, 9 colunas fixas: largura 602 px. Em 1080p: **87×81 px**, vão 15 px. O contorno cresce visualmente 5 px para fora da tecla focada, sem encostar na vizinha. Ações têm altura ≥54 px. A mesma coluna mantém direção previsível ao alternar maiúsculas, números e símbolos.
- `OK` insere; `←/→/↑/↓` navegam; Voltar fecha o teclado preservando texto e foco no campo. Limpar pede confirmação se houver endereço completo. O botão Buscar/Concluir fica fora da grade de letras e é alcançável pela última linha. IME nativo pode substituir a grade onde funcionar melhor, desde que campo, foco, retorno e atalhos sejam equivalentes. Roku prefere diálogo SceneGraph nativo.

### Busca com capas e resposta durante a digitação

- A consulta aparece no campo a cada letra. Após a última tecla, aguardar cerca de **300 ms** antes de pesquisar; cancelar consulta anterior quando chega outra letra. Para o catálogo de cerca de 42 mil títulos, aplicar busca indexada/assíncrona do motor, limitar a primeira leva a **até 6 capas por grupo** e oferecer próxima página/mais resultados. Não carregar milhares de nós ou imagens de uma vez. O número exibido deve vir do resultado real, nunca de uma estimativa da interface.
- Os tipos do inventário continuam acessíveis em **filtros alinhados**: Todos, Canais, Filmes, Séries, Animes, Doramas e Rádios. Na TV, a grade à direita do teclado tem duas colunas de capas; no computador e tablet, três colunas; no celular, duas colunas. Capa ausente ou ainda carregando vira **bloco de cor com título**. A imagem real carrega progressivamente sem mover o cartão, o foco ou a rolagem.
- Na TV, seta **direita** na tecla Buscar ou na borda direita da grade de letras entra no primeiro filtro/primeira capa visível, na mesma faixa. Setas percorrem a grade sem saltos diagonais; **Voltar**, quando o foco está nos resultados, retorna à última tecla do teclado, preservando consulta e posição. Voltar novamente fecha o teclado conforme a hierarquia geral. `OK` em capa abre o detalhe. Teclado físico e números do controle continuam alimentando o mesmo campo; o teclado de URL de listas não muda.
- Estados: **campo vazio** mostra instrução e atalhos; **buscando** mostra rótulo e esqueletos no lugar das capas; **sem resultados** explica o termo e permite trocar tipo ou editar; **muitos resultados** oferece paginação por tipo; **item bloqueado** pelo controle parental **não aparece nem gera cartão, título, contagem ou lacuna**. Atualizações assíncronas nunca roubam o foco. A prévia estática usa títulos inventados, sem catálogo embutido.

## Componentes e estados

| Componente | Regra visual e interação |
| --- | --- |
| Rail / navegação | Nomes por extenso, seleção azul sólida, foco branco; grupos numerosos rolam com indicador. Computador aceita mouse/teclado. Celular usa Início, Ao vivo, Busca, Favoritos, Mais e a página Mais dá acesso a todas as demais seções. |
| Destaque do Início | Título e duas ações Assistir/Detalhes, sem depender de pôster. Se não há fonte, substituir pelo convite de adicionar lista. Continuar assistindo mostra progresso real por perfil; seção vazia mostra retorno ao catálogo. |
| Cartaz / fileira | Arte da fonte quando houver; sem arte, bloco tipográfico com título e grupo. Sem avaliação, popularidade, sinopse ou programação inventada. Foco externo 3 px; não escalar fisicamente o cartão a ponto de encostar no vizinho. |
| Catálogo | Filtro por grupo e limpar filtro, fileiras horizontais e grade com paginação/virtualização conforme motor. Mostrar mais no motor A; escolher letra/página no Roku. Detalhe leva a assistir, favoritar e episódios por temporada (incluindo Especiais). |
| Ao vivo / guia | Grupos, canais e prévia em três áreas na TV; guia em faixas de tempo alinhadas com canal persistente. “Agora/a seguir” só quando a fonte/EPG fornece. Sem EPG, “Programação não informada”; canal continua tocável. No celular estreito, tocar canal abre reprodução. |
| Player | Vídeo ocupa o canvas. HUD de **três linhas fixas**: topo (Fechar, título/fonte atual, Favoritar), barra de tempo e botões (Voltar 10 segundos, Pausar, Avançar 10 segundos, Fonte, Outra fonte, Legendas). Ao abrir, foco em **Pausar**; setas horizontais nos botões movem o foco, na barra saltam 10 segundos. Controles somem após 4 s apenas quando ativo, sem perder o foco; primeira tecla os revela. Fonte abre lista com foco preso e Voltar retorna ao botão Fonte. Legendas usam a mesma regra. Troca de fonte não fecha nem faz piscar o player. Com uma fonte, Fonte permanece visível, desativado e rotulado **1 fonte**. Erro traz “Nenhuma fonte compatível respondeu.” com **Tentar outra fonte** e **Escolher fonte**. |
| Listas | Cada fonte mostra nome, tipo, última atualização e erro por texto. Adicionar M3U por link/arquivo, Xtream ou URL; atualizar/remover com confirmação. Arquivo e XMLTV aparecem só onde o shell suporta. O estado vazio explica que o LangaTV não inclui catálogo. |
| Perfis / parental | Entrada “Quem vai assistir?” com avatar de inicial, nome e ação de editar/criar. Até oito perfis onde já suportado. Infantil é explicitamente marcado. Troca do Infantil para adulto pede senha; bloqueio adulto por padrão, mensagens de senha e espera de um minuto. |
| Configurações | Seis categorias grandes com ícone **e estado visível**: Reprodução, Listas e fontes, Perfis e proteção, Aparência e acesso, Atualizações, Apoiar. Na TV/desktop, detalhe à direita; no celular, categoria abre tela própria com Voltar. Mostrar só ajustes disponíveis no shell. Movimento reduzido segue o sistema nos web shells, chave própria no Roku. Não mostrar controle de tamanho de texto, pois não existe na 1.5.0. |
| Atualização | Nova versão, Baixar agora, Depois, Pular versão; progresso, cancelar e instalar somente por escolha do usuário. Só nos shells em que existe. |
| Apoiar | Texto direto e QR Pix configurado do projeto, não ilustrativo em produção. Copiar Pix só fora da TV. Apoio não bloqueia uso. |
| Downloads | **Somente site**: aparelho, código Downloader, PWA e instrução de iPhone; progresso e retomada em downloads longos. Windows/celular têm janela Plataformas, não essa página. |
| Feedback | Carregamento com rótulo, erro com recuperação, toast curto para ação simples. Foco não muda por atualização assíncrona. Não usar spinner isolado como única informação. |

As 123 funções do inventário e as diferenças por aparelho estão ligadas às telas/estados em `COBERTURA.md`. `14.5 Tamanho de texto` está marcado como inexistente hoje e não vira controle fictício. IDs, rotas, armazenamento, formatos e comportamento do app não mudam nesta etapa.

**Seleção de fonte no player (10.2–10.3):** A lista mostra Fonte 1, Fonte 2… e o nome ou grupo somente quando a fonte o informa. Indicar “Atual · em reprodução” sem depender apenas da cor. Ao escolher outra com OK, fechar a lista, preservar a posição de reprodução quando o formato permitir e informar o resultado por texto; em falha, manter “Outra fonte” (próxima) e a troca automática existentes. O Front-end terá de estender às TVs e ao Roku a lista que hoje só existe em Windows e celular. Estas maquetes especificam a experiência, sem alterar o código do app.

### Player na TV · foco e controle remoto

As três linhas têm vizinhos explícitos. O foco nunca salta por proximidade geométrica de uma barra larga para um botão aleatório. Na abertura de **cada** vídeo, reiniciar a posição do foco em **Pausar**; “Fechar” fica no topo, sem foco inicial. A dica abaixo dos botões descreve a linha ativa, não uma regra universal.

| Foco | ← / → | ↑ / ↓ | OK | Voltar |
| --- | --- | --- | --- | --- |
| Topo | Item anterior/seguinte, sem circular | ↓ barra de tempo | Ativa Fechar ou Favoritar | Esconde controles |
| Barra de tempo | Volta/avança **10 segundos** | ↑ topo; ↓ Pausar | Pausa/continua | Esconde controles |
| Botões | Botão anterior/seguinte, parando nas bordas | ↑ barra de tempo | Aciona o botão focado | Esconde controles |
| Fonte ou Legendas abertos | Sem saída lateral do painel | Item anterior/seguinte do painel | Escolhe e fecha o painel | Fecha o painel e devolve foco ao botão que abriu |
| Controles escondidos | 1ª tecla só revela | 1ª tecla só revela | 1ª tecla só revela, sem pausar | Fecha o player |

Quando os controles reaparecem, o foco visual volta ao **último botão usado**; na primeira abertura, Pausar. Não remover o foco de um botão ao esconder o HUD. O player recebe a tecla antes da recuperação de foco global; controles visualmente escondidos não podem ser tratados como candidatos de foco visíveis. Pausar o auto-hide enquanto um painel, erro, carregamento ou vídeo pausado estiver na tela. Com o HUD aberto, Voltar esconde os controles; um novo Voltar fecha o player. Ao fechar, restaurar foco no cartão, item de Busca ou ação Assistir que abriu o vídeo, sem substituí-lo pelo primeiro item do menu. As teclas de mídia mantêm Play/Pause, ±10 segundos e Stop; não movem o foco.

A troca pela lista ou por **Outra fonte** mantém o mesmo player, posição e foco enquanto troca apenas a mídia. Mostrar **“Trocando para Fonte 2…”** em aviso curto, sem apagar o HUD ou piscar a tela. A fonte atual no topo muda quando a nova fonte estiver pronta. Falha automática avança para outra fonte e informa o resultado. Na TV Samsung, o painel Legendas só fica ativo quando faixas do **AVPlay** forem realmente detectadas; hoje o caminho existente observa o vídeo HTML e deixa o botão desativado. Mostrar “Legendas indisponíveis” quando não houver faixa, sem oferecer seleção inoperante. O botão Favoritar na TV é parte da meta 1.5.1, pois o player atual não o contém; a tecla amarela deve seguir o mesmo estado.

## Restrições técnicas de implementação

- TVs Samsung/LG/Android: compatibilidade com Chromium 68/69. Não usar `:has`, `:is`, `:where`, `inset`, `gap` em flex, `aspect-ratio`, `clamp`, `min`, `max`, `:focus-visible`, blur/backdrop-filter, container queries ou CSS aninhado. Foco por `:focus` e classe de estado. Grid com `grid-column-gap`/`grid-row-gap`. Preferir largura/altura explícitas para a grade espacial.
- Layout novo deve entrar em `public/langa-layout.css` sobre os estilos legados, conservando `id` e nomes usados por JS; tokens de `resources/brand-tokens.json` podem gerar CSS e constantes Roku. Os HTMLs desta pasta são referência visual, não substituem o código de app.
- Movimento: troca de página até 180 ms, foco sem atraso perceptível, feedback de favorito até 120 ms. `prefers-reduced-motion` elimina transições não essenciais. Roku segue sua opção atual, ligada por padrão. Evitar SplitText na primeira interação com controle; se o módulo existir, não atrasar foco/reprodução.
- Verificar cada tela em 720p/1080p com setas/OK, mais 1440 desktop, tablet e 320/390 mobile. Validar em aparelhos reais antes de dizer “perfeito” porque overscan, IME e fonte Roku variam.

## Capturas principais

- `capturas/tv-inicio.png`
- `capturas/tv-busca-teclado.png`
- `capturas/tv-adicionar-url.png`
- `capturas/tv-configuracoes.png`
- `capturas/computador-configuracoes.png`
- `capturas/celular-inicio.png`

Índice completo em `LEIA-ME.md`. Arquivos estáticos individuais têm os mesmos nomes com extensão `.html`.
