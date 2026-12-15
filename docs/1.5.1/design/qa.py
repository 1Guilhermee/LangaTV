"""Read-only checks for the static 1.5.1 design artifacts."""
from pathlib import Path
import json,re

root=Path(__file__).resolve().parent
inventory=(root.parent/'inventario.md').read_text(encoding='utf-8')
ids=re.findall(r'^\| (\d+\.\d+) \|',inventory,re.M)
coverage=(root/'COBERTURA.md').read_text(encoding='utf-8')
mapped=re.findall(r'^\| (\d+\.\d+) \|',coverage,re.M)
html=sorted(p for p in root.glob('*.html') if p.name.startswith(('tv-','computador-','tablet-','celular-')))
png=sorted((root/'capturas').glob('*.png'))
css='\n'.join((root/n).read_text(encoding='utf-8') for n in ('mockup.css','polish.css'))
forbidden={key:bool(re.search(pattern,css)) for key,pattern in {
 ':has':r':has\(', 'inset':r'(?<![\w-])inset\s*:', 'flex gap':r'(?<![\w-])gap\s*:',
 'aspect-ratio':r'aspect-ratio\s*:', 'clamp/min/max':r'(?<![\w-])(?:clamp|min|max)\(',
 ':focus-visible':r':focus-visible', 'blur':r'backdrop-filter|filter\s*:\s*blur\('
}.items()}
def luminance(hex):
    x=[int(hex[i:i+2],16)/255 for i in (1,3,5)]
    x=[v/12.92 if v<=0.04045 else ((v+0.055)/1.055)**2.4 for v in x]
    return sum(v*w for v,w in zip(x,[.2126,.7152,.0722]))
def ratio(a,b):
    hi,lo=sorted([luminance(a),luminance(b)],reverse=True)
    return round((hi+.05)/(lo+.05),2)
pairs=[('#f4f7ff','#09162f'),('#bccbe9','#09162f'),('#f4f7ff','#102143'),('#ffffff','#2a64f5'),('#f4f7ff','#2a64f5'),('#7ea1ff','#09162f'),('#b9e6d3','#102143'),('#ffe0a3','#102143'),('#ffb1b1','#102143')]
contrast=[{'fg':a,'bg':b,'ratio':ratio(a,b)} for a,b in pairs]
report=json.loads((root/'render-report.json').read_text(encoding='utf-8'))
problems=[]
if len(ids)!=123 or ids!=mapped:problems.append('Inventário e cobertura divergentes')
if len(html)!=59 or len(png)!=64:problems.append('Contagem de telas/capturas divergente')
if any(not (root/'capturas'/(p.stem+'.png')).exists() for p in html):problems.append('HTML sem captura correspondente')
screen_checks={
 'tv_search_cards':(root/'tv-busca-teclado.html').read_text(encoding='utf-8').count('class="result-card')>=4,
 'desktop_search_cards':(root/'computador-busca.html').read_text(encoding='utf-8').count('class="result-card')>=6,
 'mobile_search_cards':(root/'celular-busca.html').read_text(encoding='utf-8').count('class="result-card')>=6,
 'search_types':all(t in (root/'tv-busca-teclado.html').read_text(encoding='utf-8') for t in ('Canais','Filmes','Séries','Animes','Doramas','Rádios')),
 'tv_source_dialog':'Escolha uma fonte' in (root/'tv-player-fontes.html').read_text(encoding='utf-8'),
 'single_source_visible':'1 fonte' in (root/'tv-player-uma-fonte.html').read_text(encoding='utf-8'),
 'error_actions':all(t in (root/'tv-player-erro.html').read_text(encoding='utf-8') for t in ('Tentar outra fonte','Escolher fonte')),
 'player_initial_pause':'player-action focus large" role="button" aria-label="Pausar"' in (root/'tv-player.html').read_text(encoding='utf-8'),
 'player_three_lines':all(t in (root/'tv-player.html').read_text(encoding='utf-8') for t in ('line-top','line-time','line-buttons')),
 'timeline_focus':all(t in (root/'tv-player-barra.html').read_text(encoding='utf-8') for t in ('player-timeline focus','time-bubble')),
 'focused_label':'<span class="player-label">Pausar</span>' in (root/'tv-player.html').read_text(encoding='utf-8') and 'time-bubble' in (root/'tv-player-barra.html').read_text(encoding='utf-8'),
 'source_switch_notice':'Trocando para Fonte 2…' in (root/'tv-player-trocando.html').read_text(encoding='utf-8'),
 'player_icons':(root/'tv-player.html').read_text(encoding='utf-8').count('class="player-action')>=8 and (root/'tv-player.html').read_text(encoding='utf-8').count('aria-label=')>=8,
 'player_play_state':'aria-label="Tocar"' in (root/'tv-player-pausado.html').read_text(encoding='utf-8'),
 'episode_thumbnail':all(t in (root/'tv-episodios.html').read_text(encoding='utf-8') for t in ('episode-image own','episode-image fallback','episode-progress','episode-focus-panel')),
 'episode_devices':all((root/(d+'-episodios.html')).exists() for d in ('tv','computador','celular')),
 'film_synopsis':all(t in (root/'tv-detalhes-filme.html').read_text(encoding='utf-8') for t in ('Sinopse','Ler mais','Grupo: Filmes')),
 'synopsis_fallback':'Sinopse não informada pela lista.' in (root/'tv-detalhes-sem-sinopse.html').read_text(encoding='utf-8'),
}
if not all(screen_checks.values()):problems.append('Busca ou player sem componente obrigatório')
if any(forbidden.values()):problems.append('CSS usa recurso proibido')
if any(c['ratio']<4.5 for c in contrast):problems.append('Contraste abaixo de AA')
if any(r['errors'] or r['scrollWidth']>r['width'] or r['scrollHeight']>r['height'] for r in report):problems.append('Render excedeu viewport ou falhou')
qa={'inventory':len(ids),'mapped':len(mapped),'html':len(html),'png':len(png),'screen_checks':screen_checks,'forbidden_css':forbidden,'contrast':contrast,'render_issues':[r for r in report if r['errors'] or r['scrollWidth']>r['width'] or r['scrollHeight']>r['height']],'problems':problems}
(root/'qa.json').write_text(json.dumps(qa,ensure_ascii=False,indent=2),encoding='utf-8')
print(json.dumps({'inventory':len(ids),'mapped':len(mapped),'html':len(html),'png':len(png),'contrast_pairs':len(contrast),'problems':problems},ensure_ascii=False))
raise SystemExit(1 if problems else 0)
