/* Ligações do layout às funções existentes.
   Não cria rotas nem dados: cada controle novo aciona um botão que já existe.
   ES5 para Tizen 5.5 / webOS 5. */
(function(){
 var body=document.body;if(!body)return;
 function $(id){return document.getElementById(id);}
 function navButton(section){var nav=$('nav');if(!nav)return null;var list=nav.children;for(var i=0;i<list.length;i++)if(list[i].getAttribute('data-section')===section)return list[i];return null;}
 function iconOf(section){var b=navButton(section),svg=b&&b.querySelector('svg');return svg?svg.outerHTML:'';}
 var SEARCH='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>',
     MORE='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/></svg>';

 // ---- Web / iPhone: barra inferior (Início, Filmes, Busca, Ao vivo, Favoritos, Mais) e atalhos de início ----
 function setupWeb(){
  if($('ly-tabbar')||!navButton('home'))return false;
  var bar=document.createElement('nav');bar.id='ly-tabbar';bar.className='ly-tabbar';bar.setAttribute('aria-label','Navegação inferior');
  var tabs=[['home','Início'],['movie','Filmes'],['search','Busca'],['live','Ao vivo'],['favorites','Favoritos'],['more','Mais']];
  tabs.forEach(function(t){var b=document.createElement('button');b.type='button';b.setAttribute('data-tab',t[0]);
   b.innerHTML=(t[0]==='search'?SEARCH:t[0]==='more'?MORE:iconOf(t[0]))+'<span>'+t[1]+'</span>';
   b.onclick=function(){
    if(t[0]==='more'){toggleMore(b);return;}
    closeMore();
    if(t[0]==='search'){var toggle=$('browser-search-toggle');if(toggle)toggle.click();else if($('browser-search'))$('browser-search').focus();return;}
    var target=navButton(t[0]);if(target)target.click();};
   bar.appendChild(b);});
  body.appendChild(bar);
  // fecha "Mais" quando um item do menu completo é escolhido
  $('nav').addEventListener('click',closeMore);
  document.addEventListener('keydown',function(e){if((e.key==='Escape'||e.key==='GoBack'||e.keyCode===27)&&$('ly-more')&&!$('ly-more').hidden){e.preventDefault();e.stopPropagation();closeMore();var m=document.querySelector('#ly-tabbar [data-tab=more]');if(m)m.focus();}},true);
  // atalhos do início (TV ao vivo, Filmes, Séries, Favoritos, Busca)
  var home=$('browser-home');
  if(home&&!home.querySelector('.ly-shortcuts')){
   var box=document.createElement('section');box.className='ly-shortcuts';box.setAttribute('aria-label','Atalhos');
   [['live','TV ao vivo','Canais da sua lista'],['movie','Filmes','Da sua lista'],['series','Séries','Da sua lista'],['favorites','Favoritos','Seus itens'],['search','Busca','Tudo da lista']].forEach(function(s){
    var b=document.createElement('button');b.type='button';b.setAttribute('data-shortcut',s[0]);
    b.innerHTML=(s[0]==='search'?SEARCH:iconOf(s[0]))+'<span>'+s[1]+'<small>'+s[2]+'</small></span>';
    b.onclick=function(){if(s[0]==='search'){var toggle=$('browser-search-toggle');if(toggle)toggle.click();return;}var target=navButton(s[0]);if(target)target.click();};
    box.appendChild(b);});
   var intro=home.querySelector('.browser-intro');home.insertBefore(box,intro?intro.nextSibling:home.firstChild);
  }
  sync();
  new MutationObserver(sync).observe(body,{attributes:true,attributeFilter:['data-section']});
  return true;
 }
 // ---- Celular: tela "Mais" (M-Mais). Linhas na ordem do guia; seção ausente não aparece. ----
 var MORE_ITEMS=[['series','Séries'],['anime','Animes'],['dorama','Doramas'],['radio','Rádios'],['downloads','Downloads'],['continue','Histórico'],['lists','Minhas listas'],['settings','Configurações'],['support','Apoiar']],
     CHEV='<svg class="ly-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';
 function closeMore(){var p=$('ly-more');if(p)p.hidden=true;body.classList.remove('ly-more-open');var m=document.querySelector('#ly-tabbar [data-tab=more]');if(m)m.setAttribute('aria-expanded','false');sync();}
 function toggleMore(trigger){var p=$('ly-more');if(p&&!p.hidden){closeMore();return;}
  if(!p){p=document.createElement('section');p.id='ly-more';p.className='ly-more';p.setAttribute('aria-label','Mais');document.body.appendChild(p);}
  p.innerHTML='<h1>Mais</h1>';var list=document.createElement('div');list.className='ly-more-list';
  MORE_ITEMS.forEach(function(m){var target=navButton(m[0]);
   if(!target&&m[0]==='settings'){var cands=document.querySelectorAll('.sidebar-bottom button, [data-page=settings]');for(var i=0;i<cands.length&&!target;i++)if(cands[i].getAttribute('data-page')==='settings'||/Ajustes|Configura/.test(cands[i].textContent))target=cands[i];}if(!target)return;var row=document.createElement('button');row.type='button';var svg=target.querySelector('svg');row.innerHTML=(svg?svg.outerHTML:'')+'<span>'+m[1]+'</span>'+CHEV;row.onclick=function(){closeMore();target.click();};list.appendChild(row);});
  if(body.classList.contains('shell-web')){
   if(window.LangaRemote&&typeof window.LangaRemote.openPhoneRemote==='function'){
    var remoteRow=document.createElement('button');remoteRow.type='button';remoteRow.dataset.moreAction='remote';
    var remoteIcon=typeof window.langaNavIcon==='function'?window.langaNavIcon('remote',true):'<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="2" width="10" height="20" rx="2"/><circle cx="12" cy="8" r="2"/><path d="M10 14h4M10 18h4"/></svg>';
    remoteRow.innerHTML=remoteIcon+'<span>Controle</span>'+CHEV;
    remoteRow.onclick=function(){closeMore();window.LangaRemote.openPhoneRemote();};
    list.appendChild(remoteRow);
   }
   var syncApi=window.LangaSync||window.LangaTvSync;
   if(syncApi&&typeof syncApi.openSendModal==='function'){
    var syncRow=document.createElement('button');syncRow.type='button';syncRow.dataset.moreAction='sync';
    var syncIcon='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M5 12l7-7 7 7"/></svg>';
    syncRow.innerHTML=syncIcon+'<span>Enviar listas para a TV</span>'+CHEV;
    syncRow.onclick=function(){closeMore();syncApi.openSendModal();};
    list.appendChild(syncRow);
   }
  }
  p.appendChild(list);var note=document.createElement('p');note.className='ly-more-note';note.textContent='Seções aparecem quando a lista tem esse conteúdo.';p.appendChild(note);
  p.hidden=false;body.classList.add('ly-more-open');trigger.setAttribute('aria-expanded','true');
  Array.prototype.forEach.call($('ly-tabbar').children,function(b){if(b===trigger)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');});
  var first=list.querySelector('button');if(first)first.focus();}
 function sync(){if(body.classList.contains('ly-more-open'))return;var bar=$('ly-tabbar');if(!bar)return;var s=body.getAttribute('data-section')||'home';
  Array.prototype.forEach.call(bar.children,function(b){var tab=b.getAttribute('data-tab');if(tab===s||(tab==='search'&&s==='search'))b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');});}

 // ---- TV: menu com nomes visíveis (CSS) e recuperação de foco perdido ----
 function setupTV(){
  // ao entrar no menu vindo do conteúdo, o foco cai no item da seção atual (não no vizinho mais próximo)
  var nav=$('nav');if(nav)nav.addEventListener('focusin',function(e){var from=e.relatedTarget,act=nav.querySelector('.active');if(act&&e.target!==act&&from&&!nav.contains(from)&&!(from.closest&&from.closest('#tv-sidebar'))){if(window.tvRemote&&window.tvRemote.focus)window.tvRemote.focus(act);else act.focus();}});
  // foco perdido (corpo da página): a primeira seta/OK devolve o foco ao conteúdo visível em vez de não fazer nada
  window.langaRecoverFocus=function(e){var c=e.keyCode;if(!(c>=37&&c<=40)&&c!==13)return false;if(!lost(document.activeElement))return false;
   var pb=$('playback'),root=pb&&!pb.hidden?pb:document,pick=null,groups=root===document?['.tv-home-poster','#grid>button','#library button','.tv-content button','#nav .active','#nav button']:['#playback button'];
   for(var g=0;g<groups.length&&!pick;g++){var list=root.querySelectorAll(groups[g]);for(var i=0;i<list.length&&!pick;i++)if(!lost(list[i])&&!list[i].disabled&&list[i].getBoundingClientRect().bottom>0)pick=list[i];}
   if(!pick)return false;e.preventDefault();if(e.stopPropagation)e.stopPropagation();if(window.tvRemote&&window.tvRemote.focus)window.tvRemote.focus(pick);else pick.focus();return true;};}

 // ---- TV e web: devolve o foco ao cartão de origem ao fechar o player, se o foco ficou perdido ----
 function lost(el){if(!el||el===body||el===document.documentElement)return true;if(!el.getClientRects||!el.getClientRects().length)return true;for(var n=el;n&&n!==body;n=n.parentNode)if(n.hidden)return true;return false;}
 function setupFocusReturn(){var pb=$('playback');if(!pb||typeof MutationObserver==='undefined')return;var origin=null,outside=null;
  document.addEventListener('focusin',function(e){var t=e.target;if(t&&t!==body&&!pb.contains(t)&&pb.hidden)outside=t;},true);
  new MutationObserver(function(){
   if(!pb.hidden){origin=outside;return;}
   var saved=origin;origin=null;if(!saved)return;
   var sid=saved.id,item=saved.getAttribute&&saved.getAttribute('data-item-id');
   setTimeout(function(){if(!saved.isConnected)saved=(sid&&$(sid))||(item&&document.querySelector('[data-item-id="'+item+'"]'))||saved;
    if(lost(document.activeElement)&&saved.isConnected&&!lost(saved)){if(window.tvRemote&&window.tvRemote.focus)window.tvRemote.focus(saved);else saved.focus();}},30);
  }).observe(pb,{attributes:true,attributeFilter:['hidden']});}

 function start(){
  setupFocusReturn();
  if(body.classList.contains('shell-tv'))setupTV();
  if(body.classList.contains('shell-desktop'))document.addEventListener('click',function(e){var t=e.target.closest&&e.target.closest('[data-ly-search]');if(t&&$('search'))$('search').focus();});
  if(body.classList.contains('shell-web')){if(!setupWeb()){var tries=0,timer=setInterval(function(){if(setupWeb()||++tries>100)clearInterval(timer);},50);}}
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
