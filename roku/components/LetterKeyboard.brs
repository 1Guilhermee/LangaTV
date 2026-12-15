' Separate-key search keyboard: 9 columns of 58x54 keys with 10 px gaps (A-Z),
' then Espaco, Apagar, Limpar and Buscar. Arrows move inside the grid; at the
' left/right edge the key is returned unhandled so the scene moves focus out.
sub init()
    m.letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ"
    m.actions = ["Espaço", "Apagar", "Limpar", "Buscar"]
    m.boxes = []
    m.fills = []
    keys = m.top.findNode("keys")
    for i = 0 to 29
        kb = keyBox(i)
        edge = keys.CreateChild("Rectangle")
        edge.translation = [kb[0], kb[1]]
        edge.width = kb[2]
        edge.height = kb[3]
        edge.color = "0x47618DFF"
        fill = keys.CreateChild("Rectangle")
        fill.translation = [kb[0] + 1, kb[1] + 1]
        fill.width = kb[2] - 2
        fill.height = kb[3] - 2
        label = keys.CreateChild("Label")
        label.translation = [kb[0], kb[1]]
        label.width = kb[2]
        label.height = kb[3]
        label.horizAlign = "center"
        label.vertAlign = "center"
        label.color = "0xF4F7FFFF"
        font = CreateObject("roSGNode", "Font")
        font.uri = "font:BoldSystemFontFile"
        font.size = 24
        if i >= 26
            font.size = 18
            label.text = m.actions[i - 26]
        else
            label.text = Mid(m.letters, i + 1, 1)
        end if
        label.font = font
        m.boxes.Push(kb)
        m.fills.Push(fill)
    end for
    m.top.ObserveField("focusedChild", "paint")
    paint()
end sub

function keyBox(i as Integer) as Object
    if i < 26 then return [(i mod 9) * 68, Int(i / 9) * 64, 58, 54]
    a = i - 26
    return [a * 155, 192, 137, 54]
end function

sub paint()
    t = theme151()
    focused = m.top.hasFocus()
    for i = 0 to 29
        color = t.surface2
        if i = 29 then color = t.accent
        if focused and i = m.top.keyIndex then color = t.accent
        m.fills[i].color = color
    end for
    kb = m.boxes[m.top.keyIndex]
    ring = m.top.findNode("keyRing")
    ring.translation = [kb[0] - 4, kb[1] - 4]
    ring.width = kb[2] + 8
    ring.height = kb[3] + 8
    ring.visible = focused
end sub

function onKeyEvent(key as String, press as Boolean) as Boolean
    if not press then return false
    i = m.top.keyIndex
    if key = "OK"
        pressKey(i)
        return true
    end if
    if Left(key, 4) = "Lit_"
        m.top.text = m.top.text + LCase(Mid(key, 5))
        return true
    end if
    if key = "backspace"
        pressKey(27)
        return true
    end if
    target = i
    if i < 26
        row = Int(i / 9)
        col = i mod 9
        if key = "left"
            if col = 0 then return false
            target = i - 1
        else if key = "right"
            if col = 8 or i = 25 then return false
            target = i + 1
        else if key = "up"
            if row = 0 then return true
            target = i - 9
        else if key = "down"
            if row = 2 or i + 9 > 25
                target = 26 + Int(col * 4 / 9)
            else
                target = i + 9
            end if
        else
            return false
        end if
    else
        a = i - 26
        if key = "left"
            if a = 0 then return false
            target = i - 1
        else if key = "right"
            if a = 3 then return false
            target = i + 1
        else if key = "up"
            col = Int((a * 9 + 4) / 4)
            if col > 7 then col = 7
            target = 18 + col
        else if key = "down"
            return true
        else
            return false
        end if
    end if
    m.top.keyIndex = target
    paint()
    return true
end function

sub pressKey(i as Integer)
    value = m.top.text
    if i < 26
        value = value + LCase(Mid(m.letters, i + 1, 1))
    else if i = 26
        value = value + " "
    else if i = 27
        if Len(value) > 0 then value = Left(value, Len(value) - 1)
    else if i = 28
        value = ""
    else
        m.top.submit = true
        return
    end if
    m.top.text = value
end sub
