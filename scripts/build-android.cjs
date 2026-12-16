const fs=require('node:fs');const path=require('node:path');const cp=require('node:child_process');
const television=process.argv.includes('--tv');require('./tv-data.cjs').assertEmpty();
const releaseVersion=require('./version.cjs').version(),versionParts=releaseVersion.split('.').map(Number),androidVersionCode=versionParts[0]*10000+versionParts[1]*100+versionParts[2];
const root=path.resolve(__dirname,'..'),android=path.join(root,'mobile/android'),build=path.join(android,television?'build-tv':'build');
const locate=(dir,file)=>{for(const e of fs.readdirSync(dir,{withFileTypes:true})){const p=path.join(dir,e.name);if(e.isFile()&&e.name===file)return p;if(e.isDirectory()){const r=locate(p,file);if(r)return r;}}};
const java=locate(path.join(root,'.toolchains/jdk'),'java.exe'),javac=locate(path.join(root,'.toolchains/jdk'),'javac.exe'),keytool=locate(path.join(root,'.toolchains/jdk'),'keytool.exe'),jar=locate(path.join(root,'.toolchains/jdk'),'jar.exe');
const platform=locate(path.join(root,'.toolchains/platform'),'android.jar'),aapt=locate(path.join(root,'.toolchains/build-tools'),'aapt2.exe'),d8=locate(path.join(root,'.toolchains/build-tools'),'d8.jar'),signer=locate(path.join(root,'.toolchains/build-tools'),'apksigner.jar'),align=locate(path.join(root,'.toolchains/build-tools'),'zipalign.exe');
function run(exe,args,cwd=root){const r=cp.spawnSync(exe,args,{cwd,encoding:'utf8',maxBuffer:8*1048576,windowsHide:true});if(r.stdout)process.stdout.write(r.stdout);if(r.stderr)process.stderr.write(r.stderr);if(r.status!==0)throw new Error(path.basename(exe)+' falhou: '+r.status);}
fs.mkdirSync(build,{recursive:true});const assets=path.resolve(build,'assets');if(!assets.startsWith(path.resolve(android)+path.sep)||path.basename(assets)!=='assets')throw Error('Pasta de assets inválida');fs.rmSync(assets,{recursive:true,force:true});fs.mkdirSync(assets,{recursive:true});for(const entry of fs.readdirSync(path.join(root,'public'),{withFileTypes:true}))if(!entry.name.endsWith('.ico')){const src=path.join(root,'public',entry.name),dst=path.join(assets,entry.name);if(entry.isDirectory())fs.cpSync(src,dst,{recursive:true});else fs.copyFileSync(src,dst);}
fs.copyFileSync(require.resolve('hls.js/dist/hls.min.js'),path.join(assets,'hls.js'));const seed=JSON.parse(fs.readFileSync(path.join(root,'resources/empty-library.json'),'utf8'));seed.epg=[];if(television)seed.items=[];fs.writeFileSync(path.join(assets,'seed.json'),JSON.stringify(seed));
fs.writeFileSync(path.join(assets,'catalog-extras.json'),JSON.stringify({version:releaseVersion,items:[]}));
fs.copyFileSync(path.join(root,'resources/catalog-types.json'),path.join(assets,'catalog-types.json'));
fs.copyFileSync(path.join(root,'resources/distribution.json'),path.join(assets,'distribution.json'));
let app=fs.readFileSync(path.join(assets,'app.js'),'utf8');app=app.replace("['Android / Fire TV','APK ainda não gerado']","['Android / Fire TV','APK de desenvolvimento · teste físico pendente']").replace("['Windows 10/11 · 64 bits','Aplicativo desktop']","['Android 8+','Aplicativo Android']");app=app.replace('hydrateIcons(); }','hydrateIcons(); document.querySelectorAll(\'main [data-command="addon"],main [data-command="epg"]\').forEach(e=>{const p=e.closest(\'.panel\');if(p)p.remove();else e.remove();});document.querySelectorAll(\'main .section-heading\').forEach(e=>{if(e.textContent.trim()===\'Addons\')e.remove();}); }');
if(!television){const html=fs.readFileSync(path.join(assets,'index.html'),'utf8').replace('</head>','<script>window.LANGA_ANDROID_PHONE=true;</script></head>');fs.writeFileSync(path.join(assets,'index.html'),html);}
if(television){fs.copyFileSync(path.join(android,'tv-layout.css'),path.join(assets,'android-tv.css'));fs.cpSync(path.join(root,'samsung/data'),path.join(assets,'data'),{recursive:true});for(const name of ['cinema-tv.css','tv-home.js','playback-ui.js','tv.js','tv.css','remote.js','catalog.js','parsers.js'])fs.copyFileSync(path.join(root,'samsung',name),path.join(assets,name));let html=fs.readFileSync(path.join(root,'samsung/index.html'),'utf8').replace('<script src="$WEBAPIS/webapis/webapis.js"></script>','<script>window.LANGA_ANDROID_TV=true;</script>').replace('<html lang="pt-BR">','<html lang="pt-BR" class="android-tv">').replace('width=device-width,initial-scale=1','width=1280').replace('<link rel="stylesheet" href="langa-layout.css">','<link rel="stylesheet" href="android-tv.css">$&').replace('hls.min.js','hls.js').replace('</body>','<script src="updates.js"></script></body>');fs.writeFileSync(path.join(assets,'index.html'),html);}
fs.writeFileSync(path.join(assets,'app.js'),app);
const classes=path.join(build,'classes'),dex=path.join(build,'dex');fs.mkdirSync(classes,{recursive:true});fs.mkdirSync(dex,{recursive:true});
const sources=fs.readdirSync(path.join(android,'src/tv/langa/app')).filter(n=>n.endsWith('.java')).map(n=>path.join(android,'src/tv/langa/app',n));
run(javac,['-encoding','UTF-8','-source','8','-target','8','-classpath',platform,'-d',classes,...sources]);
run(jar,['cf',path.join(build,'classes.jar'),'-C',classes,'.']);
run(java,['-cp',d8,'com.android.tools.r8.D8','--lib',platform,'--min-api','26','--output',dex,path.join(build,'classes.jar')]);
const compiled=path.join(build,'res.zip');run(aapt,['compile','--dir',path.join(android,'res'),'-o',compiled]);
let manifest=fs.readFileSync(path.join(android,'AndroidManifest.xml'),'utf8').replace(/android:versionCode="\d+"/,'android:versionCode="'+androidVersionCode+'"').replace(/android:versionName="[^"]+"/,'android:versionName="'+releaseVersion+'"').replace('android:name=".MainActivity"','android:name="tv.langa.app.MainActivity"');
if(television)manifest=manifest.replace('package="tv.langa.app"','package="tv.langa.tv"').replace('android:authorities="tv.langa.app.updates"','android:authorities="tv.langa.tv.updates"').replace('android:screenOrientation="unspecified"','android:screenOrientation="landscape"');
else manifest=manifest.replace('<category android:name="android.intent.category.LEANBACK_LAUNCHER" />','').replace(' android:banner="@drawable/tv_banner"','');
const manifestFile=path.join(build,'AndroidManifest.xml');fs.writeFileSync(manifestFile,manifest);
const unsigned=path.join(build,'unsigned.apk');run(aapt,['link','-o',unsigned,'--manifest',manifestFile,'-I',platform,'-A',assets,'--min-sdk-version','26','--target-sdk-version','35',compiled]);
run(jar,['uf',unsigned,'-C',dex,'classes.dex']);
run(process.execPath,[path.join(root,'scripts/normalize-apk.cjs'),unsigned]);
const aligned=path.join(build,'aligned.apk');run(align,['-f','4',unsigned,aligned]);
if(process.argv.includes('--unsigned')){
 run(process.execPath,[path.join(root,'scripts/verify-android-assets.cjs'),aligned,assets]);
 console.log('APK de verificação sem assinatura: '+aligned);
 process.exit(0);
}
const keystore=path.join(android,'debug.keystore');if(!fs.existsSync(keystore))run(keytool,['-genkeypair','-keystore',keystore,'-storepass','android','-keypass','android','-alias','langatv-dev','-keyalg','RSA','-keysize','2048','-validity','10000','-dname','CN=LangaTV Development,O=LangaTV,C=BR']);
const output=path.join(root,`dist/LangaTV-${releaseVersion}-Android-${television?'TV':'Celular'}.apk`);fs.mkdirSync(path.dirname(output),{recursive:true});
run(java,['-jar',signer,'sign','--ks',keystore,'--ks-key-alias','langatv-dev','--ks-pass','pass:android','--key-pass','pass:android','--out',output,aligned]);run(java,['-jar',signer,'verify','--verbose',output]);
run(process.execPath,[path.join(root,'scripts/verify-android-assets.cjs'),output,assets]);
console.log('APK gerado: '+output+' ('+fs.statSync(output).size+' bytes)');
