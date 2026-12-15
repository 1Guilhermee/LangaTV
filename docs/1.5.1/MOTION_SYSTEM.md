# LangaTV 1.5.2 · abertura

A abertura dura 2,30 s e não tem áudio. Ela roda uma vez por inicialização da página ou da cena. A prévia aprovada mostra o traço, o preenchimento da marca e a saída em 1280×720.

| Intervalo | Movimento |
| --- | --- |
| 0,10–0,72 s | Um traço azul percorre o contorno do L, desde o canto superior esquerdo. |
| 0,65–0,86 s | O L recebe a cor da marca e o traço desaparece. |
| 0,77–1,27 s | O contorno do play aparece, recebe preenchimento azul e assenta de 104,5% a 100%. |
| 1,18–1,64 s | O símbolo desliza à esquerda para abrir espaço ao nome. O letreiro mantém as cores e a tipografia do logo horizontal existente. |
| 1,91–2,30 s | A abertura perde opacidade e revela a tela inferior. |

## Integração

- **Web, Windows, Android e TV** — os HTMLs de entrada usam os mesmos `langa-splash.js` e `langa-splash.css`. A abertura registra os ouvintes antes do app e permite que a biblioteca inicialize por baixo. Mantém o foco que o app já escolheu e usa um controle visível quando o foco ainda está no corpo do documento. Android TV encaminha também os eventos nativos que contornam o teclado do DOM. No Android celular, a configuração inicial é aplicada antes de abrir a página, evitando uma segunda abertura causada pela antiga recarga.
- **Movimento reduzido** — o caminho web consulta `prefers-reduced-motion` e também aceita `reduceMotion: true` por configuração do app quando o motor antigo não expõe a preferência do sistema. A marca completa faz um fade de 500 ms.
- **Roku** — a cena HD monta um componente SceneGraph com quatro PNGs. O contorno do L e do play avançam por segmentos. O app passa a preferência de movimento já armazenada e devolve o foco pelo caminho normal da biblioteca ao receber `done`. No pulo, a imagem some no pressionamento e o componente mantém o foco até consumir a soltura. Teclas reservadas pelo sistema dependem dos eventos que a plataforma repassa ao app. [Animações do SceneGraph](https://developer.roku.com/dev/docs/animation-nodes) · [Eventos do controle remoto](https://developer.roku.com/dev/docs/remote-control-events)

## Verificação

`npm test` verifica execução única, foco, consumo de tecla e fade reduzido. O Motor B foi executado em Chromium 69.0.3497.0 com verificação do avanço do traço, do pulo e do foco em Início. O Roku foi compilado e empacotado, e o tratamento da tecla e o roteamento de foco foram exercitados no interpretador BrightScript. A validação em aparelhos físicos segue pendente.
