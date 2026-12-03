const fs=require('node:fs'),path=require('node:path');const root=path.resolve(__dirname,'..');
const version=()=>JSON.parse(fs.readFileSync(path.join(root,'package.json'),'utf8')).version;
function syncVersion(next=version()){
 if(!/^\d+\.\d+\.\d+$/.test(next))throw Error('Use uma versão como 1.2.2');
 const parts=next.split('.').map(Number);for(const file of ['package.json','package-lock.json']){const p=path.join(root,file),obj=JSON.parse(fs.readFileSync(p,'utf8'));obj.version=next;if(obj.packages?.[''])obj.packages[''].version=next;fs.writeFileSync(p,JSON.stringify(obj,null,2)+'\n');}
 const edit=(file,fn)=>{const p=path.join(root,file);fs.writeFileSync(p,fn(fs.readFileSync(p,'utf8')));};
 edit('samsung/config.xml',s=>s.replace(/version="\d+\.\d+\.\d+"/,'version="'+next+'"'));
 edit('samsung/tv.js',s=>s.replace(/var VERSION='[^']+'/,"var VERSION='"+next+"'").replace(/;VERSION='[^']+';/,';'));
 edit('roku/manifest',s=>s.replace(/major_version=\d+/,`major_version=${parts[0]}`).replace(/minor_version=\d+/,`minor_version=${parts[1]}`).replace(/build_version=\d+/,`build_version=${String(parts[2]).padStart(5,'0')}`));
 edit('roku/bsconfig.json',s=>{const o=JSON.parse(s);o.outFile=`../dist/LangaTV-${next}-Roku.zip`;return JSON.stringify(o,null,2)+'\n';});
 edit('roku/components/MainScene.brs',s=>s.replace(/LangaTV \d+\.\d+(?:\.\d+)? · Roku/,'LangaTV '+next+' · Roku'));
 edit('public/app.js',s=>s.replace(/Versão \d+\.\d+\.\d+/g,'Versão '+next));
 edit('public/index.html',s=>s.replace(/<span>\d+\.\d+(?:\.\d+)? · Feito para você/,'<span>'+next+' · Feito para você'));
 return next;
}
module.exports={version,syncVersion};if(require.main===module)console.log('Versão unificada: '+syncVersion(process.argv[2]));
