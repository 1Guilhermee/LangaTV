const {test}=require('node:test');const assert=require('node:assert/strict');const http=require('node:http');const fs=require('node:fs/promises');const os=require('node:os');const path=require('node:path');const {createServer}=require('../server.cjs');
test('Saimo source import, refresh, episodes and signed per-source headers work end to end',async()=>{
 let base;const fixture=http.createServer((req,res)=>{const p=decodeURIComponent(req.url);res.setHeader('Content-Type','text/plain');const files={
 '/channels/catalogo.txt':`canal: Canal\nfonte: ${base}/stream.mp4\nnome: Principal\nagente: RequiredAgent\nreferer: ${base}/origin`,
 '/channels/radios.txt':`Rádio|${base}/radio.mp3`,
 '/vod/indice.txt':`base: 0 ${base}/movie/\n#\t1\t0\t0\nS\t0\t1\t0`,
 '/vod/filmes-#.txt':'123 Filme\tdub=0:1',
 '/vod/series-S.txt':'Série\t2026\t0\t1',
 '/vod/series-S-0.txt':'@Série\t2026\n1\t1\tdub\t0:2',
 '/vod/fichas.txt':`f\t123 Filme\t0\t${base}/poster.png\tDrama`
 };if(p==='/stream.mp4'){assert.equal(req.headers['user-agent'],'RequiredAgent');assert.equal(req.headers.referer,base+'/origin');res.setHeader('Content-Type','video/mp4');res.end('video');}else if(files[p]!=null)res.end(files[p]);else{res.statusCode=404;res.end('not found');}});
 await new Promise(r=>fixture.listen(0,'127.0.0.1',r));base='http://127.0.0.1:'+fixture.address().port;
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'langa-saimo-'));let app;
 try{app=await createServer({dataDir:dir,seedFile:null});const root=await fetch(app.url);const cookie=root.headers.get('set-cookie').split(';')[0];const call=async(route,body)=>{const r=await fetch(app.url+'/api/'+route,{headers:{Cookie:cookie,'Content-Type':'application/json'},...(body?{method:'POST',body:JSON.stringify(body)}:{})});const d=await r.json();assert.equal(r.status,200,JSON.stringify(d));return d;};
 let s=await call('action',{action:'source',id:'c',type:'saimo-channels',url:base+'/channels',name:'Canais'});assert.equal(s.sources[0].count,2);assert.equal(s.items.find(i=>i.name==='Canal').sources,undefined);
 const channel=s.items.find(i=>i.name==='Canal');const play=await call('play?id='+channel.id);const response=await fetch(app.url+play.streams[0].url,{headers:{Cookie:cookie}});assert.equal(await response.text(),'video');assert.equal((await fetch(app.url+play.streams[0].url.replace('h=','h=bad'),{headers:{Cookie:cookie}})).status,403);
 s=await call('action',{action:'source',id:'v',type:'saimo-vod',url:base+'/vod/',name:'Acervo'});assert.equal(s.sources.find(i=>i.id==='v').count,2);assert.equal(s.items.find(i=>i.name==='123 Filme').group,'Drama');const series=s.items.find(i=>i.name==='Série');const eps=await call('episodes?id='+series.id);assert.equal(eps.episodes.length,1);
 const before=s.items.map(i=>i.id);s=await call('action',{action:'refresh',id:'v'});assert.ok(before.every(id=>s.items.some(i=>i.id===id)));assert.equal(s.items.filter(i=>i.sourceId==='v').length,2);
 }finally{if(app)await app.close();fixture.closeAllConnections();await new Promise(r=>fixture.close(r));await fs.rm(dir,{recursive:true,force:true});}
});
