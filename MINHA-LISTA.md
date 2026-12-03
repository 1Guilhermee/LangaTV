# Como criar sua própria lista sem M3U

A tela da imagem usa o **formato Saimo**, documentado em https://saimo-tv.com.br/formato . Os campos recebem o endereço de uma pasta, não o link de um vídeo ou de uma página comum.

1. Copie a pasta `examples/minha-lista` para uma pasta sua.
2. Abra os arquivos `.txt` no Bloco de Notas e substitua nomes e URLs pelos seus canais, filmes, rádios e episódios.
3. Salve em UTF-8. Nas tabelas de filmes/séries, mantenha as **tabulações reais** entre as colunas (os exemplos já estão separados corretamente).
4. Publique a pasta em uma hospedagem estática com HTTPS e CORS, como a que você já utiliza. Não é necessário publicar o aplicativo junto.
5. No LangaTV, clique em **Listas por endereço · Formato Saimo** e preencha `https://seu-site/canais/` e/ou `https://seu-site/filmes/`.

Teste abrindo `https://seu-site/canais/catalogo.txt`: deve aparecer o texto puro. Para filmes, teste `https://seu-site/filmes/indice.txt`.

Um canal usa `canal: Nome`, `categoria: Categoria` e um ou mais `fonte: https://...`. Um `nome:` abaixo da fonte dá um rótulo a ela.

Os filmes são separados pela primeira letra do título: `filmes-S.txt`, por exemplo. O `indice.txt` informa a letra, a quantidade de filmes, a quantidade de séries e zero, separados por TAB. Cada filme ocupa uma linha: título, TAB, `dub=URL`; outra coluna `leg=URL` pode oferecer versão legendada. Para títulos iniciados por números/símbolos, a letra é `#`.

As séries usam `series-S.txt` para título, ano, número do pedaço de episódios e contagem; `series-S-0.txt` começa com `@Título`, TAB e ano, seguido de temporada, episódio, versão e URL, tudo separado por TAB.

A lista **organiza endereços**: ela não cria uma transmissão nem hospeda os vídeos. Você precisa de URLs reproduzíveis, como HLS `.m3u8`, MP4 ou áudio. Um link de uma página do YouTube ou de um site de streaming não é o endereço direto da mídia.

Os endereços `seu-servidor.exemplo` nos modelos precisam ser substituídos. O trailer Sintel serve apenas como teste de reprodução. Não coloque senhas privadas em uma pasta pública.

Nesta implementação: canais, rádios, filmes, séries, fontes alternativas, capas de `fichas.txt` e feeds XMLTV são lidos. DASH/ClearKey, `restritos.txt`, scraping de guias de terceiros e as extensões de animes/doramas não são suportados. A existência de uma fonte no catálogo não comprova que esteja no ar ou que seu codec seja compatível.
