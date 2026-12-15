// node test/tv-spatial.cjs [output-dir]  (Playwright Chromium)
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs');
const demo=require('./fixtures/demo-library.cjs')();
const output=process.argv[2];
const root=path.resolve(__dirname,'../samsung');
const shows=demo.items.filter(i=>i.type==='series'&&i.episodes);
const items=['movie','live','series'].flatMap(type=>demo.items.filter(i=>i.type===type).slice(0,20));
items.unshift(...shows);
const colors=['#12637a','#71384b','#444688','#315c52','#74432b'];
items.forEach((it,n)=>{
 const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 350"><rect width="240" height="350" fill="'+colors[n%5]+'"/><circle cx="'+(55+n*31%135)+'" cy="120" r="55" fill="#ffd090"/><path d="M0 240L145 110L240 202V350H0" fill="#0c1b39" opacity=".6"/><path d="M0 180L240 285V350H0" fill="#0c1b39"/><text x="20" y="310" fill="white" font-family="sans-serif" font-size="29">'+it.name.split(' ')[0]+'</text></svg>';
 it.logo='data:image/svg+xml;base64,'+Buffer.from(svg).toString('base64');
});
async function suite(browser,width){
 const height=width*9/16;
 const page=await browser.newPage({viewport:{width,height},reducedMotion:'reduce'});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',route=>{
  const url=new URL(route.request().url());
  const file=path.resolve(root,'.'+url.pathname);
  if(url.hostname!=='tv.test'||!file.startsWith(root+path.sep)||!fs.existsSync(file))return route.abort();
  return route.fulfill({path:file});
 });
 await page.goto('http://tv.test/index.html',{waitUntil:'networkidle'});
 await page.evaluate(async({items,sources})=>{
  LangaSources.sources=async()=>sources.map(s=>Object.assign({},s,{name:s.id,items:items.filter(i=>i.sourceId===s.id)}));
  LangaSources.list=async t=>items.filter(i=>i.type===t);
  LangaSources.find=async id=>items.find(i=>i.id===id);
  const movie=items.find(i=>i.type==='movie');
  progressMap[movie.id]={time:630,duration:3600,updated:Date.now(),item:movie};
  await langaUpdateWelcome();langaInvalidateHome();await navigate('home');
 },{items,sources:demo.sources});
 const shot=async name=>{
  await page.waitForTimeout(160);
  if(output)await page.screenshot({path:path.join(output,'tv-'+height+'p-'+name+'.png')});
 };
 const failures=[];
 async function check(name,scope='body'){
  await page.waitForTimeout(100);
  const report=await page.evaluate(({scope,name})=>{
   const host=scope==='profiles'?window.langaProfilesScope():document.querySelector(scope),visible=e=>e&&!e.disabled&&e.getClientRects().length&&getComputedStyle(e).visibility==='visible'&&!e.closest('[hidden]');
   const targets=()=>Array.from(host.querySelectorAll('button,input,select,a[href]')).filter(visible);
   const errors=[];let attempts=0;
   const label=e=>e.id||e.getAttribute('aria-label')||e.textContent.trim().slice(0,20);
   const buttons=targets();
   for(let i=0;i<buttons.length;i++)for(const key of ['ArrowLeft','ArrowRight','ArrowUp','ArrowDown']){
    if(name.startsWith('settings'))host.querySelectorAll('.tv-settings-cat')[Number(name.slice(-1))].focus();
    const b=targets()[i];
    if(!visible(b)){errors.push('missing '+i);continue;}
    if(b.closest('#nav'))document.querySelector('#nav .active').focus();b.focus();if(document.activeElement!==b){errors.push('unreachable '+label(b));continue}
    const r=b.getBoundingClientRect(),horizontal=/Left|Right/.test(key),sign=/Right|Down/.test(key)?1:-1;
    const other=targets().find(t=>{
     if(t===b)return false;
     const q=t.getBoundingClientRect();
     const along=horizontal?(q.left+q.right-r.left-r.right)/2:(q.top+q.bottom-r.top-r.bottom)/2;
     const overlap=horizontal?Math.min(r.bottom,q.bottom)-Math.max(r.top,q.top):Math.min(r.right,q.right)-Math.max(r.left,q.left);
     return along*sign>4&&overlap>5;
    });
    attempts++;
    b.dispatchEvent(new KeyboardEvent('keydown',{key,keyCode:{ArrowLeft:37,ArrowRight:39,ArrowUp:38,ArrowDown:40}[key],bubbles:true,cancelable:true}));
    const target=document.activeElement;
    if(target!==b&&other&&target&&target!==document.body){
     const u=target.getBoundingClientRect(),vx=u.left+u.width/2-r.left-r.width/2,vy=u.top+u.height/2-r.top-r.height/2;
     if(horizontal&&vx*sign<-1)errors.push(label(b)+' '+key+' reversed '+label(target));
    }
    if(!visible(target)||target===document.body||!host.contains(target))errors.push(label(b)+' '+key+' lost');
    else if(other&&target===b&&!(b.id==='playback-seek'&&horizontal)&&!(b.tagName==='INPUT'&&horizontal))errors.push(label(b)+' '+key+' stuck near '+label(other));
    else {const t=target.getBoundingClientRect();if(t.bottom<=0||t.right<=0||t.top>=innerHeight||t.left>=innerWidth)errors.push(label(b)+' '+key+' outside '+label(target))}
   }
   return {attempts,errors:[...new Set(errors)]};
  },{scope,name});
  console.log(width,name,report.attempts,report.errors.slice(0,15));
  if(!report.attempts||report.errors.length)failures.push(name);
 }
 await page.focus('#nav [data-section=home]');
 for(const [arrow,target] of [['Down','search'],['Down','live'],['Up','search'],['Up','home']]){
  await page.keyboard.press('Arrow'+arrow);
  assert.equal(await page.evaluate(()=>document.activeElement.dataset.section),target);
  if(target==='search'&&arrow==='Down')await shot('menu');
 }
 assert(await page.evaluate(()=>document.querySelector('.brand img').naturalWidth&&Array.from(document.querySelectorAll('#nav button')).filter(b=>b.offsetWidth).every(b=>b.querySelector('svg')&&b.querySelector('svg').getBoundingClientRect().width)));
 assert.deepEqual(await page.evaluate(()=>[...document.querySelectorAll('#nav button')].filter(b=>b.offsetWidth&&(b.scrollWidth>b.clientWidth+1||b.getBoundingClientRect().bottom>innerHeight)).map(b=>b.textContent)),[]);
 await shot('perfil');
 await page.focus('#tv-global-search');
 await page.keyboard.press('ArrowLeft');
 assert.equal(await page.evaluate(()=>document.activeElement.id),'tv-profile');
 assert(await page.locator('#tv-profile').evaluate(b=>b.offsetWidth===b.offsetHeight&&b.offsetWidth>=56&&getComputedStyle(b).borderRadius==='50%'));
 await shot('perfil-foco');
 await page.keyboard.press('Enter');
 await page.waitForFunction(()=>window.langaProfilesScope()&&window.langaProfilesScope().contains(document.activeElement),null,{timeout:2500});
 await page.evaluate(()=>langaProfilesClose());
 await page.focus('#nav [data-section=home]');
 await check('home');
 for(const type of ['live','movie','series']){
  await page.evaluate(async t=>{await navigate(t);window.scrollTo(0,0);tvRemote.focus(document.querySelector('#grid button'))},type);
  assert.deepEqual(await page.evaluate(()=>Array.from(document.querySelectorAll('#nav [aria-current=page]'),b=>b.dataset.section)),[type]);
  if(type==='series')await shot('series');
  await check(type);
 }
 await page.evaluate(()=>showDetails(view[0]));
 await shot('detalhes-serie');
 await check('details','#content-details');
 await page.evaluate(s=>showSeriesEpisodes(s,s.episodes),shows[0]);
 await shot('episodios');
 assert.match(await page.locator('#status').innerText(),/^[0-9]+ episódios?$/);
 await check('episodes');
 await page.evaluate(()=>{query='';showSearch();langaTVSearchType('S');langaTVSearchType('É');langaTVSearchType('R')});
 await page.waitForTimeout(700);
 await page.locator('.search-type-filters button').filter({hasText:'Séries'}).click();
 await page.waitForSelector('.tv-results-grid button',{timeout:3500});
 await page.focus('.tv-search-letters button');console.log('keys',await page.locator('.tv-search-letters button').first().boundingBox());
 await shot('busca');
 assert(await page.evaluate(()=>[...document.querySelectorAll('.tv-search-letters button')].every(b=>b.offsetWidth>=44&&b.offsetHeight>=44&&(!b.previousElementSibling||b.offsetTop>b.previousElementSibling.offsetTop||b.offsetLeft-b.previousElementSibling.offsetLeft-b.previousElementSibling.offsetWidth>=5))));
 await check('search');
 await page.locator('.tv-search-actions button').filter({hasText:'Ver resultados'}).click();
 assert.equal(await page.evaluate(()=>document.activeElement.dataset.railIndex),'0');
 await page.locator('.rail-navigation button').first().click();
 assert.equal(await page.evaluate(()=>document.activeElement.dataset.railIndex),width>=1600?'8':'6');
 await page.evaluate(()=>document.querySelector('#nav [data-section=lists]').click());
 await check('lists','#source-panel');
 await page.locator('#source-panel button').filter({hasText:/^URL$/}).click();
 await check('url','#source-panel');
 await page.locator('#source-panel button:visible').first().click();
 await check('list-keyboard','#source-panel');
 await page.locator('#source-panel button').filter({hasText:'Concluir'}).click();
 await page.evaluate(()=>{langaSourcesClose();document.getElementById('tv-settings').click()});
 for(let i=0;i<6;i++){
  await page.locator('.tv-settings-cat').nth(i).focus();
  await check('settings'+i,'#picker');
 }
 await page.evaluate(()=>{closePicker();document.getElementById('tv-profile').click()});
 await check('profiles','profiles');
 await page.evaluate(m=>{langaProfilesClose();
 const v=document.querySelector('#video');
 Object.defineProperties(v,{src:{writable:true,value:''},duration:{value:3600},play:{value:async()=>{}}});
 current=m;sourceIndex=0;play()},items.find(i=>i.type==='movie'));
 await check('player','#playback');
 await page.focus('.player-volume');
 await page.keyboard.press('Enter');await page.keyboard.press('ArrowLeft');
 assert(await page.evaluate(()=>document.querySelector('#video').volume<1));
 await page.keyboard.press('Enter');await page.keyboard.press('ArrowRight');
 assert.equal(await page.evaluate(()=>document.activeElement.id),'player-fullscreen');
 await page.close();return failures.concat(errors);
}
(async()=>{
 if(output)fs.mkdirSync(output,{recursive:true});
 const browser=await chromium.launch();
 try{const failures=[];for(const w of [1280,1920])failures.push(...await suite(browser,w));assert.deepEqual(failures,[])}
 finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
