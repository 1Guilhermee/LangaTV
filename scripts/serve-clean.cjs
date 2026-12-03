// Starts the desktop shell (public/) with an empty, throwaway data folder for clean-session previews.
const os=require('node:os'),fs=require('node:fs'),path=require('node:path');
const {createServer}=require('../server.cjs');
const dataDir=fs.mkdtempSync(path.join(os.tmpdir(),'langatv-clean-'));
createServer({dataDir,port:Number(process.env.PORT)||4781}).then(s=>console.log('LangaTV limpo em',s.url||('porta '+(process.env.PORT||4781)),'dados:',dataDir));
