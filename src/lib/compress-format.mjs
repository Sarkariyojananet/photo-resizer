import { inspectImage } from './resize-image.mjs';
const crcTable = Uint32Array.from({length:256}, (_,i) => {
 let n=i; for(let bit=0;bit<8;bit++) n=(n&1)?(0xedb88320^(n>>>1)):(n>>>1); return n>>>0;
});
export function crc32(bytes){let n=0xffffffff;for(const b of bytes)n=crcTable[(n^b)&255]^(n>>>8);return (n^0xffffffff)>>>0;}
function chunk(tag,data){const out=new Uint8Array(data.length+12),view=new DataView(out.buffer);view.setUint32(0,data.length);for(let i=0;i<4;i++)out[4+i]=tag.charCodeAt(i);out.set(data,8);view.setUint32(8+data.length,crc32(out.subarray(4,8+data.length)));return out;}
export function pngParts(buffer){
 const meta=inspectImage(buffer);if(meta.type!=='image/png')throw Error('Choose a genuine PNG image.');
 const u=new Uint8Array(buffer),d=new DataView(u.buffer,u.byteOffset,u.byteLength),before=[],after=[],idats=[];let seen=false,ended=false,total=0;
 for(let p=8;p+12<=u.length;){
  const len=d.getUint32(p),end=p+len+12;if(end>u.length)throw Error('PNG chunk is incomplete.');
  const tag=String.fromCharCode(...u.subarray(p+4,p+8)),data=u.subarray(p+8,end-4);
  if(crc32(u.subarray(p+4,end-4))!==d.getUint32(end-4))throw Error('PNG checksum failed. The image is damaged.');
  if(tag==='IDAT'){if(ended)throw Error('PNG data chunks are out of order.');idats.push(data);total+=data.length;seen=true;}
  else {if(seen)ended=true;(seen?after:before).push(u.subarray(p,end));}
  p=end;
  if(tag==='IEND'){if(p!==u.length||!seen||len!==0)throw Error('PNG data is incomplete or contains unsupported trailing data.');return {signature:u.subarray(0,8),before,after,idats,total,meta};}
 }
 throw Error('PNG data is incomplete.');
}
// Preserve the entire filtered scanline stream and all non-IDAT chunks.
// Native stream recompression never redraws same-size pixels or removes metadata.
export async function optimizePng(blob,buffer,cancelled=()=>false){
 if(cancelled())return null;
 const parts=pngParts(buffer);
 if(typeof CompressionStream==='undefined'||typeof DecompressionStream==='undefined')return {blob,optimized:false,unsupported:true};
 let inflated=0,encoded=0;const maxInflated=(parts.meta.width*8+32)*(parts.meta.height+16)+1024;
 const limit=new TransformStream({transform(data,controller){if(cancelled())throw Error('Cancelled.');inflated+=data.byteLength;if(inflated>maxInflated)throw Error('PNG data exceeds expected image dimensions.');controller.enqueue(data);}});
 const stream=new Blob(parts.idats).stream().pipeThrough(new DecompressionStream('deflate')).pipeThrough(limit).pipeThrough(new CompressionStream('deflate'));
 const reader=stream.getReader(),result=[];
 try{while(true){const {done,value}=await reader.read();if(cancelled()){await reader.cancel();return null;}if(done)break;encoded+=value.byteLength;if(encoded>=parts.total+12*(parts.idats.length-1)){await reader.cancel();return {blob,optimized:false,unsupported:false};}result.push(value);}}
 finally{reader.releaseLock();}
 const data=new Uint8Array(encoded);let pos=0;for(const v of result){data.set(v,pos);pos+=v.byteLength;}
 const optimized=new Blob([parts.signature,...parts.before,chunk('IDAT',data),...parts.after],{type:'image/png'});
 return optimized.size<blob.size?{blob:optimized,optimized:true,unsupported:false}:{blob,optimized:false,unsupported:false};
}
export function pickSmaller(original,candidate,target){
 const selected=candidate&&candidate.blob.size<original.blob.size?candidate:original;
 return {...selected,metTarget:target==null?null:selected.blob.size<=target,unchanged:selected===original};
}

