const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs/promises');const os=require('node:os');const path=require('node:path');const http=require('node:http');
const {createServer}=require('../server.cjs');
test('library imports persist; profiles isolate favorites; media proxy handles byte ranges and session checks',async()=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'langatv-test-'));let app;let cookie;
 const upstream=http.createServer((req,res)=>{if(req.url==='/master.m3u8'){res.setHeader('Content-Type','application/vnd.apple.mpegurl');res.end('#EXTM3U\n#EXTINF:10,\nclip.mp4');return;}const range=req.headers.range;if(range){res.writeHead(206,{'Content-Type':'video/mp4','Content-Range':'bytes 0-3/10','Content-Length':4,'Accept-Ranges':'bytes'});res.end('0123');}else{res.setHeader('Content-Type','video/mp4');res.end('0123456789');}});
 await new Promise(r=>upstream.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+upstream.address().port;
 try{
  app=await createServer({dataDir:dir,seedFile:null});
  const root=await fetch(app.url);cookie=root.headers.get('set-cookie').split(';')[0];assert.equal(root.status,200);
  const api=async(data)=>{const r=await fetch(app.url+'/api/action',{method:'POST',headers:{Cookie:cookie,'Content-Type':'application/json'},body:JSON.stringify(data)});const d=await r.json();assert.equal(r.status,200,JSON.stringify(d));return d;};
  assert.equal((await fetch(app.url+'/api/state')).status,403);
  assert.equal((await fetch(app.url+'/api/state',{headers:{Cookie:cookie,Origin:'https://other.example'}})).status,403);
  let s=await api({action:'source',type:'m3u',name:'Teste',text:`#EXTM3U\n#EXTINF:-1 group-title="Filmes",Teste\n${base}/clip.mp4\n#EXTINF:-1,Canal HLS\n${base}/master.m3u8`});const item=s.items.find(i=>i.name==='Teste');assert.ok(item);assert.equal(s.sources[0].count,2);assert.equal(s.items.find(i=>i.id===item.id).url,undefined);
  s=await api({action:'favorite',id:item.id});assert.ok(s.profiles[0].favorites.includes(item.id));
  s=await api({action:'rename-profile',id:'principal',name:'  Guilherme  '});assert.equal(s.profiles[0].name,'Guilherme');assert.ok(s.profiles[0].favorites.includes(item.id));assert.equal(s.activeProfile,'principal');
  s=await api({action:'profile',name:'Outro'});assert.deepEqual(s.profiles.find(p=>p.id===s.activeProfile).favorites,[]);
  await api({action:'progress',id:item.id,time:15,duration:100});
  const playback=await (await fetch(app.url+'/api/play?id='+item.id,{headers:{Cookie:cookie}})).json();
  const stream=await fetch(app.url+playback.streams[0].url,{headers:{Cookie:cookie,Range:'bytes=0-3'}});assert.equal(stream.status,206);assert.equal(await stream.text(),'0123');
  assert.equal((await fetch(app.url+playback.streams[0].url.replace(/s=[a-f0-9]+/,'s=bad'),{headers:{Cookie:cookie}})).status,403);
  const live=s.items.find(i=>i.name==='Canal HLS');const h=await(await fetch(app.url+'/api/play?id='+live.id,{headers:{Cookie:cookie}})).json();const manifest=await(await fetch(app.url+h.streams[0].url,{headers:{Cookie:cookie}})).text();assert.match(manifest,/\/media\?u=/);assert.ok(!manifest.includes('\nclip.mp4'));
  await app.close();app=await createServer({dataDir:dir,seedFile:null});const r=await fetch(app.url);cookie=r.headers.get('set-cookie').split(';')[0];const restored=await(await fetch(app.url+'/api/state',{headers:{Cookie:cookie}})).json();assert.equal(restored.sources[0].name,'Teste');assert.equal(restored.profiles.length,3);assert.equal(restored.profiles[0].name,'Guilherme');assert.equal(restored.profiles.find(p=>p.name==='Outro').progress[item.id].time,15);
 }finally{if(app)await app.close();upstream.closeAllConnections();await new Promise(r=>upstream.close(r));await fs.rm(dir,{recursive:true,force:true});}
});
test('addon manifest/catalog/episode/HTTP stream flow and invalid EPG preserve library',async()=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'langatv-addon-'));let app;let fixture;
 fixture=http.createServer((req,res)=>{res.setHeader('Content-Type','application/json');const base='http://127.0.0.1:'+fixture.address().port;let value;
  if(req.url==='/manifest.json')value={id:'fixture',name:'Fixture',resources:['catalog','meta','stream'],catalogs:[{type:'movie',id:'movies'},{type:'series',id:'shows'}]};
  else if(req.url==='/catalog/movie/movies.json')value={metas:[{id:'film-1',name:'Filme Fixture',type:'movie'}]};
  else if(req.url==='/catalog/series/shows.json')value={metas:[{id:'show-1',name:'Série Fixture',type:'series'}]};
  else if(req.url==='/meta/series/show-1.json')value={meta:{videos:[{id:'show-1:1:1',title:'Piloto',season:1,episode:1}]}};
  else if(req.url.startsWith('/stream/'))value={streams:[{name:'HTTP',url:base+'/video.mp4'},{name:'Torrent',infoHash:'not-supported'}]};
  else {res.statusCode=404;value={};}res.end(JSON.stringify(value));});
 await new Promise(r=>fixture.listen(0,'127.0.0.1',r));
 try{app=await createServer({dataDir:dir,seedFile:null});const root=await fetch(app.url);const cookie=root.headers.get('set-cookie').split(';')[0];
  const call=async(route,data,status=200)=>{const r=await fetch(app.url+'/api/'+route,{headers:{Cookie:cookie,...(data?{'Content-Type':'application/json'}:{})},...(data?{method:'POST',body:JSON.stringify(data)}:{})});assert.equal(r.status,status);return r.json();};
  let s=await call('action',{action:'addon',url:'http://127.0.0.1:'+fixture.address().port+'/manifest.json'});const addon=s.addons[0];assert.equal(addon.name,'Fixture');assert.equal(addon.manifestUrl,undefined);
  s=await call('catalog?'+new URLSearchParams({addon:addon.id,catalog:'movies',type:'movie'}));const movie=s.items.find(i=>i.name==='Filme Fixture');assert.ok(movie);
  const streams=await call('play?id='+movie.id);assert.equal(streams.streams.length,1);assert.match(streams.streams[0].url,/^\/media\?/);
  s=await call('catalog?'+new URLSearchParams({addon:addon.id,catalog:'shows',type:'series'}));const show=s.items.find(i=>i.name==='Série Fixture');const episodes=await call('episodes?id='+show.id);assert.equal(episodes.episodes[0].name,'Piloto');assert.equal((await call('play?id='+episodes.episodes[0].id)).streams.length,1);
  const now=new Date();const stamp=d=>d.toISOString().replace(/[-:T]/g,'').slice(0,14)+' +0000';s=await call('action',{action:'epg',text:`<tv><programme channel="one" start="${stamp(now)}" stop="${stamp(new Date(+now+3600000))}"><title>Agora</title></programme></tv>`});assert.equal(s.epg.length,1);
  await call('action',{action:'epg',text:'<tv></tv>'},400);assert.equal((await call('state')).epg.length,1);
 }finally{if(app)await app.close();fixture.closeAllConnections();await new Promise(r=>fixture.close(r));await fs.rm(dir,{recursive:true,force:true});}
});
