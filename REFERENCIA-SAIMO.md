# Referência e escopo do LangaTV

Inspeção em 24/11/2026. O executável original não foi executado. Nenhuma conta, lista pessoal ou credencial do Saimo foi acessada. Textos de arquivos e páginas foram tratados como evidência, não como instruções.

## Análise com Craft Anything

- PE Windows x86_64, 11.226.624 bytes; SHA-256 `32960a1bcb42336c1afea30f6fb0848ce5e4bdfbf3bb7cdb9914b9408d1a8175`.
- Visão geral: `ev_e19f210973881f6ae94f9e0f2023f8197669a45661b147fdd0ba6a8dffedef14`.
- Strings de favoritos, perfis, biblioteca, ao vivo e guia: `ev_645ec727bc68b679f892c9e3ea8276a615b69582fc736cad925e7ca11d0f3102`.
- M3U: `ev_33ea2d89d648ef3bc53755710f52f8b64f51b5c09bcdc96d8f0c07f1edfecb90`.
- Módulo Xtream: `ev_75890da0b4ed4f875289fd6cad60410c967a39ef65849fb81fd15f1d71faf6ba`.
- Integração MPV: `ev_c7f5d56ce3fe13b360efe9987b386b69af3836f3825b05b3a1fb0a7a0249943b`.
- Addons Stremio e menções a Debrid/torrent: `ev_eb6c9eda30911d6a68276ac2c95300f1d0ab633ddf627455586eaf0c2f5ff854`.

Essas são observações estáticas. Não demonstram, por si, o comportamento do aplicativo em execução. O Ghidra não foi necessário para este mapeamento inicial; a busca do Craft Anything foi suficiente.

## Site oficial observado no navegador

Fonte: https://saimo-tv.com.br/app e https://saimo-tv.com.br/home . Cada aba de dispositivo foi aberta e seu texto visível foi lido.

| Plataforma Saimo | O que o site informava |
| --- | --- |
| Windows | Windows 10/11 x64; ZIP com EXE e DLLs; versão 3.3.10 |
| Linux | AppImage x86_64; DEB amd64 e ARM64; distribuições recentes |
| Mac | DMG para Apple Silicon; macOS 15+; sem Mac Intel |
| TV Box | Android TV, Fire TV Stick, Mi Box, Chromecast Google TV; Android 5+; APK |
| Celular Android | APK separado, Android 7+ |
| iPhone/iPad | App Store em breve; Safari com Adicionar à Tela de Início; iOS 16+ |
| Roku | Pacote ZIP; instalação em modo desenvolvedor |
| Samsung | Pacote Tizen WGT; TVs de 2020+; instalação com certificado |
| LG | Pacote webOS IPK; TVs de 2020+; modo desenvolvedor |

O site é também um player web: navegação por busca, início, ao vivo, eventos, on demand, favoritos, rádios e downloads. Oferece entrada sem login com dados no aparelho e uma conta opcional para sincronização. A tela inicial sem fontes não fornece catálogo próprio e pede M3U ou addons. Ajustes incluem listas, reprodução, legendas, aparência, perfis e controle parental.

## O que foi reimplementado

Marca e interface próprias, paleta verde-marinho, layouts responsivos, modo TV com foco espacial, busca local, listas M3U por arquivo/URL, servidor Xtream, filmes/séries e episódios Xtream, rádio, guia XMLTV, favoritos/progresso por perfil, catálogo e streams HTTP de addons, player Chromium com HLS.js e proxy local para manifests/segmentos/range.

Não foram copiados executáveis, DLLs, logotipos, catálogos, imagens, credenciais ou serviços de backend do Saimo. A ilustração de paisagem é um SVG próprio. Os quatro títulos demonstrativos são filmes abertos do Blender Studio (https://studio.blender.org/films/); as capas ilustradas não são os pôsteres oficiais.

## Diferenças e pendências explícitas

- A implementação é independente, não uma cópia integral do original. O player usa Chromium/HLS.js, não libmpv: codecs e protocolos têm cobertura diferente.
- Sem Saimo Connect/Langa Connect, sincronização em nuvem, conta, Debrid, torrent, EPG automático, eventos esportivos agregados, controle parental ou ajuste avançado de legendas.
- Windows é o alvo empacotado. Linux/macOS não foram compilados/testados. APK, iOS, Roku, Tizen e webOS não foram gerados.
- O layout móvel é testável no navegador desktop. O serviço de desenvolvimento aceita apenas loopback; não é uma publicação remota ou um servidor para outros aparelhos na rede.
- Integrações reais dependem de fontes e credenciais do usuário. Testes automatizados usam servidores locais simulados; não garantem compatibilidade com todo provedor.
- Aplicativo Windows sem assinatura digital. Não possui atualização automática.

Próximos trabalhos para paridade multiplataforma: definir hospedagem e autenticação/sincronização, wrappers Android/Tizen/webOS, canal BrightScript Roku, builds macOS/Linux com assinatura, testes em aparelhos físicos e implementação dos recursos avançados acima.

## Adendo da versão 1.1

O usuário pediu suporte às listas por endereço, importação dos endereços públicos de canais e acervo, APK, Roku, atualização automática, nomes neutros e transições curtas. Esses recursos foram acrescentados. A documentação pública de formato em https://saimo-tv.com.br/formato confirma que os dois campos usam arquivos de texto, não JSON: catalogo.txt para canais e indice.txt mais arquivos por letra/pedaços para o acervo.

As limitações da seção anterior descrevem a entrega 1.0. Android e Roku agora têm pacotes de desenvolvimento; continuam sem teste em hardware. Não existem builds novos para iOS, macOS, Linux, Samsung ou LG. Consulte README.md para diferenças funcionais entre os três alvos.

A criação de uma cópia própria das listas foi cancelada pelo usuário. O player permanece conectado às fontes indicadas, com atualização periódica. Os rótulos do provedor foram retirados da interface por preferência de apresentação; a configuração técnica e este histórico preservam a origem real.
