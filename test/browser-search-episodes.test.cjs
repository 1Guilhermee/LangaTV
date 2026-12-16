// Site no navegador: "Ver mais" da busca e lista de episódios, montados como o build-pages monta.
// Tudo fictício (example.com). Nenhuma rede real.
'use strict';
const {test,before,after}=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
const root=path.join(__dirname,'..');
const browserFiles=['index.html','downloads.js','cinema-browser.js','browser.js','browser.css','base.css'];
const samsungFiles=['playback-ui.js','tv.js','parsers.js','hls.min.js','icon.png','remote.js','catalog.js','updater.js'];
function locate(p){
 const name=p.replace(/^\/+/,'')||'index.html';
 if(browserFiles.includes(name))return path.join(root,'browser',name);
 if(samsungFiles.includes(name))return path.join(root,'samsung',name);
 if(name.startsWith('data/'))return path.join(root,'webos',name);
 return path.join(root,'public',name);}
let server,base,browser;
before(async()=>{server=http.createServer((q,r)=>{const f=locate(decodeURIComponent(new URL(q.url,'http://x').pathname));if(!f.startsWith(root+path.sep)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);return r.end();}r.writeHead(200,{'content-type':{'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json'}[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r);});await new Promise(ok=>server.listen(0,'127.0.0.1',ok));base='http://127.0.0.1:'+server.address().port;browser=await chromium.launch();});
after(async()=>{if(browser)await browser.close();if(server)server.close();});
async function site(width,height){const context=await browser.newContext({viewport:{width,height},serviceWorkers:'block'});
 await context.route('https://example.com/**',route=>route.fulfill({status:404,body:''}));
 const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(base+'/index.html');await page.waitForFunction(()=>window.LANGA_BROWSER&&typeof runGlobalSearch==='function'&&typeof showSeriesEpisodes==='function');
 await page.evaluate(()=>{const s=document.getElementById('langa-splash');if(s)s.remove();});return {context,page,errors};}

test('Navegador: "Ver mais" troca a fileira da busca e não repete os títulos já mostrados',async()=>{const {context,page,errors}=await site(1600,900);try{
 await page.evaluate(async()=>{const movies=[];for(let i=1;i<=13;i++)movies.push({id:'m'+i,name:'Filme Teste '+i,type:'movie',url:'https://example.com/m'+i+'.mp4',sourceId:'s1'});
  loadType=async t=>t==='movie'?movies:[];await runGlobalSearch('Filme Teste',false);});
 const state=()=>page.evaluate(()=>{const sec=document.querySelector('.cinema-search-section[data-type="movie"]');return{tracks:sec.querySelectorAll('.cinema-rail-track').length,ids:Array.from(sec.querySelectorAll('[data-rail-index]')).map(b=>b.dataset.railIndex),rails:globalSearchRails.length,more:Array.from(sec.querySelectorAll('button')).some(b=>/Ver mais/.test(b.textContent)),focused:document.activeElement&&document.activeElement.dataset.railIndex||null};});
 const first=await state();assert.deepEqual({tracks:first.tracks,ids:first.ids,rails:first.rails,more:first.more},{tracks:1,ids:['0','1','2','3','4','5'],rails:1,more:true});
 await page.locator('.cinema-search-section[data-type="movie"] button',{hasText:'Ver mais'}).click();
 await page.waitForFunction(()=>!Array.from(document.querySelectorAll('.cinema-search-section[data-type="movie"] button')).some(b=>/Ver mais/.test(b.textContent)));
 const r=await state();
 assert.equal(r.tracks,1,'uma fileira só');assert.equal(r.rails,1);
 assert.equal(new Set(r.ids).size,r.ids.length,'nenhum título repetido');assert.ok(r.ids.includes('6'),'mostra os novos títulos');
 assert.equal(r.focused,'6','foco no primeiro título novo');
 assert.deepEqual(errors,[]);
 }finally{await context.close();}});

for(const [width,height] of [[1600,900],[390,844]])test('Navegador ('+width+'px): cartões de episódio não se sobrepõem, antes e depois do player',async()=>{const {context,page,errors}=await site(width,height);try{
 await page.evaluate(async()=>{const eps=[];for(let e=1;e<=8;e++)eps.push({id:'ep-1-'+e,name:'Episódio '+e,type:'movie',season:1,episode:e,url:'https://example.com/ep'+e+'.m3u8',sourceId:'s1'});
  await showSeriesEpisodes({id:'ser1',name:'Série Exemplo',type:'series',sourceId:'s1'},eps);});
 const boxes=()=>page.evaluate(()=>Array.from(document.querySelectorAll('#grid [data-grid-index]')).map(c=>{const b=c.getBoundingClientRect();return{i:+c.dataset.gridIndex,top:b.top,bottom:b.bottom,left:b.left,right:b.right};}).sort((a,b)=>a.i-b.i));
 const overlaps=list=>list.filter((a,k)=>list.some((b,j)=>j!==k&&a.left<b.right-1&&b.left<a.right-1&&a.top<b.bottom-1&&b.top<a.bottom-1)).map(a=>a.i);
 await page.waitForFunction(()=>document.querySelectorAll('#grid [data-grid-index]').length>=3);
 const rest=await boxes();assert.ok(rest.length>=3);assert.deepEqual(overlaps(rest),[],'sem sobreposição');
 const covered=await page.evaluate(()=>Array.from(document.querySelectorAll('#grid [data-grid-index]')).filter(c=>{const t=c.querySelector('.episode-thumb-wrap'),b=c.querySelector('.episode-body');return t&&b&&t.getBoundingClientRect().right>b.getBoundingClientRect().left+1;}).length);
 assert.equal(covered,0,'miniatura não cobre o título');
 await page.locator('[data-item-id="ep-1-1"]').click();await page.waitForTimeout(1500);
 if(await page.evaluate(()=>document.body.classList.contains('playing')))await page.keyboard.press('Escape'),await page.waitForTimeout(800);
 await page.waitForFunction(()=>!document.body.classList.contains('playing')&&document.querySelectorAll('#grid [data-grid-index]').length>=3);
 const back=await boxes();assert.deepEqual(overlaps(back),[],'sem sobreposição depois de fechar o player');
 assert.deepEqual(errors,[]);
 }finally{await context.close();}});
