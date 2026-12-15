' Episode card (7.10): 150x84 thumbnail, series art as fallback, name, duration, progress.
sub showContent()
    item = m.top.itemContent
    if item = invalid then return
    episodeImage = textOf(item.hdPosterUrl)
    seriesImage = textOf(item.fhdPosterUrl)
    m.top.findNode("episodeArt").uri = episodeImage
    m.top.findNode("episodeArt").visible = episodeImage <> ""
    m.top.findNode("seriesArt").uri = seriesImage
    m.top.findNode("seriesName").text = textOf(item.shortDescriptionLine2)
    m.top.findNode("bigNumber").text = textOf(item.shortDescriptionLine1)
    m.top.findNode("code").text = textOf(item.shortDescriptionLine1)
    m.top.findNode("name").text = item.title
    m.top.findNode("synopsis").text = textOf(item.description)
    m.top.findNode("meta").text = textOf(item.releaseDate)
    progress = item.progress
    hasProgress = progress <> invalid and progress > 0
    m.top.findNode("progressTrack").visible = hasProgress
    m.top.findNode("progressBar").visible = hasProgress
    if hasProgress
        if progress > 1 then progress = 1
        m.top.findNode("progressBar").width = 150 * progress
    end if
    paint()
end sub

function textOf(value as Dynamic) as String
    if value = invalid then return ""
    return value
end function

sub paint()
    t = theme151()
    focused = m.top.focusPercent > 0.5 and m.top.listHasFocus
    m.top.findNode("ring").visible = focused
    m.top.findNode("fill").color = t.surface1
    if focused then m.top.findNode("fill").color = t.surface2
end sub
