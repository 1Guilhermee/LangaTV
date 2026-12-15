const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
test('Layout 1.5.0: os três shells carregam CSS e JS do design com a classe certa',()=>{
 for(const [file,cls] of [['public/index.html','shell-desktop'],['browser/index.html','shell-web'],['samsung/index.html','shell-tv']]){
  const html=read(file);assert.ok(html.includes(`<body class="${cls}">`),file);assert.ok(html.includes('href="langa-layout.css"'),file);assert.ok(html.includes('src="langa-layout.js"'),file);
  assert.ok(html.indexOf('langa-layout.css')>html.indexOf('langa-tokens.css'),'layout depois dos tokens: '+file);}
});
test('Layout 1.5.0: servidores locais e pacotes incluem os arquivos do layout',()=>{
 for(const name of ['langa-layout.css','langa-layout.js']){
  assert.ok(read('server.cjs').includes(`'/${name}':'${name}'`),'server.cjs '+name);
  assert.ok(read('mobile/android/src/tv/langa/app/LibraryServer.java').includes(`"${name}"`),'Android '+name);
  assert.ok(read('scripts/build-pages.cjs').includes(`'${name}'`),'site '+name);
  assert.equal(read('scripts/prepare-tv.cjs').split(`'${name}'`).length-1,2,'Samsung e LG '+name);}
});
test('Layout 1.5.0: CSS compatível com TVs antigas e JS em ES5',()=>{
 const css=read('public/langa-layout.css'),js=read('public/langa-layout.js');
 assert.equal(/:has\(/.test(css),false);assert.equal(/\binset:/.test(css),false);
 assert.equal(/=>|\blet\b|\bconst\b|`/.test(js),false);
 for(const tab of ['Início','Filmes','Busca','Ao vivo','Favoritos','Mais'])assert.ok(js.includes(`'${tab}'`),tab);
 const tabsLine=js.match(/var tabs=\[([^\n]+)\];/);assert.ok(tabsLine);
 assert.deepEqual([...tabsLine[1].matchAll(/\['([^']+)','([^']+)'\]/g)].map(m=>m[1]),['home','movie','search','live','favorites','more']);
 const moreLine=js.match(/var MORE_ITEMS=\[([^\n]+)\],/);assert.ok(moreLine);
 assert.equal(moreLine[1].includes("'movie'"),false,'Filmes não deve duplicar em Mais');
 const appJs=read('public/app.js');
 const appTabs=appJs.match(/\$\('#mobileNav'\)\.innerHTML=\[([^\n]+)\]\.map/);assert.ok(appTabs);
 assert.deepEqual([...appTabs[1].matchAll(/\['([^']+)','([^']+)'\]/g)].map(m=>m[1]),['home','movie','search','live','favorites','more']);
 assert.ok(/activeMobile=query\?'search':\['home','movie','live','favorites'\]\.includes\(page\)\?page:'more'/.test(appJs),'activeMobile deve reconhecer movie');
 assert.ok(css.includes('.shell-web .shell,.shell-desktop .shell{margin-left:0!important'),'shell sem margem lateral no celular deitado');
 assert.ok(css.includes('.shell-desktop.cinema-menu-open #sidebar'),'menu do app deve abrir no celular deitado');
 assert.ok(css.includes('#navigation{display:flex!important;flex-direction:column;flex:none!important;height:auto!important;max-height:none!important;overflow:visible!important}'),'#navigation não pode ter altura limitada nem rolagem própria no menu aberto');
 assert.ok(css.includes('@media (min-width:720px) and (min-height:481px){.ly-more{display:none!important}}'),'folha Mais não pode ficar escondida no celular deitado');
});
