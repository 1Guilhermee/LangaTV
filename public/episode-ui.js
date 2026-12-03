(function(root){'use strict';
function episodeMeta(item,series){series=series||item.parentSeries||{};var number=Number(item.episode||0),season=Number(item.season||0),title=item.episodeTitle||item.title||item.name||'';if(title===series.name||title===series.name+' · T'+season+' E'+number)title='Episódio '+number;var own=item.episodeImage||item.thumbnail||item.still||'',image=own||item.logo||series.logo||'';return{number:number,season:season,title:title||'Episódio '+number,label:'T'+season+' · E'+number,image:image,ownImage:!!own||!!(item.logo&&series.logo&&item.logo!==series.logo),description:item.description||''};}
root.langaEpisodeMeta=episodeMeta;if(typeof module==='object'&&module.exports)module.exports=episodeMeta;
})(typeof window==='undefined'?globalThis:window);
