(function(root){'use strict';
var DEFAULT_API=root.LANGA_SYNC_API||'https://langatv.guilhermelanga11.workers.dev';
var SITE_URL=root.LANGA_SITE_URL||'https://langatv.guilhermelanga11.workers.dev/';
var POLL_MS=3000;
var EXPORT_KEY='langa.exportKey';
function captureExportKey(){try{var loc=root.location;if(!loc||!loc.search)return;var params=new URLSearchParams(loc.search);var key=params.get('lx');if(!key)return;if(/^[a-f0-9]{64}$/.test(key))root.sessionStorage.setItem(EXPORT_KEY,key);params.delete('lx');var rest=params.toString();root.history.replaceState(root.history.state,'',loc.pathname+(rest?'?'+rest:'')+loc.hash);}catch(e){}}
function exportKey(){try{return root.sessionStorage.getItem(EXPORT_KEY)||'';}catch(e){return '';}}
captureExportKey();

function apiBase(){return String(root.LANGA_SYNC_API||DEFAULT_API).replace(/\/$/,'');}
function formatCode(code){var c=String(code||'').replace(/\D/g,'').slice(0,6);return c.length===6?c.slice(0,3)+' '+c.slice(3):c;}
function setSyncStatus(el,msg,ok,detail){
 if(!el)return;
 var text=String(msg==null?'':msg);
 var state=ok==='busy'?'is-busy':ok?'is-ok':'';
 var rich=state&&typeof document!=='undefined'&&typeof el.appendChild==='function';
 if(rich&&state==='is-busy'&&el.classList&&el.classList.contains('is-busy')&&el.querySelector){
  var curTitle=el.querySelector('.tv-sync-ok-text strong'),curSub=el.querySelector('.tv-sync-ok-text span');
  if(curTitle&&curTitle.textContent===text&&curSub){curSub.textContent=detail||'';return;}
 }
 if(el.classList){el.classList.remove('is-ok');el.classList.remove('is-busy');if(state)el.classList.add(state);}
 var card=typeof el.closest==='function'?el.closest('.tv-sync-card'):null;
 if(card&&card.classList){if(state)card.classList.add('has-sync-note');else card.classList.remove('has-sync-note');}
 if(!rich){el.textContent=detail?text+' '+detail:text;return;}
 el.textContent='';
 var mark=document.createElement('span');
 mark.className=state==='is-busy'?'tv-sync-busy-mark':'tv-sync-ok-mark';
 mark.setAttribute('aria-hidden','true');
 if(state==='is-ok')mark.innerHTML='<svg viewBox="0 0 24 24" width="22" height="22" focusable="false"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
 if(state==='is-busy'&&!detail)detail=' ';
 var body=document.createElement('span');
 body.className='tv-sync-ok-text';
 var title=document.createElement('strong');
 title.textContent=text;
 body.appendChild(title);
 if(detail){
  body.appendChild(document.createTextNode(' '));
  var sub=document.createElement('span');
  sub.textContent=detail;
  body.appendChild(sub);
 }
 el.appendChild(mark);
 el.appendChild(body);
}
function extractTarget(raw){var s=String(raw||'').trim();var sid=/[?&#]s=([a-z2-7]{12})(?:[&#]|$)/i.exec(s);if(sid)return {id:sid[1].toLowerCase(),code:''};var sc=/[?&#]sync=(\d{6})(?:[&#]|$)/.exec(s);if(sc)return {id:'',code:sc[1]};var digits=s.replace(/\s+/g,'');if(/^\d{6}$/.test(digits))return {id:'',code:digits};return {id:'',code:''};}
function extractCode(raw){return extractTarget(raw).code;}
function extractHost(raw){try{var u=new URL(String(raw||''));return u.hostname||u.host||'';}catch(e){return '';}}
var CREDENTIAL_PARAMS=/^(user(name)?|pass(word|wd)?|pwd|token|access_?token|auth|key|api_?key|apikey|secret|login|senha|usuario)$/i;
function hasCredentials(s){if(!s)return false;if(s.username||s.password)return true;if(s.url){try{var u=new URL(s.url);if(u.username||u.password)return true;var found=false;u.searchParams.forEach(function(v,k){if(v&&CREDENTIAL_PARAMS.test(k))found=true;});return found;}catch(e){}}return false;}
function cleanUrlParams(names){try{if(!root.history||typeof root.history.replaceState!=='function'||!root.location)return;var u=new URL(root.location.href);var changed=false;for(var i=0;i<names.length;i++){if(u.searchParams.has(names[i])){u.searchParams.delete(names[i]);changed=true;}}if(changed)root.history.replaceState(null,'',u.pathname+(u.search?u.search:'')+(u.hash||''));}catch(e){}}

function renderQrSvg(url){
 if(typeof root.qrcode!=='function')return '';
 var qr=root.qrcode(0,'M');
 qr.addData(url);
 qr.make();
 return qr.createSvgTag(4,2);
}

async function createSession(){
 var res=await fetch(apiBase()+'/api/sync/session',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});
 if(!res.ok)throw Error('Não foi possível gerar o código agora.');
 var data=await res.json();
 var id=String(data.id||''),code=String(data.code||'');
 var qrUrl=data.qrUrl||(SITE_URL+'?s='+encodeURIComponent(id));
 return {id:id,code:code,token:String(data.token||''),expiresAt:Number(data.expiresAt||Date.now()+600000),pollMs:Number(data.pollMs||POLL_MS),url:qrUrl};
}

async function pollSession(session){
 var res=await fetch(apiBase()+'/api/sync/poll?id='+encodeURIComponent(session.id),{headers:{'Authorization':'Bearer '+session.token}});
 if(res.status===404||res.status===410)return {status:'expired'};
 if(res.status===429)return {status:'rate_limit'};
 if(!res.ok)throw Error('Erro ao consultar o servidor.');
 return res.json();
}

async function decideSession(session,accept){
 var res=await fetch(apiBase()+'/api/sync/decide?id='+encodeURIComponent(session.id)+'&accept='+(accept?'1':'0'),{method:'POST',headers:{'Authorization':'Bearer '+session.token,'Content-Type':'application/json'},body:JSON.stringify({accept:!!accept})});
 if(res.status===404||res.status===410)return {status:'expired'};
 if(!res.ok)throw Error('Erro ao confirmar no servidor.');
 return res.json();
}

async function pollResult(id,ticket){
 var res=await fetch(apiBase()+'/api/sync/result?id='+encodeURIComponent(id),{headers:{'Authorization':'Bearer '+ticket}});
 if(res.status===404||res.status===410)return {status:'expired'};
 if(!res.ok)throw Error('Erro ao consultar resultado.');
 return res.json();
}

function cancelSession(session){
 if(!session||!session.id||!session.token)return;
 try{fetch(apiBase()+'/api/sync/session?id='+encodeURIComponent(session.id),{method:'DELETE',headers:{'Authorization':'Bearer '+session.token}}).catch(function(){});}catch(e){}
}

async function pushSources(target,lists){
 var payload={lists:lists};
 if(target.id)payload.id=target.id;else payload.code=target.code;
 var res=await fetch(apiBase()+'/api/sync/send',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
 if(res.status===404||res.status===410)throw Error('Código inválido, expirado ou já utilizado. Confira na TV.');
 if(res.status===429){
  var retry=res.headers&&res.headers.get?res.headers.get('Retry-After'):'';
  var m429='Muitas tentativas. Aguarde alguns segundos e tente novamente.';
  try{var e429=await res.json();if(e429&&e429.message)m429=e429.message;}catch(e){}
  if(retry&&m429.indexOf(retry)<0)m429+=' (aguarde '+retry+' s)';
  throw Error(m429);
 }
 if(res.status===413)throw Error('Limite excedido (máximo de 20 listas ou 32 KB).');
 if(res.status===400)throw Error('Uma das listas não pôde ser enviada. Confira o endereço dela em Minhas listas.');
 if(!res.ok){var msg='Não foi possível enviar as listas agora.';try{var err=await res.json();if(err&&err.message)msg=err.message;}catch(e){}throw Error(msg);}
 return res.json();
}

function restoreFocus(el){try{if(el&&typeof el.focus==='function'&&el.isConnected)el.focus();}catch(e){}}
function trapTab(modal,e){
 if(e.key!=='Tab')return;
 var list=Array.prototype.slice.call(modal.querySelectorAll('button:not([disabled]),input:not([disabled]),[tabindex]:not([tabindex="-1"])')).filter(function(el){return !el.hidden&&el.offsetParent!==null;});
 if(!list.length)return;
 var first=list[0],last=list[list.length-1];
 if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}
 else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}
}

function bindDialogKeys(modal,dialog,onClose){
 if(dialog)dialog.tabIndex=-1;
 function onKey(e){
  if(!modal.isConnected){window.removeEventListener('keydown',onKey,true);return;}
  var allModals=document.querySelectorAll('.tv-sync-modal');
  if(allModals.length&&allModals[allModals.length-1]!==modal)return;
  if(e.key==='Tab'){
   var list=Array.prototype.slice.call(modal.querySelectorAll('button:not([disabled]),input:not([disabled]),[tabindex]:not([tabindex="-1"])')).filter(function(el){return !el.hidden&&el.offsetParent!==null;});
   if(!list.length)return;
   var first=list[0],last=list[list.length-1];
   if(e.shiftKey&&(document.activeElement===first||!modal.contains(document.activeElement))){e.preventDefault();last.focus();}
   else if(!e.shiftKey&&(document.activeElement===last||!modal.contains(document.activeElement))){e.preventDefault();first.focus();}
   return;
  }
  if(e.key==='Escape'||e.key==='GoBack'||e.keyCode===27||e.keyCode===461||e.keyCode===10009){e.preventDefault();e.stopPropagation();if(e.stopImmediatePropagation)e.stopImmediatePropagation();onClose();}
 }
 modal.addEventListener('mousedown',function(e){if(e.target===modal&&dialog)setTimeout(function(){dialog.focus();},0);});
 window.addEventListener('keydown',onKey,true);
 return function(){window.removeEventListener('keydown',onKey,true);};
}

function confirmReceiveLists(list){
 return new Promise(function(resolve){
  var prevFocus=document.activeElement;
  var modal=document.getElementById('tv-sync-confirm-modal');
  if(modal)modal.remove();
  modal=document.createElement('section');
  modal.id='tv-sync-confirm-modal';
  modal.className='tv-sync-modal';
  modal.setAttribute('role','dialog');
  modal.setAttribute('aria-modal','true');
  modal.setAttribute('aria-label','Confirmar recebimento de listas');
  var dialog=document.createElement('div');
  dialog.className='tv-sync-dialog';
  var count=list.length;
  var rows=list.map(function(item,idx){
   var name=String(item&&item.name||'Lista '+(idx+1)).replace(/</g,'&lt;');
   var host=String(item&&item.host||'').trim()||extractHost(item&&(item.url||item.server))||'servidor informado';
   return '<div class="tv-sync-item"><span><strong>'+name+'</strong> · '+host.replace(/</g,'&lt;')+'</span></div>';
  }).join('');
  dialog.innerHTML='<h2>Receber '+count+(count===1?' lista':' listas')+' de um celular?</h2><p>Confira os nomes e endereços antes de importar para esta TV.</p><div class="tv-sync-list">'+rows+'</div><div class="tv-sync-actions"><button type="button" class="button" data-confirm-accept>Aceitar</button><button type="button" class="button secondary" data-confirm-reject>Recusar</button></div>';
  modal.appendChild(dialog);
  document.body.appendChild(modal);
  var acceptBtn=dialog.querySelector('[data-confirm-accept]');
  var rejectBtn=dialog.querySelector('[data-confirm-reject]');
  var unbind=bindDialogKeys(modal,dialog,function(){finish(false);});
  function finish(ok){unbind();modal.remove();restoreFocus(prevFocus);resolve(ok);}
  acceptBtn.onclick=function(){finish(true);};
  rejectBtn.onclick=function(){finish(false);};
  rejectBtn.focus();
 });
}

var sharedSyncSession=null,sharedSyncAt=0,sharedSyncPromise=null,sessionRefs={};
function invalidateSession(s){
 if(!s||(sharedSyncSession&&sharedSyncSession.id===s.id)){sharedSyncSession=null;sharedSyncAt=0;}
}
function retainSession(s){
 if(!s||!s.id)return;
 sessionRefs[s.id]=(sessionRefs[s.id]||0)+1;
}
function releaseSession(s,skipCancel){
 if(!s||!s.id)return;
 var n=(sessionRefs[s.id]||1)-1;
 if(n>0){sessionRefs[s.id]=n;return;}
 delete sessionRefs[s.id];
 invalidateSession(s);
 if(!skipCancel)cancelSession(s);
}
function acquireSession(force){
 var now=Date.now();
 if(force)invalidateSession();
 if(!force){
  if(sharedSyncPromise)return sharedSyncPromise;
  if(sharedSyncSession&&now-sharedSyncAt<15000&&(!sharedSyncSession.expiresAt||sharedSyncSession.expiresAt>now+30000)){
   return Promise.resolve(sharedSyncSession);
  }
 }
 sharedSyncPromise=createSession().then(function(s){
  sharedSyncSession=s;sharedSyncAt=Date.now();sharedSyncPromise=null;return s;
 },function(err){
  sharedSyncPromise=null;throw err;
 });
 return sharedSyncPromise;
}
function createTvController(container,options){
 options=options||{};
 if(container&&container.__langaSyncCtrl&&container.querySelector&&container.querySelector('.tv-sync-card')){
  return container.__langaSyncCtrl;
 }
 if(container&&container.querySelectorAll&&typeof container.removeChild==='function'){
  var stale=container.querySelectorAll('.tv-sync-card,.tv-sync-mobile-btn');
  for(var si=0;si<stale.length;si++){if(stale[si].parentNode===container)container.removeChild(stale[si]);}
 }
 var active=true,timer=null,session=null,importing=false,failCount=0,backoffUntil=0;
 var box=document.createElement('div');
 box.className='tv-sync-card';
 box.innerHTML='<div class="tv-sync-head"><h2>Sincronizar com o celular</h2><p>Escaneie o QR com a câmera do celular ou digite o código no app.</p></div><div class="tv-sync-body"><div class="tv-sync-info"><div class="tv-sync-code" data-sync-code>--- ---</div><div class="tv-sync-status" role="status" data-sync-status>Gerando código…</div><div class="tv-sync-actions"><button type="button" class="button secondary" data-sync-renew>Novo código</button></div></div><div class="tv-sync-qr" data-sync-qr aria-label="QR code de sincronização"></div></div>';
 container.appendChild(box);
 var mobBtn=document.createElement('button');
 mobBtn.type='button';
 mobBtn.className='button secondary tv-sync-mobile-btn';
 mobBtn.textContent='Enviar listas para a TV';
 mobBtn.addEventListener('click',function(){
  var syncApi=window.LangaSync||window.LangaTvSync;
  if(syncApi&&typeof syncApi.openSendModal==='function'){
   syncApi.openSendModal();
  }
 });
 container.appendChild(mobBtn);
 var codeEl=box.querySelector('[data-sync-code]'),statusEl=box.querySelector('[data-sync-status]'),qrEl=box.querySelector('[data-sync-qr]'),renewBtn=box.querySelector('[data-sync-renew]');

 function stop(keepSession){active=false;if(timer){clearInterval(timer);timer=null;}if(session){var prev=session;session=null;releaseSession(prev,!!keepSession);}}
 function isVisible(){return active&&box.isConnected&&!box.hidden&&(!box.closest('[hidden]'));}

 async function startSession(force){
  if(!active)return;
  if(session){var old=session;session=null;releaseSession(old,true);}
  if(force)invalidateSession();
  failCount=0;backoffUntil=0;
  setSyncStatus(statusEl,'Gerando código…');
  codeEl.textContent='--- ---';
  qrEl.innerHTML='';
  try{
   var next=await acquireSession(!!force);
   if(!active){releaseSession(next,false);return;}
   session=next;
   retainSession(session);
   codeEl.textContent=formatCode(session.code);
   qrEl.innerHTML=renderQrSvg(session.url);
   setSyncStatus(statusEl,'Aguardando celular · vale 10 min');
  }catch(e){
   failCount=Math.min(failCount+1,5);
   backoffUntil=Date.now()+Math.min(60000,POLL_MS*Math.pow(2,failCount));
   if(active)setSyncStatus(statusEl,e.message||'Sem conexão com o servidor de sincronização.');
  }
 }

 async function importReceived(list){
  importing=true;
  stop(true);
  var total=list.length,done=0;
  try{
   for(var i=0;i<list.length;i++){
    var src=Object.assign({},list[i]);
    delete src.items;
    var importLabel=total===1?'Importando sua lista…':'Importando lista '+(i+1)+' de '+total+'…';
    setSyncStatus(statusEl,importLabel,'busy','Mantenha a TV ligada até terminar.');
    if(root.LangaSources&&typeof root.LangaSources.connect==='function'){
     await root.LangaSources.connect(src,function(p){
      var progress=String(p&&p.message||((p&&p.count||0)+' itens')).replace(/^\s*Importando\s*(…|\.\.\.)?\s*/i,'');
      setSyncStatus(statusEl,importLabel,'busy',progress||'Mantenha a TV ligada até terminar.');
     });
    }
    done++;
   }
   setSyncStatus(statusEl,done===1?'Lista sincronizada com sucesso!':done+' listas sincronizadas com sucesso!',true);
   if(typeof options.onSynced==='function')options.onSynced(done);
   else if(typeof root.langaSourcesChanged==='function'){try{await root.langaSourcesChanged();}catch(e){}}
   else if(typeof root.langaUpdateWelcome==='function')root.langaUpdateWelcome();
   if(document.getElementById('tv-home')&&root.LangaRemote&&typeof root.LangaRemote.askAfterSync==='function'){
    setTimeout(function(){root.LangaRemote.askAfterSync();},450);
   }
  }catch(e){
   setSyncStatus(statusEl,'Erro ao importar: '+(e&&e.message||'tente novamente.'));
  }finally{importing=false;}
 }

 async function tick(){
  if(importing||!isVisible()||!session)return;
  if(backoffUntil&&Date.now()<backoffUntil)return;
  if(Date.now()>=session.expiresAt){invalidateSession(session);await startSession(true);return;}
  try{
   var res=await pollSession(session);
   if(!active)return;
   if(res.status==='rate_limit'){
    failCount=Math.min(failCount+1,5);
    backoffUntil=Date.now()+Math.min(60000,POLL_MS*Math.pow(2,failCount));
    return;
   }
   failCount=0;backoffUntil=0;
   if(res.status==='expired'){invalidateSession(session);await startSession(true);return;}
   if(res.status==='review'&&Array.isArray(res.lists)&&res.lists.length){
    importing=true;
    var okReview=await confirmReceiveLists(res.lists);
    if(!active){importing=false;return;}
    if(!okReview){
     try{await decideSession(session,false);}catch(e){}
     setSyncStatus(statusEl,'Envio recusado nesta TV.');
     importing=false;
     invalidateSession(session);
     await startSession(true);
     return;
    }
    var decided=await decideSession(session,true);
    if(!active){importing=false;return;}
    if(decided&&decided.status==='ready'&&Array.isArray(decided.lists)&&decided.lists.length){
     invalidateSession(session);
     await importReceived(decided.lists);
    }else{
     importing=false;
     invalidateSession(session);
     await startSession(true);
    }
    return;
   }
   if(res.status==='ready'&&Array.isArray(res.lists)&&res.lists.length){
    var ok=await confirmReceiveLists(res.lists);
    if(!ok){
     setSyncStatus(statusEl,'Envio recusado nesta TV.');
     var cur=session;session=null;
     releaseSession(cur,false);
     return;
    }
    invalidateSession(session);
    await importReceived(res.lists);
   }
  }catch(e){
   failCount=Math.min(failCount+1,5);
   backoffUntil=Date.now()+Math.min(60000,POLL_MS*Math.pow(2,failCount));
  }
 }

 renewBtn.onclick=function(){
  if(importing)return;
  if(!active&&box.isConnected){active=true;if(!timer)timer=setInterval(tick,POLL_MS);}
  startSession(true);
 };
 startSession();
 timer=setInterval(tick,POLL_MS);
 var api={stop:function(keep){if(container&&container.__langaSyncCtrl===api)delete container.__langaSyncCtrl;stop(keep);},renew:startSession,element:box};
 if(container)container.__langaSyncCtrl=api;
 return api;
}

function openTvModal(onSynced){
 var prevFocus=document.activeElement;
 var modal=document.getElementById('tv-sync-modal');
 if(modal)modal.remove();
 modal=document.createElement('section');
 modal.id='tv-sync-modal';
 modal.className='tv-sync-modal';
 modal.setAttribute('role','dialog');
 modal.setAttribute('aria-modal','true');
 modal.setAttribute('aria-label','Sincronizar com o celular');
 var dialog=document.createElement('div');
 dialog.className='tv-sync-dialog';
 var closeBtn=document.createElement('button');
 closeBtn.type='button';
 closeBtn.className='button secondary';
 closeBtn.textContent='Fechar';
 var ctrl=createTvController(dialog,{onSynced:function(n){if(typeof onSynced==='function')onSynced(n);}});
 var actions=document.createElement('div');
 actions.className='tv-sync-actions';
 actions.appendChild(closeBtn);
 dialog.appendChild(actions);
 modal.appendChild(dialog);
 document.body.appendChild(modal);
 var unbind=bindDialogKeys(modal,dialog,close);
 function close(){unbind();ctrl.stop();modal.remove();restoreFocus(prevFocus);}
 closeBtn.onclick=close;
 closeBtn.focus();
 return {close:close,controller:ctrl};
}

function sourceTypeLabel(type){
 var t=String(type||'m3u').toLowerCase();
 if(t==='saimo-channels')return 'Canais e rádios';
 if(t==='saimo-vod')return 'Filmes e séries';
 if(t==='xtream')return 'Xtream';
 return 'lista M3U';
}
async function loadLocalSources(){
 if(root.LangaSources&&typeof root.LangaSources.sources==='function'){
  try{
   var s=await root.LangaSources.sources();
   var valid=Array.isArray(s)?s.filter(function(x){return x&&(x.url||x.server);}):[];
   if(valid.length)return valid;
  }catch(e){}
 }
 try{
  var key=exportKey();
  var exp=key?await fetch('/api/sources/export',{headers:{'X-Langa-Export':key}}):{ok:false};
  if(exp.ok){
   var ed=await exp.json();
   var expList=ed&&Array.isArray(ed.sources)?ed.sources.filter(function(x){return x&&(x.url||x.server);}):[];
   if(expList.length)return expList;
  }
 }catch(e){}
 try{
  var res=await fetch('/api/state');
  if(res.ok){var st=await res.json();if(st&&Array.isArray(st.sources))return st.sources;}
 }catch(e){}
 return [];
}

function loadJsQr(){
 if(typeof root.jsQR==='function')return Promise.resolve(root.jsQR);
 return new Promise(function(resolve){
  var s=document.createElement('script');
  s.src='vendor/jsQR.js';
  s.onload=function(){resolve(typeof root.jsQR==='function'?root.jsQR:null);};
  s.onerror=function(){resolve(null);};
  document.head.appendChild(s);
 });
}

function createQrScanner(opts){
 var camBox=opts.camBox,video=opts.video,statusEl=opts.statusEl,parse=opts.parse,onMatch=opts.onMatch,onError=opts.onError;
 var stream=null,scanTimer=null,pending=false,gen=0;
 function stopTracks(s){
  if(s&&typeof s.getTracks==='function'){s.getTracks().forEach(function(t){try{t.stop();}catch(e){}});}
 }
 function stop(){
  gen++;
  pending=false;
  if(scanTimer){clearInterval(scanTimer);scanTimer=null;}
  if(stream){stopTracks(stream);stream=null;}
  if(video){try{video.srcObject=null;}catch(e){}}
  if(camBox)camBox.hidden=true;
 }
 function cameraErrorText(e){
  var name=e&&e.name?String(e.name):'';
  if(name==='NotFoundError'||name==='DevicesNotFoundError')return 'Nenhuma câmera encontrada neste aparelho. Digite o código de 6 dígitos.';
  if(name==='NotReadableError'||name==='TrackStartError')return 'A câmera está em uso por outro app. Feche o outro app ou digite o código de 6 dígitos.';
  return 'Sem permissão de câmera. Libere a câmera nas configurações ou digite o código de 6 dígitos.';
 }
 async function toggle(){
  if(pending)return;
  if(stream){stop();return;}
  if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){
   setSyncStatus(statusEl,'Câmera indisponível neste navegador. Digite o código de 6 dígitos.');
   return;
  }
  pending=true;
  var myGen=++gen;
  try{
   setSyncStatus(statusEl,'Abrindo câmera…');
   var s=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'}});
   if(gen!==myGen){stopTracks(s);return;}
   stream=s;
   video.srcObject=stream;
   await video.play();
   if(gen!==myGen){stop();return;}
   if(camBox)camBox.hidden=false;
   setSyncStatus(statusEl,'Aponte a câmera para o QR code na TV.');
   var detector=typeof root.BarcodeDetector==='function'?new root.BarcodeDetector({formats:['qr_code']}):null;
   var jsQrFn=detector?null:await loadJsQr();
   if(gen!==myGen){stop();return;}
   pending=false;
   var canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
   scanTimer=setInterval(async function(){
    if(gen!==myGen||!stream||video.readyState<2)return;
    try{
     var raw='';
     if(detector){
      var codes=await detector.detect(video);
      if(gen!==myGen||!stream)return;
      if(codes&&codes.length)raw=codes[0].rawValue||'';
     }else if(jsQrFn&&video.videoWidth>0){
      canvas.width=video.videoWidth;canvas.height=video.videoHeight;
      ctx.drawImage(video,0,0,canvas.width,canvas.height);
      var img=ctx.getImageData(0,0,canvas.width,canvas.height);
      var dec=jsQrFn(img.data,canvas.width,canvas.height);
      if(dec&&dec.data)raw=dec.data;
     }
     if(!raw)return;
     var found=parse?parse(raw):raw;
     if(found){
      stop();
      try{if(navigator.vibrate)navigator.vibrate(60);}catch(e){}
      if(onMatch)onMatch(found);
      try{if(statusEl&&statusEl.scrollIntoView)statusEl.scrollIntoView({block:'nearest'});}catch(e){}
     }
    }catch(e){}
   },350);
  }catch(e){
   if(gen!==myGen)return;
   stop();
   if(onError)onError(e);
   else setSyncStatus(statusEl,cameraErrorText(e));
  }finally{
   if(gen===myGen)pending=false;
  }
 }
 return {toggle:toggle,stop:stop,isActive:function(){return !!stream||pending;}};
}

function openMobileSend(initialCode){
 var prevFocus=document.activeElement;
 var modal=document.getElementById('tv-sync-mobile-modal');
 if(modal)modal.remove();
 modal=document.createElement('section');
 modal.id='tv-sync-mobile-modal';
 modal.className='tv-sync-modal';
 modal.setAttribute('role','dialog');
 modal.setAttribute('aria-modal','true');
 modal.setAttribute('aria-label','Enviar listas para a TV');
 var dialog=document.createElement('div');
 dialog.className='tv-sync-dialog';
 dialog.innerHTML='<h2>Enviar listas para a TV</h2><p>Escaneie o QR code exibido na TV ou digite o código de 6 dígitos.</p><div class="tv-sync-actions"><button type="button" class="button secondary" data-scan-btn>Escanear QR pela câmera</button></div><div class="tv-sync-camera" data-cam-box hidden><video playsinline muted></video></div><label style="display:block;margin-top:8px;">Código de 6 dígitos<input class="tv-sync-input" type="text" inputmode="numeric" maxlength="6" placeholder="000000" data-code-input/></label><div class="tv-sync-list" data-source-list></div><div class="tv-sync-status" role="status" data-mobile-status></div><div class="tv-sync-actions"><button type="button" class="button" data-send-btn>Enviar para a TV</button><button type="button" class="button secondary" data-close-btn>Fechar</button></div>';
 modal.appendChild(dialog);
 document.body.appendChild(modal);

 var codeInput=dialog.querySelector('[data-code-input]');
 var scanBtn=dialog.querySelector('[data-scan-btn]');
 var camBox=dialog.querySelector('[data-cam-box]');
 var video=camBox.querySelector('video');
 var listEl=dialog.querySelector('[data-source-list]');
 var statusEl=dialog.querySelector('[data-mobile-status]');
 var sendBtn=dialog.querySelector('[data-send-btn]');
 var closeBtn=dialog.querySelector('[data-close-btn]');
 var stream=null,scanTimer=null,resultTimer=null,allSources=[],scannedId='';

 if(initialCode){
  var initT=typeof initialCode==='object'?initialCode:extractTarget(initialCode);
  if(initT.id){
   scannedId=initT.id;
   setSyncStatus(statusEl,'QR code lido!',true,'Conferindo o código da TV…');
   fetch(apiBase()+'/api/sync/info?id='+encodeURIComponent(scannedId)).then(function(r){return r.ok?r.json():null;}).then(function(info){
    if(info&&info.code){
     setSyncStatus(statusEl,'QR code lido!',true,'Confira o código na sua TV: '+formatCode(info.code)+'. Depois toque em Enviar para a TV.');
    }else{
     setSyncStatus(statusEl,'QR code lido!',true,'TV identificada. Escolha as listas e toque em Enviar para a TV.');
    }
   }).catch(function(){
    setSyncStatus(statusEl,'QR code lido!',true,'TV identificada. Escolha as listas e toque em Enviar para a TV.');
   });
  }
  else if(initT.code)codeInput.value=initT.code;
  else codeInput.value=String(initialCode).replace(/\D/g,'').slice(0,6);
 }

 var scanner=createQrScanner({
  camBox:camBox,video:video,statusEl:statusEl,
  parse:function(raw){var f=extractTarget(raw);return f&&(f.id||f.code)?f:null;},
  onMatch:function(found){
   if(found.id)scannedId=found.id;
   if(found.code)codeInput.value=found.code;
   setSyncStatus(statusEl,'QR code lido!',true,'Confira as listas e toque em Enviar para a TV.');
  }
 });
 function stopCamera(){scanner.stop();}
 function stopResultPoll(){if(resultTimer){clearInterval(resultTimer);resultTimer=null;}}
 var unbind=bindDialogKeys(modal,dialog,close);
 function close(){unbind();stopCamera();stopResultPoll();modal.remove();restoreFocus(prevFocus);}
 closeBtn.onclick=close;

 loadLocalSources().then(function(list){
  allSources=list.filter(function(s){return s&&(s.url||s.server);});
  if(!allSources.length){
   listEl.innerHTML='<p>Nenhuma lista salva neste celular ainda. Adicione uma lista em Minhas listas primeiro.</p>';
   sendBtn.disabled=true;
   return;
  }
  listEl.innerHTML=allSources.map(function(s,idx){
   var label=(s.name||'Lista '+(idx+1))+' ('+sourceTypeLabel(s.type)+')';
   return '<label class="tv-sync-item"><input type="checkbox" checked data-src-idx="'+idx+'"/><span>'+label.replace(/</g,'&lt;')+'</span></label>';
  }).join('')+(allSources.some(hasCredentials)?'<p class="tv-sync-cred-note" data-cred-warn style="font-size:13px;color:var(--accent-hi,#7EA1FF);margin:6px 0 0;">Atenção: usuário e senha das listas selecionadas serão enviados para esta TV.</p>':'');
 });

 scanBtn.onclick=function(){return scanner.toggle();};

 var sending=false;
 sendBtn.onclick=async function(){
  if(sending)return;
  var code=String(codeInput.value||'').replace(/\D/g,'');
  var target=code.length===6?{id:'',code:code}:scannedId?{id:scannedId,code:''}:null;
  if(!target){setSyncStatus(statusEl,'Digite os 6 dígitos exibidos na TV ou escaneie o QR code.');codeInput.focus();return;}
  var picked=[];
  listEl.querySelectorAll('input[type=checkbox]:checked').forEach(function(cb){
   var s=allSources[Number(cb.getAttribute('data-src-idx'))];
   if(!s)return;
   var clean={name:s.name||'Minha lista',type:s.type||'m3u'};
   if(s.url)clean.url=s.url;
   if(s.server){clean.server=s.server;clean.username=s.username||'';clean.password=s.password||'';}
   picked.push(clean);
  });
  if(!picked.length){setSyncStatus(statusEl,'Selecione pelo menos uma lista para enviar.');return;}
  function showSentSuccess(){
   setSyncStatus(statusEl,'Listas enviadas para a TV!',true,'A TV vai importar agora.');
   if(root.LangaRemote&&typeof root.LangaRemote.openPhoneRemote==='function'&&!dialog.querySelector('[data-ask-remote]')){
    var ask=document.createElement('div');
    ask.setAttribute('data-ask-remote','1');
    ask.style.marginTop='12px';
    ask.innerHTML='<p style="margin:0 0 8px;">Quer controlar esta TV pelo celular?</p><button type="button" class="button secondary" data-open-remote>Abrir controle</button>';
    ask.querySelector('[data-open-remote]').onclick=function(){close();root.LangaRemote.openPhoneRemote();};
    statusEl.parentNode.insertBefore(ask,statusEl.nextSibling);
   }
  }
  stopResultPoll();
  sending=true;
  sendBtn.disabled=true;
  setSyncStatus(statusEl,'Enviando para a TV…');
  try{
   var res=await pushSources(target,picked);
   if(res&&res.status==='review'&&res.ticket){
    var resultId=String(res.id||target.id||'');
    setSyncStatus(statusEl,'Aguardando a TV aceitar…');
    if(resultId){
     resultTimer=setInterval(async function(){
      try{
       var r=await pollResult(resultId,res.ticket);
       if(!r||r.status==='pending')return;
       stopResultPoll();
       if(r.status==='accepted')showSentSuccess();
       else if(r.status==='declined')setSyncStatus(statusEl,'A TV recusou o recebimento das listas.');
       else setSyncStatus(statusEl,'A sessão expirou. Gere um novo código na TV.');
      }catch(e){}
     },2000);
    }
   }else{
    showSentSuccess();
   }
  }catch(e){
   setSyncStatus(statusEl,e.message||'Não foi possível enviar agora.');
  }finally{sending=false;sendBtn.disabled=false;}
 };
 codeInput.focus();
 return {close:close};
}

function checkUrlSync(){
 var href=root.location&&root.location.href||'';
 var sid=/[?&#]s=([a-z2-7]{12})(?:[&#]|$)/i.exec(href);
 var sc=/[?&#]sync=(\d{6})(?:[&#]|$)/.exec(href);
 var target=sid?{id:sid[1].toLowerCase(),code:''}:sc?{id:'',code:sc[1]}:null;
 if(target){
  cleanUrlParams(['s','sync']);
  setTimeout(function(){openMobileSend(target);},400);
 }
}
if(root.document&&root.document.readyState==='loading')root.document.addEventListener('DOMContentLoaded',checkUrlSync);
else checkUrlSync();

root.LangaSync={
 createTvController:createTvController,
 openTvModal:openTvModal,
 openMobileSend:openMobileSend,
 openSendModal:openMobileSend,
 pushSources:pushSources,
 loadLocalSources:loadLocalSources,
 sourceTypeLabel:sourceTypeLabel,
 formatCode:formatCode,
 extractCode:extractCode,
 extractHost:extractHost,
 hasCredentials:hasCredentials,
 confirmReceiveLists:confirmReceiveLists,
 renderQrSvg:renderQrSvg,
 createQrScanner:createQrScanner,
 setSyncStatus:setSyncStatus
};
})(typeof window==='undefined'?this:window);
