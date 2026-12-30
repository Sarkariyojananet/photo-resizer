import { inspectImage,hasJpegEoi } from './resize-image.mjs';
import {COLLAGE_LIMITS,collageCells,collagePlacement} from './collage-maker.mjs';
type Photo={name:string,bitmap:ImageBitmap,thumb:string};
const e=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById('cm-'+id) as T;
const file=e<HTMLInputElement>('file'),clear=e<HTMLButtonElement>('clear'),cancel=e<HTMLButtonElement>('cancel'),run=e<HTMLButtonElement>('run'),settings=e<HTMLFieldSetElement>('settings'),list=e('list'),download=e<HTMLButtonElement>('download'),preview=e<HTMLImageElement>('preview'),width=e<HTMLInputElement>('width'),height=e<HTMLInputElement>('height'),gap=e<HTMLInputElement>('gap'),layout=e<HTMLSelectElement>('layout'),fit=e<HTMLSelectElement>('fit'),format=e<HTMLSelectElement>('format'),background=e<HTMLInputElement>('background'),transparent=e<HTMLInputElement>('transparent'),quality=e<HTMLInputElement>('quality');
let photos:Photo[]=[],generation=0,selection=0,loading=false,activeLoad=false,encoding=false,resultUrl='',resultName='';
const status=(s:string)=>e('status').textContent=s,error=(s:string)=>e('error').textContent=s;
function controls(){
 file.disabled=activeLoad;
 settings.disabled=photos.length!==2&&photos.length!==4||loading;
 run.disabled=settings.disabled||encoding;clear.disabled=!photos.length&&!loading&&!file.value;cancel.disabled=!loading&&!encoding;
 layout.disabled=photos.length!==2;transparent.disabled=format.value==='image/jpeg';background.disabled=transparent.checked&&format.value!=='image/jpeg';quality.disabled=format.value==='image/png';e('quality-row').hidden=quality.disabled;
}
function invalidate(){generation++;if(resultUrl)URL.revokeObjectURL(resultUrl);resultUrl='';preview.hidden=true;preview.removeAttribute('src');download.disabled=true;e('empty').hidden=false;e('stats').textContent='';}
function revoke(p:Photo){p.bitmap.close();URL.revokeObjectURL(p.thumb);}
function resetPhotos(){photos.forEach(revoke);photos=[];invalidate();render();}
function render(focusIndex=-1,focusAction=''){
 list.replaceChildren();
 photos.forEach((p,i)=>{
  const li=document.createElement('li');li.className='rounded-lg border border-line p-3 flex flex-wrap items-center gap-3';li.dataset.index=String(i);
  const img=document.createElement('img');img.src=p.thumb;img.alt='';img.className='w-16 h-16 object-contain rounded-md border border-line checker';
  const details=document.createElement('div');details.className='min-w-0 flex-1 text-sm wrap-break-word';details.textContent=(i+1)+'. '+p.name+' · '+p.bitmap.width+' × '+p.bitmap.height+' px';
  const actions=document.createElement('div');actions.className='flex flex-wrap gap-2 w-full';
  for(const [label,action,disabled] of [['Move earlier','up',i===0],['Move later','down',i===photos.length-1],['Remove','remove',false]] as const){
   const b=document.createElement('button');b.type='button';b.textContent=label;b.dataset.action=action;b.className='min-h-11 px-3 py-2 text-sm font-semibold rounded-lg border border-line text-accent-dark disabled:opacity-50';b.disabled=disabled||loading;
   b.setAttribute('aria-label',label+' photo '+(i+1));b.addEventListener('click',()=>{
    invalidate();let at=i;if(action==='remove'){revoke(photos[i]);photos.splice(i,1);at=Math.min(i,photos.length-1);}
    else {at=action==='up'?i-1:i+1;[photos[at],photos[i]]=[photos[i],photos[at]];}
    render(at,action);status('Photos updated. Generate a new collage.');
   });actions.append(b);
  }
  li.append(img,details,actions);list.append(li);
 });
 if(photos.length===4)layout.value='2';if(photos.length===2&&layout.value!=='1')layout.value='2';
 e('count').textContent=photos.length+' photo(s) selected. '+(photos.length===2||photos.length===4?'Ready to arrange.':'Choose exactly two or four valid photos.');controls();
 if(focusIndex>=0){const row=list.querySelector('[data-index="'+focusIndex+'"]');const button=row?.querySelector<HTMLButtonElement>('[data-action="'+focusAction+'"]:not(:disabled)')??row?.querySelector<HTMLButtonElement>('button:not(:disabled)');button?.focus();}
}
function clearAll(){selection++;loading=false;file.value='';resetPhotos();error('');status('Choose two or four photos.');}
clear.addEventListener('click',clearAll);
file.addEventListener('change',async()=>{
 if(activeLoad)return;
 const token=++selection;loading=false;resetPhotos();error('');const files=Array.from(file.files??[]);
 if(!files.length){status('Choose two or four photos.');return;}
 if(files.length>COLLAGE_LIMITS.files||files.reduce((s,f)=>s+f.size,0)>COLLAGE_LIMITS.totalBytes){file.value='';error('Choose at most four files, totaling no more than 32 MB.');status('No files loaded.');controls();return;}
 loading=true;activeLoad=true;controls();let pixels=0,errors:string[]=[];
 try{
 for(const f of files){
  if(token!==selection)return;let bitmap:ImageBitmap|null=null,thumbCanvas:HTMLCanvasElement|null=null;
  try{
   status('Reading '+(photos.length+errors.length+1)+' of '+files.length+'...');
   if(!f.size||f.size>COLLAGE_LIMITS.fileBytes)throw Error('Each file must be 12 MB or smaller.');
   const bytes=await f.arrayBuffer();if(token!==selection)return;const meta=inspectImage(bytes);
   if(meta.width*meta.height>COLLAGE_LIMITS.inputPixels||meta.width>COLLAGE_LIMITS.side||meta.height>COLLAGE_LIMITS.side||pixels+meta.width*meta.height>COLLAGE_LIMITS.totalPixels)throw Error('This image exceeds the collage pixel limits.');
   if(meta.type==='image/jpeg'&&!hasJpegEoi(bytes))throw Error('This JPEG is incomplete.');
   bitmap=await createImageBitmap(new Blob([bytes],{type:meta.type}),{imageOrientation:'from-image'});if(token!==selection)return;
   if(bitmap.width*bitmap.height>COLLAGE_LIMITS.inputPixels||bitmap.width>COLLAGE_LIMITS.side||bitmap.height>COLLAGE_LIMITS.side||pixels+bitmap.width*bitmap.height>COLLAGE_LIMITS.totalPixels)throw Error('This image exceeds the collage pixel limits.');
   thumbCanvas=document.createElement('canvas');const scale=Math.min(1,128/Math.max(bitmap.width,bitmap.height));thumbCanvas.width=Math.max(1,Math.round(bitmap.width*scale));thumbCanvas.height=Math.max(1,Math.round(bitmap.height*scale));const ctx=thumbCanvas.getContext('2d');if(!ctx)throw Error('Canvas unavailable.');ctx.drawImage(bitmap,0,0,thumbCanvas.width,thumbCanvas.height);
   const blob=await new Promise<Blob|null>(resolve=>thumbCanvas!.toBlob(resolve,'image/png'));if(token!==selection)return;if(!blob)throw Error('Could not create preview.');
   pixels+=bitmap.width*bitmap.height;photos.push({name:f.name,bitmap,thumb:URL.createObjectURL(blob)});bitmap=null;
  }catch(err){if(token===selection)errors.push(f.name+': '+(err instanceof Error?err.message:'Could not read file.'));}
  finally{bitmap?.close();if(thumbCanvas){thumbCanvas.width=0;thumbCanvas.height=0;}}
 }
 if(token!==selection)return;loading=false;file.value='';render();error(errors.join(' '));status(photos.length===2||photos.length===4?'Photos ready. Choose layout and generate.':'Choose exactly two or four valid photos; a new selection replaces this batch.');
 }finally{activeLoad=false;controls();}
});
cancel.addEventListener('click',()=>{if(loading){clearAll();status('Loading cancelled.');}else if(encoding){invalidate();status('Cancelled. Wait for the current browser operation to finish.');controls();}});
for(const input of [width,height,gap,layout,fit,format,background,transparent,quality])input.addEventListener('input',()=>{invalidate();controls();e('quality-value').textContent=quality.value+'%';error('');status('Settings changed. Generate a new collage.');});
run.addEventListener('click',async()=>{
 if(encoding||loading||![2,4].includes(photos.length))return;
 invalidate();const token=generation;encoding=true;controls();error('');status('Creating collage...');let canvas:HTMLCanvasElement|null=null,verified:ImageBitmap|null=null;
 try{
  const w=width.valueAsNumber,h=height.valueAsNumber,cells=collageCells(w,h,gap.valueAsNumber,photos.length===4?2:Number(layout.value),photos.length),mime=format.value;
  if(!['image/png','image/jpeg','image/webp'].includes(mime))throw Error('Choose a supported format.');
  canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;const ctx=canvas.getContext('2d');if(!ctx)throw Error('Canvas unavailable.');
  if(!transparent.checked||mime==='image/jpeg'){ctx.fillStyle=background.value;ctx.fillRect(0,0,w,h);}
  ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
  photos.forEach((p,i)=>{
   const cell=cells[i],d=collagePlacement(p.bitmap.width,p.bitmap.height,cell,fit.value);
   ctx.save();ctx.beginPath();ctx.rect(cell.x,cell.y,cell.width,cell.height);ctx.clip();ctx.drawImage(p.bitmap,d.sx,d.sy,d.sw,d.sh,d.dx,d.dy,d.dw,d.dh);ctx.restore();
  });
  const blob=await new Promise<Blob|null>(resolve=>canvas!.toBlob(resolve,mime,quality.valueAsNumber/100));if(token!==generation)return;
  if(!blob||blob.type!==mime)throw Error('This browser cannot encode the selected format.');if(blob.size>COLLAGE_LIMITS.outputBytes)throw Error('Output exceeds 20 MB. Reduce the dimensions or choose a different format.');
  const bytes=await blob.arrayBuffer();if(token!==generation)return;const meta=inspectImage(bytes);if(meta.type!==mime||meta.width!==w||meta.height!==h||mime==='image/jpeg'&&!hasJpegEoi(bytes))throw Error('The result failed format or dimension checks.');
  verified=await createImageBitmap(blob);if(token!==generation)return;if(verified.width!==w||verified.height!==h)throw Error('The result could not be decoded at the expected dimensions.');
  resultUrl=URL.createObjectURL(blob);resultName='photo-collage.'+({'image/png':'png','image/jpeg':'jpg','image/webp':'webp'}[mime]);preview.src=resultUrl;preview.hidden=false;e('empty').hidden=true;e('stats').textContent=w+' × '+h+' px · '+(blob.size/1024).toFixed(2)+' KB';download.disabled=false;status('Collage ready to download.');
 }catch(err){if(token===generation){error(err instanceof Error?err.message:'Could not create collage.');status('No collage created.');}}
 finally{verified?.close();if(canvas){canvas.width=0;canvas.height=0;}encoding=false;controls();if(e('status').textContent?.startsWith('Cancelled.'))status('Cancelled. You can generate again.');}
});
download.addEventListener('click',()=>{if(!resultUrl)return;const a=document.createElement('a');a.href=resultUrl;a.download=resultName;document.body.appendChild(a);a.click();a.remove();});
window.addEventListener('pagehide',clearAll);controls();

