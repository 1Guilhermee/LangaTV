function fakeNode() as Object
    return {focused: false, visible: false, itemFocused: 0, rowItemFocused: [0,0], content: {count: 1, GetChildCount: function() as Integer
        return m.count
    end function}, IsInFocusChain: function() as Boolean
        return m.focused
    end function, SetFocus: sub(value as Boolean)
        m.focused = value
    end sub}
end function
sub resetFocus()
    for each key in m.nodes
        m.nodes[key].focused = false
    end for
end sub
sub check(value as Boolean, label as String)
    if not value
        print "FAIL: " + label
        stop
    end if
    print "PASS: " + label
end sub
sub main()
    m.nodes = {}
    for each key in ["island", "menu", "grid", "welcome", "video", "supportGroup", "homeGroup", "homeRows", "searchRows", "searchKeyboard", "categoryPanel", "welcomeAdd", "welcomeUrl", "homePlay", "homeDetails"]
        m.nodes[key] = fakeNode()
    end for
    m.top = {nodes: m.nodes, dialog: invalid, findNode: function(key as String) as Object
        return m.nodes[key]
    end function}
    for each key in ["island", "menu", "grid", "welcome", "video", "supportGroup", "homeGroup", "homeRows", "searchRows", "searchKeyboard"]
        m[key] = m.nodes[key]
    end for
    m.items = [{name: "A"}]
    m.history = []
    m.menu.focused = true
    check(onKeyEvent("right", true), "menu right handled")
    check(m.grid.focused, "menu reaches grid")
    resetFocus()
    m.grid.focused = true
    m.grid.itemFocused = 2
    check(not onKeyEvent("left", true), "grid retains native Left inside a row")
    check(not m.menu.focused, "grid Left does not steal focus")
    m.grid.itemFocused = 0
    check(onKeyEvent("left", true), "left boundary reaches menu")
    check(m.menu.focused, "menu focused at left boundary")
    resetFocus()
    m.grid.focused = true
    check(not onKeyEvent("OK", true), "OK belongs to the native grid")
    m.top.dialog = {}
    check(not onKeyEvent("left", true), "dialog retains its arrows")
    check(not m.menu.focused, "dialog cannot lose focus to menu")
    m.top.dialog = invalid
    resetFocus()
    m.homeGroup.visible = true
    m.nodes.homePlay.focused = true
    check(onKeyEvent("right", true), "home play to details")
    check(m.nodes.homeDetails.focused, "details focused")
    resetFocus()
    m.nodes.homeDetails.focused = true
    check(onKeyEvent("down", true), "home buttons reach rows")
    check(m.homeRows.focused, "home rows focused")
    m.homeGroup.visible = false
    resetFocus()
    m.searchKeyboard.visible = true
    m.searchRows.focused = true
    m.searchRows.rowItemFocused = [0,2]
    check(not onKeyEvent("left", true), "search row preserves Left inside row")
    m.searchRows.rowItemFocused = [0,0]
    check(onKeyEvent("left", true), "search left boundary returns to keyboard")
    check(m.searchKeyboard.focused, "search keyboard focused")
    resetFocus()
    m.searchKeyboard.focused = true
    check(onKeyEvent("right", true), "keyboard reaches search results")
    check(m.searchRows.focused, "search results focused")
    m.searchKeyboard.visible = false
    resetFocus()
    m.welcome.visible = true
    m.nodes.welcomeAdd.focused = true
    check(onKeyEvent("right", true), "welcome add to URL")
    check(m.nodes.welcomeUrl.focused, "welcome URL focused")
    check(not onKeyEvent("left", false), "key release is not consumed")
    resetFocus()
    m.island.visible = true
    m.nodes.welcomeAdd.focused = true
    check(onKeyEvent("down", true), "welcome reaches support island")
    check(m.island.focused, "support island focused")
    resetFocus()
    m.island.focused = true
    check(not onKeyEvent("OK", true), "support island retains native OK")
    check(onKeyEvent("left", true), "support island returns to menu")
    check(m.menu.focused, "menu reached from support island")
    for each key in ["name", "poster", "placeholder", "background"]
        m.nodes[key] = fakeNode()
    end for
    m.top.itemContent = {title: "A · 413", hdPosterUrl: "", contentType: "letter", description: "A"}
    showContent()
    check(m.nodes.placeholder.text = "A", "letter tiles display the letter")
    check(m.nodes.name.text = "A · 413", "letter tile retains readable caption")
    check(not m.nodes.poster.visible, "letter tiles do not repeat the app logo")
    m.top.itemContent = {title: "Filme local", hdPosterUrl: "https://example.invalid/poster.jpg", contentType: "movie"}
    showContent()
    check(m.nodes.poster.visible, "movie tile shows its own poster")
    check(m.nodes.name.text = "Filme local", "movie tile retains readable title")
    print "ROKU_REMOTE_OK"
end sub
