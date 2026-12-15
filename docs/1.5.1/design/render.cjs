// Static artifact renderer. Run from the repository root: node docs/1.5.1/design/render.cjs
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

(async () => {
  const base = __dirname;
  const capture = path.join(base, 'capturas');
  fs.mkdirSync(capture, { recursive: true });
  const files = fs.readdirSync(base).filter(f => /^(tv|computador|tablet|celular)-.+\.html$/.test(f));
  const browser = await chromium.launch({ headless: true });
  const report = [];
  for (const file of files) {
    const type = file.split('-')[0];
    const [width, height] = { tv: [1280,720], computador: [1440,900], tablet: [820,1180], celular: [390,844] }[type];
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
    const errors = [];
    page.on('pageerror', e => errors.push(String(e)));
    page.on('requestfailed', req => errors.push(req.url() + ': ' + req.failure().errorText));
    await page.goto('file:///' + path.join(base,file).replace(/\\/g,'/'));
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: path.join(capture,file.replace('.html','.png')), animations:'disabled' });
    const state = await page.evaluate(() => ({ scrollWidth:document.documentElement.scrollWidth,scrollHeight:document.documentElement.scrollHeight,hasLogo:!!document.querySelector('img')?.naturalWidth,focusCount:document.querySelectorAll('.focus').length,heading:document.querySelector('h1')?.textContent }));
    report.push({file,width,height,...state,errors});
    await page.close();
  }
  const narrow = await browser.newPage({ viewport: { width: 320, height: 740 }, deviceScaleFactor: 1 });
  await narrow.goto('file:///' + path.join(base,'celular-inicio.html').replace(/\\/g,'/'));
  await narrow.evaluate(() => document.fonts.ready);
  await narrow.screenshot({ path:path.join(capture,'celular-inicio-320-qa.png'), animations:'disabled' });
  const narrowState=await narrow.evaluate(() => ({scrollWidth:document.documentElement.scrollWidth,scrollHeight:document.documentElement.scrollHeight,viewport:innerWidth,tabbarBottom:Math.round(document.querySelector('.tabbar').getBoundingClientRect().bottom)}));
  report.push({file:'celular-inicio-320-qa.png',width:320,height:740,...narrowState,errors:[]});
  await narrow.goto('file:///' + path.join(base,'celular-busca.html').replace(/\\/g,'/'));
  await narrow.evaluate(() => document.fonts.ready);
  await narrow.screenshot({ path:path.join(capture,'celular-busca-320-qa.png'), animations:'disabled' });
  const searchState=await narrow.evaluate(() => ({scrollWidth:document.documentElement.scrollWidth,scrollHeight:document.documentElement.scrollHeight,viewport:innerWidth,visibleCards:document.querySelectorAll('.result-card').length}));
  report.push({file:'celular-busca-320-qa.png',width:320,height:740,...searchState,errors:[]});
  for (const stem of ['celular-player','celular-episodios','celular-detalhes-filme']) {
    await narrow.goto('file:///' + path.join(base,stem+'.html').replace(/\\/g,'/'));
    await narrow.evaluate(() => document.fonts.ready);
    await narrow.screenshot({ path:path.join(capture,stem+'-320-qa.png'), animations:'disabled' });
    const state=await narrow.evaluate(() => ({scrollWidth:document.documentElement.scrollWidth,scrollHeight:document.documentElement.scrollHeight,viewport:innerWidth}));
    report.push({file:stem+'-320-qa.png',width:320,height:740,...state,errors:[]});
  }
  await narrow.close();
  await browser.close();
  fs.writeFileSync(path.join(base,'render-report.json'),JSON.stringify(report,null,2));
  console.log(JSON.stringify({screens:report.length,errors:report.filter(x => x.errors.length||x.scrollWidth>x.width||x.scrollHeight>x.height)},null,2));
})().catch(e => { console.error(e); process.exitCode = 1; });
