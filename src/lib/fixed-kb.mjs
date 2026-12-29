import {LIMITS,validateDimensions,sanitizeBaseName} from './resize-image.mjs';
export function byteRange(min,max,unit='kb'){
 if(typeof min!=='number'||typeof max!=='number'||!Number.isFinite(min)||!Number.isFinite(max)||min<0||max<=0)throw Error('Enter a non-negative minimum and a positive maximum.');
 if(unit!=='kb'&&unit!=='bytes')throw Error('Choose KB or bytes.');
 const factor=unit==='kb'?1024:1,lo=Math.ceil(min*factor),hi=Math.floor(max*factor);
 if(hi>LIMITS.bytes||hi<1||lo>hi)throw Error('Choose a valid range up to 20 MB; minimum must not exceed maximum.');
 return {min:lo,max:hi};
}
export function relation(size,range){return size<range.min?'below':size>range.max?'above':'within';}
const distance=(n,r)=>n<r.min?r.min-n:n>r.max?n-r.max:0;
export function fixedKbName(name,mime){
 const ext={'image/jpeg':'jpg','image/png':'png','image/webp':'webp'}[mime];if(!ext)throw Error('Unsupported output format.');
 let base=sanitizeBaseName(name,80).replace(/[\u061c\u200e\u200f]/g,'_').replace(/[. ]+$/g,'')||'image';
 if(/^(?:CON|PRN|AUX|NUL|COM[1-9\u00b9\u00b2\u00b3]|LPT[1-9\u00b9\u00b2\u00b3])(?:[. ]|$)/i.test(base))base='image-'+base;
 return base+'-size-range.'+ext;
}
export async function findRange({width,height,range,mime,quality=1,allowResize=false,original=null,encode,cancelled=()=>false}){
 validateDimensions(width,height);if(!['image/jpeg','image/png','image/webp'].includes(mime))throw Error('Unsupported output format.');
 if(!Number.isFinite(quality)||quality<.1||quality>1)throw Error('Quality must be 10–100%.');
 let closest=null,attempts=0;
 const consider=item=>{
  if(!item?.blob?.size||item.blob.size>LIMITS.bytes)return null;
  const result={...item,relation:relation(item.blob.size,range)};
  if(!closest||distance(result.blob.size,range)<distance(closest.blob.size,range)||(distance(result.blob.size,range)===distance(closest.blob.size,range)&&result.relation==='below'&&closest.relation==='above'))closest=result;
  return result;
 };
 if(original?.type===mime&&relation(original.size,range)==='within'){const r=consider({blob:original,width,height,quality:null,unchanged:true});if(r?.relation==='within')return {...r,attempts};}
 const scales=allowResize?[1,.85,.7,.55,.4,.25,.125]:[1],dims=new Set();
 for(const scale of scales){
  if(cancelled())return null;
  const w=Math.max(1,Math.round(width*scale)),h=Math.max(1,Math.round(height*scale)),key=w+'x'+h;
  if(dims.has(key))continue;dims.add(key);
  const samples=[],seen=new Set();
  const tryQuality=async q=>{
   q=Math.round(q*1000)/1000;if(seen.has(q))return null;seen.add(q);
   if(cancelled())return null;
   const blob=await encode(w,h,q);attempts++;if(cancelled())return null;
   if(!blob||blob.type!==mime||!blob.size)throw Error('The browser could not encode the selected format.');
   const result=consider({blob,width:w,height:h,quality:mime==='image/png'?null:q,unchanged:false});
   // Oversized outputs are measured for search direction, not offered for download.
   samples.push({q,size:blob.size});return {q,size:blob.size,result};
  };
  const qualities=mime==='image/png'?[1]:[quality,.85*quality,.65*quality,.45*quality,.25*quality,.1].map(q=>Math.max(.1,q));
  for(const q of qualities){
   const current=await tryQuality(q);if(cancelled())return null;if(!current)continue;
   if(current.result?.relation==='within')return {...current.result,attempts};
   // Refine only observed above/below crossings; real encoders need not be monotonic.
   const sorted=[...samples].sort((a,b)=>b.q-a.q);
   for(let j=0;j+1<sorted.length;j++){
    let high=sorted[j],low=sorted[j+1];
    if(high.size<=range.max||low.size>=range.min)continue;
    for(let step=0;step<6&&high.q-low.q>.001;step++){
     const mid=await tryQuality((high.q+low.q)/2);if(cancelled())return null;if(!mid)break;
     if(mid.result?.relation==='within')return {...mid.result,attempts};
     if(mid.size>range.max)high=mid;else low=mid;
    }
    break;
   }
  }
  // If all tested sizes are below the minimum, shrinking is unlikely to help.
  if(samples.length&&samples.every(s=>s.size<range.min))break;
 }
 if(cancelled())return null;
 if(!closest)throw Error('No valid output under the 20 MB safety limit. Reduce dimensions or change format.');
 return {...closest,attempts};
}


