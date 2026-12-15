# LangaTV 1.5.1 · Índice da revisão visual

Proposta estática de design, sem alteração do aplicativo. Abra cada `.html` localmente ou compare o PNG de mesmo nome em `capturas/`. Os títulos e canais são inventados para testar espaço e leitura; os blocos coloridos são substitutos de pôsteres, não catálogo incluído.

## Mostre primeiro ao usuário

1. [Início · TV](capturas/tv-inicio.png): rail com nomes, destaque e fileira.
2. [Busca e teclado · TV](capturas/tv-busca-teclado.png): teclas separadas, valor sempre visível e resultados em capas atualizados durante a digitação. Também há [campo vazio](capturas/tv-busca-vazia.png), [buscando](capturas/tv-busca-carregando.png) e [sem resultados](capturas/tv-busca-sem-resultados.png).
3. [URL e atalhos · TV](capturas/tv-adicionar-url.png): teclado completo de listas.
4. [Configurações · TV](capturas/tv-configuracoes.png): categorias grandes com ícone e estado.
5. [Configurações · computador](capturas/computador-configuracoes.png): mesma organização em 1440×900.
6. [Início · celular](capturas/celular-inicio.png): composição em 390 px; [checagem 320 px](capturas/celular-inicio-320-qa.png).
7. Busca por aparelho: [computador](capturas/computador-busca.png), [tablet](capturas/tablet-busca.png) e [celular](capturas/celular-busca.png), com [checagem em 320 px](capturas/celular-busca-320-qa.png).
8. Player e fontes: [TV · botões](capturas/tv-player.png), [TV · barra de tempo](capturas/tv-player-barra.png), [TV · lista de fontes](capturas/tv-player-fontes.png), [TV · trocando](capturas/tv-player-trocando.png), [fonte única](capturas/tv-player-uma-fonte.png), [erro](capturas/tv-player-erro.png); [computador](capturas/computador-player-fontes.png) e [celular](capturas/celular-player-fontes.png).

## Telas incluídas

| TV 1280×720 | Computador 1440×900 | Celular 390×844 |
| --- | --- | --- |
| `tv-perfis`, `tv-perfil-criar-editar`, `tv-boas-vindas`, `tv-inicio` | `computador-perfis`, `computador-inicio` | `celular-perfis`, `celular-inicio` |
| `tv-ao-vivo`, `tv-guia`, `tv-filmes`, `tv-series`, `tv-radios`, `tv-favoritos` | `computador-listas` | `celular-listas` |
| `tv-detalhe-episodios`, `tv-player`, `tv-busca-teclado`, `tv-busca-vazia`, `tv-busca-carregando`, `tv-busca-sem-resultados` | `computador-busca`, `computador-configuracoes` | `celular-busca`, `celular-configuracoes` |
| `tv-minhas-listas`, `tv-adicionar-m3u`, `tv-adicionar-xtream`, `tv-adicionar-url` | `computador-downloads` (**somente site**) | — |
| `tv-configuracoes`, `tv-controle-parental`, `tv-atualizacoes`, `tv-apoiar` | — | — |

Cada nome acima corresponde a um `.html` e um PNG em `capturas/`. O mesmo layout e conteúdo de base são adaptados por dispositivo; no celular, a busca usa teclado nativo e Configurações mostra só as categorias na primeira tela.
O [tablet-busca](capturas/tablet-busca.png) completa a adaptação da Busca em 820 px. Ao todo são **47 telas e 47 PNGs**, mais duas capturas de verificação em 320 px. A Busca mostra capas e filtros por tipo; no celular, usa o teclado nativo. O Player mostra a lista de fontes e o foco nas três linhas, inclusive nos aparelhos em que eles ainda dependem de implementação.

## Documentos de implementação

- [DESIGN.md](DESIGN.md): identidade, tokens, tamanho por aparelho, teclado, foco, componentes e estados.
- [ROKU-SCENEGRAPH.md](ROKU-SCENEGRAPH.md): posições e medidas do canvas Roku, foco e capacidades próprias.
- [COBERTURA.md](COBERTURA.md): **123/123 funções** do inventário ligadas a tela, estado ou comportamento; diferenças por aparelho permanecem as do inventário original.
- [render-report.json](render-report.json): dimensões, carregamento do logo e erros da renderização.

**Limites da revisão:** as maquetes são estáticas, portanto não provam navegação real por controle, reprodução, IME nativo, overscan de TV física ou SceneGraph. O Auditor testa esses pontos na construção. O render local não publicou nem instalou nada.
