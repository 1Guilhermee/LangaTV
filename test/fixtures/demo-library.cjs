// Biblioteca fictícia para os testes. Títulos inventados, endereços example.com.
// Nunca use listas reais ou de terceiros aqui. Gerada de forma determinística.
'use strict';
const LIVE_GROUPS=['Notícias','Esportes','Filmes','Infantil','Documentários','Música'];
const MOVIE_GROUPS=['Drama','Comédia','Ação','Aventura','Suspense'];
const SERIES_GROUPS=['Séries','Drama','Comédia'];
const LETTERS='#ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
const WORDS=['Aurora','Brisa','Cais','Duna','Eco','Farol','Garoa','Horizonte','Ilha','Jardim','Kiosque','Lago','Maré','Neblina','Orla','Pomar','Quintal','Rio','Serra','Trilha','Umbral','Vale','Xisto','Ypê','Zênite'];
const url=p=>'https://example.com/'+p;
const word=n=>WORDS[n%WORDS.length];

function build(){
 const items=[];
 const sources=[
  {id:'demo-canais',type:'m3u',url:url('listas/canais.m3u')},
  {id:'saimo-vod',type:'saimo-vod',url:url('vod/'),index:{bases:{0:url('movie/demo/'),1:url('series/demo/')},letters:LETTERS.map(letter=>({letter,movies:24,series:340}))}}
 ];
 // 244 canais ao vivo; alguns contêm "CNN" para a busca dos testes.
 for(let n=0;n<244;n++){
  const name=n%20===0?'CNN Exemplo '+n:'Canal '+word(n)+' '+n;
  items.push({id:'live'+n,sourceId:'demo-canais',name,type:'live',group:LIVE_GROUPS[n%LIVE_GROUPS.length],sources:[{url:url('live/'+n+'.m3u8'),name:'Fonte 1',quality:'HD'},{url:url('live/'+n+'-b.m3u8'),name:'Fonte 2'}]});
 }
 for(let n=0;n<60;n++)items.push({id:'radio'+n,sourceId:'demo-canais',name:'Rádio '+word(n)+' '+n,type:'radio',group:'Rádios',sources:[{url:url('radio/'+n+'.mp3'),name:'Fonte 1'}]});
 for(let n=0;n<620;n++){
  const name=word(n)+' '+(n<26?'':word(n+7)+' ')+'Filme '+n;
  items.push({id:'movie'+n,sourceId:'saimo-vod',name,type:'movie',year:String(1990+n%35),group:MOVIE_GROUPS[n%MOVIE_GROUPS.length],logo:url('capas/filme-'+n+'.jpg'),description:n%3?'Uma história inventada para testes, número '+n+'.':'',sources:[{url:url('movie/demo/'+n+'.mp4'),name:'Legendado'}]});
 }
 // Séries comuns (mais de 9000, para os testes de volume).
 for(let n=0;n<9100;n++){
  const letter=LETTERS[1+n%26];
  items.push({id:'series'+n,sourceId:'saimo-vod',name:letter+word(n).slice(1)+' Série '+n,year:String(2000+n%25),type:'series',group:SERIES_GROUPS[n%SERIES_GROUPS.length],saimo:{letter,chunk:Math.floor(n/400),count:3},logo:url('capas/serie-'+n+'.jpg')});
 }
 // Séries com temporadas e episódios embutidos.
 for(let n=0;n<4;n++)items.push({id:'temporadas'+n,sourceId:'saimo-vod',name:'Cartas do '+word(n)+' Temporadas',year:'2024',type:'series',group:'Drama',description:'Série fictícia com temporadas.',saimo:{letter:'C',chunk:0,count:4},episodes:[1,2].flatMap(season=>[1,2].map(episode=>({id:'t'+n+'s'+season+'e'+episode,name:'Episódio '+episode,season,episode,type:'movie',description:'Episódio fictício '+episode+' da temporada '+season+'.',sources:[{url:url('series/demo/'+n+'/'+season+'/'+episode+'.mp4')}]})))});
 // Animes e doramas: a maioria marcada pela lista; um de cada pelo apelido TMDB do catálogo.
 items.push({id:'anime-tmdb',sourceId:'saimo-vod',name:'Anime Fictício pelo TMDB',year:'2021',type:'series',group:'Séries',tmdbId:301139,saimo:{letter:'A',chunk:0,count:2}});
 items.push({id:'dorama-tmdb',sourceId:'saimo-vod',name:'Dorama Fictício pelo TMDB',year:'2022',type:'series',group:'Séries',tmdbId:216310,saimo:{letter:'D',chunk:0,count:2}});
 for(let n=0;n<1850;n++)items.push({id:'anime'+n,sourceId:'saimo-vod',name:(n%400===0?'Anime CNN Exemplo ':'Anime '+word(n)+' ')+n,year:String(2005+n%20),type:'series',group:'Animes',catalogClass:'anime',saimo:{letter:'A',chunk:Math.floor(n/400),count:2}});
 for(let n=0;n<320;n++)items.push({id:'dorama'+n,sourceId:'saimo-vod',name:'Dorama '+word(n)+' '+n,year:String(2010+n%15),type:'series',group:'Doramas',catalogClass:'dorama',saimo:{letter:'D',chunk:Math.floor(n/400),count:2}});
 return {sources,items};
}
module.exports=build;
