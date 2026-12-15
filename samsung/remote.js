(function(root){
 'use strict';
 function createRemote(options){
  var doc=options.document;
  function visible(el){
   if(!el||el.disabled||!el.getClientRects().length)return false;
   if(el.closest&&el.closest('[hidden],[aria-hidden="true"]'))return false;
   return !doc.defaultView||!doc.defaultView.getComputedStyle||doc.defaultView.getComputedStyle(el).visibility!=='hidden';
  }
  function candidates(){return Array.prototype.slice.call(options.scope().querySelectorAll('button,input,a,select')).filter(visible);}
  function focus(el){if(!visible(el))return;el.focus();if(el.scrollIntoView){try{el.scrollIntoView({block:'nearest',inline:'nearest'});}catch(e){try{el.scrollIntoView(false);}catch(ignored){}}}}
  function ensure(){var nodes=candidates();if(nodes.indexOf(doc.activeElement)<0)focus(nodes[0]);return nodes;}
  function keyCode(e){return e.keyCode||e.which||({ArrowLeft:37,Left:37,ArrowUp:38,Up:38,ArrowRight:39,Right:39,ArrowDown:40,Down:40,Enter:13,Escape:10009,Back:10009,GoBack:10009,MediaPlayPause:10252,MediaPlay:415,MediaPause:19,MediaStop:413,MediaFastForward:417,MediaRewind:412}[e.key])||0;}
  function handle(e){
   var code=keyCode(e),input=doc.activeElement,editing=input&&/^(INPUT|TEXTAREA|SELECT)$/.test(input.tagName);
   if(code===10009||code===461||code===27){e.preventDefault();if(editing){input.blur();focus(candidates()[0]);}else options.back();ensure();return true;}
   if(options.playing()){
    if(code===10252||code===415||code===19){e.preventDefault();options.toggle(code);return true;}
    if(code===413){e.preventDefault();options.back();ensure();return true;}
    if(code===417||code===412){e.preventDefault();options.seek(code===417?10:-10);return true;}
   }
   if(code===405){e.preventDefault();options.favorite(input);ensure();return true;}
   if(code===13){
    if(editing)return false;
    e.preventDefault();if(e.repeat)return true;ensure();var active=doc.activeElement;
    if(active&&visible(active)&&typeof active.click==='function')active.click();ensure();return true;
   }
   if(code<37||code>40)return false;
   // Let the TV's IME handle horizontal cursor movement; vertical keys can leave search.
   if(editing&&(code===37||code===39))return false;
   e.preventDefault();var activeGrid=doc.activeElement&&typeof doc.activeElement.closest==='function'&&doc.activeElement.closest('[data-grid-index]'),grid=activeGrid&&activeGrid.parentNode;if(grid&&grid.langaGrid&&grid.langaGrid.move(Number(activeGrid.dataset.gridIndex),code))return true;var nodes=ensure(),active=doc.activeElement;if(!active)return true;
   var r=active.getBoundingClientRect(),horizontal=code===37||code===39,forward=code===39||code===40,best=null,score=Infinity;
   var inMenu=active.closest&&active.closest('#nav');
   nodes.forEach(function(el){
    if(el===active)return;
    var menu=el.closest&&el.closest('#nav');
    if(!horizontal&&!!menu!==!!inMenu)return;
    var t=el.getBoundingClientRect();
    var dx=t.left+t.width/2-r.left-r.width/2,dy=t.top+t.height/2-r.top-r.height/2;
    var primary=(horizontal?dx:dy)*(forward?1:-1);
    if(primary<=2)return;
    // Prefer a neighbour sharing the current row/column, including wide controls.
    var side=Math.abs(horizontal?dy:dx);
    var cross=side-(horizontal?t.height+r.height:t.width+r.width)/2;
    var distance=primary-(horizontal?t.width+r.width:t.height+r.height)/2;
    if(distance < -4 && cross>=0)return;
    var value=Math.max(0,distance)+side*0.35+Math.max(0,cross)*4;
    if(value<score){score=value;best=el;}
   });focus(best);return true;
  }
  return{handle:handle,ensure:ensure,focus:focus};
 }
 if(typeof module==='object'&&module.exports)module.exports=createRemote;else root.createLangaRemote=createRemote;
})(typeof window==='undefined'?this:window);
