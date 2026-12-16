# Continuar assistindo (Roku)

Uma série aparece uma vez só na fileira "Continue de onde parou". O cartão aponta para o episódio mais avançado (maior temporada, depois maior episódio). Rever um episódio antigo não faz o cartão voltar.

## Regras

- Episódio visto até o fim (90% ou mais, ou vídeo terminado): o cartão mostra o próximo episódio com o texto `Próximo: T{S} E{E}`.
- Sem próximo episódio, a série sai da fileira.
- Filmes seguem a regra antiga: aparecem com mais de 10 segundos de progresso.
- Registros duplicados antigos da mesma série são agrupados na leitura. Nada é apagado.

## Remover

- Na fileira: tecla `*` (opções) no cartão.
- Em Detalhes: botão "Remover do Continuar assistindo" (ou a tecla `*`).
- Confirmação "Remover do Continuar assistindo?" com "Remover" e "Cancelar".
- Remove a série inteira da fileira. As marcas de assistido ficam.
- Depois de remover, o foco vai para o cartão vizinho.
- Se a pessoa assistir a série de novo depois, ela volta para a fileira.

## Lista de episódios

- Visto (90% ou mais): selo "Assistido" com check, verde escuro com texto branco.
- Visto em parte: barra de progresso.

## Armazenamento (registry `LangaTV`)

Chaves e formatos existentes não mudaram: `progress` (por perfil) e `progressInfo` continuam iguais.

| Chave | Escopo | Formato | Uso |
|---|---|---|---|
| `watched` (`watchedKids` no perfil infantil) | perfil | `{ "<id do episódio>": 1 }` | Episódios vistos até o fim. |
| `continueHidden` (`continueHiddenKids`) | perfil | `{ "<chave da série>": <segundos epoch> }` | Séries removidas e quando. Some se houver progresso mais novo. |

Campos novos, opcionais, em cada item de `progressInfo`:

| Campo | Tipo | Uso |
|---|---|---|
| `watchedAt` | número (segundos epoch) | Ordena a fileira, do mais recente para o mais antigo. Itens antigos sem o campo contam como 0. |
| `seriesKey` | texto | Agrupa episódios da mesma série. Sem o campo, vem do `id` sem os dois últimos trechos `:temporada:episódio`. |
| `nextEpisode` | objeto | Cópia do próximo episódio da mesma série, salva ao parar o vídeo. |
