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
    msg = Wait(30000, port)
    if msg <> invalid and Type(msg) = "roUrlEvent"
        if msg.GetResponseCode() = 200 then return msg.GetString()
    end if
    transfer.AsyncCancel()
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

sub loadCatalog()
    req = m.top.request
    result = {items: [], error: "", view: req.view, refreshPage: req.refreshPage, requestId: req.requestId}
    registry = CreateObject("roRegistrySection", "LangaTV")
    config = ParseJson(registry.Read("sourceUrls"))
    if config = invalid then config = {channels: "", movies: ""}
    if req.view = "import"
        if req.config <> invalid then config = req.config
        result.error = importUserUrls(config)
        if result.error = ""
            registry.Write("sourceUrls", FormatJson(config))
            registry.Flush()
        end if
        if result.DoesExist("items")
        visible = []
        for each item in result.items
            if parentalAllowed(item, req.kidsProfile = true, req.parentalUnlocked = true) then visible.Push(item)
        end for
        result.items = visible
    end if
    if result.DoesExist("allItems")
        visible = []
        for each item in result.allItems
            if parentalAllowed(item, req.kidsProfile = true, req.parentalUnlocked = true) then visible.Push(item)
        end for
        result.allItems = visible
    end if
    if result.DoesExist("groups")
        for each group in result.groups
            visible = []
            for each item in group.items
                if parentalAllowed(item, req.kidsProfile = true, req.parentalUnlocked = true) then visible.Push(item)
            end for
            group.items = visible
        end for
    end if
    m.top.result = result
        return
    end if
    if req.view = "search" or req.view = "category"
        groups = []
        byKind = {}
        offset = 0
        if req.page <> invalid then offset = req.page * 20
        all = []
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
        files = ParseJson(ReadAsciiFile("tmp:/user-search-manifest.json"))
        if files = invalid then files = []
        for each file in files
            page = ParseJson(ReadAsciiFile("tmp:/" + file))
            for each item in page
                if req.view = "category"
                    if item.category = req.kind then result.items.Push(item)
                else
                    normalized = item.searchName
                    if normalized = invalid then normalized = normalName(item.name)
                    if query = "" or Instr(1, normalized, query) > 0
                        if byKind.DoesExist(item.category) and parentalAllowed(item, req.kidsProfile = true, req.parentalUnlocked = true)
                            group = byKind[item.category]
                            if group.total >= offset and group.items.Count() < 20 then group.items.Push(item)
                            group.total = group.total + 1
                        end if
                    end if
                end if
            end for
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
        if result.DoesExist("items")
        visible = []
        for each item in result.items
            if parentalAllowed(item, req.kidsProfile = true, req.parentalUnlocked = true) then visible.Push(item)
        end for
        result.items = visible
    end if
    if result.DoesExist("allItems")
        visible = []
        for each item in result.allItems
            if parentalAllowed(item, req.kidsProfile = true, req.parentalUnlocked = true) then visible.Push(item)
        end for
        result.allItems = visible
    end if
    if result.DoesExist("groups")
        for each group in result.groups
            visible = []
            for each item in group.items
                if parentalAllowed(item, req.kidsProfile = true, req.parentalUnlocked = true) then visible.Push(item)
            end for
            group.items = visible
        end for
    end if
    m.top.result = result
        return
    end if
    if req.view = "filter"
        for each item in req.items
            group = item.group
            if group = invalid then group = "Geral"
            matchesGroup = req.group = "" or req.group = group
            matchesText = req.query = "" or Instr(1, LCase(item.name), req.query) > 0
            if matchesGroup and matchesText then result.items.Push(item)
        end for
        if result.DoesExist("items")
        visible = []
        for each item in result.items
            if parentalAllowed(item, req.kidsProfile = true, req.parentalUnlocked = true) then visible.Push(item)
        end for
        result.items = visible
    end if
    if result.DoesExist("allItems")
        visible = []
        for each item in result.allItems
            if parentalAllowed(item, req.kidsProfile = true, req.parentalUnlocked = true) then visible.Push(item)
        end for
        result.allItems = visible
    end if
    if result.DoesExist("groups")
        for each group in result.groups
            visible = []
            for each item in group.items
                if parentalAllowed(item, req.kidsProfile = true, req.parentalUnlocked = true) then visible.Push(item)
            end for
            group.items = visible
        end for
    end if
    m.top.result = result
        return
    end if
    base = config.movies
    channelsBase = config.channels
    if base <> "" and Right(base, 1) <> "/" then base = base + "/"
    if channelsBase <> "" and Right(channelsBase, 1) <> "/" then channelsBase = channelsBase + "/"
    if (req.view = "live" or req.view = "radio") and channelsBase = "" then
        if result.DoesExist("items")
        visible = []
        for each item in result.items
            if parentalAllowed(item, req.kidsProfile = true, req.parentalUnlocked = true) then visible.Push(item)
        end for
        result.items = visible
    end if
    if result.DoesExist("allItems")
        visible = []
        for each item in result.allItems
            if parentalAllowed(item, req.kidsProfile = true, req.parentalUnlocked = true) then visible.Push(item)
        end for
        result.allItems = visible
    end if
    if result.DoesExist("groups")
        for each group in result.groups
            visible = []
            for each item in group.items
                if parentalAllowed(item, req.kidsProfile = true, req.parentalUnlocked = true) then visible.Push(item)
            end for
            group.items = visible
        end for
    end if
    m.top.result = result
        return
    end if
    if req.view <> "live" and req.view <> "radio" and req.view <> "filter" and base = "" then
        if result.DoesExist("items")
        visible = []
        for each item in result.items
            if parentalAllowed(item, req.kidsProfile = true, req.parentalUnlocked = true) then visible.Push(item)
        end for
        result.items = visible
    end if
    if result.DoesExist("allItems")
        visible = []
        for each item in result.allItems
            if parentalAllowed(item, req.kidsProfile = true, req.parentalUnlocked = true) then visible.Push(item)
        end for
        result.allItems = visible
    end if
    if result.DoesExist("groups")
        for each group in result.groups
            visible = []
            for each item in group.items
                if parentalAllowed(item, req.kidsProfile = true, req.parentalUnlocked = true) then visible.Push(item)
            end for
            group.items = visible
        end for
    end if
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
        if remote.Count() > 0
            result.items = remote
            if result.DoesExist("items")
        visible = []
        for each item in result.items
            if parentalAllowed(item, req.kidsProfile = true, req.parentalUnlocked = true) then visible.Push(item)
        end for
        result.items = visible
    end if
    if result.DoesExist("allItems")
        visible = []
        for each item in result.allItems
            if parentalAllowed(item, req.kidsProfile = true, req.parentalUnlocked = true) then visible.Push(item)
        end for
        result.allItems = visible
    end if
    if result.DoesExist("groups")
        for each group in result.groups
            visible = []
            for each item in group.items
                if parentalAllowed(item, req.kidsProfile = true, req.parentalUnlocked = true) then visible.Push(item)
            end for
            group.items = visible
        end for
    end if
    m.top.result = result
            return
        end if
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
            if result.DoesExist("items")
        visible = []
        for each item in result.items
            if parentalAllowed(item, req.kidsProfile = true, req.parentalUnlocked = true) then visible.Push(item)
        end for
        result.items = visible
    end if
    if result.DoesExist("allItems")
        visible = []
        for each item in result.allItems
            if parentalAllowed(item, req.kidsProfile = true, req.parentalUnlocked = true) then visible.Push(item)
        end for
        result.allItems = visible
    end if
    if result.DoesExist("groups")
        for each group in result.groups
            visible = []
            for each item in group.items
                if parentalAllowed(item, req.kidsProfile = true, req.parentalUnlocked = true) then visible.Push(item)
            end for
            group.items = visible
        end for
    end if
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
            else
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
            if result.DoesExist("items")
        visible = []
        for each item in result.items
            if parentalAllowed(item, req.kidsProfile = true, req.parentalUnlocked = true) then visible.Push(item)
        end for
        result.items = visible
    end if
    if result.DoesExist("allItems")
        visible = []
        for each item in result.allItems
            if parentalAllowed(item, req.kidsProfile = true, req.parentalUnlocked = true) then visible.Push(item)
        end for
        result.allItems = visible
    end if
    if result.DoesExist("groups")
        for each group in result.groups
            visible = []
            for each item in group.items
                if parentalAllowed(item, req.kidsProfile = true, req.parentalUnlocked = true) then visible.Push(item)
            end for
            group.items = visible
        end for
    end if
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
            encoded = series.letter
            if encoded = "#" then encoded = "%23"
            if series.extra <> invalid
                text = requestText(base + "redeflix/links-" + series.extra + ".txt")
            else
                text = requestText(base + "series-" + encoded + "-" + series.chunk + ".txt")
            end if
            if text = "" then result.error = "Não foi possível abrir os episódios."
            active = false
            episodes = {}
            for each row in rows(text)
                cols = fields(row, Chr(9))
                if Left(row, 1) = "@"
                    active = Mid(cols[0], 2) = series.name and safeGet(cols, 1, "") = series.year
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
    if req.view = "titles" and req.kind = "series"
        tax = ParseJson(ReadAsciiFile("pkg:/data/catalog-types.json"))
        ordinary = []
        for each item in result.items
            key = normalName(item.name) + "|" + item.year
            if not tax.anime.DoesExist(key) and not tax.dorama.DoesExist(key) then ordinary.Push(item)
        end for
        result.items = ordinary
    end if
    if result.DoesExist("items")
        visible = []
        for each item in result.items
            if parentalAllowed(item, req.kidsProfile = true, req.parentalUnlocked = true) then visible.Push(item)
        end for
        result.items = visible
    end if
    if result.DoesExist("allItems")
        visible = []
        for each item in result.allItems
            if parentalAllowed(item, req.kidsProfile = true, req.parentalUnlocked = true) then visible.Push(item)
        end for
        result.allItems = visible
    end if
    if result.DoesExist("groups")
        for each group in result.groups
            visible = []
            for each item in group.items
                if parentalAllowed(item, req.kidsProfile = true, req.parentalUnlocked = true) then visible.Push(item)
            end for
            group.items = visible
        end for
    end if
    m.top.result = result
end sub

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
        stamp = CreateObject("roDateTime").AsSeconds().ToStr()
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
                    file = "user-" + stamp + "-" + encoded + ".json"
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
                file = "user-" + stamp + "-" + extra + ".json"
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
    WriteAsciiFile("tmp:/user-search-manifest.json", FormatJson(files))
    WriteAsciiFile("tmp:/user-home.json", FormatJson(home))
    return ""
end function
