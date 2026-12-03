/* LangaTV 1.5.0 — ligações do layout do Claude Design às funções existentes.
   Não cria rotas nem dados: cada controle novo aciona um botão que já existe.
   ES5 para Tizen 5.5 / webOS 5. */
(function(){
 var body=document.body;if(!body)return;
 function $(id){return document.getElementById(id);}
 function navButton(section){var nav=$('nav');if(!nav)return null;var list=nav.children;for(var i=0;i<list.length;i++)if(list[i].getAttribute('data-section')===section)return list[i];return null;}
 function iconOf(section){var b=navButton(section),svg=b&&b.querySelector('svg');return svg?svg.outerHTML:'';}
 var SEARCH='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>',
     MORE='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/></svg>';

 // ---- Web / iPhone: barra inferior (Início, Ao vivo, Busca, Favoritos, Mais) e atalhos de início ----
 function setupWeb(){
  if($('ly-tabbar')||!navButton('home'))return false;
  var bar=document.createElement('nav');bar.id='ly-tabbar';bar.className='ly-tabbar';bar.setAttribute('aria-label','Navegação inferior');
  var tabs=[['home','Início'],['live','Ao vivo'],['search','Busca'],['favorites','Favoritos'],['more','Mais']];
  tabs.forEach(function(t){var b=document.createElement('button');b.type='button';b.setAttribute('data-tab',t[0]);
   b.innerHTML=(t[0]==='search'?SEARCH:t[0]==='more'?MORE:iconOf(t[0]))+'<span>'+t[1]+'</span>';
   b.onclick=function(){
    if(t[0]==='more'){var open=!body.classList.contains('ly-more-open');body.classList.toggle('ly-more-open',open);b.setAttribute('aria-expanded',String(open));return;}
    body.classList.remove('ly-more-open');
    if(t[0]==='search'){var toggle=$('browser-search-toggle');if(toggle)toggle.click();else if($('browser-search'))$('browser-search').focus();return;}
    var target=navButton(t[0]);if(target)target.click();};
   bar.appendChild(b);});
  body.appendChild(bar);
  // fecha "Mais" quando um item do menu completo é escolhido
  $('nav').addEventListener('click',function(){body.classList.remove('ly-more-open');});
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
 function sync(){var bar=$('ly-tabbar');if(!bar)return;var s=body.getAttribute('data-section')||'home';
  Array.prototype.forEach.call(bar.children,function(b){var tab=b.getAttribute('data-tab');if(tab===s||(tab==='search'&&s==='search'))b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');});}

 // ---- TV: trilho de ícones que expande enquanto o foco está nele ----
 function setupTV(){var side=$('tv-sidebar');if(!side)return;
  side.addEventListener('focusin',function(){side.classList.add('ly-open');});
  side.addEventListener('focusout',function(){setTimeout(function(){if(!side.contains(document.activeElement))side.classList.remove('ly-open');},0);});}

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
