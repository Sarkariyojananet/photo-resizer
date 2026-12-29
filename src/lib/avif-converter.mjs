import {inspectImage,hasJpegEoi,sanitizeBaseName} from './resize-image.mjs';
export const AVIF_LIMITS=Object.freeze({inputBytes:12*1024*1024,outputBytes:20*1024*1024,side:4096,pixels:8_000_000,propertyPixels:24_000_000,boxes:4096});
const bad=()=>{throw Error('The AVIF file is damaged, incomplete or unsupported.');};
export function inspectStillAvif(input){
 const bytes=input instanceof Uint8Array?input:new Uint8Array(input);
 if(!bytes.length||bytes.length>AVIF_LIMITS.inputBytes)throw Error('Choose an AVIF no larger than 12 MB.');
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),str=(i,n)=>String.fromCharCode(...bytes.subarray(i,i+n));let count=0;
 function boxes(start,end){
  const items=[];let p=start;
  while(p<end){
   if(++count>AVIF_LIMITS.boxes||end-p<8)bad();
   let size=view.getUint32(p),header=8;const type=str(p+4,4);
   if(size===1){if(end-p<16)bad();const large=view.getBigUint64(p+8);if(large>BigInt(end-p))bad();size=Number(large);header=16;}
   else if(size===0){if(type!=='mdat')bad();size=end-p;}
   if(size<header||size>end-p)bad();
   items.push({type,start:p+header,end:p+size});p+=size;
  }
  return items;
 }
 const top=boxes(0,bytes.length),ftyp=top[0];
 if(ftyp?.type!=='ftyp'||ftyp.end-ftyp.start<8||ftyp.end-ftyp.start>1024||(ftyp.end-ftyp.start-8)%4!==0)bad();
 const brands=[str(ftyp.start,4)];for(let i=ftyp.start+8;i<ftyp.end;i+=4)brands.push(str(i,4));
 if(brands.includes('avis')||top.some(b=>['moov','moof','trak','mfra'].includes(b.type)))throw Error('Animated or track-based AVIF files are not supported.');
 if(!brands.includes('avif'))throw Error('Choose a genuine AVIF image; HEIC and other formats are not supported.');
 if(top.filter(b=>b.type==='ftyp').length!==1)bad();
 const metas=top.filter(b=>b.type==='meta');if(metas.length!==1)bad();const meta=metas[0];if(meta.end-meta.start<4)bad();
 const children=boxes(meta.start+4,meta.end),handler=children.find(b=>b.type==='hdlr');
 if(!handler||handler.end-handler.start<12||str(handler.start+8,4)!=='pict')bad();
 if(!top.some(b=>b.type==='mdat'&&b.end>b.start)&&!children.some(b=>b.type==='idat'&&b.end>b.start))bad();
 const properties=children.filter(b=>b.type==='iprp');if(properties.length!==1)bad();
 const containers=boxes(properties[0].start,properties[0].end).filter(b=>b.type==='ipco');if(containers.length!==1)bad();
 const spatial=boxes(containers[0].start,containers[0].end).filter(b=>b.type==='ispe');if(!spatial.length)bad();
 let sum=0;const dimensions=[];
 for(const s of spatial){
   if(s.end-s.start!==12||view.getUint32(s.start)!==0)bad();
   const width=view.getUint32(s.start+4),height=view.getUint32(s.start+8);
   if(!width||!height||width>AVIF_LIMITS.side||height>AVIF_LIMITS.side||width*height>AVIF_LIMITS.pixels||(sum+=width*height)>AVIF_LIMITS.propertyPixels)throw Error('Image exceeds 4,096 px per side, 8 megapixels or the AVIF tile budget.');
   dimensions.push({width,height});
 }
 return {type:'image/avif',dimensions};
}
export function validateAvifDecoded(width,height){if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||width>AVIF_LIMITS.side||height>AVIF_LIMITS.side||width*height>AVIF_LIMITS.pixels)throw Error('Decoded AVIF exceeds 4,096 px per side or 8 megapixels.');}
export const AVIF_TARGETS=Object.freeze({'image/png':'png','image/jpeg':'jpg','image/webp':'webp'});
export function validateAvifExport(bytes,type,w,h){
 if(!Object.hasOwn(AVIF_TARGETS,type))throw Error('Choose PNG, JPG or WebP.');
 const meta=inspectImage(bytes);
 if(meta.type!==type||meta.width!==w||meta.height!==h||type==='image/jpeg'&&!hasJpegEoi(bytes))throw Error('Output format or dimensions failed verification.');
 return meta;
}
export function avifOutputName(name,type){if(!Object.hasOwn(AVIF_TARGETS,type))throw Error('Choose PNG, JPG or WebP.');let base=sanitizeBaseName(name,80).replace(/[\u061c\u200e\u200f]/g,'_').replace(/[. ]+$/g,'')||'image';if(/^(?:CON|PRN|AUX|NUL|COM[1-9¹²³]|LPT[1-9¹²³])(?:[. ]|$)/i.test(base))base='image-'+base;return base+'-converted.'+AVIF_TARGETS[type];}

