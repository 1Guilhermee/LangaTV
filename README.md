# LangaTV

Reprodutor de mídia multiplataforma para assistir a canais ao vivo, filmes, séries, animes, doramas e rádios usando suas próprias listas. Instalações novas começam vazias e o projeto não hospeda vídeos nem listas de terceiros.

Versão atual: `1.5.5`

- Site oficial (Cloudflare): https://langatv.guilhermelanga11.workers.dev
- Espelho (Vercel): https://langatv.vercel.app
- Código Downloader (Android TV / Google TV / Fire TV): `2164675`

## O que o aplicativo faz

- Aceita listas M3U, Xtream Codes e catálogos por URL no Windows, navegador, Android celular, Android TV, Samsung Tizen e LG webOS. No Roku, o cadastro funciona por dois endereços URL (canais/rádios e filmes/séries).
- Reproduz transmissões HTTP e HLS (via `hls.js` nas versões baseadas em web).
- Mantém perfis locais com favoritos e progresso de reprodução separados.
- Inclui controle parental por perfil.
- Verifica atualizações automaticamente no Windows, Android celular e Android TV.

## Plataformas

| Plataforma | Requisitos | Pacote gerado |
|---|---|---|
| Windows (Electron) | Windows 10/11, 64 bits | `LangaTV-1.5.5-Windows.exe` (instalador) e `LangaTV-1.5.5-Windows-Portable.exe` (portátil) |
| Navegador (PWA) | Navegador moderno com suporte a HLS/MSE | Site estático (`dist/pages`) |
| Android Celular | Android 8.0+ (API 26+) | `LangaTV-1.5.5-Android-Celular.apk` |
| Android TV / Google TV / Fire TV | Android 8.0+ (API 26+) | `LangaTV-1.5.5-Android-TV.apk` |
| Samsung Tizen | Tizen 5.5+ (modelos 2020+) | `LangaTV-1.5.5-Samsung.wgt` |
| LG webOS | webOS 5+ (modelos 2020+) | `LangaTV-1.5.5-LG.ipk` |
| Roku | Roku OS com modo desenvolvedor | `LangaTV-1.5.5-Roku.zip` |

## Instalação por plataforma

### Windows

Baixe o instalador pelo site oficial. Como o arquivo excede o limite de tamanho por arquivo do provedor estático, o navegador baixa o instalador em partes de 20 MB, verifica os hashes e monta o `.exe` antes de salvar. Também existe uma versão portátil gerada no build (`LangaTV-1.5.5-Windows-Portable.exe`).

Os executáveis não possuem assinatura digital de código, então o Windows SmartScreen pode exibir um aviso na primeira execução.

### Site / Navegador

Abra o site oficial ou o espelho no navegador e cadastre suas listas localmente. O aplicativo pode ser instalado como PWA em dispositivos compatíveis.

### Android Celular

Baixe `LangaTV-1.5.5-Android-Celular.apk` pelo site, abra o arquivo no aparelho e permita a instalação de fontes desconhecidas quando o Android solicitar. O aplicativo usa o WebView do sistema com um servidor HTTP local privado no próprio aparelho e guarda os dados no armazenamento interno do app.

### Android TV, Google TV, Fire TV e TV Box

Use o APK dedicado para TV (`LangaTV-1.5.5-Android-TV.apk`), que traz interface voltada para controle remoto e teclado próprio na tela.

Para instalar direto na TV com o aplicativo **Downloader**, digite o código `2164675`. Ele aponta para o endereço fixo `downloads/LangaTV-TV.apk`, mantendo o mesmo código nas próximas versões.

### Samsung Tizen

Requer o modo desenvolvedor ativado na TV e instalação via Tizen Studio (`tizen install`). O pacote padrão (`LangaTV-1.5.5-Samsung.wgt`) é empacotado com o perfil de certificado `TvSala`. Para instalar em outra TV Samsung, normalmente é necessário reassinar o pacote com um certificado compatível com o DUID do aparelho.

### LG webOS

Requer o aplicativo Developer Mode da LG ativo na TV. Com o modo desenvolvedor ligado e a sessão ativa, instale `LangaTV-1.5.5-LG.ipk` usando a CLI do webOS (`ares-install`) ou um gerenciador compatível.

### Roku

Ative o modo desenvolvedor no aparelho Roku, acesse a interface web do dispositivo pelo navegador na mesma rede local e envie o arquivo `LangaTV-1.5.5-Roku.zip`.

## Atualizador

Windows, Android celular e Android TV verificam novas versões consultando `/updates.json` no endereço configurado em `resources/distribution.json` (`https://langatv.guilhermelanga11.workers.dev`).

O atualizador compara a versão instalada, baixa o pacote (ou as partes, no Windows), valida tamanho e hash SHA-256 e chama o instalador do sistema operacional. No aviso de atualização, o usuário pode escolher **Baixar agora**, **Depois** ou **Pular esta versão**. Listas e perfis já salvos permanecem intactos após atualizar.

Ao publicar uma nova versão no site, mantenha `updates.json`, `downloads.json` e a pasta `downloads/` (incluindo os arquivos fixos `LangaTV-TV.apk` e `LangaTV-Celular.apk`) atualizados juntos.

## Rodando pelo código

Requer Node.js instalado.

```bash
npm install
npm start
```

O comando `npm start` abre a versão desktop (Electron).

Para rodar no navegador em modo local:

```bash
npm run web
```

O servidor sobe em `http://127.0.0.1:4780` (ou na porta definida em `PORT`), restrito ao loopback local. Os dados desse modo ficam salvos em `.data/`.

## Testes

```bash
npm test
```

O script prepara os fixtures de TV (`scripts/prepare-tv.cjs --fixture`), executa todos os arquivos `test/*.test.cjs` com o runner nativo do Node (`node --test`) e restaura as pastas `samsung/data` e `webos/data` ao estado vazio ao terminar.

## Build por plataforma e geração de versão

Builds avulsos disponíveis no `package.json`:

```bash
npm run build            # Windows NSIS e portátil (x64)
npm run build:android    # Android celular (APK)
npm run build:android:tv # Android TV / Fire TV (APK)
npm run build:roku       # Canal Roku (ZIP via BrighterScript)
```

Os builds Android procuram JDK, `android.jar` e build-tools dentro de `.toolchains/` (pasta ignorada pelo Git). O script `node scripts/prepare-android.cjs` ajuda a preparar essas ferramentas.

Para gerar uma versão completa com todos os pacotes, site estático, manifestos de atualização e checksums:

```bash
node scripts/release.cjs 1.5.5
```

O script `scripts/release.cjs` executa as seguintes etapas em sequência:

1. Sincroniza o número de versão em `package.json`, `package-lock.json`, `samsung/config.xml`, `samsung/tv.js`, `roku/manifest`, `roku/bsconfig.json`, `roku/components/MainScene.brs`, `public/app.js` e `public/index.html`.
2. Gera os assets de animação e executa os testes do Roku e da suíte principal.
3. Limpa os dados de fixture das TVs e valida que os pacotes saem vazios.
4. Compila e valida os APKs (Android celular e TV), o pacote Roku (`.zip`), o pacote LG (`.ipk` via `@webos-tools/cli`), o pacote Samsung (`.wgt` via Tizen Studio com o perfil `TvSala`) e os executáveis Windows (`electron-builder`).
5. Monta o site estático em `dist/pages/`, verifica o resultado, gera o arquivo `dist/LangaTV-<versão>-Cloudflare-Pages.zip` e grava os hashes em `dist/SHA256SUMS-<versão>.txt`.

Para rodar o `release.cjs` completo sem erros, o ambiente precisa ter o Tizen Studio instalado com o perfil de assinatura `TvSala` e as ferramentas Android configuradas em `.toolchains/`.

## Limites conhecidos

- Sem sincronização em nuvem: fontes, perfis, favoritos e progresso ficam salvos apenas no aparelho ou navegador em uso.
- Restrições do navegador: no uso via site, a origem da lista e dos vídeos precisa usar HTTPS e permitir CORS. Links HTTP podem ser bloqueados por conteúdo misto e não existe proxy público.
- Assinaturas de desenvolvimento: os executáveis Windows não são assinados e os APKs Android usam chave de desenvolvimento (`debug.keystore`), fora da Play Store.
- Smart TVs: o pacote Samsung `.wgt` depende de certificado compatível com o DUID da TV; LG webOS e Roku exigem modo desenvolvedor ativo.
- Roku: aceita apenas fontes por URL em Ajustes (sem suporte a cadastro direto de M3U ou Xtream Codes).

## Créditos de terceiros

- [hls.js](https://github.com/video-dev/hls.js): reprodução de streams HLS nas interfaces web, Electron, Android e TVs.
- [Source Sans 3](https://github.com/adobe-fonts/source-sans): fonte tipográfica da Adobe, distribuída sob a licença SIL Open Font License 1.1 (`public/OFL-SourceSans3.txt`).
- [Blender Foundation](https://www.blender.org/): trailers e prévias de demonstração usados nos fixtures internos (*Sintel*, *Big Buck Bunny* e *Tears of Steel* sob CC BY 3.0; *Elephants Dream*, em parceria com o Netherlands Media Art Institute, sob CC BY 2.5).
- Demais bibliotecas principais do projeto: Electron, React, GSAP, `fast-xml-parser`, BrighterScript e `@webos-tools/cli`.
