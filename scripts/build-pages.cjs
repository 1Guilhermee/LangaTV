const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const releaseVersion=require('./version.cjs').version(),distribution=require('../resources/distribution.json');
const root=path.join(__dirname,'..'),out=path.join(root,'dist/pages');fs.mkdirSync(out,{recursive:true});
try{const previous=JSON.parse(fs.readFileSync(path.join(out,'downloads.json'),'utf8')).find(e=>e.name.includes('Google TV'));if(previous&&previous.version!==releaseVersion){distribution.legacyTVLinks=Array.from(new Set([...(distribution.legacyTVLinks||[]),previous.file]));fs.writeFileSync(path.join(root,'resources/distribution.json'),JSON.stringify(distribution,null,2)+'\n');}}catch(e){}
for(const name of ['playback-ui.js','tv.js','parsers.js','hls.min.js','icon.png','remote.js','catalog.js','updater.js'])fs.copyFileSync(path.join(root,'samsung',name),path.join(out,name));
for(const name of ['index.html','downloads.js','cinema-browser.js','browser.js','browser.css','base.css'])fs.copyFileSync(path.join(root,'browser',name),path.join(out,name));
fs.writeFileSync(path.join(out,'index.html'),fs.readFileSync(path.join(out,'index.html'),'utf8').replace('LangaTV · Seu conteúdo. No seu ritmo.',`LangaTV ${releaseVersion} · Seu conteúdo. No seu ritmo.`));
fs.writeFileSync(path.join(out,'version.json'),JSON.stringify({version:releaseVersion}));
for(const name of ['parental-policy.js','parental-ui.js','episode-ui.js','catalog-grid.js','langa-motion.js','langa-motion.css','langa-splash.js','langa-splash.css','OFL-SourceSans3.txt','SourceSans3-Regular.ttf','SourceSans3-Semibold.ttf','langa-tokens.css','langa-layout.css','langa-layout.js','split-text.bundle.js','source-welcome.js','source-worker.js','source-store.js','source-manager.js','source-manager.css','tv-sync.js','tv-sync.css','tv-remote.js','tv-remote.css','player-skin.js','player-skin.css','menu-scroll.js','live-latency.js','client-profiles.js','support.js','support-pix.png','support-config.json','cinema.css','cinema-hero.png','cinema-icons.js','rail.js','catalog-types.js','art.svg','icon.svg'])fs.copyFileSync(path.join(root,'public',name),path.join(out,name));
fs.cpSync(path.join(root,'public','vendor'),path.join(out,'vendor'),{recursive:true});
const iconSource=fs.readFileSync(path.join(root,'scripts/prepare-roku.cjs'),'utf8'),iconCode=iconSource.slice(iconSource.indexOf('const crc='),iconSource.indexOf("fs.writeFileSync(path.join(dest,'images/icon.png')")),png=new Function('Buffer','zlib',iconCode+';return png;')(Buffer,require('node:zlib'));
fs.mkdirSync(path.join(out,'icons'),{recursive:true});for(const size of [180,192,512])fs.writeFileSync(path.join(out,'icons',size===180?'apple-touch-icon.png':`icon-${size}.png`),png(size,size,size*.8));
fs.writeFileSync(path.join(out,'manifest.webmanifest'),JSON.stringify({id:'./',name:'LangaTV',short_name:'LangaTV',lang:'pt-BR',start_url:'./#home',scope:'./',display:'standalone',background_color:'#0e1013',theme_color:'#0e1013',icons:[192,512].map(size=>({src:`icons/icon-${size}.png`,sizes:`${size}x${size}`,type:'image/png',purpose:'any maskable'}))},null,2));
fs.mkdirSync(path.join(out,'data'),{recursive:true});for(const name of fs.readdirSync(path.join(out,'data')))if(/^(catalog-|meta-|detail-|favorite-|legacy-|info-).*\.json$/.test(name))fs.unlinkSync(path.join(out,'data',name));
fs.cpSync(path.join(root,'webos/data'),path.join(out,'data'),{recursive:true});fs.mkdirSync(path.join(out,'downloads'),{recursive:true});
const entries=[
 {name:'Windows',file:'LangaTV-1.2.0-Windows.exe',description:'Instalador Windows 10/11, 64 bits, com atualizador no app. O navegador reúne as partes antes de salvar.'},
 {name:'Android Celular',file:'LangaTV-1.2.0-Android-Celular.apk',description:'Android 8+, interface por toque. Fechamento do player independente do salvamento.'},
 {name:'Google TV / Fire TV / TV Box',file:'LangaTV-1.2.0-Android-TV.apk',description:'Android 8+. Interface leve de TV, teclado próprio, categorias por controle e carregamento por seção.'},
 {name:'Roku',file:'LangaTV-1.2.0-Roku.zip',description:'Busca e categorias em tarefa separada, foco restaurado após diálogos. Instalação em modo desenvolvedor.'},
 {name:'Samsung Tizen',file:'LangaTV-1.2.0-Samsung.wgt',description:'Tizen 5.5+ (2020+). Catálogo leve, teclado próprio e categorias. Assinado com TvSala; outras TVs podem precisar de nova assinatura.'},
 {name:'LG webOS',file:'LangaTV-1.2.0-LG.ipk',description:'webOS 5+ (2020+). Interface leve de TV com busca e categorias pelo controle. Instale via Developer Mode.'}
].map(e=>({...e,file:e.file.replace('1.2.0',releaseVersion),version:releaseVersion,...(e.name.includes('Google TV')?{downloaderCode:distribution.downloaderCode}:{})}));
for(const e of entries){const from=path.join(root,'dist',e.file);if(!fs.existsSync(from))throw Error('Pacote ausente: '+e.file);const size=fs.statSync(from).size;if(size>25*1024*1024){const data=fs.readFileSync(from);e.parts=[];for(let i=0;i<data.length;i+=20*1024*1024){const name=e.file.replace(/\.exe$/,'')+'.part'+(e.parts.length+1)+'.bin';fs.writeFileSync(path.join(out,'downloads',name),data.subarray(i,i+20*1024*1024));e.parts.push('downloads/'+name);(e.partInfo||=[]).push({size:Math.min(20*1024*1024,data.length-i),sha256:crypto.createHash('sha256').update(data.subarray(i,i+20*1024*1024)).digest('hex')});}e.url='#download-windows';}else{fs.copyFileSync(from,path.join(out,'downloads',e.file));e.url='downloads/'+e.file;}}

for(const e of entries){const bytes=fs.readFileSync(path.join(root,'dist',e.file));e.size=bytes.length;e.sha256=crypto.createHash('sha256').update(bytes).digest('hex');}
fs.writeFileSync(path.join(out,'downloads.json'),JSON.stringify(entries));
const updateEntry=e=>({file:e.file,size:e.size,sha256:e.sha256,...(e.parts?{parts:e.parts.map(p=>'/'+p)}:{url:'/downloads/'+e.file})});
fs.writeFileSync(path.join(out,'updates.json'),JSON.stringify({version:releaseVersion,platforms:{windows:updateEntry(entries.find(e=>e.name==='Windows')),androidPhone:updateEntry(entries.find(e=>e.name==='Android Celular')),androidTV:updateEntry(entries.find(e=>e.name.includes('Google TV')))}},null,2));
// Stable direct URLs for Downloader short codes; keep these names on future updates.
fs.copyFileSync(path.join(root,`dist/LangaTV-${releaseVersion}-Android-TV.apk`),path.join(out,'downloads/LangaTV-TV.apk'));
fs.copyFileSync(path.join(root,`dist/LangaTV-${releaseVersion}-Android-Celular.apk`),path.join(out,'downloads/LangaTV-Celular.apk'));
const keep=new Set(['LangaTV-TV.apk','LangaTV-Celular.apk',...entries.flatMap(e=>e.parts?e.parts.map(p=>path.basename(p)):[e.file])]);
for(const file of fs.readdirSync(path.join(out,'downloads'),{withFileTypes:true}))if(file.isFile()&&file.name.startsWith('LangaTV-')&&!keep.has(file.name))fs.unlinkSync(path.join(out,'downloads',file.name));
fs.writeFileSync(path.join(out,'_headers'),`/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: no-referrer\n  Permissions-Policy: camera=(self), microphone=(), geolocation=()\n/manifest.webmanifest\n  Content-Type: application/manifest+json; charset=utf-8\n  Cache-Control: no-cache\n/index.html\n  Content-Type: text/html; charset=utf-8\n  Cache-Control: no-cache\n/\n  Content-Type: text/html; charset=utf-8\n  Cache-Control: no-cache\n/downloads/*\n  Cache-Control: public, max-age=3600\n/data/*\n  Cache-Control: public, max-age=300\n`);
const currentTV=entries.find(e=>e.name.includes('Google TV')).file,legacy=(distribution.legacyTVLinks||[]).filter(f=>f!==currentTV&&/^LangaTV-\d+\.\d+\.\d+-Android-TV\.apk$/.test(f));
fs.writeFileSync(path.join(out,'_redirects'),legacy.map(f=>'/downloads/'+f+' /downloads/LangaTV-TV.apk 302').join('\n')+'\n/downloads /#downloads 302\n');
fs.appendFileSync(path.join(out,'_headers'),'\n/updates.json\n  Cache-Control: no-store\n  Content-Type: application/json; charset=utf-8\n');
console.log('Cloudflare Pages pronto: '+out);

fs.appendFileSync(path.join(out,'_headers'),'\n/downloads.json\n  Cache-Control: no-store\n/data/manifest.json\n  Cache-Control: no-store\n/version.json\n  Cache-Control: no-store\n');
