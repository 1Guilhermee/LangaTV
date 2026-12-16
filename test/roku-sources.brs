sub check(value as Boolean, label as String)
    if not value
        print "FAIL: " + label
        stop
    end if
    print "PASS: " + label
end sub

' Rede simulada: só endereços fictícios de example.com.
function downloadFile(url as String, path as String) as String
    if m.downloads.DoesExist(url)
        CopyFile(m.downloads[url], path)
        return ""
    end if
    if m.fixtures.DoesExist(url)
        WriteAsciiFile(path, m.fixtures[url])
        return ""
    end if
    return "Não foi possível baixar a lista M3U. Os dados anteriores foram mantidos."
end function

function requestText(url as String) as String
    m.requests = m.requests + 1
    m.urls.Push(url)
    if Instr(1, url, "username=grande") > 0
        if Instr(1, url, "action=get_live_categories") > 0 then return "[{" + q("category_id") + ":1},{" + q("category_id") + ":2}]"
        if Instr(1, url, "action=get_live_streams&category_id=1") > 0 then return ReadAsciiFile("pkg:/.data/roku-xtream-big.json")
        if Instr(1, url, "action=get_live_streams") > 0 then return "[{" + q("stream_id") + ":9," + q("name") + ":" + q("Extra") + "}]"
        if Instr(1, url, "action=") > 0 then return "[]"
    end if
    if m.fixtures.DoesExist(url) then return m.fixtures[url]
    if Instr(1, url, "player_api.php") = 0 then return ""
    if Instr(1, url, "action=get_live_categories") > 0 then return "[{" + q("category_id") + ":1," + q("category_name") + ":" + q("Notícias") + "},{" + q("category_id") + ":" + q("2") + "," + q("category_name") + ":" + q("Esportes") + "}]"
    if Instr(1, url, "action=get_live_streams&category_id=1") > 0 then return "[{" + q("stream_id") + ":11," + q("name") + ":" + q("Canal Exemplo") + "," + q("category_id") + ":" + q("1") + "," + q("stream_icon") + ":" + q("http://example.com/c.png") + "}]"
    if Instr(1, url, "action=get_live_streams&category_id=2") > 0 then return "[{" + q("stream_id") + ":12," + q("name") + ":" + q("Esporte Exemplo") + "," + q("category_id") + ":" + q("2") + "}]"
    if Instr(1, url, "action=get_live_streams") > 0 then return ""
    if Instr(1, url, "action=get_vod_categories") > 0 then return "[]"
    if Instr(1, url, "action=get_vod_streams") > 0 then return "[{" + q("stream_id") + ":22," + q("name") + ":" + q("Filme Exemplo") + "," + q("container_extension") + ":" + q("mkv") + "}]"
    if Instr(1, url, "action=get_series_categories") > 0 then return "[]"
    if Instr(1, url, "action=get_series_info") > 0 then return "{" + q("episodes") + ":{" + q("2") + ":[{" + q("id") + ":" + q("902") + "," + q("episode_num") + ":1," + q("season") + ":2," + q("title") + ":" + q("Volta") + "}]," + q("1") + ":[{" + q("id") + ":" + q("901") + "," + q("episode_num") + ":1," + q("season") + ":1," + q("container_extension") + ":" + q("mp4") + "}]}}"
    if Instr(1, url, "action=get_series") > 0 then return "[{" + q("series_id") + ":33," + q("name") + ":" + q("Série Exemplo") + "," + q("cover") + ":" + q("http://example.com/s.png") + "}]"
    if Instr(1, url, "password=errada") > 0 then return "{" + q("user_info") + ":{" + q("auth") + ":0}}"
    return "{" + q("user_info") + ":{" + q("auth") + ":1}}"
end function

function q(text as String) as String
    return Chr(34) + text + Chr(34)
end function

function m3uFixture() as String
    nl = Chr(10)
    t = "#EXTM3U" + nl
    t = t + "#EXTINF:-1 tvg-name=" + q("Canal Um") + " tvg-logo=" + q("http://example.com/1.png") + " group-title=" + q("Notícias") + ",Canal Um" + nl + "http://example.com/live/1.m3u8" + nl
    t = t + "#EXTINF:-1 group-title=" + q("Notícias") + ",Canal Um" + nl + "http://example.com/live/1b.m3u8" + nl
    t = t + "#EXTINF:7200 group-title=" + q("Filmes Ação") + ",Filme Teste" + nl + "http://example.com/vod/f.mp4" + nl
    t = t + "#EXTINF:-1 group-title=" + q("Séries") + ",Série Teste S01E02" + Chr(13) + nl + "http://example.com/vod/s.mkv" + nl
    t = t + "#EXTINF:-1 group-title=" + q("Rádios FM") + ",Rádio Teste" + nl + "http://example.com/radio.mp3" + nl
    t = t + "#EXTINF:-1 tvg-name=" + q("Sem Vírgula") + "," + nl + "https://example.com/x.ts" + nl
    t = t + "#EXTINF:0,Arquivo" + nl + "http://example.com/clip.avi?t=1" + nl
    return t
end function

function libraryFiles() as Integer
    total = 0
    for each name in ListDir("tmp:/")
        if Left(name, 5) = "user-" or Left(name, 5) = "list-" then total = total + 1
    end for
    return total
end function

sub main()
    m.requests = 0
    m.urls = []
    m.fixtures = {}
    m.downloads = {}

    ' Parser M3U
    parsed = parseM3U(m3uFixture(), "t1", 100)
    check(parsed.error = "", "m3u sem erro")
    check(parsed.items.Count() = 6, "m3u junta duplicados: " + parsed.items.Count().ToStr())
    live = parsed.items[0]
    check(live.type = "live" and live.group = "Notícias" and live.logo = "http://example.com/1.png", "m3u canal com grupo e logo")
    check(live.sources.Count() = 2, "m3u duplicado vira segunda fonte")
    check(parsed.items[1].category = "movie", "m3u filme por grupo")
    check(parsed.items[2].category = "series" and parsed.items[2].type = "movie" and parsed.items[2].sources[0].url = "http://example.com/vod/s.mkv", "m3u episódio S01E02 toca direto")
    check(parsed.items[3].type = "radio" and parsed.items[3].url = "http://example.com/radio.mp3", "m3u rádio por grupo")
    check(parsed.items[4].name = "Sem Vírgula" and parsed.items[4].group = "Geral", "m3u usa tvg-name e grupo Geral")
    check(parsed.items[5].category = "movie", "m3u filme por extensão")
    check(parseM3U("http://example.com/a.ts", "t1", 10).error = "O arquivo não é uma lista M3U válida (#EXTM3U).", "m3u sem cabeçalho")
    check(parseM3U("#EXTM3U" + Chr(10) + "#EXTINF:-1,X" + Chr(10) + "rtmp://example.com/x", "t1", 10).error = "A lista não contém endereços HTTP/HTTPS reproduzíveis.", "m3u sem http")
    small = parseM3U(m3uFixture(), "t1", 3)
    check(small.truncated and small.items.Count() = 3, "m3u respeita limite")
    check(Instr(1, sourceLimitNotice(20000), "20000") > 0, "aviso de limite")

    ' Xtream
    cfg = {server: "example.com:8080/", username: "user 1", password: "p@ss/w"}
    check(xtreamBase(cfg.server) = "http://example.com:8080", "xtream base")
    check(xtreamBase("https://example.com/player_api.php") = "https://example.com", "xtream base sem player_api")
    check(xtreamApiUrl(cfg, "get_live_streams", "") = "http://example.com:8080/player_api.php?username=user%201&password=p%40ss%2Fw&action=get_live_streams", "xtream api codifica credenciais")
    check(xtreamStreamUrl(cfg, "live", "11", "") = "http://example.com:8080/live/user%201/p%40ss%2Fw/11.m3u8", "xtream url ao vivo")
    check(xtreamStreamUrl(cfg, "movie", "22", "mkv") = "http://example.com:8080/movie/user%201/p%40ss%2Fw/22.mkv", "xtream url filme")
    check(xtreamStreamUrl(cfg, "series", "901", "") = "http://example.com:8080/series/user%201/p%40ss%2Fw/901.mp4", "xtream url episódio")
    vod = xtreamItems(cfg, "movie", ParseJson("[{" + q("stream_id") + ":22," + q("name") + ":" + q("F") + "," + q("category_id") + ":" + q("5") + "}]"), ParseJson("[{" + q("category_id") + ":" + q("5") + "," + q("category_name") + ":" + q("Ação") + "}]"), "x1", 10)
    check(vod.items.Count() = 1 and vod.items[0].group = "Ação" and vod.items[0].id = "x:x1:m:22", "xtream filme com categoria")
    eps = xtreamEpisodes(cfg, ParseJson(requestText("http://example.com/player_api.php?action=get_series_info")), {id: "x:x1:s:33", name: "S", logo: "http://example.com/s.png"})
    check(eps.Count() = 2 and eps[0].season = 1 and eps[1].group = "Temporada 2", "xtream episódios por temporada")
    check(eps[0].name = "T1 · E1 · Episódio 1", "xtream título padrão")

    ' Importação, limpeza de tmp: e índice
    WriteAsciiFile("tmp:/user-1700000000-A.json", "[]")
    WriteAsciiFile("tmp:/user-1700000001-animes.json", "[]")
    m.fixtures["http://example.com/lista.m3u"] = m3uFixture()
    lists = [{id: "m1", type: "m3u", name: "Lista M3U 1", url: "http://example.com/lista.m3u"}, {id: "x1", type: "xtream", name: "Xtream 1", server: "http://example.com", username: "u", password: "segredo"}]
    empty = {channels: "", movies: ""}
    report = importSources(empty, lists, "")
    check(report.error = "", "importa m3u e xtream: " + report.error)
    check(tmpText("tmp:/user-1700000000-A.json") = "" and libraryFiles() = 6, "apaga arquivos antigos de tmp: " + libraryFiles().ToStr())
    check(storedListItems("live").Count() = 4, "canais das listas, xtream por categoria")
    whole = 0
    for each url in m.urls
        if Right(url, 23) = "action=get_live_streams" then whole = whole + 1
    end for
    check(whole = 0, "xtream ao vivo nunca baixa o catálogo inteiro")
    check(tmpText("tmp:/list-m1-raw.m3u") = "", "arquivo M3U bruto apagado")
    check(storedListItems("series").Count() = 2, "séries das listas")
    result = {items: []}
    searchCatalog({view: "search", query: "exemplo"}, result)
    check(result.groups.Count() = 3, "busca encontra canal, filme e série xtream")
    bad = importSources(empty, [lists[0], lists[1], {id: "x2", type: "xtream", name: "Xtream 2", server: "http://example.com", username: "u", password: "errada"}], "x2")
    check(bad.error = "Xtream 2: Usuário ou senha não autorizado pelo servidor Xtream." and libraryFiles() = 6, "xtream recusado mantém as outras listas")

    ' Horas de uso: muitas atualizações e buscas sem crescer tmp: nem reconstruir o índice a cada busca.
    baseline = libraryFiles()
    builds = m.searchBuilds
    for cycle = 1 to 200
        importSources(empty, lists, "")
        for each text in ["canal", "filme", "série", ""]
            result = {items: []}
            searchCatalog({view: "search", query: text}, result)
        end for
        result = {items: []}
        searchCatalog({view: "category", kind: "movie"}, result)
    end for
    check(libraryFiles() = baseline, "tmp: estável após 200 ciclos: " + libraryFiles().ToStr())
    check(m.searchBuilds - builds = 200, "índice montado uma vez por importação: " + (m.searchBuilds - builds).ToStr())
    removed = importSources(empty, [lists[0]], "-")
    check(libraryFiles() = 5 and storedListItems("series").Count() = 1, "remover lista apaga os arquivos dela")

    ' Listas grandes: M3U lido do disco em blocos e Xtream por categoria, ambos com limite
    m.downloads["http://example.com/grande.m3u"] = "pkg:/.data/roku-big.m3u"
    big = [{id: "g1", type: "m3u", name: "Grande", url: "http://example.com/grande.m3u"}, {id: "g2", type: "xtream", name: "Grande X", server: "http://example.com", username: "grande", password: "x"}]
    report = importSources(empty, big, "")
    check(report.error = "" and report.notice = sourceLimitNotice(20000), "listas grandes avisam o limite: " + report.error)
    state = readJsonFile("tmp:/user-sources.json", {})
    check(state.g1.files.Count() = 10 and state.g2.files.Count() = 10, "blocos de 2000 gravados: " + state.g1.files.Count().ToStr() + "/" + state.g2.files.Count().ToStr())
    lastPage = readJsonFile("tmp:/" + state.g1.files[9], [])
    check(lastPage.Count() = 2000 and lastPage[1999].name = "Canal ação 19999" and lastPage[1999].dedupe = invalid, "nomes com acento intactos entre blocos de 256 KB")
    check(readJsonFile("tmp:/" + state.g1.files[0], [])[0].sources.Count() = 2, "duplicado no mesmo bloco vira segunda fonte")
    check(tmpText("tmp:/list-g1-raw.m3u") = "", "M3U grande bruto apagado")
    skipped = true
    for each url in m.urls
        if Instr(1, url, "username=grande") > 0 and Instr(1, url, "category_id=2") > 0 then skipped = false
    end for
    check(skipped, "xtream para de pedir categorias ao atingir o limite")
    CopyFile("pkg:/.data/roku-big.m3u", "tmp:/teto.m3u")
    check(m3uImportFile("tmp:/teto.m3u", "t9", 20000, 300000).error = m3uTooBig(), "M3U acima do teto seguro recusado")
    check(tmpText("tmp:/teto.m3u") = "", "M3U recusado também é apagado")
    importSources(empty, lists, "")

    ' Cancelamento: espera curta interrompida por STOP/substituição
    transfer = {cancelled: false, AsyncCancel: sub()
        m.cancelled = true
    end sub}
    port = CreateObject("roMessagePort")
    m.top = {cancel: true}
    clock = CreateObject("roTimespan")
    clock.Mark()
    check(waitTransfer(port, transfer, 30000) = invalid and transfer.cancelled and clock.TotalMilliseconds() < 1000, "cancelado sai na hora e chama AsyncCancel")
    CopyFile("pkg:/.data/roku-big.m3u", "tmp:/cancel.m3u")
    check(m3uImportFile("tmp:/cancel.m3u", "c1", 20000, m3uByteCap()).error = cancelledMessage(), "leitura em blocos para quando cancelada")
    check(xtreamImport(lists[1], 20000).error = cancelledMessage(), "xtream cancelado entre categorias")
    m.top = {cancel: false}
    transfer.cancelled = false
    clock.Mark()
    check(waitTransfer(port, transfer, 600) = invalid and transfer.cancelled and clock.TotalMilliseconds() >= 500, "tempo esgotado em passos de 250 ms")
    m.top = invalid

    ' Uma tarefa por vez
    check(taskPlan(invalid, {view: "live"}) = "create", "cria a primeira tarefa")
    check(taskPlan({state: "stop", request: {view: "live"}}, {view: "radio"}) = "reuse", "reaproveita tarefa parada")
    check(taskPlan({state: "run", request: {view: "live"}}, {view: "radio"}) = "replace", "troca tarefa em andamento")
    check(taskPlan({state: "run", request: {view: "import"}}, {view: "import"}) = "skip", "não empilha importação")
    check(taskPlan({state: "run", request: {view: "import"}}, {view: "import", only: "m1"}) = "replace", "atualizar uma lista substitui")

    ' Filtro parental único
    filtered = {items: [{name: "A", group: "Adultos"}, {name: "B", group: "Notícias"}], groups: [{items: [{name: "C", group: "XXX"}]}]}
    filterResult(filtered, {kidsProfile: false, parentalUnlocked: false})
    check(filtered.items.Count() = 1 and filtered.groups[0].items.Count() = 0, "filtro parental em itens e grupos")
    print "ROKU_SOURCES_OK"
end sub
