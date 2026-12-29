import {validateDimensions} from './resize-image.mjs';
import {validRect} from './crop-image.mjs';
export function presetRect(w,h,r){if(!validRect(w,h,r))throw Error('Enter a valid whole-pixel crop within the original image.');return r;}
export function centerPresetCrop(w,h,targetW,targetH){validateDimensions(w,h);validateDimensions(targetW,targetH);const scale=Math.max(targetW/w,targetH/h);const width=Math.max(1,Math.min(w,Math.round(targetW/scale))),height=Math.max(1,Math.min(h,Math.round(targetH/scale)));return {x:Math.floor((w-width)/2),y:Math.floor((h-height)/2),width,height};}
export function presetPlacement(r,w,h,mode){validateDimensions(w,h);if(!['contain','cover'].includes(mode))throw Error('Choose fit or fill.');if(mode==='contain'){const scale=Math.min(w/r.width,h/r.height),dw=r.width*scale,dh=r.height*scale;return {sx:r.x,sy:r.y,sw:r.width,sh:r.height,dx:(w-dw)/2,dy:(h-dh)/2,dw,dh};}
 const scale=Math.max(w/r.width,h/r.height),sw=w/scale,sh=h/scale;return {sx:r.x+(r.width-sw)/2,sy:r.y+(r.height-sh)/2,sw,sh,dx:0,dy:0,dw:w,dh:h};}
export function presetRange(min,max){const parse=s=>{if(s===''||s==null)return null;const n=Number(s);if(!Number.isFinite(n)||n<0.1||n>20480)throw Error('Enter file size limits from 0.1 to 20,480 KB.');return Math.round(n*1024);};const lo=parse(min),hi=parse(max);if(lo!==null&&hi!==null&&lo>hi)throw Error('Minimum KB cannot exceed maximum KB.');return {lo,hi};}
export async function selectPresetEncoding({encode,quality,lossless,range,cancelled=()=>false}){
 if(!Number.isFinite(quality)||quality<.1||quality>1)throw Error('Quality must be between 10 and 100%.');
 const active=range.lo!==null||range.hi!==null,qualities=lossless?[1]:active?[...new Set([quality,...Array.from({length:10},(_,i)=>(10-i)/10).filter(q=>q<quality)])]:[quality];
 let best=null,attempts=0;for(const q of qualities){if(cancelled())return null;const blob=await encode(q);if(cancelled())return null;attempts++;if(!blob||!blob.size)throw Error('The browser could not encode this image.');const below=range.lo===null?0:Math.max(0,range.lo-blob.size),above=range.hi===null?0:Math.max(0,blob.size-range.hi),distance=below+above,entry={blob,quality:q,met:distance===0,distance,attempts};if(entry.met)return entry;if(!best||distance<best.distance)best=entry;}
 return {...best,attempts};
}

