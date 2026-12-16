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
    m.top.findNode("fill").width = width
    m.top.findNode("ring").width = width + 8
    m.top.buttonWidth = width
    paint()
end sub

sub paint()
    focused = m.top.hasFocus()
    uri = "pkg:/images/btn-secondary-8.9.png"
    if m.top.primary
        uri = "pkg:/images/btn-primary-8.9.png"
        if focused and not m.top.disabled then uri = "pkg:/images/btn-primary-focus-8.9.png"
    else if focused and not m.top.disabled
        uri = "pkg:/images/btn-primary-8.9.png"
    end if
    m.top.findNode("fill").uri = uri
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
