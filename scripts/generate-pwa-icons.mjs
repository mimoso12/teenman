import {deflateSync} from 'node:zlib';
import {mkdirSync,writeFileSync} from 'node:fs';
const root=new URL('../public/',import.meta.url);mkdirSync(root,{recursive:true});
// Same geometric A as the site mark.
const segments=[[[4,30],[16,6]],[[16,6],[28,30]],[[9,21],[23,21]]];
function distance(x,y,a,b){const dx=b[0]-a[0],dy=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy)));return Math.hypot(x-a[0]-t*dx,y-a[1]-t*dy);}
function crc32(buffer){let crc=0xffffffff;for(const byte of buffer){crc^=byte;for(let bit=0;bit<8;bit++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}return (crc^0xffffffff)>>>0;}
function chunk(type,data){const name=Buffer.from(type),length=Buffer.alloc(4),crc=Buffer.alloc(4);length.writeUInt32BE(data.length);crc.writeUInt32BE(crc32(Buffer.concat([name,data])));return Buffer.concat([length,name,data,crc]);}
for(const [size,name] of [[192,'icon-192.png'],[512,'icon-512.png'],[180,'apple-touch-icon.png'],[32,'favicon.ico']]){
 const raw=Buffer.alloc(size*(1+size*4)),scale=size*.54/32;
 for(let y=0;y<size;y++){const row=y*(1+size*4);for(let x=0;x<size;x++){let coverage=0;for(let sy=0;sy<4;sy++)for(let sx=0;sx<4;sx++){const px=(x+(sx+.5)/4-size/2)/scale+16,py=(y+(sy+.5)/4-size/2)/scale+18;if(segments.some(([a,b])=>distance(px,py,a,b)<=1.3))coverage++;}const at=row+1+x*4,value=Math.round(coverage/16*255);raw[at]=raw[at+1]=raw[at+2]=value;raw[at+3]=255;}}
 const header=Buffer.alloc(13);header.writeUInt32BE(size);header.writeUInt32BE(size,4);header[8]=8;header[9]=6;
 const png=Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',header),chunk('IDAT',deflateSync(raw)),chunk('IEND',Buffer.alloc(0))]);
 const ico=Buffer.alloc(22);ico.writeUInt16LE(1,2);ico.writeUInt16LE(1,4);ico[6]=ico[7]=32;ico.writeUInt16LE(1,10);ico.writeUInt16LE(32,12);ico.writeUInt32LE(png.length,14);ico.writeUInt32LE(22,18);
 writeFileSync(new URL(name,root),name.endsWith('.ico')?Buffer.concat([ico,png]):png);
 console.log(`${name}: ${size}x${size}`);
}
