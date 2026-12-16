' Parsers de M3U e Xtream Codes. Funções puras: sem rede, sem registro, sem arquivos.

function sourceItemLimit() as Integer
    return 20000
end function

function sourceLimitNotice(limit as Integer) as String
    return "A lista tem mais de " + limit.ToStr() + " itens. Foram importados os primeiros " + limit.ToStr() + "."
end function

function valueText(value as Dynamic) as String
    if value = invalid then return ""
    kind = Type(value)
    if kind = "String" or kind = "roString" then return value
    if kind = "Integer" or kind = "roInteger" or kind = "LongInteger" or kind = "roLongInteger" then return value.ToStr()
    if kind = "Float" or kind = "roFloat" or kind = "Double" or kind = "roDouble" then return Int(value).ToStr()
    if kind = "Boolean" or kind = "roBoolean" then return value.ToStr()
    return ""
end function

function m3uAttr(line as String, key as String) as String
    marker = key + "=" + Chr(34)
    at = Instr(1, line, marker)
    if at = 0 then return ""
    start = at + Len(marker)
    finish = Instr(start, line, Chr(34))
    if finish = 0 then return ""
    return Mid(line, start, finish - start).Trim()
end function

function m3uRules() as Object
    if m.m3uRuleSet = invalid
        m.m3uRuleSet = {
            radio: CreateObject("roRegex", "radio|rádio", "i"),
            seriesGroup: CreateObject("roRegex", "s[eé]ri|temporada", "i"),
            episode: CreateObject("roRegex", "S\d+E\d+", "i"),
            movieGroup: CreateObject("roRegex", "filme|movie|vod", "i"),
            movieFile: CreateObject("roRegex", "\.(mp4|mkv|avi)(\?|$)", "i")
        }
    end if
    return m.m3uRuleSet
end function

' Mesma regra de lib/media.cjs.
function m3uType(group as String, name as String, url as String, duration as Float, radio as Boolean) as String
    r = m3uRules()
    if radio or r.radio.IsMatch(group) then return "radio"
    if r.seriesGroup.IsMatch(group) or r.episode.IsMatch(name) then return "series"
    if r.movieGroup.IsMatch(group) or r.movieFile.IsMatch(url) or duration > 0 then return "movie"
    return "live"
end function

function m3uInfo(line as String) as Object
    lastComma = 0
    at = Instr(1, line, ",")
    while at > 0
        lastComma = at
        at = Instr(at + 1, line, ",")
    end while
    name = ""
    if lastComma > 0 then name = Mid(line, lastComma + 1).Trim()
    if name = "" then name = m3uAttr(line, "tvg-name")
    head = Mid(line, 9)
    cut = Len(head) + 1
    for each sep in [" ", ","]
        p = Instr(1, head, sep)
        if p > 0 and p < cut then cut = p
    end for
    return {name: name, group: m3uAttr(line, "group-title"), logo: m3uAttr(line, "tvg-logo"), radio: m3uAttr(line, "radio") = "true", duration: Val(Left(head, cut - 1))}
end function

function m3uParser(listId as String, limit as Integer) as Object
    return {listId: listId, limit: limit, items: [], known: {}, pending: invalid, extGroup: "", count: 0, truncated: false}
end function

' Processa linhas completas; o chamador garante que o texto termina em fim de linha.
sub m3uFeed(p as Object, text as String)
    total = Len(text)
    cursor = 1
    while cursor <= total and not p.truncated
        nl = Instr(cursor, text, Chr(10))
        if nl = 0 then nl = total + 1
        m3uLine(p, Mid(text, cursor, nl - cursor).Replace(Chr(13), "").Trim())
        cursor = nl + 1
    end while
end sub

sub m3uLine(p as Object, line as String)
    if Left(line, 8) = "#EXTINF:"
        p.pending = m3uInfo(line)
    else if Left(line, 8) = "#EXTGRP:"
        p.extGroup = Mid(line, 9).Trim()
    else if Left(line, 7) = "http://" or Left(line, 8) = "https://"
        info = p.pending
        p.pending = invalid
        if info = invalid then info = {name: "", group: "", logo: "", radio: false, duration: 0}
        group = info.group
        if group = "" then group = p.extGroup
        if group = "" then group = "Geral"
        name = info.name
        if name = "" then name = "Item " + (p.count + 1).ToStr()
        key = normalName(group) + ":" + normalName(name)
        existing = p.known[key]
        if existing <> invalid
            if Type(existing) = "roAssociativeArray" and existing.sources <> invalid then existing.sources.Push({url: line, name: "Fonte " + (existing.sources.Count() + 1).ToStr()})
            return
        end if
        if p.count >= p.limit
            p.truncated = true
            return
        end if
        kind = m3uType(group, name, line, info.duration, info.radio)
        item = {id: "m:" + p.listId + ":" + key, dedupe: key, name: name, type: kind, category: kind, group: group, logo: info.logo, searchName: normalName(name)}
        if kind = "radio"
            item.url = line
        else
            ' Episódios avulsos de M3U tocam direto; a categoria mantém o rótulo Série.
            if kind = "series" then item.type = "movie"
            item.sources = [{url: line, name: "Principal"}]
        end if
        p.known[key] = item
        p.items.Push(item)
        p.count = p.count + 1
    end if
end sub

function parseM3U(text as String, listId as String, limit as Integer) as Object
    out = {items: [], error: "", truncated: false}
    if Instr(1, Left(text, 2048), "#EXTM3U") = 0
        out.error = "O arquivo não é uma lista M3U válida (#EXTM3U)."
        return out
    end if
    p = m3uParser(listId, limit)
    m3uFeed(p, text)
    for each item in p.items
        item.Delete("dedupe")
    end for
    out.items = p.items
    out.truncated = p.truncated
    if out.items.Count() = 0 then out.error = "A lista não contém endereços HTTP/HTTPS reproduzíveis."
    return out
end function

function urlEncode(value as String) as String
    out = ""
    for i = 1 to Len(value)
        ch = Mid(value, i, 1)
        code = Asc(ch)
        if (code >= 48 and code <= 57) or (code >= 65 and code <= 90) or (code >= 97 and code <= 122) or ch = "-" or ch = "_" or ch = "." or ch = "~"
            out = out + ch
        else if code < 128
            out = out + "%" + hexByte(code)
        else if code < 2048
            out = out + "%" + hexByte(192 + Int(code / 64)) + "%" + hexByte(128 + (code mod 64))
        else
            out = out + "%" + hexByte(224 + Int(code / 4096)) + "%" + hexByte(128 + (Int(code / 64) mod 64)) + "%" + hexByte(128 + (code mod 64))
        end if
    end for
    return out
end function

function hexByte(code as Integer) as String
    digits = "0123456789ABCDEF"
    return Mid(digits, Int(code / 16) + 1, 1) + Mid(digits, (code mod 16) + 1, 1)
end function

function xtreamBase(server as String) as String
    base = server.Trim()
    if base = "" then return ""
    if Left(base, 7) <> "http://" and Left(base, 8) <> "https://" then base = "http://" + base
    at = Instr(1, base, "/player_api.php")
    if at > 0 then base = Left(base, at - 1)
    while Right(base, 1) = "/"
        base = Left(base, Len(base) - 1)
    end while
    return base
end function

function xtreamApiUrl(cfg as Object, action as String, extra as String) as String
    url = xtreamBase(cfg.server) + "/player_api.php?username=" + urlEncode(cfg.username) + "&password=" + urlEncode(cfg.password)
    if action <> "" then url = url + "&action=" + action
    return url + extra
end function

' kind: live, movie ou series. Mesmo formato de lib/media.cjs.
function xtreamStreamUrl(cfg as Object, kind as String, id as String, extension as String) as String
    ext = extension
    if ext = ""
        ext = "mp4"
        if kind = "live" then ext = "m3u8"
    end if
    return xtreamBase(cfg.server) + "/" + kind + "/" + urlEncode(cfg.username) + "/" + urlEncode(cfg.password) + "/" + id + "." + ext
end function

function xtreamCategoryNames(categories as Dynamic) as Object
    names = {}
    if Type(categories) <> "roArray" then return names
    for each c in categories
        if Type(c) = "roAssociativeArray" then names[valueText(c.category_id)] = valueText(c.category_name)
    end for
    return names
end function

' kind: live, movie ou series. Devolve {items, truncated}.
function xtreamItems(cfg as Object, kind as String, streams as Dynamic, categories as Dynamic, listId as String, limit as Integer) as Object
    out = {items: [], truncated: false}
    if Type(streams) <> "roArray" then return out
    names = xtreamCategoryNames(categories)
    for each s in streams
        if Type(s) = "roAssociativeArray"
            if out.items.Count() >= limit
                out.truncated = true
                exit for
            end if
            group = names[valueText(s.category_id)]
            if group = invalid or group = "" then group = "Geral"
            name = valueText(s.name)
            if kind = "series"
                id = valueText(s.series_id)
                item = {id: "x:" + listId + ":s:" + id, name: name, type: "series", category: "series", group: group, logo: valueText(s.cover), xtream: {list: listId, series: id}}
                plot = valueText(s.plot)
                if plot <> "" then item.description = plot
                year = valueText(s.year)
                if year <> "" then item.year = year
            else
                id = valueText(s.stream_id)
                item = {id: "x:" + listId + ":" + Left(kind, 1) + ":" + id, name: name, type: kind, category: kind, group: group, logo: valueText(s.stream_icon)}
                item.sources = [{url: xtreamStreamUrl(cfg, kind, id, valueText(s.container_extension)), name: "Principal"}]
            end if
            if id <> "" and name <> ""
                item.searchName = normalName(name)
                out.items.Push(item)
            end if
        end if
    end for
    return out
end function

' Episódios de get_series_info no formato que showEpisodes usa.
function xtreamEpisodes(cfg as Object, info as Dynamic, series as Object) as Object
    items = []
    if Type(info) <> "roAssociativeArray" or Type(info.episodes) <> "roAssociativeArray" then return items
    seasons = []
    for each key in info.episodes
        seasons.Push(key)
    end for
    for i = 0 to seasons.Count() - 2
        for j = i + 1 to seasons.Count() - 1
            if Val(seasons[j]) < Val(seasons[i])
                tmp = seasons[i]
                seasons[i] = seasons[j]
                seasons[j] = tmp
            end if
        end for
    end for
    for each key in seasons
        list = info.episodes[key]
        if Type(list) = "roArray"
            for each e in list
                if Type(e) = "roAssociativeArray"
                    season = valueText(e.season)
                    if season = "" then season = key
                    number = valueText(e.episode_num)
                    title = valueText(e.title)
                    if title = "" then title = "Episódio " + number
                    item = {id: series.id + ":" + season + ":" + number, name: "T" + season + " · E" + number + " · " + title, type: "movie", season: Val(season), episode: Val(number), group: "Temporada " + season, seriesName: series.name, episodeTitle: title}
                    item.sources = [{url: xtreamStreamUrl(cfg, "series", valueText(e.id), valueText(e.container_extension)), name: "Principal"}]
                    if series.logo <> invalid and series.logo <> ""
                        item.logo = series.logo
                        item.seriesImage = series.logo
                    end if
                    if Type(e.info) = "roAssociativeArray"
                        image = valueText(e.info.movie_image)
                        if Left(image, 4) = "http"
                            item.logo = image
                            item.episodeImage = image
                        end if
                        plot = valueText(e.info.plot)
                        if plot <> "" then item.description = plot
                    end if
                    items.Push(item)
                end if
            end for
        end if
    end for
    return items
end function
