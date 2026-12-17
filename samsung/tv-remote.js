(function(root){
'use strict';
var DEFAULT_API=root.LANGA_SYNC_API||'https://langatv.guilhermelanga11.workers.dev';
var KEY_MAP={
 up:{key:'ArrowUp',keyCode:38},
 down:{key:'ArrowDown',keyCode:40},
 left:{key:'ArrowLeft',keyCode:37},
 right:{key:'ArrowRight',keyCode:39},
 ok:{key:'Enter',keyCode:13},
 enter:{key:'Enter',keyCode:13},
 back:{key:'Escape',keyCode:27},
 home:{key:'Home',keyCode:36},
 play:{key:'MediaPlayPause',keyCode:179},
 rev:{key:'MediaRewind',keyCode:227},
 fwd:{key:'MediaFastForward',keyCode:228},
 replay:{key:'MediaTrackPrevious',keyCode:177},
 info:{key:'Info',keyCode:457},
 backspace:{key:'Backspace',keyCode:8},
 search:{key:'F2',keyCode:113}
};
var ECP_MAP={
 up:'Up',down:'Down',left:'Left',right:'Right',ok:'Select',back:'Back',
 home:'Home',play:'Play',rev:'Rev',fwd:'Fwd',replay:'InstantReplay',
 info:'Info',backspace:'Backspace',search:'Search',enter:'Enter'
};

function apiBase(){return String(root.LANGA_SYNC_API||DEFAULT_API).replace(/\/$/,'');}
function wsBase(){return apiBase().replace(/^http/i,'ws');}
function formatCode(c){var s=String(c||'').replace(/\D/g,'').slice(0,6);return s.length===6?s.slice(0,3)+' '+s.slice(3):s;}
function vibrate(){try{if(navigator&&typeof navigator.vibrate==='function')navigator.vibrate(15);}catch(e){}}

function isTextField(el){
 if(!el||!el.tagName)return false;
 var tag=el.tagName.toUpperCase();
 if(tag==='TEXTAREA')return true;
 if(tag!=='INPUT')return false;
 var t=String(el.type||'text').toLowerCase();
 return t==='text'||t==='search'||t==='url'||t==='email'||t==='password'||t==='tel'||t==='number';
}

function activeRemoteInput(){
 if(root.langaSourceKbdRemote&&typeof root.langaSourceKbdRemote.active==='function'&&root.langaSourceKbdRemote.active())return root.langaSourceKbdRemote;
 if(root.langaTvKbdRemote&&typeof root.langaTvKbdRemote.active==='function'&&root.langaTvKbdRemote.active())return root.langaTvKbdRemote;
 if(root.langaTVSearchRemote&&typeof root.langaTVSearchRemote.active==='function'&&root.langaTVSearchRemote.active())return root.langaTVSearchRemote;
 return null;
}

function injectKey(k){
 var spec=KEY_MAP[k];
 if(!spec)return false;
 var custom=activeRemoteInput();
 if(custom){
  if(k==='backspace'&&typeof custom.backspace==='function'){custom.backspace();return true;}
  if(k==='enter'&&typeof custom.submit==='function'){custom.submit();return true;}
 }
 var target=document.activeElement&&document.activeElement!==document.body?document.activeElement:window;
 if(k==='backspace'&&isTextField(document.activeElement)){
  var el=document.activeElement;
  if(el.value&&el.value.length){
   el.value=el.value.slice(0,-1);
   el.dispatchEvent(new Event('input',{bubbles:true}));
  }
 }
 var ev;
 try{
  ev=new KeyboardEvent('keydown',{key:spec.key,keyCode:spec.keyCode,which:spec.keyCode,bubbles:true,cancelable:true});
 }catch(e){
  ev=document.createEvent('Event');
  ev.initEvent('keydown',true,true);
  ev.key=spec.key;ev.keyCode=spec.keyCode;
 }
 try{Object.defineProperty(ev,'keyCode',{get:function(){return spec.keyCode;}});}catch(e){}
 target.dispatchEvent(ev);
 return true;
}

function applyText(v){
 var val=String(v||'').slice(0,256);
 var custom=activeRemoteInput();
 if(custom&&typeof custom.set==='function'){
  custom.set(val);
  return true;
 }
 var el=document.activeElement;
 if(!isTextField(el))return false;
 if(el.value!==val){
  el.value=val;
  el.dispatchEvent(new Event('input',{bubbles:true}));
  el.dispatchEvent(new Event('change',{bubbles:true}));
 }
 return true;
}

var tvState={session:null,ws:null,pingTimer:null,reconTimer:null,reconCount:0,connected:false,approved:false,badge:null,statusEl:null,codeEl:null,qrEl:null,disconnBtn:null,focusBound:false,fidSeq:0,lastFocusTarget:null,lastFocusFid:null};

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

function confirmAllowPhone(){
 return new Promise(function(resolve){
  var prevFocus=document.activeElement;
  var modal=document.getElementById('tv-remote-confirm');
  if(modal)modal.remove();
  modal=document.createElement('section');
  modal.id='tv-remote-confirm';
  modal.className='tv-sync-modal';
  modal.setAttribute('role','dialog');
  modal.setAttribute('aria-modal','true');
  modal.setAttribute('aria-label','Permitir controle pelo celular');
  var dialog=document.createElement('div');
  dialog.className='tv-sync-dialog';
  dialog.innerHTML='<h2>Permitir que um celular controle esta TV?</h2><p>Um celular pediu para usar o controle remoto e o teclado nesta TV.</p><div class="tv-sync-actions"><button type="button" class="button" data-allow-yes>Permitir</button><button type="button" class="button secondary" data-allow-no>Recusar</button></div>';
  modal.appendChild(dialog);
  document.body.appendChild(modal);
  var yesBtn=dialog.querySelector('[data-allow-yes]');
  var noBtn=dialog.querySelector('[data-allow-no]');
  var unbind=bindDialogKeys(modal,dialog,function(){finish(false);});
  function finish(ok){unbind();modal.remove();restoreFocus(prevFocus);resolve(ok);}
  yesBtn.onclick=function(){finish(true);};
  noBtn.onclick=function(){finish(false);};
  noBtn.focus();
 });
}

function isPlayerOpen(){
 if(document.body&&document.body.classList&&document.body.classList.contains('playing'))return true;
 if(document.querySelector&&document.querySelector('#playerDialog[open]'))return true;
 return false;
}

function showRemoteToast(msg){
 if(!document.body)return;
 var t=document.getElementById('tv-remote-toast');
 if(!t){
  t=document.createElement('div');
  t.id='tv-remote-toast';
  t.className='tv-remote-toast';
  t.setAttribute('role','status');
  t.setAttribute('aria-live','polite');
  t.hidden=true;
  document.body.appendChild(t);
 }
 t.textContent=String(msg||'');
 t.hidden=false;
 if(tvState.toastTimer)clearTimeout(tvState.toastTimer);
 tvState.toastTimer=setTimeout(function(){t.hidden=true;tvState.toastTimer=null;},3000);
}

function syncBadgeVisibility(){
 if(!tvState.badge)return;
 tvState.badge.hidden=!tvState.connected||isPlayerOpen();
}

function ensureBadge(){
 if(tvState.badge)return tvState.badge;
 var b=document.createElement('div');
 b.id='tv-remote-badge';
 b.className='tv-remote-badge';
 b.hidden=true;
 b.innerHTML='<span class="tv-remote-dot" aria-hidden="true"></span><span data-remote-badge-text>Celular conectado</span><button type="button" class="button secondary" data-remote-disconnect>Desconectar</button>';
 document.body.appendChild(b);
 b.querySelector('[data-remote-disconnect]').onclick=function(){stopTvSession(true);};
 tvState.badge=b;
 if(typeof MutationObserver==='function'&&document.body&&!tvState.playingObserver){
  tvState.playingObserver=new MutationObserver(syncBadgeVisibility);
  tvState.playingObserver.observe(document.body,{attributes:true,attributeFilter:['class']});
 }
 return b;
}

function setTvStatus(msg,connected){
 var prev=!!tvState.connected;
 tvState.connected=!!connected;
 if(tvState.statusEl)tvState.statusEl.textContent=msg;
 ensureBadge();
 syncBadgeVisibility();
 if(isPlayerOpen()&&prev!==tvState.connected){
  showRemoteToast(tvState.connected?'Celular conectado':'Celular desconectado');
 }
 if(tvState.disconnBtn)tvState.disconnBtn.hidden=!connected;
}

function sendFocusState(){
 if(!tvState.ws||tvState.ws.readyState!==1||!tvState.connected)return;
 var el=document.activeElement;
 var custom=activeRemoteInput();
 if(custom){
  var cFid=typeof custom.fid==='function'?String(custom.fid()):null;
  if(!cFid){
   if(tvState.lastFocusTarget!==custom){tvState.lastFocusTarget=custom;tvState.lastFocusFid='c-'+(++tvState.fidSeq);}
   cFid=tvState.lastFocusFid;
  }else{
   tvState.lastFocusTarget=custom;
   tvState.lastFocusFid=cFid;
  }
  var cSecure=!!(typeof custom.secure==='function'&&custom.secure());
  var cLabel=(typeof custom.label==='function'&&custom.label())||'Texto';
  var cVal=cSecure?'':String((typeof custom.value==='function'&&custom.value())||'').slice(0,256);
  try{tvState.ws.send(JSON.stringify({t:'focus',text:true,value:cVal,label:cLabel,secure:cSecure,fid:cFid}));}catch(e){}
  return;
 }
 if(isTextField(el)){
  if(tvState.lastFocusTarget!==el){tvState.lastFocusTarget=el;tvState.lastFocusFid='el-'+(++tvState.fidSeq);}
  var secure=String(el.type||'').toLowerCase()==='password';
  var label=el.getAttribute('aria-label')||el.placeholder||'Texto';
  try{tvState.ws.send(JSON.stringify({t:'focus',text:true,value:secure?'':String(el.value||'').slice(0,256),label:label,secure:secure,fid:tvState.lastFocusFid}));}catch(e){}
 }else{
  tvState.lastFocusTarget=null;
  tvState.lastFocusFid=null;
  try{tvState.ws.send(JSON.stringify({t:'focus',text:false}));}catch(e){}
 }
}

function bindTvFocus(){
 if(tvState.focusBound)return;
 tvState.focusBound=true;
 document.addEventListener('focusin',function(){sendFocusState();},true);
 document.addEventListener('focusout',function(){setTimeout(sendFocusState,80);},true);
}

function stopTvSession(notify){
 if(tvState.pingTimer){clearInterval(tvState.pingTimer);tvState.pingTimer=null;}
 if(tvState.reconTimer){clearTimeout(tvState.reconTimer);tvState.reconTimer=null;}
 var sess=tvState.session;
 tvState.session=null;
 tvState.approved=false;
 tvState.reconCount=0;
 if(tvState.ws){
  try{if(notify&&tvState.ws.readyState===1)tvState.ws.send(JSON.stringify({t:'bye'}));}catch(e){}
  try{tvState.ws.close();}catch(e){}
  tvState.ws=null;
 }
 if(notify&&sess&&sess.id&&sess.token){
  try{fetch(apiBase()+'/api/remote/session?id='+encodeURIComponent(sess.id),{method:'DELETE',headers:{'Authorization':'Bearer '+sess.token}}).catch(function(){});}catch(e){}
 }
 setTvStatus('Desconectado.',false);
}

function connectTvWs(){
 if(!tvState.session)return;
 var url=wsBase()+'/api/remote/ws?id='+encodeURIComponent(tvState.session.id);
 var ws=new WebSocket(url);
 tvState.ws=ws;
 ws.onopen=function(){
  tvState.reconCount=0;
  try{ws.send(JSON.stringify({t:'auth',token:tvState.session.token}));}catch(e){}
  if(tvState.pingTimer)clearInterval(tvState.pingTimer);
  tvState.pingTimer=setInterval(function(){if(ws.readyState===1)try{ws.send('{"t":"ping"}');}catch(e){}},30000);
 };
 ws.onmessage=function(ev){
  var msg;
  try{msg=JSON.parse(ev.data);}catch(e){return;}
  if(!msg||!msg.t)return;
  function handleRequest(){
   confirmAllowPhone().then(function(ok){
    var s=tvState.session;
    if(!ok){
     try{if(ws.readyState===1)ws.send(JSON.stringify({t:'deny'}));}catch(e){}
     if(s&&s.id&&s.token){
      try{fetch(apiBase()+'/api/remote/decide?id='+encodeURIComponent(s.id)+'&allow=0',{method:'POST',headers:{'Authorization':'Bearer '+s.token,'Content-Type':'application/json'},body:'{"allow":false}'}).catch(function(){});}catch(e){}
     }
     stopTvSession(false);
     setTvStatus('Conexão recusada nesta TV.',false);
     return;
    }
    tvState.approved=true;
    try{if(ws.readyState===1)ws.send(JSON.stringify({t:'allow'}));}catch(e){}
    if(s&&s.id&&s.token&&ws.readyState!==1){
     try{fetch(apiBase()+'/api/remote/decide?id='+encodeURIComponent(s.id)+'&allow=1',{method:'POST',headers:{'Authorization':'Bearer '+s.token,'Content-Type':'application/json'},body:'{"allow":true}'}).catch(function(){});}catch(e){}
    }
    setTvStatus('Celular conectado',true);
    sendFocusState();
   });
  }
  if(msg.t==='hello'){
   if(msg.phone&&msg.approved){tvState.approved=true;setTvStatus('Celular conectado',true);sendFocusState();}
   else if(msg.phone&&!msg.approved){handleRequest();}
   else setTvStatus('Digite o código no celular (válido por 10 min).',false);
  }else if(msg.t==='request'||msg.t==='pair_request'){
   handleRequest();
  }else if(msg.t==='connected'){
   if(tvState.approved){setTvStatus('Celular conectado',true);sendFocusState();}
   else handleRequest();
  }else if(msg.t==='disconnected'){
   tvState.approved=false;
   setTvStatus('Celular desconectado.',false);
  }else if(msg.t==='key'&&tvState.approved){
   injectKey(msg.k);
  }else if(msg.t==='text'&&tvState.approved){
   applyText(msg.v);
  }
 };
 ws.onclose=function(){
  if(tvState.pingTimer){clearInterval(tvState.pingTimer);tvState.pingTimer=null;}
  if(!tvState.session)return;
  if(tvState.reconCount<3){
   tvState.reconCount++;
   setTvStatus('Conexão caiu. Reconectando… ('+tvState.reconCount+'/3)',false);
   tvState.reconTimer=setTimeout(connectTvWs,1500*tvState.reconCount);
  }else{
   setTvStatus('Conexão perdida. Gere um novo código.',false);
  }
 };
}

async function startTvSession(){
 stopTvSession(true);
 bindTvFocus();
 setTvStatus('Gerando código…',false);
 if(tvState.codeEl)tvState.codeEl.textContent='--- ---';
 if(tvState.qrEl)tvState.qrEl.innerHTML='';
 try{
  var res=await fetch(apiBase()+'/api/remote/session',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});
  var data=await res.json().catch(function(){return {};});
  if(!res.ok||!data.id||!data.code)throw new Error(data.message||'Não foi possível gerar o código.');
  tvState.session={id:String(data.id),code:String(data.code),token:String(data.token||'')};
  if(tvState.codeEl)tvState.codeEl.textContent=formatCode(tvState.session.code);
  if(tvState.qrEl&&root.LangaSync&&typeof root.LangaSync.renderQrSvg==='function'){
   var siteUrl=(root.LANGA_SITE_URL||'https://langatv.guilhermelanga11.workers.dev/sync').replace(/\/sync$/,'');
   tvState.qrEl.innerHTML=root.LangaSync.renderQrSvg(siteUrl+'/?remote='+encodeURIComponent(tvState.session.code));
  }
  setTvStatus('Digite o código no celular (válido por 10 min).',false);
  connectTvWs();
 }catch(e){
  setTvStatus(e.message||'Sem conexão com o servidor.',false);
 }
}

function openTvModal(){
 var prevFocus=document.activeElement;
 var modal=document.getElementById('tv-remote-modal');
 if(modal)modal.remove();
 modal=document.createElement('section');
 modal.id='tv-remote-modal';
 modal.className='tv-sync-modal';
 modal.setAttribute('role','dialog');
 modal.setAttribute('aria-modal','true');
 modal.setAttribute('aria-label','Controle pelo celular');
 var dialog=document.createElement('div');
 dialog.className='tv-sync-dialog';
 dialog.innerHTML='<div class="tv-sync-card" style="margin-top:0;"><div class="tv-sync-info"><h2>Controle pelo celular</h2><p>No celular, abra Mais &gt; Controle e escaneie o QR code ou digite este código.</p><div class="tv-sync-code" data-remote-code>--- ---</div><div class="tv-sync-status" role="status" data-remote-status></div><div class="tv-sync-actions"><button type="button" class="button secondary" data-remote-renew>Novo código</button><button type="button" class="button secondary" data-remote-stop hidden>Desconectar</button></div></div><div class="tv-sync-qr" data-remote-qr aria-label="QR code do controle"></div></div><div class="tv-sync-actions"><button type="button" class="button" data-remote-close>Fechar</button></div>';
 modal.appendChild(dialog);
 document.body.appendChild(modal);
 tvState.codeEl=dialog.querySelector('[data-remote-code]');
 tvState.statusEl=dialog.querySelector('[data-remote-status]');
 tvState.qrEl=dialog.querySelector('[data-remote-qr]');
 tvState.disconnBtn=dialog.querySelector('[data-remote-stop]');
 dialog.querySelector('[data-remote-renew]').onclick=function(){startTvSession();};
 tvState.disconnBtn.onclick=function(){stopTvSession(true);};
 var closeBtn=dialog.querySelector('[data-remote-close]');
 var unbind=bindDialogKeys(modal,dialog,close);
 function close(){unbind();modal.remove();restoreFocus(prevFocus);}
 closeBtn.onclick=close;
 if(tvState.session&&tvState.connected){
  tvState.codeEl.textContent=formatCode(tvState.session.code);
  setTvStatus('Celular conectado',true);
 }else{
  startTvSession();
 }
 closeBtn.focus();
 return {close:close};
}

function askAfterSync(){
 var prevFocus=document.activeElement;
 var modal=document.getElementById('tv-remote-ask');
 if(modal)modal.remove();
 modal=document.createElement('section');
 modal.id='tv-remote-ask';
 modal.className='tv-sync-modal';
 modal.setAttribute('role','dialog');
 modal.setAttribute('aria-modal','true');
 modal.setAttribute('aria-label','Controle pelo celular');
 var dialog=document.createElement('div');
 dialog.className='tv-sync-dialog';
 dialog.innerHTML='<h2>Quer controlar esta TV pelo celular?</h2><p>Use o celular como controle remoto e teclado para digitar buscas mais rápido.</p><div class="tv-sync-actions"><button type="button" class="button" data-ask-yes>Sim, ativar controle</button><button type="button" class="button secondary" data-ask-no>Agora não</button></div>';
 modal.appendChild(dialog);
 document.body.appendChild(modal);
 var yesBtn=dialog.querySelector('[data-ask-yes]');
 var noBtn=dialog.querySelector('[data-ask-no]');
 var unbind=bindDialogKeys(modal,dialog,function(){unbind();modal.remove();restoreFocus(prevFocus);});
 yesBtn.onclick=function(){unbind();modal.remove();openTvModal();};
 noBtn.onclick=function(){unbind();modal.remove();restoreFocus(prevFocus);};
 yesBtn.focus();
 return {close:function(){modal.remove();}};
}

function isPrivateIpv4(ip){
 var m=/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(String(ip||'').trim());
 if(!m)return false;
 var a=Number(m[1]),b=Number(m[2]),c=Number(m[3]),d=Number(m[4]);
 if(a>255||b>255||c>255||d>255)return false;
 if(a===10)return true;
 if(a===172&&b>=16&&b<=31)return true;
 if(a===192&&b===168)return true;
 return false;
}

function sameSlash24(ipA,ipB){
 if(!isPrivateIpv4(ipA)||!isPrivateIpv4(ipB))return false;
 var a=String(ipA).split('.'),b=String(ipB).split('.');
 return a[0]===b[0]&&a[1]===b[1]&&a[2]===b[2];
}

async function verifyRokuEcp(lanIp,expectedSerial,expectedName){
 if(!root.LANGA_ANDROID_PHONE||!isPrivateIpv4(lanIp))return false;
 if(root.LANGA_LOCAL_IP&&!sameSlash24(lanIp,root.LANGA_LOCAL_IP))return false;
 var ctrl=typeof AbortController==='function'?new AbortController():null;
 var t=ctrl?setTimeout(function(){ctrl.abort();},800):null;
 try{
  var res=await fetch('http://'+lanIp+':8060/query/device-info',{method:'GET',signal:ctrl?ctrl.signal:undefined});
  if(t)clearTimeout(t);
  if(!res.ok)return false;
  var xml=await res.text();
  if(!xml||xml.indexOf('<device-info')===-1)return false;
  var serialM=/<serial-number>([^<]+)<\/serial-number>/i.exec(xml);
  var nameM=/<(?:user-device-name|friendly-device-name)>([^<]+)<\/(?:user-device-name|friendly-device-name)>/i.exec(xml);
  if(expectedSerial&&(!serialM||serialM[1].trim()!==String(expectedSerial).trim()))return false;
  if(expectedName&&(!nameM||nameM[1].trim()!==String(expectedName).trim()))return false;
  if(!expectedSerial&&!expectedName&&!serialM)return false;
  return true;
 }catch(e){
  if(t)clearTimeout(t);
  return false;
 }
}

async function tryEcp(lanIp,path){
 if(!lanIp||!root.LANGA_ANDROID_PHONE)return false;
 var ctrl=typeof AbortController==='function'?new AbortController():null;
 var t=ctrl?setTimeout(function(){ctrl.abort();},800):null;
 try{
  var res=await fetch('http://'+lanIp+':8060'+path,{method:'POST',signal:ctrl?ctrl.signal:undefined});
  if(t)clearTimeout(t);
  return res.ok;
 }catch(e){
  if(t)clearTimeout(t);
  return false;
 }
}

function parseOrigin(url){
 var s=String(url||'').trim();
 if(!s)return '';
 if(typeof URL==='function'){
  try{return new URL(s).origin;}catch(e){return '';}
 }
 var m=/^(https?:\/\/[^\/?#]+)/i.exec(s);
 return m?m[1].toLowerCase():'';
}

function allowedRemoteOrigins(){
 var origins=[];
 var baseOrig=parseOrigin(apiBase());
 if(baseOrig)origins.push(baseOrig);
 if(typeof location!=='undefined'&&location){
  var locOrig=location.origin;
  if(!locOrig&&location.href)locOrig=parseOrigin(location.href);
  if(locOrig&&locOrig!=='null'&&origins.indexOf(locOrig)<0)origins.push(locOrig);
 }
 return origins;
}

function extractRemoteCode(raw){
 var s=String(raw||'').trim();
 if(!s)return '';
 if(/^[\d\s-]+$/.test(s)){
  var d=s.replace(/\D/g,'');
  return d.length===6?d:'';
 }
 if(/^https?:\/\//i.test(s)){
  var orig=parseOrigin(s);
  var origins=allowedRemoteOrigins();
  if(!orig||(origins.length&&origins.indexOf(orig)<0))return '';
  var m=/[?&#]remote=(\d{6})(?:[&#]|$)/i.exec(s);
  return m?m[1]:'';
 }
 return '';
}

function openPhoneRemote(initialCode,autoConnect){
 var prevFocus=document.activeElement;
 var modal=document.getElementById('phone-remote-modal');
 if(modal)modal.remove();
 modal=document.createElement('section');
 modal.id='phone-remote-modal';
 modal.className='tv-sync-modal';
 modal.setAttribute('role','dialog');
 modal.setAttribute('aria-modal','true');
 modal.setAttribute('aria-label','Controle da TV');
 var dialog=document.createElement('div');
 dialog.className='tv-sync-dialog';
 dialog.innerHTML='<h2>Controle da TV</h2><div data-pair-view><p>Escaneie o QR code da TV ou digite o código de 6 dígitos.</p><div class="tv-sync-actions"><button type="button" class="button secondary" data-scan-btn>Escanear QR pela câmera</button></div><div class="tv-sync-camera" data-cam-box hidden><video playsinline muted></video></div><input class="tv-sync-input" type="text" inputmode="numeric" maxlength="6" placeholder="000000" data-pair-input/><div class="tv-sync-status" role="status" data-pair-status></div><div class="tv-sync-actions"><button type="button" class="button" data-pair-btn>Conectar</button><button type="button" class="button secondary" data-close-btn>Fechar</button></div></div><div data-pad-view hidden><div class="tv-sync-status" role="status" data-pad-status>Conectado à TV</div><div class="tv-remote-kbd" data-kbd-box hidden><label id="phone-remote-kbd-label" for="phone-remote-kbd-input" data-kbd-label>Digitar na TV</label><div class="tv-remote-kbd-row"><input id="phone-remote-kbd-input" type="text" maxlength="256" placeholder="Toque para digitar" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="go" aria-labelledby="phone-remote-kbd-label" data-kbd-input/><button type="button" class="button" data-kbd-enter>OK</button></div></div><div class="tv-remote-pad"><div class="tv-remote-dpad"><span></span><button type="button" class="tv-remote-btn" data-k="up" aria-label="Cima">▲</button><span></span><button type="button" class="tv-remote-btn" data-k="left" aria-label="Esquerda">◀</button><button type="button" class="tv-remote-btn ok" data-k="ok" aria-label="OK">OK</button><button type="button" class="tv-remote-btn" data-k="right" aria-label="Direita">▶</button><span></span><button type="button" class="tv-remote-btn" data-k="down" aria-label="Baixo">▼</button><span></span></div><div class="tv-remote-row"><button type="button" data-k="back">Voltar</button><button type="button" data-k="home">Início</button><button type="button" data-k="play">Play / Pausa</button></div><div class="tv-remote-row"><button type="button" data-k="rev">« 10s</button><button type="button" data-k="fwd">10s »</button><button type="button" class="secondary" data-disc-btn>Desconectar</button></div></div></div>';
 modal.appendChild(dialog);
 document.body.appendChild(modal);

 var pairView=dialog.querySelector('[data-pair-view]');
 var padView=dialog.querySelector('[data-pad-view]');
 var pairInput=dialog.querySelector('[data-pair-input]');
 var pairStatus=dialog.querySelector('[data-pair-status]');
 var pairBtn=dialog.querySelector('[data-pair-btn]');
 var scanBtn=dialog.querySelector('[data-scan-btn]');
 var camBox=dialog.querySelector('[data-cam-box]');
 var camVideo=camBox?camBox.querySelector('video'):null;
 var padStatus=dialog.querySelector('[data-pad-status]');
 var kbdBox=dialog.querySelector('[data-kbd-box]');
 var kbdLabel=dialog.querySelector('[data-kbd-label]');
 var kbdInput=dialog.querySelector('[data-kbd-input]');
 var kbdEnter=dialog.querySelector('[data-kbd-enter]');
 var discBtn=dialog.querySelector('[data-disc-btn]');
 var closeBtn=dialog.querySelector('[data-close-btn]');

 if(initialCode)pairInput.value=String(initialCode).replace(/\D/g,'').slice(0,6);

 var session=null,ws=null,pingTimer=null,reconTimer=null,reconCount=0,useEcp=false,closed=false,currentFid=null,lastSentVal=null,lastSentAt=0;
 var scanner=root.LangaSync&&typeof root.LangaSync.createQrScanner==='function'?root.LangaSync.createQrScanner({
  camBox:camBox,video:camVideo,statusEl:pairStatus,
  parse:function(raw){return extractRemoteCode(raw)||null;},
  onMatch:function(code){
   pairInput.value=code;
   if(root.LangaSync&&typeof root.LangaSync.setSyncStatus==='function')root.LangaSync.setSyncStatus(pairStatus,'QR code lido!',true,'Conectando à TV…');
   else pairStatus.textContent='QR code lido! Conectando à TV…';
   if(typeof pairBtn.onclick==='function')pairBtn.onclick();
  }
 }):null;

 function stopCamera(){if(scanner)scanner.stop();}
 function onPageHide(){stopCamera();}
 window.addEventListener('pagehide',onPageHide);

 function cleanup(notify){
  closed=true;
  stopCamera();
  window.removeEventListener('pagehide',onPageHide);
  if(pingTimer){clearInterval(pingTimer);pingTimer=null;}
  if(reconTimer){clearTimeout(reconTimer);reconTimer=null;}
  if(ws){try{ws.close();}catch(e){}ws=null;}
  if(notify&&session&&session.id&&session.token){
   try{fetch(apiBase()+'/api/remote/session?id='+encodeURIComponent(session.id),{method:'DELETE',headers:{'Authorization':'Bearer '+session.token}}).catch(function(){});}catch(e){}
  }
  session=null;
 }

 var unbind=bindDialogKeys(modal,dialog,close);
 function close(){unbind();cleanup(true);modal.remove();restoreFocus(prevFocus);}
 closeBtn.onclick=close;
 discBtn.onclick=close;
 if(scanBtn)scanBtn.onclick=function(){
  if(scanner)return scanner.toggle();
  pairStatus.textContent='Câmera indisponível neste navegador. Digite o código de 6 dígitos.';
 };

 async function sendKey(k){
  vibrate();
  if(useEcp&&session&&session.lanIp&&ECP_MAP[k]){
   var ok=await tryEcp(session.lanIp,'/keypress/'+ECP_MAP[k]);
   if(ok)return;
   useEcp=false;
  }
  if(ws&&ws.readyState===1){
   try{ws.send(JSON.stringify({t:'key',k:k}));return;}catch(e){}
  }
  if(session&&session.id&&session.token){
   fetch(apiBase()+'/api/remote/send?id='+encodeURIComponent(session.id),{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+session.token},body:JSON.stringify({t:'key',k:k})}).catch(function(){});
  }
 }

 function sendText(val){
  var v=String(val||'').slice(0,256);
  lastSentVal=v;
  lastSentAt=Date.now();
  if(ws&&ws.readyState===1){
   try{ws.send(JSON.stringify({t:'text',v:v}));return;}catch(e){}
  }
  if(session&&session.id&&session.token){
   fetch(apiBase()+'/api/remote/send?id='+encodeURIComponent(session.id),{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+session.token},body:JSON.stringify({t:'text',v:v})}).catch(function(){});
  }
 }

 function connectPhoneWs(){
  if(!session||closed)return;
  var url=wsBase()+'/api/remote/ws?id='+encodeURIComponent(session.id);
  ws=new WebSocket(url);
  ws.onopen=function(){
   reconCount=0;
   try{ws.send(JSON.stringify({t:'auth',token:session.token}));}catch(e){}
   padStatus.textContent=session&&session.approved?'Conectado à TV':'Aguardando a TV permitir…';
   if(pingTimer)clearInterval(pingTimer);
   pingTimer=setInterval(function(){if(ws&&ws.readyState===1)try{ws.send('{"t":"ping"}');}catch(e){}},30000);
  };
  ws.onmessage=function(ev){
   var msg;
   try{msg=JSON.parse(ev.data);}catch(e){return;}
   if(!msg||!msg.t)return;
   if(msg.t==='hello'){
    if(session)session.approved=!!msg.approved;
    padStatus.textContent=msg.approved?'Conectado à TV':'Aguardando a TV permitir…';
   }else if(msg.t==='approved'){
    if(session){
     session.approved=true;
     if(msg.lanIp)session.lanIp=msg.lanIp;
     if(session.lanIp&&root.LANGA_ANDROID_PHONE){
      verifyRokuEcp(session.lanIp,msg.deviceSerial||session.deviceSerial,msg.deviceName||session.deviceName).then(function(ok){useEcp=!!ok;});
     }
    }
    padStatus.textContent='Conectado à TV';
   }else if(msg.t==='error'){
    if(msg.error==='not_approved')padStatus.textContent='Aguardando a TV permitir…';
   }else if(msg.t==='focus'){
    if(msg.text){
     var nextFid=msg.fid!=null?String(msg.fid):null;
     var wasHidden=kbdBox.hidden;
     var prevType=kbdInput.type;
     var prevLabel=kbdLabel.textContent;
     var nextType=msg.secure?'password':'text';
     var nextLabel=msg.label||'Digitar na TV';
     var fieldChanged=nextFid!==null?(wasHidden||nextFid!==currentFid):(wasHidden||!!msg.secure||prevType!==nextType||prevLabel!==nextLabel);
     var shouldFocus=wasHidden||(nextFid!==null?nextFid!==currentFid:(prevType!==nextType||prevLabel!==nextLabel));
     kbdBox.hidden=false;
     kbdLabel.textContent=nextLabel;
     kbdInput.type=nextType;
     kbdInput.autocomplete=msg.secure?'new-password':'off';
     kbdInput.placeholder='Toque para digitar';
     if(fieldChanged){
      currentFid=nextFid;
      lastSentVal=null;
      lastSentAt=0;
      kbdInput.value=msg.secure?'':String(msg.value||'');
      if(shouldFocus){try{kbdInput.focus();}catch(e){}}
     }else if(!msg.secure){
      var incoming=String(msg.value||'');
      if(Date.now()-lastSentAt>=1000&&incoming!==kbdInput.value&&incoming!==lastSentVal){
       kbdInput.value=incoming;
       lastSentVal=incoming;
      }
     }
    }else{
     kbdBox.hidden=true;
     currentFid=null;
     lastSentVal=null;
     lastSentAt=0;
    }
   }else if(msg.t==='disconnected'){
    if(msg.reason==='denied'){
     if(pingTimer){clearInterval(pingTimer);pingTimer=null;}
     if(reconTimer){clearTimeout(reconTimer);reconTimer=null;}
     session=null;useEcp=false;
     try{ws.close();}catch(e){}
     ws=null;
     kbdBox.hidden=true;
     padView.hidden=true;
     pairView.hidden=false;
     pairStatus.textContent='A TV recusou.';
     pairInput.focus();
     return;
    }
    padStatus.textContent=msg.reason==='replaced'?'Outro celular assumiu o controle.':'A TV encerrou a conexão.';
   }
  };
  ws.onclose=function(ev){
   if(pingTimer){clearInterval(pingTimer);pingTimer=null;}
   if(closed||!session)return;
   if(ev&&ev.code===4001){padStatus.textContent='Outro celular assumiu o controle.';return;}
   if(ev&&ev.code===4003){padStatus.textContent='Sessão inválida ou expirada.';return;}
   if(reconCount<3){
    reconCount++;
    padStatus.textContent='Conexão caiu. Reconectando… ('+reconCount+'/3)';
    reconTimer=setTimeout(connectPhoneWs,1500*reconCount);
   }else{
    padStatus.textContent='Conexão perdida com a TV.';
   }
  };
 }

 pairBtn.onclick=async function(){
  stopCamera();
  var code=String(pairInput.value||'').replace(/\D/g,'');
  if(code.length!==6){pairStatus.textContent='Digite os 6 dígitos exibidos na TV.';pairInput.focus();return;}
  pairBtn.disabled=true;
  pairStatus.textContent='Conectando…';
  try{
   var res=await fetch(apiBase()+'/api/remote/pair',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({code:code})});
   var data=await res.json().catch(function(){return {};});
   if(!res.ok||!data.id||!data.token)throw new Error(data.message||'Código inválido ou expirado.');
   session={id:String(data.id),token:String(data.token),lanIp:null,approved:data.status==='approved',deviceSerial:data.deviceSerial||data.serial||'',deviceName:data.deviceName||''};
   useEcp=false;
   pairView.hidden=true;
   padView.hidden=false;
   padStatus.textContent=session.approved?'Conectado à TV':'Aguardando a TV permitir…';
   connectPhoneWs();
  }catch(e){
   pairStatus.textContent=e.message||'Não foi possível conectar.';
  }finally{pairBtn.disabled=false;}
 };

 dialog.querySelectorAll('[data-k]').forEach(function(btn){
  btn.onclick=function(){sendKey(btn.getAttribute('data-k'));};
 });
 kbdInput.oninput=function(){sendText(kbdInput.value);};
 kbdInput.onkeydown=function(e){
  if(e.key==='Enter'){e.preventDefault();sendKey('enter');}
  else if(e.key==='Backspace'&&!kbdInput.value){sendKey('backspace');}
 };
 kbdEnter.onclick=function(){sendKey('enter');};
 pairInput.focus();
 if(autoConnect&&pairInput.value.length===6&&typeof pairBtn.onclick==='function')pairBtn.onclick();
 return {close:close};
}

function mountTvNavButton(){
 if(!root.document||!document.body||!document.body.classList.contains('shell-tv'))return;
 var nav=document.getElementById('nav');
 if(!nav||nav.querySelector('[data-section="remote"]'))return;
 var btn=document.createElement('button');
 btn.type='button';
 btn.setAttribute('data-section','remote');
 var ic=typeof root.langaNavIcon==='function'?root.langaNavIcon('remote',true):'';
 btn.innerHTML=ic+'<span>Controle</span>';
 btn.onclick=function(){openTvModal();};
 nav.appendChild(btn);
}

function checkUrlRemote(){
 try{
  var href=root.location&&root.location.href||'';
  var m=/[?&#]remote=(\d{6})(?:[&#]|$)/.exec(href);
  if(m){
   if(root.history&&typeof root.history.replaceState==='function'){
    var u=new URL(href);
    u.searchParams.delete('remote');
    root.history.replaceState(null,'',u.pathname+(u.search?u.search:'')+(u.hash||''));
   }
   setTimeout(function(){openPhoneRemote(m[1],true);},400);
  }
 }catch(e){}
}

if(root.document){
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',function(){setTimeout(mountTvNavButton,150);checkUrlRemote();});
 else{setTimeout(mountTvNavButton,150);checkUrlRemote();}
}

root.LangaRemote={
 openTvModal:openTvModal,
 askAfterSync:askAfterSync,
 confirmAllowPhone:confirmAllowPhone,
 openPhoneRemote:openPhoneRemote,
 stopTvSession:stopTvSession,
 injectKey:injectKey,
 applyText:applyText,
 isPrivateIpv4:isPrivateIpv4,
 sameSlash24:sameSlash24,
 verifyRokuEcp:verifyRokuEcp,
 mountTvNavButton:mountTvNavButton,
 extractRemoteCode:extractRemoteCode,
 syncFocus:sendFocusState
};
})(typeof window==='undefined'?this:window);
