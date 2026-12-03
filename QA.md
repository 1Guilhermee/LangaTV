# Verificação 1.3.4 — 25/11/2026

Revisão com Impeccable (optimize/adapt/craft-floor), preservando o desenho enviado pelo usuário. O carregador de contexto não conseguiu criar seu cache; as instruções foram lidas diretamente.

Antes: o campo de busca móvel tinha largura de 1 pixel e opacity 0. Depois: abertura por botão, foco no campo de aproximadamente 215 pixels, opacity 1 e sem transbordamento horizontal em viewport 390. Busca de Vídeo retornou a fonte M3U local em Filmes, com Canais/Séries/Animes/Doramas/Rádios separados. A fonte temporária foi removida após validar.

Aplicativo celular: busca abre e permanece aberta ao tocar, campo e Fechar acessíveis; sem erros no console. TV 1280×720: banner em duas linhas, palavras separadas e sem transbordamento. Tablet 768: menu e conteúdo alinhados em 190 pixels, sem transbordamento. Capturas em qa/1.3.4/. Viewport temporário restaurado.

56 testes Node, incluindo regressão de quebra de linha no SplitText, abertura/envio da busca móvel e toque do ícone no app. A biblioteca de 42 mil itens continua com busca cancelável e cartões virtualizados; não foram medidos Core Web Vitals nem FPS em hardware físico. Nenhum teste físico de TV ou iPhone foi realizado.

## Registro anterior

# Verificação 1.3.3 — 25/11/2026

53 testes Node aprovados. O novo teste troca Principal por Guilherme e verifica ID, favoritos, progresso, outro perfil e inicial do botão. O teste do servidor verifica a alteração e sua persistência após reiniciar. O teste Java verifica o nome no perfil Android após reiniciar o servidor. No Brave, Editar perfil abre com Principal preenchido; Salvar alterações retorna à lista. Captura: qa/1.3.3/editar-perfil.jpg.

# Verificação 1.3.2 — 25/11/2026

52 testes Node aprovados; compilação e assinatura Android, testes Java e pacotes nativos executados pelo pipeline de entrega. Perfis conferidos no Brave em desktop e 390×844: abrir, criar formulário, fechar e reabrir. Sem erros de console. Capturas em qa/1.3.2/perfis.jpg e perfis-celular.jpg. Viewport restaurado.

A correção Android de modo imersivo e recuos foi compilada, mas ainda não foi validada em aparelho físico. As animações respeitam a preferência de movimento reduzido; nesse modo o texto permanece visível sem entrada animada. Roku mantém interface nativa; o seletor de perfis web não substitui seu modelo de armazenamento. Nada foi publicado automaticamente.

## Registro anterior

# Verificação da entrega 1.3.1 — 25/11/2026

- 52 testes Node aprovados: navegação, busca, player único, saltos de 10s, séries/temporadas, classificações, importação M3U/URL/Xtream, downloads Windows e atualizador.
- Compilação Android celular/TV e assinaturas v2/v3 verificadas; todos os assets do APK comparados com a origem. Pastas de assets são recriadas antes de cada build para eliminar arquivos antigos.
- Teste Java no APK TV assinado: zero itens em todas as seis seções, heap de 32 MiB.
- Teste Java de persistência: fonte cadastrada em uma porta local reaparece depois de fechar/reabrir o servidor em outra porta; remoção da fonte também verificada. As fontes TV ficam em arquivos privados, sem depender da porta aleatória da WebView.
- Roku compilado e validado pelo BrighterScript; 31 verificações do código real de navegação e renderização de tiles executadas no interpretador BRS; LG empacotado pela CLI oficial; Samsung assinado com perfil TvSala.
- Navegador real Brave: biblioteca inicialmente vazia; importação M3U local de teste, persistência após recarregar, remoção e retorno das boas-vindas. Campos URL inicialmente vazios. Na interface TV, setas e OK do teclado de URLs produziram a tecla correta. Nenhuma lista de teste permanece cadastrada. O player foi aberto, pausado e fechado no Brave com título longo; a fonte repetida foi substituída por Fonte principal. A sessão de automação recusou a solicitação de tela cheia; o controlador de superfície interna e seus fallbacks foram verificados nos testes unitários, sem alegar validação física.
- Capturas reais em `qa/1.3.1/android-tv-painel.jpg`, `qa/1.3.1/celular-inicio.jpg` e `qa/1.3.1/ilha-apoiar-celular.jpg`. Corrigido o menu lateral que aparecia aberto no celular; viewport temporário restaurado.
- Arquivo Cloudflare validado com seis downloads na mesma versão, limite por arquivo, partes Windows, hashes do atualizador, alias e redirecionamentos do Downloader. Manifesto de catálogo sem fontes e sem páginas de títulos.

Limites: não houve teste físico em Samsung/LG/Roku/Fire TV/Android TV nem instalação em iPhone. Roku oferece cadastro por URL, sem prometer paridade de M3U/Xtream. Fontes no navegador dependem de CORS/HTTPS do fornecedor. A assinatura Samsung existente pode exigir reempacotamento para outros DUIDs. Direitos de distribuição de conteúdo de terceiros não foram verificados. Nada foi publicado no Cloudflare.
