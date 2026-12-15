// Roda os testes e, no fim (passando ou falhando), devolve samsung/data e webos/data ao estado vazio.
'use strict';
const fs=require('node:fs'),path=require('node:path'),{spawnSync}=require('node:child_process');
const dir=path.join(__dirname,'../test');
const files=fs.readdirSync(dir).filter(n=>n.endsWith('.test.cjs')).sort().map(n=>path.join('test',n));
let status=1;
try{
 const r=spawnSync(process.execPath,['--test',...files],{stdio:'inherit',cwd:path.join(__dirname,'..')});
 status=r.status===null?1:r.status;
}finally{
 require('./tv-data.cjs').reset();
}
process.exit(status);
