sub showContent()
    item = m.top.itemContent
    if item = invalid then return
    m.top.findNode("name").text = item.title
    poster = m.top.findNode("poster")
    placeholder = m.top.findNode("placeholder")
    poster.uri = item.hdPosterUrl
    poster.visible = item.hdPosterUrl <> ""
    placeholder.visible = not poster.visible
    placeholder.text = Left(item.title, 2)
    if item.contentType = "letter" then placeholder.text = item.description
end sub

sub focusChanged()
    color = "#171a1f"
    if m.top.focusPercent > 0.4 then color = "#2c323b"
    m.top.findNode("background").color = color
end sub
