' Controle pelo celular: sessão em /api/remote/*, espera longa por teclas e estado do foco.
sub init()
    m.top.functionName = "runRemote"
end sub

function remoteBase() as String
    base = m.top.base
    if base = invalid or base = "" then base = "https://langatv.guilhermelanga11.workers.dev"
    return base
end function

sub runRemote()
    session = invalid
    since = 0
    fails = 0
    m.sentState = ""
    m.statePending = invalid
    m.decisionPending = invalid
    m.top.decision = ""
    while not remoteCancelled() and m.top.disconnect <> true
        if session = invalid
            session = remoteOpen()
            since = 0
            if session = invalid
                if not remoteSleep(5000) then exit while
            end if
        else
            reply = remoteRequest("GET", remoteBase() + "/api/remote/poll?id=" + session.id + "&since=" + since.ToStr(), session.token, "")
            if reply.code = 200 and Type(reply.data) = "roAssociativeArray"
                fails = 0
                data = reply.data
                if data.seq <> invalid then since = data.seq
                if data.ended = true
                    if m.top.phone = true
                        m.top.phone = false
                        m.top.ended = remoteReason(data.events)
                        return
                    end if
                    session = invalid
                else
                    keys = []
                    for each ev in remoteList(data.events)
                        if ev.t = "request"
                            m.top.decision = ""
                            m.top.request = true
                        else if ev.t = "connected"
                            m.top.phone = true
                        else if ev.t = "disconnected"
                            m.top.phone = false
                            if ev.reason = "phone_ended"
                                remoteRequest("DELETE", remoteBase() + "/api/remote/session?id=" + session.id, session.token, "")
                                session = invalid
                                exit for
                            end if
                        else if ev.t = "key" or ev.t = "text"
                            keys.Push(ev)
                        end if
                    end for
                    if keys.Count() > 0 then m.top.events = keys
                end if
            else if reply.code = 404
                if m.top.phone = true
                    m.top.phone = false
                    m.top.ended = "expired"
                    return
                end if
                session = invalid
            else if reply.code = 429
                if not remoteSleep(1000) then exit while
            else
                fails = fails + 1
                wait = 1000 * fails
                if wait > 8000 then wait = 8000
                if not remoteSleep(wait) then exit while
            end if
        end if
    end while
    if session <> invalid then remoteRequest("DELETE", remoteBase() + "/api/remote/session?id=" + session.id, session.token, "")
    if m.top.disconnect = true
        m.top.phone = false
        m.top.ended = "tv_ended"
    end if
end sub

function remoteList(value as Dynamic) as Object
    if Type(value) = "roArray" then return value
    return []
end function

function remoteReason(events as Dynamic) as String
    for each ev in remoteList(events)
        if Type(ev) = "roAssociativeArray" and ev.reason <> invalid then return ev.reason
    end for
    return "expired"
end function

function remoteOpen() as Object
    body = {}
    lan = m.top.lanIp
    if lan <> invalid and lan <> "" then body.lanIp = lan
    reply = remoteRequest("POST", remoteBase() + "/api/remote/session", "", FormatJson(body))
    data = reply.data
    if reply.code <> 201 or Type(data) <> "roAssociativeArray" or data.id = invalid or data.token = invalid
        m.top.error = "Não foi possível gerar o código. Verifique a internet."
        return invalid
    end if
    m.top.error = ""
    ttl = 600
    if data.ttl <> invalid then ttl = data.ttl
    m.top.session = {id: data.id, code: data.code, ttl: ttl}
    return {id: data.id, token: data.token}
end function

function remoteCancelled() as Boolean
    return m.top.cancel = true
end function

function remoteSleep(ms as Integer) as Boolean
    port = CreateObject("roMessagePort")
    clock = CreateObject("roTimespan")
    clock.Mark()
    while clock.TotalMilliseconds() < ms
        if remoteCancelled() or m.top.disconnect = true then return false
        Wait(100, port)
    end while
    return not remoteCancelled()
end function

' Envia Permitir ou Recusar sem esperar a espera longa terminar.
sub remoteFlushDecision(id as String, token as String)
    if m.decisionPending <> invalid
        msg = m.decisionPending.port.PeekMessage()
        if msg = invalid and m.decisionPending.clock.TotalMilliseconds() < 5000 then return
        m.decisionPending = invalid
    end if
    choice = m.top.decision
    if choice <> "allow" and choice <> "deny" then return
    m.top.decision = ""
    flag = "0"
    if choice = "allow" then flag = "1"
    transfer = remoteTransfer(remoteBase() + "/api/remote/decide?id=" + id + "&allow=" + flag, token)
    port = CreateObject("roMessagePort")
    transfer.SetMessagePort(port)
    transfer.SetRequest("POST")
    clock = CreateObject("roTimespan")
    clock.Mark()
    if transfer.AsyncPostFromString("") then m.decisionPending = {transfer: transfer, port: port, clock: clock}
end sub

' Envia o foco da TV ao celular sem bloquear a espera longa.
sub remoteFlushState(id as String, token as String)
    if m.statePending <> invalid
        msg = m.statePending.port.PeekMessage()
        if msg = invalid and m.statePending.clock.TotalMilliseconds() < 5000 then return
        m.statePending = invalid
    end if
    state = m.top.state
    if state = invalid or state = "" or state = m.sentState then return
    m.sentState = state
    transfer = remoteTransfer(remoteBase() + "/api/remote/state?id=" + id, token)
    port = CreateObject("roMessagePort")
    transfer.SetMessagePort(port)
    transfer.AddHeader("Content-Type", "application/json")
    transfer.SetRequest("POST")
    clock = CreateObject("roTimespan")
    clock.Mark()
    if transfer.AsyncPostFromString(state) then m.statePending = {transfer: transfer, port: port, clock: clock}
end sub

function remoteTransfer(url as String, token as String) as Object
    transfer = CreateObject("roUrlTransfer")
    transfer.SetCertificatesFile("common:/certs/ca-bundle.crt")
    transfer.InitClientCertificates()
    transfer.SetUrl(url)
    transfer.EnableFreshConnection(false)
    transfer.AddHeader("User-Agent", "LangaTV Roku")
    if token <> "" then transfer.AddHeader("Authorization", "Bearer " + token)
    transfer.RetainBodyOnError(true)
    return transfer
end function

function remoteRequest(method as String, url as String, token as String, body as String) as Object
    transfer = remoteTransfer(url, token)
    port = CreateObject("roMessagePort")
    transfer.SetMessagePort(port)
    if method = "GET"
        started = transfer.AsyncGetToString()
    else
        transfer.SetRequest(method)
        if body <> "" then transfer.AddHeader("Content-Type", "application/json")
        started = transfer.AsyncPostFromString(body)
    end if
    if not started then return {code: 0, data: invalid}
    clock = CreateObject("roTimespan")
    clock.Mark()
    limit = 30000
    if method = "DELETE" then limit = 3000
    id = ""
    if method = "GET" and Instr(1, url, "/poll?id=") > 0
        id = Mid(url, Instr(1, url, "?id=") + 4)
        cut = Instr(1, id, "&")
        if cut > 0 then id = Left(id, cut - 1)
    end if
    while clock.TotalMilliseconds() < limit
        if method <> "DELETE" and (remoteCancelled() or m.top.disconnect = true) then exit while
        if id <> ""
            remoteFlushDecision(id, token)
            remoteFlushState(id, token)
        end if
        msg = Wait(100, port)
        if msg <> invalid and Type(msg) = "roUrlEvent" then return {code: msg.GetResponseCode(), data: ParseJson(msg.GetString())}
    end while
    transfer.AsyncCancel()
    return {code: 0, data: invalid}
end function
