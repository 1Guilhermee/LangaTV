# Cobertura do inventário · LangaTV 1.5.1

**123 funções mapeadas.** A coluna “Lugar no design” descreve tela, estado ou comportamento, respeitando a disponibilidade por aparelho indicada no inventário original. Uma tela no HTML não implica que a função já exista em todos os shells.

| ID | Função do inventário | Lugar no design |
| --- | --- | --- |
| 1.1 | Adicionar lista M3U por link | tv-minhas-listas; tv-adicionar-m3u/xtream/url; boas-vindas |
| 1.2 | Adicionar arquivo M3U do aparelho (até 32 MB) | tv-minhas-listas; tv-adicionar-m3u/xtream/url; boas-vindas |
| 1.3 | Adicionar Xtream Codes (servidor, usuário, senha) | tv-minhas-listas; tv-adicionar-m3u/xtream/url; boas-vindas |
| 1.4 | Adicionar por URL (catálogo: canais/rádios + filmes/séries, `catalogo.txt`/`indice.txt`) | tv-minhas-listas; tv-adicionar-m3u/xtream/url; boas-vindas |
| 1.5 | Minhas listas: ver listas salvas | tv-minhas-listas; tv-adicionar-m3u/xtream/url; boas-vindas |
| 1.6 | Atualizar uma lista | tv-minhas-listas; tv-adicionar-m3u/xtream/url; boas-vindas |
| 1.7 | Remover uma lista (com confirmação) | tv-minhas-listas; tv-adicionar-m3u/xtream/url; boas-vindas |
| 1.8 | Cartão da lista ativa no menu (hora da sincronização / erro) | tv-minhas-listas; tv-adicionar-m3u/xtream/url; boas-vindas |
| 1.9 | Sincronização automática a cada 5 min (liga/desliga) | tv-minhas-listas; tv-adicionar-m3u/xtream/url; boas-vindas |
| 1.10 | "Verificar agora" e estado da sincronização | tv-minhas-listas; tv-adicionar-m3u/xtream/url; boas-vindas |
| 1.11 | Recarregar catálogo quando a lista muda no servidor | tv-minhas-listas; tv-adicionar-m3u/xtream/url; boas-vindas |
| 1.12 | Atualização de catálogo em segundo plano (worker, 5 min parado) | tv-minhas-listas; tv-adicionar-m3u/xtream/url; boas-vindas |
| 1.13 | Tela de boas-vindas sem lista (adicionar fonte) | tv-minhas-listas; tv-adicionar-m3u/xtream/url; boas-vindas |
| 1.14 | Teclado de TV dentro de Minhas listas (letras, Maiúsculas/minúsculas, Espaço, Apagar, Limpar) | tv-minhas-listas; tv-adicionar-m3u/xtream/url; boas-vindas |
| 1.15 | Instalar addon (protocolo Stremio) e remover | Minhas listas > Addons (somente Windows) |
| 1.16 | Importar guia XMLTV (URL ou arquivo até 40 MB) | Ao vivo > Guia > Importar XMLTV (somente Windows) |
| 2.1 | Tela "Quem vai assistir?" | tv-perfis; tv-perfil-criar-editar |
| 2.2 | Criar perfil (até 8 no motor B) | tv-perfis; tv-perfil-criar-editar |
| 2.3 | Editar / renomear perfil | tv-perfis; tv-perfil-criar-editar |
| 2.4 | Remover perfil (com confirmação) | tv-perfil-criar-editar > Remover, confirmação (somente motor A) |
| 2.5 | Avatar: inicial do nome + cor por posição (6 cores) | tv-perfis; tv-perfil-criar-editar |
| 2.6 | Perfil Infantil ("Somente infantil") | tv-perfis; tv-perfil-criar-editar |
| 2.7 | Favoritos e progresso separados por perfil | tv-perfis; tv-perfil-criar-editar |
| 2.8 | Trocar de perfil pede senha do responsável quando sai do Infantil | tv-perfis; tv-perfil-criar-editar |
| 3.1 | Criar / alterar senha do responsável (4 a 64 caracteres) | tv-controle-parental; tv-perfis |
| 3.2 | Adulto bloqueado por padrão; liberar / bloquear com senha | tv-controle-parental; tv-perfis |
| 3.3 | Esconder títulos bloqueados das listas, busca e início | tv-controle-parental; busca com capas filtra antes de montar cartão/contagem, sem lacuna; DESIGN.md § Busca |
| 3.4 | Bloquear no momento de tocar ("Conteúdo bloqueado pelo controle parental.") | tv-controle-parental; tv-perfis |
| 3.5 | Espera de 1 minuto após senhas erradas | tv-controle-parental; tv-perfis |
| 4.1 | Menu lateral: Início, Ao vivo, Filmes, Séries, Animes, Doramas, Rádios, Favoritos, Apoiar | rail da TV, tabbar do celular, Configurações; DESIGN.md § Grade espacial |
| 4.2 | Itens extras do menu: Guia de TV, Minhas listas, Ajustes | rail da TV, tabbar do celular, Configurações; DESIGN.md § Grade espacial |
| 4.3 | "Continuar assistindo" como seção | rail da TV, tabbar do celular, Configurações; DESIGN.md § Grade espacial |
| 4.4 | Downloads no menu | computador-downloads (somente site) |
| 4.5 | Barra inferior no celular/iPhone (Início, Ao vivo, Busca, Favoritos, Mais) | rail da TV, tabbar do celular, Configurações; DESIGN.md § Grade espacial |
| 4.6 | Tela "Mais" (Filmes … Configurações, Apoiar) | rail da TV, tabbar do celular, Configurações; DESIGN.md § Grade espacial |
| 4.7 | Menu móvel recolhível (hambúrguer) | rail da TV, tabbar do celular, Configurações; DESIGN.md § Grade espacial |
| 4.8 | Rotas por `#hash` (abrir direto numa seção) | rail da TV, tabbar do celular, Configurações; DESIGN.md § Grade espacial |
| 4.9 | Botões de rolar o menu (TV com muitos itens) | rail da TV, tabbar do celular, Configurações; DESIGN.md § Grade espacial |
| 4.10 | Foco volta ao item ativo do menu e foco perdido é recuperado | rail da TV, tabbar do celular, Configurações; DESIGN.md § Grade espacial |
| 4.11 | Voltar (tecla) fecha camadas na ordem: parental → legendas → listas → perfis → atualizador → teclado → lista de fontes → player → busca → filtros → detalhes → episódios → menu | rail da TV, tabbar do celular, Configurações; DESIGN.md § Grade espacial |
| 4.12 | Ilha "Apoiar" flutuante | tv-apoiar; ilha de apoio discreta em telas compatíveis |
| 4.13 | Animações de entrada / título dividido (SplitText) | rail da TV, tabbar do celular, Configurações; DESIGN.md § Grade espacial |
| 4.14 | Aviso rápido (toast) | rail da TV, tabbar do celular, Configurações; DESIGN.md § Grade espacial |
| 5.1 | Destaque (hero) com Assistir / Detalhes | tv-inicio; tv-boas-vindas |
| 5.2 | Fileira Continuar assistindo (barra de progresso) | tv-inicio; tv-boas-vindas |
| 5.3 | Remover do histórico (Continuar assistindo) | computador-inicio > Continuar assistindo > Remover do histórico (site) |
| 5.4 | Fileira Explorar filmes | tv-inicio; tv-boas-vindas |
| 5.5 | Fileira Ao vivo agora | tv-inicio; tv-boas-vindas |
| 5.6 | Atalhos do início (Ao vivo, Filmes, Séries, Favoritos, Busca) | tv-inicio; tv-boas-vindas |
| 5.7 | Mensagem de biblioteca vazia | tv-inicio; tv-boas-vindas |
| 6.1 | Ao vivo em 3 colunas: grupos com contagem · canais · prévia | tv-ao-vivo; tv-guia |
| 6.2 | Agora / a seguir com barra de progresso do programa | tv-ao-vivo; tv-guia |
| 6.3 | Guia de TV (100 canais × 4 programas, por tvg-id) | tv-guia quando há EPG; importar XMLTV apenas Windows |
| 6.4 | No celular estreito (≤719 px) tocar no canal já abre | tv-ao-vivo; tv-guia |
| 6.5 | Menor atraso ao vivo: Desligado / Equilibrado / Agressivo | tv-ao-vivo; tv-guia |
| 7.1 | Seções Filmes, Séries, Animes, Doramas, Rádios | tv-filmes; tv-series; tv-radios; tv-detalhe-episodios |
| 7.2 | Filtro por categoria/grupo | tv-filmes; tv-series; tv-radios; tv-detalhe-episodios |
| 7.3 | Limpar filtros | tv-filmes; tv-series; tv-radios; tv-detalhe-episodios |
| 7.4 | Grade virtualizada (dezenas de milhares de itens) | tv-filmes; tv-series; tv-radios; tv-detalhe-episodios |
| 7.5 | "Mostrar mais" (+36) | tv-filmes; tv-series; tv-radios; tv-detalhe-episodios |
| 7.6 | Paginação / escolher pela letra | Catálogo Roku > escolher letra / próxima página |
| 7.7 | Tela de detalhes (capa, ano, grupo, sinopse, Assistir/Ver episódios, Favoritar, Voltar) | tv-detalhes-filme; tv-detalhes-serie; computador-detalhes-filme/serie; celular-detalhes-filme/serie; tv-detalhes-filme-ler-mais e tv-detalhes-sem-sinopse; Roku SceneGraph § Detalhe |
| 7.8 | Assistir / Continuar / Desde o início | tv-filmes; tv-series; tv-radios; tv-detalhe-episodios |
| 7.9 | Episódios separados por temporada ("Especiais" = temporada 0) | tv-episodios; computador-episodios; celular-episodios; Roku SceneGraph § Episódios |
| 7.10 | Cartão de episódio com imagem real ou capa da série | tv-episodios; computador-episodios; celular-episodios; Roku SceneGraph § Episódios (meta nova para Roku: Poster real ou capa de reserva com E3); sinopse curta e painel integral do foco |
| 7.11 | Voltar dos episódios para a série de origem | tv-episodios; computador-episodios; celular-episodios; Roku SceneGraph § Episódios |
| 7.12 | Fileiras horizontais com setas ← → | tv-filmes; tv-series; tv-radios; tv-detalhe-episodios |
| 8.1 | Favoritar / desfavoritar (detalhes, player) | tv-favoritos; tv-detalhe-episodios; tv-player; tv-inicio |
| 8.2 | Favoritar pelo controle (tecla amarela/405) e clique direito | tv-favoritos; tv-detalhe-episodios; tv-player; tv-inicio |
| 8.3 | Seção Favoritos com filtro por tipo | tv-favoritos; tv-detalhe-episodios; tv-player; tv-inicio |
| 8.4 | Estrela ★ no cartão favorito | tv-favoritos; tv-detalhe-episodios; tv-player; tv-inicio |
| 8.5 | Salvar progresso (a cada 5–10 s, pausa, fim) | tv-favoritos; tv-detalhe-episodios; tv-player; tv-inicio |
| 8.6 | Retomar de onde parou (>10 s e <95 %) | tv-favoritos; tv-detalhe-episodios; tv-player; tv-inicio |
| 9.1 | Busca global por tipo (Canais, Filmes, Séries, Animes, Doramas, Rádios) em fileiras | tv-busca-teclado; computador-busca; tablet-busca; celular-busca; filtros por tipo e grade de capas |
| 9.2 | Atalho "/" para buscar | Busca > atalho / no Windows |
| 9.3 | Campo de busca do navegador (abre/fecha) | tv-busca-teclado; computador-busca; tablet-busca; celular-busca; campo persiste durante resultados |
| 9.4 | Teclado de TV na tela: A–Z, 0–9, Espaço, Apagar, Limpar, Ver resultados, Voltar | tv-busca-teclado; celular-busca |
| 9.5 | Teclado físico / números do controle digitam na busca | tv-busca-teclado; celular-busca |
| 9.6 | Buscar só dentro da seleção | Busca Roku > Buscar nesta seleção |
| 9.7 | Busca em 42 mil títulos sem travar e com cancelamento | DESIGN.md § Busca: espera ≈300 ms, cancelamento, seis capas por grupo, paginação e carregamento progressivo; tv-busca-carregando |
| 10.1 | Tocar HLS/MP4 (hls.js; AVPlay no Samsung; Video node no Roku) | tv-player; tv-detalhe-episodios |
| 10.2 | Escolher fonte quando há várias ("Escolha uma fonte") | tv-player-fontes; computador-player-fontes; celular-player-fontes; Roku SceneGraph § Player; foco preso no painel, Voltar ao botão Fonte |
| 10.3 | "Outra fonte" (próxima) e troca automática se falhar | tv-player-trocando; tv-player; Roku SceneGraph § Fontes; troca sem fechar player ou perder foco |
| 10.4 | Voltar / avançar 10 s (botões e ← →) | tv-player-barra: ←/→ saltam 10 s só com barra focada; tv-player: ícones circulares com “10”, ←/→ mudam botão; DESIGN.md § Player |
| 10.5 | Pausar / continuar (OK, Espaço, teclas de mídia) | tv-player com Pausar redondo central e foco inicial; tv-player-pausado com ícone Tocar; computador-player; celular-player |
| 10.6 | Barra de posição, tempo decorrido/duração, "AO VIVO" | tv-player; tv-detalhe-episodios |
| 10.7 | Controles somem após 4 s; 1ª seta/OK só revela | tv-player; DESIGN.md § Player: foco preservado, primeira tecla revela com último botão; abertura inicia em Pausar |
| 10.8 | Tela cheia (com fallback WebKit e aviso) | Player > Tela cheia (somente web/Windows/celular) |
| 10.9 | Volume e silenciar | Player > volume/silenciar (somente web/Windows/celular) |
| 10.10 | Legendas (escolher faixa) | Player > Legendas prende foco quando há faixa. Samsung AVPlay: diagnóstico constatou botão desativado hoje; meta é detectar faixas reais, senão mostrar “Legendas indisponíveis”. Teste em aparelho pendente. |
| 10.11 | Favoritar e nome do título dentro do player | tv-player: Favoritar no topo é meta 1.5.1; diagnóstico constatou ausência no player da TV atual, embora inventário marque ✓. Tecla amarela deve acionar o mesmo estado. |
| 10.12 | Autoplay (configurável) | Configurações > Reprodução automática (motor A) |
| 10.13 | Parar ao sair do app / mudar de aba | tv-player; tv-detalhe-episodios |
| 10.14 | Foco volta ao cartão de origem ao fechar o player | DESIGN.md § Player: Voltar fecha Fonte/Legendas, depois esconde HUD, depois fecha player e restaura cartão, Busca ou Assistir de origem; teste em aparelho pendente |
| 10.15 | Mensagens de erro ("Nenhuma fonte compatível respondeu.") | tv-player-erro; computador-player-erro; celular-player-erro, com Tentar outra fonte e Escolher fonte |
| 10.16 | Proxy de mídia e reescrita HLS (cabeçalhos, Referer) | Estado de carregamento/erro do Player; proxy é infraestrutura |
| 11.1 | Aviso "Nova versão disponível" | tv-atualizacoes; tv-configuracoes |
| 11.2 | Botões **Baixar agora / Depois / Pular esta versão** | tv-atualizacoes; tv-configuracoes |
| 11.3 | Progresso do download e "Cancelar download" | tv-atualizacoes; tv-configuracoes |
| 11.4 | "Instalar agora" (só por ação do usuário) | tv-atualizacoes; tv-configuracoes |
| 11.5 | Entrada "Atualizações" / "Verificar atualizações" | tv-atualizacoes; tv-configuracoes |
| 12.1 | Tela Apoiar com texto e QR Code Pix | tv-apoiar; tv-configuracoes |
| 12.2 | Botão "Copiar Pix" | Apoiar > Copiar Pix (somente fora da TV) |
| 12.3 | Mesmo QR e configuração Pix em todas as cópias | tv-apoiar; tv-configuracoes |
| 13.1 | Página Downloads com cartões por aparelho | computador-downloads (somente site) |
| 13.2 | Código do app Downloader + "Copiar código" | computador-downloads > Código Downloader (site) |
| 13.3 | Download em partes com verificação SHA-256 e retomada | computador-downloads > progresso e retomada (site) |
| 13.4 | Instalar como app (PWA) e ajuda do iPhone | computador-downloads > Instalar como app / iPhone (site) |
| 13.5 | Janela "Plataformas" (links por aparelho) | Janela Plataformas (Windows e Android celular) |
| 14.1 | Tela Ajustes | tv-configuracoes; computador-configuracoes; celular-configuracoes |
| 14.2 | Versão do app visível | tv-configuracoes; computador-configuracoes; celular-configuracoes |
| 14.3 | Modo TV (navegação por setas no Windows) | Configurações > Modo TV (motor A) |
| 14.4 | Movimento reduzido | Configurações > Movimento reduzido (chave só Roku; web segue sistema) |
| 14.5 | **Tamanho de texto** | Não existe na 1.5.0; não desenhar controle de tamanho de texto |
| 14.6 | Ajuda com atalhos de teclado (/, H/F1, Espaço, ←/→, F, Esc) | Configurações > Ajuda de atalhos (Windows) |
| 14.7 | Atalhos em Ajustes para Séries, Rádios, Guia, Listas | Configurações > atalhos para Séries, Rádios, Guia, Listas (motor A) |
| 15.1 | Navegação espacial por setas + OK | DESIGN.md § Grade espacial e § Teclado da TV; ROKU-SCENEGRAPH.md |
| 15.2 | Voltar: Tizen 10009, webOS 461, Esc 27 | DESIGN.md § Grade espacial e § Teclado da TV; ROKU-SCENEGRAPH.md |
| 15.3 | Teclas de mídia (Play/Pause/Stop/FF/RW) registradas no Tizen | DESIGN.md § Grade espacial e § Teclado da TV; ROKU-SCENEGRAPH.md |
| 15.4 | Ponte de teclas do Android TV (`langaRemoteKey`, `langaMediaKey`, `langaBack`) | DESIGN.md § Grade espacial e § Teclado da TV; ROKU-SCENEGRAPH.md |
| 15.5 | OK com tecla repetida não dispara duas vezes | DESIGN.md § Grade espacial e § Teclado da TV; ROKU-SCENEGRAPH.md |
| 16.1 | Funciona offline com service worker | Boas-vindas/erro de rede > funcionamento offline onde suportado |
| 16.2 | Biblioteca sem catálogo pré-configurado | tv-boas-vindas > nenhuma fonte pré-configurada |

**Regra para implementação:** preservar os 123 itens nos aparelhos em que já existem. Itens marcados “—” no inventário não viram botões inertes; qualquer expansão de capacidade exige escopo próprio. Para os itens técnicos sem controle visível, a tela de estado correspondente e o comportamento descrito no `DESIGN.md` são o ponto de verificação.
