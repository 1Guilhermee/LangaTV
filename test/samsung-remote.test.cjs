const test=require('node:test'),assert=require('node:assert/strict'),createRemote=require('../samsung/remote.js');
function fixture(){
 const doc={activeElement:null},calls=[];let playing=false;
 function node(name,x,y,tag='BUTTON'){return{name,tagName:tag,disabled:false,hidden:false,getClientRects(){return this.hidden?[]:[1];},getBoundingClientRect:()=>({left:x,top:y,width:80,height:40}),focus(){doc.activeElement=this;},blur(){doc.activeElement=null;},click(){calls.push(name);},scrollIntoView(){}};}
 const nav=node('Ao vivo',0,0),movies=node('Filmes',100,0),search=node('Busca',100,70,'INPUT'),tile=node('Canal',100,140),back=node('Voltar',0,300),pause=node('Pausar',100,300);
 const main={querySelectorAll:()=>[nav,movies,search,tile]},controls={querySelectorAll:()=>[back,pause]};
 const remote=createRemote({document:doc,scope:()=>playing?controls:main,playing:()=>playing,back:()=>{calls.push('back');playing=false;},toggle:()=>calls.push('toggle'),seek:d=>calls.push(d),favorite:()=>calls.push('favorite')});
 function key(code,extra={}){let prevented=false;const handled=remote.handle({keyCode:code,preventDefault(){prevented=true;},...extra});return{handled,prevented};}
 return{doc,calls,nav,movies,search,tile,back,pause,remote,key,start(){playing=true;}};
}
test('Samsung: teclas numéricas movem foco e OK ativa navegação uma vez',()=>{const f=fixture();f.remote.ensure();assert.equal(f.doc.activeElement,f.nav);assert.equal(f.key(39).prevented,true);assert.equal(f.doc.activeElement,f.movies);f.key(13);assert.deepEqual(f.calls,['Filmes']);f.key(13,{repeat:true});assert.deepEqual(f.calls,['Filmes']);});
test('Samsung: seta vertical sai da busca; foco removido é recuperado',()=>{const f=fixture();f.search.focus();assert.equal(f.key(39).handled,false);f.key(40);assert.equal(f.doc.activeElement,f.tile);f.tile.hidden=true;f.remote.ensure();assert.equal(f.doc.activeElement,f.nav);});
test('Samsung: controles durante vídeo e Voltar ao catálogo',()=>{const f=fixture();f.start();f.remote.ensure();assert.equal(f.doc.activeElement,f.back);f.key(39);assert.equal(f.doc.activeElement,f.pause);f.key(13);f.key(10252);f.key(417);f.key(412);f.key(10009);assert.deepEqual(f.calls,['Pausar','toggle',10,-10,'back']);assert.equal(f.doc.activeElement,f.nav);});
test('Samsung: nome de tecla funciona sem keyCode',()=>{const f=fixture();f.remote.ensure();f.key(0,{key:'ArrowRight'});assert.equal(f.doc.activeElement,f.movies);f.key(0,{key:'Enter'});assert.deepEqual(f.calls,['Filmes']);});
