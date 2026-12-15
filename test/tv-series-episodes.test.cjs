// Motor B (TV): abrir uma série mostra os episódios, mesmo quando o título foi salvo por uma lista antiga.
// Tudo fictício (example.com), servido pelo próprio teste. Nenhuma rede real.
'use strict';
const {test,before,after}=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {chromium}=require('playwright');
const root=path.join(__dirname,'..');
const VOD={
 '/vod/indice.txt':'base: 0 https://example.com/midia/\nS\t0\t1\n',
 '/vod/series-S.txt':'Série Exemplo\t2020\t0\t3\n',
 '/vod/series-S-0.txt':'@Série Exemplo\t2020\n1\t1\tdub\t0:s1e1\tPiloto\thttps://example.com/img/e1.jpg\n1\t2\tdub\t0:s1e2\tSegundo\thttps://example.com/img/e2.jpg\n2\t1\tleg\t0:s2e1\tVolta\thttps://example.com/img/e3.jpg\n',
 '/vod/fichas.txt':'s\tSérie Exemplo\t\thttps://example.com/img/capa.jpg\tInfantil\n',
 '/m3u/lista.m3u':'#EXTM3U\n#EXTINF:-1 group-title="Filmes" tvg-logo="https://example.com/img/f.jpg",Filme Exemplo\nhttps://example.com/midia/filme.mp4\n'};
const XT={
 get_live_categories:[],get_live_streams:[],get_vod_categories:[],get_vod_streams:[],
 get_series_categories:[{category_id:'1',category_name:'Drama'}],
 get_series:[{series_id:7,name:'Série Xtream',category_id:'1',cover:'https://example.com/img/x.jpg',year:'2021'}],
 get_series_info:{episodes:{'1':[{id:'71',episode_num:1,season:1,title:'Começo',container_extension:'mp4',info:{movie_image:'https://example.com/img/x1.jpg',plot:'Sinopse fictícia do primeiro episódio.'}}]}}};
function reply(url){const u=new URL(url);if(u.hostname!=='example.com')return null;if(u.pathname==='/xt/player_api.php'){const a=u.searchParams.get('action');return a in XT?JSON.stringify(XT[a]):null;}return Object.hasOwn(VOD,u.pathname)?VOD[u.pathname]:null;}
let server,base,browser;
before(async()=>{server=http.createServer((q,r)=>{const p=decodeURIComponent(new URL(q.url,'http://x').pathname),f=path.join(root,p);if(!f.startsWith(path.join(root,'samsung'))||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);return r.end();}r.writeHead(200,{'content-type':{'.html':'text/html','.js':'text/javascript','.css':'text/css'}[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r);});await new Promise(ok=>server.listen(0,'127.0.0.1',ok));base='http://127.0.0.1:'+server.address().port;browser=await chromium.launch();});
after(async()=>{if(browser)await browser.close();if(server)server.close();});
async function tv(){const context=await browser.newContext({viewport:{width:1280,height:720},serviceWorkers:'block'});
 await context.route('https://example.com/**',route=>{const body=reply(route.request().url());if(body===null)return route.fulfill({status:404,body:''});return route.fulfill({status:200,headers:{'access-control-allow-origin':'*','content-type':'text/plain; charset=utf-8'},body});});
 const page=await context.newPage();await page.goto(base+'/samsung/index.html');await page.waitForFunction(()=>window.LangaSources&&typeof startItem==='function');return {context,page};}
async function episodesShown(page){await page.waitForFunction(()=>section==='episodes'&&document.querySelectorAll('[data-item-id]').length>0,null,{timeout:15000});
 return page.evaluate(()=>{const tiles=Array.from(document.querySelectorAll('[data-item-id]'));return{count:view.length,text:document.body.innerText,html:tiles.map(t=>t.outerHTML).join('')};});}
async function oldSaved(page,kind){
 // Formato salvo pela 1.5.0: título preso ao número de uma lista que depois foi removida e importada de novo.
 return page.evaluate(async kind=>{const vod=await LangaSources.connect({type:'saimo-vod',url:'https://example.com/vod/',name:'Antiga'});const saved=JSON.parse(JSON.stringify(vod.items.find(i=>i.type==='series')));await LangaSources.remove(vod.id);await LangaSources.connect({type:'saimo-vod',url:'https://example.com/vod/',name:'Nova'});if(kind==='sem-numero')delete saved.sourceId;return saved;},kind);}
for(const parental of [false,true])test('TV: série da lista URL abre episódios com número, nome, miniatura e sinopse'+(parental?' (controle parental ativo, série infantil liberada)':''),async()=>{
 const {context,page}=await tv();try{
  if(parental)await page.evaluate(()=>{localStorage.setItem('langa-profiles-v1',JSON.stringify({active:'k',profiles:[{id:'k',name:'Kids',kids:true}]}));});
  if(parental)await page.reload(),await page.waitForFunction(()=>window.LangaSources&&typeof startItem==='function');
  const item=await page.evaluate(async()=>{const s=await LangaSources.connect({type:'saimo-vod',url:'https://example.com/vod/',name:'Lista'});return s.items.find(i=>i.type==='series');});
  await page.evaluate(i=>startItem(i),item);
  const shown=await episodesShown(page);
  assert.equal(shown.count,2,'temporada 1 com 2 episódios');
  assert.match(shown.text,/E1/);assert.match(shown.text,/Piloto/);assert.match(shown.text,/Segundo/);
  assert.match(shown.html,/example\.com\/img\/e1\.jpg/,'miniatura do episódio');
  assert.match(shown.text,/Sinopse não informada pela lista\./,'sinopse (ou aviso) visível');
  if(parental)assert.equal(await page.evaluate(()=>!!window.langaSafetyAllow&&view.every(i=>window.langaSafetyAllow(i))),true);
 }finally{await context.close();}});
for(const kind of ['numero-antigo','sem-numero'])test('TV: título salvo pela 1.5.0 ('+kind+') acha a lista reimportada e mostra episódios',async()=>{
 const {context,page}=await tv();try{const saved=await oldSaved(page,kind);
  // Favoritos, Continuar assistindo, Busca e Minhas listas passam o item salvo para startItem.
  await page.evaluate(i=>startItem(i),saved);const shown=await episodesShown(page);assert.equal(shown.count,2);assert.match(shown.text,/Piloto/);
  assert.doesNotMatch(shown.text,/Reconecte a lista/);
  // Episódio salvo em Continuar assistindo, com a série antiga como pai: ainda encontra as fontes.
  const ep=await page.evaluate(async s=>{const e={id:'antigo-ep',type:'movie',season:1,episode:2,name:s.name+' · T1 E2',parentSeries:s};const d=await detail(e);return d.sources&&d.sources.length;},saved);assert.equal(ep,1);
 }finally{await context.close();}});
test('TV: sem nenhuma lista equivalente, pede para reconectar',async()=>{const {context,page}=await tv();try{
 const msg=await page.evaluate(async()=>{var said=[],original=text;text=function(m){said.push(m);return original.apply(this,arguments);};await startItem({id:'x',sourceId:'user-sumiu',type:'series',name:'Outra',year:'1999',saimo:{letter:'O',chunk:0}});return said.join('|');});assert.match(msg,/Reconecte a lista desta série\./);
 }finally{await context.close();}});
test('TV: série Xtream salva com número antigo mostra episódios com sinopse; M3U salvo também é reencontrado',async()=>{const {context,page}=await tv();try{
 const r=await page.evaluate(async()=>{const x=await LangaSources.connect({type:'xtream',name:'X',server:'https://example.com/xt',username:'demo',password:'demo'});const saved=JSON.parse(JSON.stringify(x.items.find(i=>i.type==='series')));await LangaSources.remove(x.id);await LangaSources.connect({type:'xtream',name:'X2',server:'https://example.com/xt',username:'demo',password:'demo'});
  const m=await LangaSources.connect({type:'m3u',name:'M',url:'https://example.com/m3u/lista.m3u'});const movie=Object.assign({},m.items[0],{id:'velho',sourceId:'user-velho'});const found=await LangaSources.resolve(movie);await startItem(saved);return{m3u:!!found&&found.item.name==='Filme Exemplo'&&found.source.id===m.id};});
 assert.equal(r.m3u,true);const shown=await episodesShown(page);assert.equal(shown.count,1);assert.match(shown.text,/Começo/);assert.match(shown.html,/example\.com\/img\/x1\.jpg/);assert.match(shown.text,/Sinopse fictícia do primeiro episódio\./);
 }finally{await context.close();}});
// Mensagens por etapa, sem endereço: E1 índice, E2 arquivo da série, E3 leitura, E4 acesso bloqueado (E5 tempo esgotado fica no source-store).
function worker(handler){let result;const ctx={URL,console,TextDecoder,postMessage:v=>result=v,fetch:async url=>handler(String(url))};ctx.self=ctx;ctx.globalThis=ctx;vm.createContext(ctx);ctx.importScripts=(...n)=>n.forEach(f=>vm.runInContext(fs.readFileSync(path.join(root,'samsung',f),'utf8'),ctx));vm.runInContext(fs.readFileSync(path.join(root,'public/source-worker.js'),'utf8'),ctx);return async data=>{result=null;await ctx.onmessage({data});return result;};}
const okFile=p=>({ok:true,status:200,text:async()=>VOD[p]}),missing={ok:false,status:404,text:async()=>''};
const item={id:'s',sourceId:'v',type:'series',name:'Série Exemplo',year:'2020',saimo:{letter:'S',chunk:0,count:3}},source={id:'v',type:'saimo-vod',url:'https://example.com/vod/'};
test('TV: erros de episódios dizem a etapa com código curto e nunca o endereço',async()=>{
 const cases=[['E1',u=>/indice/.test(u)?missing:okFile(new URL(u).pathname)],['E2',u=>/series-S-0/.test(u)?missing:okFile(new URL(u).pathname)],['E3',u=>/series-S-0/.test(u)?{ok:true,status:200,text:async()=>{throw new SyntaxError('quebrado');}}:okFile(new URL(u).pathname)],['E4',()=>{throw new TypeError('Failed to fetch');}]];
 for(const [code,handler] of cases){const r=await worker(handler)({source,item,proxy:false});assert.ok(r.error,code);assert.ok(r.error.endsWith('('+code+')'),r.error);assert.doesNotMatch(r.error,/example\.com|https?:/);}
 const good=await worker(u=>okFile(new URL(u).pathname))({source,item,proxy:false});assert.equal(good.items.length,3);
 const store=fs.readFileSync(path.join(root,'public/source-store.js'),'utf8');assert.match(store,/\(E5\)/);
 for(const f of ['source-worker.js','source-store.js','source-manager.js'])for(const tv of ['samsung','webos'])assert.equal(fs.readFileSync(path.join(root,tv,f),'utf8'),fs.readFileSync(path.join(root,'public',f),'utf8'),tv+'/'+f);
});
