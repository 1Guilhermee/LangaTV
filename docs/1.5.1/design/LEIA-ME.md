# LangaTV 1.5.1 · Índice da revisão visual

Proposta estática de design, sem alteração do aplicativo. Abra cada `.html` localmente ou compare o PNG de mesmo nome em `capturas/`. Os títulos e canais são inventados para testar espaço e leitura; os blocos coloridos são substitutos de pôsteres, não catálogo incluído.

## Mostre primeiro ao usuário

1. [Início · TV](capturas/tv-inicio.png): rail com nomes, destaque e fileira.
2. [Busca e teclado · TV](capturas/tv-busca-teclado.png): teclas separadas, valor sempre visível.
3. [URL e atalhos · TV](capturas/tv-adicionar-url.png): teclado completo de listas.
4. [Configurações · TV](capturas/tv-configuracoes.png): categorias grandes com ícone e estado.
5. [Configurações · computador](capturas/computador-configuracoes.png): mesma organização em 1440×900.
6. [Início · celular](capturas/celular-inicio.png): composição em 390 px; [checagem 320 px](capturas/celular-inicio-320-qa.png).

## Telas incluídas

| TV 1280×720 | Computador 1440×900 | Celular 390×844 |
| --- | --- | --- |
| `tv-perfis`, `tv-perfil-criar-editar`, `tv-boas-vindas`, `tv-inicio` | `computador-perfis`, `computador-inicio` | `celular-perfis`, `celular-inicio` |
| `tv-ao-vivo`, `tv-guia`, `tv-filmes`, `tv-series`, `tv-radios`, `tv-favoritos` | `computador-listas` | `celular-listas` |
| `tv-detalhe-episodios`, `tv-player`, `tv-busca-teclado` | `computador-configuracoes` | `celular-busca`, `celular-configuracoes` |
| `tv-minhas-listas`, `tv-adicionar-m3u`, `tv-adicionar-xtream`, `tv-adicionar-url` | `computador-downloads` (**somente site**) | — |
| `tv-configuracoes`, `tv-controle-parental`, `tv-atualizacoes`, `tv-apoiar` | — | — |

Cada nome acima corresponde a um `.html` e um PNG em `capturas/`: **31 telas e 31 PNGs**, mais uma captura de verificação em 320 px. O mesmo layout e conteúdo de base são adaptados por dispositivo; no celular, a busca usa teclado nativo e Configurações mostra só as categorias na primeira tela.

## Documentos de implementação

- [DESIGN.md](DESIGN.md): identidade, tokens, tamanho por aparelho, teclado, foco, componentes e estados.
- [ROKU-SCENEGRAPH.md](ROKU-SCENEGRAPH.md): posições e medidas do canvas Roku, foco e capacidades próprias.
- [COBERTURA.md](COBERTURA.md): **123/123 funções** do inventário ligadas a tela, estado ou comportamento; diferenças por aparelho permanecem as do inventário original.
- [render-report.json](render-report.json): dimensões, carregamento do logo e erros da renderização.

**Limites da revisão:** as maquetes são estáticas, portanto não provam navegação real por controle, reprodução, IME nativo, overscan de TV física ou SceneGraph. O Auditor testa esses pontos na construção. O render local não publicou nem instalou nada.
