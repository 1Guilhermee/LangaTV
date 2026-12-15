const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),out=path.join(root,'dist/pages'),version=require('./version.cjs').version();
const check=(value,label)=>{if(!value)throw Error(label);};require('./tv-data.cjs').assertEmpty();
const html=fs.readFileSync(path.join(out,'index.html'),'utf8'),manifest=JSON.parse(fs.readFileSync(path.join(out,'manifest.webmanifest'),'utf8'));
for(const [tag,name] of [['src','langa-splash.js'],['href','langa-splash.css']]){
 check(html.includes(tag+'="'+name+'"'),'Abertura ausente no HTML: '+name);
 check(fs.readFileSync(path.join(out,name)).equals(fs.readFileSync(path.join(root,'public',name))),'Abertura divergente no site: '+name);
}
check(html.includes('href="base.css"')&&!html.includes('href="windows.css"'),'Folha de estilo móvel incorreta');check(html.includes('rel="apple-touch-icon"')&&html.includes('rel="manifest"'),'Instalação iPhone incompleta');
for(const size of [180,192,512]){const name=size===180?'apple-touch-icon.png':`icon-${size}.png`,png=fs.readFileSync(path.join(out,'icons',name));check(png.readUInt32BE(16)===size&&png.readUInt32BE(20)===size,'Dimensões do ícone');}
check(manifest.display==='standalone'&&manifest.start_url==='./#home','Manifesto inválido');
const downloads=JSON.parse(fs.readFileSync(path.join(out,'downloads.json'),'utf8'));check(downloads.length===6,'Lista de downloads incompleta');
check(JSON.parse(fs.readFileSync(path.join(out,'version.json'),'utf8')).version===version,'Versão pública divergente');
for(const entry of downloads){check(entry.version===version&&entry.file.includes('-'+version+'-'),'Versões divergentes');for(const file of entry.parts||[entry.url])check(fs.existsSync(path.join(out,file)),'Download ausente: '+file);}
const tv=downloads.find(e=>e.name.includes('Google TV'));check(tv.downloaderCode===require('../resources/distribution.json').downloaderCode,'Código Downloader divergente');
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');check(hash(fs.readFileSync(path.join(out,'downloads/LangaTV-TV.apk')))===hash(fs.readFileSync(path.join(root,`dist/LangaTV-${version}-Android-TV.apk`))),'Alias TV desatualizado');
const windows=downloads.find(e=>e.parts);check(hash(Buffer.concat(windows.parts.map(f=>fs.readFileSync(path.join(out,f)))))===hash(fs.readFileSync(path.join(root,'dist',windows.file))),'Partes Windows divergentes');
const walk=dir=>fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(dir,e.name)):[path.join(dir,e.name)]),files=walk(out);check(files.length<=1000,'Limite de upload direto');check(files.every(f=>fs.statSync(f).size<=25*1024*1024),'Limite de arquivo estático');
console.log(JSON.stringify({version,downloads:downloads.length,files:files.length,iphoneManifest:true,downloaderCode:tv.downloaderCode,windowsPartsVerified:true}));

const updates=JSON.parse(fs.readFileSync(path.join(out,'updates.json'),'utf8'));check(updates.version===version,'Versão do atualizador divergente');for(const e of Object.values(updates.platforms)){const bytes=fs.readFileSync(path.join(root,'dist',e.file));check(e.size===bytes.length&&e.sha256===hash(bytes),'Hash da atualização inválido');}const redirects=fs.readFileSync(path.join(out,'_redirects'),'utf8');for(const legacy of require('../resources/distribution.json').legacyTVLinks)if(!legacy.includes('-'+version+'-'))check(redirects.includes('/downloads/'+legacy+' /downloads/LangaTV-TV.apk 302'),'Link antigo do Downloader ausente');

const catalog=JSON.parse(fs.readFileSync(path.join(out,'data/manifest.json'),'utf8'));check(catalog.sources.length===0&&Object.values(catalog.catalogs).every(files=>files.length===0),'Catálogo pré-configurado encontrado');check(!files.some(f=>/\/(meta-|detail-|favorite-|info-)/.test(f.replaceAll('\\','/'))),'Catálogo antigo incluído');for(const name of ['source-store.js','source-worker.js','source-manager.js','source-welcome.js','source-manager.css'])check(fs.existsSync(path.join(out,name)),'Importação ausente: '+name);
