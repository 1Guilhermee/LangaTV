const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
test('controle Android TV: foco direcional, OK, salto e limites de reprodução',()=>{
 let focused,clicked=false;const rect=x=>({x,y:0,width:50,height:50});
 const tile=x=>({disabled:false,getClientRects:()=>[1],getBoundingClientRect:()=>rect(x),focus(){focused=this;doc.activeElement=this;},scrollIntoView(){},matches:s=>s.includes('button'),click(){clicked=true;}});
 const first=tile(0),second=tile(100),video={duration:100,currentTime:95,paused:true,play:()=>Promise.resolve(),pause(){}};
 const player={open:false},dialog={open:false},doc={body:{},activeElement:first,querySelector:s=>({'#playerDialog':player,'#modal':dialog,'#video':video}[s]),querySelectorAll:()=>[first,second]};
 const ctx={window:{},document:doc,state:{settings:{tvMode:true}},MutationObserver:class{observe(){}},Event:class{}};vm.createContext(ctx);vm.runInContext(fs.readFileSync(path.join(__dirname,'../mobile/android/tv-remote.js'),'utf8'),ctx);
 ctx.window.langaRemoteKey('ArrowRight');assert.equal(focused,second);ctx.window.langaRemoteKey('Enter');assert.equal(clicked,true);
 player.open=true;ctx.window.langaRemoteKey('ArrowRight');assert.equal(video.currentTime,100);video.currentTime=3;ctx.window.langaRemoteKey('ArrowLeft');assert.equal(video.currentTime,0);
});

