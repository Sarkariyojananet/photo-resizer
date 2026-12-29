import {LIMITS,inspectImage,hasJpegEoi,validateDimensions,outputName} from './resize-image.mjs';
import {presetRect,centerPresetCrop,presetPlacement,presetRange,selectPresetEncoding} from './photo-preset-editor.mjs';
type Format='image/jpeg'|'image/png'|'image/webp';
export function mountPreset(root:HTMLElement){
 const e=<T extends HTMLElement=HTMLElement>(id:string)=>root.querySelector('#pp-'+id) as T;
 const file=e<HTMLInputElement>('file'),settings=e<HTMLFieldSetElement>('settings'),run=e<HTMLButtonElement>('run'),clear=e<HTMLButtonElement>('clear'),cancel=e<HTMLButtonElement>('cancel'),download=e<HTMLButtonElement>('download'),orig=e<HTMLImageElement>('original'),result=e<HTMLImageElement>('result'),box=e('crop-box'),w=e<HTMLInputElement>('width'),h=e<HTMLInputElement>('height'),format=e<HTMLSelectElement>('format'),fit=e<HTMLSelectElement>('fit'),quality=e<HTMLInputElement>('quality'),min=e<HTMLInputElement>('min'),max=e<HTMLInputElement>('max');
 const kind=root.dataset.kind||'photo',rangeEnabled=!!min&&!!max;let bitmap:ImageBitmap|null=null,sourceName='',originalUrl='',resultUrl='',resultName='',generation=0,selection=0,reading=false,readPending=false,encoding=false;
 const status=(s:string)=>e('status').textContent=s,error=(s:string)=>e('error').textContent=s;
 const cropFields=['x','y','cw','ch'].map(id=>e<HTMLInputElement>(id)),size=(n:number)=>n+' bytes ('+(n/1024).toFixed(2)+' KB)';
 function controls(){file.disabled=readPending;settings.disabled=!bitmap||reading;run.disabled=!bitmap||reading||encoding;clear.disabled=!file.value&&!bitmap&&!reading;cancel.disabled=!reading&&!encoding;quality.disabled=format.value==='image/png';e('quality-row').hidden=quality.disabled;}
 function invalidate(){generation++;if(resultUrl)URL.revokeObjectURL(resultUrl);resultUrl='';resultName='';result.removeAttribute('src');result.hidden=true;e('result-empty').hidden=false;e('result-stats').textContent='';e('target-result').textContent='';download.disabled=true;}
 function rect(){if(!bitmap)throw Error('Choose an image first.');return presetRect(bitmap.width,bitmap.height,{x:cropFields[0].valueAsNumber,y:cropFields[1].valueAsNumber,width:cropFields[2].valueAsNumber,height:cropFields[3].valueAsNumber});}
 function updateBox(){try{if(!bitmap)throw Error();const r=rect();box.style.left=100*r.x/bitmap.width+'%';box.style.top=100*r.y/bitmap.height+'%';box.style.width=100*r.width/bitmap.width+'%';box.style.height=100*r.height/bitmap.height+'%';box.hidden=false;e('crop-note').textContent='Selected area: '+r.width+' × '+r.height+' px.';}catch{box.hidden=true;e('crop-note').textContent=bitmap?'Enter a valid crop within the original image.':'';}}
 function setRect(r:{x:number,y:number,width:number,height:number}){[r.x,r.y,r.width,r.height].forEach((v,i)=>cropFields[i].value=String(v));updateBox();}
 function dropOriginal(){bitmap?.close();bitmap=null;sourceName='';if(originalUrl)URL.revokeObjectURL(originalUrl);originalUrl='';orig.removeAttribute('src');orig.hidden=true;box.hidden=true;e('original-empty').hidden=false;e('original-stats').textContent='';e('file-info').textContent='';e('crop-note').textContent='';invalidate();controls();}
 function clearAll(){selection++;reading=false;file.value='';dropOriginal();error('');status('Choose an image to begin.');}
 clear.addEventListener('click',clearAll);
 cancel.addEventListener('click',()=>{if(reading){clearAll();status('Reading cancelled.');}else if(encoding){invalidate();status('Cancelled. Wait for the current browser operation to finish.');controls();}});
 file.addEventListener('change',async()=>{
  if(readPending)return;const token=++selection;reading=false;dropOriginal();error('');const f=file.files?.[0];if(!f){status('Choose an image to begin.');return;}
  reading=true;readPending=true;controls();status('Reading image...');let decoded:ImageBitmap|null=null;
  try{
   if(!f.size||f.size>LIMITS.bytes)throw Error('Choose a non-empty image no larger than 20 MB.');
   const bytes=await f.arrayBuffer();if(token!==selection)return;const meta=inspectImage(bytes);
   if(meta.type==='image/jpeg'&&!hasJpegEoi(bytes))throw Error('This JPEG is incomplete.');
   const clean=new Blob([bytes],{type:meta.type});decoded=await createImageBitmap(clean,{imageOrientation:'from-image'});if(token!==selection)return;
   validateDimensions(decoded.width,decoded.height);bitmap=decoded;decoded=null;sourceName=f.name;originalUrl=URL.createObjectURL(clean);orig.src=originalUrl;orig.hidden=false;e('original-empty').hidden=true;e('file-info').textContent=f.name;e('original-stats').textContent=bitmap.width+' × '+bitmap.height+' px · '+size(f.size);
   cropFields[0].max=String(bitmap.width-1);cropFields[1].max=String(bitmap.height-1);cropFields[2].max=String(bitmap.width);cropFields[3].max=String(bitmap.height);
   setRect({x:0,y:0,width:bitmap.width,height:bitmap.height});status('Image ready. Choose exact output dimensions and crop.');
  }catch(err){if(token===selection){file.value='';dropOriginal();error(err instanceof Error?err.message:'Could not decode image.');status('Unable to read image.');}}
  finally{decoded?.close();readPending=false;if(token===selection)reading=false;controls();}
 });
 function changed(){invalidate();updateBox();controls();e('quality-value').textContent=quality.value+'%';error('');status('Settings changed. Generate a new result.');}
 for(const field of [w,h,format,fit,quality,...cropFields,...(rangeEnabled?[min,max]:[])])field.addEventListener('input',changed);
 e<HTMLButtonElement>('reset-crop').addEventListener('click',()=>{if(!bitmap)return;setRect({x:0,y:0,width:bitmap.width,height:bitmap.height});changed();});
 e<HTMLButtonElement>('center-crop').addEventListener('click',()=>{if(!bitmap)return;try{setRect(centerPresetCrop(bitmap.width,bitmap.height,w.valueAsNumber,h.valueAsNumber));changed();}catch(err){error(err instanceof Error?err.message:'Invalid dimensions.');}});
 run.addEventListener('click',async()=>{
  if(!bitmap||encoding||reading)return;invalidate();const token=generation;encoding=true;controls();error('');status('Preparing image...');let canvas:HTMLCanvasElement|null=null,verified:ImageBitmap|null=null;
  try{
   const d=validateDimensions(w.valueAsNumber,h.valueAsNumber),r=rect(),mime=format.value as Format,name=sourceName,range=presetRange(rangeEnabled?min.value:'',rangeEnabled?max.value:''),placement=presetPlacement(r,d.width,d.height,fit.value);
   if(!['image/jpeg','image/png','image/webp'].includes(mime))throw Error('Choose JPG, PNG or WebP.');
   canvas=document.createElement('canvas');canvas.width=d.width;canvas.height=d.height;const ctx=canvas.getContext('2d');if(!ctx)throw Error('Canvas unavailable.');
   // White padding and transparent-pixel compositing for application-friendly output.
   ctx.fillStyle='#fff';ctx.fillRect(0,0,d.width,d.height);ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
   ctx.drawImage(bitmap,placement.sx,placement.sy,placement.sw,placement.sh,placement.dx,placement.dy,placement.dw,placement.dh);
   let attempt=0;const chosen=await selectPresetEncoding({quality:quality.valueAsNumber/100,lossless:mime==='image/png',range,cancelled:()=>token!==generation,encode:(q:number)=>{status('Encoding candidate '+(++attempt)+'...');return new Promise<Blob>((resolve,reject)=>canvas!.toBlob(b=>b&&b.type===mime?resolve(b):reject(Error('This browser cannot encode the chosen format.')),mime,q));}});if(token!==generation||!chosen)return;
   const blob=chosen.blob;if(blob.size>LIMITS.bytes)throw Error('Output exceeds 20 MB. Reduce dimensions or lossy quality.');
   const bytes=await blob.arrayBuffer();if(token!==generation)return;const meta=inspectImage(bytes);if(meta.type!==mime||meta.width!==d.width||meta.height!==d.height||mime==='image/jpeg'&&!hasJpegEoi(bytes))throw Error('The encoded result failed format or dimension checks.');
   verified=await createImageBitmap(blob);if(token!==generation)return;if(verified.width!==d.width||verified.height!==d.height)throw Error('The output failed decoding.');
   resultUrl=URL.createObjectURL(blob);resultName=outputName(name,mime,kind);result.src=resultUrl;result.hidden=false;e('result-empty').hidden=true;e('result-stats').textContent=d.width+' × '+d.height+' px · '+size(blob.size)+' · '+({ 'image/jpeg':'JPG','image/png':'PNG','image/webp':'WebP'}[mime]);download.disabled=false;
   const rangeActive=range.lo!==null||range.hi!==null;e('target-result').textContent=rangeActive?(chosen.met?'Requested file-size range met.':'Requested file-size range NOT met. Closest tested output; check portal requirements before using.')+' Tested '+chosen.attempts+' candidate(s).':'No file-size range requested.';
   status(chosen.met?'Image ready to download.':'Output available, but requested file-size range was not met.');
  }catch(err){if(token===generation){error(err instanceof Error?err.message:'Could not prepare image.');status('No result created.');}}
  finally{verified?.close();if(canvas){canvas.width=0;canvas.height=0;}encoding=false;controls();if(e('status').textContent?.startsWith('Cancelled.'))status('Cancelled. You can generate again.');}
 });
 download.addEventListener('click',()=>{if(!resultUrl||!resultName)return;const a=document.createElement('a');a.href=resultUrl;a.download=resultName;document.body.append(a);a.click();a.remove();});window.addEventListener('pagehide',clearAll);controls();
}

