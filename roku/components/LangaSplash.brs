sub init()
    m.top.visible = false
    m.picture = m.top.findNode("splashPicture")
    m.feature = m.top.findNode("feature")
    m.shortFade = m.top.findNode("shortFade")
    m.releaseTimer = m.top.findNode("releaseTimer")
    m.feature.observeField("state", "animationChanged")
    m.shortFade.observeField("state", "animationChanged")
    m.releaseTimer.observeField("fire", "completeSplash")
    m.started = false
    m.skipKey = ""
end sub

sub play()
    if m.started then return
    m.started = true
    m.top.visible = true
    m.top.setFocus(true)
    m.animation = m.feature
    if m.top.reduceMotion
        m.top.findNode("langaMark").translation = [380, 268]
        m.top.findNode("langaTrace").visible = false
        m.top.findNode("playTrace").visible = false
        m.animation = m.shortFade
    end if
    m.animation.control = "start"
end sub

sub animationChanged(event as object)
    if m.skipKey = "" and event.getData() = "finished" then completeSplash()
end sub

function onKeyEvent(key as string, press as boolean) as boolean
    if not m.started or m.top.done then return false

    if press
        if m.skipKey = ""
            m.skipKey = key
            m.animation.control = "stop"
            m.picture.opacity = 0
        end if
        m.releaseTimer.control = "stop"
        m.releaseTimer.control = "start"
    else if m.skipKey = key
        completeSplash()
    end if

    return true
end function

sub completeSplash()
    if m.top.done then return
    m.releaseTimer.control = "stop"
    m.top.visible = false
    m.top.done = true
end sub
