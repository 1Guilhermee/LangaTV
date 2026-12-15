# LangaTV 1.5.1 · Roku: build e revisão de foco

## Validação feita
- `npm test`: 72/72 passaram (inclui `scripts/test-roku-remote.cjs` → `ROKU_REMOTE_OK`).
- Validador BrightScript: **BrighterScript (bsc)** do `node_modules`, `bsc --rootDir roku --createPackage false`, sem erros. Também corrigiu `LetterKeyboard.brs` (variável `box` é palavra reservada; BOM removido).
- `scripts/recolor-palette.cjs --check`: sem cores antigas.
- Sem Roku físico, não houve renderização. A revisão de foco abaixo é estática (leitura de `onKeyEvent`, `playerKey`, `focusLibrary`).
- Nada foi empacotado nem publicado.

## Tabela de foco

| Tela | Tecla | Destino |
|---|---|---|
| Menu lateral | → | Conteúdo da tela atual (`focusLibrary`); na boas-vindas, "Adicionar lista" |
| Menu lateral | ↓ no item Apoiar | Ilha de apoio (quando visível) |
| Menu lateral | OK | Abre a seção; "Minhas listas" abre Configurações › Listas com foco nas opções |
| Início, destaque | Assistir → | Detalhes |
| Início, destaque | Detalhes ← | Assistir |
| Início, destaque | ↓ | Fileiras ("Continue de onde parou" e outras) |
| Início, fileiras | ↑ na 1ª fileira | Botão Assistir |
| Início, fileiras | ← no 1º cartão | Menu |
| Início, fileiras | OK | Continue: toca direto; demais: filme/série → Detalhes, canal/rádio → player |
| Grade (Ao vivo, Filmes…) | ← na 1ª coluna | Menu; dentro da linha fica com a grade |
| Grade | * | Opções (página, favoritar, "Buscar nesta seleção", categorias) |
| Grade | Voltar | Lista anterior (letra → títulos) ou menu |
| Busca, teclado | → na borda | Resultados (se houver) ou filtros |
| Busca, teclado | ← na borda | Menu |
| Busca, resultados | ← no 1º cartão | Teclado |
| Busca, resultados | ↑ na 1ª linha | Filtros por tipo |
| Busca, filtros | ↓ | Resultados; ← na 1ª coluna → teclado |
| Busca | Voltar | Resultados/filtros → teclado → menu → Início |
| Busca | * | Páginas de resultados |
| Detalhes | ↑ / ↓ | Assistir/Favoritar ↔ "Ler mais" (só se a sinopse tem > 200 caracteres) |
| Detalhes | ← / → | Assistir ↔ Favoritar; ← em Assistir → menu |
| Detalhes, Ler mais | Voltar | Fecha o painel, foco em "Ler mais" |
| Detalhes | Voltar | Origem (Início, Busca ou grade) sem recarregar |
| Episódios | ↑ / ↓ | Lista de episódios ↔ abas de temporada (focar a aba troca a temporada) |
| Episódios | OK | Toca o episódio |
| Episódios | Voltar | Detalhes da série, foco em "Ver episódios" |
| Configurações, categorias | → | Opções da categoria |
| Configurações, opções | ← / Voltar | Categorias |
| Configurações, categorias | ← / Voltar | Menu |
| Player (HUD oculto) | qualquer seta/OK | Só mostra o HUD (foco inicial em Pausar) |
| Player | ↑ / ↓ | Fileira de ícones ↔ barra de tempo ↔ topo (Favoritar, Fechar) |
| Player, barra | ← / → | −10 s / +10 s |
| Player, ícones | OK | Voltar 10 s, Pausar/Tocar, Avançar 10 s, Fonte ("Escolha uma fonte"), Outra fonte, Legendas |
| Player | Voltar | Painel aberto → fecha; HUD visível → esconde; HUD oculto → fecha o player e volta ao cartão de origem |
| Ilha de apoio | ↑ | Conteúdo; ← / Voltar → menu |
| Diálogos | setas | Ficam no diálogo; Voltar fecha e restaura o foco |

## Só um Roku real confirma
- Aparência final: fontes, alinhamento dos cartões 16:9, contraste do anel de foco e ícones do player.
- Rolagem do `ScrollableText` em "Ler mais" e do `RowList` da busca com muitos resultados.
- Tempo do debounce da busca (0,3 s) e desempenho do teclado em aparelhos lentos.
- Retomada da posição ao trocar de fonte (`seek` após o novo stream iniciar) e legendas (`globalCaptionMode`) com streams reais.
- Comportamento de `jumpToRowItem` ao voltar de Detalhes para o Início.
