const test=require('node:test'),assert=require('node:assert'),fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process');
const root=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
const version=JSON.parse(read('package.json')).version;

test('1.5.0: versão ativa sincronizada e código Android maior que o da 1.4.1',()=>{
 const [a,b,c]=version.split('.').map(Number);assert.ok(a*10000+b*100+c>10401);
 assert.match(read('samsung/config.xml'),new RegExp('version="'+version.replace(/\./g,'\\.')+'"'));
 assert.ok(read('public/app.js').includes('Versão '+version));assert.ok(read('public/index.html').includes(version+' · Feito para você'));
 assert.match(read('roku/manifest'),new RegExp('minor_version='+b));
});

test('1.5.0: tokens do design carregados por todos os shells e servidos pelos servidores locais',()=>{
 for(const f of ['public/index.html','browser/index.html','samsung/index.html'])assert.ok(read(f).includes('href="langa-tokens.css"'),f);
 assert.ok(read('server.cjs').includes("'/langa-tokens.css':'langa-tokens.css'"));
 assert.ok(read('mobile/android/src/tv/langa/app/LibraryServer.java').includes('"langa-tokens.css"'));
 for(const f of ['scripts/prepare-tv.cjs','scripts/build-pages.cjs'])assert.ok(read(f).includes("'langa-tokens.css'"),f);
 const html=read('public/index.html'),allow=read('server.cjs');
 for(const [,href] of html.matchAll(/<link rel="stylesheet" href="\/?([^"]+\.css)"/g))assert.ok(allow.includes("'"+href+"'")||allow.includes('.css'),href);
});

test('1.5.0: migração de paleta concluída e idempotente',()=>{
 const r=cp.spawnSync(process.execPath,[path.join(root,'scripts/recolor-palette.cjs'),'--check'],{encoding:'utf8'});
 assert.strictEqual(r.status,0,r.stdout);
 const {recolor}=require('../scripts/recolor-palette.cjs');
 assert.strictEqual(recolor('#8ce8b9'),'#7ea1ff');assert.strictEqual(recolor('#ff7b7b'),'#ff7b7b');
 assert.strictEqual(recolor(recolor('a{color:#103b32}',true),true),recolor('a{color:#103b32}',true));
 assert.strictEqual(recolor('href="#add"',false),'href="#add"');
});

test('1.5.0: logo preserva o desenho original e usa os tokens',()=>{
 const t=require('../resources/brand-tokens.json'),svg=read('public/icon.svg');
 assert.ok(svg.includes('M56 48h48v112h96v48H56zM152 40l64 36-64 36z'));assert.ok(svg.includes(t.accentHi)&&svg.includes(t.surface1));
 for(const n of ['logo-mark.svg','logo-mark-maskable.svg','logo-mark-mono-white.svg','logo-horizontal.svg'])assert.ok(fs.existsSync(path.join(root,'resources/brand',n)),n);
 assert.ok(read('mobile/android/res/drawable/langatv.xml').includes(t.accentHi));
 const lum=h=>{const c=[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255).map(v=>v<=.03928?v/12.92:((v+.055)/1.055)**2.4);return .2126*c[0]+.7152*c[1]+.0722*c[2];};
 const ratio=(a,b)=>{const[x,y]=[lum(a),lum(b)].sort((p,q)=>q-p);return(x+.05)/(y+.05);};
 assert.ok(ratio(t.accentHi,t.surface1)>=4.5);assert.ok(ratio(t.accentHi,t.bg)>=4.5);assert.ok(ratio('#ffffff',t.accent)>=4.5);assert.ok(ratio(t.text,t.bg)>=4.5);
});

test('1.5.0: Downloader preserva código, alias fixo e redirecionamento da 1.4.1',()=>{
 const d=require('../resources/distribution.json');assert.strictEqual(d.downloaderCode,'2164675');
 assert.ok(d.legacyTVLinks.includes('LangaTV-1.4.1-Android-TV.apk'));
 const pages=read('scripts/build-pages.cjs');assert.ok(pages.includes("'downloads/LangaTV-TV.apk'"));assert.ok(pages.includes("/downloads/LangaTV-TV.apk 302"));
 assert.match(read('mobile/android/AndroidManifest.xml'),/package="tv\.langa\.app"/);
});
