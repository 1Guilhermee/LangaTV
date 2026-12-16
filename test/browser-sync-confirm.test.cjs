// Envio de listas pelo celular: leitura do QR code mostra confirmação visível.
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

test('Celular: QR code lido mostra selo de confirmação e volta ao aviso simples depois',async()=>{
 const context=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});
 await context.route(url=>!String(url).startsWith(base),route=>route.fulfill({status:404,body:''}));
 const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
 try{
  await page.goto(base+'/index.html');
  await page.waitForFunction(()=>window.LangaSync&&typeof window.LangaSync.openSendModal==='function');
  await page.evaluate(b=>{const s=document.getElementById('langa-splash');if(s)s.remove();window.LANGA_SYNC_API=b;window.LangaSync.openSendModal({id:'tv-exemplo',code:''});},base);
  await page.waitForFunction(()=>/TV identificada/.test((document.querySelector('[data-mobile-status]')||{}).textContent||''));
  const ok=await page.evaluate(()=>{const el=document.querySelector('[data-mobile-status]');const mark=el.querySelector('.tv-sync-ok-mark svg');const title=el.querySelector('.tv-sync-ok-text strong');const cs=getComputedStyle(title);
   return{cls:el.classList.contains('is-ok'),role:el.getAttribute('role'),mark:!!mark,markHidden:el.querySelector('.tv-sync-ok-mark').getAttribute('aria-hidden'),title:title.textContent,size:parseFloat(cs.fontSize),weight:+cs.fontWeight,text:el.textContent};});
  assert.equal(ok.cls,true,'selo de confirmação ativo');
  assert.equal(ok.role,'status','aviso lido por leitores de tela');
  assert.equal(ok.mark,true,'sinal de confirmado presente');
  assert.equal(ok.markHidden,'true','desenho fica fora do leitor de tela');
  assert.equal(ok.title,'QR code lido!');
  assert.ok(ok.size>=17,'título maior que o aviso comum');
  assert.ok(ok.weight>=700,'título em negrito');
  assert.match(ok.text,/Escolha as listas e toque em Enviar para a TV/);
  await page.waitForFunction(()=>document.querySelector('[data-source-list]').children.length>0);
  await page.evaluate(()=>{const d=document.querySelector('.tv-sync-dialog');d.querySelectorAll('input[type=checkbox]').forEach(c=>{c.checked=false;});d.querySelector('[data-send-btn]').disabled=false;});
  await page.locator('[data-send-btn]').click();
  await page.waitForFunction(()=>!document.querySelector('[data-mobile-status]').classList.contains('is-ok'));
  const plain=await page.evaluate(()=>{const el=document.querySelector('[data-mobile-status]');return{cls:el.classList.contains('is-ok'),mark:!!el.querySelector('.tv-sync-ok-mark'),text:el.textContent};});
  assert.equal(plain.cls,false,'aviso comum sem selo');
  assert.equal(plain.mark,false);
  assert.ok(plain.text.length>0);
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

test('Sync: cores do aviso de confirmação vêm do tema gerado',()=>{
 const tpl=fs.readFileSync(path.join(root,'resources/theme.css'),'utf8');
 for(const dir of ['public','samsung','webos']){
  const css=fs.readFileSync(path.join(root,dir,'tv-sync.css'),'utf8');
  for(const name of ['--ok-soft','--ok-line'])assert.ok(css.includes('var('+name+')'),dir+' usa '+name);
 }
 for(const name of ['--lt-ok-soft','--lt-ok-line'])assert.ok(tpl.includes(name+':'),'resources/theme.css define '+name);
});
