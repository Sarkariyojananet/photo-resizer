export const KB=1024;
export function targetBytes(value){if(!Number.isFinite(value)||value<1||value>20480)throw Error('Enter a target from 1 to 20,480 KB.');return Math.round(value*KB);}
// Try real encoded sizes; never claim a guaranteed target or assume byte size is strictly monotonic.
export async function findCompressed({encode,width,height,target,quality,allowResize,lossless,cancelled=()=>false}){
 let smallest=null, attempts=0; const scales=allowResize?[1,.85,.7,.55,.4,.25,.125]:[1];
 for(const scale of scales){
  if(cancelled())return null;const w=Math.max(1,Math.round(width*scale)),h=Math.max(1,Math.round(height*scale));
  const qValues=lossless?[1]:target?[quality,.8*quality,.6*quality,.4*quality,.2*quality,.1*quality]:[quality];
  let best=null;
  for(const q of qValues){
   if(cancelled())return null;const blob=await encode(w,h,q);attempts++;if(cancelled())return null;
   const item={blob,width:w,height:h,quality:q,attempts};
   if(!smallest||blob.size<smallest.blob.size)smallest=item;
   if(!target||blob.size<=target){best=item;break;}
  }
  if(best)return {...best,metTarget:!target||best.blob.size<=target,attempts};
 }
 return {...smallest,metTarget:false,attempts};
}