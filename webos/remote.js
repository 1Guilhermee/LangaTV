(function(root){
 'use strict';
 function createRemote(options){
  var doc=options.document;
  function visible(el){
   if(!el||el.disabled||!el.getClientRects().length)return false;
   if(el.closest&&el.closest('[hidden],[aria-hidden="true"]'))return false;
   return !doc.defaultView||!doc.defaultView.getComputedStyle||doc.defaultView.getComputedStyle(el).visibility!=='hidden';
  }
  function fastVisible(el){
   if(!el||el.disabled)return false;
   if(el.closest&&el.closest('[hidden],[aria-hidden="true"]'))return false;
   return true;
  }
  function candidates(){return Array.prototype.slice.call(options.scope().querySelectorAll('button,input,a,select,[data-cw-remove]')).filter(visible);}
  function focus(el,noScroll){
   if(!visible(el))return;
   if(noScroll){
    var win=doc.defaultView,sx=win?win.scrollX||win.pageXOffset||0:0,sy=win?win.scrollY||win.pageYOffset||0:0;
    try{el.focus({preventScroll:true});}catch(e){el.focus();if(win&&win.scrollTo)win.scrollTo(sx,sy);}
    return;
   }
   el.focus();
   if(el.scrollIntoView){
    var win=doc.defaultView;
    var needScroll=true;
    if(win&&el.getBoundingClientRect){
     var r=el.getBoundingClientRect(),vh=win.innerHeight||720,vw=win.innerWidth||1280;
     if(r.top>=0&&r.bottom<=vh&&r.left>=0&&r.right<=vw)needScroll=false;
    }
    if(needScroll){try{el.scrollIntoView({block:'nearest',inline:'nearest'});}catch(e){try{el.scrollIntoView(false);}catch(ignored){}}}
   }
  }
  function ensure(){
   var scope=options.scope(),active=doc.activeElement;
   if(active&&active!==doc.body&&active!==doc.documentElement&&typeof scope.contains==='function'&&scope.contains(active)&&visible(active))return null;
   var nodes=candidates();
   if(nodes.indexOf(doc.activeElement)<0)focus(nodes[0]);
   return nodes;
  }
  function keyCode(e){return e.keyCode||e.which||({ArrowLeft:37,Left:37,ArrowUp:38,Up:38,ArrowRight:39,Right:39,ArrowDown:40,Down:40,Enter:13,Tab:9,Backspace:8,' ':32,Spacebar:32,Escape:10009,Back:10009,GoBack:10009,MediaPlayPause:10252,MediaPlay:415,MediaPause:19,MediaStop:413,MediaFastForward:417,MediaRewind:412}[e.key])||0;}
  function handle(e){
   var code=keyCode(e),input=doc.activeElement,editing=input&&/^(INPUT|TEXTAREA|SELECT)$/.test(input.tagName);
   if(code===8&&!editing){e.preventDefault();options.back();ensure();return true;}
   if(code===10009||code===461||code===27){e.preventDefault();if(editing){input.blur();focus(candidates()[0]);}else options.back();ensure();return true;}
   if(code===9){
    var tabNodes=candidates();
    if(!tabNodes.length)return false;
    e.preventDefault();
    var idx=tabNodes.indexOf(input),nextIdx=idx<0?0:(idx+(e.shiftKey?-1:1)+tabNodes.length)%tabNodes.length;
    focus(tabNodes[nextIdx]);return true;
   }
   if(options.playing()){
    if((code===32&&!editing)||code===10252||code===415||code===19){e.preventDefault();options.toggle(code===32?10252:code);return true;}
    if(code===413){e.preventDefault();options.back();ensure();return true;}
    if(code===417||code===412){e.preventDefault();options.seek(code===417?10:-10);return true;}
   }
   if(code===405){e.preventDefault();options.favorite(input);ensure();return true;}
   if(code===13){
    if(editing)return false;
    e.preventDefault();if(e.repeat)return true;ensure();var active=doc.activeElement;
    if(active&&active.dataset&&active.dataset.cwHold==='1'&&!e._synthetic)return false;
    if(active&&visible(active)&&typeof active.click==='function')active.click();ensure();return true;
   }
   if(code<37||code>40)return false;
   // Let the TV's IME handle horizontal cursor movement; vertical keys can leave search.
   if(editing&&(code===37||code===39))return false;
   e.preventDefault();
   var activeEl=doc.activeElement;
   if((code===37||code===39)&&activeEl){
    if(code===39&&activeEl.querySelector){var cwRm=activeEl.querySelector('[data-cw-remove]');if(cwRm&&visible(cwRm)){focus(cwRm);return true;}}
    if(code===37&&activeEl.getAttribute&&activeEl.getAttribute('data-cw-remove')!==null&&activeEl.parentNode&&visible(activeEl.parentNode)){focus(activeEl.parentNode);return true;}
   }
   var activeGrid=activeEl&&typeof activeEl.closest==='function'&&activeEl.closest('[data-grid-index]'),grid=activeGrid&&activeGrid.parentNode;
   if(grid&&grid.langaGrid&&grid.langaGrid.move(Number(activeGrid.dataset.gridIndex),code))return true;
   if((code===37||code===39)&&activeEl&&typeof activeEl.closest==='function'){
    var activeRail=activeEl.closest('[data-rail-index]');
    var railHost=activeRail&&activeRail.closest('.cinema-rail');
    if(railHost&&railHost.langaRail&&railHost.langaRail.move(Number(activeRail.dataset.railIndex),code===39?1:-1))return true;
   }
   var nav=activeEl&&typeof activeEl.closest==='function'&&activeEl.closest('#nav');
   var sc=options.scope();
   if(nav&&(code===38||code===40)&&typeof sc.contains==='function'&&sc.contains(nav)){
    var step=code===40?1:-1,sib=activeEl;
    while((sib=step>0?sib.nextElementSibling:sib.previousElementSibling)){
     if(fastVisible(sib)&&sib.getClientRects().length){focus(sib);return true;}
    }
    return true;
   }
   var nodes=ensure();
   var active=doc.activeElement;
   if(!active)return true;
   if(!nodes)nodes=Array.prototype.slice.call(options.scope().querySelectorAll('button,input,a,select,[data-cw-remove]'));
   var r=active.getBoundingClientRect(),horizontal=code===37||code===39,forward=code===39||code===40,best=null,score=Infinity;
   var inMenu=active.closest&&active.closest('#nav');
   var vCands=[];
   for(var i=0;i<nodes.length;i++){
    var el=nodes[i];
    if(el===active||!fastVisible(el))continue;
    var menu=el.closest&&el.closest('#nav');
    if(!horizontal&&!!menu!==!!inMenu)continue;
    if(!horizontal&&!inMenu&&el.getAttribute&&el.getAttribute('data-cw-remove')!==null)continue;
    var t=el.getBoundingClientRect();
    if(!t.width&&!t.height)continue;
    if(doc.defaultView&&doc.defaultView.getComputedStyle&&doc.defaultView.getComputedStyle(el).visibility==='hidden')continue;
    var dx=t.left+t.width/2-r.left-r.width/2,dy=t.top+t.height/2-r.top-r.height/2;
    var primary=(horizontal?dx:dy)*(forward?1:-1);
    if(primary<=2)continue;
    var side=Math.abs(horizontal?dy:dx);
    var cross=side-(horizontal?t.height+r.height:t.width+r.width)/2;
    var distance=primary-(horizontal?t.width+r.width:t.height+r.height)/2;
    if(distance < -4 && cross>=0)continue;
    if(!horizontal&&!inMenu){
     vCands.push({el:el,dist:Math.max(0,distance),top:t.top,height:t.height,side:side});
     continue;
    }
    var value=Math.max(0,distance)+side*0.35+Math.max(0,cross)*4;
    if(value<score){score=value;best=el;}
   }
   if(!horizontal&&!inMenu&&vCands.length){
    vCands.sort(function(a,b){return a.dist-b.dist||a.side-b.side;});
    var nearest=vCands[0];
    var bandTol=Math.max(36,nearest.height*0.6);
    var bestRow=nearest;
    for(var j=1;j<vCands.length;j++){
     if(Math.abs(vCands[j].top-nearest.top)<=bandTol&&vCands[j].side<bestRow.side)bestRow=vCands[j];
    }
    best=bestRow.el;
   }
   focus(best);return true;
  }
  var lastHover=null;
  if(doc.addEventListener){
   doc.addEventListener('mouseover',function(e){
    var t=e.target&&e.target.closest&&e.target.closest('button,a,input,select');
    if(!t||t===lastHover||t===doc.activeElement)return;
    var sc=options.scope();
    if(typeof sc.contains==='function'&&!sc.contains(t))return;
    lastHover=t;
    focus(t,true);
   },true);
  }
  return{handle:handle,ensure:ensure,focus:focus};
 }
 if(typeof module==='object'&&module.exports)module.exports=createRemote;else root.createLangaRemote=createRemote;
})(typeof window==='undefined'?this:window);
