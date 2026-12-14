# LangaTV 1.5.1 — Redesenho completo (plano aprovado em 2026-12-14)

## Pedido do usuário (palavras dele)
"Na televisão o teclado está tudo colado as letras, e a interface não está me agradando, consegue refazer o design inteiro, porém manter as funcionalidades presentes no projeto, adapte oq precisar, mas não exclua suas funções e siga a ordem de atualização, indo para 1.5.1, preciso que funcione perfeitamente em todos os dispositivos, principalmente nas TVs que são os maiores problemas, mantenha o sistema de listas e de perfis, uma aba de configuração mais bonita para TVs e computador, quero que seja algo totalmente responsivo a todos os aparelhos no qual ele funciona"

## Decisões do usuário
- Plano aprovado.
- Visual: manter a logo (L + play, "LangaTV") e a MESMA cor azul (#2A64F5 / #7EA1FF); todo o resto do visual é novo.
- Roku entra na 1.5.1 (interface BrightScript também redesenhada).
- Nada é publicado (site Cloudflare, Downloader 2164675, links) sem aprovação. Produção segue na 1.4.1.

## Regras
- Nenhuma função removida. Checklist de funções: docs/1.5.1/inventario.md (Arquiteto).
- Sem mudar rotas, formatos de dados, IDs de app, chaves de armazenamento, atualizador nem Downloader.
- Versão 1.5.1 via scripts/version.cjs (código Android > 10500).
- Trabalho na branch redesign-1.5.1. Não mexer em .toolchains nem nos certificados/assinaturas.
- Todos os testes atuais (npm test) continuam passando.

## Etapas
1. Inventário de funções + mapa de arquitetura dos shells (Arquiteto) | 2. Referências de UI 10-foot (Pesquisador) — em paralelo
3. Design (Web Designer): sistema único TV/computador/celular, teclado TV, Configurações, Listas, Perfis
4. Construção (Front-end) em todos os shells + Roku
5. Testes (Auditor): TV 1280×720 e 1920×1080 só com setas/OK, celular, tablet, computador; Roku via brs
6. Pacotes 1.5.1 para revisão, sem publicar

## Publicação (pedido do usuário, 2026-12-14)
- "Ao terminar, e eu aprovar, faça o deploy na Cloudflare pra mim no work do LangaTV mesmo."
- Destino: Worker `langatv` (conta Cloudflare do usuário, subdomínio workers.dev). Só depois da aprovação explícita do usuário na entrega final.
- Manter `updates.json`, downloads e redirecionamentos do Downloader 2164675 junto (ver TV-E-SITE.md).
