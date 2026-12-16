const test=require('node:test'),assert=require('node:assert'),fs=require('node:fs'),cp=require('node:child_process');
test('Roku: parsers M3U/Xtream, limpeza de tmp:, índice e uma tarefa por vez',()=>{
  const task=fs.readFileSync('roku/components/CatalogTask.brs','utf8');
  const start=task.indexOf('function requestText('),end=task.indexOf('\nfunction rows(');
  const scene=fs.readFileSync('roku/components/MainScene.brs','utf8');
  const plan=scene.slice(scene.indexOf('function taskPlan('),scene.indexOf('\nfunction hasSources('));
  assert.ok(start>0&&end>start&&plan.length>0);
  fs.mkdirSync('.data',{recursive:true});
  // M3U grande fictício (mais de 20000 itens, vários blocos de 256 KB) e categoria Xtream grande.
  const lines=['#EXTM3U'];
  for(let i=0;i<21000;i++){lines.push('#EXTINF:-1 tvg-logo="http://example.com/l/'+i+'.png" group-title="Notícias",Canal ação '+i,'http://example.com/live/'+i+'.m3u8');if(i===0)lines.push('#EXTINF:-1 group-title="Notícias",Canal ação 0','http://example.com/live/0b.m3u8');}
  fs.writeFileSync('.data/roku-big.m3u',lines.join('\r\n')+'\r\n');
  fs.writeFileSync('.data/roku-xtream-big.json',JSON.stringify(Array.from({length:20500},(_,i)=>({stream_id:i+1,name:'Canal '+i,category_id:'1'}))));
  const file='.data/roku-sources-under-test.brs';
  fs.writeFileSync(file,task.slice(0,start)+task.slice(end)+'\n'+plan);
  const r=cp.spawnSync(process.execPath,['node_modules/@rokucommunity/brs/bin/cli.js','roku/components/ParentalPolicy.brs','roku/components/SourceParsers.brs',file,'test/roku-sources.brs'],{encoding:'utf8',windowsHide:true,timeout:600000});
  assert.ok(r.status===0&&r.stdout.includes('ROKU_SOURCES_OK'),(r.stdout||'').split('\n').filter(l=>/FAIL|rror/.test(l)).join('\n')+(r.stderr||''));
});
test('Roku: um único observer de position e nomes fixos em tmp:',()=>{
  const scene=fs.readFileSync('roku/components/MainScene.brs','utf8'),task=fs.readFileSync('roku/components/CatalogTask.brs','utf8');
  assert.strictEqual((scene.match(/ObserveField\("position"/g)||[]).length,1);
  assert.ok(!/AsSeconds\(\)\.ToStr\(\)\s*\n[\s\S]*"user-" \+ stamp/.test(task));
  assert.ok(scene.includes('"Adicionar por URL"')&&scene.includes('"Adicionar lista M3U"')&&scene.includes('"Adicionar Xtream Codes"'));
  assert.ok(scene.includes('Sua biblioteca está vazia. Escolha URL, M3U ou Xtream Codes para começar.'));
  assert.ok(!/print[^\n]*password/i.test(scene+task));
});
