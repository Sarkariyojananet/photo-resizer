import {LIMITS,inspectImage,hasJpegEoi,validateDimensions} from './resize-image.mjs';
import {byteRange,findRange,fixedKbName} from './fixed-kb.mjs';
function formatSize(n:number){return n.toLocaleString('en-US')+' bytes ('+(n/1024).toFixed(2)+' KB)';}
export function mountFixedKb(root:HTMLElement){
 const el=<T extends HTMLElement=HTMLElement>(id:string)=>root.querySelector('#kb-'+id) as T;
 const file=el<HTMLInputElement>('file'),min=el<HTMLInputElement>('min'),max=el<HTMLInputElement>('max'),unit=el<HTMLSelectElement>('unit'),format=el<HTMLSelectElement>('format'),quality=el<HTMLInputElement>('quality'),smaller=el<HTMLInputElement>('smaller'),settings=el<HTMLFieldSetElement>('settings'),run=el<HTMLButtonElement>('run'),cancel=el<HTMLButtonElement>('cancel'),clear=el<HTMLButtonElement>('clear'),download=el<HTMLButtonElement>('download'),original=el<HTMLImageElement>('original'),result=el<HTMLImageElement>('result');
 let bitmap:ImageBitmap|null=null,source:Blob|null=null,sourceName='',originalUrl='',resultUrl='',resultName='',version=0,pending=false,phase:'idle'|'read'|'encode'='idle',previousUnit='kb';
 const status=(s:string)=>el('status').textContent=s,error=(s:string)=>el('error').textContent=s;
 const target=()=>format.value==='same'?source?.type||'image/jpeg':format.value;
 function range(){return byteRange(min.valueAsNumber,max.valueAsNumber,unit.value);}
 function controls(){file.disabled=pending;settings.disabled=!bitmap||pending;run.disabled=!bitmap||pending;cancel.disabled=phase==='idle';clear.disabled=!bitmap&&!file.value&&!pending;download.disabled=!resultUrl||pending;const png=target()==='image/png';el('quality-row').hidden=png;quality.disabled=png;el('format-note').textContent=png?'PNG output is redrawn without lossy quality adjustment; smaller dimensions may reduce size.':'JPG fills transparent areas with white; WebP can retain transparency.';}
 function rangeHint(){try{const r=range();el('range-hint').textContent='Accepted range: '+r.min.toLocaleString('en-US')+' to '+r.max.toLocaleString('en-US')+' bytes (inclusive).';}catch(e){el('range-hint').textContent=e instanceof Error?e.message:'Enter a valid range.';}}
 function dropResult(){if(resultUrl)URL.revokeObjectURL(resultUrl);resultUrl='';resultName='';result.removeAttribute('src');result.hidden=true;el('result-empty').hidden=false;el('result-stats').textContent='';el('range-result').textContent='';el('range-result').removeAttribute('data-state');download.textContent='Download image';}
 function dropSource(){bitmap?.close();bitmap=null;source=null;sourceName='';if(originalUrl)URL.revokeObjectURL(originalUrl);originalUrl='';original.removeAttribute('src');original.hidden=true;el('original-empty').hidden=false;el('original-stats').textContent='';el('file-info').textContent='';dropResult();}
 function clearAll(){version++;phase='idle';file.value='';dropSource();error('');status('Choose an image to begin.');controls();}
 clear.addEventListener('click',clearAll);
 cancel.addEventListener('click',()=>{if(phase==='read'){clearAll();status('Reading cancelled. Wait for the browser operation to finish.');}else if(phase==='encode'){version++;phase='idle';dropResult();status('Cancelled. Wait for the browser operation to finish.');controls();}});
 file.addEventListener('change',async()=>{
  if(pending)return;const token=++version;dropSource();error('');const f=file.files?.[0];if(!f){status('Choose an image to begin.');controls();return;}
  pending=true;phase='read';controls();status('Reading the image...');let candidate:ImageBitmap|null=null;
  try{
   if(!f.size||f.size>LIMITS.bytes)throw Error('Choose a non-empty image no larger than 20 MB.');
   const bytes=await f.arrayBuffer();if(token!==version)return;const meta=inspectImage(bytes);
   if(meta.type==='image/jpeg'&&!hasJpegEoi(bytes))throw Error('This JPEG is incomplete or damaged.');
   const clean=new Blob([bytes],{type:meta.type});candidate=await createImageBitmap(clean,{imageOrientation:'from-image'});if(token!==version)return;
   validateDimensions(candidate.width,candidate.height);bitmap=candidate;candidate=null;source=clean;sourceName=f.name;originalUrl=URL.createObjectURL(clean);original.src=originalUrl;original.hidden=false;el('original-empty').hidden=true;
   el('file-info').textContent=f.name;el('original-stats').textContent=meta.type.split('/')[1].toUpperCase()+' • '+bitmap.width+' × '+bitmap.height+' px • '+formatSize(clean.size);status('Image ready. Enter your required size range.');
  }catch(e){if(token===version){file.value='';dropSource();error(e instanceof Error?e.message:'Could not read image.');status('No image opened.');}}
  finally{candidate?.close();pending=false;phase='idle';controls();if(el('status').textContent?.includes('Wait for'))status('Reading cancelled. Choose an image.');}
 });
 for(const field of [min,max,unit,format,quality,smaller])field.addEventListener('input',()=>{
  if(field===unit&&previousUnit!==unit.value){const factor=unit.value==='bytes'?1024:1/1024;for(const i of [min,max])if(Number.isFinite(i.valueAsNumber))i.value=String(i.valueAsNumber*factor);previousUnit=unit.value;}
  min.step=max.step=unit.value==='bytes'?'1':'any';version++;dropResult();error('');el('quality-value').textContent=quality.value+'%';rangeHint();status('Settings changed. Find a new result.');controls();
 });
 run.addEventListener('click',async()=>{
  if(!bitmap||!source||pending)return;const token=++version;dropResult();error('');pending=true;phase='encode';controls();status('Finding an encoded image that fits your range...');
  let verified:ImageBitmap|null=null;
  try{
   const r=range(),w=bitmap.width,h=bitmap.height,src=bitmap,mime=target(),name=sourceName;
   const found=await findRange({width:w,height:h,range:r,mime,quality:quality.valueAsNumber/100,allowResize:smaller.checked,original:source,cancelled:()=>token!==version,encode:async(ow:number,oh:number,q:number)=>{
    const canvas=document.createElement('canvas');canvas.width=ow;canvas.height=oh;
    try{const ctx=canvas.getContext('2d');if(!ctx)throw Error('Canvas unavailable.');if(mime==='image/jpeg'){ctx.fillStyle='#fff';ctx.fillRect(0,0,ow,oh);}ctx.drawImage(src,0,0,ow,oh);return await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,mime,mime==='image/png'?undefined:q));}
    finally{canvas.width=0;canvas.height=0;}
   }});
   if(token!==version||!found)return;
   const bytes=await found.blob.arrayBuffer();if(token!==version)return;const meta=inspectImage(bytes);
   if(meta.type!==mime||(mime==='image/jpeg'&&!hasJpegEoi(bytes))||(!found.unchanged&&(meta.width!==found.width||meta.height!==found.height)))throw Error('The output failed format or dimensions verification.');
   verified=await createImageBitmap(found.blob,{imageOrientation:'from-image'});if(token!==version)return;
   if(verified.width!==found.width||verified.height!==found.height)throw Error('The output dimensions could not be verified.');
   resultUrl=URL.createObjectURL(found.blob);resultName=fixedKbName(name,mime);result.src=resultUrl;result.hidden=false;el('result-empty').hidden=true;
   el('result-stats').textContent=mime.split('/')[1].toUpperCase()+' • '+found.width+' × '+found.height+' px • '+formatSize(found.blob.size)+(found.unchanged?' • Original bytes retained':'')+(found.quality!==null?' • '+Math.round(found.quality*100)+'% quality':'');
   const fit=found.relation==='within',notice=el('range-result');notice.dataset.state=fit?'within':'outside';
   notice.textContent=fit?'Within range: '+formatSize(found.blob.size)+'.':(found.relation==='below'?'Below the minimum by ':'Above the maximum by ')+formatSize(found.relation==='below'?r.min-found.blob.size:found.blob.size-r.max)+'. This is the closest tested result, not a compliant match.';
   download.textContent=fit?'Download image':'Download outside-range result';status(fit?'Measured output fits both limits.':'No tested encoding fits the requested range. Adjust your settings and retry.');
  }catch(e){if(token===version){error(e instanceof Error?e.message:'Could not encode image.');status('No result created.');}}
  finally{verified?.close();pending=false;phase='idle';controls();if(el('status').textContent?.includes('Wait for'))status('Cancelled. You can try again.');}
 });
 download.addEventListener('click',()=>{if(!resultUrl||!resultName||pending)return;const a=document.createElement('a');a.href=resultUrl;a.download=resultName;document.body.append(a);a.click();a.remove();});
 window.addEventListener('pagehide',clearAll);rangeHint();controls();
}

