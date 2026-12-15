const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const create=require('../public/playback-ui.js');
test('HUD: três linhas, barra, despertar e painel',()=>{
 const {document}=require('linkedom').parseHTML('<div id="controls"><button id="toggle"></button><button id="next"></button><button id="back"></button></div>');
 const el=id=>document.getElementById(id),focus=b=>document.activeElement=b;
 let delta=0,panel=false;
 const ui=create({document,focus,autoHide:true,active:()=>true,paused:()=>false,live:()=>false,position:()=>({time:1,duration:60}),seek:d=>delta+=d,setTimeout:()=>1,clearTimeout:()=>{}});
 ui.bind({rows:()=>[[el('back')],[el('playback-seek')],[el('toggle'),el('next')]],panelOpen:()=>panel,panelKey:(_,back)=>{if(back)panel=false;}});
 const press=keyCode=>ui.handle({keyCode,preventDefault(){}});
 ui.ready();focus(el('toggle'));press(39);assert.equal(document.activeElement.id,'next');assert.equal(delta,0);
 press(38);press(37);assert.equal(delta,-10);press(38);assert.equal(document.activeElement.id,'back');
 press(40);press(40);assert.equal(document.activeElement.id,'toggle');
 panel=true;press(39);assert.equal(document.activeElement.id,'toggle');press(461);assert.equal(panel,false);
 press(10009);assert.ok(ui.isHidden());press(13);assert.ok(!ui.isHidden());
});
test('trocar fonte mantém a sessão do player',()=>{
 const js=fs.readFileSync('samsung/tv.js','utf8');
 const ctx={current:{sources:[{},{}]},sourceIndex:0,playing:true,savePlayback(){},play(){},stop(){assert.fail('stop');}};
 vm.runInNewContext(js.slice(js.indexOf('function selectSource('),js.indexOf('function stop()'))+';selectSource(1)',ctx);
 assert.equal(ctx.sourceIndex,1);assert.ok(ctx.playing);
 assert.doesNotMatch(js.slice(js.indexOf('function play()'),js.indexOf('function toggle(')),/\bstop\(\)/);
});
