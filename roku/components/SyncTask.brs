' Sessão de sincronização com o celular: cria, consulta e cancela em /api/sync/*.
sub init()
    m.top.functionName = "runSync"
end sub

function syncBase() as String
    base = m.top.base
    if base = invalid or base = "" then base = "https://langatv.guilhermelanga11.workers.dev"
    return base
end function

sub runSync()
    session = invalid
    clock = CreateObject("roTimespan")
    m.top.decision = ""
    resume = m.top.resume
    if Type(resume) = "roAssociativeArray" and resume.id <> invalid and resume.token <> invalid and resume.leftMs <> invalid
        if resume.leftMs > 5000
            session = {id: resume.id, token: resume.token, pollMs: 3000, ttlMs: resume.leftMs}
            clock.Mark()
        end if
    end if
    while not syncCancelled()
        if session = invalid
            session = syncOpen()
            if session = invalid
                if not syncSleep(5000) then exit while
            else
                clock.Mark()
            end if
        else
            if not syncSleep(session.pollMs) then exit while
            if clock.TotalMilliseconds() >= session.ttlMs
                session = invalid
            else
                reply = syncRequest("GET", syncBase() + "/api/sync/poll?id=" + session.id, session.token)
                if reply.code = 200 and Type(reply.data) = "roAssociativeArray"
                    if reply.data.status = "review"
                        outcome = syncReview(session, reply.data, clock)
                        if outcome = "ready" then return
                        if outcome = "cancel" then exit while
                        session = invalid
                    end if
                else if reply.code = 404
                    session = invalid
                else if reply.code = 429
                    if not syncSleep(session.pollMs) then exit while
                end if
            end if
        end if
    end while
end sub

' A TV mostra quem enviou e espera Aceitar ou Recusar antes de importar.
function syncReview(session as Object, data as Object, clock as Object) as String
    summary = []
    if Type(data.lists) = "roArray" then summary = data.lists
    count = summary.Count()
    if data.count <> invalid then count = data.count
    m.top.review = {id: session.id, count: count, lists: summary}
    choice = ""
    while choice = ""
        if syncCancelled()
            m.top.review = {}
            return "cancel"
        end if
        if clock.TotalMilliseconds() >= session.ttlMs
            m.top.review = {}
            return "expired"
        end if
        if m.top.decision = "accept" or m.top.decision = "decline"
            choice = m.top.decision
        else
            Wait(250, CreateObject("roMessagePort"))
        end if
    end while
    m.top.decision = ""
    flag = "0"
    if choice = "accept" then flag = "1"
    reply = syncRequest("POST", syncBase() + "/api/sync/decide?id=" + session.id + "&accept=" + flag, session.token)
    m.top.review = {}
    if choice = "accept" and reply.code = 200 and Type(reply.data) = "roAssociativeArray" and Type(reply.data.lists) = "roArray"
        m.top.lists = reply.data.lists
        return "ready"
    end if
    return "declined"
end function

function syncOpen() as Object
    reply = syncRequest("POST", syncBase() + "/api/sync/session", "")
    data = reply.data
    if reply.code <> 201 or Type(data) <> "roAssociativeArray" or data.id = invalid or data.token = invalid
        m.top.error = "Não foi possível gerar o código. Verifique a internet."
        return invalid
    end if
    pollMs = 3000
    if data.pollMs <> invalid and data.pollMs >= 1500 then pollMs = data.pollMs
    ttlMs = 600000
    if data.ttl <> invalid then ttlMs = data.ttl * 1000
    m.top.error = ""
    m.top.session = {id: data.id, code: data.code, token: data.token, qrPng: data.qrPng, qrUrl: data.qrUrl, ttl: Int(ttlMs / 1000)}
    return {id: data.id, token: data.token, pollMs: pollMs, ttlMs: ttlMs}
end function

function syncCancelled() as Boolean
    return m.top.cancel = true
end function

' Espera em passos de 250 ms; falso se cancelado.
function syncSleep(ms as Integer) as Boolean
    port = CreateObject("roMessagePort")
    clock = CreateObject("roTimespan")
    clock.Mark()
    while clock.TotalMilliseconds() < ms
        if syncCancelled() then return false
        Wait(250, port)
    end while
    return not syncCancelled()
end function

function syncRequest(method as String, url as String, token as String) as Object
    transfer = CreateObject("roUrlTransfer")
    port = CreateObject("roMessagePort")
    transfer.SetMessagePort(port)
    transfer.SetCertificatesFile("common:/certs/ca-bundle.crt")
    transfer.InitClientCertificates()
    transfer.SetUrl(url)
    transfer.EnableFreshConnection(false)
    transfer.AddHeader("User-Agent", "LangaTV Roku")
    if token <> "" then transfer.AddHeader("Authorization", "Bearer " + token)
    transfer.RetainBodyOnError(true)
    if method = "GET"
        started = transfer.AsyncGetToString()
    else
        transfer.SetRequest(method)
        started = transfer.AsyncPostFromString("")
    end if
    if not started then return {code: 0, data: invalid}
    clock = CreateObject("roTimespan")
    clock.Mark()
    limit = 15000
    if method = "DELETE" then limit = 3000
    while clock.TotalMilliseconds() < limit
        if syncCancelled() and method <> "DELETE" then exit while
        msg = Wait(250, port)
        if msg <> invalid and Type(msg) = "roUrlEvent" then return {code: msg.GetResponseCode(), data: ParseJson(msg.GetString())}
    end while
    transfer.AsyncCancel()
    return {code: 0, data: invalid}
end function
