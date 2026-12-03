# Entrega atual: LangaTV 1.3.4

Site para upload: `dist/LangaTV-1.3.4-Cloudflare-Pages.zip`. Envie o ZIP completo, com `index.html` na raiz. Todos os seis downloads usam 1.3.4. O código Downloader é 2164675; os redirecionamentos antigos e o alias `downloads/LangaTV-TV.apk` precisam permanecer publicados para ele acompanhar as próximas versões.

Novas instalações não incluem fontes, títulos nem exemplos. O início mostra “Bem-vindo ao LangaTV!”, Adicionar lista e URL. Windows e Android celular usam Minhas listas; site, Samsung, LG e Android TV possuem cadastro URL/M3U/Xtream com processamento em worker e armazenamento local. Nas TVs há teclado de URL utilizável por setas e OK. No Roku, Ajustes > Minhas listas · URL abre os campos de canais/rádios e filmes/séries, vazios por padrão. Roku ainda não oferece cadastro M3U ou Xtream.

Os pacotes ficam em `dist/`: Android-Celular.apk, Android-TV.apk, Samsung.wgt, LG.ipk, Roku.zip e Windows.exe, todos prefixados `LangaTV-1.3.4-`. Samsung requer instalação de desenvolvedor e certificado/DUID compatível. LG exige Developer Mode. Roku ZIP exige modo desenvolvedor. Android TV/Fire TV usam o APK TV, separado do celular. Windows.exe é o instalador; Windows-Portable.exe é opcional e não aparece duplicado no site.

Downloads somente no navegador. Apoiar/Pix aparece em todas as versões. Atualizador Windows/Android: Baixar agora, Depois e Pular esta versão; a confirmação de instalação pertence ao sistema. Mantenha `updates.json` e os arquivos de download juntos ao atualizar o site.

Nenhum vídeo é hospedado pelo site. Cada usuário informa suas fontes; o navegador exige HTTPS e CORS compatível. Não foi implementado proxy público. Não houve publicação automática nem validação em TVs físicas nesta entrega. Consulte QA.md para os testes realizados.

A entrega 1.3.4 mantém a logo original e inclui a ilha flutuante Apoie o LangaTV com degradê verde. No celular, o menu abre pelo botão ao lado da marca. Nas TVs Android, o formulário de URL usa posicionamento compatível com WebViews antigos. O Roku usa MarkupGrid/MarkupList com títulos legíveis e navegação por foco corrigida. Os players existentes foram preservados, com controles organizados, saltos de 10 segundos e outra fonte. Tela cheia usa uma superfície interna ao diálogo e fallback WebKit, quando permitido pelo navegador.

Animações: Transitions.dev nos painéis, favoritos e carregamento; SplitText.jsx no título, uma vez por sessão. Movimento reduzido mantém o texto visível e desativa essas animações. No Roku, há opção Movimento reduzido em Ajustes.

Na 1.3.4, o banner genérico não tem botões Assistir/Detalhes. Os títulos do catálogo continuam reproduzindo normalmente. Perfis no Windows, celular, navegador e shells de TV web usam avatares circulares, perfil atual e criação de perfil. A abertura do formulário mantém favoritos e progresso separados conforme o armazenamento existente. O Android remove os recuos das barras de sistema em tela cheia, usa modo imersivo e restaura as barras ao sair. Essa correção exige instalar o APK novo; trocar apenas o site não altera a Activity Android.

Transições relevantes instaladas: SplitText por palavras, revelação de textos, painéis, modais, avatares, carregamento de capas, favoritos, avisos e erros de formulário. Movimento reduzido do sistema é respeitado.

1.3.4: Editar perfil aparece abaixo de cada avatar no seletor de perfis. O nome atual já vem preenchido; Salvar alterações atualiza nome e inicial sem trocar o ID, favoritos ou progresso. Windows e Android persistem a mudança na API privada; navegador, Samsung e LG usam o armazenamento local de perfis.

1.3.4: busca móvel tem botão explícito, campo visível, fechar e envio pelo teclado. A versão de celular usa o mesmo estado de abertura. O SplitText preserva espaços de quebras de linha; títulos de TV não juntam palavras. Áreas de toque aumentadas, altura de cartões de retomada uniformizada e animação de títulos oculta evitada. Atualizações do relógio do player deixam de disparar a varredura de animações. Logo e ilha mantidas.
