' Fluxo de sincronização da Roku com servidor simulado (fixtures example.com).
sub Main()
    m.fails = 0

    ' Criar, esperar, receber.
    resetSync({plan: ["create", "waiting", "review", "ready"]})
    runSync()
    check(m.top.review.Count() = 0, "resumo limpo após decidir")
    check(m.reviews[0].count = 2 and m.reviews[0].lists[1].host = "example.com", "resumo com nome e host")
    check(m.calls[3].method = "POST" and m.calls[3].url = "https://example.com/api/sync/decide?id=abcdefghijkm&accept=1", "aceitar avisa o servidor")
    check(m.calls[3].token = "tok-secreto", "decisão com token da TV")
    check(m.top.session.code = "123456", "sessão publicada")
    check(m.top.session.qrPng = "https://example.com/api/sync/qr/abcdefghijkm.png", "PNG do QR")
    check(m.top.lists.Count() = 2, "listas recebidas")
    check(m.calls.Count() = 4, "1 criação, 2 consultas e a decisão")
    check(m.calls[1].url = "https://example.com/api/sync/poll?id=abcdefghijkm", "consulta pelo id")
    check(m.calls[1].token = "tok-secreto", "consulta com token")
    check(m.calls[0].token = "", "criação sem token")

    ' Recusar: nada importado, cria sessão nova.
    resetSync({plan: ["create", "review-decline", "declined", "create", "cancel"]})
    runSync()
    check(m.top.lists = invalid, "recusa não importa")
    check(m.calls[2].url = "https://example.com/api/sync/decide?id=abcdefghijkm&accept=0", "recusa avisa o servidor")
    check(m.calls[3].method = "POST" and m.calls[3].url = "https://example.com/api/sync/session", "recria após recusar")

    ' Sessão sumiu no servidor: cria outra.
    resetSync({plan: ["create", "gone", "create", "review", "ready"]})
    runSync()
    check(m.calls[2].method = "POST", "recria após 404")
    check(m.top.lists.Count() = 2, "recebe após recriar")

    ' Cancelar ao sair da tela: para em menos de 1 s, sem listas.
    resetSync({plan: ["create", "waiting", "cancel"]})
    clock = CreateObject("roTimespan")
    clock.Mark()
    runSync()
    check(m.top.lists = invalid, "cancelado sem listas")
    check(clock.TotalMilliseconds() < 5000, "cancela rápido")
    check(m.calls.Count() = 3, "nada depois do cancelamento")

    ' Retomar sessão viva sem criar outra.
    resetSync({plan: ["review", "ready"]})
    m.top.resume = {id: "abcdefghijkm", token: "tok-secreto", leftMs: 120000}
    runSync()
    check(m.calls[0].method = "GET", "retoma sem POST")
    check(m.top.lists.Count() = 2, "retoma e recebe")

    ' Sessão retomada quase vencida: cria outra.
    resetSync({plan: ["create", "review", "ready"]})
    m.top.resume = {id: "abcdefghijkm", token: "tok-secreto", leftMs: 1000}
    runSync()
    check(m.calls[0].method = "POST", "sessão vencida é recriada")

    ' Falha de rede ao criar.
    resetSync({plan: ["offline", "cancel"]})
    runSync()
    check(m.top.error <> "", "mostra erro de rede")

    ' Mesclagem na chave sourceLists.
    old = [{id: "l1", type: "m3u", name: "Antiga", url: "https://example.com/a.m3u"}, {id: "l2", type: "xtream", name: "X", server: "http://example.com", username: "u", password: "p"}]
    incoming = [{type: "m3u", name: "", url: "https://example.com/a.m3u"}, {type: "xtream", name: "Nova X", server: "http://example.com", username: "u", password: "nova"}, {type: "m3u", name: "", url: "https://example.com/b.m3u"}, {type: "ftp"}, "lixo"]
    merged = mergeSyncLists(old, incoming, "99")
    check(merged.Count() = 3, "substitui iguais e acrescenta nova")
    check(merged[0].id = "l1" and merged[0].name = "Antiga", "mantém id e nome da lista igual")
    check(merged[1].id = "l2" and merged[1].password = "nova" and merged[1].name = "Nova X", "atualiza Xtream do mesmo usuário")
    check(merged[2].id = "l993" and merged[2].name = "Lista M3U 3" and merged[2].url = "https://example.com/b.m3u", "nova lista com id e nome")
    check(old.Count() = 2, "não altera a lista original")
    check(mergeSyncLists([], [], "1").Count() = 0, "vazio")

    if m.fails = 0 then print "ROKU_SYNC_OK" else print "ROKU_SYNC_FAIL " + m.fails.ToStr()
end sub

sub resetSync(spec as Object)
    m.top = {base: "https://example.com", cancel: false, resume: invalid, session: invalid, lists: invalid, error: "", review: {}, decision: ""}
    m.reviews = []
    m.plan = spec.plan
    m.calls = []
end sub

function syncRequest(method as String, url as String, token as String) as Object
    m.calls.Push({method: method, url: url, token: token})
    if Instr(1, url, "/decide") > 0 then m.reviews.Push(m.top.review)
    phase = "offline"
    if m.plan.Count() > 0 then phase = m.plan.Shift()
    if phase = "create" then return {code: 201, data: {id: "abcdefghijkm", code: "123456", token: "tok-secreto", pollMs: 1500, ttl: 600, qrPng: "https://example.com/api/sync/qr/abcdefghijkm.png", qrUrl: "https://example.com/?s=abcdefghijkm"}}
    if phase = "waiting" then return {code: 200, data: {status: "waiting"}}
    if phase = "review" or phase = "review-decline"
        m.top.decision = "accept"
        if phase = "review-decline" then m.top.decision = "decline"
        return {code: 200, data: {status: "review", count: 2, lists: [{type: "m3u", name: "A", host: "example.com"}, {type: "xtream", name: "B", host: "example.com"}]}}
    end if
    if phase = "declined" then return {code: 200, data: {status: "declined"}}
    if phase = "ready" then return {code: 200, data: {status: "ready", lists: [{type: "m3u", name: "A", url: "https://example.com/a.m3u"}, {type: "xtream", name: "B", server: "http://example.com", username: "demo", password: "demo"}]}}
    if phase = "gone" then return {code: 404, data: {error: "not_found"}}
    if phase = "cancel" then m.top.cancel = true
    return {code: 0, data: invalid}
end function

sub check(ok as Boolean, label as String)
    if not ok
        m.fails = m.fails + 1
        print "FAIL " + label
    end if
end sub
