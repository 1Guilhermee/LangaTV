const crypto = require('node:crypto');
const { XMLParser } = require('fast-xml-parser');
const id = value => crypto.createHash('sha256').update(String(value)).digest('hex').slice(0, 20);
function webUrl(value, base) {
  const url = new URL(value, base);
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) throw new Error('Use um endereço HTTP ou HTTPS válido.');
  return url.href;
}
function attributes(line) {
  return Object.fromEntries([...line.matchAll(/([\w-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)].map(m => [m[1], m[2] ?? m[3]]));
}
function parseM3U(text, sourceId, base) {
  if (!text.replace(/^\uFEFF/, '').trimStart().startsWith('#EXTM3U')) throw new Error('O arquivo não é uma lista M3U válida (#EXTM3U).');
  const items = []; let pending; let group = '';
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (line.startsWith('#EXTINF:')) {
      const a = attributes(line); const name = line.match(/,(?=(?:[^"]*"[^"]*")*[^"]*$)(.*)$/)?.[1]?.trim() || a['tvg-name'] || 'Sem título';
      pending = { name, group: a['group-title'] || group || 'Geral', logo: a['tvg-logo'] || '', epgId: a['tvg-id'] || '', ageRating:a['parental-rating']||a['tvg-rating']||'', radio: a.radio === 'true', duration: Number(line.slice(8).split(/[ ,]/)[0]) };
    } else if (line.startsWith('#EXTGRP:')) { group = line.slice(8).trim(); if (pending) pending.group = group; }
    else if (line && !line.startsWith('#')) {
      try {
        const url = webUrl(line, base); const p = pending || { name: 'Canal ' + (items.length + 1), group: group || 'Geral' };
        const type = p.radio || /radio|rádio/i.test(p.group) ? 'radio' : /s[eé]ri|temporada/i.test(p.group) || /S\d+E\d+/i.test(p.name) ? 'series' : /filme|movie|vod/i.test(p.group) || /\.(mp4|mkv|avi)(\?|$)/i.test(url) || p.duration > 0 ? 'movie' : 'live';
        items.push({ ...p, id: id(sourceId + url), sourceId, url, type });
      } catch { /* Ignore unsupported protocols without discarding valid entries. */ }
      pending = undefined;
    }
  }
  if (!items.length) throw new Error('A lista não contém endereços HTTP/HTTPS reproduzíveis.');
  return items;
}
const array = value => value == null ? [] : Array.isArray(value) ? value : [value];
const xmlText = value => typeof value === 'object' ? value?.['#text'] ?? '' : value ?? '';
function xmlDate(value) {
  const m = String(value).match(/^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})?(?:\s*([+-])(\d{2})(\d{2}))?/);
  if (!m) return NaN;
  const offset = m[7] ? (Number(m[8]) * 60 + Number(m[9])) * (m[7] === '+' ? 1 : -1) : 0;
  return Date.UTC(+m[1], +m[2]-1, +m[3], +m[4], +m[5], +(m[6] || 0)) - offset * 60000;
}
function parseEPG(text, now = Date.now()) {
  if (!/<tv[\s>]/i.test(text)) throw new Error('O arquivo não contém um guia XMLTV válido.');
  const xml = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '@', processEntities: false, parseTagValue: false }).parse(text);
  return array(xml.tv?.programme).map(p => ({ channel: String(p['@channel'] || ''), title: String(xmlText(array(p.title)[0])), description: String(xmlText(array(p.desc)[0])), start: xmlDate(p['@start']), end: xmlDate(p['@stop']) })).filter(p => p.channel && p.title && p.end > now - 86400000 && p.start < now + 7 * 86400000 && p.end > p.start);
}
async function fetchLimited(url, { maxBytes = 32 * 1024 * 1024, headers = {}, ...options } = {}) {
  const response = await fetch(webUrl(url), { ...options, headers: { 'User-Agent': 'LangaTV/1.0', ...headers }, signal: AbortSignal.timeout(30000) });
  if (!response.ok) throw new Error('O servidor respondeu com HTTP ' + response.status + '.');
  const chunks = []; let size = 0;
  for await (const chunk of response.body) {
    size += chunk.length;
    if (size > maxBytes) throw new Error('Conteúdo maior que o limite de ' + Math.round(maxBytes/1048576) + ' MB.');
    chunks.push(chunk);
  }
  return { text: Buffer.concat(chunks).toString('utf8'), url: response.url };
}
async function json(url) { return JSON.parse((await fetchLimited(url)).text); }
async function xtream(config, sourceId) {
  const base = webUrl(config.server).replace(/\/$/, '');
  const endpoint = action => { const u = new URL(base + '/player_api.php'); u.search = new URLSearchParams({ username: config.username, password: config.password, ...action }).toString(); return u.href; };
  const auth = await json(endpoint({}));
  if (Number(auth.user_info?.auth) !== 1) throw new Error('Usuário ou senha não autorizado pelo servidor Xtream.');
  const items = [];
  for (const [action, kind, path] of [['live','live','live'], ['vod','movie','movie'], ['series','series','series']]) {
    const cats = await json(endpoint({ action: 'get_' + action + '_categories' }));
    const names = new Map(array(cats).map(c => [String(c.category_id), c.category_name]));
    const rows = await json(endpoint({ action: 'get_' + action + (action === 'series' ? '' : '_streams') }));
    if (!Array.isArray(rows)) continue;
    for (const row of rows) {
      const key = row.stream_id || row.series_id;
      items.push({ id: id(sourceId + kind + key), sourceId, name: row.name || 'Sem título',adult:row.is_adult===1||row.is_adult==='1',ageRating:row.age_rating||row.content_rating||'', type: kind, group: names.get(String(row.category_id)) || 'Geral', logo: row.stream_icon || row.cover || '', epgId: row.epg_channel_id || '', seriesId: kind === 'series' ? key : undefined, description: row.plot || '', url: kind === 'series' ? '' : `${base}/${path}/${encodeURIComponent(config.username)}/${encodeURIComponent(config.password)}/${key}.${row.container_extension || (kind === 'live' ? 'm3u8' : 'mp4')}` });
    }
  }
  return items;
}
async function xtreamEpisodes(config, seriesId, sourceId) {
  const base = webUrl(config.server).replace(/\/$/, '');
  const u = new URL(base + '/player_api.php'); u.search = new URLSearchParams({ username: config.username, password: config.password, action: 'get_series_info', series_id: String(seriesId) }).toString();
  const data = await json(u.href);
  return Object.values(data.episodes || {}).flat().map(e => ({ id: id(sourceId + 'episode' + e.id), sourceId, name: e.title || 'Episódio ' + e.episode_num, episodeTitle:e.title||'', episodeImage:e.info?.movie_image||e.info?.cover_big||'', type: 'movie', season: e.season, episode: e.episode_num, logo: e.info?.movie_image || data.info?.cover || '', description: e.info?.plot || '', url: `${base}/series/${encodeURIComponent(config.username)}/${encodeURIComponent(config.password)}/${e.id}.${e.container_extension || 'mp4'}` }));
}
function rewriteHLS(text, base, sign) {
  return text.split(/\r?\n/).map(line => {
    if (!line.trim()) return line;
    if (line.startsWith('#')) return line.replace(/URI="([^"]+)"/g, (_, url) => `URI="${sign(webUrl(url, base))}"`);
    return sign(webUrl(line.trim(), base));
  }).join('\n');
}
module.exports = { id, webUrl, parseM3U, parseEPG, xmlDate, fetchLimited, json, xtream, xtreamEpisodes, rewriteHLS };
