sub renderItem()
    item = m.top.itemContent
    if item = invalid then return
    label = m.top.findNode("label")
    label.text = item.title
    icon = m.top.findNode("icon")
    icon.uri = item.hdPosterUrl
    icon.visible = item.hdPosterUrl <> ""
    label.translation = [10,0]
    label.width = 152
    if icon.visible
        label.translation = [36,0]
        label.width = 126
    end if
end sub
sub focusItem()
    focused = m.top.focusPercent > 0.4
    m.top.findNode("background").color = "#0f1013"
    m.top.findNode("label").color = "#dbdfe4"
    if focused
        m.top.findNode("background").color = "#313641"
        m.top.findNode("label").color = "#ffffff"
    end if
end sub
