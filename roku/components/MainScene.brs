sub init()
    m.island = m.top.findNode("supportIsland")
    m.island.ObserveField("buttonSelected", "showSupport")
    m.welcome = m.top.findNode("sourceWelcome")
    m.top.findNode("welcomeAdd").ObserveField("buttonSelected", "welcomeSource")
    m.top.findNode("welcomeUrl").ObserveField("buttonSelected", "welcomeSource")
    m.menu = m.top.findNode("menu")
    m.grid = m.top.findNode("grid")
    m.title = m.top.findNode("title")
    m.status = m.top.findNode("status")
    m.video = m.top.findNode("video")
    m.hud = m.top.findNode("playerHud")
    m.hudIndex = 0
    m.hudTimer = m.top.findNode("playerHudTimer")
    m.hudTimer.ObserveField("fire", "hidePlayerHud")
    m.video.ObserveField("position", "updatePlayerHud")
    m.supportGroup = m.top.findNode("supportGroup")
    m.top.findNode("supportBack").ObserveField("buttonSelected", "showHome")
    m.homeGroup = m.top.findNode("homeGroup")
    m.homeRows = m.top.findNode("homeRows")
    m.searchRows = m.top.findNode("searchRows")
    m.searchKeyboard = m.top.findNode("searchKeyboard")
    m.homeRows.ObserveField("rowItemSelected", "homeSelected")
    m.searchRows.ObserveField("rowItemSelected", "searchItemSelected")
    m.searchKeyboard.ObserveField("text", "keyboardChanged")
    m.searchPage = 0
    m.searchDebounce = m.top.findNode("searchDebounce")
    m.searchDebounce.ObserveField("fire", "runSearch")
    m.top.findNode("homePlay").ObserveField("buttonSelected", "homePlay")
    m.top.findNode("homeDetails").ObserveField("buttonSelected", "homeDetails")
    m.items = []
    m.history = []
    m.page = 0
    m.kind = "live"
    m.currentRequest = {view: "live"}
    m.loadSerial = 0
    m.baseItems = []
    m.top.findNode("categoryList").ObserveField("itemSelected", "categorySelected")
    m.registry = CreateObject("roRegistrySection", "LangaTV")
    m.parentalUnlocked = false
    m.kidsProfile = (m.registry.Read("kidsProfile") = "true")
    m.reduceMotion = true
    m.latencyMode = m.registry.Read("liveLatency")
    if m.latencyMode = "" then m.latencyMode = "off"
    m.latencyClock = CreateObject("roTimespan")
    m.latencyClock.Mark()
    m.lastLatencySync = -10000
    m.video.ObserveField("position", "syncLiveLatency")
    m.favorites = ParseJson(m.registry.Read(profileKey("favorites")))
    if m.favorites = invalid then m.favorites = []
    m.progress = ParseJson(m.registry.Read(profileKey("progress")))
    if m.progress = invalid then m.progress = {}
    content = CreateObject("roSGNode", "ContentNode")
    for each text in ["Início", "Ao vivo", "Filmes", "Séries", "Animes", "Doramas", "Rádios", "Favoritos", "Buscar", "Apoiar", "Ajustes"]
        item = content.CreateChild("ContentNode")
        item.title = text
        if text = "Favoritos" then item.hdPosterUrl = "pkg:/images/menu-star.png"
        if text = "Apoiar" then item.hdPosterUrl = "pkg:/images/menu-heart.png"
    end for
    m.menu.content = content
    m.menu.jumpToItem = 0
    m.menu.ObserveField("itemSelected", "menuSelected")
    m.grid.ObserveField("itemSelected", "itemSelected")
    m.video.ObserveField("state", "videoState")
    timer = m.top.findNode("refreshTimer")
    timer.ObserveField("fire", "refreshLibrary")
    timer.control = "start"
    m.menu.SetFocus(true)
    showHome()
    if m.registry.Read("sourceUrls") <> "" then load({view: "import"}, false)
end sub

sub menuSelected()
    m.island.visible = true
    m.welcome.visible = false
    setSearchLayout(false)
    n = m.menu.itemSelected
    m.history = []
    m.supportGroup.visible = false
    if n = 0
        showHome()
        return
    end if
    m.homeGroup.visible = false
    m.searchRows.visible = false
    m.searchKeyboard.visible = false
    m.grid.visible = true
    m.title.visible = true
    m.status.visible = true
    if n = 1
        m.title.text = "Ao vivo"
        load({view: "live"}, false)
    else if n = 2 or n = 3
        m.kind = "movie"
        m.title.text = "Filmes · escolha a letra"
        if n = 3
            m.kind = "series"
            m.title.text = "Séries · escolha a letra"
        end if
        load({view: "letters", kind: m.kind}, false)
    else if n = 4 or n = 5
        category = "anime"
        m.title.text = "Animes"
        if n = 5
            category = "dorama"
            m.title.text = "Doramas"
        end if
        load({view: "category", kind: category}, false)
    else if n = 6
        m.title.text = "Rádios"
        load({view: "radio"}, false)
    else if n = 7
        m.title.text = "Favoritos"
        m.currentRequest = {view: "favorites"}
        m.items = m.favorites
        m.baseItems = m.items
        m.page = 0
        showPage()
        focusLibrary()
    else if n = 8
        showSearch()
    else if n = 9
        showSupport()
    else
        dialog = CreateObject("roSGNode", "Dialog")
        dialog.title = "LangaTV 1.5.1 · Roku"
        dialog.message = "Catálogo por seções, favoritos e retomada neste aparelho. Use Buscar para pesquisar canais, filmes, séries, animes e doramas."
        dialog.buttons = ["Minhas listas · URL", "Atualizar listas", "Menor atraso ao vivo", "Movimento reduzido", "Controle parental e perfil infantil", "Fechar"]
        dialog.ObserveField("buttonSelected", "settingsSelected")
        m.top.dialog = dialog
    end if
end sub

sub load(request as Object, remember as Boolean)
    m.welcome.visible = false
    if request.view <> "search" and request.view <> "resolve"
        m.searchRows.visible = false
        m.searchKeyboard.visible = false
        m.homeGroup.visible = false
        m.grid.visible = true
        m.title.visible = true
        m.status.visible = true
    end if
    if remember then m.history.Push({items: m.items, request: m.currentRequest, page: m.page, title: m.title.text})
    m.loadSerial = m.loadSerial + 1
    request.requestId = m.loadSerial
    if m.task <> invalid then m.task.control = "STOP"
    m.currentRequest = request
    m.status.text = "Carregando…"
    m.task = CreateObject("roSGNode", "CatalogTask")
    request.parentalUnlocked = m.parentalUnlocked
    request.kidsProfile = m.kidsProfile
    m.task.request = request
    m.task.ObserveField("result", "loaded")
    m.task.control = "RUN"
end sub

sub loaded(event as Object)
    result = event.GetData()
    if result = invalid then return
    if result.requestId <> m.loadSerial then return
    if result.view = "import"
        if result.error <> ""
            m.status.text = result.error
        else
            showHome()
        end if
        return
    end if
    if result.view = "resolve"
        if result.DoesExist("playItem") and result.playItem <> invalid
            m.playingItem = result.playItem
            m.sourceIndex = 0
            playSource()
        else
            m.status.text = "Não foi possível abrir a fonte. Tente novamente."
        end if
        return
    end if
    if result.view = "search"
        showSearchRows(result.groups)
        return
    end if
    if result.error <> ""
        m.status.text = result.error
    else
        m.items = result.items
        if result.view <> "filter" then m.baseItems = m.items
        if result.DoesExist("allItems") then m.baseItems = result.allItems
        m.page = 0
        if result.DoesExist("refreshPage") and result.refreshPage <> invalid then m.page = result.refreshPage
        if m.page * 20 >= m.items.Count() then m.page = 0
        showPage()
    end if
    focusLibrary()
end sub

sub refreshLibrary()
    if m.video.visible or m.top.dialog <> invalid or m.top.findNode("categoryPanel").visible then return
    if m.task <> invalid and m.task.state = "run" then return
    if m.currentRequest = invalid then return
    if m.currentRequest.view = "home"
        if m.registry.Read("sourceUrls") <> "" then load({view: "import"}, false)
        return
    end if
    if m.currentRequest.view = "support" or m.currentRequest.view = "favorites" or m.currentRequest.view = "search" or m.currentRequest.view = "filter" then return
    req = m.currentRequest
    req.refreshPage = m.page
    load(req, false)
end sub

sub showPage()
    filtered = []
    for each item in m.items
        if parentalAllowed(item, m.kidsProfile, m.parentalUnlocked) then filtered.Push(item)
    end for
    m.items = filtered
    content = CreateObject("roSGNode", "ContentNode")
    start = m.page * 20
    finish = start + 19
    if finish >= m.items.Count() then finish = m.items.Count() - 1
    if start <= finish
        for i = start to finish
            source = m.items[i]
            item = content.CreateChild("ContentNode")
            item.title = source.name
            item.contentType = source.type
            item.description = ""
            if source.type = "letter" then item.description = source.letter
            item.hdPosterUrl = ""
            if source.DoesExist("episodeImage") and source.episodeImage <> ""
                item.hdPosterUrl = source.episodeImage
            else if source.DoesExist("logo") and source.logo <> ""
                item.hdPosterUrl = source.logo
            end if
        end for
    end if
    m.grid.content = content
    if m.reduceMotion
        m.top.findNode("pageTransition").control = "stop"
        m.grid.opacity = 1
    else
        m.top.findNode("pageTransition").control = "start"
    end if
    pages = Int((m.items.Count() + 19) / 20)
    if pages = 0 then pages = 1
    m.status.text = m.items.Count().ToStr() + " itens · Página " + (m.page + 1).ToStr() + "/" + pages.ToStr() + " · * para opções"
end sub

function focusedItem() as Dynamic
    if m.searchRows.visible and m.searchItems <> invalid
        point = m.searchRows.rowItemFocused
        if point.Count() = 2 and point[0] < m.searchItems.Count() and point[1] < m.searchItems[point[0]].Count() then return m.searchItems[point[0]][point[1]]
    end if
    n = m.page * 20 + m.grid.itemFocused
    if n >= 0 and n < m.items.Count() then return m.items[n]
    return invalid
end function

sub itemSelected()
    item = focusedItem()
    if item = invalid then return
    chooseItem(item)
end sub

sub chooseItem(item as Object)
    if item.type = "letter"
        load({view: "titles", kind: item.kind, letter: item.letter}, true)
        m.title.text = "Letra " + item.letter
    else if item.type = "series"
        load({view: "episodes", item: item}, true)
        m.title.text = item.name
    else if item.sources = invalid and item.url = invalid
        load({view: "resolve", item: item}, false)
    else
        m.playingItem = item
        m.sourceIndex = 0
        m.hudIndex = 0
        playSource()
    end if
end sub

sub playSource()
    if not parentalAllowed(m.playingItem, m.kidsProfile, m.parentalUnlocked)
        m.status.text = "Conteúdo bloqueado pelo controle parental."
        return
    end if
    m.island.visible = false
    item = m.playingItem
    sources = item.sources
    if sources = invalid then sources = [{url: item.url, name: "Principal"}]
    if m.sourceIndex >= sources.Count()
        m.hud.visible = false
        m.hudTimer.control = "stop"
        m.status.text = "Nenhuma fonte compatível respondeu."
        m.video.visible = false
        m.island.visible = not m.searchKeyboard.visible
        focusLibrary()
        return
    end if
    src = sources[m.sourceIndex]
    if src.DoesExist("unsupported") or Instr(1, src.url, ".mpd") > 0
        m.sourceIndex = m.sourceIndex + 1
        playSource()
        return
    end if
    content = CreateObject("roSGNode", "ContentNode")
    content.title = item.name
    content.url = src.url
    format = "mp4"
    if Instr(1, src.url, ".m3u8") > 0 then format = "hls"
    if item.type = "radio" then format = "mp3"
    content.streamFormat = format
    content.AddFields({HttpCertificatesFile: "common:/certs/ca-bundle.crt", HttpSendClientCertificates: true})
    if src.DoesExist("headers")
        headers = []
        for each key in src.headers
            headers.Push(key + ": " + src.headers[key])
        end for
        content.AddFields({HttpHeaders: headers})
    end if
    m.resumePending = true
    m.video.enableLiveAvailabilityWindow = item.type = "live"
    m.video.content = content
    m.video.visible = true
    m.video.SetFocus(true)
    m.video.control = "play"
end sub

sub videoState()
    state = m.video.state
    if state = "playing" or state = "paused" or state = "buffering" then showPlayerHud()
    if state = "playing" and m.resumePending
        m.resumePending = false
        key = m.playingItem.id
        if key <> invalid and m.progress.DoesExist(key)
            position = m.progress[key]
            if position > 10 and m.playingItem.type = "movie" then m.video.seek = position
        end if
    else if state = "error"
        m.video.control = "stop"
        m.sourceIndex = m.sourceIndex + 1
        playSource()
    else if state = "finished"
        stopVideo()
    end if
end sub

sub stopVideo()
    m.island.visible = not m.searchKeyboard.visible
    m.hud.visible = false
    m.hudTimer.control = "stop"
    if m.playingItem <> invalid
        key = m.playingItem.id
        if key <> invalid
            m.progress[key] = m.video.position
            if m.video.state = "finished" then m.progress.Delete(key)
            info = ParseJson(m.registry.Read("progressInfo"))
            if info = invalid then info = {}
            info[key] = m.playingItem
            m.registry.Write("progressInfo", FormatJson(info))
            m.registry.Write(profileKey("progress"), FormatJson(m.progress))
            m.registry.Flush()
        end if
    end if
    m.video.control = "stop"
    m.video.visible = false
    focusLibrary()
end sub

sub showOptions()
    dialog = CreateObject("roSGNode", "Dialog")
    dialog.title = "Sua biblioteca"
    dialog.buttons = ["Próxima página", "Página anterior", "Favoritar / remover favorito", "Buscar nesta seleção", "Categorias", "Fechar"]
    dialog.ObserveField("buttonSelected", "optionSelected")
    m.top.dialog = dialog
end sub

sub optionSelected()
    n = m.top.dialog.buttonSelected
    m.top.dialog.close = true
    m.top.dialog = invalid
    if n = 0 and (m.page + 1) * 20 < m.items.Count()
        m.page = m.page + 1
        showPage()
    else if n = 1 and m.page > 0
        m.page = m.page - 1
        showPage()
    else if n = 2
        item = focusedItem()
        if item <> invalid and item.type <> "letter"
            nextItems = []
            found = false
            for each saved in m.favorites
                if saved.id = item.id then found = true else nextItems.Push(saved)
            end for
            if not found then nextItems.Push(item)
            m.favorites = nextItems
            m.registry.Write(profileKey("favorites"), FormatJson(m.favorites))
            m.registry.Flush()
            m.status.text = "Favoritos atualizados."
        end if
    else if n = 3
        showSearch()
        return
    else if n = 4
        showCategories()
        return
    end if
    focusLibrary()
end sub

sub showSearch()
    m.island.visible = false
    setSearchLayout(true)
    m.homeGroup.visible = false
    m.grid.visible = false
    m.title.visible = true
    m.title.text = "Buscar em todo o catálogo"
    m.status.visible = false
    m.searchKeyboard.visible = true
    m.searchRows.visible = true
    load({view: "search", query: m.searchKeyboard.text}, false)
    m.searchKeyboard.SetFocus(true)
end sub

sub keyboardChanged()
    if not m.searchKeyboard.visible then return
    m.searchPage = 0
    m.loadSerial = m.loadSerial + 1
    m.searchDebounce.control = "stop"
    m.searchDebounce.control = "start"
end sub

sub runSearch()
    if m.searchKeyboard.visible then load({view: "search", query: m.searchKeyboard.text, page: m.searchPage}, false)
end sub

sub searchPages()
    dialog = CreateObject("roSGNode", "Dialog")
    dialog.title = "Resultados · Página " + (m.searchPage + 1).ToStr()
    dialog.message = "Cada faixa mostra até 20 resultados. Use as setas para explorar e as páginas para continuar."
    dialog.buttons = ["Próxima página", "Página anterior", "Fechar"]
    dialog.ObserveField("buttonSelected", "searchPageSelected")
    m.top.dialog = dialog
end sub

sub searchPageSelected()
    selected = m.top.dialog.buttonSelected
    closeDialog()
    if selected = 0 and m.searchHasMore then m.searchPage = m.searchPage + 1
    if selected = 1 and m.searchPage > 0 then m.searchPage = m.searchPage - 1
    if selected < 2 then runSearch()
end sub

sub searchSelected()
end sub

sub closeDialog()
    if m.top.dialog <> invalid then m.top.dialog.close = true
    m.top.dialog = invalid
    focusLibrary()
end sub

function onKeyEvent(key as String, press as Boolean) as Boolean
    if not press then return false
    if m.top.dialog <> invalid
        if key = "back"
            closeDialog()
            return true
        end if
        return false
    end if
    if m.video.visible then return playerKey(key)
    if m.island.IsInFocusChain()
        if key = "up"
            focusLibrary()
            return true
        else if key = "left" or key = "back"
            m.menu.SetFocus(true)
            return true
        end if
        return false
    end if
    if key = "down" and m.island.visible
        if m.welcome.visible and (m.top.findNode("welcomeAdd").IsInFocusChain() or m.top.findNode("welcomeUrl").IsInFocusChain())
            m.island.SetFocus(true)
            return true
        end if
        if m.grid.IsInFocusChain()
            if m.grid.itemFocused >= Int((m.items.Count()-1)/5)*5
                m.island.SetFocus(true)
                return true
            end if
        end if
        if m.menu.IsInFocusChain() and m.menu.itemFocused = 10
            m.island.SetFocus(true)
            return true
        end if
    end if
    if m.top.findNode("categoryPanel").visible
        if key = "back"
            m.top.findNode("categoryPanel").visible = false
            focusLibrary()
            return true
        end if
        return false
    end if
    if key = "back" and m.supportGroup.visible
        showHome()
        return true
    end if
    if m.searchKeyboard.visible
        if key = "options"
            searchPages()
            return true
        end if
        if key = "back"
            showHome()
            return true
        end if
        if key = "right" and m.searchKeyboard.IsInFocusChain()
            if m.searchRows.content <> invalid
                if m.searchRows.content.GetChildCount() > 0 then m.searchRows.SetFocus(true)
            end if
            return true
        end if
        if key = "left" and m.searchRows.IsInFocusChain()
            point = m.searchRows.rowItemFocused
            if point.Count() < 2 then return false
            if point[1] = 0
                m.searchKeyboard.SetFocus(true)
                return true
            end if
        end if
        return false
    end if
    if m.welcome.visible
        if key = "right" and m.menu.IsInFocusChain()
            m.top.findNode("welcomeAdd").SetFocus(true)
            return true
        end if
        if key = "right" and m.top.findNode("welcomeAdd").IsInFocusChain()
            m.top.findNode("welcomeUrl").SetFocus(true)
            return true
        end if
        if key = "left" and m.top.findNode("welcomeUrl").IsInFocusChain()
            m.top.findNode("welcomeAdd").SetFocus(true)
            return true
        end if
        if key = "left" or key = "back"
            m.menu.SetFocus(true)
            return true
        end if
        return false
    end if
    if m.homeGroup.visible
        play = m.top.findNode("homePlay")
        details = m.top.findNode("homeDetails")
        if key = "right" and play.IsInFocusChain()
            details.SetFocus(true)
            return true
        end if
        if key = "left" and details.IsInFocusChain()
            play.SetFocus(true)
            return true
        end if
        if key = "down" and (play.IsInFocusChain() or details.IsInFocusChain())
            if m.homeRows.content <> invalid
                if m.homeRows.content.GetChildCount() > 0 then m.homeRows.SetFocus(true)
            end if
            return true
        end if
        if key = "up" and m.homeRows.IsInFocusChain()
            point = m.homeRows.rowItemFocused
            if point.Count() >= 2
                if point[0] = 0
                    play.SetFocus(true)
                    return true
                end if
            end if
        end if
    end if
    if key = "back"
        if m.history.Count() > 0
            previous = m.history.Pop()
            m.items = previous.items
            m.currentRequest = previous.request
            m.page = previous.page
            m.title.text = previous.title
            showPage()
            m.grid.SetFocus(true)
            return true
        else if not m.menu.IsInFocusChain()
            m.menu.SetFocus(true)
            return true
        end if
    else if key = "left"
        if m.grid.IsInFocusChain()
            if m.grid.itemFocused mod 5 <> 0 then return false
        end if
        if m.homeRows.IsInFocusChain()
            point = m.homeRows.rowItemFocused
            if point.Count() >= 2
                if point[1] > 0 then return false
            end if
        end if
        m.menu.SetFocus(true)
        return true
    else if key = "right" and m.menu.IsInFocusChain()
        focusLibrary()
        return true
    else if key = "options"
        showOptions()
        return true
    end if
    return false
end function

sub focusLibrary()
    if m.welcome.visible
        m.top.findNode("welcomeAdd").SetFocus(true)
        return
    end if
    if m.homeGroup.visible
        m.top.findNode("homeRows").SetFocus(true)
        return
    end if
    if m.searchRows.visible
        m.searchKeyboard.SetFocus(true)
        return
    end if
    if m.items.Count() > 0 then m.grid.SetFocus(true) else m.menu.SetFocus(true)
end sub

sub showCategories()
    if m.baseItems.Count() = 0 then m.baseItems = m.items
    known = {}
    groups = []
    for each item in m.baseItems
        value = item.group
        if value = invalid or value = "" then value = "Geral"
        if not known.DoesExist(value)
            groups.Push(value)
            known[value] = true
        end if
    end for
    groups.Sort()
    m.groups = [""]
    content = CreateObject("roSGNode", "ContentNode")
    content.CreateChild("ContentNode").title = "Todas as categorias"
    for each value in groups
        m.groups.Push(value)
        content.CreateChild("ContentNode").title = value
    end for
    list = m.top.findNode("categoryList")
    list.content = content
    m.top.findNode("categoryPanel").visible = true
    list.SetFocus(true)
end sub

sub categorySelected()
    index = m.top.findNode("categoryList").itemSelected
    m.top.findNode("categoryPanel").visible = false
    load({view: "filter", items: m.baseItems, query: "", group: m.groups[index]}, false)
end sub

sub showHome()
    m.island.visible = true
    setSearchLayout(false)
    m.supportGroup.visible = false
    m.currentRequest = {view: "home"}
    m.homeGroup.visible = true
    m.searchRows.visible = false
    m.searchKeyboard.visible = false
    m.grid.visible = false
    m.title.visible = false
    m.status.visible = false
    movies = ParseJson(ReadAsciiFile("tmp:/user-home.json"))
    if movies = invalid then movies = []
    info = ParseJson(m.registry.Read("progressInfo"))
    continued = []
    if info <> invalid
        for each key in info
            if m.progress.DoesExist(key) and m.progress[key] > 10 then continued.Push(info[key])
        end for
    end if
    m.homeItems = []
    groups = []
    if continued.Count() > 0
        groups.Push({title: "Continuar assistindo", items: continued})
        m.homeItems.Push(continued)
    end if
    groups.Push({title: "Explorar filmes", items: movies})
    m.homeItems.Push(movies)
    m.homeFeatured = invalid
    if continued.Count() > 0 then m.homeFeatured = continued[0]
    if m.homeFeatured = invalid and movies.Count() > 0 then m.homeFeatured = movies[0]
    m.homeRows.content = rowsContent(groups)
    pages = ParseJson(ReadAsciiFile("tmp:/user-search-manifest.json"))
    empty = pages = invalid
    if pages <> invalid then empty = pages.Count() = 0
    m.welcome.visible = empty
    m.homeGroup.visible = not empty
    if not m.reduceMotion and m.homeTitleAnimated <> true
        animation = "homeIntro"
        if empty then animation = "welcomeIntro"
        m.top.findNode(animation).control = "start"
        m.homeTitleAnimated = true
    end if
    if empty
        m.top.findNode("welcomeAdd").SetFocus(true)
    else
        m.top.findNode("homeRows").SetFocus(true)
    end if
end sub
function rowsContent(groups as Object) as Object
    content = CreateObject("roSGNode", "ContentNode")
    for each group in groups
        row = content.CreateChild("ContentNode")
        row.title = group.title
        for each item in group.items
            node = row.CreateChild("ContentNode")
            node.title = item.name
            node.hdPosterUrl = ""
            if item.logo <> invalid and item.logo <> "" then node.hdPosterUrl = item.logo
        end for
    end for
    return content
end function
sub homeSelected()
    point = m.homeRows.rowItemSelected
    if point.Count() = 2 then chooseItem(m.homeItems[point[0]][point[1]])
end sub
sub homePlay()
    if m.homeFeatured <> invalid
        chooseItem(m.homeFeatured)
    else
        editSourceUrl(0)
    end if
end sub
sub homeDetails()
    if m.homeFeatured = invalid then return
    dialog = CreateObject("roSGNode", "Dialog")
    dialog.title = m.homeFeatured.name
    dialog.message = "Selecione Assistir para abrir este título."
    dialog.buttons = ["Assistir", "Fechar"]
    dialog.ObserveField("buttonSelected", "homeDetailsSelected")
    m.top.dialog = dialog
end sub
sub homeDetailsSelected()
    selected = m.top.dialog.buttonSelected
    closeDialog()
    if selected = 0 then homePlay()
end sub
sub showSearchRows(groups as Object)
    m.searchHasMore = false
    m.searchItems = []
    for each group in groups
        if group.total > (m.searchPage + 1) * 20 then m.searchHasMore = true
        m.searchItems.Push(group.items)
    end for
    m.searchRows.content = rowsContent(groups)
    m.status.visible = true
    m.status.translation = [470,105]
    m.status.width = 750
    m.status.text = "Página " + (m.searchPage + 1).ToStr() + " · *: mais resultados e páginas"
end sub
sub searchItemSelected()
    point = m.searchRows.rowItemSelected
    if point.Count() = 2 then chooseItem(m.searchItems[point[0]][point[1]])
end sub

sub showSupport()
    m.welcome.visible = false
    m.island.visible = false
    m.currentRequest = {view: "support"}
    m.supportGroup.visible = true
    m.homeGroup.visible = false
    m.searchRows.visible = false
    m.searchKeyboard.visible = false
    m.grid.visible = false
    m.title.visible = false
    m.status.visible = false
    m.top.findNode("supportBack").SetFocus(true)
end sub

sub setSearchLayout(searching as Boolean)
    m.menu.visible = not searching
    m.top.findNode("sideRail").visible = not searching
    if searching
        m.searchPage = 0
        m.title.translation = [40,88]
        m.searchKeyboard.translation = [30,145]
        m.searchRows.translation = [470,145]
        m.searchRows.itemSize = [780,250]
    else
        m.searchDebounce.control = "stop"
        m.status.translation = [228,105]
        m.status.width = 900
        m.title.translation = [228,40]
    end if
end sub

sub settingsSelected()
    selected = m.top.dialog.buttonSelected
    closeDialog()
    if selected = 0
        editSourceUrl(0)
        return
    else if selected = 1
        m.title.text = "Atualizando suas listas"
        load({view: "import"}, false)
        return
    else if selected = 4
        showParental()
        return
    else if selected = 3
        m.reduceMotion = not m.reduceMotion
        m.registry.Write("reduceMotion", m.reduceMotion.ToStr())
        m.registry.Flush()
        dialog = CreateObject("roSGNode", "Dialog")
        dialog.title = "Movimento reduzido"
        dialog.message = "Desativado. As entradas são curtas e não se repetem."
        if m.reduceMotion then dialog.message = "Ativado. Conteúdo visível sem animações de entrada."
        dialog.buttons = ["Fechar"]
        dialog.ObserveField("buttonSelected", "closeDialog")
        m.top.dialog = dialog
        return
    else if selected = 2
        dialog = CreateObject("roSGNode", "Dialog")
        dialog.title = "Menor atraso ao vivo"
        dialog.message = "Agressivo busca ficar mais perto do ao vivo e pode pausar mais. O atraso depende da fonte e da janela disponível."
        dialog.buttons = ["Desligado", "Equilibrado", "Agressivo"]
        dialog.ObserveField("buttonSelected", "latencySelected")
        m.top.dialog = dialog
    end if
end sub
sub latencySelected()
    modes = ["off", "balanced", "aggressive"]
    m.latencyMode = modes[m.top.dialog.buttonSelected]
    m.registry.Write("liveLatency", m.latencyMode)
    m.registry.Flush()
    closeDialog()
end sub
sub syncLiveLatency()
    if m.latencyMode = "off" or m.video.state <> "playing" or m.playingItem = invalid then return
    if m.playingItem.type <> "live" then return
    now = m.latencyClock.TotalMilliseconds()
    if now - m.lastLatencySync < 10000 then return
    segment = m.video.streamingSegment
    if segment = invalid then return
    if segment.latency = invalid then return
    delay = 6
    if m.latencyMode = "aggressive" then delay = 2
    behind = segment.latency / 1000
    if behind > delay + 5
        target = m.video.position + behind - delay
        m.lastLatencySync = now
        m.video.seek = target
    end if
end sub

function timeLabel(value as Float) as String
    total = Int(value)
    if total < 0 then total = 0
    seconds = total mod 60
    minutes = Int(total / 60) mod 60
    hours = Int(total / 3600)
    label = Right("0" + minutes.ToStr(), 2) + ":" + Right("0" + seconds.ToStr(), 2)
    if hours > 0 then label = hours.ToStr() + ":" + label
    return label
end function
sub updatePlayerHud()
    if not m.video.visible then return
    duration = m.video.duration
    position = m.video.position
    m.top.findNode("playerHudTitle").text = m.playingItem.name
    if duration > 0
        m.top.findNode("playerHudTime").text = timeLabel(position) + " / " + timeLabel(duration)
        width = 1216 * position / duration
        if width > 1216 then width = 1216
        if width < 0 then width = 0
        m.top.findNode("playerHudProgress").width = width
    else
        m.top.findNode("playerHudTime").text = "AO VIVO"
        m.top.findNode("playerHudProgress").width = 0
    end if
end sub
sub showPlayerHud()
    if not m.video.visible then return
    t = theme151()
    m.hud.visible = true
    for i = 0 to 4
        m.top.findNode("hudAction" + i.ToStr()).color = t.surface1
        m.top.findNode("hudLabel" + i.ToStr()).color = t.text
    end for
    m.top.findNode("hudAction" + m.hudIndex.ToStr()).color = t.accentHi
    m.top.findNode("hudLabel" + m.hudIndex.ToStr()).color = t.accentInk
    updatePlayerHud()
    m.hudTimer.control = "stop"
    if m.video.state = "playing" then m.hudTimer.control = "start"
end sub
sub hidePlayerHud()
    if m.video.state = "playing" then m.hud.visible = false
end sub
sub seekPlayer(delta as Integer)
    target = m.video.position + delta
    if target < 0 then target = 0
    if m.video.duration > 0 and target > m.video.duration then target = m.video.duration
    m.video.seek = target
    showPlayerHud()
end sub
sub togglePlayer()
    if m.video.state = "paused" then m.video.control = "resume" else m.video.control = "pause"
    showPlayerHud()
end sub
sub selectPlayerSource(index as Integer)
    sources = m.playingItem.sources
    if sources = invalid or index < 0 or index >= sources.Count() then return
    m.sourceIndex = index
    m.top.findNode("playerHudTitle").text = m.playingItem.name + " · Trocando para Fonte " + (index + 1).ToStr() + "…"
    playSource()
end sub
sub nextPlayerSource()
    sources = m.playingItem.sources
    if sources = invalid or sources.Count() < 2 then return
    selectPlayerSource((m.sourceIndex + 1) mod sources.Count())
end sub
function playerKey(key as String) as Boolean
    if key = "back"
        stopVideo()
        return true
    end if
    if key = "play"
        togglePlayer()
        return true
    end if
    if key = "fastforward" or key = "rewind"
        delta = 10
        if key = "rewind" then delta = -10
        seekPlayer(delta)
        return true
    end if
    if key = "OK" or key = "left" or key = "right" or key = "up" or key = "down"
        if not m.hud.visible
            showPlayerHud()
            return true
        end if
        if key = "left" then m.hudIndex = (m.hudIndex + 4) mod 5
        if key = "right" then m.hudIndex = (m.hudIndex + 1) mod 5
        if key = "OK"
            if m.hudIndex = 0 then togglePlayer()
            if m.hudIndex = 1 then seekPlayer(-10)
            if m.hudIndex = 2 then seekPlayer(10)
            if m.hudIndex = 3 then nextPlayerSource()
            if m.hudIndex = 4 then stopVideo()
        end if
        if m.video.visible then showPlayerHud()
        return true
    end if
    return false
end function

sub editSourceUrl(fieldIndex as Integer)
    m.sourceEditStep = fieldIndex
    config = m.sourceDraft
    if fieldIndex = 0 or config = invalid then config = ParseJson(m.registry.Read("sourceUrls"))
    if config = invalid then config = {channels: "", movies: ""}
    m.sourceDraft = config
    dialog = CreateObject("roSGNode", "KeyboardDialog")
    dialog.title = "URL · Canais e rádios"
    dialog.text = config.channels
    if fieldIndex = 1
        dialog.title = "URL · Filmes e séries"
        dialog.text = config.movies
    end if
    dialog.buttons = ["Salvar / continuar", "Apagar", "Cancelar"]
    dialog.ObserveField("buttonSelected", "sourceUrlSelected")
    m.top.dialog = dialog
end sub
sub sourceUrlSelected()
    selected = m.top.dialog.buttonSelected
    if selected = 2
        closeDialog()
        return
    end if
    value = m.top.dialog.text.Trim()
    if selected = 1 then value = ""
    if value <> "" and Left(value, 7) <> "http://" and Left(value, 8) <> "https://"
        m.top.dialog.title = "Informe uma URL HTTP ou HTTPS"
        return
    end if
    if m.sourceEditStep = 0
        m.sourceDraft.channels = value
    else
        m.sourceDraft.movies = value
    end if
    fieldIndex = m.sourceEditStep
    closeDialog()
    if fieldIndex = 0
        editSourceUrl(1)
    else
        m.title.text = "Importando suas listas"
        load({view: "import", config: m.sourceDraft}, false)
    end if
end sub

sub welcomeSource()
    editSourceUrl(0)
end sub
function profileKey(key as String) as String
    if m.kidsProfile then return key + "Kids"
    return key
end function
sub setKidsProfile(enabled as Boolean)
    m.kidsProfile = enabled
    m.parentalUnlocked = false
    m.registry.Write("kidsProfile", enabled.ToStr())
    m.registry.Flush()
    m.favorites = ParseJson(m.registry.Read(profileKey("favorites")))
    if m.favorites = invalid then m.favorites = []
    m.progress = ParseJson(m.registry.Read(profileKey("progress")))
    if m.progress = invalid then m.progress = {}
    m.items = []
    m.baseItems = []
    m.history = []
    showHome()
end sub
sub showParental()
    dialog = CreateObject("roSGNode", "Dialog")
    dialog.title = "Controle parental"
    dialog.message = "Conteúdo adulto oculto por padrão. A liberação dura somente nesta sessão."
    profileLabel = "Usar perfil infantil"
    adultLabel = "Liberar conteúdo adulto"
    if m.parentalUnlocked then adultLabel = "Bloquear conteúdo adulto"
    if m.kidsProfile
        profileLabel = "Sair do perfil infantil"
        dialog.message = "Perfil infantil: somente conteúdos identificados como infantis. Conteúdo adulto sempre bloqueado."
    end if
    dialog.buttons = [profileLabel, adultLabel, "Criar / alterar senha", "Fechar"]
    dialog.ObserveField("buttonSelected", "parentalSelected")
    m.top.dialog = dialog
end sub
sub parentalSelected()
    selected = m.top.dialog.buttonSelected
    closeDialog()
    if selected = 3 then return
    configured = m.registry.Read("parentalSecret") <> ""
    if selected = 0
        if m.kidsProfile
            askParentalPassword("exit")
        else if configured
            setKidsProfile(true)
        else
            m.parentalCurrent = ""
            askParentalPassword("new")
        end if
    else if selected = 1
        if m.kidsProfile
            showParental()
        else if m.parentalUnlocked
            m.parentalUnlocked = false
            m.items = []
            m.baseItems = []
            m.history = []
            showHome()
        else if configured
            askParentalPassword("unlock")
        else
            m.parentalCurrent = ""
            askParentalPassword("new")
        end if
    else if configured
        askParentalPassword("current")
    else
        m.parentalCurrent = ""
        askParentalPassword("new")
    end if
end sub
sub askParentalPassword(mode as String)
    m.parentalMode = mode
    dialog = CreateObject("roSGNode", "KeyboardDialog")
    dialog.title = "Senha do responsável"
    if mode = "new" then dialog.title = "Nova senha · 4 a 64 caracteres"
    if mode = "confirm" then dialog.title = "Confirme a nova senha"
    dialog.keyboard.textEditBox.secureMode = true
    dialog.buttons = ["Confirmar", "Cancelar"]
    dialog.ObserveField("buttonSelected", "parentalPasswordSelected")
    m.top.dialog = dialog
end sub
sub parentalPasswordSelected()
    if m.top.dialog.buttonSelected = 1
        m.parentalCurrent = ""
        m.parentalNew = ""
        closeDialog()
        return
    end if
    password = m.top.dialog.text
    mode = m.parentalMode
    if Len(password) < 4 or Len(password) > 64
        m.top.dialog.title = "Use uma senha de 4 a 64 caracteres"
        return
    end if
    if mode = "current"
        m.parentalCurrent = password
        closeDialog()
        askParentalPassword("new")
        return
    end if
    if mode = "new"
        m.parentalNew = password
        closeDialog()
        askParentalPassword("confirm")
        return
    end if
    if mode = "confirm" and password <> m.parentalNew
        m.top.dialog.title = "As senhas não coincidem"
        return
    end if
    closeDialog()
    request = {action: mode, password: password, newPassword: ""}
    if mode = "confirm" then request = {action: "setup", password: m.parentalCurrent, newPassword: password}
    m.parentalCurrent = ""
    m.parentalNew = ""
    m.parentalTask = CreateObject("roSGNode", "ParentalTask")
    m.parentalTask.request = request
    m.parentalTask.ObserveField("result", "parentalDone")
    m.parentalTask.control = "RUN"
    m.status.text = "Verificando senha…"
end sub
sub parentalDone(event as Object)
    result = event.GetData()
    m.parentalTask.request = {}
    if not result.success
        m.status.text = result.error
        dialog = CreateObject("roSGNode", "Dialog")
        dialog.title = "Controle parental"
        dialog.message = result.error
        dialog.buttons = ["Fechar"]
        dialog.ObserveField("buttonSelected", "closeDialog")
        m.top.dialog = dialog
        return
    end if
    if result.action = "exit"
        setKidsProfile(false)
    else
        m.parentalUnlocked = result.action = "unlock"
        m.items = []
        m.baseItems = []
        m.history = []
        showHome()
    end if
end sub
