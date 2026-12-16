const parentalPolicy=require('./public/parental-policy.js'),parentalCrypto=require('./lib/parental.cjs');
require('./public/catalog-types.js');
const http = require('node:http');
const fs = require('node:fs');
const fsp = fs.promises;
const path = require('node:path');
const crypto = require('node:crypto');
const { Readable } = require('node:stream');
const zlib = require('node:zlib');
const media = require('./lib/media.cjs');
const saimo = require('./lib/saimo.cjs');
const MIME = {'.ttf':'font/ttf','.txt':'text/plain; charset=utf-8','.png':'image/png', '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.css':'text/css; charset=utf-8', '.svg':'image/svg+xml', '.json':'application/json', '.webmanifest':'application/manifest+json' };
async function createServer({ dataDir = path.join(__dirname, '.data'), port = 0, codec, updater, seedFile = path.join(__dirname,'resources','empty-library.json'), syncIntervalMs=5*60000, startupDelayMs=15000 } = {}) {
  await fsp.mkdir(dataDir, { recursive: true });
  const stateFile = path.join(dataDir, codec ? 'library.bin' : 'library.json');
  let state = { version:1, sources:[], addons:[], items:[], epg:[], profiles:[{ id:'principal', name:'Principal', favorites:[], progress:{} }], activeProfile:'principal', settings:{ demo:false, volume:0.8, autoplay:true } };
  try { const buffer = await fsp.readFile(stateFile); state = JSON.parse(codec ? codec.decode(buffer) : buffer.toString()); } catch (e) { if (e.code !== 'ENOENT') throw new Error('Não foi possível ler a biblioteca. Os dados existentes foram preservados.'); }
  if(!state.profiles.some(p=>p.kids))state.profiles.push({id:'infantil',name:'Infantil',kids:true,favorites:[],progress:{}});
  let parentalUnlocked=false,parentalFailures=0,parentalRetryAt=0;
  let queue = Promise.resolve();
  const persist = () => { const snapshot = JSON.stringify(state); queue = queue.catch(()=>{}).then(async () => { await fsp.writeFile(stateFile + '.tmp', codec ? codec.encode(snapshot) : snapshot); await fsp.rename(stateFile + '.tmp', stateFile); }); return queue; };
  if(seedFile)try {const seed=JSON.parse(await fsp.readFile(seedFile,'utf8'));if(state.seedRevision!==seed.revision){const ids=new Set(seed.sources.map(s=>s.id));state.sources=state.sources.filter(s=>!ids.has(s.id)).concat(seed.sources);state.items=state.items.filter(i=>!ids.has(i.sourceId)||i.parentId&&seed.items.some(parent=>parent.id===i.parentId)).concat(seed.items);if(seed.epg.length)state.epg=seed.epg;state.seedRevision=seed.revision;await persist();}}catch(e){if(e.code!=='ENOENT')throw e;}
  if(state.settings.autoSync==null)state.settings.autoSync=true;
  let syncPromise;
  const refreshSaimo=async()=>{
    if(syncPromise)return syncPromise;
    syncPromise=(async()=>{let changed=false;for(const snapshot of [...state.sources].filter(s=>s.type.startsWith('saimo-'))){try{
      const loaded=snapshot.type==='saimo-channels'?await saimo.loadChannels(snapshot.url,snapshot.id):await saimo.loadMovies(snapshot.url,snapshot.id);
      const source=state.sources.find(s=>s.id===snapshot.id&&s.url===snapshot.url);if(!source)continue;
      const previous=state.items.filter(i=>i.sourceId===source.id&&i.parentId==null);
      if(JSON.stringify(previous)!==JSON.stringify(loaded.items)){const ids=new Set(loaded.items.map(i=>i.id));const episodes=state.items.filter(i=>i.sourceId===source.id&&ids.has(i.parentId));state.items=state.items.filter(i=>i.sourceId!==source.id).concat(loaded.items,episodes);source.updated=Date.now();changed=true;}
      source.index=loaded.index;source.count=loaded.items.length;source.warnings=loaded.warnings;source.lastChecked=Date.now();delete source.syncError;if(loaded.epg?.length)state.epg=loaded.epg;
    }catch(error){const source=state.sources.find(s=>s.id===snapshot.id);if(source){source.lastChecked=Date.now();source.syncError=error.message.replace(/https?:\/\/\S+/g,'[fonte]');}}}
      state.lastSync=Date.now();if(changed)state.libraryRevision=(state.libraryRevision||0)+1;await persist();return{changed};
    })().finally(()=>{syncPromise=null;});return syncPromise;
  };
  let secret = crypto.randomBytes(32); const session = crypto.randomBytes(32).toString('hex'); const exportKey = crypto.randomBytes(32).toString('hex');
  const exportAllowed = req => {const given=Buffer.from(String(req.headers['x-langa-export']||''));const expected=Buffer.from(exportKey);return given.length===expected.length&&crypto.timingSafeEqual(given,expected);};
  const sign = (url,headers) => {const h=headers?Buffer.from(JSON.stringify(headers)).toString('base64url'):'';return '/media?u=' + encodeURIComponent(url) +(h?'&h='+h:'')+ '&s=' + crypto.createHmac('sha256', secret).update(url+h).digest('hex');};
  const previousItemCount=state.items.length;state.settings.demo=false;state.items=state.items.filter(i=>!i.demo&&i.sourceId!=='demo');
  if(state.items.length!==previousItemCount)await persist();
  const allItems = () => state.items;
  const verifyParent=async password=>{if(Date.now()<parentalRetryAt)throw Error('Aguarde um minuto antes de tentar novamente.');const valid=await parentalCrypto.verify(password,state.settings.parentalSecret);if(valid)parentalFailures=0;else if(++parentalFailures>=5){parentalRetryAt=Date.now()+60000;parentalFailures=0;}return valid;};
  const profile = () => state.profiles.find(p => p.id === state.activeProfile) || state.profiles[0];
  const sourceInfo = () => state.sources.map(({id,name,type,updated,count,warnings,lastChecked,syncError})=>({id,name:type==='saimo-channels'?'Canais e rádios':type==='saimo-vod'?'Filmes e séries':name,type,updated,count,warnings,lastChecked,syncError}));
  const canView=item=>parentalPolicy.allowed(item,!!profile().kids,parentalUnlocked);
  const visibleItems=()=>allItems().filter(item=>canView(item.parentId?Object.assign({},item,{parentSeries:allItems().find(p=>p.id===item.parentId)}):item));
  const publicSettings=()=>{const {parentalSecret,...settings}=state.settings;return{...settings,parentalConfigured:!!parentalSecret,parentalUnlocked:parentalUnlocked&&!profile().kids};};
  const clientState = () => {const items=visibleItems(),ids=new Set(items.map(i=>i.id));return{...state,settings:publicSettings(),sources:sourceInfo(),addons:state.addons.map(({id,name,description,catalogs})=>({id,name,description,catalogs})),profiles:state.profiles.map(p=>({...p,favorites:p.favorites.filter(id=>ids.has(id)),progress:Object.fromEntries(Object.entries(p.progress).filter(([id])=>ids.has(id)))})),items:items.map(({url,sources,...item})=>({...item,...(sources?{sourceCount:sources.length}:{})})),epg:state.epg};};
  const exportSources = () => state.sources.flatMap(s=>{const name=String(s.name||'');if(['m3u','saimo-channels','saimo-vod'].includes(s.type)&&/^https?:\/\//i.test(s.url||''))return[{name,type:s.type,url:s.url}];if(s.type==='xtream'&&s.config?.server)return[{name,type:'xtream',server:s.config.server,username:s.config.username||'',password:s.config.password||''}];return[];});
  const send = (res, status, data) => {const payload=Buffer.from(JSON.stringify(data));const finish=(bytes,encoding)=>{if(res.destroyed)return;res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','Vary':'Accept-Encoding',...(encoding?{'Content-Encoding':encoding}:{})});res.end(bytes);};if(payload.length>131072&&res.req?.headers['accept-encoding']?.includes('gzip'))zlib.gzip(payload,{level:1},(error,compressed)=>finish(error?payload:compressed,error?undefined:'gzip'));else finish(payload);};
  const body = async req => { let size=0; const chunks=[]; for await (const chunk of req) { size+=chunk.length; if (size>40*1048576) throw new Error('Arquivo muito grande (máximo 40 MB).'); chunks.push(chunk); } return JSON.parse(Buffer.concat(chunks).toString() || '{}'); };
  const server = http.createServer(async (req,res) => {
    res.setHeader('X-Content-Type-Options','nosniff'); res.setHeader('Referrer-Policy','no-referrer');
    const host = req.headers.host;
    if (!host || host !== `127.0.0.1:${server.address().port}`) { res.writeHead(403); return res.end('Acesso local apenas.'); }
    const origin = `http://${host}`; const url = new URL(req.url, origin);
    try {
      if ((url.pathname.startsWith('/api/') || url.pathname === '/media') && !req.headers.cookie?.split('; ').includes('langa=' + session)) return send(res,403,{error:'Sessão inválida. Reabra o LangaTV.'});
      if (req.headers.origin && req.headers.origin !== origin) return send(res,403,{error:'Origem não autorizada.'});
      if(url.pathname==='/api/update'&&req.method==='GET')return send(res,200,updater?updater.status():{enabled:false});
      if(url.pathname.startsWith('/api/update/')&&req.method==='POST'){if(!updater)throw Error('Atualização disponível somente no aplicativo.');const command=url.pathname.slice('/api/update/'.length);if(!['check','download','install','cancel','skip'].includes(command))throw Error('Comando inválido');return send(res,200,await updater[command]());}
      if(url.pathname==='/api/parental')return send(res,200,{configured:!!state.settings.parentalSecret,unlocked:parentalUnlocked&&!profile().kids,kids:!!profile().kids});
      if (url.pathname === '/api/state' && req.method === 'GET') return send(res,200,clientState());
      if (url.pathname === '/api/sources/export' && req.method === 'GET') {if(!exportAllowed(req))return send(res,403,{error:'Acesso não autorizado.'});if(profile().kids||(state.settings.parentalSecret&&!parentalUnlocked))return send(res,403,{error:'Indisponível com o controle parental ativo.'});return send(res,200,{sources:exportSources()});}
      if (url.pathname === '/api/sync-status' && req.method === 'GET') return send(res,200,{revision:state.libraryRevision||0,lastSync:state.lastSync||0,syncing:!!syncPromise,sources:sourceInfo()});
      if (url.pathname === '/api/action' && req.method === 'POST') {
        const b = await body(req);
        switch (b.action) {
          case 'sync-now':await refreshSaimo();break;
          case 'source': {
            const sourceId = b.id || crypto.randomUUID(); const type = b.type;
            if (!['m3u','xtream','saimo-channels','saimo-vod'].includes(type)) throw new Error('Tipo de lista inválido.');
            let items; const source = {id:sourceId, name:String(b.name || 'Minha lista').slice(0,80), type, updated:Date.now()};
            if (type === 'm3u') { const result = b.text ? {text:b.text,url:undefined} : await media.fetchLimited(media.webUrl(b.url)); items = media.parseM3U(result.text,sourceId,result.url); if (!b.text) source.url = media.webUrl(b.url); }
            else if(type.startsWith('saimo-')) { source.url=saimo.folder(b.url); const loaded=type==='saimo-channels'?await saimo.loadChannels(source.url,sourceId):await saimo.loadMovies(source.url,sourceId);items=loaded.items;source.index=loaded.index;source.warnings=loaded.warnings;if(loaded.epg?.length)state.epg=loaded.epg; }
            else { source.config = { server:media.webUrl(b.server), username:String(b.username||''), password:String(b.password||'') }; items = await media.xtream(source.config,sourceId); }
            source.count = items.length;
            state.sources = state.sources.filter(s=>s.id!==sourceId).concat(source); state.items = state.items.filter(i=>i.sourceId!==sourceId).concat(items); break;
          }
          case 'refresh': {
            const source = state.sources.find(s=>s.id===b.id); if (!source) throw new Error('Lista não encontrada.');
            if (source.type === 'm3u' && !source.url) throw new Error('Reimporte o arquivo local para atualizar esta lista.');
            const result = source.type === 'm3u' ? await media.fetchLimited(source.url) : null;
            let items;
            if(source.type.startsWith('saimo-')){const loaded=source.type==='saimo-channels'?await saimo.loadChannels(source.url,source.id):await saimo.loadMovies(source.url,source.id);items=loaded.items;source.index=loaded.index;source.warnings=loaded.warnings;if(loaded.epg?.length)state.epg=loaded.epg;}
            else items = source.type === 'm3u' ? media.parseM3U(result.text,source.id,result.url) : await media.xtream(source.config,source.id);
            state.items = state.items.filter(i=>i.sourceId!==source.id).concat(items); source.count=items.length; source.updated=Date.now(); break;
          }
          case 'remove-source': state.sources=state.sources.filter(s=>s.id!==b.id); state.items=state.items.filter(i=>i.sourceId!==b.id); break;
          case 'favorite': { if(!allItems().some(i=>i.id===b.id)) throw new Error('Título não encontrado.'); const p=profile(); p.favorites=p.favorites.includes(b.id)?p.favorites.filter(id=>id!==b.id):p.favorites.concat(b.id); break; }
          case 'progress': { const p=profile(); if (Number.isFinite(b.time) && b.time>=0 && Number.isFinite(b.duration) && b.duration>0 && b.time<=b.duration) p.progress[b.id]={time:b.time,duration:b.duration,updated:Date.now()}; break; }
          case 'profile': { const name=String(b.name||'').trim().slice(0,40); if (!name) throw new Error('Digite um nome.'); if(state.profiles.length>=8) throw new Error('Limite de 8 perfis.'); const p={id:crypto.randomUUID(),name,favorites:[],progress:{}}; state.profiles.push(p); state.activeProfile=p.id; break; }
          case 'parental-setup': { if(state.settings.parentalSecret&&!await verifyParent(b.currentPassword))throw Error('Senha atual incorreta.'); state.settings.parentalSecret=await parentalCrypto.create(b.password);parentalUnlocked=false;secret=crypto.randomBytes(32);break;}
          case 'parental-unlock': {if(profile().kids)throw Error('Conteúdo adulto não está disponível no perfil infantil.');if(Date.now()<parentalRetryAt)throw Error('Aguarde um minuto antes de tentar novamente.');if(!await verifyParent(b.password)){throw Error('Senha incorreta.');}parentalUnlocked=true;parentalFailures=0;break;}
          case 'parental-lock': parentalUnlocked=false;secret=crypto.randomBytes(32);break;
          case 'rename-profile': { const p=state.profiles.find(p=>p.id===b.id); if(!p) throw new Error('Perfil não encontrado.'); const name=String(b.name||'').trim().slice(0,40); if(!name) throw new Error('Digite um nome.'); p.name=name; break; }
          case 'switch-profile': {const next=state.profiles.find(p=>p.id===b.id);if(next){if(next.kids&&!state.settings.parentalSecret)throw Error('Crie a senha em Configurações antes de usar o perfil infantil.');if(profile().kids&&!next.kids&&!await verifyParent(b.password))throw Error('Digite a senha do responsável para sair do perfil infantil.');state.activeProfile=b.id;parentalUnlocked=false;secret=crypto.randomBytes(32);}break;}
          case 'remove-profile': if(state.profiles.find(p=>p.id===b.id)?.kids)throw Error('O perfil infantil não pode ser removido.'); if(state.profiles.length<2) throw new Error('Mantenha ao menos um perfil.'); state.profiles=state.profiles.filter(p=>p.id!==b.id); if(!state.profiles.some(p=>p.id===state.activeProfile)) state.activeProfile=state.profiles[0].id; break;
          case 'settings': if(['off','balanced','aggressive'].includes(b.liveLatencyMode))state.settings.liveLatencyMode=b.liveLatencyMode;for(const key of ['autoplay','tvMode','autoSync']) if(typeof b[key]==='boolean') state.settings[key]=b[key]; if(Number.isFinite(b.volume)) state.settings.volume=Math.min(1,Math.max(0,b.volume)); break;
          case 'epg': { const text=b.text || (await media.fetchLimited(media.webUrl(b.url), {maxBytes:40*1048576})).text; const epg=media.parseEPG(text); if(!epg.length) throw new Error('Nenhuma programação atual ou futura foi encontrada neste XMLTV.'); state.epg=epg; break; }
          case 'addon': {
            const manifestUrl=media.webUrl(String(b.url||'').replace(/^stremio:\/\//,'https://')); const manifest=await media.json(manifestUrl);
            if(!manifest.id || !manifest.name || !Array.isArray(manifest.resources)) throw new Error('Manifest de addon inválido.');
            const addon={id:media.id(manifestUrl),name:String(manifest.name),description:String(manifest.description||''),manifestUrl,base:manifestUrl.replace(/\/manifest\.json(?:\?.*)?$/,''),catalogs:manifest.catalogs||[],resources:manifest.resources};
            if(addon.base===manifestUrl) throw new Error('Use o endereço completo terminado em /manifest.json.');
            state.addons=state.addons.filter(a=>a.id!==addon.id).concat(addon); break;
          }
          case 'remove-addon': state.addons=state.addons.filter(a=>a.id!==b.id); state.items=state.items.filter(i=>i.sourceId!==b.id); break;
          default: throw new Error('Ação desconhecida.');
        }
        state.libraryRevision=(state.libraryRevision||0)+1;await persist(); return send(res,200,b.compact?{ok:true}:clientState());
      }
      if (url.pathname === '/api/catalog') {
        const addon=state.addons.find(a=>a.id===url.searchParams.get('addon')); if(!addon) throw new Error('Addon não encontrado.');
        const catalog=addon.catalogs.find(c=>c.id===url.searchParams.get('catalog') && c.type===url.searchParams.get('type')); if(!catalog) throw new Error('Catálogo não encontrado.');
        const result=await media.json(`${addon.base}/catalog/${encodeURIComponent(catalog.type)}/${encodeURIComponent(catalog.id)}.json`);
        const items=(result.metas||[]).slice(0,1000).map(m=>({id:media.id(addon.id+m.id),metaId:m.id,sourceId:addon.id,name:String(m.name||'Sem título'),logo:m.poster||m.background||'',type:m.type==='series'?'series':'movie',group:catalog.name||'Addon',description:m.description||'',addon:true}));
        const ids=new Set(items.map(i=>i.id)); state.items=state.items.filter(i=>!ids.has(i.id)).concat(items); await persist(); return send(res,200,clientState());
      }
      if (url.pathname === '/api/episodes') {
        const item=allItems().find(i=>i.id===url.searchParams.get('id')); if(!item) throw new Error('Série não encontrada.');if(!canView(item))throw Error('Conteúdo bloqueado pelo controle parental.');
        let episodes=[];
        if(item.addon) { const addon=state.addons.find(a=>a.id===item.sourceId); const data=await media.json(`${addon.base}/meta/series/${encodeURIComponent(item.metaId)}.json`); episodes=(data.meta?.videos||[]).map(e=>({id:media.id(item.sourceId+e.id),sourceId:item.sourceId,metaId:e.id,name:e.title||e.name||'Episódio',season:e.season,episode:e.episode,addon:true,type:'movie',logo:e.thumbnail||item.logo})); }
        else { const source=state.sources.find(s=>s.id===item.sourceId); if(item.saimo&&source?.index)episodes=await saimo.loadEpisodes(source.url,item,source.index);else{if(!source?.config) throw new Error('Esta série já contém episódios individuais na lista.'); episodes=await media.xtreamEpisodes(source.config,item.seriesId,item.sourceId);} }
        episodes=episodes.map(e=>({...e,parentId:item.id}));const ids=new Set(episodes.map(i=>i.id)); state.items=state.items.filter(i=>!ids.has(i.id)).concat(episodes); await persist(); return send(res,200,{episodes:episodes.filter(canView).map(({url,sources,...e})=>e)});
      }
      if (url.pathname === '/api/play') {
        const item=allItems().find(i=>i.id===url.searchParams.get('id')); if(!item) throw new Error('Título não encontrado.');if(!canView(item.parentId?Object.assign({},item,{parentSeries:allItems().find(p=>p.id===item.parentId)}):item))throw Error('Conteúdo bloqueado pelo controle parental.');
        if(item.addon) { const addon=state.addons.find(a=>a.id===item.sourceId); const data=await media.json(`${addon.base}/stream/${item.type==='series'?'series':item.season!=null?'series':'movie'}/${encodeURIComponent(item.metaId)}.json`); const streams=(data.streams||[]).filter(s=>s.url && /^https?:\/\//.test(s.url)).map(s=>({name:s.name||s.title||'Assistir',url:sign(media.webUrl(s.url)),hls:/\.m3u8(?:\?|$)/i.test(s.url)})); if(!streams.length) throw new Error('Este addon não retornou streams HTTP. Torrents e Debrid ainda não são suportados no LangaTV.'); return send(res,200,{streams}); }
        if(item.sources?.length){const playable=item.sources.filter(s=>!s.unsupported&&!/\.mpd(?:\?|$)/i.test(s.url));if(!playable.length)throw new Error('As fontes deste título exigem DASH/ClearKey, ainda não suportado.');return send(res,200,{streams:playable.map(s=>({name:s.name+(s.quality?' · '+s.quality:''),url:sign(s.url,s.headers),hls:/\.m3u8(?:\?|$)/i.test(s.url)}))});}
        if(!item.url) throw new Error('Escolha um episódio primeiro.');
        return send(res,200,{streams:[{name:item.name,url:sign(item.url),hls:/\.m3u8(?:\?|$)/i.test(item.url)}]});
      }
      if (url.pathname === '/media') {
        const upstream=url.searchParams.get('u')||'';const h=url.searchParams.get('h')||''; const signature=url.searchParams.get('s')||''; const expected=crypto.createHmac('sha256',secret).update(upstream+h).digest('hex');
        if(signature.length!==expected.length || !crypto.timingSafeEqual(Buffer.from(signature),Buffer.from(expected))) return send(res,403,{error:'Stream inválido.'});
        const controller=new AbortController(); const timer=setTimeout(()=>controller.abort(),30000);
        res.on('close',()=>{ if(!res.writableEnded) controller.abort(); });
        let response;
        const supplied=h?JSON.parse(Buffer.from(h,'base64url').toString()):{};const headersForSource={};for(const key of ['Referer','User-Agent'])if(typeof supplied[key]==='string')headersForSource[key]=supplied[key];
        try { response=await fetch(media.webUrl(upstream),{headers:{'User-Agent':'LangaTV/1.0',...headersForSource,...(req.headers.range?{Range:req.headers.range}:{})},signal:controller.signal}); } finally { clearTimeout(timer); }
        if(!response.ok && response.status!==206) return send(res,502,{error:'A fonte de vídeo respondeu HTTP '+response.status});
        let type=response.headers.get('content-type')||'application/octet-stream';
        if(type==='application/octet-stream' && /\.mp4(?:\?|$)/i.test(response.url)) type='video/mp4';
        if(/mpegurl/i.test(type)||/\.m3u8(?:\?|$)/i.test(response.url)) {
          let text=''; for await(const chunk of response.body){text+=Buffer.from(chunk).toString();if(text.length>4*1048576)throw new Error('Manifest muito grande.');}
          res.writeHead(200,{'Content-Type':'application/vnd.apple.mpegurl','Cache-Control':'no-store'}); return res.end(media.rewriteHLS(text,response.url,u=>sign(u,headersForSource)));
        }
        const headers={'Content-Type':type,'Cache-Control':'no-store'}; for(const h of ['content-length','content-range','accept-ranges']) if(response.headers.get(h)) headers[h]=response.headers.get(h);
        res.writeHead(response.status,headers); Readable.fromWeb(response.body).on('error',()=>res.destroy()).pipe(res); return;
      }
      if(req.method!=='GET') return send(res,405,{error:'Método não permitido.'});
      const assets={'/parental-policy.js':'parental-policy.js','/parental-ui.js':'parental-ui.js','/episode-ui.js':'episode-ui.js','/catalog-grid.js':'catalog-grid.js','/langa-motion.js':'langa-motion.js','/langa-motion.css':'langa-motion.css','/langa-splash.js':'langa-splash.js','/langa-splash.css':'langa-splash.css','/OFL-SourceSans3.txt':'OFL-SourceSans3.txt','/SourceSans3-Regular.ttf':'SourceSans3-Regular.ttf','/SourceSans3-Semibold.ttf':'SourceSans3-Semibold.ttf','/langa-tokens.css':'langa-tokens.css','/langa-layout.css':'langa-layout.css','/langa-layout.js':'langa-layout.js','/split-text.bundle.js':'split-text.bundle.js','/playback-ui.js':'playback-ui.js','/player-skin.js':'player-skin.js','/player-skin.css':'player-skin.css','/menu-scroll.js':'menu-scroll.js','/live-latency.js':'live-latency.js','/support.js':'support.js','/support-pix.png':'support-pix.png','/support-config.json':'support-config.json','/cinema.css':'cinema.css','/cinema-hero.png':'cinema-hero.png','/cinema-native.js':'cinema-native.js','/rail.js':'rail.js','/catalog-types.js':'catalog-types.js','/tv-sync.js':'tv-sync.js','/tv-sync.css':'tv-sync.css','/tv-remote.js':'tv-remote.js','/tv-remote.css':'tv-remote.css','/vendor/qrcode.js':'vendor/qrcode.js','/vendor/jsQR.js':'vendor/jsQR.js','/vendor/LICENSE-qrcode-generator.txt':'vendor/LICENSE-qrcode-generator.txt','/vendor/LICENSE-jsqr.txt':'vendor/LICENSE-jsqr.txt','/':'index.html','/app':'index.html','/app.js':'app.js','/styles.css':'styles.css','/motion.css':'motion.css','/updates.js':'updates.js','/updates.css':'updates.css','/art.svg':'art.svg','/icon.svg':'icon.svg','/manifest.webmanifest':'manifest.webmanifest','/sw.js':'sw.js'};
      let file=assets[url.pathname]&&path.join(__dirname,'public',assets[url.pathname]);
      if(url.pathname==='/hls.js') file=require.resolve('hls.js/dist/hls.min.js');
      if(!file) return send(res,404,{error:'Página não encontrada.'});
      res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' https: http: data:; media-src 'self' blob:; connect-src 'self' https://langatv.guilhermelanga11.workers.dev wss://langatv.guilhermelanga11.workers.dev; worker-src 'self' blob:; object-src 'none'; base-uri 'self'; frame-ancestors 'none'");
      if(url.pathname==='/'||url.pathname==='/app') res.setHeader('Set-Cookie',`langa=${session}; HttpOnly; SameSite=Strict; Path=/`);
      res.writeHead(200,{'Content-Type':MIME[path.extname(file)]||'text/javascript','Cache-Control':'no-cache'}); fs.createReadStream(file).pipe(res);
    } catch(e) { if(!res.headersSent) send(res,400,{error:e.name==='TimeoutError'?'A fonte demorou demais. Tente novamente.':e.message?.replace(/https?:\/\/\S+/g,'[endereço da fonte]')||'Não foi possível concluir.'}); else res.destroy(); }
  });
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(port,'127.0.0.1',resolve);});
  const startupSync=setTimeout(()=>{if(state.settings.autoSync)refreshSaimo().catch(()=>{});},startupDelayMs);startupSync.unref();
  const periodicSync=setInterval(()=>{if(state.settings.autoSync)refreshSaimo().catch(()=>{});},syncIntervalMs);periodicSync.unref();
  return {server,url:`http://127.0.0.1:${server.address().port}`,exportKey,close:async()=>{clearTimeout(startupSync);clearInterval(periodicSync);await syncPromise;await queue;server.closeAllConnections();await new Promise(r=>server.close(r));}};
}
if(require.main===module) createServer({port:Number(process.env.PORT)||4780}).then(({url})=>console.log('LangaTV: '+url)).catch(e=>{console.error(e.message);process.exit(1);});
module.exports={createServer};
