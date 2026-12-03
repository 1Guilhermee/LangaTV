const {test}=require('node:test');
const assert=require('node:assert/strict');
const {parseM3U,parseEPG,xmlDate,rewriteHLS,webUrl,xtream,xtreamEpisodes}=require('../lib/media.cjs');
const http=require('node:http');
test('M3U preserves quoted commas, resolves relative URLs and classifies media',()=>{
  const data='\uFEFF#EXTM3U\r\n#EXTINF:-1 tvg-id="news" group-title="Notícias, Brasil" tvg-logo="https://example.org/l.png",Canal Notícias\r\n/live/a.m3u8\r\n#EXTINF:-1 group-title="Filmes",Filme A\nhttps://example.org/a.mp4\n#EXTINF:-1 radio="true",Rádio\nhttps://example.org/radio\n#EXTINF:-1,Unsupported\nfile:///private\n';
  const items=parseM3U(data,'s','https://example.org/list.m3u');
  assert.equal(items.length,3);assert.equal(items[0].group,'Notícias, Brasil');assert.equal(items[0].name,'Canal Notícias');assert.equal(items[0].url,'https://example.org/live/a.m3u8');assert.equal(items[0].epgId,'news');assert.deepEqual(items.map(x=>x.type),['live','movie','radio']);assert.equal(parseM3U(data,'s','https://example.org/list.m3u')[0].id,items[0].id);
});
test('invalid M3U and unsupported protocols do not become playable entries',()=>{assert.throws(()=>parseM3U('hello','s'));assert.throws(()=>parseM3U('#EXTM3U\nfile:///x','s'));assert.throws(()=>webUrl('javascript:alert(1)'));});
test('XMLTV respects timezone and rejects obsolete/invalid programmes',()=>{
  assert.equal(xmlDate('20261124120000 -0300'),Date.UTC(2026,10,24,15));
  const text='<tv><programme channel="news" start="20261124120000 -0300" stop="20261124130000 -0300"><title>Jornal</title><desc>Notícias</desc></programme><programme channel="news" start="20200101000000 +0000" stop="20200101010000 +0000"><title>Antigo</title></programme></tv>';
  const epg=parseEPG(text,Date.UTC(2026,10,24,15));assert.equal(epg.length,1);assert.equal(epg[0].title,'Jornal');assert.equal(epg[0].channel,'news');assert.throws(()=>parseEPG('<html/>'));
});
test('HLS rewrites segments, renditions, encryption keys and maps',()=>{
  const text='#EXTM3U\n#EXT-X-KEY:METHOD=AES-128,URI="key.bin"\n#EXT-X-MAP:URI="init.mp4"\nvariant/playlist.m3u8\nhttps://cdn.example/segment.ts';
  const urls=[];const out=rewriteHLS(text,'https://example.org/root/master.m3u8',u=>{urls.push(u);return '/signed/'+urls.length;});assert.deepEqual(urls,['https://example.org/root/key.bin','https://example.org/root/init.mp4','https://example.org/root/variant/playlist.m3u8','https://cdn.example/segment.ts']);assert.match(out,/URI="\/signed\/1"/);assert.match(out,/\/signed\/4$/);
});
test('Xtream loads live, movies, series and episodes with correct encoded credentials',async()=>{
 const server=http.createServer((req,res)=>{const u=new URL(req.url,'http://test');res.setHeader('Content-Type','application/json');const a=u.searchParams.get('action');const content=!a?{user_info:{auth:1}}:a.endsWith('_categories')?[{category_id:'1',category_name:'Categoria'}]:a==='get_series_info'?{episodes:{'1':[{id:5,title:'Ep 1',season:1,episode_num:1,container_extension:'mp4'}]}}:a==='get_series'?[{series_id:3,name:'Série',category_id:'1'}]:[{stream_id:2,name:'Canal',category_id:'1',container_extension:a.includes('vod')?'mp4':'m3u8'}];res.end(JSON.stringify(content));});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));try{const config={server:'http://127.0.0.1:'+server.address().port,username:'u @',password:'p/?'};const items=await xtream(config,'s');assert.deepEqual(items.map(i=>i.type),['live','movie','series']);assert.match(items[0].url,/u%20%40\/p%2F%3F/);assert.equal(items[2].seriesId,3);const episodes=await xtreamEpisodes(config,3,'s');assert.equal(episodes[0].name,'Ep 1');assert.match(episodes[0].url,/\/series\//);}finally{server.closeAllConnections();await new Promise(r=>server.close(r));}
});
