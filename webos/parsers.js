var __defProp = Object.defineProperty;
var __defProps = Object.defineProperties;
var __getOwnPropDescs = Object.getOwnPropertyDescriptors;
var __getOwnPropSymbols = Object.getOwnPropertySymbols;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __propIsEnum = Object.prototype.propertyIsEnumerable;
var __defNormalProp = (obj, key, value) => key in obj ? __defProp(obj, key, { enumerable: true, configurable: true, writable: true, value }) : obj[key] = value;
var __spreadValues = (a, b) => {
  for (var prop in b || (b = {}))
    if (__hasOwnProp.call(b, prop))
      __defNormalProp(a, prop, b[prop]);
  if (__getOwnPropSymbols)
    for (var prop of __getOwnPropSymbols(b)) {
      if (__propIsEnum.call(b, prop))
        __defNormalProp(a, prop, b[prop]);
    }
  return a;
};
var __spreadProps = (a, b) => __defProps(a, __getOwnPropDescs(b));
if (!String.prototype.trimStart) String.prototype.trimStart = function() {
  return this.replace(/^\s+/, "");
};
if (!String.prototype.trimEnd) String.prototype.trimEnd = function() {
  return this.replace(/\s+$/, "");
};
if (!Promise.prototype.finally) Promise.prototype.finally = function(fn) {
  return this.then(function(value) {
    return Promise.resolve(fn()).then(function() {
      return value;
    });
  }, function(error) {
    return Promise.resolve(fn()).then(function() {
      throw error;
    });
  });
};
if (!Array.prototype.flatMap) Array.prototype.flatMap = function(fn) {
  return [].concat.apply([], this.map(fn));
};
const id = (s) => {
  let h = 2166136261;
  for (let c of s) {
    h ^= c.charCodeAt(0);
    h = Math.imul(h, 16777619);
  }
  return "tv" + (h >>> 0).toString(16);
};
const webUrl = (s) => {
  const u = new URL(s);
  if (!/^https?:$/.test(u.protocol)) throw Error("URL inválida");
  return u.href;
};
const fetchLimited = async (url) => ({ text: await get(url) });
const parseEPG = () => [];
function parseM3U(t, sourceId) {
  let name = "", out = [];
  for (let line of t.split(/\r?\n/)) {
    if (line.startsWith("#EXTINF:")) name = line.slice(line.indexOf(",") + 1);
    else if (/^https?:/.test(line) && name) {
      out.push({ id: id(sourceId + name), sourceId, name, type: "live", url: line });
      name = "";
    }
  }
  return out;
}
const lines = (text) => text.replace(/^\uFEFF/, "").split(/\r?\n/).map((l) => l.trimEnd()).filter((l) => l.trim() && (!l.trimStart().startsWith("#") || /^#\t/.test(l)));
const norm = (s) => String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\b(hd|fhd|4k)\b/g, "").replace(/[^a-z0-9]/g, "");
function folder(value) {
  const u = new URL(webUrl(value));
  u.hash = "";
  u.search = "";
  u.pathname = u.pathname.replace(/\/+$/, "") + "/";
  return u.href;
}
function fileUrl(base, name) {
  return new URL(name.split("/").map(encodeURIComponent).join("/"), folder(base)).href;
}
function parseChannels(text, sourceId) {
  const items = [];
  let channel;
  let stream;
  for (const line of lines(text)) {
    const m = line.match(/^\s*([^:]+):\s*(.*)$/);
    if (!m) continue;
    const key = m[1].trim().toLowerCase(), value = m[2].trim();
    if (key === "canal") {
      channel = { id: id(sourceId + "live" + norm(value)), sourceId, name: value, type: "live", group: "Geral", logo: "", epgId: norm(value), sources: [] };
      items.push(channel);
      stream = null;
    } else if (channel) {
      if (key === "logo") channel.logo = value;
      else if (key === "categoria") channel.group = value;
      else if (key === "fonte") {
        try {
          stream = { url: webUrl(value), name: "Fonte " + (channel.sources.length + 1) };
          channel.sources.push(stream);
        } catch (e) {
          stream = null;
        }
      } else if (stream && key === "nome") stream.name = value;
      else if (stream && key === "qualidade") stream.quality = value;
      else if (stream && key === "referer") stream.headers = __spreadProps(__spreadValues({}, stream.headers), { Referer: webUrl(value) });
      else if (stream && key === "agente") stream.headers = __spreadProps(__spreadValues({}, stream.headers), { "User-Agent": value });
      else if (stream && key === "chave") stream.unsupported = true;
    }
  }
  const merged = /* @__PURE__ */ new Map();
  for (const item of items.filter((i) => i.name && i.sources.length)) {
    const old = merged.get(item.id);
    if (old) old.sources.push(...item.sources);
    else merged.set(item.id, item);
  }
  return [...merged.values()];
}
function parseRadios(text, sourceId) {
  const seen = /* @__PURE__ */ new Set();
  const items = [];
  for (const line of lines(text)) {
    const [name, url, logo = ""] = line.split("|").map((v) => v.trim());
    if (!name || seen.has(norm(name))) continue;
    try {
      const stream = webUrl(url);
      items.push({ id: id(sourceId + "radio" + norm(name)), sourceId, name, type: "radio", group: "Rádios", logo, url: stream });
      seen.add(norm(name));
    } catch (e) {
    }
  }
  return items;
}
function parseIndex(text) {
  const bases = {}, letters = [];
  for (const line of lines(text)) {
    const m = line.match(/^base:\s*(\d+)\s+(https?:\/\/\S+)\s*$/i);
    if (m) {
      bases[m[1]] = webUrl(m[2]).replace(/\/?$/, "/");
      continue;
    }
    const [letter, movies, series] = line.split("	");
    if (/^[A-Z#]$/.test(letter) && Number.isInteger(Number(movies)) && Number.isInteger(Number(series))) letters.push({ letter, movies: Number(movies), series: Number(series) });
  }
  if (!letters.length) throw new Error("indice.txt não contém letras e contagens válidas.");
  return { bases, letters };
}
function resolveSource(value, bases) {
  if (/^https?:\/\//i.test(value)) return webUrl(value);
  const m = value.match(/^(\d+):(.+)$/);
  if (!m || !bases[m[1]]) throw new Error("Base inexistente.");
  let rest = m[2];
  if (!rest.split(/[?#]/)[0].includes(".")) rest = rest.replace(/([?#]|$)/, ".mp4$1");
  return webUrl(bases[m[1]] + rest);
}
function variants(columns, bases) {
  const sources = [];
  for (const col of columns) {
    const m = col.match(/^(dub|leg)=(.+)$/);
    if (!m) continue;
    for (const raw of m[2].split(",")) {
      try {
        sources.push({ url: resolveSource(raw.trim(), bases), name: (m[1] === "dub" ? "Dublado" : "Legendado") + (sources.length ? " · Fonte " + (sources.length + 1) : "") });
      } catch (e) {
      }
    }
  }
  return sources;
}
function parseMovies(text, sourceId, bases) {
  return lines(text).flatMap((line) => {
    const [name, ...columns] = line.split("	");
    const sources = variants(columns, bases);
    return sources.length ? [{ id: id(sourceId + "movie" + name), sourceId, name, type: "movie", group: "Filmes", sources, year: (name.match(/\((\d{4})\)\s*$/) || [])[1] || "" }] : [];
  });
}
function parseSeries(text, sourceId, letter) {
  return lines(text).flatMap((line) => {
    const [name, year = "", chunk, count] = line.split("	");
    if (!name || !/^\d+$/.test(chunk || "")) return [];
    return [{ id: id(sourceId + "series" + name + year), sourceId, name, year, type: "series", group: "Séries", saimo: { letter, chunk: Number(chunk), count: Number(count) || 0 } }];
  });
}
function parseEpisodes(text, item, bases) {
  let active = false;
  const episodes = /* @__PURE__ */ new Map();
  for (const line of lines(text)) {
    if (line.startsWith("@")) {
      const [name, year = ""] = line.slice(1).split("	");
      active = name === item.name && year === String(item.year || "");
      continue;
    }
    if (!active) continue;
    const [season, episode, version, raw, episodeTitle, episodeImage] = line.split("	");
    if (!/^\d+$/.test(season) || !/^\d+$/.test(episode) || !raw) continue;
    const key = season + ":" + episode;
    let e = episodes.get(key);
    if (!e) {
      e = { id: id(item.id + key), sourceId: item.sourceId, name: `${item.name} · T${season} E${episode}`, type: "movie", season: Number(season), episode: Number(episode), logo: item.logo || "", sources: [] };
      episodes.set(key, e);
    }
    if (episodeTitle) e.episodeTitle = episodeTitle;
    if (episodeImage && /^https?:/.test(episodeImage)) e.episodeImage = episodeImage;
    e.sources.push(...variants([version + "=" + raw], bases));
  }
  return [...episodes.values()].filter((e) => e.sources.length);
}
function enrich(items, text) {
  let posterBase = "";
  const byName = new Map(items.map((i) => [(i.type === "series" ? "s" : "f") + "	" + i.name, i]));
  for (const line of lines(text)) {
    if (line.startsWith("capa:")) {
      posterBase = line.slice(5).trim();
      continue;
    }
    const [type, name, tmdb, poster, genres] = line.split("	");
    const item = byName.get(type + "	" + name);
    if (!item) continue;
    if (/^\d+$/.test(tmdb || "")) item.tmdbId = Number(tmdb);
    if (poster) {
      try {
        item.logo = /^https?:/.test(poster) ? webUrl(poster) : webUrl(posterBase.replace(/\/$/, "") + "/" + poster.replace(/^\//, ""));
      } catch (e) {
      }
    }
    if (genres) item.group = genres.split(",")[0].trim() || item.group;
  }
}
async function optional(base, name, warnings) {
  if (name === "guia.txt") return "";
  try {
    return (await fetchLimited(fileUrl(base, name), { maxBytes: 24 * 1048576 })).text;
  } catch (e) {
    if (!/HTTP 404/.test(e.message)) warnings.push(name + ": " + e.message);
    return "";
  }
}
async function loadChannels(base, sourceId) {
  base = folder(base);
  const warnings = [];
  const text = (await fetchLimited(fileUrl(base, "catalogo.txt"))).text;
  const items = parseChannels(text, sourceId);
  if (!items.length) throw new Error("catalogo.txt não contém canais válidos.");
  const [radios, extras, guide] = await Promise.all(["radios.txt", "canais.txt", "guia.txt"].map((n) => optional(base, n, warnings)));
  items.push(...parseRadios(radios, sourceId));
  if (extras.trimStart().startsWith("#EXTM3U")) {
    for (const e of parseM3U(extras, sourceId, base)) {
      e.type = e.type === "radio" ? "radio" : "live";
      const old = items.find((i) => i.type === "live" && norm(i.name) === norm(e.name));
      if (old) {
        old.sources.push({ url: e.url, name: "Reserva M3U" });
        if (e.epgId) old.epgId = e.epgId;
      } else items.push(e);
    }
  }
  const epg = [];
  const aliases = /* @__PURE__ */ new Map();
  for (const line of lines(guide)) {
    const [kind, name, value] = line.split("	");
    if (kind === "alias") aliases.set(norm(name), value);
  }
  for (const item of items) if (item.type === "live") item.epgId = aliases.get(norm(item.name)) || item.epgId;
  const feeds = lines(guide).map((l) => l.split("	")).filter(([k]) => k === "feed");
  for (const [, , url] of feeds.slice(0, 8)) {
    try {
      epg.push(...parseEPG((await fetchLimited(webUrl(url), { maxBytes: 40 * 1048576 })).text));
    } catch (e) {
      warnings.push("Guia XMLTV não importado: " + e.message);
    }
  }
  return { items, epg, warnings };
}
function parseExtraHeaders(text, sourceId, kind) {
  const rows = [];
  for (const line of lines(text)) {
    if (!line.startsWith("@")) continue;
    const [name, year = "", tmdbId] = line.slice(1).split("	");
    rows.push({ id: id(sourceId + "series" + name + year), sourceId, name, year, type: "series", tmdbId: Number(tmdbId) || void 0, catalogClass: kind, group: kind === "anime" ? "Animes" : "Doramas", saimo: { extra: kind === "anime" ? "animes" : "doramas", count: 0 } });
  }
  return rows;
}
async function readEpisodeBlock(url, item) {
  const response = await fetch(url);
  if (!response.ok) throw Error("HTTP " + response.status);
  if (!response.body || !response.body.getReader) return response.text();
  const reader = response.body.getReader(), decoder = new TextDecoder();
  let carry = "", block = "", active = false, bytes = 0;
  try {
    while (true) {
      const next = await reader.read();
      if (next.done) break;
      bytes += next.value.length;
      if (bytes > 32 * 1048576) throw Error("Arquivo de episódios maior que o limite");
      carry += decoder.decode(next.value, { stream: true });
      let at;
      while ((at = carry.indexOf("\n")) >= 0) {
        const line = carry.slice(0, at).replace(/\r$/, "");
        carry = carry.slice(at + 1);
        if (line.startsWith("@")) {
          if (active) return block;
          const [name, year = ""] = line.slice(1).split("	");
          active = name === item.name && year === String(item.year || "");
        }
        if (active) block += line + "\n";
      }
      if (carry.length > 262144) throw Error("Linha inválida no catálogo");
    }
    if (active) block += carry;
    return block;
  } finally {
    await reader.cancel().catch(() => {
    });
  }
}
async function loadMovies(base, sourceId) {
  base = folder(base);
  const index = parseIndex((await fetchLimited(fileUrl(base, "indice.txt"))).text);
  const warnings = [], items = [];
  const tasks = index.letters.flatMap((l) => [...l.movies > 0 ? [__spreadProps(__spreadValues({}, l), { kind: "movie" })] : [], ...l.series > 0 ? [__spreadProps(__spreadValues({}, l), { kind: "series" })] : []]);
  let cursor = 0;
  await Promise.all(Array.from({ length: 4 }, async () => {
    while (cursor < tasks.length) {
      const t = tasks[cursor++];
      const filename = (t.kind === "movie" ? "filmes-" : "series-") + t.letter + ".txt";
      const text = (await fetchLimited(fileUrl(base, filename), { maxBytes: 24 * 1048576 })).text;
      const rows = t.kind === "movie" ? parseMovies(text, sourceId, index.bases) : parseSeries(text, sourceId, t.letter);
      const expected = t.kind === "movie" ? t.movies : t.series;
      if (rows.length !== expected) warnings.push(`${filename}: ${rows.length} itens válidos, ${expected} anunciados no índice.`);
      items.push(...rows);
      if (items.length > 15e4) throw new Error("Catálogo ultrapassa o limite de 150 mil títulos.");
    }
  }));
  const fichas = await optional(base, "fichas.txt", warnings);
  enrich(items, fichas);
  const byId = new Map(items.map((i) => [i.id, i]));
  for (const kind of ["anime", "dorama"]) {
    const extra = await optional(base, "redeflix/links-" + (kind === "anime" ? "animes" : "doramas") + ".txt", warnings);
    for (const item of parseExtraHeaders(extra, sourceId, kind)) {
      const old = byId.get(item.id);
      if (old) old.catalogClass = kind;
      else {
        items.push(item);
        byId.set(item.id, item);
      }
    }
  }
  for (const item of items) if (item.type === "series" && !item.catalogClass && typeof langaKind === "function") {
    const kind = langaKind(item);
    if (kind !== "series") item.catalogClass = kind;
  }
  const unique = [...new Map(items.map((i) => [i.id, i])).values()].sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  return { items: unique, index, warnings };
}
async function loadEpisodes(base, item, index) {
  const extra = item.saimo.extra;
  if (extra) return parseEpisodes(await readEpisodeBlock(fileUrl(base, "redeflix/links-" + extra + ".txt"), item), item, index.bases);
  return parseEpisodes((await fetchLimited(fileUrl(base, `series-${item.saimo.letter}-${item.saimo.chunk}.txt`))).text, item, index.bases);
}
