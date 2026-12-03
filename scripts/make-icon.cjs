const fs=require('node:fs');const path=require('node:path');
// Native ICO/DIB writer, keeping the app icon reproducible without raster dependencies.
const sizes=[16,24,32,48,64,128,256];const entries=[];
for(const size of sizes){
 const stride=Math.ceil(size/32)*4;const image=Buffer.alloc(40+size*size*4+stride*size);
 image.writeUInt32LE(40,0);image.writeInt32LE(size,4);image.writeInt32LE(size*2,8);image.writeUInt16LE(1,12);image.writeUInt16LE(32,14);image.writeUInt32LE(size*size*4,20);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
   let coverage=0;
   for(let sy=0;sy<4;sy++)for(let sx=0;sx<4;sx++){
     const px=(x+(sx+.5)/4)*256/size,py=(y+(sy+.5)/4)*256/size;
     const l=px>=56&&px<104&&py>=48&&py<208||px>=104&&px<200&&py>=160&&py<208;
     const tri=px>=152&&px<=216&&Math.abs(py-76)<=(216-px)*36/64;
     if(l||tri)coverage++;
   }
   const t=coverage/16;const bg=[21,24,29],fg=[126,161,255];const rgb=bg.map((v,i)=>Math.round(v+(fg[i]-v)*t));const p=40+((size-1-y)*size+x)*4;
   image[p]=rgb[2];image[p+1]=rgb[1];image[p+2]=rgb[0];image[p+3]=255;
 }
 entries.push({size,image});
}
const header=Buffer.alloc(6+16*entries.length);header.writeUInt16LE(1,2);header.writeUInt16LE(entries.length,4);let offset=header.length;
entries.forEach(({size,image},i)=>{const p=6+i*16;header[p]=size===256?0:size;header[p+1]=size===256?0:size;header.writeUInt16LE(1,p+4);header.writeUInt16LE(32,p+6);header.writeUInt32LE(image.length,p+8);header.writeUInt32LE(offset,p+12);offset+=image.length;});
fs.writeFileSync(path.join(__dirname,'../public/icon.ico'),Buffer.concat([header,...entries.map(e=>e.image)]));
