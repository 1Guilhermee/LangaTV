'use strict';
const $ = selector => document.querySelector(selector);
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const paths = {support:"M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8z",more:'M3.5 12a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0 -3 0 M10.5 12a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0 -3 0 M17.5 12a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0 -3 0',
 home:'m3 10 9-7 9 7v11h-6v-7H9v7H3z', live:'M3 6h18v14H3z M8 2l4 4 4-4 M8 10h8 M8 14h5', movie:'M3 4h18v16H3z M3 9h18 M7 4v5 M12 4v5 M17 4v5 M10 13l5 2-5 3z', series:'M6 3h15v14H6z M3 7v14h14 M11 7l5 3-5 3z', radio:'M3 8h18v13H3z M5 8l13-5 M7 14a2 2 0 1 0 0 .1 M14 12h4 M14 16h4', favorites:'m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-2.9-5.6 2.9 1.1-6.2L3 9.6l6.2-.9z', guide:'M3 5h18v16H3z M7 3v4 M17 3v4 M3 10h18 M7 14h3 M14 14h3 M7 17h3', lists:'M4 5h12 M4 10h12 M4 15h7 M17 13v8 M13 17h8', settings:'M9 3h6l1 3 3 1 2 5-2 5-3 1-1 3H9l-1-3-3-1-2-5 2-5 3-1z M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8', search:'M10 3a7 7 0 1 0 0 14 7 7 0 0 0 0-14 M15 15l6 6', play:'m8 4 12 8-12 8z', clock:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18 M12 7v5l3 2', devices:'M2 4h16v12H2z M7 20h6 M10 16v4 M19 9h4v12h-4z'
};
const icon = name => `<span class="icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="${paths[name] || paths.movie}"/></svg></span>`;
const navigation = [['home','Início'],['live','Ao vivo'],['guide','Guia de TV'],['movie','Filmes'],['series','Séries'],['anime','Animes'],['dorama','Doramas'],['radio','Rádios'],['-'],['favorites','Favoritos'],['support','Apoiar'],['-'],['lists','Minhas listas']];
const activeListCard = () => { const s=(state&&state.sources||[]).slice().sort((a,b)=>new Date(b.updated||0)-new Date(a.updated||0))[0]; if(!s)return ''; const when=s.updated?new Date(s.updated):null, today=when&&when.toDateString()===new Date().toDateString(); return `<button class="ly-active-list" data-page="lists"><span class="t-cap">Lista ativa</span><strong>${esc(s.name)}</strong><small>${s.syncError?'Falha ao atualizar':when?'Atualizada '+(today?'hoje, '+when.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'}):'em '+when.toLocaleDateString('pt-BR')):'Ainda não atualizada'}</small></button>`; };
let state; let page = 'home'; let query = ''; let group = ''; let filter = 'all'; let limit = 36; let hls; let playing; let lastSave = 0; let previousFocus; let toastTimer; let loadGeneration=0;
let nativeTransportUI=null,currentStreams=[],currentStreamIndex=0;
const searchCache=new Map();let searchTimer;
function searchable(item){const raw=item.name+' '+(item.group||'');const old=searchCache.get(item.id);if(old?.raw===raw)return old.text;const text=normalize(raw);searchCache.set(item.id,{raw,text});return text;}
const profile = () => state.profiles.find(p=>p.id===state.activeProfile) || state.profiles[0];
const saved = id => profile().favorites.includes(id);
const progress = id => profile().progress[id];
const normalize = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const labelFor = name => Object.fromEntries(navigation.concat([['settings','Ajustes']]))[name] || 'Início';
async function request(path, data) {
  const r = await fetch('/api/' + path, data ? {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)} : {});
  const value = await r.json(); if(!r.ok) throw new Error(value.error || 'Não foi possível concluir.'); return value;
}
function normalizeState(raw){const s=raw&&typeof raw==='object'?raw:{};const profiles=Array.isArray(s.profiles)&&s.profiles.length?s.profiles:[{id:'default',name:'Principal',favorites:[],progress:{}}];profiles.forEach(p=>{if(!Array.isArray(p.favorites))p.favorites=[];if(!p.progress||typeof p.progress!=='object')p.progress={};});return Object.assign({items:[],sources:[],addons:[],epg:[],profiles,activeProfileId:s.activeProfileId||profiles[0].id,settings:s.settings&&typeof s.settings==='object'?s.settings:{},libraryRevision:s.libraryRevision||0},s,{items:Array.isArray(s.items)?s.items:[],sources:Array.isArray(s.sources)?s.sources:[],addons:Array.isArray(s.addons)?s.addons:[],epg:Array.isArray(s.epg)?s.epg:[],profiles});}
async function action(data, {renderPage=true} = {}) { state=normalizeState(await request('action',data)); updateChrome(); if(renderPage) render(); return state; }
function toast(text) { $('#toast').textContent=text; $('#toast').classList.add('show','is-open','t-toast'); clearTimeout(toastTimer); toastTimer=setTimeout(()=>$('#toast').classList.remove('show','is-open'),3500); }
function updateChrome() {
  const sidebarItems=[navigation[0],['search','Busca'],...navigation.slice(1)];
  const activeSection=query?'search':page;
  $('#navigation').innerHTML=sidebarItems.map(([key,label])=>key==='-'?'<div class="ly-sep" role="separator"></div>':`<button class="nav-link ${activeSection===key?'active':''}" data-page="${key}" ${activeSection===key?'aria-current="page"':''}>${icon(key)}${label}${key==='favorites'&&profile().favorites.length?`<span class="count">${profile().favorites.length}</span>`:''}</button>`).join('');if($('#activeList'))$('#activeList').innerHTML=activeListCard();
  const activeNav=document.querySelector('#navigation .nav-link.active');if(activeNav&&activeNav.scrollIntoView)activeNav.scrollIntoView({block:'nearest'});
  const settingsNav=document.querySelector('.sidebar-bottom [data-page="settings"]');if(settingsNav){const on=!query&&page==='settings';settingsNav.classList.toggle('active',on);if(on)settingsNav.setAttribute('aria-current','page');else settingsNav.removeAttribute('aria-current');}
  const activeMobile=query?'search':['home','movie','live','favorites'].includes(page)?page:'more';
  $('#mobileNav').innerHTML=[['home','Início'],['movie','Filmes'],['search','Busca'],['live','Ao vivo'],['favorites','Favoritos'],['more','Mais']].map(([key,label])=>`<button class="${activeMobile===key?'active':''}" data-page="${key}" ${activeMobile===key?'aria-current="page"':''}>${icon(key)}<span>${label}</span></button>`).join('');
  $('#profileButton').setAttribute('aria-label','Trocar perfil: '+profile().name);$('#profileName').textContent=profile().name; $('.avatar').textContent=profile().name.charAt(0).toUpperCase(); $('#pageLabel').textContent=labelFor(page);
  document.body.classList.toggle('tv-mode',!!state.settings.tvMode);document.body.dataset.page=page;
  document.title = `${query?'Buscar':labelFor(page)} · LangaTV`;
}
function closeMobileMore(){const p=$('#ly-more');if(!p||p.hidden)return;p.hidden=true;document.body.classList.remove('ly-more-open');const nav=$('#mobileNav');if(nav){const moreBtn=nav.querySelector('[data-page="more"]');if(moreBtn)moreBtn.setAttribute('aria-expanded','false');nav.querySelectorAll('[data-page]').forEach(el=>{if(el.dataset.page===page)el.setAttribute('aria-current','page');else el.removeAttribute('aria-current');});}}
function toggleMobileMore(trigger){const existing=$('#ly-more');if(existing&&!existing.hidden){closeMobileMore();return;}let p=existing;if(!p){p=document.createElement('section');p.id='ly-more';p.className='ly-more';p.setAttribute('aria-label','Mais');document.body.appendChild(p);}const items=[['series','Séries'],['anime','Animes'],['dorama','Doramas'],['radio','Rádios'],['downloads','Downloads'],['continue','Histórico'],['lists','Minhas listas'],['settings','Configurações'],['support','Apoiar']];const chev='<svg class="ly-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';p.innerHTML='<h1>Mais</h1>';const list=document.createElement('div');list.className='ly-more-list';items.forEach(([key,label])=>{const target=document.querySelector('#sidebar [data-page="'+key+'"]');if(!target)return;const row=document.createElement('button');row.type='button';const svg=target.querySelector('svg');row.innerHTML=(svg?svg.outerHTML:'')+'<span>'+label+'</span>'+chev;row.onclick=()=>{closeMobileMore();go(key);};list.appendChild(row);});if(window.LangaSync){const srow=document.createElement('button');srow.type='button';srow.innerHTML=icon('live')+'<span>Enviar listas para a TV</span>'+chev;srow.onclick=()=>{closeMobileMore();window.LangaSync.openMobileSend();};list.appendChild(srow);}if(window.LangaRemote){const rrow=document.createElement('button');rrow.type='button';rrow.innerHTML=(typeof window.langaNavIcon==='function'?window.langaNavIcon('remote',false):icon('live'))+'<span>Controle</span>'+chev;rrow.onclick=()=>{closeMobileMore();window.LangaRemote.openPhoneRemote();};list.appendChild(rrow);}p.appendChild(list);const note=document.createElement('p');note.className='ly-more-note';note.textContent='Seções aparecem quando a lista tem esse conteúdo.';p.appendChild(note);p.hidden=false;document.body.classList.add('ly-more-open');const nav=$('#mobileNav');if(nav){nav.querySelectorAll('[data-page]').forEach(el=>{if(el===trigger){el.setAttribute('aria-current','page');el.setAttribute('aria-expanded','true');}else el.removeAttribute('aria-current');});}try{if(!history.state||!history.state.langaMore)history.pushState({langaMore:true},'');}catch{}const first=list.querySelector('button');if(first)first.focus();}
window.langaCloseMore=closeMobileMore;window.langaToggleMore=toggleMobileMore;
document.addEventListener('keydown',event=>{if((event.key==='Escape'||event.key==='GoBack'||event.keyCode===27)&&$('#ly-more')&&!$('#ly-more').hidden){event.preventDefault();event.stopPropagation();closeMobileMore();const m=$('#mobileNav [data-page="more"]');if(m)m.focus();}},true);
window.addEventListener('popstate',()=>{if($('#ly-more')&&!$('#ly-more').hidden)closeMobileMore();});
function go(target) { closeMobileMore();if(window.langaCloseNativeMenu)window.langaCloseNativeMenu();else document.body.classList.remove('cinema-menu-open');$('#cinema-menu').setAttribute('aria-expanded','false');page=target; group=''; filter='all'; limit=36; query=''; $('#search').value=''; location.hash=target; updateChrome(); render(); window.scrollTo({top:0,behavior:'instant'}); }
function intro(title,description) { return `<div class="page-intro"><h1>${esc(title)}</h1><p>${esc(description)}</p></div>`; }
function heading(title,subtitle='',button='') { return `<div class="section-heading"><h2>${esc(title)}${subtitle?`<small>${esc(subtitle)}</small>`:''}</h2>${button}</div>`; }
function empty(title,description,kind='lists',button='Adicionar lista',command='add') { return `<div class="empty">${icon(kind)}<h2>${esc(title)}</h2><p>${esc(description)}</p><button class="button" data-command="${command}">${esc(button)}</button></div>`; }
function nowOn(item) { return state.epg.find(p=>p.channel===item.epgId && p.start<=Date.now() && p.end>Date.now()); }
function card(item) {
  const p=progress(item.id); const pct=p?Math.min(100,p.time/p.duration*100):0;
  const logo=/^https?:\/\//.test(item.logo||'')?item.logo:'';
  return `<article class="media-card"><button class="art-button ${esc(item.art||'mountains')} ${logo?'has-logo':''}" data-open="${esc(item.id)}" aria-label="Abrir ${esc(item.name)}">${logo?`<img src="${esc(logo)}" loading="lazy" alt="" referrerpolicy="no-referrer">`:''}<span class="card-badge">${item.type==='series'?'SÉRIE':'FILME'}</span>${!logo?`<span class="poster-title">${esc(item.name)}</span>`:''}<span class="card-play">▶</span>${pct>0?`<span class="progress"><span style="width:${pct}%"></span></span>`:''}</button><div class="card-info"><div><h3 title="${esc(item.name)}">${esc(item.name)}</h3><span class="card-meta">${esc(item.year?item.year+' · ': '')}${esc(p?Math.floor(p.time/60)+' min assistidos':item.group||'Geral')}${item.durationLabel&&!p?' · '+esc(item.durationLabel):''}</span></div><button class="favorite-button ${saved(item.id)?'saved':''}" data-favorite="${esc(item.id)}" aria-label="${saved(item.id)?'Remover dos favoritos':'Favoritar'} ${esc(item.name)}" aria-pressed="${saved(item.id)}">${saved(item.id)?'★':'☆'}</button></div></article>`;
}
function channel(item) { const current=nowOn(item);return `<article class="channel"><button class="channel-logo" data-open="${esc(item.id)}" aria-label="Assistir ${esc(item.name)}">${/^https?:\/\//.test(item.logo||'')?`<img src="${esc(item.logo)}" loading="lazy" alt="" referrerpolicy="no-referrer">`:icon(item.type==='radio'?'radio':'live')}</button><button class="channel-copy" data-open="${esc(item.id)}" style="background:none;text-align:left;padding:0"><strong>${esc(item.name)}</strong><p>${esc(current?.title||item.group||'Ao vivo')}</p></button><button class="favorite-button ${saved(item.id)?'saved':''}" data-favorite="${esc(item.id)}" aria-label="${saved(item.id)?'Remover dos favoritos':'Favoritar'} ${esc(item.name)}" aria-pressed="${saved(item.id)}">${saved(item.id)?'★':'☆'}</button></article>`; }
function collection(items) {
  const channels=items.filter(i=>['live','radio'].includes(i.type)); const titles=items.filter(i=>!['live','radio'].includes(i.type));
  return (channels.length?`<div class="live-grid">${channels.map(channel).join('')}</div>`:'')+(titles.length?`<div class="cards" ${channels.length?'style="margin-top:24px"':''}>${titles.map(card).join('')}</div>`:'');
}
function buildContinueEntries(){
 const raw=[];
 state.items.forEach(i=>{
  const p=progress(i.id);
  if(!p||!(p.time>10||p.completed))return;
  raw.push({id:i.id,item:i,time:p.time,duration:p.duration,updated:p.updated,completed:p.completed,seriesId:i.parentId||i.seriesId||'',season:i.season,episode:i.episode});
 });
 if(!window.LangaContinue)return raw.filter(e=>e.duration>0&&e.time/e.duration<0.9).sort((a,b)=>b.updated-a.updated).map(e=>Object.assign(e,{continueKey:e.id,isNext:false,nextLabel:''}));
 return window.LangaContinue.buildList(raw,{
  profileId:profile().id,
  getSeriesName:function(sid){
   const s=state.items.find(x=>x.id===sid&&x.type==='series');
   return s?s.name:'';
  },
  getNextEpisode:function(best){
   const eps=state.items.filter(e=>e.season!=null&&(e.parentId===best.seriesId||e.seriesId===best.seriesId)).sort((a,b)=>(a.season||0)-(b.season||0)||(a.episode||0)-(b.episode||0));
   return eps.find(e=>Number(e.season||0)>best.season||(Number(e.season||0)===best.season&&Number(e.episode||0)>best.episode))||null;
  }
 });
}
function continueCard(entry){
 const i=entry.item;
 const displayTitle=entry.displayTitle||i.seriesName||i.name;
 const cardItem=displayTitle!==i.name?Object.assign({},i,{name:displayTitle}):i;
 let html=card(cardItem);
 if(entry.episodeLabel){
  html=html.replace(/<span class="card-meta">[\s\S]*?<\/span>/,`<span class="card-meta">${esc(entry.episodeLabel)}</span>`);
 }
 const rm=`<button type="button" class="cw-remove-btn" data-cw-remove="${esc(entry.continueKey)}" data-cw-title="${esc(displayTitle)}" aria-label="Remover ${esc(displayTitle)} do Continuar assistindo" title="Remover do Continuar assistindo">✕</button>`;
 return html.replace('<article class="media-card"',`<article class="media-card" data-cw-key="${esc(entry.continueKey)}" data-cw-title="${esc(displayTitle)}"`).replace('</article>',`${rm}</article>`);
}
function home() {
 if(!state.items.length){setTimeout(()=>{if(!window.LANGA_ANDROID_PHONE&&window.LangaSync){const slot=document.querySelector('[data-welcome-sync]');if(slot&&!slot.dataset.mounted){slot.dataset.mounted='1';window.LangaSync.createTvController(slot);}}},60);return '<section class="source-welcome"><div class="source-welcome-top"><div class="source-welcome-main"><div class="source-welcome-symbol" aria-hidden="true">≡</div><h1>Bem-vindo ao LangaTV!</h1><p>Para começar, adicione sua lista M3U, conecte seu servidor Xtream Codes ou informe uma URL de catálogo.</p><div class="actions"><button class="button" data-command="add">Adicionar lista</button><button class="button secondary" data-command="saimo">URL</button></div><p class="source-welcome-note">Nenhum conteúdo vem incluído. Sua biblioteca aparece depois que você conecta uma fonte.</p></div>'+(window.LANGA_ANDROID_PHONE?'':'<div class="source-welcome-sync" data-welcome-sync></div>')+'</div><aside class="player-notice" aria-label="Sobre o LangaTV"><p>O LangaTV é exclusivamente um reprodutor multimídia. Não fornece, comercializa ou distribui listas IPTV, canais de televisão, filmes, séries ou outros conteúdos audiovisuais.</p><p>Os usuários devem adicionar suas próprias fontes de conteúdo e possuir as autorizações necessárias para sua utilização.</p><p>O LangaTV não autoriza nem incentiva a pirataria ou qualquer violação de direitos autorais.</p></aside></section>';}

 const continuedEntries=buildContinueEntries();
 const continued=continuedEntries.map(e=>e.item);
 const movies=state.items.filter(i=>i.type==='movie'&&i.season==null),live=state.items.filter(i=>i.type==='live'),featured=continued[0]||movies[0]||live[0];
 const count=(n,one,many)=>n?n+' '+(n===1?one:many):'Da sua lista';
 const shortcuts='<section class="ly-shortcuts" aria-label="Atalhos">'+[['live','TV ao vivo',count(live.length,'canal','canais')],['movie','Filmes',count(movies.length,'título','títulos')],['series','Séries','Da sua lista'],['favorites','Favoritos',count(profile().favorites.length,'item','itens')]].map(([key,label,sub])=>`<button type="button" data-page="${key}">${icon(key)}<span>${label}<small>${sub}</small></span></button>`).join('')+'<button type="button" data-ly-search><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg><span>Busca<small>Tudo da lista</small></span></button></section>';
 return '<section class="hero cinema-hero"><div class="hero-content"><h1>Sua próxima história.</h1><p>Escolha o que assistir, no seu ritmo.</p></div></section>' +
 (state.items.length?shortcuts:'')+
 (continuedEntries.length?'<section class="cinema-continue">'+heading('Continuar assistindo')+'<div class="cards">'+continuedEntries.slice(0,6).map(continueCard).join('')+'</div></section>':'')+
 (movies.length?heading('Explorar filmes','','<button class="button text" data-page="movie">Ver todos</button>')+collection(movies.slice(0,5)):empty('Sua próxima história começa aqui','Conecte seu catálogo para encontrar filmes e séries.','movie'))+
 (live.length?heading('Ao vivo, agora','','<button class="button text" data-page="live">Ver canais</button>')+collection(live.slice(0,6)):'');
}

// Ao vivo em três colunas: grupos, canais e prévia com guia.
let liveSelected='';
function liveView() {
  const all=state.items.filter(i=>i.type==='live');
  if(!all.length)return null;
  const counts={};all.forEach(i=>{const g=i.group||'Geral';counts[g]=(counts[g]||0)+1;});
  const groups=Object.keys(counts).sort((a,b)=>a.localeCompare(b));
  const items=group?all.filter(i=>(i.group||'Geral')===group):all;
  const sel=items.find(i=>i.id===liveSelected)||items[0];liveSelected=sel?sel.id:'';
  const time=t=>new Date(t).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'});
  const initials=n=>esc(String(n).replace(/[^\p{L}\p{N} ]/gu,'').split(/\s+/).filter(Boolean).slice(0,2).map(w=>w[0]).join('').toUpperCase()||'TV');
  const logo=(i,cls)=>`<span class="ly-lg ${cls||''}">${/^https?:\/\//.test(i.logo||'')?`<img src="${esc(i.logo)}" alt="" loading="lazy" referrerpolicy="no-referrer">`:initials(i.name)}</span>`;
  const programmes=i=>state.epg.filter(p=>p.channel===i.epgId&&p.end>Date.now()).sort((a,b)=>a.start-b.start);
  const row=i=>{const now=nowOn(i);return `<div class="ly-row ${i.id===liveSelected?'sel':''}"><button class="ly-row-main" data-live-select="${esc(i.id)}" aria-pressed="${i.id===liveSelected}">${logo(i,'s')}<span class="ly-row-copy"><strong>${esc(i.name)}</strong><small>${esc(now?now.title:'Sem programação')}</small></span></button><button class="favorite-button ${saved(i.id)?'saved':''}" data-favorite="${esc(i.id)}" aria-label="${saved(i.id)?'Remover dos favoritos':'Favoritar'} ${esc(i.name)}" aria-pressed="${saved(i.id)}">${saved(i.id)?'★':'☆'}</button></div>`;};
  let preview='';
  if(sel){const list=programmes(sel),now=list.find(p=>p.start<=Date.now()),next=list.filter(p=>p!==now);const pct=now?Math.max(0,Math.min(100,(Date.now()-now.start)/(now.end-now.start)*100)):0;
   preview=`<section class="ly-live-preview" aria-label="Prévia"><div class="ly-live-stage">${logo(sel,'b')}<span class="ly-live-tag"><span class="badge live">Ao vivo</span><strong>${esc(sel.name)}</strong></span></div>
   <div class="ly-live-now"><div><span class="t-cap">Agora</span><h2>${esc(now?now.title:'Sem programação disponível')}</h2></div><div class="actions"><button class="button" data-open="${esc(sel.id)}">▶ Assistir</button><button class="button secondary favorite-button ${saved(sel.id)?'saved':''}" data-favorite="${esc(sel.id)}" aria-pressed="${saved(sel.id)}" aria-label="${saved(sel.id)?'Remover dos favoritos':'Favoritar'} ${esc(sel.name)}">${saved(sel.id)?'★':'☆'}</button></div></div>
   ${now?`<div class="ly-pg"><i style="width:${pct.toFixed(1)}%"></i></div><div class="ly-live-times"><span>${time(now.start)} – ${time(now.end)}</span><span>${next[0]?'A seguir: '+esc(next[0].title)+', '+time(next[0].start):''}</span></div>`:''}
   <div class="ly-epg"><span class="t-cap">Guia de programação</span>${list.length?`<div class="ly-epg-row">${list.slice(0,3).map(p=>`<div class="ly-epg-item ${p===now?'on':''}"><small>${time(p.start)}</small><strong>${esc(p.title)}</strong></div>`).join('')}</div>`:`<p class="hint">Sem programação disponível. Importe um guia XMLTV ou use uma lista com url-tvg e tvg-id.</p>`}</div></section>`;}
  return `<div class="ly-live" data-live-view><nav class="ly-live-groups" aria-label="Grupos"><button class="${group?'':'on'}" data-live-group="">Todos<span>${all.length}</span></button>${groups.map(g=>`<button class="${group===g?'on':''}" data-live-group="${esc(g)}">${esc(g)}<span>${counts[g]}</span></button>`).join('')}</nav><section class="ly-live-list" aria-label="Canais">${items.slice(0,400).map(row).join('')}${items.length>400?`<p class="hint">Mostrando 400 de ${items.length}. Use a busca para encontrar outros.</p>`:''}</section>${preview}</div>`;
}
document.addEventListener('click',event=>{const g=event.target.closest('[data-live-group]');if(g){group=g.dataset.liveGroup;liveSelected='';render();return;}const s=event.target.closest('[data-live-select]');if(s){liveSelected=s.dataset.liveSelect;render();if(matchMedia('(max-width:719px)').matches){const play=document.querySelector('.ly-live-preview [data-open]');if(play)play.click();return;}const again=document.querySelector(`[data-live-select="${CSS.escape(liveSelected)}"]`);if(again)again.focus();}});
function library() {
  if(page==='live'&&!query){const view=liveView();if(view)return view;}
  const isFav=page==='favorites';
  const needle=normalize(query);const favorites=new Set(profile().favorites);
  let items=state.items.filter(i=>query?searchable(i).includes(needle):isFav?favorites.has(i.id):langaKind(i)===page&&i.season==null);
  const groups=[...new Set(items.map(i=>i.group).filter(Boolean))].sort((a,b)=>a.localeCompare(b));
  if(filter!=='all') items=items.filter(i=>i.type===filter);
  if(group)items=items.filter(i=>i.group===group);
  const titles={live:['Ao vivo','Seus canais. Um toque para entrar no ar.'],movie:['Filmes','Uma boa história merece o seu tempo.'],series:['Séries','Sua próxima maratona começa aqui.'],anime:['Animes','Suas animações em uma seção própria.'],dorama:['Doramas','Suas histórias asiáticas em uma seção própria.'],radio:['Rádios','Encontre a frequência do seu dia.'],favorites:['Seus favoritos','As escolhas que têm a sua cara.']};
  const [title,description]=query?[`Resultados para “${query}”`,'Busque por título ou categoria em toda a sua biblioteca.']:titles[page];
  const controls=`<div class="filters"><button class="chip ${filter==='all'?'active':''}" data-filter="all">Todos</button>${(isFav||query)?[['live','Ao vivo'],['movie','Filmes'],['series','Séries'],['radio','Rádios']].map(([k,l])=>`<button class="chip ${filter===k?'active':''}" data-filter="${k}">${l}</button>`).join(''):''}${groups.length?`<select id="groupFilter" aria-label="Filtrar por categoria"><option value="">Todas as categorias</option>${groups.map(g=>`<option ${group===g?'selected':''} value="${esc(g)}">${esc(g)}</option>`).join('')}</select>`:''}<span class="hint">${items.length} resultado${items.length!==1?'s':''}</span></div>`;
  return intro(title,description)+controls+(items.length?collection(items.slice(0,limit))+(items.length>limit?`<button class="button secondary load-more" data-command="more">Mostrar mais (${items.length-limit})</button>`:''):empty(query?'Nenhum resultado':isFav?'Seus favoritos moram aqui':page==='series'?'Ainda não há séries':'Sua biblioteca está esperando',query?'Tente outro título ou remova os filtros.':isFav?'Toque na estrela de um canal ou filme para encontrá-lo aqui.':'Conecte uma lista ou um addon para ver seu conteúdo.',page,query?'Limpar busca':isFav?'Explorar filmes':'Adicionar lista',query?'clear':isFav?'explore':'add'));
}
function lists() {
  return intro('Minhas listas','Canais, filmes e séries organizados para você.')+`<section class="panel" style="margin-bottom:24px"><label class="setting-row"><span>Atualização automática<small>Consulta as listas por endereço a cada 5 minutos enquanto o app estiver aberto. Mantém a última biblioteca se a fonte falhar.</small></span><input type="checkbox" id="autoSyncSetting" ${state.settings.autoSync!==false?'checked':''}></label><div class="actions"><button class="button secondary small" data-command="sync">Verificar agora</button><span class="hint" id="syncStatus">${state.lastSync?'Última consulta: '+new Date(state.lastSync).toLocaleTimeString('pt-BR'): 'Aguardando a próxima consulta'}</span></div></section><div class="actions" style="margin-bottom:24px"><button class="button" data-command="add">＋ Adicionar lista</button><button class="button secondary" data-command="addon">Instalar addon</button><button class="button secondary" data-command="epg">Importar guia XMLTV</button></div>`+
  (state.sources.length?`<section class="panel"><h2>Sua biblioteca</h2>${state.sources.map(s=>`<div class="source-row"><div><strong>${esc(s.name)}</strong><p>${s.count} itens · Atualizada em ${new Date(s.updated).toLocaleDateString('pt-BR')}</p></div><div class="actions"><button class="button secondary small" data-refresh="${s.id}">Atualizar</button><button class="button secondary small" data-remove="${s.id}">Remover</button></div></div>`).join('')}</section>`:empty('Tudo começa pela sua fonte','Importe um arquivo M3U, cole o link da lista ou entre com os dados do seu servidor Xtream.'))+
  heading('Addons','PROTOCOLO STREMIO')+(state.addons.length?`<section class="panel">${state.addons.map(a=>`<div class="source-row"><div><strong>${esc(a.name)}</strong><p>${esc(a.description.slice(0,180))}</p><div class="actions">${a.catalogs.filter(c=>['movie','series'].includes(c.type)).map((c,n)=>`<button class="button text" data-catalog="${esc(a.id)}" data-catalog-id="${esc(c.id)}" data-catalog-type="${esc(c.type)}">Carregar ${esc(c.name||c.id)}</button>`).join('')}</div></div><button class="button secondary small" data-remove-addon="${a.id}">Remover</button></div>`).join('')}</section>`: `<div class="panel"><h3>Amplie suas possibilidades</h3><p>Instale um addon pelo endereço do manifest. O LangaTV lê catálogos e reproduz streams HTTP/HTTPS. Torrents e Debrid ainda não estão disponíveis.</p><button class="button secondary" data-command="addon">Instalar addon</button></div>`);
}
function guide() {
  const channels=state.items.filter(i=>i.type==='live'&&(!query||normalize(i.name).includes(normalize(query))));
  const time=t=>new Date(t).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'});
  return intro('Guia de TV','O que está passando e o que vem a seguir.')+`<div class="actions" style="margin-bottom:24px"><button class="button secondary" data-command="epg">Importar guia XMLTV</button><span class="hint">Horários no fuso deste aparelho</span></div>`+(channels.length&&state.epg.length?`<div class="guide">${channels.slice(0,100).map(i=>{const p=state.epg.filter(p=>p.channel===i.epgId&&p.end>Date.now()).sort((a,b)=>a.start-b.start).slice(0,4);return `<div class="guide-row"><button class="guide-title" data-open="${esc(i.id)}">${esc(i.name)}</button><div class="programs">${p.length?p.map(e=>`<div class="program"><time>${time(e.start)} – ${time(e.end)}${e.start<=Date.now()?' · AGORA':''}</time><strong>${esc(e.title)}</strong><p>${esc(e.description.slice(0,140))}</p></div>`).join(''):'<p class="hint">Sem programação para o tvg-id deste canal.</p>'}</div></div>`;}).join('')}</div>`:empty('Sua programação, organizada','Adicione canais com tvg-id e importe o XMLTV correspondente para acompanhar o guia.','guide','Importar XMLTV','epg'));
}
function settings() {
  const latencyLabel=({off:'Desligado',balanced:'Equilibrado',aggressive:'Agressivo'})[state.settings.liveLatencyMode||LangaLiveLatency.mode()]||'Equilibrado';
  return intro('Configurações','Ajustes disponíveis neste aparelho.')+`<div class="filters" aria-label="Categorias de configurações">${[['playback','Reprodução'],['lists','Listas e fontes'],['profiles','Perfis e proteção'],['appearance','Aparência e acesso'],['updates','Atualizações'],['support','Apoiar']].map(([key,label])=>`<button type="button" class="chip" data-scroll-cat="${key}">${label}</button>`).join('')}</div><div class="settings-grid settings-6cat"><section class="panel" data-settings-cat="playback"><h2>Reprodução</h2><p class="settings-status">Atraso ao vivo: ${latencyLabel}</p><label class="setting-row"><span>Menor atraso ao vivo<small>Equilibrado preserva uma reserva; Agressivo busca ficar mais perto do ao vivo e pode pausar mais. O atraso depende da fonte.</small></span><select id="liveLatencySetting"><option value="off">Desligado</option><option value="balanced">Equilibrado</option><option value="aggressive">Agressivo</option></select></label><label class="setting-row"><span>Reproduzir ao abrir um título<small>Inicie o vídeo ao escolher a fonte.</small></span><input type="checkbox" id="autoplaySetting" ${state.settings.autoplay?'checked':''}></label><label class="setting-row"><span>Volume inicial <output for="volumeSetting" id="initialVolume">${Math.round(state.settings.volume*100)}%</output></span><input type="range" min="0" max="1" step=".05" value="${state.settings.volume}" id="volumeSetting" aria-label="Volume inicial"></label><p class="hint">HLS, MP4, WebM e áudio compatível com Chromium. O codec disponível depende da fonte.</p></section><section class="panel" data-settings-cat="lists"><h2>Listas e fontes</h2><p class="settings-status">${state.sources.length} ${state.sources.length===1?'lista conectada':'listas conectadas'}</p><p>Gerencie fontes M3U, servidores Xtream, guias XMLTV e addons.</p><button class="button secondary" data-page="lists">Abrir minhas listas</button></section><section class="panel" data-settings-cat="profiles"><h2>Perfis e proteção</h2><p class="settings-status">${state.profiles.length} ${state.profiles.length===1?'perfil':'perfis'} · Controle parental ativo</p><p>Favoritos e progresso separados para cada pessoa. Conteúdo adulto oculto por padrão.</p><div class="actions"><button class="button secondary" data-command="profiles">Gerenciar perfis</button><button class="button secondary" data-command="safety">Configurar senha</button></div></section><section class="panel" data-settings-cat="appearance"><h2>Aparência e acesso</h2><p class="settings-status">${state.settings.tvMode?'Modo TV ligado':'Modo padrão'} · Movimento reduzido segue o sistema</p><label class="setting-row"><span>Modo TV<small>Textos maiores e foco destacado. Use as setas e Enter.</small></span><input type="checkbox" id="tvSetting" ${state.settings.tvMode?'checked':''}></label><div class="setting-row"><span>Movimento reduzido<small>Segue a preferência de acessibilidade do sistema.</small></span></div></section><section class="panel" data-settings-cat="updates"><h2>Atualizações</h2><p class="settings-status">Versão 1.5.11 instalada</p><p>Biblioteca local, sem conta obrigatória. O LangaTV é um player: o conteúdo vem das fontes que você conecta.</p><div class="actions"><button class="button secondary" data-command="platforms">Dispositivos e compatibilidade</button><button class="button secondary" data-command="help">Ajuda e atalhos</button></div></section><section class="panel" data-settings-cat="support"><h2>Apoiar</h2><p class="settings-status">Contribuição voluntária via Pix</p><p>O apoio é opcional e nunca bloqueia nenhuma função do LangaTV.</p><button class="button secondary" data-page="support">Abrir página de apoio</button></section></div>`;
}
var activeSearchRails=[],searchTypeFilter='all';function globalSearchHtml(){const term=normalize(query);const types=[['live','Canais'],['movie','Filmes'],['series','Séries'],['anime','Animes'],['dorama','Doramas'],['radio','Rádios']];const shown=searchTypeFilter==='all'?types:types.filter(([t])=>t===searchTypeFilter);const chips=[['all','Todos'],...types].map(([k,l])=>'<button type="button" class="chip'+(searchTypeFilter===k?' active':'')+'" data-search-filter="'+k+'" aria-pressed="'+(searchTypeFilter===k)+'">'+l+'</button>').join('');let total=0;const sections=shown.map(([type,label])=>{const items=state.items.filter(i=>langaKind(i)===type&&i.season==null&&searchable(i).includes(term));total+=items.length;if(!items.length&&searchTypeFilter==='all')return '';return '<section class="cinema-search-section" data-type="'+type+'"><h2>'+label+' <small>'+items.length+'</small></h2><div data-search-rail="'+type+'"></div>'+(items.length?'':'<p class="cinema-empty">Nenhum resultado nesta categoria.</p>')+'</section>';}).filter(Boolean).join('');return '<section class="cinema-search"><div class="page-intro"><h1>Resultados para “'+esc(query)+'”</h1><p>'+total+(total===1?' resultado encontrado.':' resultados encontrados.')+'</p></div><div class="search-type-filters" role="group" aria-label="Filtrar por tipo">'+chips+'</div>'+(total?sections:'<div class="search-empty-box">Nenhum título corresponde a “'+esc(query)+'”. Troque o filtro ou edite o termo.</div>')+'</section>';};function mountSearchRails(){activeSearchRails.forEach(r=>r.destroy());activeSearchRails=[];if(!query)return;document.querySelectorAll('[data-search-filter]').forEach(btn=>{btn.onclick=()=>{searchTypeFilter=btn.dataset.searchFilter;render();};});const term=normalize(query);document.querySelectorAll('[data-search-rail]').forEach(host=>{const type=host.dataset.searchRail,items=state.items.filter(i=>langaKind(i)===type&&i.season==null&&searchable(i).includes(term));const firstRail=createLangaRail(host,items.slice(0,6),{landscape:type==='live'||type==='radio',open:i=>openItem(i.id)});activeSearchRails.push(firstRail);if(items.length>6){const more=document.createElement('button');more.type='button';more.className='button secondary';more.textContent='Ver mais ('+(items.length-6)+')';more.onclick=()=>{const at=activeSearchRails.indexOf(firstRail);if(at>=0)activeSearchRails.splice(at,1);firstRail.destroy();activeSearchRails.push(createLangaRail(host,items,{landscape:type==='live'||type==='radio',open:i=>openItem(i.id)}));more.remove();const next=host.querySelector('[data-rail-index="6"]')||host.querySelector('[data-rail-index]');if(next)next.focus();};host.parentNode.appendChild(more);}});}
function markSettings(key){
  document.querySelectorAll('[data-scroll-cat]').forEach(chip=>{
    const active=chip.dataset.scrollCat===key;
    chip.classList.toggle('active',active);
    if(active)chip.setAttribute('aria-current','location');else chip.removeAttribute('aria-current');
  });
}
let requestedSetting='';
function visibleSetting(){
  if(page!=='settings'||query)return;
  const sections=Array.from(document.querySelectorAll('[data-settings-cat]'));
  const visible=sections.filter(s=>s.getBoundingClientRect().bottom>110&&s.getBoundingClientRect().top<innerHeight);
  if(requestedSetting&&visible.some(s=>s.dataset.settingsCat===requestedSetting))return;
  requestedSetting='';
  if(!visible.length)return;
  const last=sections[sections.length-1];
  const nearest=visible.reduce((a,b)=>Math.abs(b.getBoundingClientRect().top-110)<Math.abs(a.getBoundingClientRect().top-110)?b:a);
  markSettings(last.getBoundingClientRect().bottom<=innerHeight?last.dataset.settingsCat:nearest.dataset.settingsCat);
}
document.addEventListener('scroll',visibleSetting,true);
['wheel','touchmove','pointerdown','keydown'].forEach(type=>document.addEventListener(type,()=>{requestedSetting='';},true));
document.addEventListener('input',event=>{
  if(event.target.id==='volumeSetting')$('#initialVolume').textContent=Math.round(event.target.value*100)+'%';
});
function render() { if(!state)return;$('#main').innerHTML=query?globalSearchHtml():page==='home'?home():page==='lists'?lists():page==='settings'?settings():page==='support'?'<div id="support-mount"></div>':page==='guide'?guide():library(); hydrateIcons();if(window.LANGA_ANDROID_PHONE)document.querySelectorAll('main [data-command=addon],main [data-command=epg]').forEach(e=>e.remove());mountSearchRails();if($('#volumeSetting'))markSettings('playback');if($('#liveLatencySetting'))$('#liveLatencySetting').value=state.settings.liveLatencyMode||LangaLiveLatency.mode();if(page==='support'&&!query)createLangaSupport(document.getElementById('support-mount'),{back:()=>go('home')}); }
function hydrateIcons(){document.querySelectorAll('[data-icon]').forEach(e=>{e.innerHTML=icon(e.dataset.icon);});}
function modal(title,content) { document.body.classList.remove('cinema-menu-open');$('#cinema-menu').setAttribute('aria-expanded','false');previousFocus=document.activeElement;$('#modal').classList.toggle('modal-wide',String(content||'').includes('episode-layout'));$('#modalTitle').textContent=title;$('#modalBody').innerHTML=content;if(!$('#modal').open)$('#modal').showModal();if(window.LangaMotion)window.LangaMotion.show($('#modal')); }
let activeDetail=null,playerReturn=null;
function closeModal(immediate){activeDetail=null;const finish=()=>{$('#modal').close();previousFocus?.focus();};if(window.LangaMotion)window.LangaMotion.hide($('#modal'),finish,immediate===true);else finish();}
function formError(message){const el=$('#formError');if(el){el.textContent=message;if(window.LangaMotion)window.LangaMotion.error(el.closest('form')||el);el.scrollIntoView({block:'nearest'});}else toast(message);}
function addList(type='m3u') {
  if(type==='saimo')return saimoForm();
  modal('Conecte sua lista',`<div class="tabs"><button class="chip" data-list-tab="saimo">URL</button><button class="chip ${type==='m3u'?'active':''}" data-list-tab="m3u">Link M3U</button><button class="chip ${type==='file'?'active':''}" data-list-tab="file">Arquivo</button><button class="chip ${type==='xtream'?'active':''}" data-list-tab="xtream">Xtream</button></div><form id="sourceForm" class="form" data-type="${type}"><label>Nome da lista<input name="name" required maxlength="80" placeholder="Ex.: Minha TV"></label>${type==='file'?'<label>Arquivo M3U<input name="file" type="file" accept=".m3u,.m3u8,.txt" required></label>':type==='m3u'?'<label>Endereço da lista<input name="url" type="url" required placeholder="https://seu-servidor/lista.m3u"></label>':'<label>Endereço do servidor<input name="server" type="url" required placeholder="https://seu-servidor:porta"></label><label>Usuário<input name="username" required autocomplete="off"></label><label>Senha<input name="password" type="password" required autocomplete="off"></label>'}<p>Conecte uma fonte que você utiliza. As listas ficam disponíveis para todos os perfis deste aparelho.</p><div id="formError" class="error" role="alert"></div><button class="button" type="submit">Conectar lista</button></form>`);
}
function saimoForm(){modal('URL',`<form id="saimoForm" class="form"><p>Informe o endereço da pasta que contém catalogo.txt ou indice.txt. Não precisa ser M3U.</p><label>Canais e rádios<input name="channels" type="url" placeholder="https://seu-site/canais/"></label><label>Filmes e séries<input name="movies" type="url" placeholder="https://seu-site/filmes/"></label><p>Preencha um ou os dois campos. Catálogos grandes podem levar alguns minutos. Listas já conectadas ficam preservadas.</p><div id="formError" class="error" role="alert"></div><button class="button">Importar listas</button></form>`);}
function addonForm(){modal('Instalar addon',`<form id="addonForm" class="form"><p>Use o manifest de um addon compatível com o protocolo Stremio. Nenhum addon vem instalado.</p><label>Endereço do manifest<input name="url" required placeholder="https://seu-addon/manifest.json"></label><p>Catálogos de filmes e séries e streams HTTP/HTTPS são suportados. Torrents e Debrid ainda não estão disponíveis.</p><div id="formError" class="error" role="alert"></div><button class="button">Instalar addon</button></form>`);}
function epgForm(){modal('Importar guia de TV',`<form id="epgForm" class="form"><p>O guia usa o campo tvg-id dos seus canais para associar a programação.</p><label>Endereço do XMLTV<input name="url" type="url" placeholder="https://seu-servidor/guia.xml"></label><label>Ou escolha um arquivo XML<input name="file" type="file" accept=".xml"></label><p>Escolha um arquivo ou endereço. XML sem compactação, até 40 MB.</p><div id="formError" class="error" role="alert"></div><button class="button">Importar programação</button></form>`);}
function profiles(){modal('Quem vai assistir?',`<section class="profiles-screen"><p class="profiles-subtitle">Escolha um perfil para continuar.</p><div class="profile-grid t-avatar-group">${state.profiles.map((p,index)=>`<div class="profile-card-wrap"><button class="profile-card t-avatar" data-profile="${p.id}" aria-label="Usar perfil ${esc(p.name)}" ${p.id===state.activeProfile?'aria-current="true"':''}><span class="profile-avatar" data-color="${index%6}">${esc(p.name.charAt(0).toUpperCase())}</span><strong>${esc(p.name)}</strong><small>${p.kids?'Somente infantil':p.id===state.activeProfile?'Perfil atual':'Selecionar'}</small></button><button class="profile-edit" data-edit-profile="${p.id}" aria-label="Editar perfil ${esc(p.name)}">Editar perfil</button>${state.profiles.length>1&&!p.kids?`<button class="profile-remove" data-remove-profile="${p.id}" aria-label="Remover perfil ${esc(p.name)}">✕</button>`:''}</div>`).join('')}<button class="profile-card profile-create t-avatar" data-command="new-profile"><span class="profile-avatar">＋</span><strong>Criar perfil</strong></button></div><form id="profileForm" class="form profile-create-form" hidden><label>Nome do novo perfil<input name="name" required maxlength="40" placeholder="Como podemos chamar você?"></label><div id="formError" class="error" role="alert"></div><button class="button">Criar perfil</button></form></section>`);}

function platforms(){modal('LangaTV nos seus dispositivos',`<div class="platforms"><p>O que esta versão entrega e o que ainda precisa de desenvolvimento.</p>${[['Windows 10/11 · 64 bits','Aplicativo desktop'],['Navegador no computador','Serviço local com Node.js'],['Celular e tablet','Layout adaptado; servidor remoto ainda necessário'],['Android / Fire TV','APK gerado · teste físico pendente'],['Roku','Pacote ZIP gerado · teste físico pendente'],['iPhone / iPad','App e publicação web pendentes'],['Linux / macOS','Código preparado; builds não validados'],['Samsung / LG','Aplicativos nativos pendentes']].map(([name,status])=>`<div class="platform"><strong>${name}</strong><span>${status}</span></div>`).join('')}<p>O modo TV adapta a navegação para setas e Enter. Ele não instala o LangaTV em uma televisão.</p></div>`);}
function help(){modal('Um pouco de ajuda',`<div class="platforms"><p>Comece em <strong>Adicionar lista</strong>. Importe M3U, conecte Xtream ou instale um addon em Minhas listas.</p>${[['/','Buscar na biblioteca'],['H ou F1','Abrir esta ajuda'],['Espaço','Pausar ou continuar o vídeo'],['← / →','Voltar ou avançar 10 segundos no player'],['F','Tela cheia no player'],['Esc','Fechar janela ou player'],['Setas + Enter','Navegar no modo TV']].map(([k,v])=>`<div class="platform"><strong>${k}</strong><span>${v}</span></div>`).join('')}<p>Favoritos e progresso ficam separados por perfil. A biblioteca permanece neste aparelho. Uma fonte indisponível ou um codec incompatível pode impedir a reprodução.</p></div>`);}
async function toggleFavorite(id){const focus=document.activeElement;await action({action:'favorite',id});if($('#modal').open){const b=$('#modal [data-favorite]');if(b){b.textContent=saved(id)?'★ Nos favoritos':'☆ Favoritar';b.setAttribute('aria-pressed',saved(id));}}if(playing?.id===id)updatePlayerFavorite();const button=document.querySelector(`[data-favorite="${CSS.escape(id)}"]`);if(focus?.dataset.favorite===id)button?.focus();if(window.LangaMotion)window.LangaMotion.favorite(button,saved(id));}
function updatePlayerFavorite(){$('#playerFavorite').textContent=saved(playing.id)?'★ Nos favoritos':'☆ Favoritar';$('#playerFavorite').setAttribute('aria-pressed',saved(playing.id));}
function detailContinueKey(item){
  if(!item||!window.LangaContinue)return '';
  const prof=profile();
  const cwKey=item.type==='series'?window.LangaContinue.continueKey({id:item.id,seriesId:item.id,item}):window.LangaContinue.continueKey({id:item.id,item});
  const prog=prof.progress||{};
  let latest=-1;
  Object.keys(prog).forEach(pid=>{
    const pe=prog[pid];if(!pe||!(pe.time>10&&pe.duration>0))return;
    let match=pid===item.id;
    if(!match){
      const it=state.items.find(x=>x.id===pid);
      match=!!it&&(it.seriesId===item.id||it.parentId===item.id||(item.type==='series'&&it.seriesName===item.name));
    }
    if(match)latest=Math.max(latest,Number(pe.updated||0));
  });
  if(latest<0)return '';
  if(window.LangaContinue.isHidden&&window.LangaContinue.isHidden(cwKey,prof.id,latest))return '';
  return cwKey;
}
function episodeMarkup(episodes,item,selectedSeason,focusEpisodeId){const seasons=[...new Set(episodes.map(e=>Number(e.season||0)))].sort((a,b)=>a-b),first=(selectedSeason!=null&&seasons.includes(Number(selectedSeason)))?Number(selectedSeason):seasons[0];const firstEp=(focusEpisodeId&&episodes.find(e=>e.id===focusEpisodeId))||episodes.find(e=>Number(e.season||0)===first)||episodes[0];const firstSyn=firstEp?String(firstEp.description||firstEp.plot||'').trim():'';const cwKey=detailContinueKey(item);const cwRemoveHtml=cwKey?'<div class="actions" style="margin:0 0 14px"><button type="button" class="button secondary" data-cw-remove-detail="'+esc(cwKey)+'" data-cw-title="'+esc(item.name)+'">Remover do Continuar assistindo</button></div>':'';return (item.logo?'<img class="episode-banner" src="'+esc(item.logo)+'" alt="">':'')+cwRemoveHtml+'<label class="episode-season-label">Temporada<select id="episodeSeason">'+seasons.map(n=>'<option value="'+n+'"'+(n===first?' selected':'')+'>'+(n===0?'Especiais':'Temporada '+n)+'</option>').join('')+'</select></label><div class="episode-layout"><div class="episode-list">'+episodes.map(e=>{const meta=window.langaEpisodeMeta?langaEpisodeMeta(e,item):{label:'T'+e.season+' · E'+e.episode,title:e.name,image:e.logo,ownImage:false};const prog=progress(e.id);const st=window.LangaContinue?window.LangaContinue.episodeStatus(prog):{watched:false,inProgress:!!(prog&&prog.duration>0&&prog.time>10),pct:prog&&prog.duration>0?Math.min(100,Math.round(prog.time/prog.duration*100)):0};const syn=String(e.description||e.plot||'').trim();const watchedTag=st.watched?'<span class="ep-watched-badge" aria-label="Episódio assistido">✓ Assistido</span>':'';return '<button class="episode episode-preview episode-card'+(st.watched?' is-watched':'')+'" data-season="'+Number(e.season||0)+'" data-play="'+esc(e.id)+'" data-ep-title="'+esc('E'+(e.episode||1)+' · '+(meta.title||'Episódio '+(e.episode||1)))+'" data-ep-syn="'+esc(syn||'Sinopse não informada pela lista.')+'" '+(Number(e.season||0)!==first?'hidden':'')+'><span class="episode-thumb-wrap'+(meta.ownImage?'':' is-fallback')+'"><span class="episode-thumb-ratio"></span>'+(meta.image?'<img src="'+esc(meta.image)+'" alt="" loading="lazy">':'')+(meta.ownImage?'':'<span class="episode-thumb-badge">E'+(e.episode||1)+'</span>')+(st.inProgress?'<span class="episode-progress" aria-label="Assistido '+st.pct+'%"><i style="width:'+st.pct+'%"></i></span>':'')+'</span><span class="episode-body"><strong>'+esc('E'+(e.episode||1)+' · '+(meta.title||'Episódio '+(e.episode||1)))+watchedTag+'</strong><small>'+esc([e.duration||'',meta.ownImage?'Imagem do episódio':'Capa da série'].filter(Boolean).join(' · '))+'</small>'+(syn?'<span class="episode-synopsis-short">'+esc(syn)+'</span>':'')+'</span><span aria-hidden="true">▶</span></button>';}).join('')+'</div><aside id="episode-preview-panel" class="episode-preview-panel"><h3>'+esc(firstEp?'E'+(firstEp.episode||1)+' · '+(firstEp.episodeTitle||firstEp.name||'Episódio '+(firstEp.episode||1)):'Episódio')+'</h3><p>'+esc(firstSyn||'Sinopse não informada pela lista.')+'</p></aside></div>';}

async function openItem(id,opts={}){
  const item=state.items.find(i=>i.id===id);if(!item)return;
  const focusEpisode=()=>{if(!opts.focusEpisodeId)return;const btn=document.querySelector(`#modalBody [data-play="${CSS.escape(opts.focusEpisodeId)}"]`);if(btn){btn.focus();btn.scrollIntoView({block:'nearest'});}};
  if(item.type==='series'){
    const localEps=state.items.filter(e=>e.season!=null&&(e.seriesId===item.id||e.seriesName===item.name)).sort((a,b)=>(a.season||0)-(b.season||0)||(a.episode||0)-(b.episode||0));
    if(localEps.length){modal(item.name,episodeMarkup(localEps,item,opts.season,opts.focusEpisodeId));activeDetail={id:item.id,type:'series'};focusEpisode();return;}
    if(item.addon||item.seriesId||item.saimo){
      modal(item.name,'<p role="status">Carregando episódios…</p>');activeDetail={id:item.id,type:'series'};
      try{const data=await request('episodes?id='+encodeURIComponent(id));const updated=await request('state');state=normalizeState(updated);const episodes=data.episodes.sort((a,b)=>(a.season||0)-(b.season||0)||(a.episode||0)-(b.episode||0));$('#modalBody').innerHTML=episodes.length?episodeMarkup(episodes,item,opts.season,opts.focusEpisodeId):'<p>Nenhum episódio disponível nesta fonte.</p>';$('#modal').classList.toggle('modal-wide',episodes.length>0);focusEpisode();}catch(e){$('#modalBody').innerHTML=`<p class="error">${esc(e.message)}</p>`;}return;
    }
  }
  if(['live','radio'].includes(item.type))return play(id);
  const p=progress(id);
  const cwKey=detailContinueKey(item);
  const rawSynopsis=String(item.description||item.plot||item.synopsis||'').trim();
  const synopsisHtml=rawSynopsis?`<p class="details-description">${esc(rawSynopsis)}</p>`:`<p class="details-description is-empty">Sinopse não informada pela lista.</p>`;
  modal(item.name,`<div class="form">${synopsisHtml}<p>${esc(item.group||'Filme')}${item.year?' · '+esc(item.year):''}</p>${p&&p.time>10?`<p>Você parou em ${Math.floor(p.time/60)} min de ${Math.floor(p.duration/60)} min.</p>`:''}<div class="actions"><button class="button" data-play="${item.id}">${icon('play')}${p&&p.time>10?'Continuar assistindo':'Assistir agora'}</button><button class="button secondary" data-favorite="${item.id}" aria-pressed="${saved(id)}">${saved(id)?'★ Nos favoritos':'☆ Favoritar'}</button>${p&&p.time>10?`<button class="button text" data-restart="${item.id}">Desde o início</button>`:''}${cwKey?`<button type="button" class="button secondary" data-cw-remove-detail="${esc(cwKey)}" data-cw-title="${esc(item.name)}">Remover do Continuar assistindo</button>`:''}</div></div>`);
  activeDetail={id:item.id,type:item.type||'movie'};
  if(opts.focusPlay){const btn=$('#modalBody [data-play]');if(btn)btn.focus();}
}
async function play(id,restart=false){
  const generation=++loadGeneration;
  const item=state.items.find(i=>i.id===id); if(!item)return;
  if($('#playerDialog').open){saveProgress();stopVideo();}
  if($('#modal').open&&activeDetail){const seasonEl=$('#episodeSeason');const season=seasonEl?Number(seasonEl.value):(item.season!=null?Number(item.season):null);playerReturn={id:activeDetail.id,type:activeDetail.type,episodeId:activeDetail.type==='series'?id:null,season};}else{playerReturn=null;}
  closeModal(true); previousFocus=document.activeElement; playing=item;
  $('#playerTitle').textContent=item.name;$('#playerKind').textContent=item.type==='radio'?'SINTONIZADO NO LANGATV':item.type==='live'?'AO VIVO NO LANGATV':'AGORA NO LANGATV';
  $('#playerMessage').textContent='Conectando à fonte de vídeo…';updatePlayerFavorite();$('#playerDialog').showModal();if(nativeTransportUI)nativeTransportUI.show(true);
  try{
    const data=await request('play?id='+encodeURIComponent(id));if(generation!==loadGeneration)return;
    currentStreams=data.streams;currentStreamIndex=0;if($('#source'))$('#source').disabled=currentStreams.length<2;if(data.streams.length>1){$('#playerMessage').textContent='';const streamLabel=(s,n)=>{const base=String(s.name||'').trim();const res=(window.langaSourceResolutions&&window.langaSourceResolutions[s.url])||s.resolution||'';const resTag=res?' · '+res:'';if(!base)return 'Fonte '+(n+1)+resTag;return (/^Fonte\s+\d+/i.test(base)?base:'Fonte '+(n+1)+' · '+base)+resTag;};modal('Escolha uma fonte',`<div class="episode-list">${data.streams.map((s,n)=>`<button class="episode${n===currentStreamIndex?' is-active':''}" data-stream-index="${n}"><span>${esc(streamLabel(s,n))}</span>${n===currentStreamIndex?'<span class="badge">Atual</span>':''}</button>`).join('')}</div>`);const listener=e=>{const b=e.target.closest('[data-stream-index]');if(b){$('#modal').removeEventListener('click',listener);closeModal();startStream(data.streams[Number(b.dataset.streamIndex)],restart);}};$('#modal').addEventListener('click',listener,{signal:streamSelectionSignal()});}
    else startStream(data.streams[0],restart);
  }catch(e){if(generation===loadGeneration)$('#playerMessage').textContent=e.message;}
}
let streamAbort;
function streamSelectionSignal(){streamAbort?.abort();streamAbort=new AbortController();return streamAbort.signal;}
function startStream(stream,restart){if(hls){hls.destroy();hls=null;}currentStreamIndex=Math.max(0,currentStreams.indexOf(stream));if(nativeTransportUI)nativeTransportUI.start();
  const video=$('#video');if($('#player-source-label'))$('#player-source-label').textContent=stream.name&&stream.name!==playing.name?stream.name:'Fonte principal';if(window.langaLatencyCleanup)window.langaLatencyCleanup();window.langaLatencyCleanup=LangaLiveLatency.attach(video,playing.type==='live',state.settings.liveLatencyMode||LangaLiveLatency.mode());video.volume=state.settings.volume;$('#playerMessage').textContent='Carregando vídeo…';
  if(stream.hls&&window.Hls?.isSupported()){
    hls=new Hls(LangaLiveLatency.config(playing.type==='live',state.settings.liveLatencyMode||LangaLiveLatency.mode()));hls.loadSource(stream.url);hls.attachMedia(video);if(window.langaSetPlayerHls)window.langaSetPlayerHls(hls,stream.url);
    hls.on(Hls.Events.ERROR,(_,data)=>{if(data.fatal)$('#playerMessage').textContent='A fonte HLS não pôde ser reproduzida. Verifique a conexão, o endereço ou o codec.';});
  }else video.src=stream.url;
  video.onloadedmetadata=()=>{const p=progress(playing.id);if(!restart&&p&&Number.isFinite(video.duration)&&p.time<video.duration-10)video.currentTime=p.time;if(state.settings.autoplay)video.play().catch(()=>{$('#playerMessage').textContent='Toque no botão de reprodução para começar.';});};
  video.oncanplay=()=>{$('#playerMessage').textContent='';};
  video.onplaying=()=>{$('#playerMessage').textContent='';};
  video.onerror=()=>{$('#playerMessage').textContent='Não foi possível reproduzir esta fonte. Ela pode estar indisponível ou usar um formato não suportado.';};
}
let progressSaving=false;
async function saveProgress(){const v=$('#video');if(progressSaving)return;if(playing&&!['live','radio'].includes(playing.type)&&Number.isFinite(v.duration)&&v.duration>0){const entry={time:v.currentTime,duration:v.duration,updated:Date.now()},id=playing.id;profile().progress[id]=entry;progressSaving=true;try{await request('action',{action:'progress',id,...entry,compact:true});}catch{}finally{progressSaving=false;}}}
function stopVideo(){const v=$('#video');v.pause();hls?.destroy();hls=undefined;v.removeAttribute('src');v.load();v.onloadedmetadata=null;v.oncanplay=null;v.onplaying=null;v.onerror=null;}
function closePlayer(){if(nativeTransportUI)nativeTransportUI.stop();if(window.langaPlayerFullscreen)window.langaPlayerFullscreen.exit();else if(document.fullscreenElement&&document.exitFullscreen)Promise.resolve(document.exitFullscreen()).catch(()=>{});++loadGeneration;saveProgress();streamAbort?.abort();const ret=typeof playerReturn!=='undefined'?playerReturn:null;if(typeof playerReturn!=='undefined')playerReturn=null;playing=undefined;stopVideo();$('#playerDialog').close();render();if(ret){openItem(ret.id,{season:ret.season,focusEpisodeId:ret.episodeId,focusPlay:ret.type!=='series'});}else{previousFocus?.focus();}}
function confirmRemove(title,description,callback){modal(title,`<div class="form"><p>${esc(description)}</p><div class="actions"><button class="button danger" id="confirmRemove">Remover</button><button class="button secondary" data-command="close">Cancelar</button></div><div id="formError" class="error" role="alert"></div></div>`);$('#confirmRemove').addEventListener('click',async e=>{e.target.disabled=true;try{await callback();closeModal();toast('Removido.');}catch(error){formError(error.message);e.target.disabled=false;}});}
window.langaSafetyChanged=async()=>{state=normalizeState(await request('state'));updateChrome();render();};
const commands={syncTv:()=>{if(window.LangaSync)window.LangaSync.openMobileSend();},safety:()=>window.langaOpenSafety(),'new-profile':()=>{const form=$('#profileForm');form.hidden=false;delete form.dataset.editId;form.querySelector('label').firstChild.textContent='Nome do novo perfil';form.querySelector('input').value='';form.querySelector('button').textContent='Criar perfil';form.querySelector('input').focus();},add:()=>addList(),saimo:saimoForm,sync:async()=>{toast('Verificando as listas…');await action({action:'sync-now'});toast(state.sources.some(s=>s.syncError)?'Uma fonte não respondeu. A biblioteca anterior foi mantida.':'Biblioteca atualizada.');},addon:addonForm,epg:epgForm,profiles,platforms,help,explore:()=>go('movie'),close:closeModal,more:()=>{limit+=36;render();},clear:()=>{query='';$('#search').value='';render();}};
document.addEventListener('click',async event=>{
  const b=event.target.closest('button,a');if(!b)return;
  try{
    if(b.dataset.cwRemove){
      event.stopPropagation();
      const key=b.dataset.cwRemove,title=b.dataset.cwTitle||'';
      const cards=[...document.querySelectorAll('.cinema-continue .media-card')];
      const idx=cards.findIndex(c=>c.dataset.cwKey===key);
      if(window.LangaContinue&&await window.LangaContinue.confirmRemove(title)){
        window.LangaContinue.dismissKey(profile().id,key);
        render();
        const nextCards=[...document.querySelectorAll('.cinema-continue .media-card')];
        const target=nextCards[Math.min(idx,nextCards.length-1)];
        const focusEl=target&&(target.querySelector('button[data-open],button')||target);
        if(focusEl&&focusEl.focus)focusEl.focus();
      }
      return;
    }
    if(b.dataset.scrollCat){const sec=document.querySelector(`[data-settings-cat="${CSS.escape(b.dataset.scrollCat)}"]`);if(sec){requestedSetting=b.dataset.scrollCat;sec.scrollIntoView({block:'start'});markSettings(b.dataset.scrollCat);}}
    else if(b.dataset.page==='search'){if(window.langaOpenNativeSearch)window.langaOpenNativeSearch();else{$('#search').focus();$('#search').scrollIntoView({block:'nearest'});}}
    else if(b.dataset.page==='more'){toggleMobileMore(b);}
    else if(b.dataset.page)go(b.dataset.page);
    else if(b.dataset.command)await commands[b.dataset.command]?.();
    else if(b.dataset.listTab)addList(b.dataset.listTab);
    else if(b.dataset.open)await openItem(b.dataset.open);
    else if(b.dataset.play)await play(b.dataset.play);
    else if(b.dataset.restart)await play(b.dataset.restart,true);
    else if(b.dataset.favorite)await toggleFavorite(b.dataset.favorite);
    else if(b.dataset.profile){const target=state.profiles.find(p=>p.id===b.dataset.profile),from=profile();closeModal(true);const authorization=window.langaSafetyAuthorizeProfile?await window.langaSafetyAuthorizeProfile(from,target):true;if(authorization===false||authorization===null)return;await action({action:'switch-profile',id:b.dataset.profile,password:typeof authorization==='string'?authorization:undefined});if(window.langaSafetyProfileChanged)window.langaSafetyProfileChanged(target.kids);toast('Perfil alterado.');}
    else if(b.dataset.editProfile){const p=state.profiles.find(p=>p.id===b.dataset.editProfile),form=$('#profileForm');form.hidden=false;form.dataset.editId=p.id;form.querySelector('label').firstChild.textContent='Nome do perfil';form.querySelector('input').value=p.name;form.querySelector('button').textContent='Salvar alterações';form.querySelector('input').focus();}
    else if(b.dataset.removeProfile)confirmRemove('Remover perfil?','Os favoritos e o progresso deste perfil serão removidos.',()=>action({action:'remove-profile',id:b.dataset.removeProfile}));
    else if(b.dataset.refresh){b.disabled=true;b.textContent='Atualizando…';try{await action({action:'refresh',id:b.dataset.refresh});toast('Lista atualizada.');}finally{if(b.isConnected){b.disabled=false;b.textContent='Atualizar';}}}
    else if(b.dataset.remove)confirmRemove('Remover esta lista?','Os canais e títulos desta fonte sairão da biblioteca. Você pode adicionar a fonte novamente.',()=>action({action:'remove-source',id:b.dataset.remove}));
    else if(b.dataset.removeAddon)confirmRemove('Remover addon?','Os títulos importados deste addon sairão da biblioteca.',()=>action({action:'remove-addon',id:b.dataset.removeAddon}));
    else if(b.dataset.catalog){b.disabled=true;b.textContent='Carregando…';try{state=await request('catalog?'+new URLSearchParams({addon:b.dataset.catalog,catalog:b.dataset.catalogId,type:b.dataset.catalogType}));updateChrome();render();toast('Catálogo carregado na biblioteca.');}finally{if(b.isConnected){b.disabled=false;b.textContent='Tentar novamente';}}}
  }catch(e){toast(e.message);}
});
document.addEventListener('submit',async event=>{
  if(!['sourceForm','saimoForm','addonForm','epgForm','profileForm'].includes(event.target.id))return;
  event.preventDefault();const form=event.target;const button=form.querySelector('button[type=submit],button:not([type])');const label=button.textContent;button.disabled=true;button.textContent='Aguarde…';$('#formError').textContent='';
  try{
    const data=Object.fromEntries(new FormData(form));
    if(form.id==='sourceForm'){const type=form.dataset.type;const payload={action:'source',...data,type:type==='file'?'m3u':type};delete payload.file;if(type==='file'){if(data.file.size>32*1048576)throw new Error('A lista deve ter até 32 MB.');payload.text=await data.file.text();}await action(payload);closeModal();go('lists');toast('Lista conectada. Seu conteúdo está pronto.');}
    else if(form.id==='saimoForm'){if(!data.channels&&!data.movies)throw new Error('Informe ao menos um endereço.');const done=[];try{for(const [kind,url,name] of [['channels',data.channels,'Canais por endereço'],['vod',data.movies,'Filmes e séries por endereço']])if(url){button.textContent='Importando '+(kind==='channels'?'canais…':'filmes e séries…');await action({action:'source',id:'saimo-'+kind,type:'saimo-'+kind,url,name},{renderPage:false});done.push(name);}closeModal();go('lists');toast('Listas importadas.');}catch(e){render();throw new Error((done.length?done.join(', ')+' importado(s). ':'')+e.message);}}
    else if(form.id==='addonForm'){await action({action:'addon',url:data.url});closeModal();go('lists');toast('Addon instalado. Carregue um dos catálogos.');}
    else if(form.id==='epgForm'){if(!data.url&&!data.file.size)throw new Error('Escolha um arquivo XML ou informe o endereço.');if(data.file.size>40*1048576)throw new Error('O XML deve ter até 40 MB.');await action({action:'epg',url:data.url,text:data.file.size?await data.file.text():undefined});closeModal();go('guide');toast('Guia importado.');}
    else {const editing=form.dataset.editId;await action({action:editing?'rename-profile':'profile',id:editing,name:data.name});profiles();toast(editing?'Perfil atualizado.':'Perfil criado.');}
  }catch(e){formError(e.message);}finally{if(button.isConnected){button.disabled=false;button.textContent=label;}}
});
document.addEventListener('change',async event=>{
  const e=event.target;
  try{
    if(e.id==='groupFilter'){group=e.value;limit=36;render();}
    else {if(e.id==='episodeSeason'){$('#modalBody').querySelectorAll('[data-season]').forEach(row=>row.hidden=row.dataset.season!==e.value);return;}if(e.id==='liveLatencySetting'){LangaLiveLatency.set(e.value);await action({action:'settings',liveLatencyMode:e.value});return;}const keys={autoplaySetting:'autoplay',autoSyncSetting:'autoSync',tvSetting:'tvMode',volumeSetting:'volume'};const key=keys[e.id];if(key)await action({action:'settings',[key]:key==='volume'?Number(e.value):e.checked});}
  }catch(error){toast(error.message);}
});
document.addEventListener('click',event=>{const b=event.target.closest('[data-filter]');if(b){filter=b.dataset.filter;limit=36;render();}});
$('#search').addEventListener('input',event=>{const value=event.target.value.trim();clearTimeout(searchTimer);searchTimer=setTimeout(()=>{query=value;group='';filter='all';limit=36;updateChrome();render();},100);});
$('#profileButton').addEventListener('click',profiles);$('#addTop').addEventListener('click',()=>addList());$('#helpButton').addEventListener('click',help);$('#platformButton').addEventListener('click',platforms);$('#closeModal').addEventListener('click',closeModal);$('#closePlayer').addEventListener('click',closePlayer);$('#playerFavorite').addEventListener('click',()=>toggleFavorite(playing.id).catch(e=>toast(e.message)));
$('#modal').addEventListener('cancel',event=>{event.preventDefault();closeModal();});$('#playerDialog').addEventListener('cancel',event=>{event.preventDefault();closePlayer();});
$('#video').addEventListener('timeupdate',()=>{if(Date.now()-lastSave>5000){lastSave=Date.now();saveProgress();}});$('#video').addEventListener('pause',saveProgress);$('#video').addEventListener('ended',saveProgress);
document.addEventListener('keydown',event=>{
  if(event.code==='Space'&&$('#playerDialog').open&&!$('#modal').open&&!document.querySelector('#playerDialog [role="dialog"]:not([hidden])')){
    event.preventDefault();
    if(!event.repeat)$('#toggle').click();
    return;
  }
  const editing=event.target.matches('input,textarea,select');if(editing)return;
  if($('#playerDialog').open&&!$('#modal').open){if(nativeTransportUI&&nativeTransportUI.handle(event))return;if(nativeTransportUI)nativeTransportUI.show(false);const v=$('#video');if(['ArrowLeft','ArrowRight'].includes(event.key)&&!event.target.matches('button')){event.preventDefault();if(Number.isFinite(v.duration))v.currentTime=Math.max(0,Math.min(v.duration,v.currentTime+(event.key==='ArrowRight'?10:-10)));}if(event.key.toLowerCase()==='f'){event.preventDefault();if(window.langaPlayerFullscreen)window.langaPlayerFullscreen.toggle();}return;}
  if(event.key==='/'){event.preventDefault();if(window.langaOpenNativeSearch)window.langaOpenNativeSearch();else $('#search').focus();return;}
  if(event.key==='F1'||event.key.toLowerCase()==='h'){event.preventDefault();help();return;}
  if(state?.settings.tvMode&&['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key)){
    const syncModals=document.querySelectorAll('.tv-sync-modal');const topSync=syncModals.length?syncModals[syncModals.length-1]:null;
    const root=topSync||($('#modal').open?$('#modal'):document);const current=document.activeElement;const a=current.getBoundingClientRect();const cx=a.x+a.width/2,cy=a.y+a.height/2;
    const candidates=[...root.querySelectorAll('button,a,input,select')].filter(e=>!e.disabled&&e!==current&&e.getClientRects().length).map(e=>{const b=e.getBoundingClientRect();const dx=b.x+b.width/2-cx,dy=b.y+b.height/2-cy;const horizontal=event.key==='ArrowLeft'||event.key==='ArrowRight';const primary=horizontal?dx:dy;const secondary=horizontal?dy:dx;const forward=['ArrowRight','ArrowDown'].includes(event.key);return{e,primary,score:Math.abs(primary)+Math.abs(secondary)*3,valid:forward?primary>10:primary< -10};}).filter(e=>e.valid).sort((a,b)=>a.score-b.score);
    if(candidates[0]){event.preventDefault();candidates[0].e.focus();}
  }
});
window.addEventListener('hashchange',()=>{const target=location.hash.slice(1);if([...navigation.map(x=>x[0]),'settings'].includes(target)&&target!==page)go(target);});
async function init(){hydrateIcons();$('#main').innerHTML='<div class="skeleton" role="status">Preparando o seu espaço…</div>';try{state=normalizeState(await request('state'));const target=location.hash.slice(1);if([...navigation.map(x=>x[0]),'settings'].includes(target))page=target;updateChrome();render();if(window.LangaSplash&&typeof window.LangaSplash.restoreFocus==='function')window.LangaSplash.restoreFocus();if('serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>{});}catch(e){$('#main').innerHTML=empty('Não foi possível abrir sua biblioteca',e.message,'lists','Tentar novamente','retry');commands.retry=init;}}
function installNativeTransport(){const dialog=$('#playerDialog'),video=$('#video'),controls=document.createElement('div');controls.id='controls';controls.innerHTML='<button id="previous" type="button">Voltar 10 segundos</button><button id="toggle" type="button">Pausar</button><button id="next" type="button">Avançar 10 segundos</button><button id="source" type="button">Outra fonte</button>';dialog.appendChild(controls);const seek=delta=>{try{let end=Number.isFinite(video.duration)?video.duration:video.seekable.length?video.seekable.end(video.seekable.length-1):NaN,start=video.seekable.length?video.seekable.start(0):0;if(Number.isFinite(end))video.currentTime=Math.max(start,Math.min(end,video.currentTime+delta));nativeTransportUI.show(false);}catch{}};const toggle=()=>{if(video.paused)video.play().catch(()=>{});else video.pause();nativeTransportUI.show(false);};nativeTransportUI=createLangaPlaybackUI({document,autoHide:true,active:()=>!!playing,paused:()=>video.paused,live:()=>!!playing&&['live','radio'].includes(playing.type),position:()=>({time:video.currentTime,duration:video.duration}),seek,focus:el=>el.focus(),setTimeout:(fn,ms)=>setTimeout(fn,ms),clearTimeout:id=>clearTimeout(id)});installLangaPlayerSkin({document,playback:dialog,video,ui:nativeTransportUI,active:()=>!!playing,native:false,keyboard:false,closeButton:$('#closePlayer'),titleElement:$('#playerTitle'),favoriteButton:$('#playerFavorite'),toggle,seek,sources:()=>({list:currentStreams,index:currentStreamIndex}),selectSource:function selectSource(i){if(currentStreams[i])startStream(currentStreams[i],false);},source:()=>{if(currentStreams.length<2)return;const time=video.currentTime,duration=video.duration;if(playing&&Number.isFinite(duration)&&duration>0)profile().progress[playing.id]={time,duration,updated:Date.now()};startStream(currentStreams[(currentStreamIndex+1)%currentStreams.length],false);}});video.addEventListener('playing',()=>nativeTransportUI.ready());video.addEventListener('waiting',()=>{if(playing)nativeTransportUI.waiting();});video.addEventListener('pause',()=>{if(playing)nativeTransportUI.show(false);});['timeupdate','loadedmetadata','durationchange','seeked'].forEach(event=>video.addEventListener(event,()=>nativeTransportUI.update()));}

installNativeTransport();if(window.LangaSplash&&typeof window.LangaSplash.whenDone==='function')window.LangaSplash.whenDone(init);else init();
setInterval(async()=>{if(!state||playing||$('#modal').open||document.hidden)return;try{const status=await request('sync-status');const label=$('#syncStatus');if(label)label.textContent=status.syncing?'Consultando as fontes…':status.lastSync?'Última consulta: '+new Date(status.lastSync).toLocaleTimeString('pt-BR'):'Aguardando a próxima consulta';if(status.revision!==(state.libraryRevision||0)){state=await request('state');updateChrome();render();}}catch{}},30000);

(function(){
 let lpTimer=null;
 document.addEventListener('contextmenu',e=>{
  const c=e.target.closest&&e.target.closest('.cinema-continue .media-card[data-cw-key]');
  if(!c)return;
  e.preventDefault();
  const rm=c.querySelector('[data-cw-remove]');
  if(rm)rm.click();
 });
 document.addEventListener('pointerdown',e=>{
  const c=e.target.closest&&e.target.closest('.cinema-continue .media-card[data-cw-key]');
  if(!c||e.target.closest('[data-cw-remove]'))return;
  clearTimeout(lpTimer);
  lpTimer=setTimeout(()=>{const rm=c.querySelector('[data-cw-remove]');if(rm)rm.click();},600);
 });
 document.addEventListener('click',async e=>{
  const btn=e.target.closest&&e.target.closest('[data-cw-remove-detail]');
  if(!btn||!window.LangaContinue)return;
  e.preventDefault();
  const key=btn.getAttribute('data-cw-remove-detail')||'';
  const title=btn.getAttribute('data-cw-title')||'este título';
  const ok=await window.LangaContinue.confirmRemove(title);
  if(!ok)return;
  window.LangaContinue.hideKey(key,profile().id);
  const modalEl=$('#modal');
  btn.remove();
  render();
  if(modalEl&&modalEl.open){
   const nextFocus=modalEl.querySelector('[data-play], [data-favorite], #episodeSeason, #closeModal');
   if(nextFocus)nextFocus.focus();
  }
 });
 ['pointerup','pointercancel','pointermove'].forEach(ev=>document.addEventListener(ev,()=>{clearTimeout(lpTimer);lpTimer=null;}));
})();
