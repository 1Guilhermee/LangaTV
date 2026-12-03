// LangaTV 1.5.0 — migra a paleta verde-marinho legada para os tokens do novo design
// (grafite, branco suave, azul elétrico). Idempotente: cores já migradas ficam fora das faixas.
// Uso: node scripts/recolor-palette.cjs [--check]
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),tokens=require('../resources/brand-tokens.json');
const exact={'#8ce8b9':tokens.accentHi,'#7ce8ba':tokens.accentHi,'#8ee7bc':tokens.accentHi,'#071b1b':tokens.bg,'#001b18':tokens.bg,'#092c2b':tokens.surface1,'#00251b':tokens.accentInk,'#062a24':tokens.accentInk,'#f6f4e9':tokens.text,'#f0f5ed':tokens.text,'#edf7f3':tokens.text};
const hex=n=>Math.round(Math.max(0,Math.min(255,n))).toString(16).padStart(2,'0');
function hsl(r,g,b){r/=255;g/=255;b/=255;const mx=Math.max(r,g,b),mn=Math.min(r,g,b),l=(mx+mn)/2;let h=0,s=0;if(mx!==mn){const d=mx-mn;s=l>.5?d/(2-mx-mn):d/(mx+mn);h=mx===r?(g-b)/d+(g<b?6:0):mx===g?(b-r)/d+2:(r-g)/d+4;h*=60;}return[h,s,l];}
function rgb(h,s,l){const k=n=>(n+h/30)%12,a=s*Math.min(l,1-l),f=n=>l-a*Math.max(-1,Math.min(k(n)-3,9-k(n),1));return[f(0)*255,f(8)*255,f(4)*255];}
function map(r,g,b){const[h,s,l]=hsl(r,g,b);
 if(l>=.78&&h>=40&&h<=200&&s<.75)return rgb(216,.14,Math.min(l,.95));          // texto claro / creme -> branco suave
 if(h<70||h>200)return null;                                                    // vermelhos, dourados, azuis: preservados
 if(s>=.35&&l>=.42)return rgb(223,Math.min(1,s+.15),l);                         // destaques verdes -> azul elétrico
 return rgb(218,Math.min(s,.14),Math.max(.04,l*.92));}                          // fundos/linhas -> grafite
const toHex=c=>'#'+c.map(hex).join(''),rgbOf=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
function recolor(text,css){
 if(css)text=text.replace(/#([0-9a-fA-F]{8}|[0-9a-fA-F]{3})\b/g,(m,v)=>{const k=v.length===3?v.split('').map(x=>x+x).join(''):v.slice(0,6),alpha=v.length===8?v.slice(6):'';const c=exact['#'+k.toLowerCase()]?rgbOf(exact['#'+k.toLowerCase()]):map(...[0,2,4].map(i=>parseInt(k.slice(i,i+2),16)));return c?toHex(c)+alpha:m;});
 return text.replace(/#[0-9a-fA-F]{6}\b/g,m=>{const k=m.toLowerCase();if(exact[k])return exact[k];const n=[1,3,5].map(i=>parseInt(k.slice(i,i+2),16)),c=map(...n);return c?toHex(c):m;})
 .replace(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/g,(m,r,g,b)=>{const c=map(+r,+g,+b);return c?m.replace(/\d+\s*,\s*\d+\s*,\s*\d+/,c.map(Math.round).join(',')):m;});}
const targets=['public','browser','samsung','mobile/android','roku/components'],skip=/langa-tokens\.css|split-text\.bundle|hls(\.min)?\.js|catalog-types|\.min\.js$/;
let changed=[];if(require.main===module)for(const dir of targets)for(const name of fs.readdirSync(path.join(root,dir))){if(!/\.(css|js|html|xml|brs|webmanifest)$/.test(name)||skip.test(name))continue;const p=path.join(root,dir,name),before=fs.readFileSync(p,'utf8'),after=recolor(before,/\.css$/.test(name));if(after!==before){changed.push(dir+'/'+name);if(!process.argv.includes('--check'))fs.writeFileSync(p,after);}}
module.exports={recolor};
if(require.main===module){console.log((process.argv.includes('--check')?'Pendentes: ':'Recoloridos: ')+changed.length);changed.forEach(f=>console.log(' '+f));if(process.argv.includes('--check')&&changed.length)process.exitCode=1;}
