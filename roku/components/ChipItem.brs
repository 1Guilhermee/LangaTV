sub init()
    layout()
end sub

sub layout()
    w = m.top.width
    h = m.top.height
    if w = 0 then w = 120
    if h = 0 then h = 40
    m.top.findNode("ring").width = w + 6
    m.top.findNode("ring").height = h + 6
    m.top.findNode("fill").width = w
    m.top.findNode("fill").height = h
    m.top.findNode("label").width = w
    m.top.findNode("label").height = h
end sub

sub showContent()
    item = m.top.itemContent
    if item = invalid then return
    m.top.findNode("label").text = item.title
    item.ObserveFieldScoped("active", "paint")
    paint()
end sub

sub paint()
    t = theme151()
    item = m.top.itemContent
    active = false
    if item <> invalid
        if item.active = true then active = true
    end if
    focused = m.top.focusPercent > 0.5 and m.top.gridHasFocus
    fillUri = "pkg:/images/btn-secondary-8.9.png"
    if active or focused then fillUri = "pkg:/images/btn-primary-8.9.png"
    m.top.findNode("fill").uri = fillUri
    m.top.findNode("ring").visible = focused
end sub
