(function(root){'use strict';
function episodeMeta(item,series){series=series||item.parentSeries||{};var number=Number(item.episode||0),season=Number(item.season||0),title=item.episodeTitle||item.title||item.name||'';if(title===series.name||title===series.name+' · T'+season+' E'+number)title='Episódio '+number;var own=item.episodeImage||item.thumbnail||item.still||'',image=own||item.logo||series.logo||'';return{number:number,season:season,title:title||'Episódio '+number,label:'T'+season+' · E'+number,image:image,ownImage:!!own||!!(item.logo&&series.logo&&item.logo!==series.logo),description:item.description||''};}

var DISMISS_KEY='langa.continueDismissed.v1';

function readDismissed(){
 try{var raw=root.localStorage&&root.localStorage.getItem(DISMISS_KEY);return raw?JSON.parse(raw):{};}catch(e){return {};}
}
function writeDismissed(map){
 try{if(root.localStorage)root.localStorage.setItem(DISMISS_KEY,JSON.stringify(map));}catch(e){}
}
function dismissKey(profileId,key,ts){
 var pid=String(profileId||'principal');
 var map=readDismissed();
 if(!map[pid]||typeof map[pid]!=='object')map[pid]={};
 map[pid][String(key)]=Number(ts||Date.now());
 writeDismissed(map);
 return map;
}
function isDismissed(profileId,key,updated,dismissedMap){
 var map=dismissedMap||readDismissed();
 var pid=String(profileId||'principal');
 var ts=map&&map[pid]&&map[pid][String(key)];
 if(!ts)return false;
 return Number(updated||0)<=Number(ts);
}

function episodeStatus(entry){
 if(!entry)return {watched:false,inProgress:false,pct:0,label:''};
 var dur=Number(entry.duration||0),time=Number(entry.time||0);
 var ratio=dur>0?time/dur:0;
 if(entry.completed===true||ratio>=0.9)return {watched:true,inProgress:false,pct:100,label:'Assistido'};
 if(ratio>0.02)return {watched:false,inProgress:true,pct:Math.min(99,Math.round(ratio*100)),label:''};
 return {watched:false,inProgress:false,pct:0,label:''};
}

function compareEp(a,b){
 var sa=Number(a.season||0),sb=Number(b.season||0);
 if(sa!==sb)return sa-sb;
 var ea=Number(a.episode||0),eb=Number(b.episode||0);
 if(ea!==eb)return ea-eb;
 return Number(a.updated||0)-Number(b.updated||0);
}

function seriesKeyOf(entry){
 var it=entry&&entry.item||{};
 if(entry&&entry.seriesId)return String(entry.seriesId);
 if(it.parentId)return String(it.parentId);
 if(it.seriesId)return String(it.seriesId);
 if(it.parentSeries&&it.parentSeries.id)return String(it.parentSeries.id);
 return '';
}

function seriesNameOf(entry,options){
 var it=entry&&entry.item||{};
 if(it.seriesName)return String(it.seriesName);
 if(it.parentSeries&&it.parentSeries.name)return String(it.parentSeries.name);
 if(options&&typeof options.getSeriesName==='function'){
  var sid=seriesKeyOf(entry);
  if(sid){var found=options.getSeriesName(sid,entry);if(found)return String(found);}
 }
 return String(it.name||'');
}

function isEpisodeEntry(entry){
 var it=entry&&entry.item||{};
 return !!(seriesKeyOf(entry)||Number(entry&&entry.season||it.season||0)>0||Number(entry&&entry.episode||it.episode||0)>0);
}

function buildList(entries,options){
 options=options||{};
 var profileId=options.profileId||'principal';
 var dismissedMap=options.dismissedMap||readDismissed();
 var getNext=typeof options.getNextEpisode==='function'?options.getNextEpisode:null;
 var seriesGroups={};
 var singles=[];
 for(var i=0;i<(entries||[]).length;i++){
  var e=entries[i];
  if(!e||!e.item)continue;
  var st=episodeStatus(e);
  var copy={
   id:String(e.id||e.item.id||''),
   item:e.item,
   time:Number(e.time||0),
   duration:Number(e.duration||0),
   updated:Number(e.updated||0),
   completed:!!e.completed,
   season:Number(e.season||e.item.season||0),
   episode:Number(e.episode||e.item.episode||0),
   seriesId:seriesKeyOf(e),
   nextEpisode:e.nextEpisode||null,
   status:st
  };
  if(isEpisodeEntry(copy)&&copy.seriesId){
   var k=copy.seriesId;
   if(!seriesGroups[k])seriesGroups[k]={key:k,best:copy,latestUpdated:copy.updated,entries:[copy]};
   else{
    seriesGroups[k].entries.push(copy);
    if(copy.updated>seriesGroups[k].latestUpdated)seriesGroups[k].latestUpdated=copy.updated;
    if(compareEp(copy,seriesGroups[k].best)>0)seriesGroups[k].best=copy;
   }
  }else{
   if(st.watched)continue;
   if(isDismissed(profileId,copy.id,copy.updated,dismissedMap))continue;
   copy.continueKey=copy.id;
   copy.displayTitle=String(copy.item.name||'');
   copy.episodeLabel='';
   copy.isNext=false;
   copy.nextLabel='';
   singles.push(copy);
  }
 }
 var out=singles.slice();
 var keys=Object.keys(seriesGroups);
 for(var j=0;j<keys.length;j++){
  var g=seriesGroups[keys[j]];
  if(isDismissed(profileId,g.key,g.latestUpdated,dismissedMap))continue;
  var best=g.best;
  if(best.status.watched){
   var next=(getNext?getNext(best,g.entries):null)||best.nextEpisode||null;
   if(!next)continue;
   var ns=Number(next.season||0),ne=Number(next.episode||0);
   var sName=seriesNameOf({item:next,seriesId:g.key},options)||seriesNameOf(best,options);
   out.push({
    id:String(next.id||best.id),
    item:next,
    time:0,
    duration:0,
    updated:g.latestUpdated,
    season:ns,
    episode:ne,
    seriesId:g.key,
    continueKey:g.key,
    displayTitle:sName,
    episodeLabel:'Próximo: T'+ns+' E'+ne,
    isNext:true,
    nextLabel:'Próximo: T'+ns+' E'+ne,
    status:{watched:false,inProgress:false,pct:0,label:''}
   });
  }else{
   best.updated=g.latestUpdated;
   best.continueKey=g.key;
   best.displayTitle=seriesNameOf(best,options);
   best.episodeLabel=(best.season>0||best.episode>0)?('T'+best.season+' E'+best.episode):'';
   best.isNext=false;
   best.nextLabel='';
   out.push(best);
  }
 }
 out.sort(function(a,b){return Number(b.updated||0)-Number(a.updated||0);});
 return out;
}

var confirmPending=false;
function confirmRemove(title){
 if(confirmPending)return Promise.resolve(false);
 return new Promise(function(resolve){
  if(!root.document){resolve(true);return;}
  if(document.getElementById('langa-continue-confirm')){resolve(false);return;}
  confirmPending=true;
  var prev=document.activeElement;
  var modal=document.createElement('section');
  modal.id='langa-continue-confirm';
  modal.className='tv-sync-modal';
  modal.setAttribute('role','dialog');
  modal.setAttribute('aria-modal','true');
  modal.setAttribute('aria-label','Remover do Continuar assistindo');
  var safeTitle=String(title||'').replace(/</g,'&lt;');
  modal.innerHTML='<div class="tv-sync-dialog"><h2>Remover do Continuar assistindo?</h2>'+(safeTitle?'<p>'+safeTitle+'</p>':'')+'<div class="tv-sync-actions"><button type="button" class="button" data-cw-yes>Remover</button><button type="button" class="button secondary" data-cw-no>Cancelar</button></div></div>';
  var openDialog=document.querySelector('dialog[open]');
  (openDialog||document.body).appendChild(modal);
  var dialog=modal.querySelector('.tv-sync-dialog');
  if(dialog)dialog.tabIndex=-1;
  var yes=modal.querySelector('[data-cw-yes]');
  var no=modal.querySelector('[data-cw-no]');
  function onKey(e){
   if(!modal.isConnected){window.removeEventListener('keydown',onKey,true);confirmPending=false;return;}
   if(e.key==='Tab'){e.preventDefault();(document.activeElement===yes?no:yes).focus();}
   else if(e.key==='Escape'||e.key==='GoBack'||e.keyCode===27||e.keyCode===461||e.keyCode===10009){e.preventDefault();e.stopPropagation();if(e.stopImmediatePropagation)e.stopImmediatePropagation();finish(false);}
  }
  function finish(ok){window.removeEventListener('keydown',onKey,true);confirmPending=false;modal.remove();if(!ok&&prev&&typeof prev.focus==='function'&&prev.isConnected)try{prev.focus();}catch(e){}resolve(ok);}
  yes.onclick=function(){finish(true);};
  no.onclick=function(){finish(false);};
  modal.addEventListener('mousedown',function(e){if(e.target===modal&&dialog)setTimeout(function(){dialog.focus();},0);});
  window.addEventListener('keydown',onKey,true);
  yes.focus();
 });
}

function continueKeyOf(entry){
 if(!entry)return '';
 var sid=entry.seriesId||(entry.item&&(entry.item.parentId||entry.item.seriesId||(entry.item.parentSeries&&entry.item.parentSeries.id)))||'';
 if(sid)return String(sid);
 return String(entry.id||(entry.item&&entry.item.id)||'');
}
function hideKey(key,profileId,ts){return dismissKey(profileId,key,ts);}
function isHidden(key,profileId,updated,dismissedMap){return isDismissed(profileId,key,updated,dismissedMap);}
var LangaContinue={
 DISMISS_KEY:DISMISS_KEY,
 readDismissed:readDismissed,
 dismissKey:dismissKey,
 isDismissed:isDismissed,
 hideKey:hideKey,
 isHidden:isHidden,
 continueKey:continueKeyOf,
 episodeStatus:episodeStatus,
 buildList:buildList,
 confirmRemove:confirmRemove
};
episodeMeta.continueWatching=LangaContinue;
root.langaEpisodeMeta=episodeMeta;
root.LangaContinue=LangaContinue;
if(typeof module==='object'&&module.exports)module.exports=episodeMeta;
})(typeof window==='undefined'?globalThis:window);
