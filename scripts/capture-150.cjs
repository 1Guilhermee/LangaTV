// Capturas comparativas 1.5.0: prancheta do Claude Design × app real, por plataforma.
// Uso: node scripts/capture-150.cjs  (requer o servidor estático em http://127.0.0.1:4790)
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path');
const base='http://127.0.0.1:4790',out=path.join(__dirname,'..','qa','capturas-1.5.0');fs.mkdirSync(out,{recursive:true});
const demo=base+'/test/fixtures/demo-150.m3u';
const shots=[
 ['computador-inicio-design',base+'/reference/design-1.5.0/Main.dc.html',{width:1440,height:900}],
 ['computador-vazio-design',base+'/reference/design-1.5.0/D-Vazio.dc.html',{width:1440,height:900}],
 ['computador-detalhe-design',base+'/reference/design-1.5.0/D-Detalhe.dc.html',{width:1440,height:900}],
 ['celular-inicio-design',base+'/reference/design-1.5.0/M-Inicio.dc.html',{width:390,height:844}],
 ['tv-busca-design',base+'/reference/design-1.5.0/TV-Busca.dc.html',{width:1920,height:1080}],
 ['tv-vazio-design',base+'/reference/design-1.5.0/TV-Vazio.dc.html',{width:1920,height:1080}],
];
(async()=>{const browser=await chromium.launch();
 for(const [name,url,viewport] of shots){const page=await browser.newPage({viewport});await page.goto(url);await page.waitForTimeout(1500);await page.screenshot({path:path.join(out,name+'.png')});await page.close();}
 // app real: sessão limpa (vazio) e depois com a lista de demonstração
 for(const [prefix,viewport] of [['computador',{width:1440,height:900}],['celular',{width:390,height:844}]]){
  const ctx=await browser.newContext({viewport,isMobile:prefix==='celular',hasTouch:prefix==='celular'}),page=await ctx.newPage();
  await page.goto(base+'/dist/pages/index.html#home');await page.waitForTimeout(2500);await page.screenshot({path:path.join(out,prefix+'-vazio-app.png')});
  await page.getByRole('button',{name:'Adicionar lista'}).first().click();await page.getByRole('button',{name:'M3U'}).first().click();
  await page.locator('input[type=text]').last().fill('Demo 1.5.0');await page.locator('input[type=url]').last().fill(demo);await page.getByRole('button',{name:'Salvar'}).click();
  await page.waitForTimeout(3000);await page.keyboard.press('Escape');await page.goto(base+'/dist/pages/index.html#home');await page.reload();await page.waitForTimeout(3500);
  await page.screenshot({path:path.join(out,prefix+'-inicio-app.png')});
  await page.getByText('Big Buck Bunny (2008)').first().click();await page.waitForTimeout(1500);await page.screenshot({path:path.join(out,prefix+'-detalhe-app.png')});
  await ctx.close();}
 const tv=await browser.newPage({viewport:{width:1920,height:1080}});await tv.goto(base+'/samsung/index.html');await tv.waitForTimeout(3000);
 await tv.screenshot({path:path.join(out,'tv-vazio-app.png')});await tv.focus('#nav button[data-section=live]');await tv.waitForTimeout(400);await tv.screenshot({path:path.join(out,'tv-menu-aberto-app.png')});
 await browser.close();console.log('Capturas em '+out);})().catch(e=>{console.error(e);process.exit(1);});
