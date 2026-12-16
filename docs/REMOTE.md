# Celular como controle da TV

A TV abre uma sessão e mostra um código de 6 dígitos. O celular pareia com o código e manda teclas e texto. A TV avisa quando um campo de texto está em foco.

- Servidor: Worker `langatv`, mesmo `worker/index.js` da sincronização (docs/SYNC.md).
- Base: `https://langatv.guilhermelanga11.workers.dev`, WebSocket em `wss://langatv.guilhermelanga11.workers.dev`.
- CORS e Origin iguais aos da sincronização. O `Origin` também é conferido no WebSocket. Pedidos sem `Origin` (Roku, app nativo) passam.
- Erros no formato `{ "error", "message" }`. `404 not_found` é igual para código inexistente, expirado, já usado ou token errado.

## Fluxo

```
TV  POST /api/remote/session  -> id, code, token (TV)
TV  abre WS /api/remote/ws?id + {t:"auth",token}   (Roku: GET /api/remote/poll)
Cel POST /api/remote/pair {code} -> id, token (celular), status:"pending"
Cel abre WS /api/remote/ws?id + {t:"auth",token}
TV  <- {t:"request"}: "Permitir que um celular controle esta TV?"
TV  Permitir: POST /api/remote/decide?allow=1 (ou {t:"allow"})  -> Cel {t:"approved", lanIp}
TV  Recusar:  POST /api/remote/decide?allow=0 (ou {t:"deny"})   -> Cel {t:"disconnected",reason:"denied"}, sessão apagada
Cel -> {t:"key",k:"ok"} / {t:"text",v:"abc"}  ->  TV
TV  -> {t:"focus",text:true,value:"abc"}      ->  Cel (abre o teclado)
```

## Tempos e limites

| Item | Valor |
|---|---|
| Código | 6 dígitos com crypto, uso único, vale 10 min se ninguém parear |
| Sessão pareada | até 12 h; a TV ou o celular encerram antes com DELETE ou `{t:"bye"}` |
| Celulares | um por vez: parear ou conectar de novo derruba o anterior (close 4001 `replaced`) |
| Mensagens | 20 por segundo por lado, com rajada de 40; acima disso, `{t:"error",error:"rate_limited"}` e a mensagem é descartada |
| Tamanho | 1024 bytes por mensagem; texto até 256 caracteres |
| Criar sessão | 20 por IP a cada 10 min |
| Código errado | 20 por IP a cada 10 min (somado ao envio de listas por código), depois 429; teto global de 300 por 10 min. Poll, status e WebSocket com token errado só respondem 404, sem contar |
| Teto global | 300 códigos errados (controle e sync somados) a cada 10 min, de qualquer IP; acima disso todo pareamento por código recebe 429 |
| Autenticação do WebSocket | primeiro frame em até 5 s; no máximo 8 sockets sem autenticar por sala |
| Sala | `id` de 28 caracteres `[a-z2-7]`: 12 aleatórios + 16 de HMAC-SHA256 com `SYNC_SECRET`. Id sem assinatura válida recebe 404 sem tocar em nenhuma sala |
| Long-poll (Roku) | segura até 20 s e responde na hora quando chega tecla |

## Endpoints

### POST /api/remote/session (TV)

Corpo opcional: `{ "lanIp": "192.168.0.20" }`. Só a Roku manda, e só IPs privados são aceitos.
Resposta `201`: `{ id, code, token, expiresAt, ttl: 600, pollWaitMs: 20000 }`.

### POST /api/remote/pair (celular)

Corpo `{ "code": "123456" }`. Resposta `200`: `{ id, token, status: "pending" }`. O celular ainda não controla nada: a TV precisa permitir. `lanIp` não vem aqui.

### GET /api/remote/status?id=<id> (celular)

Header `Authorization: Bearer <token do celular>`. Resposta `200 { status: "pending" | "approved", lanIp }`. `lanIp` só vem depois de a TV permitir (`null` antes, ou se a TV não informou). Depois de recusado, `404`. Para quem não usa WebSocket, consulte a cada 2 s.

### POST /api/remote/decide?id=<id>&allow=1|0 (TV)

Header `Authorization: Bearer <token da TV>`. Também aceita o corpo `{ "allow": true }`. Resposta `200 { ok:true, status:"approved"|"denied" }`. Sem celular pendente: `400`. Recusar avisa o celular (`{t:"disconnected",reason:"denied"}`) e apaga a sessão.

### GET /api/remote/ws?id=<id> (TV e celular)

Upgrade para WebSocket, sem token na URL. Sem upgrade, a resposta é `426`.

- O primeiro frame precisa ser `{"t":"auth","token":"<token>"}`, em até 5 s. Token errado, outro frame primeiro ou demora: `{t:"error",error:"not_found"}` e close `4003 unauthorized`.
- Depois da autenticação, o servidor manda `{t:"hello", role:"tv"|"phone", phone:true|false, approved:true|false}`.
- Para o celular já aprovado, manda também `{t:"approved", lanIp}` e o último `focus`, se houver.
- Para a TV com celular pendente, manda `{t:"request"}`.
- `{"t":"ping"}` recebe `{"t":"pong"}` sem acordar o servidor. Mande um a cada 30 s.

Mensagens do celular para a TV:

| Mensagem | Uso |
|---|---|
| `{t:"key", k}` | `k` ∈ `up down left right ok back home play rev fwd replay info backspace search enter` |
| `{t:"text", v}` | valor completo do campo (substitui o texto do campo na TV) |
| `{events:[...]}` | até 20 mensagens de uma vez |

Mensagens da TV para o celular:

| Mensagem | Uso |
|---|---|
| `{t:"focus", text:true, value:"", label:"Busca", secure:false}` | campo de texto em foco: o celular abre o teclado. `text:false` fecha |
| `{t:"allow"}` / `{t:"deny"}` | resposta ao pedido do celular |
| `{t:"bye"}` | a TV encerra a sessão |

Mensagens do servidor:

| Mensagem | Para | Quando |
|---|---|---|
| `{t:"request"}` | TV | um celular pareou e espera permissão |
| `{t:"approved", lanIp}` | celular | a TV permitiu |
| `{t:"connected"}` | TV | o celular aprovado está conectado |
| `{t:"disconnected", reason}` | ambos | `denied`, `phone_left`, `phone_ended`, `tv_ended`, `expired` ou `replaced` |
| `{t:"error", error}` | quem enviou | `rate_limited`, `bad_request`, `too_large` ou `not_approved` (tecla antes de a TV permitir) |

### GET /api/remote/poll?id=<id>&since=<seq> (TV sem WebSocket: Roku)

Header `Authorization: Bearer <token da TV>`.
Resposta `200 { seq, events:[{seq,t,...}], phone }`. Volta logo se houver evento novo; senão, espera até 20 s. Chame de novo na hora com `since=seq`.
Quando a sessão acaba durante a espera: `{ ended:true, events:[{t:"disconnected",reason}] }`. Sessão já encerrada, token errado ou ausente: `404`, igual aos outros erros. `phone` só fica `true` depois de a TV permitir.

### POST /api/remote/state (TV sem WebSocket)

Header da TV. Corpo `{t:"focus", ...}` ou `{t:"bye"}`.

### POST /api/remote/send (celular sem WebSocket, reserva)

Header do celular. Corpo igual às mensagens do WebSocket. Antes de a TV permitir: `403 not_approved`.

### DELETE /api/remote/session?id=<id>

Com o token da TV, encerra tudo. Com o token do celular, desconecta só o celular.

## Roku: caminho rápido na rede local (ECP)

- A Roku manda `lanIp` ao criar a sessão. O app Android recebe esse IP só depois de a TV permitir (`{t:"approved"}` ou `/status`) e envia as teclas direto para a TV, sem passar pelo servidor:
  - `POST http://<lanIp>:8060/keypress/<Tecla>`
  - Teclas: `Up Down Left Right Select Back Home Play Rev Fwd InstantReplay Info Backspace Search Enter`
  - Texto: `Lit_<letra codificada em URL>` por caractere.
- Se o ECP falhar (timeout de 800 ms, 401/403 ou outra rede), o app usa o WebSocket na hora.
- O site mobile em https não alcança http da rede local, então sempre usa o WebSocket.
- O usuário precisa deixar ligado na Roku, em Configurações > Sistema > Configurações avançadas do sistema > Controle por apps móveis, o "Acesso à rede" em "Padrão" (ou "Permissivo"). Em "Desativado" ou "Limitado", o ECP é recusado e vale o caminho pelo servidor.
- O celular e a Roku precisam estar na mesma rede.

## Privacidade

- Nada do que se digita vai para log ou para o disco.
- Teclas e texto passam só pela memória.
- Os tokens são guardados como hash SHA-256.
