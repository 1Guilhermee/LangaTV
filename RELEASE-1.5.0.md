# LangaTV 1.5.0 — entrega para revisão

Status: **pronta para revisão. Nada foi publicado.** A produção (`langatv.guilhermelanga11.workers.dev`), o Downloader 2164675 e os links públicos continuam na 1.4.1.

## 1. Notas de lançamento

- Nova identidade visual baseada no Claude Design "Langa TV — Design e protótipo": fundo grafite, texto em branco suave e destaque em azul elétrico (`#2A64F5` / `#7EA1FF`). As cores ficam centralizadas em `resources/brand-tokens.json` e `public/langa-tokens.css`.
- Logo original preservada (L + triângulo de play, mesmas proporções e a mesma tipografia "Langa**TV**"), com cores novas. Atualizados: ícones e favicon, manifesto web, ícone Windows (.ico), ícone e banner Android/TV, ícones e splash do Roku e ícones Samsung/LG.
- Foco visível no padrão do design: anel branco com halo azul (3 px no computador, 4 px na TV).
- Correção: os servidores locais do Windows (`server.cjs`) e do Android (`LibraryServer.java`) liberam o novo CSS. Um teste cobre essa regra.
- Funções, armazenamento, atualizador, IDs de app e Downloader seguem iguais aos da 1.4.1.
- **Layout do Claude Design nas telas reais** (`public/langa-layout.css` e `public/langa-layout.js`, carregados por último nos três shells):
  - Computador e site (≥ 960 px): menu lateral de 236 px, busca no topo, atalhos no Início (TV ao vivo, Filmes, Séries, Favoritos, Busca) com contagens reais.
  - Celular (< 720 px): barra inferior com Início, Ao vivo, Busca, Favoritos e Mais (que abre o menu completo). Entre 720 e 959 px, menu só com ícones.
  - TV (Samsung, LG, Android TV): trilho de ícones de 112 px com blocos de 80 px, que se abre com os nomes enquanto tem foco. Teclado de busca com teclas de 72 px.
  - Tela vazia, detalhe (capa 2:3 à esquerda), player (transporte central e barra azul) e Minhas listas no padrão das pranchetas.
  - Foco devolvido ao botão de origem ao fechar o player, inclusive quando o vídeo foi aberto pelo Início da TV.
  - Correção: o título animado "Sua próxima história." perdia o espaço entre palavras.
- `npm test` funciona sozinho: o `pretest` prepara o catálogo de teste, como o `release.cjs` já fazia.

## 2. O que mudou no código

| Arquivo | Mudança |
|---|---|
| `resources/brand-tokens.json`, `public/langa-tokens.css` | Tokens do design e mapeamento das variáveis antigas (`--bg`, `--accent`…) |
| `scripts/recolor-palette.cjs` | Migração reproduzível e idempotente da paleta verde para os tokens. Aplicada aos CSS/HTML/JS dos shells e às telas Roku |
| `scripts/brand-assets.cjs` | Gera a logo e as variantes, além das cores nativas (Android, Electron, Roku, ICO) |
| `scripts/build-motion.cjs` | Aplica os tokens ao `langa-motion.css` gerado |
| `server.cjs`, `LibraryServer.java` | Liberam `langa-tokens.css` |
| `test/release-150.test.cjs` | 5 testes novos: versão, tokens, paleta, logo/contraste e Downloader |
| versão | `scripts/version.cjs 1.5.0` (package, config.xml, Roku, Sobre, rodapé). Código Android **10500** (> 10401) |

Variantes da logo em `resources/brand/`: `logo-mark.svg`, `logo-mark-accent.svg`, `logo-mark-maskable.svg`, `logo-mark-mono-white.svg`, `logo-mark-mono-dark.svg`, `logo-horizontal.svg` e `logo-horizontal-light.svg`. Contrastes verificados em teste: azul sobre grafite 7,1:1, branco sobre azul 5,1:1, texto sobre fundo ≥ 15:1.

**Escopo do layout:** a composição das pranchetas foi levada às telas reais da 1.4.1 sem mudar rotas, dados nem identificadores (todos os testes antigos continuam válidos). **Ainda seguem a composição da 1.4.1, só recoloridas:** Ao vivo em três colunas com guia (D-Live), grade de Configurações (D-Config), Downloads (D-Downloads), Rádios, Apoiar e Controle parental como telas próprias, o mapa de TV (TvMapa) e as variações de tamanho de texto e contorno reforçado. Essas telas ficam para uma próxima entrega.

**Telas presentes só no protótipo (propostas, não implementadas):** Pareamento da TV por QR/código (o design marca "Simulado" e exige backend), cofre de credenciais do sistema (Keychain/Keystore), EPG automático por `url-tvg` e a classificação manual de itens.

## 3. Pacotes (`dist/`)

| Pacote | Plataforma | Gerado | Assinatura | Testado |
|---|---|---|---|---|
| `LangaTV-1.5.0-Windows.exe` | Windows x64 (NSIS) | sim | **não assinado** (`signExecutable:false`, igual à 1.4.1) | build ok; instalação não executada |
| `LangaTV-1.5.0-Windows-Portable.exe` | Windows x64 | sim | não assinado | build ok |
| `LangaTV-1.5.0-Android-Celular.apk` | Android 8+ | sim | `debug.keystore`, **mesmo certificado da 1.4.1** (SHA-256 6d349b…de60a) | verificação apksigner + assets |
| `LangaTV-1.5.0-Android-TV.apk` | Android TV / Google TV / Fire TV / TV Box | sim | mesmo certificado da 1.4.1 | verificação apksigner + assets + teste de memória |
| `LangaTV-1.5.0-Samsung.wgt` | Tizen 5.5+ | sim | perfil `TvSala` (como na 1.4.1) | apenas empacotamento |
| `LangaTV-1.5.0-LG.ipk` | webOS 5+ | sim | não se aplica (Developer Mode) | apenas empacotamento |
| `LangaTV-1.5.0-Roku.zip` | Roku (sideload) | sim | não se aplica (modo desenvolvedor) | compilação bsc + teste de controle |
| `LangaTV-1.5.0-Cloudflare-Pages.zip` | Site, iPhone pela tela de início e downloads | sim | — | `verify-site` ok (6 downloads, manifesto iPhone, partes do Windows verificadas) |

Hashes em `dist/SHA256SUMS-1.5.0.txt`. Sobre a assinatura Android: os APKs usam o mesmo `debug.keystore` das versões publicadas. Por isso atualizam por cima da 1.4.1, mas não são aceitos em lojas.

SHA-256 (gerados em 03/12/2026 13:08):

- `LangaTV-1.5.0-Android-Celular.apk` 21179f863ac7…
- `LangaTV-1.5.0-Android-TV.apk` 4886a0891cfb…
- `LangaTV-1.5.0-Cloudflare-Pages.zip` 2a7f6034fb34…
- `LangaTV-1.5.0-LG.ipk` 2c97b1035d4f…
- `LangaTV-1.5.0-Roku.zip` 6da356eea743…
- `LangaTV-1.5.0-Samsung.wgt` 78d4e01d06b5…
- `LangaTV-1.5.0-Windows-Portable.exe` 30691f04ba06…
- `LangaTV-1.5.0-Windows.exe` 2fbadc1f66ff…

`LangaTV-1.5.0-Cloudflare-Pages-sem-layout.zip` é a cópia do ZIP anterior (só sistema visual), guardada para comparação. Não publique.

## 4. Matriz por plataforma

| Plataforma | Build | Instalação | Testes |
|---|---|---|---|
| Web / site | ✅ | — | navegador: primeiro acesso limpo, lista M3U de demonstração local (`test/fixtures/demo-150.m3u`), início, detalhe, player e retorno de foco; capturas em `qa/capturas-1.5.0/` |
| Windows | ✅ | ⏳ não executada | 70 testes de Node (67 anteriores + 3 do layout), incluindo servidor, atualizador e download em partes; shell do computador testado no navegador com pasta de dados limpa (`scripts/serve-clean.cjs`) |
| Android celular | ✅ | ⏳ sem aparelho | testes Java/persistência de fontes |
| Android TV / Google TV / Fire TV / TV Box | ✅ | ⏳ sem aparelho | memória, assets do APK, layout e controle (testes) |
| iPhone (tela de início) | ✅ (dentro do site) | ⏳ sem aparelho | manifesto e ícones verificados por `verify-site` |
| Samsung Tizen | ✅ | ⏳ sem TV | testes de controle remoto |
| LG webOS | ✅ | ⏳ sem TV | testes de TV compartilhados |
| Roku | ✅ | ⏳ sem aparelho | teste de navegação BrightScript. Só cores e logo novas: o layout CSS não se aplica ao SceneGraph, e as telas Roku seguem a composição da 1.4.1 |

Todos os testes rodaram em ambiente local (Node e navegador). **Nenhum emulador ou dispositivo físico foi usado.**

**Capturas comparativas** (`qa/capturas-1.5.0/`, geradas por `node scripts/capture-150.cjs` com `node scripts/serve-static.cjs` rodando):

| Plataforma | Prancheta | App | Ajustes registrados |
|---|---|---|---|
| Computador | `computador-inicio-design`, `-vazio-`, `-detalhe-` | `computador-inicio-app`, `-vazio-`, `-detalhe-` | Destaque "Continuar assistindo" do design ainda não substitui a imagem de capa do Início; capas sem imagem usam a arte padrão do app |
| Celular | `celular-inicio-design` | `celular-inicio-app`, `-vazio-`, `-detalhe-` | Botão Apoiar fica acima da barra inferior; 4 atalhos (Busca fica na barra) |
| TV | `tv-vazio-design`, `tv-busca-design` | `tv-vazio-app`, `tv-menu-aberto-app` | Trilho se abre com foco para mostrar os nomes; no design ele fica só com ícones |

**Atualização com dados salvos (testada):** o servidor da 1.4.1 (snapshot) gravou, numa pasta temporária, uma lista M3U de demonstração, um favorito e o progresso. A 1.5.0 abriu a mesma pasta e mostrou listas, perfis, favoritos e progresso idênticos. O formato de armazenamento não mudou, então não há migração de dados. Nas TVs web e no navegador, as chaves de `localStorage` também não foram alteradas.

## 5. Downloader

| Item | Resultado |
|---|---|
| Código Downloader | `2164675` preservado (`resources/distribution.json`) |
| Endereço estável | `/downloads/LangaTV-TV.apk` = cópia byte a byte de `LangaTV-1.5.0-Android-TV.apk` (hash conferido) |
| Links antigos | `_redirects` com 302 de 1.2.0…**1.4.1** → `/downloads/LangaTV-TV.apk` (a 1.4.1 foi adicionada) |
| Celular | `/downloads/LangaTV-Celular.apk` atualizado |
| `updates.json` | versão 1.5.0 com tamanho e SHA-256 das três plataformas |
| Pendente | Testar no aparelho e conferir o `Content-Type` do APK na Cloudflare só é possível depois da publicação. Nenhum aparelho Fire TV/Android TV disponível nesta sessão |

## 6. Publicação (após autorização)

1. Instale e confira manualmente a 1.5.0 em um aparelho de cada tipo, a partir da 1.4.1 (atualização por cima).
2. Na Cloudflare, envie o ZIP completo `dist/LangaTV-1.5.0-Cloudflare-Pages.zip`, com `index.html` na raiz. Ele inclui `_redirects`, `_headers`, `updates.json` e os downloads juntos. **Não publique** um `updates.json` sem os binários dele.
3. Valide: `https://…/downloads/LangaTV-TV.apk` baixa direto, `…/downloads/LangaTV-1.4.1-Android-TV.apk` responde 302 e o Downloader `2164675` instala no Fire TV.
4. Os apps Windows e Android avisam da 1.5.0 pelo atualizador. Samsung, LG e Roku precisam de instalação manual.

**Retorno à 1.4.1:** reenvie `dist/LangaTV-1.4.1-Cloudflare-Pages.zip`, que ainda está em `dist/`. Esse ZIP tem o `updates.json` da 1.4.1, então o atualizador não oferece rebaixamento. Quem já instalou a 1.5.0 no Android só volta desinstalando, porque o Android recusa versionCode menor. Os dados continuam compatíveis porque o formato é o mesmo. As fontes da 1.4.1 estão em `..\LangaTV-backup-1.4.1`.
