// D-pad entry point called by the Android TV activity. No touchscreen required.
window.langaRemoteKey=function(key){
 const player=document.querySelector('#playerDialog'),dialog=document.querySelector('#modal'),video=document.querySelector('#video');
 const root=dialog.open?dialog:player.open?player:document;
 const current=document.activeElement;
 if(key==='Enter'){
  if(current&&current.matches('button,a,input,select')&&current.getClientRects().length){current.click();return;}
  if(player.open){video.paused?video.play().catch(()=>{}):video.pause();return;}
  const first=root.querySelector('button,a,input,select');first?.focus();return;
 }
 if(player.open&&!dialog.open&&['ArrowLeft','ArrowRight'].includes(key)){
  if(Number.isFinite(video.duration))video.currentTime=Math.max(0,Math.min(video.duration,video.currentTime+(key==='ArrowLeft'?-10:10)));
  return;
 }
 if(current?.matches('input[type=range]')&&['ArrowLeft','ArrowRight'].includes(key)){
  current.value=Number(current.value)+(key==='ArrowLeft'?-1:1)*Number(current.step||1);current.dispatchEvent(new Event('change',{bubbles:true}));return;
 }
 const rect=current&&current.getClientRects().length?current.getBoundingClientRect():{x:0,y:0,width:0,height:0};
 const horizontal=key==='ArrowLeft'||key==='ArrowRight',forward=key==='ArrowRight'||key==='ArrowDown';
 const nodes=[...root.querySelectorAll('button,a,input,select')].filter(e=>!e.disabled&&e!==current&&e.getClientRects().length);
 const sorted=nodes.map(e=>{const b=e.getBoundingClientRect(),dx=b.x+b.width/2-rect.x-rect.width/2,dy=b.y+b.height/2-rect.y-rect.height/2,p=horizontal?dx:dy;return{e,p,score:Math.abs(p)+Math.abs(horizontal?dy:dx)*3};}).filter(n=>forward?n.p>5:n.p< -5).sort((a,b)=>a.score-b.score);
 const target=sorted[0]?.e||(!current||current===document.body?nodes[0]:null);if(target){target.focus();target.scrollIntoView({block:'nearest',inline:'nearest'});}
};
const tvFocusObserver=new MutationObserver(()=>{if(state?.settings.tvMode&&(!document.activeElement||document.activeElement===document.body)){const root=document.querySelector('#modal').open?document.querySelector('#modal'):document;[...root.querySelectorAll('button,a,input,select')].find(e=>!e.disabled&&e.getClientRects().length)?.focus();}});
tvFocusObserver.observe(document.body,{childList:true,subtree:true});
