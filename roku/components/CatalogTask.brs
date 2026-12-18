sub init()
    m.top.functionName = "loadCatalog"
end sub

function requestText(url as String) as String
    transfer = CreateObject("roUrlTransfer")
    port = CreateObject("roMessagePort")
    transfer.SetMessagePort(port)
    transfer.SetCertificatesFile("common:/certs/ca-bundle.crt")
    transfer.InitClientCertificates()
    transfer.SetUrl(url)
    transfer.AddHeader("User-Agent", "LangaTV/1.1 Roku")
    if not transfer.AsyncGetToString() then return ""
    msg = waitTransfer(port, transfer, 30000)
    if msg <> invalid
        if msg.GetResponseCode() = 200 then return msg.GetString()
    end if
    return ""
end function

' Baixa direto para arquivo; devolve "" ou a mensagem de erro.
function downloadFile(url as String, path as String) as String
    failure = "Não foi possível baixar a lista M3U. Os dados anteriores foram mantidos."
    for each method in ["head", "get"]
        transfer = CreateObject("roUrlTransfer")
        port = CreateObject("roMessagePort")
        transfer.SetMessagePort(port)
        transfer.SetCertificatesFile("common:/certs/ca-bundle.crt")
        transfer.InitClientCertificates()
        transfer.SetUrl(url)
        transfer.AddHeader("User-Agent", "LangaTV/1.1 Roku")
        if method = "head"
            ' Servidores sem HEAD seguem para o download; o teto também vale na leitura.
            if transfer.AsyncHead()
                msg = waitTransfer(port, transfer, 15000)
                if msg <> invalid and msg.GetResponseCode() = 200
                    length = msg.GetResponseHeaders()["content-length"]
                    if length <> invalid and Val(length) > m3uByteCap() then return m3uTooBig()
                end if
            end if
            if taskCancelled() then return cancelledMessage()
        else
            DeleteFile(path)
            if not transfer.AsyncGetToFile(path) then return failure
            msg = waitTransfer(port, transfer, 180000)
            if msg = invalid or msg.GetResponseCode() <> 200
                DeleteFile(path)
                if taskCancelled() then return cancelledMessage()
                return failure
            end if
        end if
    end for
    return ""
end function

function rows(text as String) as Object
    result = []
    for each raw in text.Tokenize(Chr(10))
        row = raw.Replace(Chr(13), "")
        if row.Trim() <> "" and (Left(row, 1) <> "#" or Left(row, 2) = "#" + Chr(9)) then result.Push(row)
    end for
    return result
end function

function fields(text as String, delimiter as String) as Object
    ' Split preserves the empty year field; Tokenize would drop it.
    return text.Split(delimiter)
end function

function safeGet(a as Object, n as Integer, fallback as String) as String
    if a.Count() > n then return a[n]
    return fallback
end function

function sourceUrl(value as String, bases as Object) as String
    if Left(value, 7) = "http://" or Left(value, 8) = "https://" then return value
    at = Instr(1, value, ":")
    if at < 2 then return ""
    key = Left(value, at - 1)
    if not bases.DoesExist(key) then return ""
    rest = Mid(value, at + 1)
    if Instr(1, rest, ".") = 0 then rest = rest + ".mp4"
    return bases[key] + rest
end function

function parseVariants(columns as Object, bases as Object) as Object
    result = []
    for each col in columns
        at = Instr(1, col, "=")
        if at > 0
            version = Left(col, at - 1)
            if version = "dub" or version = "leg"
                for each raw in fields(Mid(col, at + 1), ",")
                    url = sourceUrl(raw.Trim(), bases)
                    if url <> ""
                        name = "Dublado"
                        if version = "leg" then name = "Legendado"
                        result.Push({url: url, name: name})
                    end if
                end for
            end if
        end if
    end for
    return result
end function

sub catalogInitPort()
    m.catPort = CreateObject("roMessagePort")
    m.catCancel = false
    m.catIsNode = (Type(m.top) = "roSGNode")
    if m.catIsNode
        m.catCancel = (m.top.cancel = true)
        m.top.ObserveField("cancel", m.catPort)
    end if
end sub

sub catalogHandleEvent(msg as Dynamic)
    if msg = invalid or Type(msg) <> "roSGNodeEvent" then return
    if msg.GetField() = "cancel" then m.catCancel = (msg.GetData() = true)
end sub

sub catalogDrainEvents()
    if m.catPort = invalid then return
    while true
        msg = m.catPort.GetMessage()
        if msg = invalid then exit while
        catalogHandleEvent(msg)
    end while
end sub

sub loadCatalog()
    catalogInitPort()
    req = m.top.request
    result = {items: [], error: "", view: req.view, refreshPage: req.refreshPage, requestId: req.requestId}
    registry = CreateObject("roRegistrySection", "LangaTV")
    config = ParseJson(registry.Read("sourceUrls"))
    if config = invalid then config = {channels: "", movies: ""}
    if req.view = "import"
        m.storedCache = invalid
        m.requestCache = invalid
        if req.config <> invalid then config = req.config
        only = ""
        if req.only <> invalid then only = req.only
        report = importSources(config, readSourceLists(registry), only)
        result.error = report.error
        result.notice = report.notice
        if req.config <> invalid and report.urlOk
            registry.Write("sourceUrls", FormatJson(config))
            registry.Flush()
        end if
        filterResult(result, req, "")
        m.top.result = result
        return
    end if
    if req.view = "search" and req.scope <> invalid
        scopedSearchCatalog(req, result, config)
        m.top.result = result
        return
    end if
    if req.refreshPage <> invalid or req.fresh = true then m.requestCache = invalid
    cacheKey = catalogCacheKey(req, config)
    if cacheKey <> "" and req.fresh <> true and m.requestCache <> invalid and m.requestCache.key = cacheKey
        result.items = m.requestCache.items
        paginateResult(result, req, m.requestCache.groups)
        m.top.result = result
        return
    end if
    if req.view = "search" or req.view = "category"
        searchCatalog(req, result)
        filterResult(result, req, cacheKey)
        m.top.result = result
        return
    end if
    if req.view = "filter"
        if Type(req.items) = "roArray" then result.items = req.items
        filterResult(result, req, "")
        m.top.result = result
        return
    end if
    if req.view = "episodes" and req.item <> invalid and req.item.xtream <> invalid
        list = findSourceList(readSourceLists(registry), req.item.xtream.list)
        if list <> invalid
            info = ParseJson(requestText(xtreamApiUrl(list, "get_series_info", "&series_id=" + urlEncode(req.item.xtream.series))))
            result.items = xtreamEpisodes(list, info, req.item)
        end if
        if result.items.Count() = 0
            result.error = "Não foi possível abrir os episódios."
        else
            result.allItems = result.items
        end if
        filterResult(result, req, cacheKey)
        m.top.result = result
        return
    end if
    base = config.movies
    channelsBase = config.channels
    if base <> "" and Right(base, 1) <> "/" then base = base + "/"
    if channelsBase <> "" and Right(channelsBase, 1) <> "/" then channelsBase = channelsBase + "/"
    ' Itens de M3U e Xtream entram nas mesmas telas da URL.
    if req.view = "live" or req.view = "radio" or req.view = "letters" or (req.view = "titles" and req.letter = "*")
        kind = req.view
        if req.view = "letters" or req.view = "titles" then kind = req.kind
        extra = storedListItems(kind)
        if req.view = "titles" or (req.view = "letters" and base = "")
            result.items = extra
            filterResult(result, req, cacheKey)
            m.top.result = result
            return
        end if
        if req.view = "letters" and extra.Count() > 0 then result.items.Push({name: "Minhas listas · " + extra.Count().ToStr(), type: "letter", letter: "*", kind: req.kind})
        if (req.view = "live" or req.view = "radio") and channelsBase = ""
            result.items = extra
            filterResult(result, req, cacheKey)
            m.top.result = result
            return
        end if
    end if
    if req.view <> "live" and req.view <> "radio" and req.view <> "filter" and base = "" then
        filterResult(result, req, cacheKey)
        m.top.result = result
        return
    end if
    if req.view = "live" or req.view = "radio"
        remote = []
        if req.view = "live"
            text = requestText(channelsBase + "catalogo.txt")
            if text <> ""
                remote = parseChannels(text)
                extras = requestText(channelsBase + "canais.txt")
                mergeExtras(remote, extras)
            end if
        else
            text = requestText(channelsBase + "radios.txt")
            if text <> "" then remote = parseRadios(text)
        end if
        for each item in extra
            remote.Push(item)
        end for
        if remote.Count() > 0
            result.items = remote
            filterResult(result, req, cacheKey)
            m.top.result = result
            return
        end if
        result.fromSeed = true
        seed = ParseJson(ReadAsciiFile("pkg:/data/channels.json"))
        if seed <> invalid
            for each item in seed
                if item.type = req.view then result.items.Push(item)
            end for
        end if
    else if req.view = "letters" or req.view = "titles" or req.view = "episodes" or req.view = "resolve"
        text = requestText(base + "indice.txt")
        if text = ""
            result.error = "Não foi possível baixar o índice. Confira sua conexão."
            filterResult(result, req, cacheKey)
            m.top.result = result
            return
        end if
        bases = {}
        for each row in rows(text)
            if Left(row, 5) = "base:"
                parts = row.Mid(5).Trim().Tokenize(" ")
                if parts.Count() > 1 then bases[parts[0]] = parts[1]
            else if req.view = "letters"
                cols = fields(row, Chr(9))
                if cols.Count() >= 3
                    count = Val(cols[1])
                    if req.kind = "series" then count = Val(cols[2])
                    if count > 0 then result.items.Push({name: cols[0] + " · " + count.ToStr(), type: "letter", letter: cols[0], kind: req.kind})
                end if
            end if
        end for
        if req.view = "resolve"
            selected = req.item
            if selected.type = "live" or selected.type = "radio"
                channels = parseChannels(requestText(channelsBase + "catalogo.txt"))
                if selected.type = "radio" then channels = parseRadios(requestText(channelsBase + "radios.txt"))
                for each channel in channels
                    if channel.id = selected.id then result.playItem = channel
                end for
            else if selected <> invalid and selected.letter <> invalid and selected.letter <> ""
                encoded = selected.letter
                if encoded = "#" then encoded = "%23"
                text = requestText(base + "filmes-" + encoded + ".txt")
                for each row in rows(text)
                    cols = fields(row, Chr(9))
                    if cols.Count() > 1 and cols[0] = selected.name
                        cols.Shift()
                        selected.sources = parseVariants(cols, bases)
                        result.playItem = selected
                        exit for
                    end if
                end for
            end if
            filterResult(result, req, cacheKey)
            m.top.result = result
            return
        end if
        if req.view = "titles"
            prefix = "filmes-"
            if req.kind = "series" then prefix = "series-"
            letter = req.letter
            encoded = letter
            if letter = "#" then encoded = "%23"
            text = requestText(base + prefix + encoded + ".txt")
            if text = "" then result.error = "Não foi possível abrir esta letra."
            for each row in rows(text)
                cols = fields(row, Chr(9))
                if req.kind = "series" and cols.Count() >= 4
                    result.items.Push({id: "s:" + cols[0] + ":" + cols[1], name: cols[0], year: cols[1], type: "series", letter: letter, chunk: cols[2]})
                else if req.kind = "movie" and cols.Count() >= 2
                    title = cols.Shift()
                    sources = parseVariants(cols, bases)
                    if sources.Count() > 0 then result.items.Push({id: "f:" + title, name: title, type: "movie", sources: sources})
                end if
            end for
        else if req.view = "episodes"
            series = req.item
            text = ""
            if series <> invalid and series.extra <> invalid and series.extra <> ""
                text = requestText(base + "redeflix/links-" + series.extra + ".txt")
            else if series <> invalid and series.letter <> invalid and series.letter <> "" and series.chunk <> invalid and series.chunk <> ""
                encoded = series.letter
                if encoded = "#" then encoded = "%23"
                text = requestText(base + "series-" + encoded + "-" + series.chunk + ".txt")
            end if
            if text = "" then result.error = "Não foi possível abrir os episódios."
            seriesYear = ""
            if series <> invalid and series.year <> invalid then seriesYear = series.year.ToStr()
            active = false
            episodes = {}
            for each row in rows(text)
                cols = fields(row, Chr(9))
                if Left(row, 1) = "@"
                    active = series <> invalid and Mid(cols[0], 2) = series.name and safeGet(cols, 1, "") = seriesYear
                else if active and cols.Count() >= 4
                    key = cols[0] + ":" + cols[1]
                    if not episodes.DoesExist(key)
                        item = {id: series.id + ":" + key, name: "T" + cols[0] + " · E" + cols[1], type: "movie", season: Val(cols[0]), episode: Val(cols[1]), group: "Temporada " + cols[0], sources: []}
                        if series.logo <> invalid then item.logo = series.logo
                        if series.group <> invalid then item.genre = series.group
                        if series.logo <> invalid then item.seriesImage = series.logo
                        item.seriesName = series.name
                        item.episodeTitle = ""
                        if cols.Count() > 4 and cols[4] <> ""
                            item.name = item.name + " · " + cols[4]
                            item.episodeTitle = cols[4]
                        end if
                        if cols.Count() > 5 and Left(cols[5], 4) = "http"
                            item.logo = cols[5]
                            item.episodeImage = cols[5]
                        end if
                        if cols.Count() > 6 and cols[6] <> "" then item.description = cols[6]
                        episodes[key] = item
                        result.items.Push(item)
                    end if
                    for each src in parseVariants([cols[2] + "=" + cols[3]], bases)
                        episodes[key].sources.Push(src)
                    end for
                end if
            end for
        end if
    end if
    if req.view = "episodes" and result.items.Count() > 0
        result.allItems = result.items
        firstGroup = result.items[0].group
        selected = []
        for each item in result.items
            if item.group = firstGroup then selected.Push(item)
        end for
        result.items = selected
    end if
    if req.view = "titles"
        genres = ParseJson(ReadAsciiFile("pkg:/data/genres-" + req.letter + ".json"))
        if genres <> invalid
            for each item in result.items
                groupKey = item.type + ":" + item.name
                if genres.DoesExist(groupKey) then item.group = genres[groupKey]
            end for
        end if
    end if
    if req.view = "titles" and req.kind = "series" then result.items = ordinarySeries(result.items)
    filterResult(result, req, cacheKey)
    m.top.result = result
end sub

function ordinarySeries(items as Object) as Object
    tax = ParseJson(ReadAsciiFile("pkg:/data/catalog-types.json"))
    if tax = invalid or tax.anime = invalid or tax.dorama = invalid then return items
    ordinary = []
    for each item in items
        year = ""
        if item.year <> invalid then year = item.year.ToStr()
        key = normalName(item.name) + "|" + year
        if not tax.anime.DoesExist(key) and not tax.dorama.DoesExist(key) then ordinary.Push(item)
    end for
    return ordinary
end function

function normalName(value as String) as String
    if m.nameRules = invalid
        m.nameRules = []
        for each pair in [["[áàãâä]", "a"], ["[éèêë]", "e"], ["[íìîï]", "i"], ["[óòõôö]", "o"], ["[úùûü]", "u"], ["ç", "c"], ["\b(hd|fhd|4k)\b", ""], ["[^a-z0-9]", ""]]
            m.nameRules.Push({pattern: CreateObject("roRegex", pair[0], "i"), replacement: pair[1]})
        end for
    end if
    value = LCase(value)
    for each rule in m.nameRules
        value = rule.pattern.ReplaceAll(value, rule.replacement)
    end for
    return value
end function

function parseChannels(text as String) as Object
    result = []
    known = {}
    channel = invalid
    src = invalid
    for each row in rows(text)
        at = Instr(1, row, ":")
        if at > 0
            key = LCase(Left(row, at - 1).Trim())
            value = Mid(row, at + 1).Trim()
            if key = "canal"
                code = normalName(value)
                if known.DoesExist(code)
                    channel = known[code]
                else
                    channel = {id: "c:" + code, name: value, type: "live", sources: [], logo: ""}
                    known[code] = channel
                    result.Push(channel)
                end if
                src = invalid
            else if channel <> invalid
                if key = "categoria" then channel.group = value
                if key = "logo" then channel.logo = value
                if key = "fonte" and Left(value, 4) = "http"
                    src = {url: value, name: "Fonte", headers: {}}
                    channel.sources.Push(src)
                else if src <> invalid
                    if key = "nome" then src.name = value
                    if key = "referer" then src.headers["Referer"] = value
                    if key = "agente" then src.headers["User-Agent"] = value
                    if key = "chave" then src.unsupported = true
                end if
            end if
        end if
    end for
    return result
end function

function parseRadios(text as String) as Object
    result = []
    names = {}
    for each row in rows(text)
        cols = fields(row, "|")
        if cols.Count() > 1 and Left(cols[1], 4) = "http"
            code = normalName(cols[0])
            if not names.DoesExist(code)
                names[code] = true
                result.Push({id: "r:" + code, name: cols[0], type: "radio", url: cols[1], logo: safeGet(cols, 2, "")})
            end if
        end if
    end for
    return result
end function

sub mergeExtras(items as Object, text as String)
    title = ""
    for each raw in text.Tokenize(Chr(10))
        row = raw.Trim()
        if Left(row, 8) = "#EXTINF:"
            cols = row.Split(",")
            title = cols[cols.Count() - 1]
        else if Left(row, 4) = "http" and title <> ""
            found = false
            for each channel in items
                if normalName(channel.name) = normalName(title)
                    channel.sources.Push({url: row, name: "Reserva"})
                    found = true
                    exit for
                end if
            end for
            if not found then items.Push({id: "c:" + normalName(title), name: title, type: "live", sources: [{url: row, name: "Principal"}]})
            title = ""
        end if
    end for
end sub

function importUserUrls(config as Object) as String
    m.urlImport = invalid
    files = []
    home = []
    tax = ParseJson(ReadAsciiFile("pkg:/data/catalog-types.json"))
    metadataInfo = {}
    seenSeries = {}
    base = config.movies
    if base <> "" and Right(base, 1) <> "/" then base = base + "/"
    if base <> ""
        index = requestText(base + "indice.txt")
        if index = "" then return "A fonte não respondeu. Os dados anteriores foram mantidos."
        posterBase = ""
        for each fiche in rows(requestText(base + "fichas.txt"))
            if Left(fiche, 5) = "capa:"
                posterBase = Mid(fiche, 6).Trim()
            else
                values = fields(fiche, Chr(9))
                if values.Count() >= 4
                    logo = values[3]
                    if logo <> "" and Left(logo, 4) <> "http" then logo = posterBase + logo
                    group = "Geral"
                    if values.Count() >= 5 then group = values[4]
                    ' Sinopse opcional na 6ª coluna da ficha; sem ela, a tela mostra "Sinopse não informada pela lista."
                    synopsis = ""
                    if values.Count() >= 6 then synopsis = values[5].Trim()
                    metadataInfo[values[0] + ":" + values[1]] = {logo: logo, group: group, description: synopsis}
                end if
            end if
        end for
        for each line in rows(index)
            cols = fields(line, Chr(9))
            if cols.Count() >= 3 and Len(cols[0]) = 1
                letter = cols[0]
                encoded = letter
                if encoded = "#" then encoded = "%23"
                metadata = []
                for each kind in ["movie", "series"]
                    prefix = "filmes-"
                    count = Val(cols[1])
                    if kind = "series"
                        prefix = "series-"
                        count = Val(cols[2])
                    end if
                    if count > 0
                        text = requestText(base + prefix + encoded + ".txt")
                        if text = "" then return "Não foi possível ler a lista. A biblioteca anterior foi mantida."
                        for each row in rows(text)
                            values = fields(row, Chr(9))
                            if values.Count() >= 2
                                item = {id: "f:" + values[0], name: values[0], type: kind, category: kind, letter: letter, group: "Filmes"}
                                if kind = "series" and values.Count() >= 4
                                    item.id = "s:" + values[0] + ":" + values[1]
                                    item.year = values[1]
                                    item.chunk = values[2]
                                    item.group = "Séries"
                                    key = normalName(item.name) + "|" + item.year
                                    if tax.anime.DoesExist(key) then item.category = "anime"
                                    if tax.dorama.DoesExist(key) then item.category = "dorama"
                                end if
                                prefixKey = "f:"
                                if kind = "series"
                                    prefixKey = "s:"
                                    seenSeries[item.id] = true
                                end if
                                if metadataInfo.DoesExist(prefixKey + item.name)
                                    fiche = metadataInfo[prefixKey + item.name]
                                    item.logo = fiche.logo
                                    item.group = fiche.group
                                    if fiche.description <> "" then item.description = fiche.description
                                end if
                                item.searchName = normalName(item.name)
                        metadata.Push(item)
                                if kind = "movie" and home.Count() < 5 then home.Push(item)
                            end if
                        end for
                    end if
                end for
                if metadata.Count() > 0
                    file = "user-url-" + encoded + ".json"
                    if not WriteAsciiFile("tmp:/" + file, FormatJson(metadata)) then return "Não foi possível salvar a lista neste aparelho."
                    files.Push(file)
                end if
            end if
        end for
    end if
    if base <> ""
        for each extra in ["animes", "doramas"]
            metadata = []
            for each line in rows(requestText(base + "redeflix/links-" + extra + ".txt"))
                if Left(line, 1) = "@"
                    values = fields(Mid(line, 2), Chr(9))
                    year = safeGet(values, 1, "")
                    key = "s:" + values[0] + ":" + year
                    if not seenSeries.DoesExist(key)
                        category = "anime"
                        if extra = "doramas" then category = "dorama"
                        item = {id: key, name: values[0], year: year, type: "series", category: category, letter: "#", chunk: "0", extra: extra, group: category}
                        if metadataInfo.DoesExist("s:" + item.name)
                            fiche = metadataInfo["s:" + item.name]
                            item.logo = fiche.logo
                            item.group = fiche.group
                        end if
                        item.searchName = normalName(item.name)
                        metadata.Push(item)
                        seenSeries[key] = true
                    end if
                end if
            end for
            if metadata.Count() > 0
                file = "user-url-" + extra + ".json"
                if not WriteAsciiFile("tmp:/" + file, FormatJson(metadata)) then return "Não foi possível salvar a lista."
                files.Push(file)
            end if
        end for
    end if
    channels = config.channels
    if channels <> ""
        if Right(channels, 1) <> "/" then channels = channels + "/"
        text = requestText(channels + "catalogo.txt")
        if text = "" then return "Não foi possível ler os canais. A biblioteca anterior foi mantida."
        items = parseChannels(text)
        radios = parseRadios(requestText(channels + "radios.txt"))
        for each item in radios
            items.Push(item)
        end for
        for each item in items
            item.category = item.type
            item.searchName = normalName(item.name)
        end for
        if not WriteAsciiFile("tmp:/user-channels.json", FormatJson(items)) then return "Não foi possível salvar os canais."
        files.Push("user-channels.json")
    end if
    ' Nomes fixos: a reimportação sobrescreve em vez de acumular arquivos em tmp:.
    m.urlImport = {files: files, home: home}
    return ""
end function

function taskCancelled() as Boolean
    if m.top = invalid then return false
    if m.catIsNode = true
        catalogDrainEvents()
        return m.catCancel = true
    end if
    return m.top.cancel = true
end function

function cancelledMessage() as String
    return "A atualização foi interrompida. Os dados anteriores foram mantidos."
end function

' Mantém a porta original da transferência e drena m.catPort localmente (sem rendezvous).
function waitTransfer(port as Object, transfer as Object, timeoutMs as Integer) as Dynamic
    clock = CreateObject("roTimespan")
    clock.Mark()
    while clock.TotalMilliseconds() < timeoutMs
        if taskCancelled() then exit while
        left = timeoutMs - clock.TotalMilliseconds()
        if left <= 0 then exit while
        if left > 250 then left = 250
        msg = Wait(left, port)
        if msg <> invalid and Type(msg) = "roUrlEvent" then return msg
    end while
    transfer.AsyncCancel()
    return invalid
end function

function m3uByteCap() as Integer
    return 50331648
end function

function m3uTooBig() as String
    return "A lista M3U passa de 48 MB, acima do limite seguro da Roku. Use uma lista menor ou Xtream Codes."
end function

sub writeChunkFile(prefix as String, files as Object, items as Object)
    file = prefix + "-" + files.Count().ToStr() + ".json"
    if WriteAsciiFile("tmp:/" + file, FormatJson(items))
        files.Push(file)
    else
        m.writeFailed = true
    end if
end sub

' Lê o M3U do disco em blocos de 256 KB, cortando no último fim de linha de cada bloco.
function m3uImportFile(path as String, listId as String, limit as Integer, cap as Integer) as Object
    out = {error: "", notice: "", files: [], home: []}
    m.writeFailed = false
    parser = m3uParser(listId, limit)
    prefix = "list-" + listId
    bytes = CreateObject("roByteArray")
    size = 262144
    offset = 0
    first = true
    while true
        if taskCancelled()
            out.error = cancelledMessage()
            exit while
        end if
        if offset >= cap
            out.error = m3uTooBig()
            exit while
        end if
        bytes.ReadFile(path, offset, size)
        n = bytes.Count()
        if n = 0 then exit while
        cut = n
        if n = size
            last = n - 1
            while last >= 0 and bytes[last] <> 10
                last = last - 1
            end while
            if last >= 0 then cut = last + 1
            if cut < n then bytes.ReadFile(path, offset, cut)
        end if
        text = bytes.ToAsciiString()
        if first
            if Instr(1, Left(text, 2048), "#EXTM3U") = 0
                out.error = "O arquivo não é uma lista M3U válida (#EXTM3U)."
                exit while
            end if
            first = false
        end if
        m3uFeed(parser, text)
        text = ""
        offset = offset + cut
        if parser.items.Count() >= 2000 then m3uFlush(parser, prefix, out, false)
        if parser.truncated or n < size then exit while
    end while
    bytes = invalid
    DeleteFile(path)
    if out.error = ""
        m3uFlush(parser, prefix, out, true)
        if parser.count = 0 then out.error = "A lista não contém endereços HTTP/HTTPS reproduzíveis."
        if parser.truncated then out.notice = sourceLimitNotice(limit)
        if m.writeFailed then out.error = "Não foi possível salvar a lista neste aparelho."
    end if
    return out
end function

' Grava blocos completos de 2000 itens; com force, grava também o restante.
function flushBlocks(items as Object, prefix as String, files as Object, force as Boolean) as Object
    start = 0
    while items.Count() - start >= 2000 or (force and start < items.Count())
        finish = start + 1999
        if finish >= items.Count() then finish = items.Count() - 1
        part = []
        for i = start to finish
            part.Push(items[i])
        end for
        writeChunkFile(prefix, files, part)
        start = finish + 1
    end while
    rest = []
    for i = start to items.Count() - 1
        rest.Push(items[i])
    end for
    return rest
end function

sub m3uFlush(parser as Object, prefix as String, out as Object, force as Boolean)
    if parser.items.Count() = 0 then return
    written = parser.items.Count()
    if not force then written = Int(written / 2000) * 2000
    for i = 0 to written - 1
        item = parser.items[i]
        if item.category = "movie" and out.home.Count() < 5 then out.home.Push(item)
        parser.known[item.dedupe] = true
        item.Delete("dedupe")
    end for
    parser.items = flushBlocks(parser.items, prefix, out.files, force)
end sub

function catalogCacheKey(req as Object, config as Object) as String
    if req = invalid or req.view = invalid then return ""
    v = req.view
    if v <> "live" and v <> "radio" and v <> "titles" and v <> "category" and v <> "letters" then return ""
    kind = ""
    if req.kind <> invalid then kind = req.kind
    letter = ""
    if req.letter <> invalid then letter = req.letter
    kids = "0"
    if req.kidsProfile = true then kids = "1"
    unlocked = "0"
    if req.parentalUnlocked = true then unlocked = "1"
    ch = ""
    mv = ""
    if config <> invalid
        if config.channels <> invalid then ch = config.channels
        if config.movies <> invalid then mv = config.movies
    end if
    stamp = tmpText("tmp:/user-index-stamp.txt")
    return v + "|" + kind + "|" + letter + "|" + kids + "|" + unlocked + "|" + ch + "|" + mv + "|" + stamp
end function

function loadScopeItems(scope as Object, config as Object) as Object
    kids = (scope.kidsProfile = true)
    unlocked = (scope.parentalUnlocked = true)
    res = {items: [], error: "", fromSeed: false}
    if scope.view = "filter"
        if Type(scope.items) = "roArray" then res.items = allowedItems(scope.items, kids, unlocked)
        return res
    end if
    if scope.view = "category"
        searchCatalog(scope, res)
        res.items = allowedItems(res.items, kids, unlocked)
        return res
    end if
    base = ""
    channelsBase = ""
    if config <> invalid
        if config.movies <> invalid then base = config.movies
        if config.channels <> invalid then channelsBase = config.channels
    end if
    if base <> "" and Right(base, 1) <> "/" then base = base + "/"
    if channelsBase <> "" and Right(channelsBase, 1) <> "/" then channelsBase = channelsBase + "/"
    if scope.view = "live" or scope.view = "radio"
        extra = storedListItems(scope.view)
        if channelsBase = ""
            res.items = allowedItems(extra, kids, unlocked)
            return res
        end if
        remote = []
        if scope.view = "live"
            text = requestText(channelsBase + "catalogo.txt")
            if text <> ""
                remote = parseChannels(text)
                mergeExtras(remote, requestText(channelsBase + "canais.txt"))
            end if
        else
            text = requestText(channelsBase + "radios.txt")
            if text <> "" then remote = parseRadios(text)
        end if
        for each item in extra
            remote.Push(item)
        end for
        if remote.Count() = 0 then res.fromSeed = true
        res.items = allowedItems(remote, kids, unlocked)
        return res
    end if
    if scope.view = "letters" or scope.view = "titles"
        kind = scope.kind
        if kind = invalid then kind = "movie"
        if scope.view = "titles" and scope.letter = "*"
            res.items = allowedItems(storedListItems(kind), kids, unlocked)
            return res
        end if
        if base = ""
            if scope.view = "letters" then res.items = allowedItems(storedListItems(kind), kids, unlocked)
            return res
        end if
        text = requestText(base + "indice.txt")
        if text = ""
            res.error = "Não foi possível baixar o índice. Confira sua conexão."
            return res
        end if
        bases = {}
        if scope.view = "letters"
            extra = storedListItems(kind)
            if extra.Count() > 0 then res.items.Push({name: "Minhas listas · " + extra.Count().ToStr(), type: "letter", letter: "*", kind: kind})
        end if
        for each row in rows(text)
            if Left(row, 5) = "base:"
                parts = row.Mid(5).Trim().Tokenize(" ")
                if parts.Count() > 1 then bases[parts[0]] = parts[1]
            else if scope.view = "letters"
                cols = fields(row, Chr(9))
                if cols.Count() >= 3
                    count = Val(cols[1])
                    if kind = "series" then count = Val(cols[2])
                    if count > 0 then res.items.Push({name: cols[0] + " · " + count.ToStr(), type: "letter", letter: cols[0], kind: kind})
                end if
            end if
        end for
        if scope.view = "titles"
            prefix = "filmes-"
            if kind = "series" then prefix = "series-"
            letter = scope.letter
            encoded = letter
            if letter = "#" then encoded = "%23"
            tText = requestText(base + prefix + encoded + ".txt")
            if tText = ""
                res.error = "Não foi possível abrir esta letra."
                return res
            end if
            for each row in rows(tText)
                cols = fields(row, Chr(9))
                if kind = "series" and cols.Count() >= 4
                    res.items.Push({id: "s:" + cols[0] + ":" + cols[1], name: cols[0], year: cols[1], type: "series", letter: letter, chunk: cols[2]})
                else if kind = "movie" and cols.Count() >= 2
                    title = cols.Shift()
                    sources = parseVariants(cols, bases)
                    if sources.Count() > 0 then res.items.Push({id: "f:" + title, name: title, type: "movie", sources: sources})
                end if
            end for
            genres = ParseJson(ReadAsciiFile("pkg:/data/genres-" + letter + ".json"))
            if genres <> invalid
                for each item in res.items
                    groupKey = item.type + ":" + item.name
                    if genres.DoesExist(groupKey) then item.group = genres[groupKey]
                end for
            end if
            if kind = "series" then res.items = ordinarySeries(res.items)
        end if
        res.items = allowedItems(res.items, kids, unlocked)
        return res
    end if
    return res
end function

sub scopedSearchCatalog(req as Object, result as Object, config as Object)
    scope = req.scope
    scope.kidsProfile = req.kidsProfile
    scope.parentalUnlocked = req.parentalUnlocked
    items = []
    ck = catalogCacheKey(scope, config)
    if ck <> "" and m.requestCache <> invalid and m.requestCache.key = ck
        items = m.requestCache.items
    else
        loaded = loadScopeItems(scope, config)
        items = loaded.items
        if ck <> "" and loaded.error = "" and loaded.fromSeed <> true and items.Count() > 0
            m.requestCache = {key: ck, items: items, groups: invalid}
        end if
    end if
    q = ""
    if req.query <> invalid then q = LCase(req.query.Trim())
    offset = 0
    if req.page <> invalid then offset = req.page * 20
    keys = ["live", "movie", "series", "anime", "dorama", "radio"]
    titles = ["Canais", "Filmes", "Séries", "Animes", "Doramas", "Rádios"]
    byKey = {}
    groups = []
    for i = 0 to keys.Count() - 1
        g = {key: keys[i], title: titles[i], items: [], total: 0}
        groups.Push(g)
        byKey[keys[i]] = g
    end for
    groupFilter = ""
    if scope.group <> invalid then groupFilter = scope.group
    for each item in items
        if groupFilter <> ""
            ig = item.group
            if ig = invalid or ig = "" then ig = "Geral"
            if ig <> groupFilter then continue for
        end if
        if item.name <> invalid and (q = "" or Instr(1, LCase(item.name), q) > 0)
            k = "movie"
            if item.category <> invalid and byKey.DoesExist(item.category)
                k = item.category
            else if item.type <> invalid and byKey.DoesExist(item.type)
                k = item.type
            end if
            g = byKey[k]
            if g.total >= offset and g.items.Count() < 20 then g.items.Push(item)
            g.total = g.total + 1
        end if
    end for
    out = []
    for each g in groups
        if g.items.Count() > 0 then out.Push(g)
    end for
    result.groups = out
end sub

sub filterResult(result as Object, req as Object, cacheKey = "" as String)
    kids = req.kidsProfile = true
    unlocked = req.parentalUnlocked = true
    if result.DoesExist("items") then result.items = allowedItems(result.items, kids, unlocked)
    if result.DoesExist("allItems") then result.allItems = allowedItems(result.allItems, kids, unlocked)
    if result.DoesExist("groups")
        for each group in result.groups
            group.items = allowedItems(group.items, kids, unlocked)
        end for
    end if
    if result.DoesExist("items") and (req.view = "live" or req.view = "radio" or req.view = "titles" or req.view = "category" or req.view = "filter" or (req.view = "letters" and result.items.Count() > 40))
        if cacheKey <> "" and (result.error = invalid or result.error = "") and result.fromSeed <> true
            m.requestCache = {key: cacheKey, items: result.items, groups: invalid}
        end if
        paginateResult(result, req)
        if cacheKey <> "" and m.requestCache <> invalid and m.requestCache.key = cacheKey
            m.requestCache.groups = result.groups
        end if
    end if
end sub

sub paginateResult(result as Object, req as Object, cachedGroups = invalid as Dynamic)
    all = result.items
    if Type(cachedGroups) = "roArray"
        groups = cachedGroups
    else
        known = {}
        groups = []
        for each item in all
            g = item.group
            if g = invalid or g = "" then g = "Geral"
            if not known.DoesExist(g)
                groups.Push(g)
                known[g] = true
            end if
        end for
        groups.Sort()
    end if
    groupFilter = ""
    if req.group <> invalid then groupFilter = req.group
    queryFilter = ""
    if req.query <> invalid then queryFilter = LCase(req.query)
    if groupFilter <> "" or queryFilter <> ""
        matched = []
        for each item in all
            g = item.group
            if g = invalid or g = "" then g = "Geral"
            okGroup = (groupFilter = "" or groupFilter = g)
            okText = (queryFilter = "" or Instr(1, LCase(item.name), queryFilter) > 0)
            if okGroup and okText then matched.Push(item)
        end for
        all = matched
    end if
    total = all.Count()
    page = 0
    if req.page <> invalid
        page = req.page
    else if req.refreshPage <> invalid
        page = req.refreshPage
    end if
    if page < 0 or page * 20 >= total then page = 0
    slice = []
    startIdx = page * 20
    endIdx = startIdx + 19
    if endIdx >= total then endIdx = total - 1
    if startIdx <= endIdx
        for i = startIdx to endIdx
            slice.Push(all[i])
        end for
    end if
    result.items = slice
    result.paged = true
    result.total = total
    result.page = page
    result.groups = groups
end sub

function allowedItems(items as Object, kids as Boolean, unlocked as Boolean) as Object
    visible = []
    for each item in items
        if parentalAllowed(item, kids, unlocked) then visible.Push(item)
    end for
    return visible
end function

function readSourceLists(registry as Object) as Object
    lists = ParseJson(registry.Read("sourceLists"))
    if Type(lists) <> "roArray" then return []
    return lists
end function

function findSourceList(lists as Object, id as Dynamic) as Dynamic
    for each list in lists
        if list.id = id then return list
    end for
    return invalid
end function

function tmpText(path as String) as String
    name = Mid(path, 6)
    for each file in ListDir("tmp:/")
        if file = name then return ReadAsciiFile(path)
    end for
    return ""
end function

function readJsonFile(path as String, fallback as Dynamic) as Dynamic
    text = ""
    if Left(path, 5) = "tmp:/" then text = tmpText(path) else text = ReadAsciiFile(path)
    value = invalid
    if text <> "" then value = ParseJson(text)
    if value = invalid then return fallback
    return value
end function

' Grava em blocos de 2000 itens com nomes fixos por lista.
function writeChunks(prefix as String, items as Object) as Dynamic
    files = []
    size = 2000
    start = 0
    while start < items.Count()
        finish = start + size - 1
        if finish >= items.Count() then finish = items.Count() - 1
        part = []
        for i = start to finish
            part.Push(items[i])
        end for
        file = prefix + "-" + files.Count().ToStr() + ".json"
        if not WriteAsciiFile("tmp:/" + file, FormatJson(part)) then return invalid
        files.Push(file)
        start = finish + 1
    end while
    return files
end function

function importList(list as Object) as Object
    out = {error: "", notice: "", files: [], home: []}
    limit = sourceItemLimit()
    if list.type = "m3u"
        raw = "tmp:/list-" + list.id + "-raw.m3u"
        failure = downloadFile(list.url, raw)
        if failure <> ""
            DeleteFile(raw)
            out.error = failure
            return out
        end if
        return m3uImportFile(raw, list.id, limit, m3uByteCap())
    else if list.type = "xtream"
        return xtreamImport(list, limit)
    end if
    out.error = "Tipo de lista desconhecido."
    return out
end function

' Baixa e grava uma categoria por vez para não manter o catálogo inteiro na memória.
function xtreamImport(list as Object, limit as Integer) as Object
    out = {error: "", notice: "", files: [], home: []}
    m.writeFailed = false
    auth = ParseJson(requestText(xtreamApiUrl(list, "", "")))
    if Type(auth) <> "roAssociativeArray" or Type(auth.user_info) <> "roAssociativeArray"
        out.error = "Resposta Xtream inválida. Confira o servidor e as credenciais."
        if taskCancelled() then out.error = cancelledMessage()
        return out
    end if
    if valueText(auth.user_info.auth) <> "1"
        out.error = "Usuário ou senha não autorizado pelo servidor Xtream."
        return out
    end if
    prefix = "list-" + list.id
    pending = []
    total = 0
    for each spec in [{kind: "live", cats: "get_live_categories", streams: "get_live_streams"}, {kind: "movie", cats: "get_vod_categories", streams: "get_vod_streams"}, {kind: "series", cats: "get_series_categories", streams: "get_series"}]
        categories = ParseJson(requestText(xtreamApiUrl(list, spec.cats, "")))
        ids = []
        if Type(categories) = "roArray"
            for each c in categories
                if Type(c) = "roAssociativeArray" and valueText(c.category_id) <> "" then ids.Push(valueText(c.category_id))
            end for
        end if
        if ids.Count() = 0 then ids.Push("")
        for each id in ids
            if taskCancelled()
                out.error = cancelledMessage()
                return out
            end if
            if total >= limit
                out.notice = sourceLimitNotice(limit)
                exit for
            end if
            extra = ""
            if id <> "" then extra = "&category_id=" + urlEncode(id)
            streams = ParseJson(requestText(xtreamApiUrl(list, spec.streams, extra)))
            part = xtreamItems(list, spec.kind, streams, categories, list.id, limit - total)
            streams = invalid
            for each item in part.items
                pending.Push(item)
                if item.category = "movie" and out.home.Count() < 5 then out.home.Push(item)
            end for
            total = total + part.items.Count()
            if part.truncated then out.notice = sourceLimitNotice(limit)
            part = invalid
            pending = flushBlocks(pending, prefix, out.files, false)
        end for
        categories = invalid
    end for
    flushBlocks(pending, prefix, out.files, true)
    if total = 0 then out.error = "O servidor Xtream não retornou canais, filmes ou séries."
    if m.writeFailed then out.error = "Não foi possível salvar a lista neste aparelho."
    return out
end function

' only: "" importa tudo; "url" ou o id de uma lista importa só ela; "-" só reorganiza.
function importSources(config as Object, lists as Object, only as String) as Object
    report = {error: "", notice: "", urlOk: false}
    state = readJsonFile("tmp:/user-sources.json", {})
    hasUrl = (config.channels <> invalid and config.channels <> "") or (config.movies <> invalid and config.movies <> "")
    if only = "" or only = "url"
        if hasUrl
            failure = importUserUrls(config)
            if failure = "" and m.urlImport <> invalid
                state["url"] = m.urlImport
                report.urlOk = true
            else
                report.error = failure
            end if
        else
            state.Delete("url")
            report.urlOk = true
        end if
    end if
    ids = {url: true}
    for each list in lists
        ids[list.id] = true
        if only = "" or only = list.id
            part = importList(list)
            if part.error = ""
                state[list.id] = {files: part.files, home: part.home}
                if part.notice <> "" then report.notice = part.notice
            else if report.error = ""
                name = list.name
                if name = invalid or name = "" then name = "Lista"
                report.error = name + ": " + part.error
            end if
        end if
    end for
    stale = []
    for each key in state
        if not ids.DoesExist(key) then stale.Push(key)
    end for
    for each key in stale
        state.Delete(key)
    end for
    files = []
    home = []
    for each key in ["url"]
        if state.DoesExist(key) then appendSourceState(state[key], files, home)
    end for
    for each list in lists
        if state.DoesExist(list.id) then appendSourceState(state[list.id], files, home)
    end for
    WriteAsciiFile("tmp:/user-sources.json", FormatJson(state))
    WriteAsciiFile("tmp:/user-search-manifest.json", FormatJson(files))
    WriteAsciiFile("tmp:/user-home.json", FormatJson(home))
    stamp = CreateObject("roDateTime").AsSeconds().ToStr() + "-" + files.Count().ToStr()
    if m.importCount = invalid then m.importCount = 0
    m.importCount = m.importCount + 1
    WriteAsciiFile("tmp:/user-index-stamp.txt", stamp + "-" + m.importCount.ToStr())
    cleanupTmp(files)
    return report
end function

sub appendSourceState(entry as Object, files as Object, home as Object)
    if entry.files <> invalid
        for each file in entry.files
            files.Push(file)
        end for
    end if
    if entry.home <> invalid
        for each item in entry.home
            if home.Count() < 5 then home.Push(item)
        end for
    end if
end sub

' Remove de tmp: todo arquivo de biblioteca que não está no manifesto atual,
' inclusive os nomes com data das versões anteriores.
function cleanupTmp(keep as Object) as Integer
    allowed = {}
    for each file in keep
        allowed[file] = true
    end for
    for each file in ["user-search-manifest.json", "user-home.json", "user-sources.json"]
        allowed[file] = true
    end for
    removed = 0
    for each file in ListDir("tmp:/")
        name = file
        library = Left(name, 5) = "user-" or Left(name, 5) = "list-"
        if library and LCase(Right(name, 5)) = ".json" and not allowed.DoesExist(name)
            if DeleteFile("tmp:/" + name) then removed = removed + 1
        end if
    end for
    return removed
end function

function storedListItems(kind as String) as Object
    stamp = tmpText("tmp:/user-index-stamp.txt")
    cacheKey = kind + "|" + stamp
    if m.storedCache <> invalid and m.storedCache.key = cacheKey then return m.storedCache.items
    items = []
    state = readJsonFile("tmp:/user-sources.json", {})
    for each key in state
        if key <> "url" and state[key].files <> invalid
            for each file in state[key].files
                for each item in readJsonFile("tmp:/" + file, [])
                    if item.category = kind then items.Push(item)
                end for
            end for
        end if
    end for
    m.storedCache = {key: cacheKey, items: items}
    return items
end function

' Índice leve (nome normalizado, categoria e posição), montado uma vez por importação.
function searchIndex() as Object
    stamp = tmpText("tmp:/user-index-stamp.txt")
    if m.searchCache <> invalid and m.searchCache.stamp = stamp then return m.searchCache
    m.searchCache = invalid
    index = {stamp: stamp, files: readJsonFile("tmp:/user-search-manifest.json", []), names: [], kinds: [], fileAt: [], posAt: []}
    for f = 0 to index.files.Count() - 1
        page = readJsonFile("tmp:/" + index.files[f], [])
        for p = 0 to page.Count() - 1
            item = page[p]
            name = item.searchName
            if name = invalid then name = normalName(item.name)
            index.names.Push(name)
            index.kinds.Push(item.category)
            index.fileAt.Push(f)
            index.posAt.Push(p)
        end for
        page = invalid
    end for
    m.searchCache = index
    if m.searchBuilds = invalid then m.searchBuilds = 0
    m.searchBuilds = m.searchBuilds + 1
    return index
end function

sub searchCatalog(req as Object, result as Object)
    groups = []
    byKind = {}
    offset = 0
    if req.page <> invalid then offset = req.page * 20
    for each key in ["live", "movie", "series", "anime", "dorama", "radio"]
        title = key
        if key = "live" then title = "Canais"
        if key = "movie" then title = "Filmes"
        if key = "series" then title = "Séries"
        if key = "anime" then title = "Animes"
        if key = "dorama" then title = "Doramas"
        if key = "radio" then title = "Rádios"
        group = {key: key, title: title, items: [], total: 0}
        groups.Push(group)
        byKind[key] = group
    end for
    query = ""
    if req.query <> invalid then query = normalName(req.query)
    index = searchIndex()
    picks = []
    for i = 0 to index.names.Count() - 1
        kind = index.kinds[i]
        if req.view = "category"
            if kind = req.kind then picks.Push(i)
        else if byKind.DoesExist(kind) and (query = "" or Instr(1, index.names[i], query) > 0)
            group = byKind[kind]
            if group.total >= offset and group.items.Count() < 20
                picks.Push(i)
                group.items.Push(invalid)
            end if
            group.total = group.total + 1
        end if
    end for
    for each group in groups
        group.items = []
    end for
    pages = {}
    for each i in picks
        key = index.fileAt[i].ToStr()
        if not pages.DoesExist(key) then pages[key] = readJsonFile("tmp:/" + index.files[index.fileAt[i]], [])
        page = pages[key]
        item = invalid
        if index.posAt[i] < page.Count() then item = page[index.posAt[i]]
        if item <> invalid
            if req.view = "category"
                result.items.Push(item)
            else if byKind.DoesExist(item.category)
                byKind[item.category].items.Push(item)
            end if
        end if
    end for
    if req.view = "search"
        result.groups = []
        for each group in groups
            if group.items.Count() > 0
                group.title = group.title + " · " + group.total.ToStr()
                result.groups.Push(group)
            end if
        end for
    end if
end sub
