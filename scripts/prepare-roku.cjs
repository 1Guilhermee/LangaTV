const fs=require('node:fs');const path=require('node:path');const zlib=require('node:zlib');
const root=path.join(__dirname,'..'),dest=path.join(root,'roku');
fs.mkdirSync(path.join(dest,'data'),{recursive:true});fs.mkdirSync(path.join(dest,'images'),{recursive:true});
for(const file of fs.readdirSync(path.join(dest,'data')))if(/^(search-|genres-).*\.json$/.test(file))fs.unlinkSync(path.join(dest,'data',file));
const seed=JSON.parse(fs.readFileSync(path.join(root,'resources/empty-library.json'),'utf8'));const normal=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\b(hd|fhd|4k)\b/g,'').replace(/[^a-z0-9]/g,'');fs.writeFileSync(path.join(dest,'data/channels.json'),JSON.stringify(seed.items.filter(i=>i.type==='live'||i.type==='radio').map(i=>({...i,id:(i.type==='radio'?'r:':'c:')+normal(i.name)}))));
// Cores da marca (resources/brand-tokens.json): fundo navy e azul da marca.
const brand=JSON.parse(fs.readFileSync(path.join(root,'resources/brand-tokens.json'),'utf8')),rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)),BRAND_BG=rgb(brand.bg),BRAND_BLUE=rgb(brand.accentHi);
const crc=b=>{let c=0xffffffff;for(const v of b){c^=v;for(let n=0;n<8;n++)c=(c>>>1)^((c&1)?0xedb88320:0);}return(c^0xffffffff)>>>0;};
function chunk(name,data){const type=Buffer.from(name);const size=Buffer.alloc(4);size.writeUInt32BE(data.length);const check=Buffer.alloc(4);check.writeUInt32BE(crc(Buffer.concat([type,data])));return Buffer.concat([size,type,data,check]);}
function png(w,h,logoSize,bg=[14,16,19],fg=[126,161,255]){const raw=Buffer.alloc((w*4+1)*h);for(let y=0;y<h;y++){raw[y*(w*4+1)]=0;for(let x=0;x<w;x++){const px=(x-(w-logoSize)/2)*256/logoSize,py=(y-(h-logoSize)/2)*256/logoSize;const l=px>=56&&px<104&&py>=48&&py<208||px>=104&&px<200&&py>=160&&py<208;const tri=px>=152&&px<=216&&Math.abs(py-76)<=(216-px)*36/64;const color=l||tri?fg:bg;const at=y*(w*4+1)+1+x*4;raw[at]=color[0];raw[at+1]=color[1];raw[at+2]=color[2];raw[at+3]=255;}}const ihdr=Buffer.alloc(13);ihdr.writeUInt32BE(w);ihdr.writeUInt32BE(h,4);ihdr[8]=8;ihdr[9]=6;return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',ihdr),chunk('IDAT',zlib.deflateSync(raw)),chunk('IEND',Buffer.alloc(0))]);}
fs.writeFileSync(path.join(dest,'images/icon.png'),png(336,210,190,BRAND_BG,BRAND_BLUE));fs.writeFileSync(path.join(dest,'images/splash.png'),png(1280,720,320,BRAND_BG,BRAND_BLUE));
console.log('Roku: '+seed.items.filter(i=>i.type==='live').length+' canais e '+seed.items.filter(i=>i.type==='radio').length+' rádios; filmes/séries por índice remoto.');

for(const letter of '#ABCDEFGHIJKLMNOPQRSTUVWXYZ'){const data={};for(const item of seed.items){if(item.type!=='movie'&&item.type!=='series')continue;const first=item.name.normalize('NFD').replace(/[\u0300-\u036f]/g,'').charAt(0).toUpperCase();if((/^[A-Z]$/.test(first)?first:'#')===letter)data[item.type+':'+item.name]=item.group||'Geral';}fs.writeFileSync(path.join(dest,'data','genres-'+letter+'.json'),JSON.stringify(data));}

fs.copyFileSync(path.join(root,'public/cinema-hero.png'),path.join(dest,'images/cinema-hero.png'));const classify=require('../public/catalog-types.js'),metadata=seed.items.map(i=>({id:i.type==='live'?'c:'+normal(i.name):i.type==='radio'?'r:'+normal(i.name):i.type==='movie'?'f:'+i.name:'s:'+i.name+':'+(i.year||''),name:i.name,year:i.year||'',type:i.type,category:classify(i),group:i.group||'Geral',logo:i.logo||'',letter:i.saimo?.letter||(/^[A-Z]$/.test(i.name.normalize('NFD').charAt(0).toUpperCase())?i.name.normalize('NFD').charAt(0).toUpperCase():'#'),chunk:String(i.saimo?.chunk||0),...(i.saimo?.extra?{extra:i.saimo.extra}:{})}));const pages=[];for(let i=0;i<metadata.length;i+=500){const name='search-'+i+'.json';pages.push(name);fs.writeFileSync(path.join(dest,'data',name),JSON.stringify(metadata.slice(i,i+500)));}fs.writeFileSync(path.join(dest,'data/search-manifest.json'),JSON.stringify(pages));fs.writeFileSync(path.join(dest,'data/home.json'),JSON.stringify(metadata.filter(i=>i.type==='movie').slice(0,5)));fs.copyFileSync(path.join(root,'resources/catalog-types.json'),path.join(dest,'data/catalog-types.json'));

fs.copyFileSync(path.join(root,'public/support-pix.png'),path.join(dest,'images/support-pix.png'));

// Raster icons avoid missing star/heart glyphs on older Roku system fonts.
function menuShape(kind){const size=32,raw=Buffer.alloc((size*4+1)*size),points=Array.from({length:10},(_,i)=>{const a=-Math.PI/2+i*Math.PI/5,r=i%2?6:14;return[16+Math.cos(a)*r,16+Math.sin(a)*r];});function inside(x,y,poly){let hit=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const a=poly[i],b=poly[j];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])hit=!hit;}return hit;}for(let y=0;y<size;y++)for(let x=0;x<size;x++){const hit=kind==='star'?inside(x+.5,y+.5,points):((x-10)**2+(y-11)**2<49||(x-22)**2+(y-11)**2<49||inside(x+.5,y+.5,[[3,12],[29,12],[16,29]]));if(hit){const at=y*(size*4+1)+1+x*4;raw[at]=BRAND_BLUE[0];raw[at+1]=BRAND_BLUE[1];raw[at+2]=BRAND_BLUE[2];raw[at+3]=255;}}const hdr=Buffer.alloc(13);hdr.writeUInt32BE(size);hdr.writeUInt32BE(size,4);hdr[8]=8;hdr[9]=6;return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',hdr),chunk('IDAT',zlib.deflateSync(raw)),chunk('IEND',Buffer.alloc(0))]);}for(const kind of ['star','heart'])fs.writeFileSync(path.join(dest,'images/menu-'+kind+'.png'),menuShape(kind));

function islandPng(focused){const w=304,h=42,r=21,raw=Buffer.alloc((w*4+1)*h);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const edgeX=x<r?r:x>=w-r?w-r-1:x,edgeY=y<r?r:h-r-1;const inside=x>=r&&x<w-r||(x-edgeX)**2+(y-edgeY)**2<r*r;if(!inside)continue;const t=x/(w-1),a=[29,33,40],b=[42,100,245],at=y*(w*4+1)+1+x*4;for(let c=0;c<3;c++)raw[at+c]=Math.min(255,Math.round(a[c]*(1-t)+b[c]*t)+(focused?12:0));raw[at+3]=255;}const hdr=Buffer.alloc(13);hdr.writeUInt32BE(w);hdr.writeUInt32BE(h,4);hdr[8]=8;hdr[9]=6;return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',hdr),chunk('IDAT',zlib.deflateSync(raw)),chunk('IEND',Buffer.alloc(0))]);}fs.writeFileSync(path.join(dest,'images/support-island.png'),islandPng(false));fs.writeFileSync(path.join(dest,'images/support-island-focus.png'),islandPng(true));

fs.writeFileSync(path.join(dest,'images/brand-mark.png'),png(72,72,64,BRAND_BG,BRAND_BLUE));
// Menu icons rasterized from the same SVG paths used on TV web (samsung/cinema-icons.js).
const MENU_ICON_PATHS = {
 home: 'm3 10 9-7 9 7v11h-6v-7H9v7H3z',
 search: 'M10 3a7 7 0 1 0 0 14 7 7 0 0 0 0-14 M15 15l6 6',
 live: 'M3 6h18v14H3z M8 2l4 4 4-4 M8 22h8',
 movie: 'M3 4h18v16H3z M3 9h18 M7 4v5 M12 4v5 M17 4v5',
 series: 'M3 7h18v14H3z M6 3h12 M10 11l5 3-5 3z',
 anime: 'M12 2l2.6 7.4L22 12l-7.4 2.6L12 22l-2.6-7.4L2 12l7.4-2.6z',
 dorama: 'M3 4h18v13H9l-5 4v-4H3z M7 9h10 M7 13h6',
 radio: 'M3 8h18v13H3z M5 8l13-5 M7 12v5 M13 12h5 M13 16h5',
 favorites: 'm12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-2.9-5.6 2.9 1.1-6.2L3 9.6l6.2-.9z',
 support: 'M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8z',
 lists: 'M4 5h1 M9 5h11 M4 12h1 M9 12h11 M4 19h1 M9 19h11',
 settings: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8 M9 3h6l1 3 3 1 2 5-2 5-3 1-1 3H9l-1-3-3-1-2-5 2-5 3-1z'
};

function parseSvgSegments(d) {
 const tokens = d.match(/[a-zA-Z]|[-+]?(?:\d*\.\d+|\d+)/g) || [];
 const segs = [];
 let i = 0, cmd = '', cx = 0, cy = 0, sx = 0, sy = 0;
 const num = () => parseFloat(tokens[i++]);
 while (i < tokens.length) {
  if (/^[a-zA-Z]$/.test(tokens[i])) cmd = tokens[i++];
  if (cmd === 'M' || cmd === 'm') {
   const nx = (cmd === 'm' ? cx : 0) + num(), ny = (cmd === 'm' ? cy : 0) + num();
   cx = sx = nx; cy = sy = ny;
   cmd = cmd === 'm' ? 'l' : 'L';
  } else if (cmd === 'L' || cmd === 'l') {
   const nx = (cmd === 'l' ? cx : 0) + num(), ny = (cmd === 'l' ? cy : 0) + num();
   segs.push([cx, cy, nx, ny]); cx = nx; cy = ny;
  } else if (cmd === 'H' || cmd === 'h') {
   const nx = (cmd === 'h' ? cx : 0) + num();
   segs.push([cx, cy, nx, cy]); cx = nx;
  } else if (cmd === 'V' || cmd === 'v') {
   const ny = (cmd === 'v' ? cy : 0) + num();
   segs.push([cx, cy, cx, ny]); cy = ny;
  } else if (cmd === 'A' || cmd === 'a') {
   const rx = Math.abs(num()), ry = Math.abs(num()); num();
   const large = num(), sweep = num();
   const nx = (cmd === 'a' ? cx : 0) + num(), ny = (cmd === 'a' ? cy : 0) + num();
   const r = (rx + ry) / 2 || 1;
   const dx = (cx - nx) / 2, dy = (cy - ny) / 2;
   const dist = Math.hypot(dx, dy);
   if (dist > 0) {
    const h = Math.sqrt(Math.max(0, r * r - dist * dist));
    const sign = (large === sweep ? -1 : 1);
    const mx = (cx + nx) / 2 + sign * (-dy / dist) * h;
    const my = (cy + ny) / 2 + sign * (dx / dist) * h;
    let a1 = Math.atan2(cy - my, cx - mx), a2 = Math.atan2(ny - my, nx - mx);
    let da = a2 - a1;
    if (sweep && da < 0) da += Math.PI * 2;
    if (!sweep && da > 0) da -= Math.PI * 2;
    const steps = 20;
    let px = cx, py = cy;
    for (let k = 1; k <= steps; k++) {
     const a = a1 + (da * k) / steps;
     const qx = mx + Math.cos(a) * rx, qy = my + Math.sin(a) * ry;
     segs.push([px, py, qx, qy]); px = qx; py = qy;
    }
   }
   cx = nx; cy = ny;
  } else if (cmd === 'Z' || cmd === 'z') {
   segs.push([cx, cy, sx, sy]); cx = sx; cy = sy; cmd = '';
  } else {
   i++;
  }
 }
 return segs;
}

function distSeg(px, py, x1, y1, x2, y2) {
 const dx = x2 - x1, dy = y2 - y1, l2 = dx * dx + dy * dy;
 const t = l2 ? Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / l2)) : 0;
 return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function makePng(w, h, raw) {
 const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
 return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

function rasterMenuIcon(d, colorRgb, size = 28) {
 const segs = parseSvgSegments(d);
 const raw = Buffer.alloc((size * 4 + 1) * size);
 const scale = size / 24, halfStroke = 1.05;
 for (let y = 0; y < size; y++) {
  raw[y * (size * 4 + 1)] = 0;
  for (let x = 0; x < size; x++) {
   const gx = (x + 0.5) / scale, gy = (y + 0.5) / scale;
   let minD = 99;
   for (const [x1, y1, x2, y2] of segs) {
    const dist = distSeg(gx, gy, x1, y1, x2, y2);
    if (dist < minD) minD = dist;
   }
   const alpha = Math.max(0, Math.min(1, (halfStroke + 0.55 - minD) / 0.85));
   const idx = y * (size * 4 + 1) + 1 + x * 4;
   raw[idx] = colorRgb[0]; raw[idx + 1] = colorRgb[1]; raw[idx + 2] = colorRgb[2]; raw[idx + 3] = Math.round(alpha * 255);
  }
 }
 return makePng(size, size, raw);
}

function profileCirclePng(size = 48) {
 const raw = Buffer.alloc((size * 4 + 1) * size);
 const c = size / 2, r = size / 2 - 1;
 const fill = [18, 35, 68], border = [71, 97, 141];
 for (let y = 0; y < size; y++) {
  raw[y * (size * 4 + 1)] = 0;
  for (let x = 0; x < size; x++) {
   const d = Math.hypot(x + 0.5 - c, y + 0.5 - c);
   const idx = y * (size * 4 + 1) + 1 + x * 4;
   if (d <= r - 1.6) {
    raw[idx] = fill[0]; raw[idx + 1] = fill[1]; raw[idx + 2] = fill[2]; raw[idx + 3] = 255;
   } else if (d <= r + 0.5) {
    const a = d > r - 0.5 ? Math.max(0, Math.min(1, r + 0.5 - d)) : 1;
    raw[idx] = border[0]; raw[idx + 1] = border[1]; raw[idx + 2] = border[2]; raw[idx + 3] = Math.round(a * 255);
   }
  }
 }
 return makePng(size, size, raw);
}

const MENU_NORMAL_RGB = [188, 203, 233];
const MENU_ACTIVE_RGB = [244, 247, 255];
for (const [key, d] of Object.entries(MENU_ICON_PATHS)) {
 fs.writeFileSync(path.join(dest, 'images', `menu-${key}-normal.png`), rasterMenuIcon(d, MENU_NORMAL_RGB, 28));
 fs.writeFileSync(path.join(dest, 'images', `menu-${key}-active.png`), rasterMenuIcon(d, MENU_ACTIVE_RGB, 28));
}
fs.writeFileSync(path.join(dest, 'images', 'profile-circle.png'), profileCirclePng(48));

function roundedNinePatch(size, radius, fill, border, borderW = 1) {
 const total = size + 2;
 const raw = Buffer.alloc((total * 4 + 1) * total);
 const stretchStart = Math.min(Math.floor(size / 2) - 1, Math.ceil(radius) + 2);
 const stretchEnd = Math.max(stretchStart + 1, size - stretchStart);
 const sdfRect = (px, py, hw, hh, r) => {
  const qx = Math.abs(px) - (hw - r);
  const qy = Math.abs(py) - (hh - r);
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
 };
 for (let y = 0; y < total; y++) {
  raw[y * (total * 4 + 1)] = 0;
  for (let x = 0; x < total; x++) {
   const idx = y * (total * 4 + 1) + 1 + x * 4;
   if (y === 0) {
    if (x >= stretchStart && x <= stretchEnd) { raw[idx] = 0; raw[idx + 1] = 0; raw[idx + 2] = 0; raw[idx + 3] = 255; }
    continue;
   }
   if (x === 0) {
    if (y >= stretchStart && y <= stretchEnd) { raw[idx] = 0; raw[idx + 1] = 0; raw[idx + 2] = 0; raw[idx + 3] = 255; }
    continue;
   }
   if (x === total - 1 || y === total - 1) continue;
   const ix = x - 1 + 0.5 - size / 2;
   const iy = y - 1 + 0.5 - size / 2;
   const d = sdfRect(ix, iy, size / 2, size / 2, radius);
   const outerA = Math.max(0, Math.min(1, 0.5 - d));
   if (outerA <= 0) continue;
   let rCol = 0, gCol = 0, bCol = 0, aCol = 0;
   if (border && borderW > 0) {
    const innerA = Math.max(0, Math.min(1, 0.5 - (d + borderW)));
    const bA = outerA * (1 - innerA);
    const fA = innerA * (fill ? fill[3] / 255 : 0);
    const outA = bA + fA * (1 - bA);
    if (outA > 0) {
     rCol = (border[0] * bA + (fill ? fill[0] : 0) * fA * (1 - bA)) / outA;
     gCol = (border[1] * bA + (fill ? fill[1] : 0) * fA * (1 - bA)) / outA;
     bCol = (border[2] * bA + (fill ? fill[2] : 0) * fA * (1 - bA)) / outA;
     aCol = outA * (border[3] / 255);
    }
   } else if (fill) {
    rCol = fill[0]; gCol = fill[1]; bCol = fill[2]; aCol = outerA * (fill[3] / 255);
   }
   raw[idx] = Math.round(rCol);
   raw[idx + 1] = Math.round(gCol);
   raw[idx + 2] = Math.round(bCol);
   raw[idx + 3] = Math.round(Math.max(0, Math.min(1, aCol)) * 255);
  }
 }
 return makePng(total, total, raw);
}

const NINE_PATCHES = [
 ['panel-12.9.png', 36, 12, [16, 33, 67, 255], [71, 97, 141, 255], 1],
 ['card-10.9.png', 32, 10, [16, 33, 67, 255], [71, 97, 141, 255], 1],
 ['card-art-10.9.png', 32, 10, [36, 62, 104, 255], null, 0],
 ['input-10.9.png', 32, 10, [24, 43, 80, 255], [71, 97, 141, 255], 1],
 ['btn-primary-8.9.png', 28, 8, [42, 100, 245, 255], null, 0],
 ['btn-primary-focus-8.9.png', 28, 8, [61, 117, 255, 255], null, 0],
 ['btn-secondary-8.9.png', 28, 8, [24, 43, 80, 255], [71, 97, 141, 255], 1],
 ['btn-secondary-focus-8.9.png', 28, 8, [36, 62, 104, 255], [126, 161, 255, 255], 1],
 ['menu-idle-8.9.png', 28, 8, [9, 22, 47, 255], null, 0],
 ['focus-ring-10.9.png', 36, 12, [0, 0, 0, 0], [255, 255, 255, 255], 3],
 ['focus-ring-8.9.png', 32, 10, [0, 0, 0, 0], [255, 255, 255, 255], 3]
];
for (const [name, sz, rad, fill, border, bw] of NINE_PATCHES) {
 fs.writeFileSync(path.join(dest, 'images', name), roundedNinePatch(sz, rad, fill, border, bw));
}

fs.mkdirSync(path.join(dest, 'fonts'), { recursive: true });
for (const f of ['SourceSans3-Regular.ttf', 'SourceSans3-Semibold.ttf', 'OFL-SourceSans3.txt']) {
 const src = path.join(root, 'public', f);
 if (fs.existsSync(src)) fs.copyFileSync(src, path.join(dest, 'fonts', f));
}
