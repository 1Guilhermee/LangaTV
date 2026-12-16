# Sincronizar listas do celular para a TV

A TV abre uma sessão, mostra um QR e um código de 6 dígitos, o celular envia as listas e a TV as busca com um token que só ela conhece.

- Servidor: Worker `langatv` (Cloudflare), código em `worker/index.js`.
- Base: `https://langatv.guilhermelanga11.workers.dev`
- Só as rotas `/api/sync/*` passam pelo script. Todo o resto continua sendo servido pelos assets como antes.

## Fluxo

```
TV                         Worker                       Celular
POST /api/sync/session --> cria id, code, token
mostra QR (id) e code
GET /api/sync/poll  -----> waiting                      escaneia QR ou digita code
                           <-- POST /api/sync/send ----- envia lists, recebe ticket
GET /api/sync/poll  -----> review + resumo (nome, host)
TV pergunta "Receber N listas de um celular?"
POST /api/sync/decide ---> ready + lists (Aceitar)       GET /api/sync/result (ticket)
                       --> declined (Recusar)            -> accepted | declined
salva e importa
```

## Tempos e limites

| Item | Valor |
|---|---|
| Validade da sessão e do código | 600 s (10 min) desde a criação |
| Uso | único: o primeiro envio aceito consome o código |
| Permanência das listas no servidor | até a TV buscar (apagadas na hora) ou até a sessão expirar, no máximo 10 min |
| Intervalo de consulta da TV | `pollMs` da resposta (3000 ms). Mais rápido que 1500 ms por sessão recebe 429 |
| Corpo do envio | até 32 KB |
| Listas por envio | 1 a 20 |
| Criar sessão | 20 por IP a cada 10 min |
| Envios | 60 por IP a cada 10 min (casa com TV, celular e PC no mesmo IP público, ou 4G com CGNAT) |
| Falhas de código | 20 códigos de 6 dígitos errados por IP a cada 10 min (envio e pareamento do controle somados); depois, 429 nos envios e pareamentos por código desse IP até a janela acabar. Pedidos pelo `id` do QR (60 bits) ou com token/ticket (256 bits) não contam: só respondem 404 |
| Teto global de códigos errados | 300 falhas de código (sync e controle somados) a cada 10 min, de qualquer IP; acima disso todo envio ou pareamento por código recebe 429. O envio pelo QR (`id`) continua funcionando |
| Tentativas por sessão | 10 envios recusados (lista inválida) derrubam a sessão (a TV recebe `not_found` e cria outra) |

## Conteúdo do QR

```
https://langatv.guilhermelanga11.workers.dev/?s=<id>
```

- `id`: 12 caracteres `[a-z2-7]`, aleatório (60 bits), diferente em cada sessão e em cada TV.
- O QR nunca leva o `token` nem o `code`.
- A câmera normal do celular abre a raiz do site mobile (`/?s=<id>`), que vai direto para a tela de enviar listas. O app lê o mesmo QR e usa o parâmetro `s`.
- Links antigos em `/sync?s=<id>` continuam aceitos por quem lê o parâmetro, só por compatibilidade; não existe página `/sync`.
- Imagem pronta, opcional: `GET /api/sync/qr/<id>.png` ou `.svg` (veja abaixo).

## Endpoints

Todas as respostas são JSON com `Cache-Control: no-store`, exceto a imagem do QR.
Erro: `{ "error": "<codigo>", "message": "<texto pt-BR>" }`.

### POST /api/sync/session (TV)

Sem corpo. Resposta `201`:

```json
{
  "id": "k3m9x2abqz7d",
  "code": "482915",
  "token": "<43 caracteres base64url, segredo da TV>",
  "expiresAt": 1765900000000,
  "ttl": 600,
  "pollMs": 3000,
  "qrUrl": "https://langatv.guilhermelanga11.workers.dev/?s=k3m9x2abqz7d",
  "qrPng": "https://langatv.guilhermelanga11.workers.dev/api/sync/qr/k3m9x2abqz7d.png",
  "qrSvg": "https://langatv.guilhermelanga11.workers.dev/api/sync/qr/k3m9x2abqz7d.svg"
}
```

- `expiresAt` em milissegundos (epoch). A TV mostra o tempo restante e, ao expirar, cria outra sessão.
- O código não se repete entre sessões ativas.
- Guarde o `token` só em memória.

### POST /api/sync/send (celular)

Corpo, com `code` ou `id` (um dos dois):

```json
{
  "code": "482915",
  "lists": [
    { "type": "m3u", "name": "Minha M3U", "url": "https://example.com/lista.m3u" },
    { "type": "xtream", "name": "Meu Xtream", "server": "http://example.com:8080", "username": "demo", "password": "demo" }
  ]
}
```

| Campo | Regra |
|---|---|
| `code` | exatamente 6 dígitos |
| `id` | o `s` do QR, 12 caracteres `[a-z2-7]` |
| `type` | `m3u`, `saimo-channels`, `saimo-vod` (listas por URL, chegam na TV com o mesmo `type`) ou `xtream` |
| `name` | opcional, até 80 caracteres; a TV dá um nome se vier vazio |
| `url` (m3u, saimo-channels, saimo-vod) | `http://` ou `https://`, até 2048 caracteres |
| `server` (xtream) | não vazio, sem espaços, até 512 caracteres |
| `username`, `password` (xtream) | não vazios, até 256 caracteres |

Campos desconhecidos são descartados. Resposta `200`: `{ "ok": true, "id": "<id>", "count": 2, "status": "review", "ticket": "<ticket>" }`. O `id` vem também no envio por código, para o celular consultar o resultado.

As listas ainda não foram importadas: a TV pergunta antes. O celular guarda o `id` e o `ticket` e consulta `GET /api/sync/result` para mostrar se a TV aceitou ou recusou.

### GET /api/sync/poll?id=<id> (TV)

Header: `Authorization: Bearer <token>`.

- Ainda esperando: `200 { "status": "waiting", "expiresAt": 1765900000000 }`
- Recebido, esperando a TV decidir: `200 { "status": "review", "count": 2, "lists": [{ "type": "m3u", "name": "Minha M3U", "host": "example.com" }], "expiresAt": ... }`. O resumo traz só tipo, nome e host: nunca usuário, senha ou URL completa.

### POST /api/sync/decide?id=<id>&accept=1|0 (TV)

Header `Authorization: Bearer <token da TV>`. Também aceita o corpo `{ "accept": true }`.

- Aceitar: `200 { "status": "ready", "lists": [ ...normalizadas... ] }`.
- Recusar: `200 { "status": "declined" }`.
- Nos dois casos as listas são apagadas do servidor e o token da TV perde valor: outra consulta ou decisão devolve `404`. Depois de recusar, a TV cria uma sessão nova.

### GET /api/sync/info?id=<id do QR> (celular)

Sem header. O celular que abriu o QR mostra o código para o usuário conferir com o da TV: "Confira o código na sua TV".

- Sessão esperando envio: `200 { "code": "482915", "expiresAt": 1765900000000 }`. Nada de listas, token ou ticket.
- Id inexistente, inválido, expirado, já enviado ou já decidido: `404 not_found`, igual às outras rotas, sem contar no limite de falhas por IP: adivinhar um id de 60 bits não é viável, e um laço de poll de outro aparelho da casa não pode travar o envio do celular.

### GET /api/sync/result?id=<id> (celular)

Header `Authorization: Bearer <ticket>`. Resposta `200 { "status": "pending" | "accepted" | "declined" }`. Ticket errado ou sessão expirada: `404`. Consulte a cada 2 s, no máximo até a sessão expirar.

### DELETE /api/sync/session?id=<id> (TV)

Header: `Authorization: Bearer <token>`. Cancela ao sair da tela. Resposta `200 { "ok": true }` (também quando a sessão já não existe).

### GET /api/sync/qr/<id>.png | .svg

QR do `qrUrl` (ECC M, borda de 4 módulos). `?size=` de 120 a 600 px (padrão 360, só PNG). `404` se a sessão não existir.

## Erros

| HTTP | `error` | Quando |
|---|---|---|
| 400 | `bad_request` | JSON inválido, campo fora da regra, nenhuma lista |
| 403 | `forbidden_origin` | `Origin` fora da lista abaixo |
| 404 | `not_found` | código ou id inexistente, expirado, já usado, já decidido, ou token/ticket errado. A resposta é igual em todos esses casos |
| 405 | `method_not_allowed` | método errado |
| 413 | `too_large` | corpo acima de 32 KB ou mais de 20 listas |
| 429 | `rate_limited` | limite atingido; vem com `Retry-After` em segundos |
| 503 | `unavailable` | armazenamento indisponível ou `SYNC_SECRET` ausente; tente de novo |

## CORS

Origens aceitas:

- `https://langatv.guilhermelanga11.workers.dev`
- `https://langatv.vercel.app`
- apps: `null` e `file://` (Samsung/LG), `http://localhost` e `http://127.0.0.1` em qualquer porta (servidor local do app Android), `https://localhost`
- Pedidos sem `Origin` (Roku, código nativo) são aceitos.

Os métodos são `GET`, `POST`, `DELETE` e `OPTIONS`, e os headers são `Content-Type` e `Authorization`. O preflight de uma origem fora da lista recebe `403`.

## Privacidade

- As listas, senhas, URLs, códigos e tokens não vão para log.
- O token é guardado só como hash SHA-256.
- Sessões vencidas são apagadas por alarme e a cada requisição.

## Na TV depois de receber

- Cada lista recebe um `id` local e é acrescentada às listas da TV (na Roku, chave `sourceLists`). Uma lista com a mesma URL, ou com o mesmo servidor e usuário, substitui a anterior.
- Depois de sincronizar, a TV não volta a pedir o QR ao reabrir o app. O QR continua disponível em Configurações.

## Implantação

- `wrangler.jsonc` na raiz: script `worker/index.js`, assets em `dist/pages`, Durable Objects `SYNC` (SyncStore) e `ROOM` (RemoteRoom), migração `v1`.
- Segredo obrigatório: `SYNC_SECRET` (`npx wrangler secret put SYNC_SECRET`, valor aleatório de 32 bytes ou mais). Ele assina os ids das salas do controle; sem ele, `POST /api/remote/session` responde 503.
- Logs de requisição ligados, sem corpo. Nenhum token vai na URL.
