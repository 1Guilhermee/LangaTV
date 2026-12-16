const { app, BrowserWindow, Menu, safeStorage, dialog, shell } = require('electron');
const path = require('node:path');
const { createServer } = require('./server.cjs');
const { createUpdater } = require('./lib/updater.cjs');
app.setName('LangaTV');
let service; let mainWindow;
if(!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance',()=>{if(mainWindow){if(mainWindow.isMinimized())mainWindow.restore();mainWindow.focus();}});
  app.whenReady().then(async()=>{
    Menu.setApplicationMenu(null);
    const codec = safeStorage.isEncryptionAvailable() ? {encode:s=>safeStorage.encryptString(s),decode:b=>safeStorage.decryptString(b)} : undefined;
    const updater=createUpdater({currentVersion:app.getVersion(),baseUrl:require('./resources/distribution.json').updateBaseUrl,cacheDir:path.join(app.getPath('userData'),'updates'),onInstall:async file=>{const error=await shell.openPath(file);if(error)throw Error(error);setTimeout(()=>app.quit(),750);}});
    service=await createServer({dataDir:app.getPath('userData'),codec,updater});
    const open=()=>{
      mainWindow=new BrowserWindow({width:1440,height:940,minWidth:360,minHeight:540,title:'LangaTV',icon:path.join(__dirname,'public','icon.ico'),backgroundColor:'#0e1013',autoHideMenuBar:true,webPreferences:{nodeIntegration:false,contextIsolation:true,sandbox:true}});
      mainWindow.webContents.setWindowOpenHandler(()=>({action:'deny'}));
      mainWindow.webContents.on('will-navigate',(event,url)=>{if(new URL(url).origin!==service.url)event.preventDefault();});
      mainWindow.loadURL(service.url+'/?lx='+service.exportKey);
    };
    open(); app.on('activate',()=>{if(BrowserWindow.getAllWindows().length===0)open();});
  }).catch(e=>{dialog.showErrorBox('LangaTV',e.message);app.quit();});
  app.on('window-all-closed',()=>{if(process.platform!=='darwin')app.quit();});
  app.on('before-quit',()=>{service?.server.closeAllConnections();service?.server.close();});
}
