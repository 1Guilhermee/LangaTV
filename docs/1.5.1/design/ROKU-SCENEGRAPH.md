# LangaTV 1.5.1 · especificação Roku SceneGraph

**Canvas fixo:** 1280×720 (`ui_resolutions=hd`), escala do sistema para 1080p. Nenhum CSS ou fonte embutida no Roku: usar a família do sistema com pesos equivalentes a Source Sans 3. O código BrightScript e os nomes de nós existentes continuam com o Front-end. Este documento descreve geometria de referência; não altera `MainScene.xml` nem `.brs`.

## Coordenadas e constantes

| Região / nó | x | y | w | h | Observação |
| --- | ---: | ---: | ---: | ---: | --- |
| Área segura | 64 | 36 | 1152 | 648 | Foco e textos sempre dentro; fundo pode ir à borda. |
| `brandLogo` | 64 | 36 | 170 | 48 | Asset atual L + play, sem redesenho. |
| Indicador de perfil | 1060 | 40 | 156 | 40 | “Principal” ou “Infantil”. |
| `sideRail` | 64 | 115 | 206 | 569 | Itens de 46 px, rolagem quando necessário. |
| Conteúdo principal | 294 | 115 | 922 | 569 | Ações fixadas em grade por tela. |
| Foco em tecla | variável | variável | 58 | 54 | Contorno branco 3 px, distância 2 px, preenchimento azul. |
| Página de player | 0 | 0 | 1280 | 720 | HUD dentro de x=70…1210, y≥36 e base ≤684. |

**Cores em hexadecimal SceneGraph:** fundo `0x09162FFF`, superfície `0x102143FF`, superfície elevada `0x182B50FF`, linha `0x47618DFF`, texto `0xF4F7FFFF`, secundário `0xBCCBE9FF`, seleção `0x2A64F5FF`, azul claro `0x7EA1FFFF`, contorno de foco `0xFFFFFFFF`. Estados de sucesso/atenção/erro seguem `DESIGN.md` e incluem texto. Evitar translucidez sob texto. Títulos 38–40 px; ações 18–20 px; metadado essencial ≥16 px.

## Mapa de telas e nós

| Tela | Composição SceneGraph em 720p | Foco inicial / retorno |
| --- | --- | --- |
| Quem vai assistir / criar / editar perfil | Título central em x=64…1216, y=130; cartões de 180×205 px, 24 px entre eles, y=250; editor em x=340,w=600. Até oito perfis: paginar/rolar, não comprimir cartões. Infantil mostra estado textual. | Primeiro perfil; editar/criar retorna ao cartão criado/editado. Saída do Infantil pede senha do responsável. |
| Boas-vindas sem lista | Chamada x=294,y=140,w=620; CTA Adicionar lista y≈390. Não desenhar cartazes vazios. Texto diz que o usuário informa as fontes. | Adicionar lista. |
| Início | Destaque x=294,y=115,w=922,h=250; duas ações. Fileiras em y≈395 e 625, cartões 160×192 px com 16 px de vão. Usar arte fornecida ou bloco tipográfico. | Assistir no destaque ou primeiro cartão disponível. Voltar do player ao cartão. |
| Ao vivo / guia | Grupos x=294,w=200; canais x=510,w=310; prévia x=836,w=380. Guia usa canal fixo de 150 px e blocos de programação alinhados, 5 linhas de 67 px por viewport. Se o Roku não tem EPG, mostrar “Programação não informada” e permitir assistir. | Grupo ativo → canal → Assistir; setas horizontais só atravessam vizinhos da mesma linha. |
| Filmes / Séries / Animes / Doramas / Rádios / Favoritos | Título e filtro em y=115…205; fileiras/grade de cartões a partir de y=250. Rádio usa nome, estado Ao vivo e controle Ouvir, sem arte obrigatória. Roku mantém paginação e escolha por letra. | Primeiro filtro ou primeiro cartão, conforme retorno anterior. |
| Detalhe / episódios | Arte/título tipográfico x=294,w=270; conteúdo x=592,w=624. Ações Assistir, Favoritar e Voltar acima da lista. Temporadas em faixas de 50 px; episódios em linhas ≥58 px. “Especiais” é temporada 0. | Ação principal; voltar de episódio retorna à série de origem. |
| Player / escolha de fonte | Fundo/vídeo total. HUD x=70,w=1140,y≈470…680; título, barra de progresso e controles em linha, incluindo **Fonte · 1 de 3** e **Outra fonte**, com foco forte e descrição textual. Lista “Escolha uma fonte” em x≈745,y≈130,w≈465, linhas de 62 px: Fonte 1, Fonte 2… + nome/grupo se houver; a atual traz “Atual · em reprodução”. Com uma só, botão visível e desativado “1 fonte”. Erro central traz “Tentar outra fonte” e “Escolher fonte”. Saltos usam “Voltar 10 segundos” / “Avançar 10 segundos”. | Primeira seta/OK só revela; OK em Fonte abre a lista e foca a atual. Setas percorrem fontes; OK escolhe. Voltar fecha a lista antes do player e devolve foco a Fonte. Ao fechar o player, foco no cartão de origem. |
| Busca | Campo x=294,y≈208,w=602,h=58; teclado 9 colunas com teclas 58×54 px e 10 px de vão, a partir de y≈282. Resultados sempre visíveis em x=926,w=290: filtros por tipo em linhas regulares e duas colunas de capas de ≈130×150 px, com título e tipo. Apenas A–Z + Espaço, Apagar, Limpar, Buscar na grade; entrada física/números do controle continua. | Campo → primeira letra. Direita na borda do teclado/Buscar entra no primeiro filtro ou capa da mesma faixa; setas avançam por vizinhos alinhados. Voltar nos resultados retorna à última tecla; Voltar no teclado fecha preservando texto. `StandardKeyboardDialog` só substitui a grade se mantiver campo e resultados visíveis e a volta de foco. |
| Minhas listas | Lista x=294,w≈550; ajuda/Adicionar x≈870,w≈345. Cada fonte mostra atualização e erro por texto. Roku conserva as opções de URL que já suporta; M3U/Xtream só se implementadas no shell depois, não fingir controle funcional. | Fonte ativa; remover exige confirmação. |
| Adicionar lista / teclado URL | Campos na metade superior. Entrada URL em x=294,w=602; atalhos de endereço em linha de 42–54 px, teclado de 9 colunas embaixo. Valor completo permanece visível. `KeyboardDialog` nativo é preferível se preservar atalhos e foco. | Campo selecionado; ao concluir, voltar ao formulário, nunca fechar Minhas listas sem confirmar. |
| Configurações / parental / atualizações / Apoiar | Categorias com ícone e estado em x=294,w=330, linhas 62 px; painel de detalhe em x=648,w=568. Parental, atualizações e Pix abrem o detalhe, não um menu de texto isolado. QR Pix é o asset configurado do projeto, não o QR ilustrativo da maquete. | Categoria ativa; direita abre primeiro ajuste. Voltar retorna à categoria; senha/diálogo volta ao ajuste de origem. |
| Downloads | **Não há tela Roku.** Links de instalação só aparecem no site. | Não criar item inerte. |

## Navegação, implementação e validação

**Busca SceneGraph:** `searchKeyboard` conserva o campo e o grid de capas como irmãos visíveis. Os filtros são Todos, Canais, Filmes, Séries, Animes, Doramas e Rádios; mudar filtro troca apenas os itens apresentados. Após ≈300 ms sem nova tecla, iniciar consulta, cancelar a anterior e renderizar no máximo seis capas por grupo antes de paginar. A capa tem tamanho fixo: enquanto carrega, bloco sólido com título e tipo, sem deslocar foco. Campo vazio mostra instrução; busca em curso mostra “Buscando…” e blocos de espera; sem resultado mostra mensagem e ação de editar consulta; catálogo extenso mostra página seguinte. Controle parental filtra antes da contagem e da montagem dos nós, sem vestígios visíveis do item bloqueado. Atualização de resultados não muda o nó em foco; se o item em foco sumir, escolher o primeiro resultado visível do mesmo tipo. Testar Direita/Voltar entre teclado, filtros e capas só com o remoto.

**Fontes SceneGraph:** expandir o fluxo Roku existente de “Outra fonte” para a mesma lista de fontes do título. Preservar a ação de próxima fonte e a troca automática em falha; não criar opção vazia quando só há uma fonte. A lista é camada sobre o vídeo, com foco real na linha atual e contorno branco na linha navegada. Voltar fecha essa camada, mantém a reprodução e retorna ao botão Fonte. Mostrar somente fontes realmente disponíveis para o item; nomes/grupos vêm da lista do usuário. Testar falha de fonte, fonte única e retorno do remoto.

Usar `focusLibrary`, `onKeyEvent`, `searchKeyboard`, `playerHud`, `sourceWelcome`, `supportGroup`, `categoryPanel` e demais nomes de nós existentes para preservar os testes. O estado focado deve vir do nó real em foco, nunca de uma posição visual separada. Cada grupo estabelece vizinhos esquerda/direita/cima/baixo. O rail rola antes de mudar o foco para item oculto; volta recupera seção e posição. `OK` repetido não executa duas vezes. Fechamento de camada segue a ordem do `DESIGN.md`.

Perfis Roku continuam **Principal/Infantil** e favoritos/progresso conforme o inventário; não prometer o editor de oito perfis onde ele não existe. Remoção de lista Roku é feita pelo fluxo de URL atual, sem inventar botão independente. Configurações mostram somente recursos disponíveis: movimento reduzido com chave própria, atraso ao vivo, listas, parental, versão e Apoiar. Atualizador de aplicativo não aparece se o shell não o oferece. A fonte Roku do sistema pode ter métricas diferentes: truncar por linha com acesso ao título completo no detalhe.

**Teste obrigatório no aparelho/simulador:** 1280×720 e saída 1080p; navegar todas as teclas e categorias apenas com setas/OK/Voltar; verificar área segura, foco único, ausência de salto diagonal, restauração após diálogo/player e leitura a cerca de 3 m. Verificar `scripts/test-roku-remote.cjs` com `ROKU_REMOTE_OK` na etapa de implementação. Capturas HTML são uma referência geométrica, não substituem teste SceneGraph.
