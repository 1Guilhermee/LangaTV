# Inspiração de layout para o LangaTV

Análise com Hallmark em 24/11/2026. Escopo: observar referências e propor direção; a interface não foi alterada.

## Referências observadas

- https://saimo-tv.com.br/home — navegação horizontal flutuante e arredondada no topo; atalhos para busca, início, ao vivo, eventos, on demand, favoritos, rádios e download. Perfil e ajustes ao final. Fundo escuro. Na sessão observada, sem lista configurada, a tela orienta adicionar uma lista e oferece ações de configuração. Não foi observado um catálogo preenchido nesse site.
- https://hypetvbr.com/ — barra lateral estreita com ícones e rótulos; marca, busca ampla, apps e seletor de lista no topo. Após o carregamento, destaque com imagem panorâmica, título à esquerda, sinopse e ações Assistir, Detalhes e favorito. Abaixo, fileiras horizontais de pôsteres, incluindo novidades, gêneros e rankings. Os títulos, notas e rankings são informações exibidas pelo site, não fatos verificados nem material para importar.

A inspeção visual ocorreu no navegador desktop. O comportamento móvel, foco por controle remoto, desempenho e reprodução não foram testados. O extrator web e a captura local do Hallmark não estavam disponíveis para essas páginas; a observação foi feita pelo navegador integrado.

## Projeto atual e preservação

- package.json:2 — projeto LangaTV; Electron com HTML/CSS/JavaScript e player web.
- browser/index.html:2 — navegação lateral e acesso à instalação.
- browser/index.html:3 — busca de catálogo no topo.
- browser/index.html:4 — destaque introdutório, continuar assistindo e acesso a canais, filmes e séries.
- public/styles.css:1 e browser/browser.css:1 — sistema escuro com identidade verde-marinho.

Preservar marca, paleta, busca, fontes configuradas, favoritos, progresso, navegação e reprodução. Esta análise não introduz tema nem altera código.

## Direção recomendada

Uma biblioteca de streaming com o conteúdo real em primeiro plano. Aproveitar a apresentação do HypeTV e a orientação de configuração do Saimo, mantendo a identidade própria do LangaTV.

1. Navegação lateral compacta no computador: ícones com rótulos legíveis, seleção clara e busca persistente no topo. No celular, priorizar atalhos de navegação e espaço para o conteúdo; em TV, priorizar foco evidente e alvos grandes. Estas adaptações são propostas, ainda não verificadas.
2. Com catálogo disponível, substituir o destaque genérico por um título da fonte do usuário: imagem panorâmica existente, nome, descrição curta, Assistir e Detalhes. Se faltar imagem ou metadado, usar uma apresentação tipográfica honesta.
3. Colocar Continuar assistindo logo após o destaque, seguido por Filmes, Séries e categorias disponíveis. Usar fileiras de pôsteres para descoberta e grade filtrável nas páginas completas.
4. Ao vivo deve ter apresentação própria: logos, nomes e programa atual somente quando houver EPG. Não tratar canais como pôsteres de filmes.
5. Sem catálogo, oferecer uma ação clara para adicionar/configurar fonte. Durante carga ou falha, mostrar estados explícitos com recuperação, evitando área vazia sem explicação.
6. Manter downloads e instalação acessíveis, como ações secundárias. Evitar que instalação, doações ou banners encubram conteúdo e controles.

## Critérios Hallmark para uma implementação futura

- Cores e fontes em tokens; manter a paleta existente como ponto de partida.
- Títulos e rótulos em caixa normal, sem subtítulos decorativos em maiúsculas espaçadas.
- Container com largura máxima; evitar expansão indefinida das capas em monitores grandes.
- Foco de teclado e controle remoto visível; navegação de fileiras por botões e teclado.
- Movimento discreto com alternativa para movimento reduzido.
- Não importar marcas, imagens ou catálogo das referências. Usar os ativos autorizados e os dados das fontes do LangaTV.
- Rankings, notas, novidades e recomendações apenas quando os dados reais sustentarem esses rótulos. Não chamar ordem de importação de lançamento.
- Validar desktop, celular e modo TV na implementação. Não foi executado sloplint porque não houve produção ou alteração de interface.

## Ordem proposta da página inicial

Navegação e busca → destaque real → continuar assistindo, quando disponível → filmes → séries → canais ao vivo → acesso discreto aos aplicativos.

O material que mais melhora o resultado é uma imagem panorâmica autorizada associada a um item real do catálogo. Não é necessário trocar a identidade do LangaTV para adotar essa composição.
