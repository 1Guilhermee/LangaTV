// APK (Fire TV / Android TV): o servidor Java local repassa ao cliente de TV o status real da lista. Roda o LibraryServer de verdade na JVM.
'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const root=path.join(__dirname,'..');
function find(dir,end){if(!fs.existsSync(dir))return null;for(const e of fs.readdirSync(dir,{withFileTypes:true})){const p=path.join(dir,e.name);if(e.isDirectory()){const f=find(p,end);if(f)return f;}else if(p.endsWith(end))return p;}return null;}
const exe=process.platform==='win32'?'.exe':'',javac=find(path.join(root,'.toolchains/jdk'),path.join('bin','javac'+exe)),java=javac&&javac.replace(/javac(\.exe)?$/,'java$1'),jar=path.join(root,'.toolchains/json.jar');
test('APK: /api/source-fetch devolve o HTTP real da lista (403) e o tipo de erro, sem o endereço',{skip:!javac||!fs.existsSync(jar)?'JDK local ausente':false},()=>{
 // Compila e roda numa pasta temporária: não grava nada em .toolchains.
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'langa-source-fetch-'));try{
  const files=['test/native/Context.java','test/native/AssetManager.java','test/native/UpdateManager.java','mobile/android/src/tv/langa/app/LibraryServer.java','mobile/android/src/tv/langa/app/ParentalControl.java','mobile/android/src/tv/langa/app/LeanTvLibrary.java','test/native/SourceFetchError.java'];
  const built=cp.spawnSync(javac,['-encoding','UTF-8','-cp',jar,'-d',path.join(tmp,'out'),...files],{cwd:root,encoding:'utf8',windowsHide:true});assert.equal(built.status,0,built.stderr);
  // AssetManager de teste lê samsung/<nome> da pasta atual: os arquivos que o servidor abre ao iniciar (manifesto vazio versionado).
  fs.mkdirSync(path.join(tmp,'samsung/data'),{recursive:true});fs.copyFileSync(path.join(root,'samsung/data/manifest.json'),path.join(tmp,'samsung/data/manifest.json'));fs.writeFileSync(path.join(tmp,'samsung/index.html'),'<!doctype html><title>teste</title>');fs.writeFileSync(path.join(tmp,'samsung/seed.json'),JSON.stringify({sources:[],items:[],epg:[]}));fs.copyFileSync(path.join(root,'resources/catalog-types.json'),path.join(tmp,'samsung/catalog-types.json'));
  const ran=cp.spawnSync(java,['-Dlanga.testDir='+path.join(tmp,'data'),'-cp',path.join(tmp,'out')+path.delimiter+jar,'SourceFetchError'],{cwd:tmp,encoding:'utf8',windowsHide:true,timeout:60000});
  assert.equal(ran.status,0,ran.stdout+ran.stderr);assert.match(ran.stdout,/status real: HTTP 403/);
 }finally{fs.rmSync(tmp,{recursive:true,force:true});}});
// Sob carga, com memória de app de TV (192 MB): simultâneos (a), arquivos de 5/20/39 MB e 4 de 20 MB juntos (b), chunked, sem tamanho e gzip, inclusive gzip não pedido (d).
// (e) origem que anuncia o tamanho e cai no meio vira erro, e host inexistente não aparece no erro. O cenário (c), origem lenta por 20 e 35 s, roda à mão: java SourceFetchLoad c.
test('APK: /api/source-fetch repassa listas grandes em pedaços, sem estourar a memória, e descompacta gzip',{skip:!javac||!fs.existsSync(jar)?'JDK local ausente':false,timeout:300000},()=>{
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'langa-source-load-'));try{
  const files=['test/native/Context.java','test/native/AssetManager.java','test/native/UpdateManager.java','mobile/android/src/tv/langa/app/LibraryServer.java','mobile/android/src/tv/langa/app/ParentalControl.java','mobile/android/src/tv/langa/app/LeanTvLibrary.java','test/native/SourceFetchLoad.java'];
  const built=cp.spawnSync(javac,['-encoding','UTF-8','-cp',jar,'-d',path.join(tmp,'out'),...files],{cwd:root,encoding:'utf8',windowsHide:true});assert.equal(built.status,0,built.stderr);
  fs.mkdirSync(path.join(tmp,'samsung/data'),{recursive:true});fs.copyFileSync(path.join(root,'samsung/data/manifest.json'),path.join(tmp,'samsung/data/manifest.json'));fs.writeFileSync(path.join(tmp,'samsung/index.html'),'<!doctype html><title>teste</title>');fs.writeFileSync(path.join(tmp,'samsung/seed.json'),JSON.stringify({sources:[],items:[],epg:[]}));fs.copyFileSync(path.join(root,'resources/catalog-types.json'),path.join(tmp,'samsung/catalog-types.json'));
  const ran=cp.spawnSync(java,['-Xmx192m','-Dlanga.testDir='+path.join(tmp,'data'),'-cp',path.join(tmp,'out')+path.delimiter+jar,'SourceFetchLoad','a','b','d','e'],{cwd:tmp,encoding:'utf8',windowsHide:true,timeout:240000});
  assert.equal(ran.status,0,ran.stdout+ran.stderr);assert.doesNotMatch(ran.stdout,/FALHA/);assert.match(ran.stdout,/39 MB/);
 }finally{fs.rmSync(tmp,{recursive:true,force:true});}});
