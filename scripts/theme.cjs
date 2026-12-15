const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'), t=require('../resources/brand-tokens.json');
const names={surface1:'s1',surface2:'s2',surface3:'s3',text:'tx',text2:'tx2',text3:'tx3',accent:'ac',accentHi:'ac-hi',accentInk:'ac-ink'};
const css=[],brs=['function theme151() as object',' return {'];
for(const [key,value] of Object.entries(t)){
 const name=names[key]||key;
 css.push('--lt-'+name+':'+value+';--'+name+':var(--lt-'+name+');');
 brs.push('  '+key+': "0x'+value.slice(1)+'FF"');
}
const fonts=['Regular','Semibold'].map((name,i)=>'@font-face{font-family:"Source Sans 3";font-weight:'+(i?600:400)+';font-display:swap;src:url("SourceSans3-'+name+'.ttf") format("truetype")}').join('\n');
fs.writeFileSync(path.join(root,'public/langa-tokens.css'),fonts+'\n'+fs.readFileSync(path.join(root,'resources/theme.css'),'utf8').replace('/* COLORS */',css.join('\n')));
fs.writeFileSync(path.join(root,'roku/components/Theme151.brs'),brs.concat([' }','end function','']).join('\n'));
