export const KB=1024;
export const MIN_QUALITY=0.1;
export const TARGET_SCALES=Object.freeze([1,.85,.7,.55,.4,.25,.125]);
export function targetBytes(value){if(!Number.isFinite(value)||value<1||value>20480)throw Error('Enter a target from 1 to 20,480 KB.');return Math.round(value*KB);}
function qualityCandidates(quality,target,lossless){
 if(lossless)return [1];
 if(!target)return [quality];
 const out=[],seen=new Set();
 for(const factor of [1,.8,.6,.4,.2,.1]){
  const q=Math.max(MIN_QUALITY,Math.round(quality*factor*1000)/1000);
  if(!seen.has(q)){seen.add(q);out.push(q);}
 }
 return out;
}
// Try real encoded sizes; never claim a guaranteed target or assume byte size is strictly monotonic.
/**
 * @param {{ encode: (w: number, h: number, q: number) => Promise<Blob>, width: number, height: number, target: number | null, quality: number, allowResize?: boolean, lossless?: boolean, cancelled?: () => boolean }} options
 * @returns {Promise<{ blob: Blob, width: number, height: number, quality: number, attempts: number, metTarget: boolean } | null>}
 */
export async function findCompressed({encode,width,height,target,quality,allowResize,lossless,cancelled=()=>false}){
 let smallest=null, attempts=0; const scales=allowResize?TARGET_SCALES:[1], seenDims=new Set();
 const qValues=qualityCandidates(quality,target,lossless);
 for(const scale of scales){
  if(cancelled())return null;const w=Math.max(1,Math.round(width*scale)),h=Math.max(1,Math.round(height*scale));
  const dimKey=w+'x'+h;if(seenDims.has(dimKey))continue;seenDims.add(dimKey);
  let best=null;
  for(const q of qValues){
   if(cancelled())return null;const blob=await encode(w,h,q);attempts++;if(cancelled())return null;
   const item={blob,width:w,height:h,quality:q,attempts};
   if(!smallest||blob.size<smallest.blob.size)smallest=item;
   if(!target||blob.size<=target){best=item;break;}
  }
  if(best)return {...best,metTarget:!target||best.blob.size<=target,attempts};
 }
 if(!smallest)return null;
 return {...smallest,metTarget:false,attempts};
}