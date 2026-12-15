' Cover card: art block (or typographic block), title, type/meta, progress and favorite star.
sub init()
    layout()
end sub

sub layout()
    w = m.top.width
    h = m.top.height
    if w = 0 then w = 160
    if h = 0 then h = 192
    art = Int(h * 0.62)
    m.top.findNode("ring").width = w + 6
    m.top.findNode("ring").height = h + 6
    m.top.findNode("edge").width = w
    m.top.findNode("edge").height = h
    m.top.findNode("background").width = w - 2
    m.top.findNode("background").height = h - 2
    m.top.findNode("artBlock").width = w - 2
    m.top.findNode("artBlock").height = art
    m.top.findNode("poster").width = w - 2
    m.top.findNode("poster").height = art
    m.top.findNode("poster").loadWidth = w
    m.top.findNode("poster").loadHeight = art
    m.top.findNode("placeholder").width = w - 24
    m.top.findNode("placeholder").height = art - 20
    m.top.findNode("progressTrack").translation = [18, art - 16]
    m.top.findNode("progressTrack").width = w - 36
    m.top.findNode("progressBar").translation = [18, art - 17]
    m.top.findNode("star").translation = [w - 30, 8]
    m.top.findNode("name").translation = [12, art + 10]
    m.top.findNode("name").width = w - 24
    m.top.findNode("name").height = 22
    m.top.findNode("meta").translation = [12, art + 34]
    m.top.findNode("meta").width = w - 24
    m.top.findNode("meta").height = 18
    m.width = w
end sub

sub showContent()
    item = m.top.itemContent
    if item = invalid then return
    m.top.findNode("name").text = item.title
    poster = m.top.findNode("poster")
    placeholder = m.top.findNode("placeholder")
    poster.uri = item.hdPosterUrl
    poster.visible = item.hdPosterUrl <> ""
    placeholder.visible = not poster.visible
    placeholder.text = item.title
    if item.contentType = "letter" then placeholder.text = item.description
    meta = m.top.findNode("meta")
    if meta <> invalid
        meta.text = ""
        if item.contentType <> "letter" and item.shortDescriptionLine1 <> invalid then meta.text = item.shortDescriptionLine1
    end if
    block = m.top.findNode("artBlock")
    if block <> invalid then block.color = artColor(item.title)
    star = m.top.findNode("star")
    if star <> invalid
        star.visible = false
        if item.shortDescriptionLine2 <> invalid then star.visible = item.shortDescriptionLine2 = "favorite"
    end if
    track = m.top.findNode("progressTrack")
    bar = m.top.findNode("progressBar")
    if track <> invalid and bar <> invalid
        progress = item.progress
        hasProgress = false
        if progress <> invalid then hasProgress = progress > 0
        track.visible = hasProgress
        bar.visible = hasProgress
        if hasProgress
            if progress > 1 then progress = 1
            bar.width = (m.width - 36) * progress
        end if
    end if
end sub

' Typographic block colors from the 1.5.1 palette; stable per title.
function artColor(title as String) as String
    colors = ["0x2F4A73FF", "0x4E3F68FF", "0x3D5866FF", "0x5A4B3AFF", "0x2B5560FF", "0x45406EFF"]
    total = 0
    for i = 1 to Len(title)
        total = total + Asc(Mid(title, i, 1))
        if i > 12 then exit for
    end for
    return colors[total mod colors.Count()]
end function

sub focusChanged()
    focused = m.top.focusPercent > 0.5
    m.top.findNode("ring").visible = focused
    color = "0x102143FF"
    if focused then color = "0x182B50FF"
    m.top.findNode("background").color = color
end sub
