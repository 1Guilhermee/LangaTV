// Sinopse de filmes e séries a partir das listas carregadas. Dados fictícios (example.com).
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');

function worker(responses){
 const posted=[],requested=[];
 const context={console,URL,encodeURIComponent,JSON,Promise,Object,Array,String,Number,Error,setTimeout,clearTimeout,
  fetch:async url=>{requested.push(url);const key=Object.keys(responses).find(k=>url.includes(k));if(!key)return{ok:false,status:404,text:async()=>''};return{ok:true,text:async()=>JSON.stringify(responses[key])};},
  postMessage:value=>posted.push(value)};
 context.self=context;
 context.importScripts=(...names)=>{for(const n of names)vm.runInContext(read(n==='parsers.js'?'samsung/parsers.js':'public/'+n),context);};
 vm.createContext(context);vm.runInContext(read('public/source-worker.js'),context);
 return{context,posted,requested,send:async data=>{await context.self.onmessage({data});return posted[posted.length-1];}};
}
const xtreamSource={id:'demo-xtream',type:'xtream',server:'https://example.com',username:'demo',password:'demo'};

test('M3U: tvg-description e description viram sinopse',async()=>{
 const w=worker({});
 const text='#EXTM3U\n#EXTINF:-1 group-title="Filmes" tvg-description="Um farol inventado no fim do mundo.",Filme do Farol\nhttps://example.com/filme.mp4\n#EXTINF:-1 group-title="Filmes" description="Outra história fictícia.",Filme da Garoa\nhttps://example.com/garoa.mp4\n#EXTINF:-1 group-title="Filmes",Filme sem sinopse\nhttps://example.com/sem.mp4';
 const result=await w.send({source:{id:'demo-m3u',type:'m3u',text}});
 assert.equal(result.items[0].description,'Um farol inventado no fim do mundo.');
 assert.equal(result.items[1].description,'Outra história fictícia.');
 assert.equal(result.items[2].description,'');
});

test('Xtream: plot da série vem do get_series; filme guarda o id para get_vod_info',async()=>{
 const w=worker({
  get_live_categories:[],get_live_streams:[],
  get_vod_categories:[{category_id:'1',category_name:'Drama'}],get_vod_streams:[{stream_id:77,name:'Filme Inventado',category_id:'1',container_extension:'mp4'}],
  get_series_categories:[{category_id:'2',category_name:'Séries'}],get_series:[{series_id:9,name:'Série Inventada',category_id:'2',plot:'Uma família fictícia muda de cidade.'}]
 });
 const result=await w.send({source:xtreamSource});
 const movie=result.items.find(i=>i.type==='movie'),series=result.items.find(i=>i.type==='series');
 assert.equal(series.description,'Uma família fictícia muda de cidade.');
 assert.equal(movie.description,'');assert.equal(movie.vodId,77);
});

test('Xtream: get_vod_info sob demanda devolve info.plot, ou vazio se falhar',async()=>{
 const ok=worker({get_vod_info:{info:{plot:'  Sinopse fictícia do filme.  '}}});
 assert.equal((await ok.send({source:xtreamSource,vodInfo:{vodId:77}})).synopsis,'Sinopse fictícia do filme.');
 assert.ok(ok.requested[0].includes('action=get_vod_info&vod_id=77'));
 const desc=worker({get_vod_info:{info:{description:'Descrição fictícia.'}}});
 assert.equal((await desc.send({source:xtreamSource,vodInfo:{vodId:5}})).synopsis,'Descrição fictícia.');
 const fail=worker({});
 const failed=await fail.send({source:xtreamSource,vodInfo:{vodId:5}});assert.equal(failed.synopsis,undefined);assert.ok(failed.error);
 const m3u=worker({});
 assert.equal((await m3u.send({source:{id:'x',type:'m3u',url:'https://example.com/a.m3u'},vodInfo:{vodId:5}})).synopsis,'');
});

test('Detalhes: busca a sinopse uma vez (cache) e desiste no tempo limite',async()=>{
 const timers=[];let workers=0,reply={synopsis:'Sinopse fictícia em cache.'};
 class FakeWorker{constructor(){workers++;}postMessage(){if(reply)Promise.resolve().then(()=>this.onmessage({data:reply}));}terminate(){}}
 const window={LANGA_ANDROID_TV:true,Worker:FakeWorker};
 const context={window,Worker:FakeWorker,
  setTimeout:(fn,ms)=>{timers.push({fn,ms});if(ms!==15000)setImmediate(fn);return timers.length;},clearTimeout:()=>{},
  fetch:async()=>({ok:true,json:async()=>[xtreamSource]}),langaKind:()=>'movie'};
 vm.createContext(context);vm.runInContext(read('public/source-store.js'),context);
 const sources=window.LangaSources,movie={id:'m1',type:'movie',sourceId:'demo-xtream',vodId:77};
 assert.equal(await sources.synopsis(movie),'Sinopse fictícia em cache.');
 assert.equal(await sources.synopsis(movie),'Sinopse fictícia em cache.');
 assert.equal(workers,1);
 reply=null;timers.length=0;const slow=sources.synopsis({id:'m2',type:'movie',sourceId:'demo-xtream',vodId:78});
 for(let i=0;i<50&&!timers.some(t=>t.ms===15000);i++)await new Promise(r=>setImmediate(r));const limit=timers.find(t=>t.ms===15000);assert.ok(limit,'tempo limite de 15 s');limit.fn();
 assert.equal(await slow,'');
 assert.equal(await sources.synopsis({id:'s1',type:'series',sourceId:'demo-xtream'}),'');
});

test('TV: detalhes pedem a sinopse sob demanda sem mudar o layout',()=>{
 const tv=read('samsung/tv.js');
 assert.ok(tv.includes("window.LangaSources.synopsis(item)"));
 assert.ok(tv.includes("'Sinopse não informada pela lista.'"));
 assert.ok(!/\?\.|\?\?/.test(read('public/source-worker.js')+read('public/source-store.js')),'sem ?. nem ?? no JS da TV');
});

test('Roku: ficha com 6ª coluna leva a sinopse ao item',()=>{
 const brs=read('roku/components/CatalogTask.brs');
 assert.ok(brs.includes('if values.Count() >= 6 then synopsis = values[5].Trim()'));
 assert.ok(brs.includes('if fiche.description <> "" then item.description = fiche.description'));
});
