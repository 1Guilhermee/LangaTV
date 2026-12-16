' Continuar assistindo na Roku: uma entrada por série, próximo episódio e remoção.
sub Main()
    m.fails = 0
    info = {}
    info["s1:1:1"] = ep("s1", 1, 1, 100)
    info["s1:1:3"] = ep("s1", 1, 3, 200)
    info["s1:1:2"] = ep("s1", 1, 2, 300)
    info["m1"] = {id: "m1", name: "Filme", type: "movie", duration: 6000, watchedAt: 50}
    progress = {}
    progress["s1:1:1"] = 600
    progress["s1:1:3"] = 120
    progress["s1:1:2"] = 900
    progress["m1"] = 30

    cards = continueItems(info, progress, {}, {})
    check(cards.Count() = 2, "duplicados da série viram um cartão")
    check(cards[0].id = "s1:1:3", "cartão aponta para o episódio mais avançado")
    check(cards[0].continueKey = "s1", "chave da série")
    check(cards[1].id = "m1", "filme mantém a regra antiga")
    check(info["s1:1:1"].name = "Série", "registros antigos preservados")

    watched = {}
    watched["s1:1:3"] = 1
    info["s1:1:3"].nextEpisode = {id: "s1:1:4", season: 1, episode: 4, name: "Série", type: "episode"}
    cards = continueItems(info, progress, watched, {})
    check(cards[0].id = "s1:1:4", "episódio visto aponta para o próximo")
    check(cards[0].continueLabel = "Próximo: T1 E4", "texto do próximo episódio")

    info["s1:1:3"].Delete("nextEpisode")
    cards = continueItems(info, progress, watched, {})
    check(cards.Count() = 1 and cards[0].id = "m1", "sem próximo episódio a série sai")

    progress.Delete("s1:1:3")
    full = {}
    full["s1:1:3"] = 1
    info["s1:1:3"].nextEpisode = {id: "s1:1:4", season: 1, episode: 4, name: "Série", type: "episode"}
    cards = continueItems(info, progress, full, {})
    check(cards[0].id = "s1:1:4", "fim do vídeo sem progresso salvo ainda leva ao próximo")

    hidden = {}
    hidden["s1"] = 300
    cards = continueItems(info, progress, full, hidden)
    check(cards.Count() = 1 and cards[0].id = "m1", "remover tira a série inteira")
    check(full.DoesExist("s1:1:3"), "remover mantém as marcas de assistido")
    info["s1:2:1"] = ep("s1", 2, 1, 400)
    progress["s1:2:1"] = 60
    cards = continueItems(info, progress, full, hidden)
    check(cards[0].id = "s1:2:1", "assistir de novo depois de remover traz a série de volta")

    old = {}
    old["s2:1:5"] = {id: "s2:1:5", season: 1, episode: 5, name: "Antiga", duration: 1000}
    oldProgress = {}
    oldProgress["s2:1:5"] = 950
    check(isWatched(old["s2:1:5"], oldProgress, {}), "90% conta como assistido")
    oldProgress["s2:1:5"] = 400
    check(not isWatched(old["s2:1:5"], oldProgress, {}), "parcial não é assistido")
    cards = continueItems(old, oldProgress, {}, {})
    check(cards.Count() = 1 and cards[0].continueKey = "s2", "registro sem campos novos continua aparecendo")

    list = [ep("s3", 1, 2, 0), ep("s3", 2, 1, 0), ep("s3", 1, 3, 0), ep("x", 1, 3, 0)]
    nextOne = nextEpisodeOf(ep("s3", 1, 2, 0), list)
    check(nextOne.id = "s3:1:3", "próximo na mesma temporada")
    nextOne = nextEpisodeOf(ep("s3", 1, 3, 0), list)
    check(nextOne.id = "s3:2:1", "próximo na temporada seguinte")
    check(nextEpisodeOf(ep("s3", 2, 1, 0), list) = invalid, "último episódio não tem próximo")
    check(seriesKeyOf({id: "a:b:1:2", season: 1, episode: 2}) = "a:b", "chave com dois-pontos no id")

    if m.fails = 0 then print "ROKU_CONTINUE_OK"
end sub

function ep(series as String, season as Integer, episode as Integer, stamp as Integer) as Object
    return {id: series + ":" + season.ToStr() + ":" + episode.ToStr(), season: season, episode: episode, name: "Série", type: "episode", duration: 1000, watchedAt: stamp}
end function

sub check(ok as Boolean, label as String)
    if not ok
        m.fails = m.fails + 1
        print "FALHOU: " + label
    end if
end sub
