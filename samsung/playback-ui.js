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
 function hide(){clear();if(!options.autoHide||!options.active()||!started||buffering||options.paused())return;hidden=true;controls.classList.add('playback-controls-hidden');controls.setAttribute('aria-hidden','true');var top=doc.getElementById('player-top');if(top)top.classList.add('playback-controls-hidden');var active=doc.activeElement;if(active&&controls.contains(active)&&active.blur)active.blur();}
 function arm(){clear();if(options.autoHide&&options.active()&&started&&!buffering&&!options.paused())try{timer=options.setTimeout(hide,4000);}catch(e){timer=setTimeout(hide,4000);}}
 function show(focus){hidden=false;controls.classList.remove('playback-controls-hidden');controls.removeAttribute('aria-hidden');var top=doc.getElementById('player-top');if(top)top.classList.remove('playback-controls-hidden');if(focus&&options.focus)options.focus(doc.getElementById('toggle'));update();arm();}
 function update(){var toggle=doc.getElementById('toggle');if(toggle&&options.active()){toggle.textContent=options.paused()?'▶':'Ⅱ';toggle.setAttribute('aria-label',options.paused()?'Continuar reprodução':'Pausar reprodução');}var state=options.position(),time=Number(state.time)||0,total=Number(state.duration),seekable=!options.live()&&Number.isFinite(total)&&total>0;slider.disabled=!seekable;slider.setAttribute('aria-valuemax',seekable?String(Math.floor(total)):'0');slider.setAttribute('aria-valuenow',String(Math.floor(Math.max(0,time))));slider.setAttribute('aria-valuetext',format(time)+' de '+(seekable?format(total):'duração indisponível'));fill.style.width=(seekable?Math.max(0,Math.min(100,time/total*100)):0)+'%';elapsed.textContent=options.live()?'AO VIVO':format(time);duration.textContent=seekable?format(total):'--:--';if(options.active()&&!options.paused()&&time>lastTime&&time>0&&(!started||buffering)){started=true;buffering=false;arm();}lastTime=time;}
 function start(){started=false;buffering=false;lastTime=-1;show(false);}
 function ready(){started=true;buffering=false;show(false);}
 function waiting(){buffering=true;show(false);}
 function stop(){clear();started=false;buffering=false;hidden=false;controls.classList.remove('playback-controls-hidden');controls.removeAttribute('aria-hidden');}
 function seekBy(delta){options.seek(delta);update();show(false);}
 function handle(e){if(!options.active())return false;var code=e.keyCode||e.which||({ArrowLeft:37,ArrowUp:38,ArrowRight:39,ArrowDown:40,Enter:13}[e.key])||0;var direction=code>=37&&code<=40;
  if(hidden&&(direction||code===13)){e.preventDefault();if(e.stopPropagation)e.stopPropagation();show(true);return true;}
  show(false);if(doc.activeElement===slider&&(code===37||code===39)){e.preventDefault();seekBy(code===37?-10:10);return true;}return false;
 }
 slider.onclick=function(e){var state=options.position(),rect=slider.getBoundingClientRect();if(!slider.disabled&&e&&e.detail>0&&typeof e.clientX==='number'&&rect.width>0){var target=Math.max(0,Math.min(1,(e.clientX-rect.left)/rect.width))*state.duration;seekBy(target-state.time);}};
 slider.addEventListener('keydown',function(e){if(!options.autoHide&&(e.key==='ArrowLeft'||e.key==='ArrowRight')){e.preventDefault();seekBy(e.key==='ArrowLeft'?-10:10);}});
 return{start:start,ready:ready,waiting:waiting,show:show,hide:hide,stop:stop,update:update,handle:handle,isHidden:function(){return hidden;},format:format};
}
if(typeof module==='object'&&module.exports)module.exports=createPlaybackUI;else root.createLangaPlaybackUI=createPlaybackUI;
})(typeof window==='undefined'?this:window);
