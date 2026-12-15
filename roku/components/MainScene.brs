' LangaTV 1.5.1 · Roku. Redesenho: menu lateral de texto, topo com perfil, Início com destaque,
' Busca com teclado de teclas separadas, Detalhes, Episódios, player em 3 fileiras e Configurações em 6 categorias.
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
    m.hint = m.top.findNode("hint")
    m.video = m.top.findNode("video")
    m.hud = m.top.findNode("playerHud")
    m.hudIndex = 1
    m.hudRow = 2
    m.hudTopIndex = 0
    m.sourcePanel = m.top.findNode("sourcePanel")
    m.sourceList = m.top.findNode("sourceList")
    m.sourceList.ObserveField("itemSelected", "panelSelected")
    m.hudTimer = m.top.findNode("playerHudTimer")
    m.hudTimer.ObserveField("fire", "hidePlayerHud")
    m.video.ObserveField("position", "updatePlayerHud")
    m.supportGroup = m.top.findNode("supportGroup")
    m.top.findNode("supportBack").ObserveField("buttonSelected", "showHome")
    m.homeGroup = m.top.findNode("homeGroup")
    m.homeRows = m.top.findNode("homeRows")
    m.searchRows = m.top.findNode("searchRows")
    m.searchKeyboard = m.top.findNode("searchKeyboard")
    m.searchGroup = m.top.findNode("searchGroup")
    m.searchFilters = m.top.findNode("searchFilters")
    m.searchFilters.ObserveField("itemSelected", "searchFilterSelected")
    m.searchFilter = 0
    m.searchGroups = []
    m.searchScopeItems = invalid
    m.homeRows.ObserveField("rowItemSelected", "homeSelected")
    m.searchRows.ObserveField("rowItemSelected", "searchItemSelected")
    m.searchKeyboard.ObserveField("text", "keyboardChanged")
    m.searchKeyboard.ObserveField("submit", "searchSubmitted")
    m.searchPage = 0
    m.searchDebounce = m.top.findNode("searchDebounce")
    m.searchDebounce.ObserveField("fire", "runSearch")
    m.top.findNode("homePlay").ObserveField("buttonSelected", "homePlay")
    m.top.findNode("homeDetails").ObserveField("buttonSelected", "homeDetails")
    m.detailsGroup = m.top.findNode("detailsGroup")
    m.top.findNode("detailsMore").ObserveField("buttonSelected", "showReadMore")
    m.top.findNode("detailsWatch").ObserveField("buttonSelected", "detailsWatch")
    m.top.findNode("detailsFavorite").ObserveField("buttonSelected", "detailsFavorite")
    m.readMore = m.top.findNode("readMorePanel")
    m.episodesGroup = m.top.findNode("episodesGroup")
    m.seasonTabs = m.top.findNode("seasonTabs")
    m.episodeList = m.top.findNode("episodeList")
    m.seasonTabs.ObserveField("itemFocused", "seasonFocused")
    m.episodeList.ObserveField("itemFocused", "episodeFocused")
    m.episodeList.ObserveField("itemSelected", "episodeSelected")
    m.settingsGroup = m.top.findNode("settingsGroup")
    m.settingsCategories = m.top.findNode("settingsCategories")
    m.settingsOptions = m.top.findNode("settingsOptions")
    m.settingsCategories.ObserveField("itemFocused", "settingsCategoryFocused")
    m.settingsCategories.ObserveField("itemSelected", "settingsCategorySelected")
    m.settingsOptions.ObserveField("itemSelected", "settingsOptionSelected")
    m.settingsCategory = 0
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
    m.reduceMotion = (m.registry.Read("reduceMotion") <> "false")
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
    for each text in ["Início", "Ao vivo", "Filmes", "Séries", "Animes", "Doramas", "Rádios", "Favoritos", "Busca", "Minhas listas", "Configurações", "Apoiar"]
        item = content.CreateChild("ContentNode")
        item.title = text
        item.AddFields({active: false})
    end for
    m.menu.content = content
    m.menu.jumpToItem = 0
    m.menu.ObserveField("itemSelected", "menuSelected")
    m.grid.ObserveField("itemSelected", "itemSelected")
    m.video.ObserveField("state", "videoState")
    timer = m.top.findNode("refreshTimer")
    timer.ObserveField("fire", "refreshLibrary")
    timer.control = "start"
    updateProfileLabel()
    setActiveMenu(0)
    m.menu.SetFocus(true)
    m.launchSplash = m.top.findNode("launchSplash")
    m.launchSplash.reduceMotion = m.reduceMotion
    m.launchSplash.observeField("done", "launchSplashDone")
    m.launchSplash.callFunc("play")
    showHome()
    if m.registry.Read("sourceUrls") <> "" then load({view: "import"}, false)
end sub

sub launchSplashDone()
    if m.launchSplash.done then focusLibrary()
end sub

sub setActiveMenu(index as Integer)
    m.activeMenu = index
    content = m.menu.content
    if content = invalid then return
    for i = 0 to content.GetChildCount() - 1
        content.GetChild(i).active = (i = index)
    end for
end sub

sub updateProfileLabel()
    label = m.top.findNode("profileLabel")
    if m.kidsProfile then label.text = "Infantil" else label.text = "Principal"
end sub

sub hideScreens()
    m.welcome.visible = false
    m.homeGroup.visible = false
    m.grid.visible = false
    m.title.visible = false
    m.status.visible = false
    m.hint.visible = false
    m.detailsGroup.visible = false
    m.episodesGroup.visible = false
    m.searchGroup.visible = false
    m.searchRows.visible = false
    m.searchKeyboard.visible = false
    m.settingsGroup.visible = false
    m.supportGroup.visible = false
    m.readMore.visible = false
    m.top.findNode("categoryPanel").visible = false
    m.island.visible = false
    m.searchDebounce.control = "stop"
end sub

sub showLibraryView()
    hideScreens()
    m.grid.visible = true
    m.title.visible = true
    m.status.visible = true
    m.hint.visible = true
    m.island.visible = true
end sub

sub menuSelected()
    n = m.menu.itemSelected
    m.history = []
    if n = 0
        setActiveMenu(0)
        showHome()
        return
    end if
    if n = 8
        setActiveMenu(8)
        m.searchScopeItems = invalid
        showSearch()
        return
    end if
    if n = 9
        setActiveMenu(10)
        showSettings(1, true)
        return
    end if
    if n = 10
        setActiveMenu(10)
        showSettings(m.settingsCategory, false)
        return
    end if
    if n = 11
        setActiveMenu(11)
        showSupport()
        return
    end if
    setActiveMenu(n)
    showLibraryView()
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
        if m.items.Count() = 0 then m.status.text = "Nenhum favorito ainda. Use * ou a estrela do player para favoritar."
        focusLibrary()
    end if
end sub

sub load(request as Object, remember as Boolean)
    if request.view <> "search" and request.view <> "resolve" and request.view <> "episodes" and request.view <> "import"
        showLibraryView()
    end if
    if remember then m.history.Push({items: m.items, request: m.currentRequest, page: m.page, title: m.title.text})
    m.loadSerial = m.loadSerial + 1
    request.requestId = m.loadSerial
    if m.task <> invalid then m.task.control = "STOP"
    if request.view <> "resolve" and request.view <> "episodes" then m.currentRequest = request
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
            if m.settingsGroup.visible then m.top.findNode("settingsNote").text = result.error
        else if m.settingsGroup.visible
            renderSettings()
            m.top.findNode("settingsNote").text = "Listas atualizadas."
        else
            showHome()
        end if
        return
    end if
    if result.view = "resolve"
        if result.DoesExist("playItem") and result.playItem <> invalid
            startPlayback(result.playItem)
        else
            m.status.text = "Não foi possível abrir a fonte. Tente novamente."
            showToast("Não foi possível abrir a fonte. Tente novamente.")
        end if
        return
    end if
    if result.view = "search"
        showSearchRows(result.groups)
        return
    end if
    if result.view = "episodes"
        if result.error <> "" or not result.DoesExist("allItems")
            showToast("Não foi possível abrir os episódios.")
            return
        end if
        showEpisodes(result.allItems)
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

sub showToast(text as String)
    if m.detailsGroup.visible
        m.top.findNode("detailsMeta").text = text
    else if m.episodesGroup.visible
        m.top.findNode("episodeFocusMeta").text = text
    else if m.searchGroup.visible
        m.top.findNode("searchMessage").text = text
    end if
end sub

sub refreshLibrary()
    if m.video.visible or m.top.dialog <> invalid or m.top.findNode("categoryPanel").visible then return
    if m.detailsGroup.visible or m.episodesGroup.visible or m.settingsGroup.visible or m.searchGroup.visible then return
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

function typeKey(item as Object) as String
    category = item.category
    if category <> invalid and category <> "" then return category
    if item.type <> invalid then return item.type
    return ""
end function

function typeLabel(item as Object) as String
    key = typeKey(item)
    if key = "live" then return "Canal"
    if key = "radio" then return "Rádio"
    if key = "movie" then return "Filme"
    if key = "series" then return "Série"
    if key = "anime" then return "Anime"
    if key = "dorama" then return "Dorama"
    return ""
end function

function isFavorite(item as Object) as Boolean
    if item = invalid or item.id = invalid then return false
    for each saved in m.favorites
        if saved.id = item.id then return true
    end for
    return false
end function

function progressFraction(item as Object) as Float
    if item = invalid or item.id = invalid then return 0
    if not m.progress.DoesExist(item.id) then return 0
    duration = item.duration
    if duration = invalid or duration <= 0 then return 0
    value = m.progress[item.id] / duration
    if value > 1 then value = 1
    return value
end function

function mediaNode(parent as Object, source as Object) as Object
    item = parent.CreateChild("ContentNode")
    item.title = source.name
    item.contentType = source.type
    item.description = ""
    if source.type = "letter" then item.description = source.letter
    item.hdPosterUrl = ""
    if source.DoesExist("episodeImage") and source.episodeImage <> invalid and source.episodeImage <> ""
        item.hdPosterUrl = source.episodeImage
    else if source.DoesExist("logo") and source.logo <> invalid and source.logo <> ""
        item.hdPosterUrl = source.logo
    end if
    meta = typeLabel(source)
    if source.year <> invalid and source.year <> "" then meta = meta + " · " + source.year
    item.shortDescriptionLine1 = meta
    if isFavorite(source) then item.shortDescriptionLine2 = "favorite"
    item.AddFields({progress: progressFraction(source)})
    return item
end function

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
            mediaNode(content, m.items[i])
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
    openItem(item, "library")
end sub

' Filmes e séries abrem Detalhes; canais e rádios tocam direto; letras abrem títulos.
sub openItem(item as Object, origin as String)
    if item.type = "letter"
        chooseItem(item)
    else if item.type = "series" or item.type = "movie"
        showDetails(item, origin)
    else
        m.playOrigin = origin
        chooseItem(item)
    end if
end sub

sub chooseItem(item as Object)
    if item.type = "letter"
        load({view: "titles", kind: item.kind, letter: item.letter}, true)
        m.title.text = "Letra " + item.letter
    else if item.type = "series"
        m.episodesSeries = item
        if m.detailsGroup.visible then m.top.findNode("detailsMeta").text = "Abrindo episódios…"
        load({view: "episodes", item: item}, false)
    else if item.sources = invalid and item.url = invalid
        load({view: "resolve", item: item}, false)
    else
        startPlayback(item)
    end if
end sub

sub startPlayback(item as Object)
    m.playingItem = item
    m.sourceIndex = 0
    m.hudRow = 2
    m.hudIndex = 1
    m.hudTopIndex = 0
    m.seekAfterSwitch = 0
    playSource()
end sub

sub playSource()
    if not parentalAllowed(m.playingItem, m.kidsProfile, m.parentalUnlocked)
        m.status.text = "Conteúdo bloqueado pelo controle parental."
        showToast("Conteúdo bloqueado pelo controle parental.")
        return
    end if
    if m.playReturn = invalid then m.playReturn = {island: m.island.visible}
    m.island.visible = false
    item = m.playingItem
    sources = item.sources
    if sources = invalid then sources = [{url: item.url, name: "Principal"}]
    if m.sourceIndex >= sources.Count()
        m.hud.visible = false
        m.sourcePanel.visible = false
        m.hudTimer.control = "stop"
        m.status.text = "Nenhuma fonte compatível respondeu."
        showToast("Nenhuma fonte compatível respondeu.")
        m.video.visible = false
        restorePlayOrigin()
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
    showPlayerHud()
end sub

sub restorePlayOrigin()
    if m.playReturn <> invalid then m.island.visible = m.playReturn.island
    m.playReturn = invalid
    focusLibrary()
end sub

sub videoState()
    state = m.video.state
    if state = "playing" or state = "paused" or state = "buffering" then showPlayerHud()
    if state = "playing" and m.resumePending
        m.resumePending = false
        if m.seekAfterSwitch > 0
            m.video.seek = m.seekAfterSwitch
            m.seekAfterSwitch = 0
        else
            key = m.playingItem.id
            if key <> invalid and m.progress.DoesExist(key)
                position = m.progress[key]
                if position > 10 and m.playingItem.type = "movie" then m.video.seek = position
            end if
        end if
        m.top.findNode("playerHudSubtitle").text = sourceLabel()
    else if state = "error"
        m.video.control = "stop"
        m.sourceIndex = m.sourceIndex + 1
        playSource()
    else if state = "finished"
        stopVideo()
    end if
end sub

function sourceCount() as Integer
    if m.playingItem = invalid or m.playingItem.sources = invalid then return 1
    return m.playingItem.sources.Count()
end function

function sourceLabel() as String
    total = sourceCount()
    if total < 2 then return "1 fonte disponível"
    return "Fonte " + (m.sourceIndex + 1).ToStr() + " de " + total.ToStr()
end function

sub stopVideo()
    m.hud.visible = false
    m.sourcePanel.visible = false
    m.hudTimer.control = "stop"
    if m.playingItem <> invalid
        key = m.playingItem.id
        if key <> invalid
            m.progress[key] = m.video.position
            if m.video.state = "finished" then m.progress.Delete(key)
            if m.video.duration > 0 then m.playingItem.duration = m.video.duration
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
    if m.episodesGroup.visible then showSeason(m.seasonIndex, false)
    restorePlayOrigin()
end sub

sub showOptions()
    dialog = CreateObject("roSGNode", "Dialog")
    dialog.title = "Sua biblioteca"
    dialog.buttons = ["Próxima página", "Página anterior", "Favoritar / remover favorito", "Buscar nesta seleção", "Categorias", "Fechar"]
    dialog.ObserveField("buttonSelected", "optionSelected")
    m.top.dialog = dialog
end sub

sub toggleFavorite(item as Object)
    if item = invalid or item.type = "letter" then return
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
        toggleFavorite(focusedItem())
        focused = m.grid.itemFocused
        showPage()
        m.grid.jumpToItem = focused
    else if n = 3
        ' 9.6: busca só dentro da seleção atual
        m.searchScopeItems = m.baseItems
        if m.searchScopeItems.Count() = 0 then m.searchScopeItems = m.items
        m.searchScopeTitle = m.title.text
        showSearch()
        return
    else if n = 4
        showCategories()
        return
    end if
    focusLibrary()
end sub

sub showSearch()
    hideScreens()
    setSearchLayout(true)
    m.searchGroup.visible = true
    m.searchKeyboard.visible = true
    m.searchRows.visible = true
    m.searchFilter = 0
    subtitle = "Encontre algo na sua biblioteca."
    if m.searchScopeItems <> invalid
        scope = m.searchScopeTitle
        if scope = invalid then scope = "esta seleção"
        subtitle = "Buscando somente em: " + scope
    end if
    m.top.findNode("searchSubtitle").text = subtitle
    m.top.findNode("searchField").text = searchDisplay()
    renderFilters()
    runSearch()
    m.searchKeyboard.SetFocus(true)
end sub

function searchDisplay() as String
    text = m.searchKeyboard.text
    if text = "" then return "Digite com as teclas abaixo"
    return text + "_"
end function

sub renderFilters()
    labels = ["Todos", "Canais", "Filmes", "Séries", "Animes", "Doramas", "Rádios"]
    content = CreateObject("roSGNode", "ContentNode")
    for i = 0 to labels.Count() - 1
        chip = content.CreateChild("ContentNode")
        chip.title = labels[i]
        chip.AddFields({active: (i = m.searchFilter)})
    end for
    m.searchFilters.content = content
end sub

sub searchFilterSelected()
    m.searchFilter = m.searchFilters.itemSelected
    content = m.searchFilters.content
    for i = 0 to content.GetChildCount() - 1
        content.GetChild(i).active = (i = m.searchFilter)
    end for
    renderSearch()
end sub

sub keyboardChanged()
    if not m.searchKeyboard.visible then return
    m.top.findNode("searchField").text = searchDisplay()
    m.searchPage = 0
    m.loadSerial = m.loadSerial + 1
    if m.searchKeyboard.text <> "" then m.top.findNode("searchMessage").text = "Buscando…"
    m.searchDebounce.control = "stop"
    m.searchDebounce.control = "start"
end sub

sub searchSubmitted()
    m.searchDebounce.control = "stop"
    runSearch()
end sub

sub runSearch()
    if not m.searchKeyboard.visible then return
    query = m.searchKeyboard.text.Trim()
    if query = ""
        m.loadSerial = m.loadSerial + 1
        showSearchRows([])
        return
    end if
    if m.searchScopeItems <> invalid
        showSearchRows(scopedGroups(LCase(query)))
        return
    end if
    m.top.findNode("searchMessage").text = "Buscando…"
    load({view: "search", query: query, page: m.searchPage}, false)
end sub

' Busca local na seleção atual, agrupada por tipo como a busca do catálogo.
function scopedGroups(query as String) as Object
    keys = ["live", "movie", "series", "anime", "dorama", "radio"]
    titles = ["Canais", "Filmes", "Séries", "Animes", "Doramas", "Rádios"]
    byKey = {}
    groups = []
    for i = 0 to keys.Count() - 1
        group = {key: keys[i], title: titles[i], items: [], total: 0}
        groups.Push(group)
        byKey[keys[i]] = group
    end for
    offset = m.searchPage * 20
    for each item in m.searchScopeItems
        if item.name <> invalid and Instr(1, LCase(item.name), query) > 0 and parentalAllowed(item, m.kidsProfile, m.parentalUnlocked)
            key = typeKey(item)
            if not byKey.DoesExist(key) then key = "movie"
            group = byKey[key]
            if group.total >= offset and group.items.Count() < 20 then group.items.Push(item)
            group.total = group.total + 1
        end if
    end for
    result = []
    for each group in groups
        if group.items.Count() > 0 then result.Push(group)
    end for
    return result
end function

sub searchPages()
    dialog = CreateObject("roSGNode", "Dialog")
    dialog.title = "Resultados · Página " + (m.searchPage + 1).ToStr()
    dialog.message = "Cada tipo mostra até 20 resultados por página. Use os filtros para ver um tipo por vez."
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
    if shown(m.readMore)
        if key = "back"
            m.readMore.visible = false
            m.top.findNode("detailsMore").SetFocus(true)
        end if
        return true
    end if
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
        if m.menu.IsInFocusChain() and m.menu.itemFocused = 11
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
    if key = "right" and m.menu.IsInFocusChain() and not m.welcome.visible
        focusLibrary()
        return true
    end if
    if shown(m.settingsGroup) then return settingsKey(key)
    if shown(m.episodesGroup) then return episodesKey(key)
    if shown(m.detailsGroup) then return detailsKey(key)
    if m.searchKeyboard.visible
        if key = "options"
            searchPages()
            return true
        end if
        inFilters = focusIn(m.searchFilters)
        if key = "back"
            if m.searchRows.IsInFocusChain() or inFilters
                m.searchKeyboard.SetFocus(true)
            else if m.menu.IsInFocusChain()
                showHome()
            else
                m.menu.SetFocus(true)
            end if
            return true
        end if
        if key = "right" and m.searchKeyboard.IsInFocusChain()
            if hasRows(m.searchRows)
                m.searchRows.SetFocus(true)
            else if m.searchFilters <> invalid
                m.searchFilters.SetFocus(true)
            end if
            return true
        end if
        if key = "left" and m.searchKeyboard.IsInFocusChain()
            m.menu.SetFocus(true)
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
        if key = "up" and m.searchRows.IsInFocusChain() and m.searchFilters <> invalid
            point = m.searchRows.rowItemFocused
            if point.Count() >= 2
                if point[0] = 0
                    m.searchFilters.SetFocus(true)
                    return true
                end if
            end if
        end if
        if inFilters
            if key = "down"
                if hasRows(m.searchRows) then m.searchRows.SetFocus(true)
                return true
            end if
            if key = "left" and m.searchFilters.itemFocused mod 3 = 0
                m.searchKeyboard.SetFocus(true)
                return true
            end if
            if key = "up" or key = "right" then return true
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
        if m.grid.visible then showOptions()
        return true
    end if
    return false
end function

function shown(node as Dynamic) as Boolean
    if node = invalid then return false
    return node.visible = true
end function

function focusIn(node as Dynamic) as Boolean
    if node = invalid then return false
    return node.IsInFocusChain()
end function

function hasRows(list as Dynamic) as Boolean
    if list = invalid then return false
    if list.content = invalid then return false
    return list.content.GetChildCount() > 0
end function

function detailsKey(key as String) as Boolean
    more = m.top.findNode("detailsMore")
    watch = m.top.findNode("detailsWatch")
    favorite = m.top.findNode("detailsFavorite")
    if key = "back"
        returnFromDetails()
        return true
    end if
    if key = "left"
        if favorite.IsInFocusChain() then watch.SetFocus(true) else m.menu.SetFocus(true)
        return true
    end if
    if key = "right"
        if watch.IsInFocusChain() then favorite.SetFocus(true)
        return true
    end if
    if key = "up"
        if (watch.IsInFocusChain() or favorite.IsInFocusChain()) and more.visible then more.SetFocus(true)
        return true
    end if
    if key = "down"
        if more.IsInFocusChain() then watch.SetFocus(true)
        return true
    end if
    return false
end function

function episodesKey(key as String) as Boolean
    if key = "back"
        showDetails(m.episodesSeries, m.detailsReturn)
        m.top.findNode("detailsWatch").SetFocus(true)
        return true
    end if
    if key = "up" and m.episodeList.IsInFocusChain()
        m.seasonTabs.SetFocus(true)
        return true
    end if
    if key = "down" and m.seasonTabs.IsInFocusChain()
        m.episodeList.SetFocus(true)
        return true
    end if
    if key = "left"
        m.menu.SetFocus(true)
        return true
    end if
    if key = "right" or key = "up" or key = "down" then return true
    return false
end function

function settingsKey(key as String) as Boolean
    if m.settingsOptions.IsInFocusChain()
        if key = "left" or key = "back"
            m.settingsCategories.SetFocus(true)
            return true
        end if
        if key = "right" then return true
        return false
    end if
    if m.settingsCategories.IsInFocusChain()
        if key = "right"
            if hasRows(m.settingsOptions) then m.settingsOptions.SetFocus(true)
            return true
        end if
        if key = "left" or key = "back"
            m.menu.SetFocus(true)
            return true
        end if
        return false
    end if
    if key = "back" or key = "left"
        m.menu.SetFocus(true)
        return true
    end if
    return false
end function

sub focusLibrary()
    if m.launchSplash <> invalid and not m.launchSplash.done then return
    if m.welcome.visible
        m.top.findNode("welcomeAdd").SetFocus(true)
        return
    end if
    if shown(m.settingsGroup)
        if m.settingsFocusOptions = true and hasRows(m.settingsOptions)
            m.settingsOptions.SetFocus(true)
        else
            m.settingsCategories.SetFocus(true)
        end if
        return
    end if
    if shown(m.episodesGroup)
        m.episodeList.SetFocus(true)
        return
    end if
    if shown(m.detailsGroup)
        m.top.findNode("detailsWatch").SetFocus(true)
        return
    end if
    if m.searchRows.visible
        if m.playOrigin = "search" and hasRows(m.searchRows)
            m.searchRows.SetFocus(true)
        else
            m.searchKeyboard.SetFocus(true)
        end if
        return
    end if
    if m.homeGroup.visible
        if hasRows(m.homeRows)
            m.homeRows.SetFocus(true)
        else
            m.top.findNode("homePlay").SetFocus(true)
        end if
        return
    end if
    if m.supportGroup.visible
        m.top.findNode("supportBack").SetFocus(true)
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
    hideScreens()
    setActiveMenu(0)
    m.island.visible = true
    m.currentRequest = {view: "home"}
    m.homeGroup.visible = true
    m.playOrigin = "home"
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
    m.homeRowKinds = []
    groups = []
    if continued.Count() > 0
        groups.Push({title: "Continue de onde parou", items: continued})
        m.homeItems.Push(continued)
        m.homeRowKinds.Push("continue")
    end if
    if movies.Count() > 0
        groups.Push({title: "Explore seus filmes", items: movies})
        m.homeItems.Push(movies)
        m.homeRowKinds.Push("explore")
    end if
    if m.favorites.Count() > 0
        groups.Push({title: "Seus favoritos", items: m.favorites})
        m.homeItems.Push(m.favorites)
        m.homeRowKinds.Push("favorites")
    end if
    m.homeFeatured = invalid
    m.homeFeaturedResume = false
    if continued.Count() > 0
        m.homeFeatured = continued[0]
        m.homeFeaturedResume = true
    end if
    if m.homeFeatured = invalid and movies.Count() > 0 then m.homeFeatured = movies[0]
    renderHero()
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
    focusLibrary()
end sub

sub renderHero()
    headline = m.top.findNode("homeHeadline")
    meta = m.top.findNode("homeMeta")
    play = m.top.findNode("homePlay")
    art = m.top.findNode("homeArt")
    art.uri = "pkg:/images/cinema-hero.png"
    if m.homeFeatured = invalid
        headline.text = "Sua próxima história."
        meta.text = "Adicione uma lista para montar sua biblioteca."
        play.text = "Adicionar lista"
        m.top.findNode("homeDetails").visible = false
        return
    end if
    m.top.findNode("homeDetails").visible = true
    headline.text = m.homeFeatured.name
    if m.homeFeatured.logo <> invalid and m.homeFeatured.logo <> "" then art.uri = m.homeFeatured.logo
    if m.homeFeaturedResume
        play.text = "Continuar assistindo"
        text = "Continue de onde parou"
        duration = m.homeFeatured.duration
        if duration <> invalid and duration > 0 and m.homeFeatured.id <> invalid
            left = Int((duration - m.progress[m.homeFeatured.id]) / 60)
            if left > 0 then text = text + " · " + left.ToStr() + " min restantes"
        end if
        meta.text = text
    else
        play.text = "Assistir"
        text = typeLabel(m.homeFeatured)
        if m.homeFeatured.year <> invalid and m.homeFeatured.year <> "" then text = text + " · " + m.homeFeatured.year
        meta.text = text
    end if
end sub

function rowsContent(groups as Object) as Object
    content = CreateObject("roSGNode", "ContentNode")
    for each group in groups
        row = content.CreateChild("ContentNode")
        row.title = group.title
        for each item in group.items
            mediaNode(row, item)
        end for
    end for
    return content
end function
sub homeSelected()
    point = m.homeRows.rowItemSelected
    if point.Count() <> 2 then return
    m.homeReturnPoint = point
    item = m.homeItems[point[0]][point[1]]
    if m.homeRowKinds[point[0]] = "continue"
        m.playOrigin = "home"
        chooseItem(item)
    else
        openItem(item, "home")
    end if
end sub
sub homePlay()
    if m.homeFeatured <> invalid
        m.playOrigin = "home"
        if m.homeFeaturedResume then chooseItem(m.homeFeatured) else openItem(m.homeFeatured, "home")
    else
        editSourceUrl(0)
    end if
end sub
sub homeDetails()
    if m.homeFeatured = invalid then return
    showDetails(m.homeFeatured, "home")
end sub
sub homeDetailsSelected()
    selected = m.top.dialog.buttonSelected
    closeDialog()
    if selected = 0 then homePlay()
end sub

' --- Detalhes (filme ou série) ---
sub showDetails(item as Object, origin as String)
    if item = invalid then return
    hideScreens()
    m.detailsItem = item
    m.detailsReturn = origin
    m.playOrigin = "details"
    m.detailsGroup.visible = true
    poster = m.top.findNode("detailsPoster")
    logo = ""
    if item.logo <> invalid then logo = item.logo
    poster.uri = logo
    poster.visible = logo <> ""
    m.top.findNode("detailsArtTitle").text = item.name
    kicker = UCase(typeLabel(item))
    if item.group <> invalid and item.group <> "" then kicker = kicker + " · " + UCase(item.group)
    m.top.findNode("detailsKicker").text = kicker
    m.top.findNode("detailsTitle").text = item.name
    meta = []
    if item.year <> invalid and item.year <> "" then meta.Push(item.year)
    if typeLabel(item) <> "" then meta.Push(typeLabel(item))
    if item.duration <> invalid and item.duration > 0 then meta.Push(Int(item.duration / 60).ToStr() + " min")
    metaText = ""
    for each part in meta
        if metaText <> "" then metaText = metaText + " · "
        metaText = metaText + part
    end for
    m.top.findNode("detailsMeta").text = metaText
    synopsis = synopsisOf(item)
    m.top.findNode("detailsSynopsis").text = synopsis
    more = m.top.findNode("detailsMore")
    more.visible = Len(synopsis) > 200
    watch = m.top.findNode("detailsWatch")
    if item.type = "series"
        watch.text = "Ver episódios"
    else if progressFraction(item) > 0 or (item.id <> invalid and m.progress.DoesExist(item.id))
        watch.text = "Continuar"
    else
        watch.text = "Assistir"
    end if
    paintDetailsFavorite()
    watch.SetFocus(true)
end sub

function synopsisOf(item as Object) as String
    for each field in ["description", "plot", "synopsis"]
        value = item[field]
        if value <> invalid and value <> "" then return value
    end for
    return "Sinopse não informada pela lista."
end function

sub paintDetailsFavorite()
    button = m.top.findNode("detailsFavorite")
    if isFavorite(m.detailsItem) then button.text = "Remover favorito" else button.text = "Favoritar"
end sub

sub detailsWatch()
    if m.detailsItem = invalid then return
    m.playOrigin = "details"
    chooseItem(m.detailsItem)
end sub

sub detailsFavorite()
    toggleFavorite(m.detailsItem)
    paintDetailsFavorite()
end sub

sub showReadMore()
    if m.detailsItem = invalid then return
    m.top.findNode("readMoreTitle").text = m.detailsItem.name
    text = m.top.findNode("readMoreText")
    text.text = synopsisOf(m.detailsItem)
    m.readMore.visible = true
    text.SetFocus(true)
end sub

sub returnFromDetails()
    origin = m.detailsReturn
    hideScreens()
    if origin = "home"
        showHome()
        if m.homeReturnPoint <> invalid and hasRows(m.homeRows) then m.homeRows.jumpToRowItem = m.homeReturnPoint
    else if origin = "search"
        setSearchLayout(true)
        m.searchGroup.visible = true
        m.searchKeyboard.visible = true
        m.searchRows.visible = true
        if hasRows(m.searchRows) then m.searchRows.SetFocus(true) else m.searchKeyboard.SetFocus(true)
    else
        showLibraryView()
        if m.items.Count() > 0 then m.grid.SetFocus(true) else m.menu.SetFocus(true)
    end if
end sub

' --- Episódios: abas de temporada + cartões 16:9 ---
sub showEpisodes(items as Object)
    hideScreens()
    m.episodesGroup.visible = true
    m.episodes = items
    series = m.episodesSeries
    seriesName = ""
    if series <> invalid then seriesName = series.name
    m.top.findNode("episodesKicker").text = UCase(seriesName)
    known = {}
    m.seasons = []
    for each item in items
        number = item.season
        if number = invalid then number = 1
        if not known.DoesExist(number.ToStr())
            known[number.ToStr()] = true
            m.seasons.Push(number)
        end if
    end for
    m.seasons.Sort()
    content = CreateObject("roSGNode", "ContentNode")
    for i = 0 to m.seasons.Count() - 1
        chip = content.CreateChild("ContentNode")
        if m.seasons[i] = 0 then chip.title = "Especiais" else chip.title = "Temporada " + m.seasons[i].ToStr()
        chip.AddFields({active: (i = 0)})
    end for
    m.seasonTabs.numColumns = m.seasons.Count()
    if m.seasonTabs.numColumns > 6 then m.seasonTabs.numColumns = 6
    if m.seasonTabs.numColumns < 1 then m.seasonTabs.numColumns = 1
    m.seasonTabs.content = content
    m.seasonIndex = 0
    showSeason(0, true)
    m.episodeList.SetFocus(true)
end sub

sub seasonFocused()
    if not m.episodesGroup.visible or not m.seasonTabs.IsInFocusChain() then return
    index = m.seasonTabs.itemFocused
    if index <> m.seasonIndex then showSeason(index, true)
end sub

sub showSeason(index as Integer, reset as Boolean)
    if m.seasons = invalid or index < 0 or index >= m.seasons.Count() then return
    m.seasonIndex = index
    tabs = m.seasonTabs.content
    for i = 0 to tabs.GetChildCount() - 1
        tabs.GetChild(i).active = (i = index)
    end for
    number = m.seasons[index]
    m.seasonItems = []
    for each item in m.episodes
        season = item.season
        if season = invalid then season = 1
        if season = number then m.seasonItems.Push(item)
    end for
    focused = m.episodeList.itemFocused
    content = CreateObject("roSGNode", "ContentNode")
    seriesImage = ""
    seriesName = ""
    if m.episodesSeries <> invalid
        if m.episodesSeries.logo <> invalid then seriesImage = m.episodesSeries.logo
        seriesName = m.episodesSeries.name
    end if
    for each item in m.seasonItems
        node = content.CreateChild("ContentNode")
        node.title = episodeTitle(item)
        node.hdPosterUrl = ""
        if item.episodeImage <> invalid then node.hdPosterUrl = item.episodeImage
        image = seriesImage
        if item.seriesImage <> invalid and item.seriesImage <> "" then image = item.seriesImage
        node.fhdPosterUrl = image
        node.shortDescriptionLine1 = "E" + episodeNumber(item)
        node.shortDescriptionLine2 = seriesName
        node.description = ""
        if item.description <> invalid then node.description = item.description
        node.releaseDate = episodeMeta(item)
        node.AddFields({progress: progressFraction(episodeWithDuration(item))})
    end for
    m.episodeList.content = content
    if not reset and focused < m.seasonItems.Count() then m.episodeList.jumpToItem = focused
    episodeFocused()
end sub

function episodeNumber(item as Object) as String
    if item.episode = invalid then return "?"
    return item.episode.ToStr()
end function

function episodeTitle(item as Object) as String
    if item.episodeTitle <> invalid and item.episodeTitle <> "" then return item.episodeTitle
    return "Episódio " + episodeNumber(item)
end function

' A duração vem do progresso salvo (progressInfo); a lista não informa.
function episodeWithDuration(item as Object) as Object
    if item.id = invalid then return item
    info = m.progressInfoCache
    if info = invalid
        info = ParseJson(m.registry.Read("progressInfo"))
        if info = invalid then info = {}
    end if
    if info.DoesExist(item.id) and info[item.id].duration <> invalid then item.duration = info[item.id].duration
    return item
end function

function episodeMeta(item as Object) as String
    if item.id <> invalid and m.progress.DoesExist(item.id) and m.progress[item.id] > 10
        text = "Continuar de " + timeLabel(m.progress[item.id])
        return text
    end if
    if item.duration <> invalid and item.duration > 0 then return Int(item.duration / 60).ToStr() + " min"
    return ""
end function

sub episodeFocused()
    if m.seasonItems = invalid or m.seasonItems.Count() = 0
        m.top.findNode("episodeFocusTitle").text = "Nenhum episódio"
        m.top.findNode("episodeFocusSynopsis").text = ""
        m.top.findNode("episodeFocusKicker").text = ""
        m.top.findNode("episodeFocusMeta").text = ""
        return
    end if
    index = m.episodeList.itemFocused
    if index < 0 or index >= m.seasonItems.Count() then index = 0
    item = m.seasonItems[index]
    season = item.season
    if season = invalid then season = 1
    m.top.findNode("episodeFocusKicker").text = "T" + season.ToStr() + " · E" + episodeNumber(item)
    m.top.findNode("episodeFocusTitle").text = episodeTitle(item)
    m.top.findNode("episodeFocusSynopsis").text = synopsisOf(item)
    m.top.findNode("episodeFocusMeta").text = episodeMeta(item)
end sub

sub episodeSelected()
    index = m.episodeList.itemSelected
    if m.seasonItems = invalid or index < 0 or index >= m.seasonItems.Count() then return
    m.playOrigin = "episodes"
    chooseItem(m.seasonItems[index])
end sub

' --- Resultados da busca: capas por tipo, 2 por linha ---
sub showSearchRows(groups as Object)
    m.searchHasMore = false
    m.searchGroups = groups
    for each group in groups
        if group.total > (m.searchPage + 1) * 20 then m.searchHasMore = true
    end for
    renderSearch()
end sub

sub renderSearch()
    keys = ["all", "live", "movie", "series", "anime", "dorama", "radio"]
    wanted = keys[m.searchFilter]
    flat = []
    total = 0
    for each group in m.searchGroups
        if wanted = "all" or group.key = wanted
            total = total + group.total
            limit = 20
            if wanted = "all" then limit = 6
            count = 0
            rowItems = []
            for each item in group.items
                if count < limit
                    rowItems.Push(item)
                    count = count + 1
                end if
            end for
            flat.Push(rowItems)
        end if
    end for
    m.searchItems = []
    content = CreateObject("roSGNode", "ContentNode")
    for each items in flat
        i = 0
        while i < items.Count()
            row = content.CreateChild("ContentNode")
            pair = [items[i]]
            mediaNode(row, items[i])
            if i + 1 < items.Count()
                pair.Push(items[i + 1])
                mediaNode(row, items[i + 1])
            end if
            m.searchItems.Push(pair)
            i = i + 2
        end while
    end for
    m.searchRows.content = content
    query = m.searchKeyboard.text.Trim()
    title = m.top.findNode("resultsTitle")
    count = m.top.findNode("resultsCount")
    message = m.top.findNode("searchMessage")
    if query = ""
        title.text = "Resultados"
        count.text = ""
        message.text = "Digite um nome para ver capas de canais, filmes, séries e rádios."
    else if total = 0
        title.text = "Resultados para """ + query + """"
        count.text = "Nada encontrado"
        message.text = "Nenhum resultado. Tente outro nome ou o filtro Todos."
    else
        title.text = "Resultados para """ + query + """"
        count.text = total.ToStr() + " encontrados · página " + (m.searchPage + 1).ToStr()
        message.text = "* troca a página dos resultados."
    end if
end sub

sub searchItemSelected()
    point = m.searchRows.rowItemSelected
    if point.Count() <> 2 then return
    if point[0] >= m.searchItems.Count() or point[1] >= m.searchItems[point[0]].Count() then return
    m.playOrigin = "search"
    openItem(m.searchItems[point[0]][point[1]], "search")
end sub

sub showSupport()
    hideScreens()
    setActiveMenu(11)
    m.currentRequest = {view: "support"}
    m.supportGroup.visible = true
    m.top.findNode("supportBack").SetFocus(true)
end sub

sub setSearchLayout(searching as Boolean)
    m.searchGroup.visible = searching
    if searching
        m.searchPage = 0
        setActiveMenu(8)
    else
        m.searchDebounce.control = "stop"
    end if
end sub

' --- Configurações: 6 categorias + painel de detalhe ---
sub showSettings(category as Integer, focusOptions as Boolean)
    hideScreens()
    m.settingsGroup.visible = true
    m.settingsCategory = category
    names = ["Reprodução", "Listas e fontes", "Perfis e proteção", "Aparência e acesso", "Sobre", "Apoiar"]
    content = CreateObject("roSGNode", "ContentNode")
    for i = 0 to names.Count() - 1
        row = content.CreateChild("ContentNode")
        row.title = names[i]
        row.description = ""
        row.AddFields({active: (i = category)})
    end for
    m.settingsCategories.content = content
    m.settingsCategories.jumpToItem = category
    renderSettings()
    m.settingsFocusOptions = focusOptions
    focusLibrary()
end sub

sub settingsCategoryFocused()
    if not m.settingsGroup.visible then return
    index = m.settingsCategories.itemFocused
    if index = m.settingsCategory then return
    m.settingsCategory = index
    content = m.settingsCategories.content
    for i = 0 to content.GetChildCount() - 1
        content.GetChild(i).active = (i = index)
    end for
    renderSettings()
end sub

sub settingsCategorySelected()
    m.settingsFocusOptions = true
    if hasRows(m.settingsOptions) then m.settingsOptions.SetFocus(true)
end sub

function latencyLabel() as String
    if m.latencyMode = "balanced" then return "Equilibrado"
    if m.latencyMode = "aggressive" then return "Agressivo"
    return "Desligado"
end function

function sourceSummary() as String
    config = ParseJson(m.registry.Read("sourceUrls"))
    total = 0
    if config <> invalid
        if config.channels <> invalid and config.channels <> "" then total = total + 1
        if config.movies <> invalid and config.movies <> "" then total = total + 1
    end if
    if total = 0 then return "Nenhuma"
    if total = 1 then return "1 lista"
    return total.ToStr() + " listas"
end function

sub renderSettings()
    c = m.settingsCategory
    titles = ["Reprodução", "Listas e fontes", "Perfis e proteção", "Aparência e acesso", "Sobre", "Apoiar"]
    rows = []
    note = ""
    if c = 0
        rows = [{action: "latency", title: "Menor atraso ao vivo", value: latencyLabel()}]
        note = "Agressivo fica mais perto do ao vivo e pode pausar mais. O atraso depende da fonte."
    else if c = 1
        rows = [{action: "urls", title: "Minhas listas · URL", value: sourceSummary()}, {action: "refresh", title: "Atualizar listas", value: ""}]
        note = "Você informa suas próprias listas. O LangaTV não fornece conteúdo."
    else if c = 2
        profile = "Principal"
        if m.kidsProfile then profile = "Infantil"
        adult = "Bloqueado"
        if m.parentalUnlocked then adult = "Liberado nesta sessão"
        secret = "Não configurada"
        if m.registry.Read("parentalSecret") <> "" then secret = "Configurada"
        profileTitle = "Usar perfil infantil"
        if m.kidsProfile then profileTitle = "Sair do perfil infantil"
        rows = [{action: "parental0", title: profileTitle, value: profile}, {action: "parental1", title: "Conteúdo adulto", value: adult}, {action: "parental2", title: "Senha do responsável", value: secret}]
        note = "Conteúdo adulto fica oculto por padrão. A liberação dura somente nesta sessão."
    else if c = 3
        motion = "Desativado"
        if m.reduceMotion then motion = "Ativado"
        rows = [{action: "motion", title: "Movimento reduzido", value: motion}]
        note = "Ativado: conteúdo aparece sem animações de entrada."
    else if c = 4
        rows = [{action: "", title: "Versão", value: "LangaTV 1.5.1 · Roku"}]
        note = "Atualizações chegam pela loja da Roku. Catálogo, favoritos e retomada ficam neste aparelho."
    else
        rows = [{action: "support", title: "Abrir Apoiar", value: "PIX"}]
        note = "Escaneie o QR com o aplicativo do seu banco. A contribuição é voluntária."
    end if
    m.settingsActions = []
    content = CreateObject("roSGNode", "ContentNode")
    for each row in rows
        node = content.CreateChild("ContentNode")
        node.title = row.title
        node.description = row.value
        node.AddFields({active: false})
        m.settingsActions.Push(row.action)
    end for
    m.top.findNode("settingsPanelTitle").text = titles[c]
    m.settingsOptions.content = content
    m.top.findNode("settingsNote").text = note
    m.top.findNode("settingsQr").visible = (c = 5)
end sub

sub settingsOptionSelected()
    index = m.settingsOptions.itemSelected
    if m.settingsActions = invalid or index < 0 or index >= m.settingsActions.Count() then return
    action = m.settingsActions[index]
    m.settingsFocusOptions = true
    if action = "latency"
        dialog = CreateObject("roSGNode", "Dialog")
        dialog.title = "Menor atraso ao vivo"
        dialog.message = "Agressivo busca ficar mais perto do ao vivo e pode pausar mais. O atraso depende da fonte e da janela disponível."
        dialog.buttons = ["Desligado", "Equilibrado", "Agressivo"]
        dialog.ObserveField("buttonSelected", "latencySelected")
        m.top.dialog = dialog
    else if action = "urls"
        editSourceUrl(0)
    else if action = "refresh"
        m.top.findNode("settingsNote").text = "Atualizando suas listas…"
        load({view: "import"}, false)
    else if action = "motion"
        m.reduceMotion = not m.reduceMotion
        m.registry.Write("reduceMotion", m.reduceMotion.ToStr())
        m.registry.Flush()
        renderSettings()
        m.settingsOptions.jumpToItem = index
    else if Left(action, 8) = "parental"
        parentalAction(Val(Mid(action, 9)))
    else if action = "support"
        showSupport()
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
        if m.settingsGroup.visible then renderSettings()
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
    if m.settingsGroup.visible then renderSettings()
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

' --- Player: topo (favoritar, fechar), barra de tempo, fileira de ícones ---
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
    if not m.video.visible or m.playingItem = invalid then return
    duration = m.video.duration
    position = m.video.position
    m.top.findNode("playerHudTitle").text = m.playingItem.name
    width = 0
    if duration > 0
        m.top.findNode("playerHudElapsed").text = timeLabel(position)
        m.top.findNode("playerHudTime").text = timeLabel(duration)
        width = 988 * position / duration
        if width > 988 then width = 988
        if width < 0 then width = 0
    else
        m.top.findNode("playerHudElapsed").text = ""
        m.top.findNode("playerHudTime").text = "AO VIVO"
    end if
    m.top.findNode("playerHudProgress").width = width
    m.top.findNode("playerHudKnob").translation = [139 + width, 511]
end sub
sub showPlayerHud()
    if not m.video.visible then return
    m.hud.visible = true
    paintPlayerHud()
    updatePlayerHud()
    m.hudTimer.control = "stop"
    if m.video.state = "playing" and not m.sourcePanel.visible then m.hudTimer.control = "start"
end sub
sub paintPlayerHud()
    t = theme151()
    paused = m.video.state = "paused"
    names = ["back-10", "pause", "forward-10", "source", "next-source", "captions"]
    tips = ["Voltar 10 s", "Pausar", "Avançar 10 s", "Fonte", "Outra fonte", "Legendas"]
    if paused
        names[1] = "play"
        tips[1] = "Tocar"
    end if
    single = sourceCount() < 2
    if single
        tips[3] = "1 fonte disponível"
        tips[4] = "1 fonte disponível"
    end if
    for i = 0 to 5
        icon = m.top.findNode("hudAction" + i.ToStr())
        state = "normal"
        if m.hudRow = 2 and m.hudIndex = i then state = "focus"
        icon.uri = "pkg:/images/player-" + names[i] + "-" + state + ".png"
        icon.opacity = 1
        if single and (i = 3 or i = 4) then icon.opacity = 0.45
    end for
    star = "star-outline"
    favTip = "Favoritar"
    if isFavorite(m.playingItem)
        star = "star-filled"
        favTip = "Remover favorito"
    end if
    topNames = [star, "close"]
    topTips = [favTip, "Fechar"]
    for i = 0 to 1
        state = "normal"
        if m.hudRow = 0 and m.hudTopIndex = i then state = "focus"
        m.top.findNode("hudTop" + i.ToStr()).uri = "pkg:/images/player-" + topNames[i] + "-" + state + ".png"
    end for
    m.top.findNode("playerHudKnob").color = t.text
    if m.hudRow = 1 then m.top.findNode("playerHudKnob").color = t.accentHi
    tip = ""
    x = 0
    y = 0
    if m.hudRow = 2
        icon = m.top.findNode("hudAction" + m.hudIndex.ToStr())
        tip = tips[m.hudIndex]
        x = icon.translation[0] + icon.width / 2
        y = 646
    else if m.hudRow = 0
        icon = m.top.findNode("hudTop" + m.hudTopIndex.ToStr())
        tip = topTips[m.hudTopIndex]
        x = icon.translation[0] + icon.width / 2
        if x > 1130 then x = 1130
        y = 106
    else
        tip = "← → 10 s · OK pausa"
        x = m.top.findNode("playerHudKnob").translation[0]
        if x < 160 then x = 160
        if x > 1120 then x = 1120
        y = 540
    end if
    left = x - 80
    m.top.findNode("hudTipBox").translation = [left, y]
    m.top.findNode("hudTipFill").translation = [left + 1, y + 1]
    m.top.findNode("hudTip").translation = [left + 1, y + 1]
    m.top.findNode("hudTip").text = tip
end sub
sub hidePlayerHud()
    if m.video.state = "playing" and not m.sourcePanel.visible then m.hud.visible = false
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
    m.seekAfterSwitch = 0
    if m.video.duration > 0 then m.seekAfterSwitch = m.video.position
    m.sourceIndex = index
    m.top.findNode("playerHudSubtitle").text = "Trocando para Fonte " + (index + 1).ToStr() + "…"
    playSource()
end sub
sub nextPlayerSource()
    sources = m.playingItem.sources
    if sources = invalid or sources.Count() < 2 then return
    selectPlayerSource((m.sourceIndex + 1) mod sources.Count())
end sub
sub openSourcePanel()
    if sourceCount() < 2
        m.top.findNode("playerHudSubtitle").text = "1 fonte disponível"
        return
    end if
    m.panelMode = "source"
    m.top.findNode("sourcePanelTitle").text = "Escolha uma fonte"
    content = CreateObject("roSGNode", "ContentNode")
    i = 0
    for each src in m.playingItem.sources
        label = "Fonte " + (i + 1).ToStr()
        if src.name <> invalid and src.name <> "" then label = label + " · " + src.name
        if i = m.sourceIndex then label = label + " · em uso"
        content.CreateChild("ContentNode").title = label
        i = i + 1
    end for
    m.sourceList.content = content
    m.sourceList.jumpToItem = m.sourceIndex
    m.sourcePanel.visible = true
    m.sourceList.SetFocus(true)
    showPlayerHud()
end sub
sub openCaptionsPanel()
    m.panelMode = "captions"
    m.top.findNode("sourcePanelTitle").text = "Legendas"
    content = CreateObject("roSGNode", "ContentNode")
    current = m.video.globalCaptionMode
    for each label in ["Desligadas", "Ligadas"]
        node = content.CreateChild("ContentNode")
        node.title = label
    end for
    m.sourceList.content = content
    if current = "On" then m.sourceList.jumpToItem = 1 else m.sourceList.jumpToItem = 0
    m.sourcePanel.visible = true
    m.sourceList.SetFocus(true)
    showPlayerHud()
end sub
sub closePlayerPanel()
    m.sourcePanel.visible = false
    m.video.SetFocus(true)
    showPlayerHud()
end sub
sub panelSelected()
    index = m.sourceList.itemSelected
    mode = m.panelMode
    closePlayerPanel()
    if mode = "captions"
        if index = 1 then m.video.globalCaptionMode = "On" else m.video.globalCaptionMode = "Off"
    else if index <> m.sourceIndex
        selectPlayerSource(index)
    end if
end sub
sub togglePlayingFavorite()
    toggleFavorite(m.playingItem)
    paintPlayerHud()
end sub
function playerKey(key as String) as Boolean
    if m.sourcePanel.visible
        if key = "back" or key = "left"
            closePlayerPanel()
        end if
        return true
    end if
    if key = "back"
        if m.hud.visible
            m.hud.visible = false
            m.hudTimer.control = "stop"
        else
            stopVideo()
        end if
        return true
    end if
    if key = "play"
        togglePlayer()
        return true
    end if
    if key = "fastforward" or key = "rewind" or key = "replay"
        delta = 10
        if key <> "fastforward" then delta = -10
        seekPlayer(delta)
        return true
    end if
    if key = "options"
        openSourcePanel()
        return true
    end if
    if key = "OK" or key = "left" or key = "right" or key = "up" or key = "down"
        if not m.hud.visible
            showPlayerHud()
            return true
        end if
        if key = "up" and m.hudRow > 0 then m.hudRow = m.hudRow - 1
        if key = "down" and m.hudRow < 2 then m.hudRow = m.hudRow + 1
        if key = "left" or key = "right"
            delta = 1
            if key = "left" then delta = -1
            if m.hudRow = 0
                m.hudTopIndex = m.hudTopIndex + delta
                if m.hudTopIndex < 0 then m.hudTopIndex = 0
                if m.hudTopIndex > 1 then m.hudTopIndex = 1
            else if m.hudRow = 1
                seekPlayer(10 * delta)
            else
                m.hudIndex = m.hudIndex + delta
                if m.hudIndex < 0 then m.hudIndex = 0
                if m.hudIndex > 5 then m.hudIndex = 5
            end if
        end if
        if key = "OK"
            if m.hudRow = 0
                if m.hudTopIndex = 0 then togglePlayingFavorite() else stopVideo()
            else if m.hudRow = 1
                togglePlayer()
            else
                if m.hudIndex = 0 then seekPlayer(-10)
                if m.hudIndex = 1 then togglePlayer()
                if m.hudIndex = 2 then seekPlayer(10)
                if m.hudIndex = 3 then openSourcePanel()
                if m.hudIndex = 4 then nextPlayerSource()
                if m.hudIndex = 5 then openCaptionsPanel()
            end if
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
        if m.settingsGroup.visible then m.top.findNode("settingsNote").text = "Importando suas listas…"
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
    updateProfileLabel()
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
    parentalAction(selected)
end sub
' 0 = perfil infantil, 1 = conteúdo adulto, 2 = senha do responsável.
sub parentalAction(selected as Integer)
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
            if m.settingsGroup.visible then renderSettings() else showHome()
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
    if m.settingsGroup.visible then m.top.findNode("settingsNote").text = "Verificando senha…"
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
        if m.settingsGroup.visible
            renderSettings()
            m.top.findNode("settingsNote").text = "Pronto."
            focusLibrary()
        else
            showHome()
        end if
    end if
end sub
