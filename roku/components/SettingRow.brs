sub init()
    layout()
end sub

sub layout()
    w = m.top.width
    h = m.top.height
    if w = 0 then w = 330
    if h = 0 then h = 62
    m.top.findNode("ring").width = w
    m.top.findNode("ring").height = h
    m.top.findNode("fill").translation = [3, 3]
    m.top.findNode("fill").width = w - 6
    m.top.findNode("fill").height = h - 6
    m.top.findNode("divider").translation = [0, h - 1]
    m.top.findNode("divider").width = w
    m.top.findNode("name").height = h
    m.top.findNode("name").width = w * 0.58
    m.top.findNode("value").height = h
    m.top.findNode("value").translation = [w * 0.58, 0]
    m.top.findNode("value").width = w * 0.42 - 16
end sub

sub showContent()
    item = m.top.itemContent
    if item = invalid then return
    m.top.findNode("name").text = item.title
    m.top.findNode("value").text = item.description
    item.ObserveFieldScoped("active", "paint")
    item.ObserveFieldScoped("description", "showValue")
    paint()
end sub

sub showValue()
    if m.top.itemContent <> invalid then m.top.findNode("value").text = m.top.itemContent.description
end sub

sub paint()
    t = theme151()
    item = m.top.itemContent
    active = false
    if item <> invalid
        if item.active = true then active = true
    end if
    focused = m.top.focusPercent > 0.5 and m.top.listHasFocus
    fillUri = "pkg:/images/menu-idle-8.9.png"
    if active then fillUri = "pkg:/images/btn-secondary-8.9.png"
    if focused then fillUri = "pkg:/images/btn-primary-8.9.png"
    m.top.findNode("fill").uri = fillUri
    m.top.findNode("ring").visible = focused
    m.top.findNode("divider").visible = not focused
    m.top.findNode("value").color = t.text2
    if focused then m.top.findNode("value").color = t.text
end sub
