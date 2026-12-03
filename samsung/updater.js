/* Background-only refresh: parsing/sorting never runs on the TV render thread. */
importScripts('catalog-types.js','parsers.js');
async function get(url){var r=await fetch(url);if(!r.ok)throw Error('HTTP '+r.status);return r.text();}
self.onmessage=async function(e){try{var items=[];for(var s of e.data.sources){var data=s.type==='saimo-channels'?await loadChannels(s.url,s.id):await loadMovies(s.url,s.id);for(var item of data.items){delete item.sources;delete item.url;item.remote=true;item.letter=/^[A-Z]/.test(item.name.normalize('NFD').toUpperCase())?item.name.normalize('NFD').charAt(0).toUpperCase():'#';items.push(item);}}self.postMessage({items:items});}catch(e){self.postMessage({error:true});}};
