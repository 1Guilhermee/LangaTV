// Catálogo das TVs (samsung/data, webos/data): versionado sempre vazio.
// reset(): volta ao estado vazio. assertEmpty(): trava para release/build/site.
'use strict';
const fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..');
const FOLDERS=['samsung/data','webos/data'];
const EMPTY={version:2,sources:[],catalogs:{live:[],radio:[],movie:[],series:[],anime:[],dorama:[]}};
const GENERATED=/^(catalog-|meta-|detail-|favorite-|legacy-|info-).*\.json$/;

function isEmpty(manifest){
 if(!manifest||!Array.isArray(manifest.sources)||manifest.sources.length)return false;
 const catalogs=manifest.catalogs||{};
 return Object.keys(catalogs).every(k=>Array.isArray(catalogs[k])&&catalogs[k].length===0);
}
function reset(){
 for(const folder of FOLDERS){
  const dir=path.join(root,folder);
  if(!fs.existsSync(dir))continue;
  for(const name of fs.readdirSync(dir))if(GENERATED.test(name))fs.unlinkSync(path.join(dir,name));
  fs.writeFileSync(path.join(dir,'manifest.json'),JSON.stringify(EMPTY));
 }
}
function assertEmpty(){
 const filled=[];
 for(const folder of FOLDERS){
  const file=path.join(root,folder,'manifest.json');
  let manifest=null;
  try{manifest=JSON.parse(fs.readFileSync(file,'utf8'));}catch(e){filled.push(folder+'/manifest.json (ilegível)');continue;}
  if(!isEmpty(manifest))filled.push(folder+'/manifest.json');
  if(fs.readdirSync(path.join(root,folder)).some(n=>GENERATED.test(n)))filled.push(folder+' (arquivos de catálogo gerados)');
 }
 if(filled.length){
  console.error('Bloqueado: o catálogo da TV precisa estar vazio antes de empacotar ou publicar: '+filled.join(', ')+'. Rode: node scripts/tv-data.cjs --reset');
  process.exit(1);
 }
}
module.exports={reset,assertEmpty,isEmpty,EMPTY};
if(require.main===module){
 if(process.argv.includes('--reset')){reset();console.log('Catálogo da TV vazio.');}
 else assertEmpty();
}
