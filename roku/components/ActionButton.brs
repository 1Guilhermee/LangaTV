sub init()
    m.top.ObserveField("focusedChild", "paint")
    layout()
end sub

sub layout()
    label = m.top.findNode("label")
    label.text = m.top.text
    width = label.boundingRect().width + 44
    if width < m.top.minWidth then width = m.top.minWidth
    if width < 96 then width = 96
    label.width = width
    m.top.findNode("edge").width = width
    m.top.findNode("fill").width = width - 2
    m.top.findNode("ring").width = width + 8
    m.top.buttonWidth = width
    paint()
end sub

sub paint()
    t = theme151()
    focused = m.top.hasFocus()
    fill = t.surface2
    edge = t.line
    if m.top.primary then fill = t.accent
    if m.top.primary then edge = t.accent
    if focused and not m.top.disabled
        fill = t.accent
        edge = t.focus
    end if
    m.top.findNode("fill").color = fill
    m.top.findNode("edge").color = edge
    m.top.findNode("ring").visible = focused
    m.top.opacity = 1
    if m.top.disabled then m.top.opacity = 0.45
end sub

function onKeyEvent(key as String, press as Boolean) as Boolean
    if press and key = "OK"
        if not m.top.disabled then m.top.buttonSelected = true
        return true
    end if
    return false
end function
