' Text-only side rail item: blue fill for the active section, white ring for focus.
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
    if item <> invalid
        if item.active = true then active = true
    end if
    focused = m.top.focusPercent > 0.5 and m.top.listHasFocus
    background = t.bg
    label = t.text2
    if active
        background = t.accent
        label = t.text
    end if
    if focused
        background = t.accent
        label = t.text
    end if
    m.top.findNode("background").color = background
    m.top.findNode("label").color = label
    m.top.findNode("ring").visible = focused
end sub
