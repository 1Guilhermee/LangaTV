const fs=require('node:fs');const fsp=fs.promises;const path=require('node:path');const {Readable}=require('node:stream');const {pipeline}=require('node:stream/promises');
const root=path.join(__dirname,'../.toolchains');
async function download(url,name){const dest=path.join(root,name);if(fs.existsSync(dest)&&fs.statSync(dest).size>100000)return;const r=await fetch(url);if(!r.ok)throw new Error(name+': HTTP '+r.status);await pipeline(Readable.fromWeb(r.body),fs.createWriteStream(dest));console.log('Downloaded '+name+' ('+fs.statSync(dest).size+' bytes)');}
(async()=>{await fsp.mkdir(root,{recursive:true});
 const meta=await(await fetch('https://api.adoptium.net/v3/assets/latest/17/hotspot?architecture=x64&image_type=jdk&os=windows&vendor=eclipse')).json();
 const xml=await(await fetch('https://dl.google.com/android/repository/repository2-1.xml')).text();
 const pkg=name=>{const escaped=name.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');const m=xml.match(new RegExp('<remotePackage path="'+escaped+'"[\\s\\S]*?</remotePackage>'));if(!m)throw new Error('Android package not found: '+name);const archives=[...m[0].matchAll(/<archive>([\s\S]*?)<\/archive>/g)].map(x=>x[1]);const selected=archives.find(a=>a.includes('<host-os>windows</host-os>'))||archives.find(a=>!a.includes('<host-os>'));return selected.match(/<url>([^<]+)<\/url>/)[1];};
 await Promise.all([download(meta[0].binary.package.link,'jdk.zip'),download('https://dl.google.com/android/repository/'+pkg('platforms;android-35'),'platform.zip'),download('https://dl.google.com/android/repository/'+pkg('build-tools;35.0.0'),'build-tools.zip')]);
})().catch(e=>{console.error(e.message);process.exit(1);});
