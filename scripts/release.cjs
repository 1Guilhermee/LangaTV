const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process');
const root=path.resolve(__dirname,'..'),version=require('./version.cjs').syncVersion(process.argv[2]);
function run(exe,args){const result=cp.spawnSync(exe,args,{cwd:root,stdio:'inherit',windowsHide:true,shell:/\.bat$/i.test(exe)});if(result.status!==0)throw Error('Falhou: '+path.basename(exe)+' '+args.join(' '));}
const node=(script,...args)=>run(process.execPath,[path.join(root,script),...args]);
node('scripts/build-motion.cjs');node('scripts/test-roku-remote.cjs');node('scripts/prepare-tv.cjs','--fixture');run(process.execPath,['--test',...fs.readdirSync(path.join(root,'test')).filter(n=>n.endsWith('.test.cjs')).map(n=>path.join(root,'test',n))]);
node('scripts/prepare-tv.cjs');node('scripts/build-android.cjs');node('scripts/build-android.cjs','--tv');node('scripts/test-android-memory.cjs');node('scripts/test-native-sources.cjs');node('scripts/prepare-roku.cjs');node('node_modules/brighterscript/dist/cli.js','--project','roku/bsconfig.json');
node('node_modules/@webos-tools/cli/bin/ares-package.js','webos','-o','dist');fs.copyFileSync(path.join(root,`dist/tv.langa.player_${version}_all.ipk`),path.join(root,`dist/LangaTV-${version}-LG.ipk`));
run('C:\\tizen-studio\\tools\\ide\\bin\\tizen.bat',['package','-t','wgt','-s','TvSala','-o',path.join(root,'dist'),'--',path.join(root,'samsung')]);fs.copyFileSync(path.join(root,'dist/LangaTV.wgt'),path.join(root,`dist/LangaTV-${version}-Samsung.wgt`));
node('node_modules/electron-builder/cli.js','--win','nsis','portable','--x64','--publish','never');node('scripts/build-pages.cjs');node('scripts/verify-site.cjs');
node('scripts/package-site.cjs');
const crypto=require('node:crypto'),files=fs.readdirSync(path.join(root,'dist')).filter(n=>n.startsWith('LangaTV-'+version+'-')&&/\.(exe|apk|wgt|ipk|zip)$/.test(n));
fs.writeFileSync(path.join(root,`dist/SHA256SUMS-${version}.txt`),files.map(n=>crypto.createHash('sha256').update(fs.readFileSync(path.join(root,'dist',n))).digest('hex')+'  '+n).join('\n')+'\n');
console.log('Entrega '+version+' concluída com '+files.length+' arquivos.');
