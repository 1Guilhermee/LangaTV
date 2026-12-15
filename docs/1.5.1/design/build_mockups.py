"""Build static review screens only. Does not touch application code."""
from pathlib import Path
from html import escape

ROOT = Path(__file__).resolve().parent
NAV = ['Início','Ao vivo','Filmes','Séries','Animes','Doramas','Rádios','Favoritos','Busca','Minhas listas','Configurações','Apoiar']
CATALOG = [
    ('A Última Estação','2025 · Drama','a'),('Cais Norte','2024 · Série','b'),
    ('Entre Ruas','2026 · Suspense','c'),('Linha do Tempo','2025 · Ficção','d'),
    ('Horizonte Curto','2023 · Aventura','e'),('Vento Sul','2024 · Drama','b')]

def tile(i, focus=False):
    title, meta, color = CATALOG[i % len(CATALOG)]
    return f'<div class="tile{" focus" if focus else ""}"><div class="art {color}"><b>{title}</b></div><div class="meta"><strong>{title}</strong><span>{meta}</span></div></div>'

def shelf(title, ids, focus=-1):
    return f'<div class="shelf-title">{title} <span class="small">→</span></div><div class="shelf">'+''.join(tile(i,j==focus) for j,i in enumerate(ids))+'</div>'

def button(t, primary=False, focus=False):
    return f'<span class="btn{" primary" if primary else ""}{" focus" if focus else ""}">{t}</span>'

def field(label,value,focus=False):
    return f'<div class="field"><label>{label}</label><div class="box{" focus" if focus else ""}">{escape(value)}</div></div>'

def row(label,value='',focus=False):
    return f'<div class="listrow{" focus" if focus else ""}"><strong>{label}</strong><span>{value}</span></div>'

def panel(title,content): return f'<section class="panel"><h2>{title}</h2>{content}</section>'

def keys(url=False):
    letters='ABCDEFGHIJKLMNOPQRSTUVWXYZ'; letters += '0123456789' if url else ''
    cells=[]
    for c in letters: cells.append(f'<div class="key{" focus" if c==("/" if url else "A") else ""}">{c}</div>')
    while len(cells)%9: cells.append('<div class="key blank"></div>')
    shortcuts = '<div class="keyshortcut"><span>https://</span><span>.</span><span>/</span><span>:</span><span>@</span><span>-</span><span>_</span></div>' if url else ''
    actions = ['Símbolos','Maiúsculas','Espaço','Apagar','Limpar','Concluir'] if url else ['Espaço','Apagar','Limpar','Buscar']
    return f'<div class="keyboard">{shortcuts}<div class="keygrid">{"".join(cells)}</div><div class="keyactions">'+''.join(button(a,primary=a in ('Concluir','Buscar')) for a in actions)+'</div></div>'

def settings(tv=False):
    cats=['Reprodução','Listas e fontes','Perfis e proteção','Aparência e acesso','Atualizações','Apoiar']
    shapes=['<path d="M7 4v16l13-8z"/>','<path d="M4 6h16M4 12h16M4 18h16"/>','<circle cx="12" cy="8" r="4"/><path d="M4 21c0-5 16-5 16 0"/>','<circle cx="12" cy="12" r="4"/><path d="M12 1v3M12 20v3M1 12h3M20 12h3"/>','<path d="M21 7v5h-5M3 17v-5h5"/><path d="M4 8a9 9 0 0 1 16 0M20 16a9 9 0 0 1-16 0"/>','<path d="M12 21s-9-5-9-11a5 5 0 0 1 9-3 5 5 0 0 1 9 3c0 6-9 11-9 11z"/>']
    states=['Equilibrado','2 fontes','Proteção ativa','Padrão','Em dia','Voluntário']
    left=''.join(f'<div class="settings-cat{" sel" if c=="Reprodução" else ""}"><span class="cat-left"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">{shapes[i]}</svg><span>{c}</span></span><span class="cat-state">{states[i]} &nbsp;›</span></div>' for i,c in enumerate(cats))
    opts=row('Menor atraso ao vivo','Equilibrado',True)+row('Continuar assistindo','Ativado')
    if tv: opts+=row('Legendas','No player, se disponíveis')
    else: opts+=row('Reprodução automática','Desativada')+row('Volume padrão','70%')+row('Legendas','Escolher no player')
    right=panel('Reprodução',opts+'<div class="divider"></div><p class="small">As opções variam conforme o aparelho. Nada aqui altera suas listas.</p>')
    return '<h1>Configurações</h1><p class="lead">Escolha uma categoria. Os ajustes aparecem à direita.</p><div class="split"><div>'+left+'</div><div class="settings-detail">'+right+'</div></div>'

def settings_mobile():
    html=settings(False)
    html=html.replace('Escolha uma categoria. Os ajustes aparecem à direita.','Escolha o que deseja ajustar.')
    return html.replace('<div class="settings-detail">'+panel('Reprodução',row('Menor atraso ao vivo','Equilibrado',True)+row('Continuar assistindo','Ativado')+row('Reprodução automática','Desativada')+row('Volume padrão','70%')+row('Legendas','Escolher no player')+'<div class="divider"></div><p class="small">As opções variam conforme o aparelho. Nada aqui altera suas listas.</p>')+'</div>','')

def home():
    hero='<div class="hero"><div class="copy"><span class="caps">Da sua biblioteca</span><h1>O próximo capítulo<br>começa aqui.</h1><p class="small">A Última Estação · Episódio 3 · 42 min</p>'+button('Continuar assistindo',True,True)+button('Detalhes')+'</div><div class="visual"><span>A ÚLTIMA<br>ESTAÇÃO</span></div></div>'
    return hero+shelf('Continue de onde parou',[0,1,2],-1)+shelf('Explore seus filmes',[3,4,5],-1)

def welcome():
    return '<div style="padding:55px 70px;background:#102143;border:1px solid #47618d"><span class="caps">Sua biblioteca começa aqui</span><h1 style="font-size:48px;margin:15px 0">Adicione uma lista<br>para começar.</h1><p class="lead">O LangaTV reproduz conteúdo das fontes que você informar. Nenhum catálogo vem incluído.</p><div style="margin-top:30px">'+button('Adicionar lista',True,True)+button('Como funciona')+'</div></div><div class="columns">'+panel('M3U','<p>Link para sua lista.</p>')+panel('Xtream','<p>Servidor, usuário e senha.</p>')+panel('URL','<p>Canais, rádios, filmes ou séries.</p>')+'</div>'

def profile():
    cards=''.join(f'<div class="profilecard{" focus" if i==0 else ""}"><div class="avatar">{letter}</div><span>{name}</span></div>' for i,(letter,name) in enumerate([('P','Principal'),('I','Infantil')]))
    return '<div style="text-align:center;margin-top:40px"><h1>Quem vai assistir?</h1><p class="lead">Favoritos e progresso ficam no perfil escolhido.</p></div><div class="profilegrid">'+cards+'<div class="profilecard add"><div class="avatar">+</div><span>Criar perfil</span></div></div><div style="text-align:center;margin-top:30px">'+button('Editar perfis')+'</div>'

def profile_form():
    return '<h1>Criar perfil</h1><p class="lead">Escolha um nome. Você poderá editar depois.</p><div style="width:530px;margin-top:35px">'+field('Nome do perfil','Novo perfil',True)+row('Somente infantil','Desativado')+'<p class="small">O conteúdo adulto continua bloqueado até o responsável liberar com senha.</p><div style="margin-top:22px">'+button('Salvar perfil',True)+button('Cancelar')+'</div></div>'

def live(guide=False):
    if guide:
        chans=''.join(f'<div class="channel{" sel" if i==0 else ""}"><strong>Canal {i+1:02}</strong><span class="now">Agora · Programa {i+1}</span><span>A seguir · Próximo programa</span></div>' for i in range(5))
        return '<h1>Guia de TV</h1><p class="lead">Programação da lista, quando disponível.</p><div class="guide">'+chans+'</div><p class="small" style="margin-top:14px">Sem guia na fonte? O canal continua disponível para assistir.</p>'
    groups=panel('Grupos',row('Todos os canais','128',True)+row('Notícias','18')+row('Esportes','22')+row('Cultura','16'))
    channels=panel('Canais',row('Canal 01','AO VIVO',True)+row('Canal 02','')+row('Canal 03','')+row('Canal 04',''))
    preview=panel('Canal 01','<div style="height:160px;background:#214b91;padding:22px;font-size:30px;font-weight:700">CANAL<br>01</div><p>Agora · Programa 01</p><p class="small">A seguir · Programa 02</p>'+button('Assistir',True))
    return '<h1>Ao vivo</h1><p class="lead">Grupos, canais e informações da sua lista.</p><div class="columns" style="grid-template-columns:200px 310px 1fr">'+groups+channels+preview+'</div>'

def catalog(kind):
    title={'filmes':'Filmes','series':'Séries','radios':'Rádios','favoritos':'Favoritos'}[kind]
    chips='<div class="seg"><span class="on">Todos</span><span>Drama</span><span>Aventura</span><span>Outros</span></div>'
    if kind=='radios':
        return '<h1>Rádios</h1><p class="lead">Ouça suas estações. A reprodução continua enquanto você navega.</p>'+chips+'<div class="columns">'+panel('Rádio Aurora',row('Ao vivo','Áudio',True)+button('Ouvir',True))+panel('Rádio Horizonte',row('Ao vivo','Áudio')+button('Ouvir'))+panel('Rádio 03',row('Ao vivo','Áudio')+button('Ouvir'))+'</div>'
    return f'<h1>{title}</h1><p class="lead">Títulos da sua biblioteca. Filtre por grupo ou busque pelo nome.</p>'+chips+shelf('Sua seleção',[0,1,2,3,4],0)+shelf('Continue explorando',[5,4,3,2,1],-1)

def detail():
    return '<div style="display:grid;grid-template-columns:270px 1fr;grid-column-gap:28px"><div class="tile" style="width:270px;height:365px">'+tile(1).split('<div class="art')[1].split('</div><div class="meta">')[0].join([]) if False else '<div style="display:grid;grid-template-columns:270px 1fr;grid-column-gap:28px"><div style="width:270px;height:360px;background:#5b456b;padding:28px;font-size:34px;font-weight:700;line-height:1.05">CAIS<br>NORTE</div><div><span class="caps">Série da sua biblioteca</span><h1 style="margin:12px 0">Cais Norte</h1><p class="lead">2024 · Drama · 2 temporadas</p><p style="margin:22px 0;max-width:530px">Histórias que se cruzam em uma cidade à beira-mar. Sinopse ilustrativa para avaliação do layout.</p>'+button('Continuar',True,True)+button('Desde o início')+button('Favoritar')+'<div class="seg"><span class="on">Temporada 1</span><span>Temporada 2</span><span>Especiais</span></div>'+row('Episódio 1 · Chegada','42 min')+row('Episódio 2 · A travessia','39 min')+'</div></div>'

def detail_new(kind='filme',state='normal'):
    movie=kind=='filme'
    title='A Última Estação' if movie else 'Cais Norte'
    synopsis=('Uma viagem interrompida reúne passageiros que jamais pensaram dividir a mesma história. Ao longo de uma noite, pequenas escolhas mudam o destino de todos. Quando a última estação fecha, três desconhecidos descobrem que carregam pedaços de uma mesma lembrança. Para seguir viagem, terão de decidir o que vale a pena revelar e o que deve permanecer no passado.' if movie else 'Histórias de uma cidade à beira-mar se cruzam quando o antigo cais volta a funcionar. Uma família tenta reconstruir seus laços enquanto a cidade descobre o que ficou para trás. A reabertura traz visitantes, notícias esquecidas e uma promessa feita muitos anos antes. Cada episódio acompanha uma pessoa que encontra no cais um novo começo.')
    if state=='missing':synopsis='Sinopse não informada pela lista.'
    meta=('2025 · Drama · 1h 48min · Grupo: Filmes' if movie else '2024 · Drama · 2 temporadas · Grupo: Séries')
    actions=button('Assistir',True,True)+button('Favoritar') if movie else button('Continuar',True,True)+button('Ver episódios')+button('Favoritar')
    expanded='<div class="detail-expanded"><div class="detail-expanded-head"><h2>Sinopse completa</h2><span>Fechar</span></div><p>'+synopsis+'</p><p>O texto completo rola pelas setas. Voltar fecha este painel e devolve o foco a Ler mais.</p></div>' if state=='expanded' else ''
    return '<div class="detail-new"><div class="detail-art '+('movie' if movie else 'series')+'"><span>'+title.upper().replace(' ','<br>',1)+'</span><small>Arte ilustrativa temporária</small></div><div class="detail-content"><span class="caps">'+('Filme' if movie else 'Série')+' · da sua lista</span><h1>'+title+'</h1><p class="detail-meta">'+meta+'</p><h2>Sinopse</h2><p class="detail-synopsis'+(' missing' if state=='missing' else '')+'">'+synopsis+'</p>'+('' if state=='missing' else '<span class="detail-more" role="button">Ler mais</span>')+'<div class="detail-actions">'+actions+'</div><p class="small">Os dados desta maquete são fictícios. Em uso, o texto vem da lista.</p></div>'+expanded+'</div>'

EPISODE_SCENE = '<svg viewBox="0 0 160 90" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="160" height="90" fill="#546a81"/><rect y="59" width="160" height="31" fill="#314f65"/><circle cx="118" cy="29" r="11" fill="#d7c99f"/><path d="M0 65 39 49 72 61 105 46 160 62V90H0Z" fill="#415966"/><path d="M8 57h98v4H8zM34 39h5v18h-5zm44-8h4v26h-4z" fill="#b8c6bf"/><path d="M15 72h135M25 78h84" stroke="#718995" stroke-width="2"/></svg>'
EPISODES = [
    ('E1','Chegada','42 min','Uma chegada muda a rotina do cais.',True,68),
    ('E2','A travessia','39 min','Uma viagem curta revela uma pista.',False,0),
    ('E3','Porto aberto','44 min','Velhas histórias voltam à superfície quando o cais reabre e uma antiga promessa precisa ser cumprida.',True,0),
    ('E4','Noite de vento','41 min','O cais precisa tomar uma decisão.',True,0),
]

def episode_card(data,focus=False):
    number,title,duration,summary,own,progress=data
    picture=EPISODE_SCENE if own else '<span class="episode-cover-name">CAIS<br>NORTE</span><span class="episode-cover-number">'+number+'</span>'
    image='<div class="episode-image '+('own' if own else 'fallback')+'" role="img" aria-label="'+('Ilustração provisória do episódio' if own else 'Capa da série usada como reserva')+'">'+picture+('<div class="episode-progress"><i style="width:'+str(progress)+'%"></i></div>' if progress else '')+'</div>'
    return '<div class="episode-card'+(' focus' if focus else '')+'" role="button" aria-label="'+number+' '+title+', '+duration+'">'+image+'<div class="episode-copy"><div class="episode-title"><span>'+number+'</span><strong>'+title+'</strong></div><p>'+summary+'</p><span class="episode-duration">'+duration+(' · Continuar' if progress else '')+'</span></div><span class="episode-play" aria-hidden="true">▶</span></div>'

def episodes():
    seasons='<div class="episode-seasons" aria-label="Temporadas"><span class="on">Temporada 1</span><span>Temporada 2</span><span>Especiais</span></div>'
    panel='<aside class="episode-focus-panel"><span class="caps">Em foco · Temporada 1</span><h2>E3 · Porto aberto</h2><p>Velhas histórias voltam à superfície quando o cais reabre. Uma conversa ao amanhecer muda o rumo da família e leva o grupo a revisitar uma promessa antiga.</p><span>44 min</span><p class="small">OK assiste. Voltar retorna à série.</p></aside>'
    cards=''.join(episode_card(item,i==2)+(panel.replace('episode-focus-panel','episode-focus-panel mobile-only') if i==2 else '') for i,item in enumerate(EPISODES))
    return '<div class="episodes-page"><div class="episodes-heading"><span class="caps">Cais Norte · Série da sua biblioteca</span><h1>Episódios</h1><p class="lead">Escolha um capítulo para assistir.</p></div>'+seasons+'<div class="episode-layout"><div class="episode-list">'+cards+'</div>'+panel+'</div><p class="small episodes-note">Títulos, sinopses e imagens ilustrativos; a fonte informa os dados reais quando disponíveis.</p></div>'

PLAYER_ICONS = {
 'close':'<path d="M18 6 6 18M6 6l12 12"/>',
 'star':'<path d="m12 2 3.1 6.3 7 1-5 4.9 1.2 7-6.3-3.3-6.3 3.3 1.2-7-5-4.9 7-1z"/>',
 'pause':'<path d="M8 5v14M16 5v14" stroke-width="4"/>',
 'play':'<path d="m8 5 11 7-11 7z" fill="currentColor" stroke="none"/>',
 'back10':'<path d="M6 8H2V4M2 8a10 10 0 1 1-.3 8"/><text x="12" y="16" text-anchor="middle" stroke="none" fill="currentColor" font-size="9" font-weight="700">10</text>',
 'forward10':'<path d="M18 8h4V4M22 8a10 10 0 1 0 .3 8"/><text x="12" y="16" text-anchor="middle" stroke="none" fill="currentColor" font-size="9" font-weight="700">10</text>',
 'source':'<path d="M4 7h12v10H4zM8 4h12v10M12 1h10v10"/>',
 'nextsource':'<path d="m4 5 8 7-8 7zM13 5l8 7-8 7z"/>',
 'captions':'<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M6 11h5M6 15h7M15 11h3M16 15h2"/>',
}

def player_action(icon,label,focus=False,disabled=False,large=False):
    cls='player-action'+(' focus' if focus else '')+(' disabled' if disabled else '')+(' large' if large else '')
    attr=' aria-disabled="true"' if disabled else ''
    svg=f'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{PLAYER_ICONS[icon]}</svg>'
    return f'<span class="{cls}" role="button" aria-label="{label}"{attr}>{svg}<span class="player-label">{label}</span></span>'

def player(mode='normal', device='tv'):
    one = mode=='one'
    focus_play = ' focus' if mode in ('normal','one') else ''
    focus_source = ' focus' if mode=='switching' else ''
    controls = '<div class="player-controls line-buttons">'+player_action('back10','Voltar 10 segundos')+player_action('play' if mode=='paused' else 'pause','Tocar' if mode=='paused' else 'Pausar',bool(focus_play),large=True)+player_action('forward10','Avançar 10 segundos')+player_action('source','1 fonte disponível' if one else 'Fonte 1 de 3',bool(focus_source),one)+player_action('nextsource','Outra fonte',disabled=one)+player_action('captions','Legendas')+'</div>'
    instruction = {'tv':'Selecione com OK. Voltar fecha a lista.','computador':'Clique ou pressione Enter para escolher.','celular':'Toque na fonte para escolher.'}[device]
    sources = '<div class="source-dialog"><div class="source-dialog-head"><span>Trocar fonte</span><span class="source-close">Fechar</span><h2>Escolha uma fonte</h2><p>'+instruction+'</p></div><div class="source-row selected"><strong>Fonte 1 · Lista Principal</strong><span>Atual · em reprodução</span></div><div class="source-row focus"><strong>Fonte 2 · Catálogo extra</strong><span>Disponível</span></div><div class="source-row"><strong>Fonte 3</strong><span>Disponível</span></div></div>'
    error = '<div class="player-error"><span class="caps">Reprodução interrompida</span><h2>Nenhuma fonte compatível respondeu.</h2><p>Você pode tentar a próxima ou escolher uma fonte da lista.</p><div class="error-actions"><span class="focus">Tentar outra fonte</span><span>Escolher fonte</span></div></div>'
    top = '<div class="player-topline line-top"><div class="player-now"><strong>Cais Norte · Episódio 3</strong><span>Série · Temporada 1</span></div><div class="player-topactions">'+player_action('star','Favoritar')+player_action('close','Fechar player')+'</div></div>'
    timeline = '<div class="player-time-row line-time"><span>18:22</span><div class="player-timeline'+(' focus' if mode=='timeline' else '')+'"><div class="player-progress"><i></i></div><span class="time-thumb"></span>'+('<span class="time-bubble">18:22</span>' if mode=='timeline' else '')+'</div><span>42:00</span></div>'
    toast = '<div class="player-toast">Trocando para Fonte 2…</div>' if mode=='switching' else ''
    return '<div class="player-stage">'+top+'<div class="player-hud">'+timeline+controls+'</div>'+toast+ (sources if mode=='sources' else error if mode=='error' else '')+'</div>'

SEARCH_TYPES = ['Todos','Canais','Filmes','Séries','Animes','Doramas','Rádios']
SEARCH_RESULTS = [
    ('Cais Norte','Série','b'), ('Cais do Vento','Série','c'),
    ('Rota do Cais','Filme','a'), ('Rádio do Cais','Rádio','d'),
    ('Canal do Cais','Canal','e'), ('Vento do Norte','Doramas','b')]

def result_card(item, focus=False):
    title, kind, color = item
    return f'<div class="result-card{" focus" if focus else ""}"><div class="result-art {color}"><strong>{title}</strong></div><div class="result-meta"><b>{title}</b><span>{kind}</span></div></div>'

def search_filters():
    return '<div class="search-filters" aria-label="Filtrar por tipo">'+''.join(f'<span class="{"on" if t=="Todos" else ""}">{t}</span>' for t in SEARCH_TYPES)+'</div>'

def search(mode='tv', state='found'):
    results = ''.join(result_card(item,i==0) for i,item in enumerate(SEARCH_RESULTS[:4 if mode=='tv' else 6]))
    query = {'empty':'','loading':'ca','none':'sem sinal','found':'cais'}[state]
    entry = '<div class="search-entry"><h1>Busca</h1><p class="lead">Encontre algo na sua biblioteca.</p>'+field('Buscar títulos, canais ou rádios',query or 'Digite para buscar',False)
    if mode=='tv':
        entry += keys(False)+'<p class="small search-hint">→ Da tecla Buscar, entre nas capas. Voltar retorna ao teclado.</p>'
    else:
        entry += '<p class="small search-hint">Resultados aparecem enquanto você digita.</p>'
    entry += '</div>'
    if state=='empty':
        found = '<div class="search-results"><div class="search-results-head"><h2>Por onde começar</h2></div><div class="search-state"><strong>Busque na sua biblioteca</strong><p>Digite um nome. Canais, filmes, séries, animes, doramas e rádios aparecem aqui conforme você escreve.</p><p class="small">Atalho no computador: /</p></div></div>'
    elif state=='loading':
        found = '<div class="search-results"><div class="search-results-head"><h2>Buscando “ca”</h2><span>Atualizando resultados…</span></div>'+search_filters()+'<div class="result-grid">'+''.join('<div class="result-skeleton"><div></div><span></span></div>' for _ in range(4))+'</div></div>'
    elif state=='none':
        found = '<div class="search-results"><div class="search-results-head"><h2>Nenhum resultado</h2></div>'+search_filters()+'<div class="search-state"><strong>Nada com “sem sinal”</strong><p>Confira o nome ou tente outro tipo de conteúdo.</p><p class="small">Títulos bloqueados neste perfil não aparecem na busca.</p></div></div>'
    else:
        found = '<div class="search-results"><div class="search-results-head"><h2>Resultados para “cais”</h2><span>6 encontrados</span></div>'+search_filters()+'<div class="result-grid">'+results+'</div><p class="small search-more">Mais resultados: escolha um tipo e avance pela página.</p></div>'
    return '<div class="search-shell">'+entry+found+'</div>'

def search_mobile():
    return search('celular')

def lists():
    return '<h1>Minhas listas</h1><p class="lead">Gerencie as fontes que alimentam sua biblioteca.</p><div class="splitwide"><div>'+panel('Fontes adicionadas',row('Lista principal · M3U','Atualizada hoje, 14:20',True)+row('Catálogo extra · URL','Atualizada ontem')+'<div style="margin-top:20px">'+button('Atualizar lista')+button('Remover lista')+'</div>')+'</div>'+panel('Adicionar outra fonte','<p>Use um link M3U, dados Xtream ou URL de catálogo.</p>'+button('Adicionar lista',True))+'</div>'

def add_list(mode):
    tabs='<div class="seg"><span class="'+('on' if mode=='m3u' else '')+'">M3U</span><span class="'+('on' if mode=='xtream' else '')+'">Xtream</span><span class="'+('on' if mode=='url' else '')+'">URL</span></div>'
    if mode=='m3u':
        inputs=field('Nome da lista','Minha lista')+field('Link M3U','https://exemplo.com/lista.m3u',True)+'<p class="small">No computador e celular, também é possível escolher um arquivo M3U de até 32 MB.</p>'
    elif mode=='xtream':
        inputs=field('Servidor','https://servidor.exemplo')+field('Usuário','usuario')+field('Senha','••••••••',True)
    else:
        inputs=field('URL · Canais e rádios','https://exemplo.com/catalogo.txt',True)+field('URL · Filmes e séries','https://exemplo.com/indice.txt')
    return '<h1>Adicionar lista</h1><p class="lead">Seus dados ficam na sua fonte. Escolha o formato recebido.</p>'+tabs+'<div class="splitwide"><div>'+panel({'m3u':'Link M3U','xtream':'Xtream Codes','url':'Catálogo por URL'}[mode],inputs+'<div style="margin-top:15px">'+button('Conectar lista',True)+button('Cancelar')+'</div>')+'</div><div>'+panel('Antes de conectar','<p>Use somente listas que você tem direito de acessar.</p><p class="small">O LangaTV não inclui canais, filmes ou séries.</p>')+'</div></div>'+( '<div style="position:absolute;left:0;bottom:0;background:#09162f;width:100%;padding:8px 0">'+keys(True)+'</div>' if mode=='url' else '')

def add_url_keyboard():
    return '<h1>Adicionar lista · URL</h1><p class="lead">O endereço digitado fica visível durante toda a entrada.</p>'+field('URL · Canais e rádios','https://exemplo.com/catalogo.txt',True)+keys(True)+'<div class="keyboard-context">'+panel('Dica de navegação','<p>Setas mudam de tecla. OK insere o caractere.</p><p>Voltar fecha o teclado e mantém o endereço.</p><p class="small">A opção selecionada permanece destacada por contorno e preenchimento.</p>')+'</div>'

def parental():
    return '<h1>Perfis e proteção</h1><p class="lead">O conteúdo adulto fica bloqueado por padrão.</p><div class="splitwide">'+panel('Controle parental',row('Bloqueio adulto','Ativado',True)+row('Senha do responsável','Criar ou alterar')+row('Perfil Infantil','Ativado')+row('Trocar de perfil','Exige senha ao sair do Infantil'))+panel('Proteção ativa','<p>Itens bloqueados não aparecem no início, nas listas ou na busca.</p><p>Uma tentativa de reproduzir conteúdo bloqueado pede autorização.</p><span class="badge">Aguarde 1 minuto após tentativas incorretas</span>')+'</div>'

def updates():
    return '<h1>Atualizações</h1><p class="lead">Android TV · versão instalada 1.5.1</p><div style="width:600px;margin-top:24px">'+panel('Nova versão disponível · exemplo',row('Versão 1.5.2','Atualização opcional')+'<p class="small">Baixe quando quiser. A instalação só começa após sua confirmação.</p><div style="margin-top:24px">'+button('Baixar agora',True,True)+button('Depois')+button('Pular esta versão')+'</div><p class="small" style="margin-top:18px">Durante o download: progresso e Cancelar download.</p>')+'</div>'

def support():
    return '<h1>Apoiar</h1><p class="lead">Se o LangaTV é útil para você, é possível apoiar o projeto.</p><div class="splitwide">'+panel('Apoio por Pix','<p>Escaneie o QR com o aplicativo do seu banco. Confira os dados antes de confirmar no banco.</p><div style="width:195px;height:195px;background:#fff;color:#10244d;padding:24px;font-weight:700;text-align:center;margin-top:18px">QR PIX<br><span class="small">prévia ilustrativa</span></div>')+panel('Como funciona','<p>O apoio é voluntário. O aplicativo continua disponível sem pagamento.</p><p class="small">O QR final vem da configuração do projeto e é igual em todos os aparelhos.</p>')+'</div>'

def downloads():
    return '<h1>Downloads</h1><p class="lead">Escolha seu aparelho. Esta página existe somente no site.</p><div class="columns">'+panel('Windows','<p>Instalador e versão portátil.</p>'+button('Baixar para Windows',True))+panel('Android TV','<p>APK para televisão.</p>'+button('Baixar APK'))+panel('Android celular','<p>APK para telefone.</p>'+button('Baixar APK'))+'</div><div class="divider"></div>'+panel('Outras formas de instalar',row('Código do Downloader','2164675')+row('Instalar como app','Navegador compatível')+row('iPhone','Adicionar à Tela de Início')+'<p class="small">Downloads grandes mostram progresso, verificação e opção de retomar.</p>')

SCREENS={
 'tv-perfis':('Quem vai assistir?',profile(),None),'tv-perfil-criar-editar':('Criar perfil',profile_form(),None),
 'tv-boas-vindas':('Boas-vindas',welcome(),None),'tv-inicio':('Início',home(),'Início'),
 'tv-ao-vivo':('Ao vivo',live(),'Ao vivo'),'tv-guia':('Guia de TV',live(True),'Ao vivo'),
 'tv-filmes':('Filmes',catalog('filmes'),'Filmes'),'tv-series':('Séries',catalog('series'),'Séries'),
 'tv-radios':('Rádios',catalog('radios'),'Rádios'),'tv-favoritos':('Favoritos',catalog('favoritos'),'Favoritos'),
 'tv-detalhe-episodios':('Detalhe e episódios',detail_new('serie'),'Séries'),'tv-player':('Player',player(),None),
 'tv-episodios':('Episódios',episodes(),'Séries'),
 'tv-detalhes-filme':('Detalhes do filme',detail_new('filme'),'Filmes'),
 'tv-detalhes-serie':('Detalhes da série',detail_new('serie'),'Séries'),
 'tv-detalhes-filme-ler-mais':('Sinopse completa',detail_new('filme','expanded'),'Filmes'),
 'tv-detalhes-sem-sinopse':('Sem sinopse',detail_new('filme','missing'),'Filmes'),
 'tv-player-fontes':('Escolha uma fonte',player('sources'),None),
 'tv-player-barra':('Barra de tempo com foco',player('timeline'),None),
 'tv-player-trocando':('Troca de fonte',player('switching'),None),
 'tv-player-pausado':('Player pausado',player('paused'),None),
 'tv-player-erro':('Erro de reprodução',player('error'),None),
 'tv-player-uma-fonte':('Uma fonte disponível',player('one'),None),
 'tv-busca-teclado':('Busca e teclado',search(),'Busca'),'tv-minhas-listas':('Minhas listas',lists(),'Minhas listas'),
 'tv-busca-vazia':('Busca vazia',search(state='empty'),'Busca'),
 'tv-busca-carregando':('Busca em andamento',search(state='loading'),'Busca'),
 'tv-busca-sem-resultados':('Busca sem resultados',search(state='none'),'Busca'),
 'tv-adicionar-m3u':('Adicionar M3U',add_list('m3u'),'Minhas listas'),
 'tv-adicionar-xtream':('Adicionar Xtream',add_list('xtream'),'Minhas listas'),
 'tv-adicionar-url':('Adicionar URL',add_url_keyboard(),'Minhas listas'),
 'tv-configuracoes':('Configurações',settings(True),'Configurações'),
 'tv-controle-parental':('Controle parental',parental(),'Configurações'),
 'tv-atualizacoes':('Atualizações',updates(),'Configurações'),
 'tv-apoiar':('Apoiar',support(),'Apoiar'),
 'computador-inicio':('Início',home(),'Início'),
 'computador-busca':('Busca',search('computador'),'Busca'),
 'computador-configuracoes':('Configurações',settings(),'Configurações'),
 'computador-listas':('Minhas listas',lists(),'Minhas listas'),
 'computador-downloads':('Downloads',downloads(),'Downloads'),
 'computador-perfis':('Perfis',profile(),None),
 'computador-episodios':('Episódios',episodes(),'Séries'),
 'computador-detalhes-filme':('Detalhes do filme',detail_new('filme'),'Filmes'),
 'computador-detalhes-serie':('Detalhes da série',detail_new('serie'),'Séries'),
 'computador-player':('Player',player(device='computador'),None),
 'computador-player-fontes':('Escolha uma fonte',player('sources','computador'),None),
 'computador-player-erro':('Erro de reprodução',player('error','computador'),None),
 'celular-inicio':('Início',home(),'Início'),
 'celular-configuracoes':('Configurações',settings_mobile(),'Configurações'),
 'celular-listas':('Minhas listas',lists(),'Minhas listas'),
 'celular-busca':('Busca',search_mobile(),'Busca'),
 'tablet-busca':('Busca',search('tablet'),'Busca'),
 'celular-perfis':('Perfis',profile(),None),
 'celular-episodios':('Episódios',episodes(),'Séries'),
 'celular-detalhes-filme':('Detalhes do filme',detail_new('filme'),'Filmes'),
 'celular-detalhes-serie':('Detalhes da série',detail_new('serie'),'Séries'),
 'celular-player':('Player',player(device='celular'),None),
 'celular-player-fontes':('Escolha uma fonte',player('sources','celular'),None),
 'celular-player-erro':('Erro de reprodução',player('error','celular'),None),
}

def html(name,title,body,selected):
    device=name.split('-')[0]
    width,height={'tv':(1280,720),'computador':(1440,900),'tablet':(820,1180),'celular':(390,844)}[device]
    cls={'tv':'tv','computador':'desktop','tablet':'tablet','celular':'mobile'}[device]
    nav=NAV+(['Downloads'] if device=='computador' else [])
    rail='<nav class="rail" aria-label="Seções">'+''.join(f'<span class="item{" selected" if item==selected else ""}">{item}</span>' for item in nav)+'<div class="lower"><div class="profile">Perfil Principal</div></div></nav>' if selected is not None else ''
    platform_note='Android TV · 1.5.1' if name in ('tv-configuracoes','tv-atualizacoes') else 'Sua biblioteca · 1.5.1'
    top=f'<header class="top"><img src="assets/logo-horizontal.svg" alt="LangaTV"><span class="trail">{platform_note}</span><span class="right">Principal</span></header>'
    bar='<nav class="tabbar">'+''.join(f'<span class="{"on" if t==selected else ""}">{t}</span>' for t in ['Início','Ao vivo','Busca','Favoritos','Mais'])+'</nav>'
    if '-player' in name:top='';rail='';bar=''
    body_class='full' if selected is None else ''
    body_width='100%' if device=='celular' else f'{width}px'
    body_height='100vh' if device=='celular' else f'{height}px'
    return f'<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>{escape(title)} · LangaTV 1.5.1</title><link rel="stylesheet" href="mockup.css"><link rel="stylesheet" href="polish.css"></head><body style="width:{body_width};height:{body_height}"><main class="wrap {cls}{" player-screen" if "-player" in name else ""}">{top}<div class="layout">{rail}<section class="page {body_class}">{body}</section></div>{bar}</main></body></html>'

for name,(title,body,selected) in SCREENS.items():
    (ROOT/(name+'.html')).write_text(html(name,title,body,selected),encoding='utf-8')
print(f'{len(SCREENS)} HTMLs escritos')
