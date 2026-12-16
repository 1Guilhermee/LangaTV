' Side rail item with icon and label: blue fill for active/focused state, white ring for focus.
sub renderItem()
    item = m.top.itemContent
    if item = invalid then return
    m.top.findNode("label").text = item.title
    item.ObserveFieldScoped("active", "focusItem")
    focusItem()
end sub

sub focusItem()
    t = theme151()
    item = m.top.itemContent
    active = false
    iconKey = "movie"
    if item <> invalid
        if item.active = true then active = true
        if item.DoesExist("iconKey") and item.iconKey <> "" then iconKey = item.iconKey
    end if
    focused = m.top.focusPercent > 0.5 and m.top.listHasFocus
    highlighted = active or focused
    bgUri = "pkg:/images/menu-idle-8.9.png"
    label = t.text2
    if highlighted
        bgUri = "pkg:/images/btn-primary-8.9.png"
        label = t.text
    end if
    m.top.findNode("background").uri = bgUri
    m.top.findNode("label").color = label
    m.top.findNode("ring").visible = focused
    iconNode = m.top.findNode("icon")
    if iconNode <> invalid
        if highlighted
            iconNode.uri = "pkg:/images/menu-" + iconKey + "-active.png"
        else
            iconNode.uri = "pkg:/images/menu-" + iconKey + "-normal.png"
        end if
    end if
end sub
