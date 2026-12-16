' Fluxo do controle pelo celular na Roku com servidor simulado (fixtures example.com).
sub Main()
    m.fails = 0
    session = {id: "abcdefghijkm", code: "654321", token: "tok-tv", ttl: 600}

    ' Pareia, recebe teclas e texto em lotes, sessão termina pelo celular.
    resetRemote([
        {code: 201, data: session},
        {code: 200, data: {seq: 3, events: [{seq: 1, t: "connected"}, {seq: 2, t: "key", k: "up"}, {seq: 3, t: "key", k: "ok"}]}},
        {code: 200, data: {seq: 4, events: [{seq: 4, t: "text", v: "abc"}]}},
        {code: 200, data: {seq: 5, ended: true, events: [{seq: 5, t: "disconnected", reason: "tv_ended"}]}}
    ])
    m.top.lanIp = "192.168.0.20"
    runRemote()
    check(m.top.session.code = "654321", "código publicado")
    check(m.top.session.token = invalid, "token fica dentro da tarefa")
    check(Instr(1, m.calls[0].body, "192.168.0.20") > 0, "envia o IP local")
    check(m.calls[1].url = "https://example.com/api/remote/poll?id=abcdefghijkm&since=0", "primeira espera")
    check(m.calls[2].url = "https://example.com/api/remote/poll?id=abcdefghijkm&since=3", "segue do último evento")
    check(m.calls[1].token = "tok-tv", "espera com token da TV")
    check(m.seen["2"] = "up,ok", "duas teclas numa resposta")
    check(m.seen["3"] = "abc", "texto recebido")
    check(m.top.ended = "tv_ended", "fim informado")
    check(m.top.phone = false, "celular desligado no fim")

    ' Código vence sem celular: gera outro; ao sair, apaga a sessão.
    resetRemote([
        {code: 201, data: session},
        {code: 200, data: {seq: 1, ended: true, events: [{seq: 1, t: "disconnected", reason: "expired"}]}},
        {code: 201, data: session},
        "cancel"
    ])
    runRemote()
    check(m.calls[2].method = "POST", "novo código após expirar")
    check(m.calls[m.calls.Count() - 1].method = "DELETE", "apaga ao cancelar")
    check(m.top.ended = "", "sem fim enquanto não pareado")

    ' TV desconecta o celular.
    resetRemote([
        {code: 201, data: session},
        {code: 200, data: {seq: 1, events: [{seq: 1, t: "connected"}]}},
        "disconnect"
    ])
    runRemote()
    check(m.calls[m.calls.Count() - 1].method = "DELETE", "DELETE ao desconectar")
    check(m.top.ended = "tv_ended" and m.top.phone = false, "desconectado pela TV")

    ' Celular encerra: TV apaga a sessão e mostra código novo.
    resetRemote([
        {code: 201, data: session},
        {code: 200, data: {seq: 1, events: [{seq: 1, t: "connected"}]}},
        {code: 200, data: {seq: 2, events: [{seq: 2, t: "disconnected", reason: "phone_ended"}]}},
        {code: 201, data: session},
        "cancel"
    ])
    runRemote()
    check(m.calls[3].method = "DELETE" and m.calls[4].method = "POST", "novo código após o celular sair")
    check(m.top.phone = false, "celular saiu")

    ' Celular pede para controlar: TV pergunta antes.
    resetRemote([
        {code: 201, data: session},
        {code: 200, data: {seq: 1, events: [{seq: 1, t: "request"}]}},
        "cancel"
    ])
    m.top.decision = "allow"
    runRemote()
    check(m.top.request = true, "pedido chega à tela")
    check(m.top.decision = "", "decisão antiga não vale para o novo pedido")
    check(m.top.phone = false, "sem controle antes de permitir")

    ' Sessão some com o celular conectado: fim por expiração.
    resetRemote([
        {code: 201, data: session},
        {code: 200, data: {seq: 1, events: [{seq: 1, t: "connected"}]}},
        {code: 404, data: {error: "not_found"}}
    ])
    runRemote()
    check(m.top.ended = "expired" and m.top.phone = false, "404 com celular encerra")
    check(m.calls.Count() = 3, "não recria nem apaga após 404")

    ' Rede caída ao criar.
    resetRemote([{code: 0}, "cancel"])
    runRemote()
    check(m.top.error <> "", "mostra erro de rede")

    ' Mapeamento de teclas.
    check(remoteRokuKey("ok") = "OK" and remoteRokuKey("enter") = "OK", "ok e enter")
    check(remoteRokuKey("rev") = "rewind" and remoteRokuKey("fwd") = "fastforward" and remoteRokuKey("info") = "options", "teclas de mídia")
    check(remoteRokuKey("rm") = "" and remoteRokuKey(invalid) = "", "tecla desconhecida")

    ' Navegação nas listas nativas.
    grid = fakeNode("MarkupGrid", 7, 5)
    check(remoteNativeKey(grid, "right") and grid.jumpToItem = 6, "grade: direita")
    grid.itemFocused = 4
    check(not remoteNativeKey(grid, "right"), "grade: borda vai para o onKeyEvent")
    check(remoteNativeKey(grid, "left") and grid.jumpToItem = 3, "grade: esquerda dentro da linha")
    grid.itemFocused = 0
    check(not remoteNativeKey(grid, "left"), "grade: coluna 0 vai para o menu")
    check(remoteNativeKey(grid, "down") and grid.jumpToItem = 5, "grade: baixo")
    grid.itemFocused = 3
    check(remoteNativeKey(grid, "down") and grid.jumpToItem = 6, "grade: baixo na última linha curta")
    check(remoteNativeKey(grid, "OK") and grid.itemSelected = 3, "grade: OK seleciona")
    list = fakeNode("MarkupList", 13, 1)
    list.itemFocused = 12
    check(not remoteNativeKey(list, "down"), "menu: fim vai para o onKeyEvent")
    check(remoteNativeKey(list, "up") and list.jumpToItem = 11, "menu: sobe")
    rows = fakeRows([3, 1])
    check(remoteNativeKey(rows, "right") and rows.jumpToRowItem[1] = 2, "fileira: direita")
    rows.rowItemFocused = [0, 2]
    check(not remoteNativeKey(rows, "right"), "fileira: fim da linha")
    check(remoteNativeKey(rows, "down") and rows.jumpToRowItem[0] = 1 and rows.jumpToRowItem[1] = 0, "fileira: desce para linha curta")
    check(not remoteNativeKey(rows, "up"), "fileira: topo vai para o onKeyEvent")
    check(remoteNativeKey(rows, "OK") and rows.rowItemSelected[1] = 2, "fileira: OK")
    check(not remoteNativeKey(fakeNode("Video", 0, 1), "OK"), "player fica com o onKeyEvent")

    if m.fails = 0 then print "ROKU_REMOTE_FLOW_OK" else print "ROKU_REMOTE_FLOW_FAIL " + m.fails.ToStr()
end sub

sub resetRemote(plan as Object)
    m.plan = plan
    m.calls = []
    m.seen = {}
    m.top = {base: "https://example.com", lanIp: "", session: invalid, events: invalid, phone: false, request: false, decision: "", state: "", error: "", ended: "", disconnect: false, cancel: false}
end sub

function remoteRequest(method as String, url as String, token as String, body as String) as Object
    if m.top.events <> invalid
        parts = []
        for each ev in m.top.events
            if ev.t = "key" then parts.Push(ev.k) else parts.Push(ev.v)
        end for
        m.seen[m.calls.Count().ToStr()] = parts.Join(",")
        m.top.events = invalid
    end if
    m.calls.Push({method: method, url: url, token: token, body: body})
    if method = "DELETE" then return {code: 200, data: {ok: true}}
    if m.plan.Count() = 0 then m.plan.Push("cancel")
    reply = m.plan.Shift()
    if Type(reply) = "roString" or Type(reply) = "String"
        if reply = "cancel" then m.top.cancel = true
        if reply = "disconnect" then m.top.disconnect = true
        return {code: 0, data: invalid}
    end if
    return reply
end function

function fakeNode(kind as String, total as Integer, cols as Integer) as Object
    return {kind: kind, numColumns: cols, itemFocused: 5, jumpToItem: -1, itemSelected: -1, content: {n: total, GetChildCount: function() as Integer
        return m.n
    end function}, subtype: function() as String
        return m.kind
    end function}
end function

function fakeRows(sizes as Object) as Object
    rows = []
    for each n in sizes
        rows.Push({n: n, GetChildCount: function() as Integer
            return m.n
        end function})
    end for
    return {rowItemFocused: [0, 1], jumpToRowItem: invalid, rowItemSelected: invalid, content: {rows: rows, GetChildCount: function() as Integer
        return m.rows.Count()
    end function, GetChild: function(i as Integer) as Object
        return m.rows[i]
    end function}, subtype: function() as String
        return "RowList"
    end function}
end function

sub check(ok as Boolean, label as String)
    if not ok
        m.fails = m.fails + 1
        print "FALHOU: " + label
    end if
end sub
