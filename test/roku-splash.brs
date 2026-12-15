sub main()
    m.top = {visible: true, done: false}
    m.releaseTimer = {control: ""}
    m.animation = {control: "start"}
    m.picture = {opacity: 1}
    m.started = true
    m.skipKey = ""

    if not onKeyEvent("OK", true) then stop
    if m.picture.opacity <> 0 or m.animation.control <> "stop" or m.top.done then stop
    if not onKeyEvent("OK", true) or m.top.done then stop
    if not onKeyEvent("OK", false) or not m.top.done or m.top.visible then stop
    if onKeyEvent("right", true) then stop
    print "ROKU_SPLASH_OK"
end sub
