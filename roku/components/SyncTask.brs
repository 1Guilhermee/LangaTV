' Sessão de sincronização com o celular: cria, consulta e cancela em /api/sync/*.
sub init()
    m.top.functionName = "runSync"
end sub

function syncBase() as String
    base = m.top.base
    if base = invalid or base = "" then base = "https://langatv.guilhermelanga11.workers.dev"
    return base
end function

sub syncInitPort()
    m.syncPort = CreateObject("roMessagePort")
    m.syncCancel = false
    m.syncDecision = ""
    m.syncIsNode = (Type(m.top) = "roSGNode")
    if m.syncIsNode
        m.syncCancel = (m.top.cancel = true)
        m.syncDecision = m.top.decision
        m.top.ObserveField("cancel", m.syncPort)
        m.top.ObserveField("decision", m.syncPort)
    end if
end sub

sub syncHandleEvent(msg as Dynamic)
    if msg = invalid or Type(msg) <> "roSGNodeEvent" then return
    field = msg.GetField()
    if field = "cancel"
        m.syncCancel = (msg.GetData() = true)
    else if field = "decision"
        m.syncDecision = msg.GetData()
    end if
end sub

sub syncDrainEvents()
    if m.syncPort = invalid then return
    while true
        msg = m.syncPort.GetMessage()
        if msg = invalid then exit while
        syncHandleEvent(msg)
    end while
end sub

sub runSync()
    syncInitPort()
    session = invalid
    clock = CreateObject("roTimespan")
    m.top.decision = ""
    m.syncDecision = ""
    resume = m.top.resume
    m.qrPath = ""
    if Type(resume) = "roAssociativeArray" and resume.id <> invalid and resume.token <> invalid and resume.leftMs <> invalid
        if resume.leftMs > 5000
            session = {id: resume.id, token: resume.token, pollMs: 3000, ttlMs: resume.leftMs}
            clock.Mark()
            if m.syncIsNode = true and resume.qrPng <> invalid and resume.qrPng <> ""
                qrFile = syncDownloadQr(resume.id, resume.qrPng)
                if qrFile <> ""
                    m.top.session = {id: resume.id, code: resume.code, token: resume.token, qrPng: resume.qrPng, qrFile: qrFile, qrUrl: resume.qrUrl, ttl: Int(resume.leftMs / 1000)}
                end if
            end if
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
    syncCleanupQr()
end sub

sub syncCleanupQr()
    if m.qrPath <> invalid and m.qrPath <> ""
        DeleteFile(m.qrPath)
        m.qrPath = ""
    end if
end sub

function syncSafeQrPath(id as String) as String
    if id <> ""
        re = CreateObject("roRegex", "^[A-Za-z0-9]+$", "")
        if re.IsMatch(id) then return "tmp:/sync-qr-" + id + ".png"
    end if
    return "tmp:/sync-qr.png"
end function

' A TV mostra quem enviou e espera Aceitar ou Recusar antes de importar.
function syncReview(session as Object, data as Object, clock as Object) as String
    summary = []
    if Type(data.lists) = "roArray" then summary = data.lists
    count = summary.Count()
    if data.count <> invalid then count = data.count
    m.syncDecision = ""
    m.top.review = {id: session.id, count: count, lists: summary}
    choice = ""
    while choice = ""
        if syncCancelled()
            m.top.review = {}
            return "cancel"
        end if
        left = session.ttlMs - clock.TotalMilliseconds()
        if left <= 0
            m.top.review = {}
            return "expired"
        end if
        decision = syncCurrentDecision()
        if decision = "accept" or decision = "decline"
            choice = decision
        else
            stepMs = left
            if not m.syncIsNode and stepMs > 250 then stepMs = 250
            if stepMs > 2000 then stepMs = 2000
            msg = Wait(stepMs, m.syncPort)
            syncHandleEvent(msg)
        end if
    end while
    m.syncDecision = ""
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

function syncCurrentDecision() as String
    if m.syncIsNode = true
        syncDrainEvents()
        if m.syncDecision <> invalid then return m.syncDecision
        return ""
    end if
    if m.top.decision <> invalid then return m.top.decision
    return ""
end function

function syncDownloadQr(id as String, url as Dynamic) as String
    if not m.syncIsNode then return ""
    if url = invalid or url = "" then return ""
    syncCleanupQr()
    path = syncSafeQrPath(id)
    DeleteFile(path)
    transfer = CreateObject("roUrlTransfer")
    transfer.SetMessagePort(m.syncPort)
    transfer.SetCertificatesFile("common:/certs/ca-bundle.crt")
    transfer.InitClientCertificates()
    transfer.SetUrl(url)
    transfer.EnableFreshConnection(false)
    transfer.AddHeader("User-Agent", "LangaTV Roku")
    if not transfer.AsyncGetToFile(path) then return ""
    clock = CreateObject("roTimespan")
    clock.Mark()
    while clock.TotalMilliseconds() < 8000
        if syncCancelled() then exit while
        left = 8000 - clock.TotalMilliseconds()
        if left <= 0 then exit while
        msg = Wait(left, m.syncPort)
        if msg <> invalid
            if Type(msg) = "roUrlEvent"
                if msg.GetSourceIdentity() = transfer.GetIdentity()
                    if msg.GetResponseCode() = 200
                        m.qrPath = path
                        return path
                    end if
                    DeleteFile(path)
                    return ""
                end if
            else
                syncHandleEvent(msg)
            end if
        end if
    end while
    transfer.AsyncCancel()
    DeleteFile(path)
    return ""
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
    published = {id: data.id, code: data.code, token: data.token, qrPng: data.qrPng, qrFile: "", qrUrl: data.qrUrl, ttl: Int(ttlMs / 1000)}
    m.top.session = published
    qrFile = syncDownloadQr(data.id, data.qrPng)
    if qrFile <> ""
        published = {id: data.id, code: data.code, token: data.token, qrPng: data.qrPng, qrFile: qrFile, qrUrl: data.qrUrl, ttl: Int(ttlMs / 1000)}
        m.top.session = published
    end if
    return {id: data.id, token: data.token, pollMs: pollMs, ttlMs: ttlMs}
end function

function syncCancelled() as Boolean
    if m.syncIsNode = true
        syncDrainEvents()
        return m.syncCancel = true
    end if
    return m.top.cancel = true
end function

' Espera em porta observada; falso se cancelado.
function syncSleep(ms as Integer) as Boolean
    if m.syncPort = invalid then m.syncPort = CreateObject("roMessagePort")
    clock = CreateObject("roTimespan")
    clock.Mark()
    while clock.TotalMilliseconds() < ms
        if syncCancelled() then return false
        left = ms - clock.TotalMilliseconds()
        if left <= 0 then exit while
        if not m.syncIsNode and left > 250 then left = 250
        msg = Wait(left, m.syncPort)
        syncHandleEvent(msg)
    end while
    return not syncCancelled()
end function

function syncRequest(method as String, url as String, token as String) as Object
    if m.syncPort = invalid then m.syncPort = CreateObject("roMessagePort")
    transfer = CreateObject("roUrlTransfer")
    transfer.SetMessagePort(m.syncPort)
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
        left = limit - clock.TotalMilliseconds()
        if left <= 0 then exit while
        if not m.syncIsNode and left > 250 then left = 250
        msg = Wait(left, m.syncPort)
        if msg <> invalid
            if Type(msg) = "roUrlEvent"
                if msg.GetSourceIdentity() = transfer.GetIdentity() then return {code: msg.GetResponseCode(), data: ParseJson(msg.GetString())}
            else
                syncHandleEvent(msg)
            end if
        end if
    end while
    transfer.AsyncCancel()
    return {code: 0, data: invalid}
end function
