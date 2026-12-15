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
function reply(url){const u=new URL(url);if(u.hostname!=='example.com')return null;if(u.pathname==='/xt/player_api.php'){const a=u.searchParams.get('action');return a in XT?JSON.stringify(XT[a]):null;}const p=decodeURIComponent(u.pathname);return Object.hasOwn(VOD,p)?VOD[p]:null;}
let server,base,browser;
before(async()=>{server=http.createServer((q,r)=>{const p=decodeURIComponent(new URL(q.url,'http://x').pathname),f=path.join(root,p);if(!f.startsWith(path.join(root,'samsung'))||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);return r.end();}r.writeHead(200,{'content-type':{'.html':'text/html','.js':'text/javascript','.css':'text/css'}[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r);});await new Promise(ok=>server.listen(0,'127.0.0.1',ok));base='http://127.0.0.1:'+server.address().port;browser=await chromium.launch();});
after(async()=>{if(browser)await browser.close();if(server)server.close();});
async function tv(){const context=await browser.newContext({viewport:{width:1280,height:720},serviceWorkers:'block'});
 await context.route('https://example.com/**',route=>{const body=reply(route.request().url());if(body===null)return route.fulfill({status:404,body:''});if(typeof body==='number')return route.fulfill({status:body,headers:{'access-control-allow-origin':'*'},body:''});return route.fulfill({status:200,headers:{'access-control-allow-origin':'*','content-type':'text/plain; charset=utf-8'},body});});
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
// Caminho do usuário: Minhas listas > URL com o teclado da tela, os dois endereços, Séries > título > Ver episódios com OK do controle.
Object.assign(VOD,{'/v2/indice.txt':'base: 0 https://example.com/midia/\n#\t0\t1\nS\t0\t1\n','/v2/series-#.txt':'24 Horas\t2001\t0\t2\n','/v2/series-#-0.txt':'@24 Horas\t2001\n1\t1\tdub\t0:a1\tUm\n1\t2\tdub\t0:a2\tDois\n','/v2/series-S.txt':VOD['/vod/series-S.txt'],'/v2/series-S-0.txt':VOD['/vod/series-S-0.txt'],'/canais/catalogo.txt':'canal: Canal Um\nfonte: https://example.com/midia/c1.m3u8\n'});
test('TV: lista adicionada pela tela URL abre episódios pelo controle (letra # e letra comum)',async()=>{const {context,page}=await tv();try{
 await page.waitForTimeout(3000);await page.evaluate(()=>window.langaOpenSources('url'));await page.waitForTimeout(300);
 for(const [label,value] of [['Canais','https://example.com/canais/'],['Filmes','https://example.com/v2/']]){
  await page.locator('#source-panel label',{hasText:label}).locator('button').click();
  await page.evaluate(value=>{const keys=()=>Array.from(document.querySelectorAll('#source-panel .source-keyboard button')),press=t=>Array.from(document.querySelectorAll('#source-panel button')).find(b=>b.textContent===t).click();for(const ch of value){let k=keys().find(b=>b.textContent===ch);if(!k){press('Maiúsculas / minúsculas');k=keys().find(b=>b.textContent===ch);}k.click();}press('Concluir');},value);}
 await page.locator('#source-panel button[type=submit]').click();
 await page.waitForFunction(()=>document.querySelectorAll('#source-panel .source-row').length===2,null,{timeout:15000}).catch(async e=>{throw Error(await page.evaluate(()=>document.querySelector('#source-panel').innerText.replace(/\s+/g,' ')));});
 await page.evaluate(()=>{window.langaSourcesClose();navigate('series');});
 for(const [name,first] of [['24 Horas','Um'],['Série Exemplo','Piloto']]){
  await page.waitForFunction(n=>Array.from(document.querySelectorAll('[data-item-id]')).some(t=>t.textContent.indexOf(n)>=0),name);
  await page.evaluate(n=>Array.from(document.querySelectorAll('[data-item-id]')).find(t=>t.textContent.indexOf(n)>=0).focus(),name);await page.keyboard.press('Enter');
  await page.waitForFunction(()=>document.activeElement&&document.activeElement.id==='details-watch');await page.keyboard.press('Enter');
  const shown=await episodesShown(page);assert.equal(shown.count,2,name);assert.match(shown.text,new RegExp(first));
  await page.evaluate(()=>navigate('series'));}
 }finally{await context.close();}});
// Mensagens por etapa, sem endereço: E1 índice, E2 arquivo da série, E3 leitura, E4 falha de conexão (E5 tempo esgotado fica no source-store).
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
// Linha de diagnóstico para a foto do suporte: HTTP real, tamanho, tempo, caminho [D]/[L] e versão; nunca o endereço.
test('TV: erro de episódios traz linha de diagnóstico, direto [D] e pelo servidor do APK [L]',async()=>{
 const direct=await worker(u=>/series-S-0/.test(u)?{ok:false,status:403,text:async()=>''}:okFile(new URL(u).pathname))({source,item,proxy:false});
 assert.match(direct.diag,/^HTTP 403 · \d+,\d MB · \d+ s · \[D\]$/);
 // APK: o Java responde 502 com o status real da lista no corpo.
 const local=await worker(u=>/series-S-0/.test(decodeURIComponent(u))?{ok:false,status:502,json:async()=>({error:'HTTP 403',kind:'IOException',upstream:403})}:okFile(new URL(decodeURIComponent(u.split('url=')[1])).pathname))({source,item,proxy:true});
 assert.match(local.diag,/^HTTP 403 · .* · \[L\]$/);
 const slow=await worker(u=>/series-S-0/.test(decodeURIComponent(u))?{ok:false,status:502,json:async()=>({error:'Read timed out',kind:'SocketTimeoutException'})}:okFile(new URL(decodeURIComponent(u.split('url=')[1])).pathname))({source,item,proxy:true});
 assert.match(slow.diag,/^HTTP 502 SocketTimeoutException · .* · \[L\]$/);
 for(const r of [direct,local,slow])assert.doesNotMatch(r.diag,/example\.com|https?:/);
});
Object.assign(VOD,{'/v3/indice.txt':'base: 0 https://example.com/midia/\nP\t0\t1\n','/v3/series-P.txt':'Proibida\t2022\t0\t1\n','/v3/series-P-0.txt':403});
test('TV: arquivo de episódios com 403 mostra código, HTTP, tamanho, tempo, caminho e versão na tela (PNG)',async()=>{const {context,page}=await tv();try{
 const item=await page.evaluate(async()=>{const s=await LangaSources.connect({type:'saimo-vod',url:'https://example.com/v3/',name:'Lista'});return s.items.find(i=>i.type==='series');});
 // Caminho do controle: Séries > título > Ver episódios; a mensagem aparece nos detalhes da série.
 await page.waitForTimeout(3000);await page.evaluate(()=>navigate('series'));
 await page.waitForFunction(()=>Array.from(document.querySelectorAll('[data-item-id]')).some(t=>t.textContent.indexOf('Proibida')>=0));
 await page.evaluate(()=>Array.from(document.querySelectorAll('[data-item-id]')).find(t=>t.textContent.indexOf('Proibida')>=0).focus());await page.keyboard.press('Enter');
 await page.waitForFunction(()=>document.activeElement&&document.activeElement.id==='details-watch');await page.keyboard.press('Enter');
 await page.waitForFunction(()=>/\(E2\)/.test(document.getElementById('details-status').innerText));
 assert.equal(await page.evaluate(()=>document.activeElement.id),'details-watch');
 const shown=await page.evaluate(()=>document.getElementById('details-status').innerText);
 assert.match(shown,/\(E2\)\nE2 · HTTP 403 · 0,0 MB · \d+ s · \[D\] · v\d+\.\d+\.\d+$/);
 assert.doesNotMatch(shown,/example\.com|https?:/);
 if(process.env.LANGA_SHOT)await page.screenshot({path:process.env.LANGA_SHOT});
 }finally{await context.close();}});
// APK: se o controle dos pais não carregar, o catálogo segue filtrado, mas a tela explica e tenta de novo.
test('APK: falha em /api/parental mantém o filtro infantil, avisa com código e recupera ao responder',async()=>{const {context,page}=await tv();try{
 let calls=0;await context.route('**/api/parental',route=>{calls++;return calls<2?route.fulfill({status:500,contentType:'application/json',body:'{"error":"falha"}'}):route.fulfill({status:200,contentType:'application/json',body:'{"configured":false,"unlocked":false,"kids":false}'});});
 await page.addInitScript(()=>{window.LANGA_ANDROID_TV=true;});await page.reload();await page.waitForFunction(()=>typeof window.langaSafetyError==='function');
 await page.waitForFunction(()=>/Não foi possível carregar o controle dos pais \(HTTP 500\)/.test(window.langaSafetyError()));
 assert.equal(await page.evaluate(()=>window.langaSafetyAllow({type:'series',name:'Adulto',group:'Terror',ageRating:'18'})),false,'continua filtrado');
 await page.waitForFunction(()=>window.langaSafetyError()==='',null,{timeout:10000});assert.ok(calls>=2);
 assert.equal(await page.evaluate(()=>window.langaSafetyAllow({type:'series',name:'Livre',group:'Drama'})),true,'liberado depois da resposta');
 }finally{await context.close();}});
// 1.5.2: séries salvas sem letra, parte, extra e número da lista (formato 1.5.0 e 1.5.1) se corrigem sozinhas.
Object.assign(VOD,{'/v4/indice.txt':VOD['/v2/indice.txt'],'/v4/series-#.txt':VOD['/v2/series-#.txt'],'/v4/series-#-0.txt':VOD['/v2/series-#-0.txt'],'/v4/series-S.txt':VOD['/vod/series-S.txt'],'/v4/series-S-0.txt':VOD['/vod/series-S-0.txt'],'/v4/redeflix/links-animes.txt':'@Anime Teste\t2019\t5\n1\t1\tleg\t0:an1\tAbertura\n1\t2\tleg\t0:an2\tSegunda\n'});
const OLD={'1.5.0':i=>{delete i.saimo;delete i.sourceId;},'1.5.1':i=>{i.saimo={count:i.saimo&&i.saimo.count||0};delete i.sourceId;},'parte-velha':i=>{i.saimo=Object.assign({},i.saimo,{chunk:9});}};
// Regrava a lista salva no aparelho como uma versão antiga deixaria e devolve as séries salvas.
async function oldFormat(page,mode){return page.evaluate(async([mode,code])=>{const strip=eval(code),all=await LangaSources.sources(),out=[];const db=await new Promise((ok,no)=>{const r=indexedDB.open('LangaTV-sources',1);r.onsuccess=()=>ok(r.result);r.onerror=no;});
 for(const s of all){for(const i of s.items||[])if(i.type==='series'){strip(i);out.push(JSON.parse(JSON.stringify(i)));}await new Promise((ok,no)=>{const tx=db.transaction('sources','readwrite');tx.objectStore('sources').put(s);tx.oncomplete=ok;tx.onerror=no;});}db.close();return out;},[mode,String(OLD[mode])]);}
const complete=page=>page.evaluate(async()=>(await LangaSources.sources()).every(s=>(s.items||[]).filter(i=>i.type==='series').every(i=>i.sourceId===s.id&&i.saimo&&(i.saimo.extra||i.saimo.letter&&/^\d+$/.test(String(i.saimo.chunk))))));

for(const mode of ['1.5.0','1.5.1'])test('1.5.2: séries salvas no formato '+mode+' sem letra, parte, extra e lista abrem episódios (série, #, anime)',async()=>{const {context,page}=await tv();try{
 await page.evaluate(()=>LangaSources.connect({type:'saimo-vod',url:'https://example.com/v4/',name:'Lista'}));const saved=await oldFormat(page,mode);assert.equal(saved.length,3);
 for(const [name,first,count] of [['Série Exemplo','Piloto',2],['24 Horas','Um',2],['Anime Teste','Abertura',2]]){const item=saved.find(i=>i.name===name);
  const said=await page.evaluate(i=>{const out=[],orig=text;text=function(m){out.push(m);return orig.apply(this,arguments);};startItem(i);return new Promise(r=>setTimeout(()=>{text=orig;r(out);},50));},item);
  assert.ok(said.includes('Carregando episódios…'),'mostra Carregando episódios…');
  const shown=await episodesShown(page);assert.equal(shown.count,count,name);assert.match(shown.text,new RegExp(first));assert.doesNotMatch(shown.text,/\(E\d\)/);
  if(name==='Série Exemplo'&&mode==='1.5.0'&&process.env.LANGA_SHOT_OLD)await page.waitForTimeout(4000),await page.screenshot({path:process.env.LANGA_SHOT_OLD});
  await page.evaluate(()=>navigate('series'));}
 assert.equal(await complete(page),true,'item salvo atualizado com letra, parte, extra e lista');
 }finally{await context.close();}});
for(const status of [404,500])test('1.5.2: arquivo de episódios falha ('+status+') na primeira busca e a segunda tentativa recupera',async()=>{const {context,page}=await tv();try{
 await page.evaluate(()=>LangaSources.connect({type:'saimo-vod',url:'https://example.com/v4/',name:'Lista'}));
 let saved;if(status===404)saved=(await oldFormat(page,'parte-velha')).find(i=>i.name==='Série Exemplo');
 else{saved=await page.evaluate(async()=>(await LangaSources.sources())[0].items.find(i=>i.name==='Série Exemplo'));let n=0;await context.route('https://example.com/v4/series-S-0.txt',route=>++n===1?route.fulfill({status:500,headers:{'access-control-allow-origin':'*'},body:''}):route.fallback());}
 await page.evaluate(i=>startItem(i),saved);const shown=await episodesShown(page);assert.equal(shown.count,2);assert.match(shown.text,/Piloto/);
 }finally{await context.close();}});
test('1.5.2: se a segunda tentativa também falha, mostra o código E1–E5 com a linha de diagnóstico',async()=>{const {context,page}=await tv();try{
 await page.evaluate(()=>LangaSources.connect({type:'saimo-vod',url:'https://example.com/v4/',name:'Lista'}));const saved=(await oldFormat(page,'1.5.0')).find(i=>i.name==='Série Exemplo');
 await context.route('https://example.com/v4/series-S-0.txt',route=>route.fulfill({status:500,headers:{'access-control-allow-origin':'*'},body:''}));
 const msg=await page.evaluate(async i=>{const said=[],orig=text;text=function(m){said.push(m);return orig.apply(this,arguments);};await startItem(i);text=orig;return said[said.length-1];},saved);
 assert.match(msg,/\(E2\)\nE2 · HTTP 500 · .* · \[D\] · v\d+\.\d+\.\d+$/);
 }finally{await context.close();}});
test('1.5.2: migração na primeira abertura corrige em segundo plano, roda uma vez e preserva favoritos, progresso e perfis',async()=>{const {context,page}=await tv();try{
 await page.evaluate(()=>LangaSources.connect({type:'saimo-vod',url:'https://example.com/v4/',name:'Lista'}));await oldFormat(page,'1.5.0');
 const keep=await page.evaluate(()=>{const v={'langa-tv-favorites':JSON.stringify(['a','b']),'langa-tv-saved':JSON.stringify({a:{time:42}}),'langa-profiles-v1':JSON.stringify({active:'p',profiles:[{id:'p',name:'Ana'}]})};for(const k in v)localStorage.setItem(k,v[k]);localStorage.removeItem('langa-b-saimo-fields-1');return v;});
 // Primeira abertura com o índice fora do ar: não marca, não apaga nada e tenta de novo na próxima.
 let fail=true;await context.route('https://example.com/v4/indice.txt',route=>fail?route.fulfill({status:500,headers:{'access-control-allow-origin':'*'},body:''}):route.fallback());
 assert.equal(await page.evaluate(()=>LangaSources.migrate()),false);assert.equal(await page.evaluate(()=>localStorage.getItem('langa-b-saimo-fields-1')),null);
 assert.equal(await page.evaluate(async()=>(await LangaSources.sources())[0].items.length),3,'nada apagado');
 fail=false;await page.reload();await page.waitForFunction(()=>localStorage.getItem('langa-b-saimo-fields-1')==='ok',null,{timeout:20000});
 assert.equal(await complete(page),true);
 const after=await page.evaluate(k=>Object.fromEntries(k.map(x=>[x,localStorage.getItem(x)])),Object.keys(keep));assert.equal(after['langa-tv-favorites'],keep['langa-tv-favorites']);assert.equal(after['langa-tv-saved'],keep['langa-tv-saved']);const prof=JSON.parse(after['langa-profiles-v1']);assert.equal(prof.active,'p');assert.ok(prof.profiles.some(p=>p.id==='p'&&p.name==='Ana'),'perfil mantido');
 assert.equal(await page.evaluate(async()=>(await LangaSources.sources())[0].items.length),3);
 assert.equal(await page.evaluate(()=>LangaSources.migrate()),false,'não roda de novo');
 }finally{await context.close();}});
test('APK: autocorreção usa /api/source-fetch e grava a lista corrigida no servidor do aparelho',async()=>{const {context,page}=await tv();try{
 let mem=[],proxied=0;await context.route('**/api/user-sources**',route=>{const r=route.request(),u=new URL(r.url());if(r.method()==='POST'){const id=u.searchParams.get('id');mem=mem.filter(s=>s.id!==id);if(u.searchParams.get('remove')!=='1')mem.push(JSON.parse(r.postData()));return route.fulfill({status:200,contentType:'application/json',body:'{"ok":true}'});}return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(mem)});});
 await context.route('**/api/source-fetch**',route=>{proxied++;const body=reply(new URL(route.request().url()).searchParams.get('url'));return body===null?route.fulfill({status:502,contentType:'application/json',body:'{"error":"HTTP 404","kind":"IOException","upstream":404}'}):route.fulfill({status:200,contentType:'text/plain; charset=utf-8',body});});
 await context.route('**/api/parental',route=>route.fulfill({status:200,contentType:'application/json',body:'{"configured":false,"unlocked":false,"kids":false}'}));
 await page.addInitScript(()=>{window.LANGA_ANDROID_TV=true;});await page.reload();await page.waitForFunction(()=>window.LangaSources&&typeof startItem==='function');
 await page.evaluate(()=>LangaSources.connect({type:'saimo-vod',url:'https://example.com/v4/',name:'Lista'}));
 for(const s of mem)for(const i of s.items)if(i.type==='series')OLD['1.5.0'](i);const saved=mem[0].items.find(i=>i.name==='24 Horas');
 await page.evaluate(i=>startItem(i),saved);const shown=await episodesShown(page);assert.equal(shown.count,2);assert.ok(proxied>0);
 assert.equal(mem[0].items.find(i=>i.name==='24 Horas').saimo.letter,'#','lista do aparelho atualizada');
 }finally{await context.close();}});
