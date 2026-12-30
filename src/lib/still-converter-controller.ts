import {LIMITS,validateDimensions} from './resize-image.mjs';
import {FORMAT_LABELS,inspectConversionImage,validateConversion,conversionName} from './still-converter.mjs';
type Format='image/jpeg'|'image/png'|'image/webp';
export function mountStillConverter(root:HTMLElement){
 const el=<T extends HTMLElement=HTMLElement>(id:string)=>root.querySelector('#sc-'+id) as T;
 const file=el<HTMLInputElement>('file'),format=el<HTMLSelectElement>('format'),quality=el<HTMLInputElement>('quality'),bg=el<HTMLInputElement>('bg'),settings=el<HTMLFieldSetElement>('settings'),run=el<HTMLButtonElement>('run'),clear=el<HTMLButtonElement>('clear'),cancel=el<HTMLButtonElement>('cancel'),download=el<HTMLButtonElement>('download'),original=el<HTMLImageElement>('original'),result=el<HTMLImageElement>('result');
 const fixed=root.dataset.target||'',requiredSource=root.dataset.source||'';let bitmap:ImageBitmap|null=null,source:Format|null=null,sourceName='',origUrl='',resultUrl='',resultName='',generation=0,selection=0,reading=false,readPending=false,encoding=false;
 const status=(s:string)=>el('status').textContent=s,error=(s:string)=>el('error').textContent=s;
 const size=(n:number)=>n>=1048576?(n/1048576).toFixed(2)+' MB':n>=1024?(n/1024).toFixed(2)+' KB':n+' bytes';
 function controls(){file.disabled=readPending;settings.disabled=!bitmap||reading;run.disabled=!bitmap||reading||encoding||source===format.value;clear.disabled=!file.value&&!bitmap&&!reading;cancel.disabled=!reading&&!encoding;format.disabled=!!fixed;quality.disabled=format.value==='image/png';el('quality-row').hidden=quality.disabled;bg.disabled=format.value!=='image/jpeg';el('bg-row').hidden=bg.disabled;}
 function invalidate(){generation++;if(resultUrl)URL.revokeObjectURL(resultUrl);resultUrl='';resultName='';result.removeAttribute('src');result.hidden=true;el('result-empty').hidden=false;el('result-stats').textContent='';download.disabled=true;download.textContent='Download '+(fixed?FORMAT_LABELS[fixed as Format]:'converted image');}
 function dropOriginal(){bitmap?.close();bitmap=null;source=null;sourceName='';if(origUrl)URL.revokeObjectURL(origUrl);origUrl='';original.removeAttribute('src');original.hidden=true;el('original-empty').hidden=false;el('original-stats').textContent='';el('file-info').textContent='';invalidate();for(const option of format.options)option.disabled=false;controls();}
 function clearAll(){selection++;reading=false;file.value='';dropOriginal();error('');status('Choose an image to begin.');}
 clear.addEventListener('click',clearAll);
 cancel.addEventListener('click',()=>{if(reading){clearAll();status('Reading cancelled.');}else if(encoding){invalidate();status('Cancelled. Wait for the current browser operation to finish.');controls();}});
 file.addEventListener('change',async()=>{
  if(readPending)return;
  const token=++selection;reading=false;dropOriginal();error('');const f=file.files?.[0];if(!f){status('Choose an image to begin.');return;}
  reading=true;readPending=true;controls();status('Reading image...');let decoded:ImageBitmap|null=null;
  try{
   if(!f.size||f.size>LIMITS.bytes)throw Error('Choose a non-empty image no larger than 20 MB.');
   const bytes=await f.arrayBuffer();if(token!==selection)return;
   const meta=inspectConversionImage(bytes);
   if(fixed)validateConversion(meta.type,fixed,requiredSource);
   const clean=new Blob([bytes],{type:meta.type});decoded=await createImageBitmap(clean,{imageOrientation:'from-image'});
   if(token!==selection)return;validateDimensions(decoded.width,decoded.height);
   bitmap=decoded;decoded=null;source=meta.type as Format;sourceName=f.name;origUrl=URL.createObjectURL(clean);original.src=origUrl;original.hidden=false;el('original-empty').hidden=true;el('file-info').textContent=f.name;el('original-stats').textContent=FORMAT_LABELS[source]+' · '+bitmap.width+' × '+bitmap.height+' px · '+size(f.size);
   for(const option of format.options)option.disabled=option.value===source;
   format.value=fixed|| (source==='image/png'?'image/jpeg':'image/png');
   status('Image ready. Convert to '+FORMAT_LABELS[format.value as Format]+'.');
  }catch(err){if(token===selection){file.value='';dropOriginal();error(err instanceof Error?err.message:'Could not read image.');status('Unable to read image.');}}
  finally{decoded?.close();readPending=false;if(token===selection)reading=false;controls();}
 });
 format.addEventListener('change',()=>{invalidate();controls();el('quality-value').textContent=quality.value+'%';error('');status('Settings changed. Convert again.');});
 for(const field of [quality,bg])field.addEventListener('input',()=>{invalidate();controls();el('quality-value').textContent=quality.value+'%';error('');status('Settings changed. Convert again.');});
 run.addEventListener('click',async()=>{
  if(!bitmap||!source||encoding||reading)return;invalidate();const token=generation;encoding=true;controls();error('');status('Converting image...');let canvas:HTMLCanvasElement|null=null,verified:ImageBitmap|null=null;
  try{
   const mime=validateConversion(source,format.value,requiredSource) as Format,w=bitmap.width,h=bitmap.height,name=sourceName;canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
   const ctx=canvas.getContext('2d');if(!ctx)throw Error('Canvas unavailable.');
   if(mime==='image/jpeg'){ctx.fillStyle=bg.value;ctx.fillRect(0,0,w,h);}ctx.drawImage(bitmap,0,0);
   const blob=await new Promise<Blob|null>(resolve=>canvas!.toBlob(resolve,mime,mime==='image/png'?undefined:quality.valueAsNumber/100));if(token!==generation)return;
   if(!blob||blob.type!==mime)throw Error('This browser cannot encode '+FORMAT_LABELS[mime]+'.');
   if(blob.size>LIMITS.bytes)throw Error('Output exceeds 20 MB. Try a smaller image or lower lossy quality.');
   const bytes=await blob.arrayBuffer();if(token!==generation)return;const meta=inspectConversionImage(bytes);
   if(meta.type!==mime||meta.width!==w||meta.height!==h)throw Error('The encoded result failed format or dimensions verification.');
   verified=await createImageBitmap(blob);if(token!==generation)return;if(verified.width!==w||verified.height!==h)throw Error('The result could not be decoded.');
   resultUrl=URL.createObjectURL(blob);resultName=conversionName(name,mime);result.src=resultUrl;result.hidden=false;el('result-empty').hidden=true;el('result-stats').textContent=FORMAT_LABELS[mime]+' · '+w+' × '+h+' px · '+size(blob.size);download.textContent='Download '+FORMAT_LABELS[mime];download.disabled=false;status('Converted image ready to download.');
  }catch(err){if(token===generation){error(err instanceof Error?err.message:'Conversion failed.');status('No result created.');}}
  finally{verified?.close();if(canvas){canvas.width=0;canvas.height=0;}encoding=false;controls();if(el('status').textContent?.startsWith('Cancelled.'))status('Cancelled. You can convert again.');}
 });
 download.addEventListener('click',()=>{if(!resultUrl||!resultName)return;const a=document.createElement('a');a.href=resultUrl;a.download=resultName;document.body.append(a);a.click();a.remove();});
 window.addEventListener('pagehide',clearAll);controls();
}

