export const LIMITS = Object.freeze({ bytes: 20*1024*1024, side: 8192, pixels: 24_000_000 });
export function validateDimensions(width,height){if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1)throw Error('Enter whole positive pixel dimensions.'); if(width>LIMITS.side||height>LIMITS.side||width*height>LIMITS.pixels)throw Error('The image exceeds 8,192 pixels per side or 24 megapixels.');return {width,height};}
export function scaledDimensions(width,height,percent){if(!Number.isFinite(percent)||percent<1||percent>400)throw Error('Enter a percentage from 1 to 400.');return validateDimensions(Math.max(1,Math.round(width*percent/100)),Math.max(1,Math.round(height*percent/100)));}
export function lockedDimensions(width,height,value,axis){if(!Number.isInteger(value)||value<1)throw Error('Enter a whole positive pixel dimension.');return axis==='height'?validateDimensions(Math.max(1,Math.round(value*width/height)),value):validateDimensions(value,Math.max(1,Math.round(value*height/width)));}
export function inspectImage(buffer){
 const u=new Uint8Array(buffer);if(!u.length||u.length>LIMITS.bytes)throw Error('Choose an image no larger than 20 MB.');
 const d=new DataView(u.buffer,u.byteOffset,u.byteLength),str=(p,n)=>String.fromCharCode(...u.subarray(p,p+n));let width,height,type;
 const bad=()=>{throw Error('The image is incomplete, damaged or unsupported.');};
 if(u.length>=24&&u[0]===137&&str(1,3)==='PNG'&&u[4]===13&&u[5]===10&&u[6]===26&&u[7]===10){
  type='image/png';if(d.getUint32(8)!==13||str(12,4)!=='IHDR')bad();width=d.getUint32(16);height=d.getUint32(20);let end=false;
  for(let p=8;p+12<=u.length;){const size=d.getUint32(p),tag=str(p+4,4);if(size>u.length-p-12)bad();if(tag==='acTL')throw Error('Animated PNG images are not supported.');p+=size+12;if(tag==='IEND'){end=true;break;}}if(!end)bad();
 }else if(u.length>=12&&str(0,4)==='RIFF'&&str(8,4)==='WEBP'){
  type='image/webp';const end=8+d.getUint32(4,true);if(end!==u.length)bad();
  for(let p=12;p+8<=end;){const tag=str(p,4),size=d.getUint32(p+4,true),q=p+8;if(size>end-q)bad();if(tag==='ANIM'||tag==='ANMF')throw Error('Animated WebP images are not supported.');
   if(tag==='VP8X'&&size>=10){if(u[q]&2)throw Error('Animated WebP images are not supported.');width=1+u[q+4]+(u[q+5]<<8)+(u[q+6]<<16);height=1+u[q+7]+(u[q+8]<<8)+(u[q+9]<<16);}
   if(!width&&tag==='VP8 '&&size>=10&&u[q+3]===157&&u[q+4]===1&&u[q+5]===42){width=d.getUint16(q+6,true)&0x3fff;height=d.getUint16(q+8,true)&0x3fff;}
   if(!width&&tag==='VP8L'&&size>=5&&u[q]===47){const bits=d.getUint32(q+1,true);width=1+(bits&0x3fff);height=1+((bits>>>14)&0x3fff);}
   p=q+size+(size&1);
  }
 }else if(u.length>=4&&u[0]===255&&u[1]===216){
  type='image/jpeg';for(let p=2;p<u.length;){if(u[p++]!==255)bad();while(u[p]===255)p++;const marker=u[p++];if(marker===217||marker===218)break;if(marker===1||(marker>=208&&marker<=215))continue;if(p+2>u.length)bad();const size=d.getUint16(p);if(size<2||p+size>u.length)bad();if(marker>=192&&marker<=207&&![196,200,204].includes(marker)){if(size<8)bad();height=d.getUint16(p+3);width=d.getUint16(p+5);break;}p+=size;}
 }else throw Error('Choose a JPG, PNG or WebP image. GIF, SVG, HEIC and other formats are not supported.');
 if(!width||!height)bad();validateDimensions(width,height);return {width,height,type};
}
export function hasJpegEoi(buffer){
 const u=buffer instanceof Uint8Array?buffer:new Uint8Array(buffer);
 if(u.length<4||u[0]!==255||u[1]!==216)return false;
 const d=new DataView(u.buffer,u.byteOffset,u.byteLength);
 for(let p=2;p<u.length;){
  if(u[p++]!==255)return false;
  while(p<u.length&&u[p]===255)p++;
  if(p>=u.length)return false;
  const marker=u[p++];
  if(marker===217)return true;
  if(marker===1||(marker>=208&&marker<=215))continue;
  if(marker===216||marker===0)return false;
  if(p+2>u.length)return false;
  const size=d.getUint16(p);
  if(size<2||p+size>u.length)return false;
  p+=size;
  if(marker===218){
   while(p<u.length){
    if(u[p++]!==255)continue;
    while(p<u.length&&u[p]===255)p++;
    if(p>=u.length)return false;
    const next=u[p++];
    if(next===0||(next>=208&&next<=215))continue;
    if(next===217)return true;
    p-=2;
    break;
   }
   if(p>=u.length)return false;
  }
 }
 return false;
}
export function sanitizeBaseName(original,maxLen=80){
 const clean=String(original).normalize('NFC').replace(/\.[^.]*$/,'')
  .replace(/[<>:"/\\|?*\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g,'_')
  .replace(/^[-. ]+|[. ]+$/g,'');
 return Array.from(clean).slice(0,maxLen).map(char=>char.length===1&&char.charCodeAt(0)>=0xd800&&char.charCodeAt(0)<=0xdfff?'_':char).join('')||'image';
}
export function safeOutputBase(original,maxLen=80,reservedPrefix='_'){
 const base=sanitizeBaseName(original,maxLen).replace(/[\u061c\u200e\u200f]/g,'_').replace(/[. ]+$/g,'')||'image';
 const prefix=base.split('.')[0].trim();
 const reserved=/^(?:CON|PRN|AUX|NUL|COM[1-9¹²³]|LPT[1-9¹²³]|CONIN\$|CONOUT\$)$/i.test(prefix);
 return reserved?reservedPrefix+base:base;
}
export function outputName(name,type,suffix='resized'){const ext={'image/jpeg':'jpg','image/png':'png','image/webp':'webp'}[type];if(!ext)throw Error('Unknown output file format.');const safeSuffix=String(suffix).replace(/[^a-z0-9-]/gi,'')||'resized';return sanitizeBaseName(name,100)+'-'+safeSuffix+'.'+ext;}
