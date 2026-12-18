function parentalAdult(item as Object) as Boolean
    if item = invalid then return true
    text = ""
    for each key in ["name", "group", "category", "genre", "contentRating"]
        if item.DoesExist(key) and item[key] <> invalid then text = text + " " + LCase(item[key].ToStr())
    end for
    if item.DoesExist("adult") and (item.adult = true or item.adult = 1 or item.adult = "1") then return true
    if item.DoesExist("ageRating") and Val(item.ageRating.ToStr()) >= 18 then return true
    if m.adultRegex = invalid then m.adultRegex = CreateObject("roRegex", "adult|xxx|porn|erot|hentai|18\\+|tv-ma|r18", "i")
    return m.adultRegex.IsMatch(text)
end function
function parentalKids(item as Object) as Boolean
    if parentalAdult(item) then return false
    text = ""
    for each key in ["group", "category", "genre"]
        if item.DoesExist(key) and item[key] <> invalid then text = text + " " + LCase(item[key].ToStr())
    end for
    if item.DoesExist("kids") and item.kids = true then return true
    if m.kidsRegex = invalid then m.kidsRegex = CreateObject("roRegex", "infantil|infantis|kids|crianc|desenho|pre-escolar|disney junior|nick jr|baby", "i")
    return m.kidsRegex.IsMatch(text)
end function
function parentalAllowed(item as Object, kids as Boolean, unlocked as Boolean) as Boolean
    if item.DoesExist("type") and item.type = "letter" then return true
    if parentalAdult(item) then return unlocked and not kids
    if kids then return parentalKids(item)
    return true
end function
