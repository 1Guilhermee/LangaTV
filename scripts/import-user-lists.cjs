const fs=require('node:fs/promises');const path=require('node:path');const saimo=require('../lib/saimo.cjs');
(async()=>{
 const sources=[],items=[],epg=[];
 for(const [type,url,name] of [['saimo-channels','https://canais-saimo.pages.dev/','Canais Saimo'],['saimo-vod','https://filmes-saimo.pages.dev/','Filmes e séries Saimo']]){
  console.log('Importando '+name+'…');const id=type;const loaded=type==='saimo-channels'?await saimo.loadChannels(url,id):await saimo.loadMovies(url,id);
  sources.push({id,type,url,name,index:loaded.index,count:loaded.items.length,updated:Date.now(),warnings:loaded.warnings});items.push(...loaded.items);epg.push(...loaded.epg||[]);
  const counts={};for(const item of loaded.items)counts[item.type]=(counts[item.type]||0)+1;console.log(JSON.stringify({name,counts,warnings:loaded.warnings.length}));
 }
 const dest=path.join(__dirname,'../resources');await fs.mkdir(dest,{recursive:true});await fs.writeFile(path.join(dest,'user-library.json'),JSON.stringify({revision:'user-import-2026-11-24',sources,items,epg}));console.log('Biblioteca preparada: '+items.length+' itens.');
})().catch(e=>{console.error(e.message);process.exit(1);});
