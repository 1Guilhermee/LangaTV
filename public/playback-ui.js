(function(root){'use strict';
function createPlaybackUI(options){
 var doc=options.document,controls=doc.getElementById('controls'),timer=null,started=false,buffering=false,hidden=false,lastTime=-1;
 var row=doc.createElement('div');row.id='playback-timeline';
 var elapsed=doc.createElement('span');elapsed.id='playback-elapsed';elapsed.textContent='00:00';
 var slider=doc.createElement('button');slider.type='button';slider.id='playback-seek';slider.setAttribute('role','slider');slider.setAttribute('aria-label','Posição do filme');slider.setAttribute('aria-valuemin','0');slider.setAttribute('aria-valuemax','0');slider.setAttribute('aria-valuenow','0');
 var track=doc.createElement('span');track.className='playback-track';var fill=doc.createElement('span');fill.className='playback-fill';track.appendChild(fill);slider.appendChild(track);
 var duration=doc.createElement('span');duration.id='playback-duration';duration.textContent='--:--';row.appendChild(elapsed);row.appendChild(slider);row.appendChild(duration);controls.insertBefore(row,controls.firstChild);
 function format(seconds){seconds=Math.floor(Math.max(0,Number(seconds)||0));var h=Math.floor(seconds/3600),m=Math.floor(seconds%3600/60),s=seconds%60;return(h?h+':':'')+(m<10?'0':'')+m+':'+(s<10?'0':'')+s;}
 function clear(){if(timer!==null){try{options.clearTimeout(timer);}catch(e){clearTimeout(timer);}timer=null;}}
 function hide(force){clear();if(options.panelOpen&&options.panelOpen())return;if(!force&&(!options.autoHide||!options.active()||!started||buffering||options.paused()))return;hidden=true;controls.classList.add('playback-controls-hidden');controls.setAttribute('aria-hidden','true');var top=doc.getElementById('player-top');if(top)top.classList.add('playback-controls-hidden');var active=doc.activeElement;if(active&&controls.contains(active)&&active.blur)active.blur();}
 function arm(){clear();if(options.autoHide&&options.active()&&started&&!buffering&&!options.paused())try{timer=options.setTimeout(hide,4000);}catch(e){timer=setTimeout(hide,4000);}}
 function show(focus){hidden=false;controls.classList.remove('playback-controls-hidden');controls.removeAttribute('aria-hidden');var top=doc.getElementById('player-top');if(top)top.classList.remove('playback-controls-hidden');if(focus&&options.focus)options.focus(doc.getElementById('toggle'));update();arm();}
 function update(){var toggle=doc.getElementById('toggle');if(toggle&&options.active()){
  ['previous','next'].forEach(function(id){
    var control=doc.getElementById(id);
    if(control)control.hidden=!!options.live();
  });
  toggle.innerHTML=options.paused()?'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z" fill="currentColor" stroke="none"/></svg>':'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5h3v14H8zM13 5h3v14h-3z" fill="currentColor" stroke="none"/></svg>';toggle.setAttribute('aria-label',options.paused()?'Continuar reprodução':'Pausar reprodução');}var state=options.position(),time=Number(state.time)||0,total=Number(state.duration),seekable=!options.live()&&Number.isFinite(total)&&total>0;slider.disabled=!seekable;slider.setAttribute('aria-valuemax',seekable?String(Math.floor(total)):'0');slider.setAttribute('aria-valuenow',String(Math.floor(Math.max(0,time))));slider.setAttribute('aria-valuetext',format(time)+' de '+(seekable?format(total):'duração indisponível'));fill.style.width=(seekable?Math.max(0,Math.min(100,time/total*100)):0)+'%';elapsed.textContent=options.live()?'AO VIVO':format(time);duration.textContent=seekable?format(total):'--:--';if(options.active()&&!options.paused()&&time>lastTime&&time>0&&(!started||buffering)){started=true;buffering=false;arm();}lastTime=time;}
 function start(){started=false;buffering=false;lastTime=-1;show(false);}
 function ready(){started=true;buffering=false;show(false);}
 function waiting(){buffering=true;show(false);}
 function stop(){clear();started=false;buffering=false;hidden=false;controls.classList.remove('playback-controls-hidden');controls.removeAttribute('aria-hidden');}
 function seekBy(delta){options.seek(delta);update();show(false);}
 function handle(e){if(!options.active())return false;var code=e.keyCode||e.which||({ArrowLeft:37,ArrowUp:38,ArrowRight:39,ArrowDown:40,Enter:13,Escape:27,Tab:9}[e.key])||0;var direction=code>=37&&code<=40;
  function consume(){e.preventDefault();if(e.stopImmediatePropagation)e.stopImmediatePropagation();else if(e.stopPropagation)e.stopPropagation();return true;}
  var back=code===27||code===461||code===10009;
  if(options.panelOpen&&options.panelOpen()){
   if(back||direction||code===13||code===9){options.panelKey(code,back,e);return consume();}
   return false;
  }
  if(back&&!hidden&&options.rows){hide(true);return consume();}
  if(hidden&&(direction||code===13)){e.preventDefault();if(e.stopPropagation)e.stopPropagation();show(true);if(options.rows&&(code===37||code===39)&&!slider.disabled){seekBy(code===37?-10:10);slider.focus();}return consume();}
  if(options.rows&&(direction||code===13)){
   show(false);
   var rows=options.rows(),active=doc.activeElement,r=-1,c=-1;
   rows.forEach(function(row,i){if(row.indexOf(active)>=0){r=i;c=row.indexOf(active);}});
   var target=doc.getElementById('toggle');
   if(r>=0){
    target=active;
    if(code===13){if(!e.repeat&&active!==slider)active.click();return consume();}
    if(code===37||code===39){
     var d=code===37?-1:1;
     if(active===slider)seekBy(d*10);else target=rows[r][c+d]||active;
    }else{
     var step=code===38?-1:1,j=r+step;
     while(rows[j]&&!rows[j].length)j+=step;
     if(rows[j])target=j===2?doc.getElementById('toggle'):rows[j][0];
    }
   }
   if(options.focus)options.focus(target);else target.focus();
   return consume();
  }
  show(false);if(doc.activeElement===slider&&(code===37||code===39)){e.preventDefault();seekBy(code===37?-10:10);return true;}return false;
 }
 slider.onclick=function(e){var state=options.position(),rect=slider.getBoundingClientRect();if(!slider.disabled&&e&&e.detail>0&&typeof e.clientX==='number'&&rect.width>0){var target=Math.max(0,Math.min(1,(e.clientX-rect.left)/rect.width))*state.duration;seekBy(target-state.time);}};
 slider.addEventListener('keydown',function(e){if(!options.autoHide&&(e.key==='ArrowLeft'||e.key==='ArrowRight')){e.preventDefault();seekBy(e.key==='ArrowLeft'?-10:10);}});
 return{bind:function(config){Object.assign(options,config);},start:start,ready:ready,waiting:waiting,show:show,hide:hide,stop:stop,update:update,handle:handle,isHidden:function(){return hidden;},format:format};
}
if(typeof module==='object'&&module.exports)module.exports=createPlaybackUI;else root.createLangaPlaybackUI=createPlaybackUI;
})(typeof window==='undefined'?this:window);
