const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs/promises');const os=require('node:os');const path=require('node:path');
const {createServer}=require('../server.cjs');
test('export de fontes: só com o segredo da execução, sem cache, só listas que dá para enviar',async()=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'langatv-export-'));let app;
 const state={version:1,addons:[],items:[],epg:[],profiles:[{id:'principal',name:'Principal',favorites:[],progress:{}}],activeProfile:'principal',settings:{demo:false,volume:0.8,autoplay:true,autoSync:false},sources:[
  {id:'a',name:'Lista M3U',type:'m3u',url:'https://example.com/lista.m3u'},
  {id:'b',name:'Arquivo local',type:'m3u'},
  {id:'c',name:'Meu Xtream',type:'xtream',config:{server:'http://example.com:8080',username:'demo',password:'segredo'}},
  {id:'d',name:'Minha lista',type:'saimo-channels',url:'https://example.com/canais/'},
  {id:'e',name:'Minha lista',type:'saimo-vod',url:'https://example.com/vod/'},
  {id:'f',name:'Outro',type:'addon',url:'https://example.com/manifest.json'},
 ]};
 await fs.writeFile(path.join(dir,'library.json'),JSON.stringify(state));
 try{
  app=await createServer({dataDir:dir,seedFile:null,startupDelayMs:3600000,syncIntervalMs:3600000});
  const root=await fetch(app.url);const cookie=root.headers.get('set-cookie').split(';')[0];
  assert.equal((await fetch(app.url+'/api/sources/export',{headers:{'X-Langa-Export':app.exportKey}})).status,403,'sem cookie');
  assert.equal((await fetch(app.url+'/api/sources/export',{headers:{Cookie:cookie,Origin:'https://other.example'}})).status,403);
  assert.equal((await fetch(app.url+'/api/sources/export',{headers:{Cookie:cookie}})).status,403,'cookie sozinho não basta');
  assert.equal((await fetch(app.url+'/api/sources/export',{headers:{Cookie:cookie,'X-Langa-Export':'0'.repeat(64)}})).status,403,'segredo errado');
  assert.match(app.exportKey,/^[a-f0-9]{64}$/);
  const page=await(await fetch(app.url+'/',{headers:{Cookie:cookie}})).text();assert.ok(!page.includes(app.exportKey),'GET / não entrega o segredo');
  const st0=await(await fetch(app.url+'/api/state',{headers:{Cookie:cookie}})).text();assert.ok(!st0.includes(app.exportKey));
  const auth={Cookie:cookie,'X-Langa-Export':app.exportKey};
  const r=await fetch(app.url+'/api/sources/export',{headers:auth});
  assert.equal(r.status,200);assert.equal(r.headers.get('cache-control'),'no-store');
  assert.deepEqual(await r.json(),{sources:[
   {name:'Lista M3U',type:'m3u',url:'https://example.com/lista.m3u'},
   {name:'Meu Xtream',type:'xtream',server:'http://example.com:8080',username:'demo',password:'segredo'},
   {name:'Minha lista',type:'saimo-channels',url:'https://example.com/canais/'},
   {name:'Minha lista',type:'saimo-vod',url:'https://example.com/vod/'},
  ]});
  const st=await(await fetch(app.url+'/api/state',{headers:{Cookie:cookie}})).json();
  assert.ok(!JSON.stringify(st.sources).includes('segredo')&&!JSON.stringify(st.sources).includes('example.com'),'/api/state continua sem url e credenciais');
  const act=async data=>{const res=await fetch(app.url+'/api/action',{method:'POST',headers:{Cookie:cookie,'Content-Type':'application/json'},body:JSON.stringify(data)});const d=await res.json();assert.equal(res.status,200,JSON.stringify(d));return d;};
  await act({action:'parental-setup',password:'senha123'});
  await act({action:'switch-profile',id:'infantil'});
  assert.equal((await fetch(app.url+'/api/sources/export',{headers:auth})).status,403,'perfil infantil');
  await act({action:'switch-profile',id:'principal',password:'senha123'});
  await act({action:'parental-lock'});
  assert.equal((await fetch(app.url+'/api/sources/export',{headers:auth})).status,403,'controle parental bloqueado');
  await act({action:'parental-unlock',password:'senha123'});
  assert.equal((await fetch(app.url+'/api/sources/export',{headers:auth})).status,200,'desbloqueado');
 }finally{if(app)await app.close();await fs.rm(dir,{recursive:true,force:true});}
});
