(function(root){'use strict';
function fullscreenControl(doc,surface,video,button){
 function current(){return doc.fullscreenElement||doc.webkitFullscreenElement||doc.msFullscreenElement||video.webkitDisplayingFullscreen;}
 function label(){if(!button)return;button.setAttribute('aria-pressed',current()?'true':'false');button.setAttribute('aria-label',current()?'Sair da tela cheia':'Tela cheia');}
 function exit(){var fn=doc.exitFullscreen||doc.webkitExitFullscreen||doc.msExitFullscreen;try{if(video.webkitDisplayingFullscreen&&video.webkitExitFullscreen)video.webkitExitFullscreen();else if(current()&&fn)return Promise.resolve(fn.call(doc)).catch(function(){});}catch(e){}label();return Promise.resolve();}
 function nativeVideo(){if(video.webkitEnterFullscreen){try{video.webkitEnterFullscreen();label();return Promise.resolve(true);}catch(e){}}if(video.requestFullscreen){try{return Promise.resolve(video.requestFullscreen()).then(function(){label();return true;},unavailable);}catch(e){}}return Promise.resolve(unavailable());}
 function unavailable(){if(button){button.setAttribute('aria-label','Tela cheia indisponível neste navegador');button.title='Este navegador não permitiu abrir em tela cheia.';}return false;}
 function toggle(){if(current())return exit();var fn=surface.requestFullscreen||surface.webkitRequestFullscreen||surface.msRequestFullscreen;if(!fn)return nativeVideo();try{return Promise.resolve(fn.call(surface)).then(function(){label();return true;},nativeVideo);}catch(e){return nativeVideo();}}
 if(doc.addEventListener){doc.addEventListener('fullscreenchange',label);doc.addEventListener('webkitfullscreenchange',label);}if(video.addEventListener){video.addEventListener('webkitbeginfullscreen',label);video.addEventListener('webkitendfullscreen',label);}return{toggle:toggle,exit:exit,element:surface,isActive:current};
}
root.createLangaFullscreen=fullscreenControl;
root.installLangaPlayerSkin=function(options){
 var doc=options.document||document,video=options.video,playback=options.playback,controls=doc.getElementById('controls'),surface=playback;video.controls=false;
 // A dialog cannot itself request fullscreen. This surface keeps video and controls together.
 if(playback.tagName==='DIALOG'){surface=doc.createElement('div');surface.className='player-surface';var stage=playback.querySelector('.video-stage');if(stage)surface.appendChild(stage);playback.appendChild(surface);surface.appendChild(controls);}
 var top=doc.createElement('div');top.id='player-top';var close=options.closeButton||doc.getElementById('back');close.textContent='←';close.setAttribute('aria-label','Fechar player');close.classList.add('player-close');top.appendChild(close);
 var info=doc.createElement('div');info.className='player-info';var title=options.titleElement||doc.getElementById('now');if(title)info.appendChild(title);var caption=doc.createElement('small');caption.id='player-source-label';info.appendChild(caption);top.appendChild(info);if(options.favoriteButton)top.appendChild(options.favoriteButton);surface.appendChild(top);
 var actions=doc.createElement('div');actions.className='player-transport';var toggle=doc.getElementById('toggle'),previous=doc.getElementById('previous'),next=doc.getElementById('next'),source=doc.getElementById('source');
 toggle.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5h3v14H8zM13 5h3v14h-3z" fill="currentColor" stroke="none"/></svg>';toggle.className='player-toggle';toggle.setAttribute('aria-label','Pausar ou continuar');
 var skipIcon=function(forward){return '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M'+(forward?'24 7v7h-7M24 14A10 10 0 1 0 26 21':'8 7v7h7M8 14A10 10 0 1 1 6 21')+'"/><text x="16" y="22" text-anchor="middle">10</text></svg>';};
 previous.innerHTML=skipIcon(false);previous.dataset.skip='10';previous.setAttribute('aria-label','Voltar 10 segundos');next.innerHTML=skipIcon(true);next.dataset.skip='10';next.setAttribute('aria-label','Avançar 10 segundos');source.textContent='Outra fonte';source.className='player-source';[previous,toggle,next,source].forEach(function(b){actions.appendChild(b);});
 if(options.toggle)toggle.onclick=options.toggle;if(options.seek){previous.onclick=function(){options.seek(-10);};next.onclick=function(){options.seek(10);};}if(options.source)source.onclick=options.source;if(options.close)close.onclick=options.close;
 var spacer=doc.createElement('span');spacer.className='player-spacer';actions.appendChild(spacer);var fullscreen;
 if(!options.native){
  var extra=doc.createElement('div');extra.className='player-extra-controls';var mute=doc.createElement('button');mute.type='button';var speaker=function(){mute.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 4 6 8H3v8h3l5 4z"/>'+ (video.muted?'<path d="m16 9 5 6m0-6-5 6"/>':'<path d="M15 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>')+'</svg>';mute.setAttribute('aria-label',video.muted?'Ativar áudio':'Silenciar áudio');};speaker();mute.onclick=function(){video.muted=!video.muted;speaker();};extra.appendChild(mute);
  var volume=doc.createElement('input');volume.type='range';volume.min=0;volume.max=1;volume.step=.05;volume.value=video.volume;volume.className='player-volume';volume.setAttribute('aria-label','Volume');volume.oninput=function(){video.volume=Number(volume.value);video.muted=false;speaker();};extra.appendChild(volume);
  if(options.tv){
   var hint=doc.createElement('span');hint.className='tv-volume-hint';extra.appendChild(hint);
   function volumeHint(){hint.textContent=Math.round(volume.value*100)+'% · '+(volume.dataset.adjusting==='true'?'Use as setas · OK para sair':'OK para ajustar');}
   volume.onfocus=volumeHint;
   volume.onblur=function(){volume.dataset.adjusting='false';};
   volume.addEventListener('input',volumeHint);
   volume.addEventListener('change',volumeHint);
  }
  var full=doc.createElement('button');full.type='button';full.id='player-fullscreen';full.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 3H3v5m13-5h5v5M3 16v5h5m8 0h5v-5"/></svg>';full.setAttribute('aria-label','Tela cheia');full.setAttribute('aria-pressed','false');fullscreen=fullscreenControl(doc,surface,video,full);full.onclick=fullscreen.toggle;extra.appendChild(full);actions.appendChild(extra);root.langaPlayerFullscreen=fullscreen;
 }
 var subtitles=doc.createElement('button');subtitles.type='button';subtitles.className='player-subtitle-button';subtitles.textContent='Legendas';subtitles.setAttribute('aria-label','Selecionar legendas');subtitles.disabled=true;actions.appendChild(subtitles);
 var quality=doc.createElement('button');quality.type='button';quality.id='player-quality';quality.className='player-quality-button';quality.setAttribute('aria-label','Qualidade');quality.title='Qualidade';quality.hidden=true;actions.appendChild(quality);
 var tracksPanel=doc.createElement('section');tracksPanel.className='player-tracks-panel';tracksPanel.hidden=true;tracksPanel.setAttribute('role','dialog');tracksPanel.setAttribute('aria-label','Legendas');surface.appendChild(tracksPanel);
 var resolutions=root.langaSourceResolutions=root.langaSourceResolutions||{};
 var activeHls=null,activeUrl='';
 function fmtRes(w,h){w=Number(w||0);h=Number(h||0);return w>0&&h>0?w+'x'+h:'';}
 function levelLabel(lvl){
  var w=Number(lvl&&lvl.width||0),h=Number(lvl&&lvl.height||0);
  if(h>0&&w>0)return h+'p ('+w+'x'+h+')';
  if(h>0)return h+'p';
  if(lvl&&lvl.bitrate)return Math.round(lvl.bitrate/1000)+' kbps';
  return 'Padrão';
 }
 function currentRes(){
  if(activeHls&&Array.isArray(activeHls.levels)&&activeHls.currentLevel>=0){
   var lv=activeHls.levels[activeHls.currentLevel];
   var r=fmtRes(lv&&lv.width,lv&&lv.height);
   if(r)return r;
  }
  return fmtRes(video&&video.videoWidth,video&&video.videoHeight);
 }
 function updateResInfo(){
  var r=currentRes();
  if(r&&activeUrl)resolutions[activeUrl]=r;
  var cap=doc.getElementById('player-source-label');
  if(cap&&r){
   var base=String(cap.textContent||'').replace(/\s*·\s*\d+x\d+$/,'').trim();
   cap.textContent=base?base+' · '+r:r;
  }
 }
 function refreshQuality(){
  var levels=activeHls&&Array.isArray(activeHls.levels)?activeHls.levels:[];
  quality.hidden=levels.length<2;
  updateResInfo();
 }
 root.langaSetPlayerHls=function(hlsInstance,url){
  activeHls=hlsInstance||null;
  activeUrl=String(url||'');
  refreshQuality();
  if(activeHls&&typeof activeHls.on==='function'&&root.Hls&&root.Hls.Events){
   activeHls.on(root.Hls.Events.MANIFEST_PARSED,refreshQuality);
   activeHls.on(root.Hls.Events.LEVEL_SWITCHED,updateResInfo);
  }
 };
 video.addEventListener('loadedmetadata',updateResInfo);
 video.addEventListener('resize',updateResInfo);
 function tracks(){try{return options.getTextTracks?options.getTextTracks():Array.from(video.textTracks||[]).map(function(track,index){return{index:index,label:track.label||track.language||'Legenda '+(index+1),track:track};});}catch(e){return[];}}
 var picker=doc.createElement('button'),owner=subtitles;
 picker.id='source-picker';picker.type='button';picker.setAttribute('aria-label','Fonte');
 function icon(b,path){b.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+path+'"/></svg>';}
 icon(picker,'M3 8h13v11H3zM7 5h12v11M11 2h11v11');
 icon(close,'M20 12H4m7-7-7 7 7 7');
 source.setAttribute('aria-label','Outra fonte');icon(source,'M3 5l9 7-9 7zM12 5l9 7-9 7z');
 icon(subtitles,'M2 5h20v14H2zM5 11h5m3 0h6M5 15h9m2 0h3');
 icon(quality,'M4 6h16M4 12h16M4 18h16M9 4v4M15 10v4M11 16v4');
 actions.insertBefore(picker,source);
 if(options.favoriteButton)options.favoriteButton.setAttribute('aria-label','Favoritar');
 function closeTracks(){if(tracksPanel.hidden)return false;tracksPanel.hidden=true;if(options.ui)options.ui.ready();owner.focus();return true;}root.langaClosePlayerTracks=closeTracks;
 function refreshTracks(){subtitles.disabled=!tracks().length;subtitles.title=subtitles.disabled?'Esta fonte não oferece legendas selecionáveis.':'Selecionar legendas';}
 subtitles.onclick=function(){owner=subtitles;tracksPanel.setAttribute('aria-label','Legendas');var available=tracks();if(!available.length)return;tracksPanel.textContent='';var title=doc.createElement('h3');title.textContent='Legendas';tracksPanel.appendChild(title);function entry(label,index){var b=doc.createElement('button');b.type='button';b.textContent=label;b.onclick=function(){if(options.selectTextTrack)options.selectTextTrack(index);else Array.from(video.textTracks||[]).forEach(function(track,i){track.mode=i===index?'showing':'disabled';});closeTracks();};tracksPanel.appendChild(b);}entry('Desativadas',-1);available.forEach(function(t){entry(t.label,t.index);});var done=doc.createElement('button');done.type='button';done.textContent='Fechar';done.onclick=closeTracks;tracksPanel.appendChild(done);tracksPanel.hidden=false;if(options.ui)options.ui.waiting();tracksPanel.querySelector('button').focus();};video.addEventListener('loadedmetadata',refreshTracks);video.addEventListener('playing',refreshTracks);if(video.textTracks&&video.textTracks.addEventListener)video.textTracks.addEventListener('addtrack',refreshTracks);doc.addEventListener('keydown',function(e){if(!tracksPanel.hidden&&(e.key==='Escape'||e.keyCode===10009||e.keyCode===461)){e.preventDefault();e.stopImmediatePropagation();closeTracks();}},true);
 controls.appendChild(actions);
 function buttons(row){return Array.from(row.querySelectorAll(options.tv?'button,input.player-volume':'button')).filter(function(b){return !b.disabled&&!b.hidden&&b.getClientRects().length;});}
 function panelKey(code,back,e){
  if(back){closeTracks();return;}
  var list=buttons(tracksPanel),i=list.indexOf(doc.activeElement);
  if(code===13){if(!e.repeat&&list[i])list[i].click();return;}
  var delta=code===9?(e.shiftKey?-1:1):code===38?-1:code===40?1:0;
  if(list.length)list[Math.max(0,Math.min(list.length-1,i+delta))].focus();
 }
 if(options.ui&&options.ui.bind)options.ui.bind({panelOpen:function(){return !tracksPanel.hidden;},panelKey:panelKey,rows:function(){return [buttons(top),buttons(doc.getElementById('playback-timeline')),buttons(actions)];}});
 root.langaClosePlayerTracks=closeTracks;
 root.langaRefreshTracks=refreshTracks;
 root.langaPlayerPanel=function(){return tracksPanel.hidden?null:tracksPanel;};
 quality.onclick=function(){
  var levels=activeHls&&Array.isArray(activeHls.levels)?activeHls.levels:[];
  if(levels.length<2)return;
  owner=quality;
  tracksPanel.textContent='';
  var heading=doc.createElement('h3');heading.textContent='Qualidade';tracksPanel.appendChild(heading);
  tracksPanel.setAttribute('aria-label','Qualidade');
  var manual=typeof activeHls.manualLevel==="number"?activeHls.manualLevel:activeHls.currentLevel;var isAuto=typeof activeHls.autoLevelEnabled==="boolean"?activeHls.autoLevelEnabled:manual===-1;
  var autoBtn=doc.createElement('button');autoBtn.type='button';autoBtn.textContent='Automática';
  autoBtn.setAttribute('aria-pressed',String(isAuto));
  autoBtn.onclick=function(){activeHls.currentLevel=-1;closeTracks();updateResInfo();};
  tracksPanel.appendChild(autoBtn);
  var sorted=levels.map(function(lv,idx){return {lv:lv,idx:idx};}).sort(function(a,b){return (b.lv.height||0)-(a.lv.height||0)||(b.lv.bitrate||0)-(a.lv.bitrate||0);});
  sorted.forEach(function(item){
   var b=doc.createElement('button');b.type='button';
   b.textContent=levelLabel(item.lv);
   var selected=!isAuto&&manual===item.idx;
   b.setAttribute('aria-pressed',String(selected));
   b.onclick=function(){activeHls.currentLevel=item.idx;closeTracks();updateResInfo();};
   tracksPanel.appendChild(b);
  });
  var done=doc.createElement('button');done.type='button';done.textContent='Fechar';done.onclick=closeTracks;tracksPanel.appendChild(done);
  tracksPanel.hidden=false;if(options.ui)options.ui.waiting();
  (tracksPanel.querySelector('[aria-pressed="true"]')||autoBtn).focus();
 };
 picker.onclick=function(){
  var data=options.sources(),heading=doc.createElement('h3');owner=picker;
  tracksPanel.textContent='';heading.textContent='Escolha uma fonte';tracksPanel.appendChild(heading);
  tracksPanel.setAttribute('aria-label',heading.textContent);
  data.list.forEach(function(item,i){
   var b=doc.createElement('button');b.type='button';b.disabled=!!item.unsupported;
   var itemName=item.name&&String(item.name).trim();
   var cleanName=itemName?itemName.replace(new RegExp('^Fonte\\s*'+(i+1)+'\\s*(?:[·\\-]\\s*)?','i'),''):'';
   var res=i===data.index?(currentRes()||resolutions[item.url]||item.resolution||''):(resolutions[item.url]||item.resolution||'');
   b.textContent='Fonte '+(i+1)+(cleanName?' · '+cleanName:'')+(res?' · '+res:'')+(i===data.index?' · Atual':'')+(b.disabled?' · Indisponível':'');
   b.setAttribute('aria-pressed',String(i===data.index));b.onclick=function(){closeTracks();if(i!==data.index)options.selectSource(i);};tracksPanel.appendChild(b);
  });
  var done=doc.createElement('button');done.textContent='Fechar';done.onclick=closeTracks;tracksPanel.appendChild(done);
  tracksPanel.hidden=false;options.ui.waiting();(tracksPanel.querySelector('[aria-pressed="true"]:not(:disabled)')||done).focus();
 };
 doc.addEventListener('focusin',function(e){if(options.active()&&!tracksPanel.hidden&&!tracksPanel.contains(e.target))panelKey(40,false,e);});

 if(options.ui){var show=function(){if(options.active())options.ui.show(false);};playback.addEventListener('mousemove',show);playback.addEventListener('touchstart',show);if(options.keyboard)doc.addEventListener('keydown',function(e){if(!options.active())return;if(options.ui.handle(e)){e.stopImmediatePropagation();return;}if(e.key==='ArrowLeft'||e.key==='ArrowRight'){if(e.target&&e.target.tagName==='INPUT')return;e.preventDefault();e.stopImmediatePropagation();options.seek(e.key==='ArrowLeft'?-10:10);}else if(e.code==='Space'&&!(e.target&&/^(BUTTON|INPUT)$/.test(e.target.tagName))){e.preventDefault();options.toggle();}},true);}
 return{top:top,surface:surface,fullscreen:fullscreen};
};})(window);
