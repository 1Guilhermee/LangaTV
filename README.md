# LangaTV 1.3.4

**Entrega atual: 1.3.4.** Instalações novas começam vazias, com “Bem-vindo ao LangaTV!”, Adicionar lista e URL. O formato de catálogo por endereço aparece como **URL**, sem nome do fornecedor. Windows, Android, site, Samsung e LG aceitam M3U, Xtream Codes e URL; Roku aceita os dois campos URL em Ajustes. Downloads aparecem somente no site. Atualizador Windows/Android preservado, com Baixar agora, Depois e Pular esta versão.

Para publicar, envie `dist/LangaTV-1.3.4-Cloudflare-Pages.zip` no upload de arquivos estáticos do Cloudflare. O ZIP contém `index.html` na raiz, site e os seis downloads em 1.3.4. Nenhum deploy foi feito automaticamente. O código Downloader 2164675 depende da publicação do ZIP completo com os redirecionamentos.

As fontes são salvas por aparelho/navegador; não há sincronização de credenciais entre dispositivos. Listas já salvas no Windows/celular não são apagadas pela atualização. No navegador, a origem deve permitir CORS e HTTPS; HTTP pode ser bloqueado por conteúdo misto. Não há proxy público de credenciais. Os pacotes de TV ainda precisam de validação em hardware real.

Geração: `node scripts/release.cjs`. O processo usa o catálogo antigo somente como fixture dos testes e prepara novamente as pastas vazias antes de empacotar. Abaixo permanece o histórico das versões anteriores; os recursos e limites antigos não descrevem a entrega atual.

Projeto em `C:\Users\evil2\Documents\ChatGPT\LangaTV`.

## Pacotes

- `dist/LangaTV-1.1.0-Windows.exe`: aplicativo portátil Windows x64.
- `dist/LangaTV-1.1.0-Android.apk`: APK universal Java/WebView, Android 8.0 ou mais novo, assinado com certificado de desenvolvimento.
- `dist/LangaTV-1.1.0-Roku.zip`: canal BrightScript/SceneGraph para instalação em modo desenvolvedor; não é um pacote de loja assinado pela Roku.

O APK e o canal Roku foram compilados e verificados estaticamente. Não foram executados em aparelho físico. Não há garantia de compatibilidade com todos os modelos, codecs ou servidores.

## Biblioteca

A pedido do usuário, os dois endereços públicos de canais e filmes/séries foram importados. O snapshot tem 244 canais, 753 rádios, 28.953 filmes e 12.020 séries. Filmes e séries seguem o índice publicado; arquivos de episódios são lidos ao abrir a série. Contagens do índice podem diferir dos arquivos atuais.

A interface usa apenas nomes neutros: Canais e rádios; Filmes e séries. A configuração continua apontando para as fontes reais. Não foi criada nem publicada uma lista própria: essa etapa foi cancelada pelo usuário.

Windows e Android consultam novamente os catálogos a cada cinco minutos enquanto o aplicativo está aberto. Se uma consulta falhar, a biblioteca anterior fica disponível. Favoritos e progresso ficam preservados. No Windows há controle de atualização automática e botão Verificar agora em Minhas listas. No Roku, a seção aberta é relida a cada cinco minutos quando o vídeo não está em reprodução; os índices e episódios são consultados ao abrir. Não existe sincronização em nuvem entre aparelhos.

## Executar pelo código

```powershell
cd 'C:\Users\evil2\Documents\ChatGPT\LangaTV'
npm install
npm start
```

Para o navegador no mesmo computador: `npm run web`, depois abra http://127.0.0.1:4780 . O serviço é restrito ao loopback e não está publicado na internet. Dados desse modo ficam em `.data/library.json`; não compartilhe esse diretório.

```powershell
npm test
npm run build
npm run build:android
npm run build:roku
```

O projeto inclui as ferramentas de desenvolvimento já baixadas em `.toolchains`, ignoradas pelo Git. Para preparar o Android do zero, execute `node scripts/prepare-android.cjs` e extraia os ZIPs nas subpastas correspondentes; `build-android.cjs` localiza javac, android.jar e build-tools automaticamente.

## Instalar no Android

Transfira o APK para o aparelho, abra o arquivo e autorize a instalação para o aplicativo usado na transferência, se o Android solicitar. Não é necessário Node.js no celular. O APK não foi publicado na Play Store. Usa o WebView do sistema e um serviço HTTP privado no próprio aparelho; não depende de o computador estar ligado. Arquivos da biblioteca ficam no armazenamento privado do aplicativo.

Este APK inclui reprodução HTTP/HLS, catálogo por endereço, filmes, séries/episódios, rádio, favoritos, perfis e progresso. A implementação Android ainda não oferece importação Xtream/M3U avulsa, addons ou XMLTV avulso; essas opções pertencem à versão Windows. O aparelho precisa ter WebView atualizado. DASH/ClearKey, torrents e Debrid não são suportados.

## Instalar no Roku

1. Ative o modo desenvolvedor: Home três vezes, Cima duas, Direita, Esquerda, Direita, Esquerda, Direita. Leia os termos na TV e prossiga somente se concordar.
2. Anote o IP da TV e a senha que você definiu.
3. Em um navegador na mesma rede, acesse o IP, entre como `rokudev` com essa senha e envie `LangaTV-1.1.0-Roku.zip` na opção Upload/Install.

O Roku permite apenas um canal de desenvolvimento por vez. Esse processo substitui outro canal instalado pelo mesmo mecanismo. Instruções oficiais: https://developer.roku.com/dev/docs/developer-setup .

A versão Roku tem interface própria para controle remoto, catálogo por letra e páginas de 50 títulos, episódios, fontes de reserva, favoritos e retomada locais. `*` abre opções de paginação e busca na seleção atual. Sem conexão com o catálogo de canais, usa o snapshot incluído no pacote; o acervo de filmes/séries é consultado pela internet. Não inclui guia, perfis múltiplos, Xtream, addons ou suporte a DRM.

## Interface e limites

Visual verde-marinho, layout responsivo, imagens sob demanda, resultados paginados, busca com atraso curto para digitação, respostas grandes comprimidas e transições de 150–180 ms. A interface web respeita movimento reduzido; Roku usa animação nativa de foco e transição curta da grade.

Windows oferece também M3U, Xtream, XMLTV e addons HTTP do protocolo Stremio. Player Chromium/HLS.js: fontes com codecs ou cabeçalhos especiais podem não funcionar. A biblioteca aponta para servidores externos; importar um catálogo não transfere os vídeos nem sua hospedagem. Não há conta, nuvem, Connect, feed de eventos, parental, Debrid, torrent ou atualização automática do executável. APK/canal não equivalem a versões publicadas nas lojas.

Não foram gerados pacotes para iOS, macOS, Linux, Samsung/Tizen ou LG/webOS. Layout adaptável não equivale a instalação nativa nesses sistemas.

## Investigação e créditos

`REFERENCIA-SAIMO.md` registra a análise estática do executável de referência e a observação do site. `QA.md` registra testes e limites. A lista própria de exportação foi cancelada; os modelos em `examples/` são apenas exemplos editáveis solicitados anteriormente.

Marca, ícone e SVG próprios do LangaTV. As prévias de demonstração da versão Windows são filmes abertos da Blender Foundation: Sintel, Big Buck Bunny e Tears of Steel (CC BY 3.0), Elephants Dream (CC BY 2.5, Blender Foundation / Netherlands Media Art Institute). Créditos nos detalhes dos títulos. Fontes de demonstração W3C e repositório público andreasbotsikas/DemoVideos. https://studio.blender.org/films/ .

## Entrega Samsung, LG, site e controles de TV
Foram adicionados WGT Samsung, IPK LG e ZIP pronto para Cloudflare Pages, com downloads por dispositivo. Veja TV-E-SITE.md. Esta entrega substitui a observação anterior de que Samsung/LG ainda não tinham pacote. APK Android atualizado: modo TV automático, D-pad/OK nativos, Play/Pause, avanço/retrocesso e detecção de TV Box por D-pad. Roku usa foco SceneGraph e controles nativos de vídeo. Testes físicos continuam pendentes.


## Atualização 1.1.1
Use dist/LangaTV-1.1.1-Samsung.wgt (setas/OK/foco corrigidos), dist/LangaTV-1.1.1-Android-Celular.apk e dist/LangaTV-1.1.1-Android-TV.apk (aplicativos separados). O site atualizado é dist/LangaTV-1.1.1-Cloudflare-Pages.zip. Instruções atuais, inclusive código Downloader: TV-E-SITE.md.



## Entrega 1.2.3

Use dist/LangaTV-1.2.3-Cloudflare-Pages.zip no Cloudflare: index.html fica na raiz após extrair. Todos os seis downloads estão em 1.2.3. Instale manualmente a primeira versão 1.2.3 nos aparelhos; versões anteriores não incluem o atualizador.

Android TV agora inicia com seed de 4.022 bytes, sem os 41.970 títulos e 40.538 entradas de EPG na memória Java. Metadados vêm em páginas de até 500 itens; detalhes/fontes são lidos ao abrir. O arquivo antigo library.json permanece preservado e não é carregado pela nova versão de TV; user.json mantém perfis e preferências. O cache das atualizações mantém duas cópias por seção. Uma falha ao iniciar WebView/biblioteca passa a mostrar uma mensagem, quando recuperável. A origem do fechamento relatado continua sendo hipótese de pressão de memória, sem log do aparelho.

Samsung/LG/Android TV usam menu em linha própria, espaços explícitos e sobreposições com top/right/bottom/left compatíveis com os motores antigos. Busca e categorias continuam com foco e filtragem em blocos.

Windows agora tem instalador NSIS principal e portable opcional local. Windows e ambos Android consultam updates.json em https://langatv.guilhermelanga11.workers.dev/, avisam de versão nova, baixam com progresso e verificam tamanho/SHA-256. Android também verifica pacote, versão e certificado e solicita permissão de instalação de fontes externas; a confirmação permanece no painel do sistema. O popup oferece Mais tarde. Publique a entrega completa para disponibilizar manifesto e binários. Não publique uma versão no manifesto antes dos respectivos arquivos.

Downloader atual: 2164675. O destino antigo LangaTV-1.2.2-Android-TV.apk redireciona ao link fixo /downloads/LangaTV-TV.apk, assim como o antigo 1.2.0. Preserve _redirects e o arquivo fixo nas próximas publicações; um Worker próprio que intercepte todas as requisições precisa aplicar esses redirecionamentos. Não é necessário criar um código novo se o endereço original continuar servindo/redirecionando ao APK atual.


## 1.2.4 — erro de abertura confirmado no Fire TV
Foto do aparelho mostrou FileNotFoundException data/manifest.json. Inspeção do APK 1.2.3 identificou entradas ZIP como assets/data\\manifest.json, geradas pelo aapt2 no Windows. O arquivo existia com separador incompatível, portanto a causa demonstrada na foto é empacotamento, não falta de memória. O teste Java anterior lia diretamente a árvore do projeto e não detectava essa falha do APK final. Novo normalize-apk.cjs troca separadores antes de zipalign e assinatura; resources.arsc permanece sem compressão. verify-android-assets.cjs roda depois da assinatura e verifica caminhos, conteúdo de cada asset e referências do manifesto aos catálogos e detalhes. Novo teste constrói um APK fictício defeituoso, confirma rejeição, normaliza e confirma leitura. Recompilados todos os pacotes em 1.2.4; ZIP atual dist/LangaTV-1.2.4-Cloudflare-Pages.zip. Atualização inicial deve ser instalada manualmente por cima da anterior caso o app ainda não abra. Código Downloader 2164675 permanece, após publicar ZIP completo com redirecionamentos. Teste físico no Fire TV ainda pendente.
