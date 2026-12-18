' Controle pelo celular: sessão em /api/remote/*, espera longa por teclas e estado do foco.
sub init()
    m.top.functionName = "runRemote"
end sub

function remoteBase() as String
    base = m.top.base
    if base = invalid or base = "" then base = "https://langatv.guilhermelanga11.workers.dev"
    return base
end function

sub remoteInitPort()
    m.remotePort = CreateObject("roMessagePort")
    m.remoteCancel = false
    m.remoteDisconnect = false
    m.remoteDecision = ""
    m.remoteState = ""
    m.remotePhone = false
    m.remoteIsNode = (Type(m.top) = "roSGNode")
    if m.remoteIsNode
        m.remoteCancel = (m.top.cancel = true)
        m.remoteDisconnect = (m.top.disconnect = true)
        if m.top.decision <> invalid then m.remoteDecision = m.top.decision
        if m.top.state <> invalid then m.remoteState = m.top.state
        m.remotePhone = (m.top.phone = true)
        m.top.ObserveField("cancel", m.remotePort)
        m.top.ObserveField("disconnect", m.remotePort)
        m.top.ObserveField("decision", m.remotePort)
        m.top.ObserveField("state", m.remotePort)
    end if
end sub

sub remoteHandleEvent(msg as Dynamic)
    if msg = invalid or Type(msg) <> "roSGNodeEvent" then return
    field = msg.GetField()
    if field = "cancel"
        m.remoteCancel = (msg.GetData() = true)
    else if field = "disconnect"
        m.remoteDisconnect = (msg.GetData() = true)
    else if field = "decision"
        val = msg.GetData()
        if val = invalid then val = ""
        m.remoteDecision = val
    else if field = "state"
        val = msg.GetData()
        if val = invalid then val = ""
        m.remoteState = val
    end if
end sub

sub remoteDrainEvents()
    if m.remotePort = invalid then return
    while true
        msg = m.remotePort.GetMessage()
        if msg = invalid then exit while
        remoteHandleEvent(msg)
    end while
end sub

function remoteDisconnecting() as Boolean
    if m.remoteIsNode = true
        remoteDrainEvents()
        return m.remoteDisconnect = true
    end if
    return m.top.disconnect = true
end function

sub runRemote()
    remoteInitPort()
    session = invalid
    since = 0
    fails = 0
    m.sentState = ""
    m.statePending = invalid
    m.decisionPending = invalid
    m.remoteDecision = ""
    m.top.decision = ""
    while not remoteCancelled() and not remoteDisconnecting()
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
                    if m.remotePhone = true or (not m.remoteIsNode and m.top.phone = true)
                        m.remotePhone = false
                        m.top.phone = false
                        m.top.ended = remoteReason(data.events)
                        return
                    end if
                    session = invalid
                else
                    keys = []
                    for each ev in remoteList(data.events)
                        if ev.t = "request"
                            m.remoteDecision = ""
                            m.top.decision = ""
                            m.top.request = true
                        else if ev.t = "connected"
                            m.remotePhone = true
                            m.top.phone = true
                        else if ev.t = "disconnected"
                            m.remotePhone = false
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
                if m.remotePhone = true or (not m.remoteIsNode and m.top.phone = true)
                    m.remotePhone = false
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
    if remoteDisconnecting()
        m.remotePhone = false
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
    payload = {}
    if m.top.lanIp <> invalid and m.top.lanIp <> "" then payload.lanIp = m.top.lanIp
    reply = remoteRequest("POST", remoteBase() + "/api/remote/session", "", FormatJson(payload))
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
    if m.remoteIsNode = true
        remoteDrainEvents()
        return m.remoteCancel = true
    end if
    return m.top.cancel = true
end function

function remoteSleep(ms as Integer) as Boolean
    if m.remotePort = invalid then m.remotePort = CreateObject("roMessagePort")
    clock = CreateObject("roTimespan")
    clock.Mark()
    while clock.TotalMilliseconds() < ms
        if remoteCancelled() or remoteDisconnecting() then return false
        left = ms - clock.TotalMilliseconds()
        if left <= 0 then exit while
        if not m.remoteIsNode and left > 100 then left = 100
        msg = Wait(left, m.remotePort)
        remoteHandleEvent(msg)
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
    if m.remoteIsNode = true
        choice = m.remoteDecision
    else
        choice = m.top.decision
    end if
    if choice <> "allow" and choice <> "deny" then return
    m.remoteDecision = ""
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
    if m.remoteIsNode = true
        state = m.remoteState
    else
        state = m.top.state
    end if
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
    if m.remotePort = invalid then m.remotePort = CreateObject("roMessagePort")
    transfer = remoteTransfer(url, token)
    transfer.SetMessagePort(m.remotePort)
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
        if method <> "DELETE" and (remoteCancelled() or remoteDisconnecting()) then exit while
        if id <> ""
            remoteFlushDecision(id, token)
            remoteFlushState(id, token)
        end if
        left = limit - clock.TotalMilliseconds()
        if left <= 0 then exit while
        if not m.remoteIsNode and left > 100 then left = 100
        hasPending = (m.statePending <> invalid or m.decisionPending <> invalid)
        if m.remoteIsNode = true and id <> ""
            if (m.remoteState <> "" and m.remoteState <> m.sentState) or m.remoteDecision <> "" then hasPending = true
        end if
        if hasPending and left > 200 then left = 200
        msg = Wait(left, m.remotePort)
        if msg <> invalid
            if Type(msg) = "roUrlEvent"
                if msg.GetSourceIdentity() = transfer.GetIdentity() then return {code: msg.GetResponseCode(), data: ParseJson(msg.GetString())}
            else
                remoteHandleEvent(msg)
            end if
        end if
    end while
    transfer.AsyncCancel()
    return {code: 0, data: invalid}
end function
