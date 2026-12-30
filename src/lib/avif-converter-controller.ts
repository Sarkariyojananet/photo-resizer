import {AVIF_LIMITS,AVIF_TARGETS,inspectStillAvif,validateAvifDecoded,validateAvifExport,avifOutputName} from './avif-converter.mjs';
type Format='image/png'|'image/jpeg'|'image/webp';
const e=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById('av-'+id) as T;
const file=e<HTMLInputElement>('file'),format=e<HTMLSelectElement>('format'),quality=e<HTMLInputElement>('quality'),bg=e<HTMLInputElement>('bg'),settings=e<HTMLFieldSetElement>('settings'),run=e<HTMLButtonElement>('run'),clear=e<HTMLButtonElement>('clear'),cancel=e<HTMLButtonElement>('cancel'),download=e<HTMLButtonElement>('download'),original=e<HTMLImageElement>('original'),result=e<HTMLImageElement>('result');
let bitmap:ImageBitmap|null=null,sourceName='',origUrl='',resultUrl='',resultName='',generation=0,selection=0,reading=false,readPending=false,encoding=false;
const status=(s:string)=>e('status').textContent=s,error=(s:string)=>e('error').textContent=s,size=(n:number)=>n>=1048576?(n/1048576).toFixed(2)+' MB':n>=1024?(n/1024).toFixed(2)+' KB':n+' bytes';
function controls(){file.disabled=readPending;settings.disabled=!bitmap||reading;run.disabled=!bitmap||reading||encoding;clear.disabled=!file.value&&!bitmap&&!reading;cancel.disabled=!reading&&!encoding;quality.disabled=format.value==='image/png';e('quality-row').hidden=quality.disabled;bg.disabled=format.value!=='image/jpeg';e('bg-row').hidden=bg.disabled;}
function invalidate(){generation++;if(resultUrl)URL.revokeObjectURL(resultUrl);resultUrl='';resultName='';result.removeAttribute('src');result.hidden=true;e('result-empty').hidden=false;e('result-stats').textContent='';download.disabled=true;}
function dropOriginal(){bitmap?.close();bitmap=null;sourceName='';if(origUrl)URL.revokeObjectURL(origUrl);origUrl='';original.removeAttribute('src');original.hidden=true;e('original-empty').hidden=false;e('original-stats').textContent='';e('file-info').textContent='';invalidate();controls();}
function clearAll(){selection++;reading=false;file.value='';dropOriginal();error('');status('Choose a still AVIF image to begin.');}
clear.addEventListener('click',clearAll);
cancel.addEventListener('click',()=>{if(reading){clearAll();status('Reading cancelled.');}else if(encoding){invalidate();status('Cancelled. Wait for the current browser operation to finish.');controls();}});
file.addEventListener('change',async()=>{
 if(readPending)return;const token=++selection;reading=false;dropOriginal();error('');const f=file.files?.[0];if(!f){status('Choose a still AVIF image to begin.');return;}
 reading=true;readPending=true;controls();status('Reading AVIF...');let decoded:ImageBitmap|null=null;
 try{
  if(!f.size||f.size>AVIF_LIMITS.inputBytes)throw Error('Choose an AVIF no larger than 12 MB.');
  const bytes=await f.arrayBuffer();if(token!==selection)return;inspectStillAvif(bytes);
  const clean=new Blob([bytes],{type:'image/avif'});
  try{decoded=await createImageBitmap(clean,{imageOrientation:'from-image'});}catch{throw Error('Could not decode this AVIF. It may be damaged or unsupported by your browser.');}
  if(token!==selection)return;validateAvifDecoded(decoded.width,decoded.height);
  bitmap=decoded;decoded=null;sourceName=f.name;origUrl=URL.createObjectURL(clean);original.src=origUrl;original.hidden=false;e('original-empty').hidden=true;e('file-info').textContent=f.name;e('original-stats').textContent='AVIF · '+bitmap.width+' × '+bitmap.height+' px · '+size(f.size);
  format.value='image/png';status('Image ready. Choose PNG, JPG or WebP.');
 }catch(err){if(token===selection){file.value='';dropOriginal();error(err instanceof Error?err.message:'Unable to decode AVIF.');status('Unable to read image.');}}
 finally{decoded?.close();readPending=false;if(token===selection)reading=false;controls();}
});
format.addEventListener('change',()=>{invalidate();controls();e('quality-value').textContent=quality.value+'%';error('');status('Settings changed. Convert again.');});
for(const field of [quality,bg])field.addEventListener('input',()=>{invalidate();controls();e('quality-value').textContent=quality.value+'%';error('');status('Settings changed. Convert again.');});
run.addEventListener('click',async()=>{
 if(!bitmap||encoding||reading)return;invalidate();const token=generation;encoding=true;controls();error('');status('Converting AVIF...');let canvas:HTMLCanvasElement|null=null,verified:ImageBitmap|null=null;
 try{
  const mime=format.value as Format,w=bitmap.width,h=bitmap.height,name=sourceName;if(!Object.hasOwn(AVIF_TARGETS,mime))throw Error('Choose JPG, PNG or WebP.');
  canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;const ctx=canvas.getContext('2d');if(!ctx)throw Error('Canvas unavailable.');
  if(mime==='image/jpeg'){ctx.fillStyle=bg.value;ctx.fillRect(0,0,w,h);}ctx.drawImage(bitmap,0,0);
  const blob=await new Promise<Blob|null>(resolve=>canvas!.toBlob(resolve,mime,mime==='image/png'?undefined:quality.valueAsNumber/100));if(token!==generation)return;
  if(!blob||blob.type!==mime)throw Error('This browser cannot encode the selected format.');
  if(blob.size>AVIF_LIMITS.outputBytes)throw Error('Output exceeds 20 MB. Try a smaller source or lower lossy quality.');
  const bytes=await blob.arrayBuffer();if(token!==generation)return;validateAvifExport(bytes,mime,w,h);
  verified=await createImageBitmap(blob);if(token!==generation)return;if(verified.width!==w||verified.height!==h)throw Error('The encoded result could not be decoded.');
  resultUrl=URL.createObjectURL(blob);resultName=avifOutputName(name,mime);result.src=resultUrl;result.hidden=false;e('result-empty').hidden=true;e('result-stats').textContent=AVIF_TARGETS[mime].toUpperCase()+' · '+w+' × '+h+' px · '+size(blob.size);download.disabled=false;status('Converted image ready to download.');
 }catch(err){if(token===generation){error(err instanceof Error?err.message:'Conversion failed.');status('No result created.');}}
 finally{verified?.close();if(canvas){canvas.width=0;canvas.height=0;}encoding=false;controls();if(e('status').textContent?.startsWith('Cancelled.'))status('Cancelled. You can convert again.');}
});
download.addEventListener('click',()=>{if(!resultUrl||!resultName)return;const a=document.createElement('a');a.href=resultUrl;a.download=resultName;document.body.append(a);a.click();a.remove();});
window.addEventListener('pagehide',clearAll);controls();

