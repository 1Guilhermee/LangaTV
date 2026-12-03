// LangaTV 1.5.0 — logo original (L + triângulo de play, grade 256) recolorida pelos tokens.
// Gera variantes em resources/brand e atualiza ícones/cores nativas. Idempotente.
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),t=require('../resources/brand-tokens.json');
const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
const MARK='M56 48h48v112h96v48H56zM152 40l64 36-64 36z'; // desenho original, viewBox 256
const markSvg=(bg,fg,{rx=56,pad=0}={})=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">${bg?`<rect width="256" height="256" rx="${rx}" fill="${bg}"/>`:''}<path transform="translate(${128-128*(1-pad)} ${128-128*(1-pad)}) scale(${1-pad})" d="${MARK}" fill="${fg}"/></svg>\n`;
const word=(fg,tv)=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 200"><rect x="0" y="0" width="200" height="200" rx="44" fill="${t.surface1}"/><path transform="scale(.78125)" d="${MARK}" fill="${t.accentHi}"/><text x="232" y="134" font-family="'Segoe UI',Inter,Arial,sans-serif" font-size="104" font-weight="700" letter-spacing="-3" fill="${fg}">Langa<tspan font-weight="350" fill="${tv}">TV</tspan></text></svg>\n`;
const out=path.join(root,'resources/brand');fs.mkdirSync(out,{recursive:true});
const files={
 'logo-mark.svg':markSvg(t.surface1,t.accentHi),
 'logo-mark-accent.svg':markSvg(t.accent,'#ffffff'),
 'logo-mark-maskable.svg':markSvg(t.surface1,t.accentHi,{rx:0,pad:.2}),
 'logo-mark-mono-white.svg':markSvg(null,'#ffffff'),
 'logo-mark-mono-dark.svg':markSvg(null,t.bg),
 'logo-horizontal.svg':word(t.text,t.accentHi),
 'logo-horizontal-light.svg':word(t.bg,t.accent).replace(`fill="${t.surface1}"`,`fill="${t.bg}"`)
};
for(const [n,s] of Object.entries(files))fs.writeFileSync(path.join(out,n),s);
fs.writeFileSync(path.join(root,'public/icon.svg'),markSvg(t.surface1,t.accentHi).replace(/\n$/,''));
// Android (vector drawables)
const hex=h=>h.toLowerCase();
fs.writeFileSync(path.join(root,'mobile/android/res/drawable/langatv.xml'),`<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="108dp" android:height="108dp" android:viewportWidth="256" android:viewportHeight="256"><path android:fillColor="${hex(t.surface1)}" android:pathData="M0,0h256v256h-256z"/><path android:fillColor="${hex(t.accentHi)}" android:pathData="M56,48h48v112h96v48h-144zM152,40l64,36 -64,36z"/></vector>\n`);
fs.writeFileSync(path.join(root,'mobile/android/res/drawable/tv_banner.xml'),`<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="320dp" android:height="180dp" android:viewportWidth="320" android:viewportHeight="180"><path android:fillColor="${hex(t.surface1)}" android:pathData="M0,0h320v180h-320z"/><path android:fillColor="${hex(t.accentHi)}" android:pathData="M90,35h30v80h95v30h-125zM180,35l50,30 -50,30z"/></vector>\n`);
// Cores RGB em geradores e código nativo
const sub=(f,re,to)=>{const p=path.join(root,f),s=fs.readFileSync(p,'utf8'),n=s.replace(re,to);fs.writeFileSync(p,n);};
const [br,bgc,bb]=rgb(t.bg),[sr,sg,sb]=rgb(t.surface1),[ar,ag,ab]=rgb(t.accentHi);
sub('scripts/make-icon.cjs',/const bg=\[[\d,]+\],fg=\[[\d,]+\]/,`const bg=[${sr},${sg},${sb}],fg=[${ar},${ag},${ab}]`);
sub('scripts/prepare-roku.cjs',/l\|\|tri\?\[[\d,]+\]:\[[\d,]+\]/,`l||tri?[${ar},${ag},${ab}]:[${br},${bgc},${bb}]`);
sub('scripts/prepare-roku.cjs',/a=\[7,61,52\],b=\[22,117,88\]/,'a=[29,33,40],b=[42,100,245]');
sub('scripts/build-pages.cjs',/background_color:'#[0-9a-f]{6}',theme_color:'#[0-9a-f]{6}'/,`background_color:'${t.bg}',theme_color:'${t.bg}'`);
sub('desktop.cjs',/backgroundColor:'#[0-9a-f]{6}'/,`backgroundColor:'${t.bg}'`);
sub('mobile/android/src/tv/langa/app/MainActivity.java',/Color\.rgb\(7,27,27\)/g,`Color.rgb(${br},${bgc},${bb})`);
console.log('Marca gerada: '+Object.keys(files).length+' variantes em resources/brand');
