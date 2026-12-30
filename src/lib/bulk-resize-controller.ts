import { LIMITS, inspectImage, validateDimensions } from './resize-image.mjs';
import { BULK_LIMITS, validateBatch, validateSettings, planResize, resolveFormat, reserveOutputName, createStoredZip } from './bulk-resize.mjs';

type Settings = {mode:string; width:number; height:number; percent:number; stretch:boolean; upscale:boolean; format:string; quality:number};
type Dimensions = {width:number;height:number};
type Result = Dimensions & {name:string;blob:Blob;previewUrl:string;type:string};
type Row = { file:File; state:'queued'|'working'|'done'|'error'|'cancelled'; message:string; original?:Dimensions; result?:Result };

const el = (id:string) => document.getElementById(id)!;
const input = (id:string) => el(id) as HTMLInputElement;
const button = (id:string) => el(id) as HTMLButtonElement;
const select = (id:string) => el(id) as HTMLSelectElement;
const fieldset = el('bulk-settings') as HTMLFieldSetElement;
const run = button('bulk-run'), zip = button('bulk-zip'), cancel = button('bulk-cancel'), clear = button('bulk-clear');

let rows:Row[] = [], generation = 0, busy = false;
const downloads = new Map<string, ReturnType<typeof setTimeout>>();
const bytes = (n:number) => n >= 1024*1024 ? (n/(1024*1024)).toFixed(2)+' MB' : n >= 1024 ? (n/1024).toFixed(1)+' KB' : n+' B';
const status = (message = '') => { el('bulk-status').textContent = message; };
const error = (message = '') => { el('bulk-error').textContent = message; };
const dimensions = (d:Dimensions) => d.width+' × '+d.height+' px';
const current = (token:number) => token === generation;
const checkpoint = (token:number) => { if (!current(token)) throw new Error('Task cancelled.'); };
const completed = () => rows.flatMap(row => row.result ? [row.result] : []);
const outputBytes = () => completed().reduce((sum, result) => sum + result.blob.size, 0);
const currentMode = () => (document.querySelector('input[name="bulk-mode"]:checked') as HTMLInputElement)?.value;
const settings = ():Settings => ({
  mode:currentMode(), width:input('bulk-width').valueAsNumber, height:input('bulk-height').valueAsNumber,
  percent:input('bulk-percent').valueAsNumber, stretch:input('bulk-stretch').checked, upscale:input('bulk-upscale').checked,
  format:select('bulk-format').value, quality:input('bulk-quality').valueAsNumber,
});

function node<K extends keyof HTMLElementTagNameMap>(tag:K, text = '', classes = '') {
  const item=document.createElement(tag);
  if(text)item.textContent=text;
  if(classes)item.className=classes;
  return item;
}
function dispose(row:Row) {
  if(row.result) URL.revokeObjectURL(row.result.previewUrl);
  row.result=undefined;
}
function syncControls() {
  const selected=rows.length>0;
  fieldset.disabled=busy||!selected;
  run.disabled=busy||!selected;
  zip.disabled=busy||completed().length===0;
  cancel.disabled=!busy;
  clear.disabled=!selected&&!input('bulk-files').value;
  el('bulk-empty').hidden=selected;
  el('bulk-pixel-fields').hidden=currentMode()!=='pixels';
  el('bulk-percent-fields').hidden=currentMode()!=='percent';
  const stretching=input('bulk-stretch').checked;
  input('bulk-upscale').disabled=stretching;
  el('bulk-upscale-field').hidden=stretching;
  el('bulk-fit-note').textContent=stretching?'Every image is stretched to the exact dimensions. No crop or padding.':input('bulk-upscale').checked?'Each image fits within the box without cropping or stretching; smaller images may enlarge.':'Fit inside the width and height without cropping, stretching or enlarging smaller images.';
  el('bulk-quality-field').hidden=select('bulk-format').value==='image/png';
  input('bulk-quality').disabled=select('bulk-format').value==='image/png';
  el('bulk-quality-value').textContent=input('bulk-quality').value+'%';
}
function renderRows() {
  const list=el('bulk-results');list.replaceChildren();
  rows.forEach((row,index) => {
    const li=node('li','','min-w-0 rounded-lg border border-line p-3 space-y-2');li.dataset.state=row.state;
    const top=node('div','','flex flex-wrap items-start justify-between gap-2 min-w-0');
    top.append(node('h3',row.file.name,'font-semibold break-all min-w-0 text-sm'));
    const label = {queued:'Waiting',working:'Resizing',done:'Ready',error:'Could not resize',cancelled:'Cancelled'}[row.state];
    top.append(node('span',label, 'rounded px-2 py-1 text-xs font-semibold '+(row.state==='done'?'bg-mint text-accent-dark':row.state==='error'?'bg-red-100 text-red-900':'bg-paper text-muted')));
    li.append(top,node('p','Original: '+(row.original?dimensions(row.original)+' · ':'')+bytes(row.file.size),'text-xs text-muted wrap-break-word'));
    if(row.message)li.append(node('p',row.message,row.state==='error'?'text-sm font-semibold text-red-800':'text-xs text-muted'));
    if(row.result) {
      const result=row.result;
      const box=node('div','','grid grid-cols-[80px_minmax(0,1fr)] sm:grid-cols-[120px_minmax(0,1fr)] gap-3 items-center');
      const preview=node('img','','w-full max-h-30 object-contain rounded border border-line bg-paper p-1');
      preview.src=result.previewUrl;preview.alt='Resized preview of '+row.file.name;
      const details=node('div','','min-w-0 space-y-1');
      details.append(node('p',dimensions(result)+' · '+bytes(result.blob.size),'text-sm font-semibold wrap-break-word'),node('p',result.name,'text-xs text-muted break-all'));
      const get=node('button','Download image','min-h-11 mt-1 rounded-lg border border-line px-3 py-2 text-sm font-semibold text-accent-dark disabled:opacity-50');
      get.type='button';get.disabled=busy;get.dataset.download=String(index);
      get.setAttribute('aria-label','Download '+result.name);
      get.addEventListener('click',()=>{if(!busy&&row.result===result)download(result.blob,result.name);});
      details.append(get);box.append(preview,details);li.append(box);
    }
    list.append(li);
  });
  syncControls();
}
function discardResults() {
  generation++;
  for(const row of rows){dispose(row);row.state='queued';row.message='';}
}
function download(blob:Blob,name:string) {
  const url=URL.createObjectURL(blob), a=document.createElement('a');
  a.href=url;a.download=name;document.body.append(a);a.click();a.remove();
  downloads.set(url,setTimeout(()=>{URL.revokeObjectURL(url);downloads.delete(url)},30_000));
}
function clearSelection(message:string) {
  generation++;
  for(const row of rows)dispose(row);
  rows=[];input('bulk-files').value='';error();status(message);renderRows();
}
input('bulk-files').addEventListener('change',()=>{
  generation++;
  rows.forEach(dispose);rows=[];error();
  const files=Array.from(input('bulk-files').files||[]);
  if(!files.length){status('Choose images to begin.');renderRows();return;}
  try{
    const total=validateBatch(files);
    rows=files.map(file=>({file,state:'queued',message:''}));
    status(files.length+' image'+(files.length===1?'':'s')+' selected · '+bytes(total)+'. Choose the new size.');
  }catch(e){
    input('bulk-files').value='';
    error(e instanceof Error?e.message:'Could not select this batch.');
    status('Choose another batch.');
  }
  renderRows();
});
clear.addEventListener('click',()=>clearSelection('Selected images cleared.'));
cancel.addEventListener('click',()=>{
  if(!busy)return;
  generation++;
  for(const row of rows)if(row.state==='queued'||row.state==='working'){row.state='cancelled';row.message='Not processed.';}
  error();status('Cancelled. Finished images remain available after the current work stops.');renderRows();
});
function settingsChanged(){
  discardResults();error();status(rows.length?'Settings changed. Resize the batch to create new results.':'Choose images to begin.');renderRows();
}
fieldset.querySelectorAll('input,select').forEach(field=>{
  field.addEventListener(field instanceof HTMLSelectElement||field instanceof HTMLInputElement&&['radio','checkbox'].includes(field.type)?'change':'input',settingsChanged);
});

function createCanvas(width:number,height:number){const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;return canvas;}
function encode(canvas:HTMLCanvasElement,type:string,quality?:number):Promise<Blob>{
  return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(new Error('This browser could not encode the image.')),type,quality));
}

async function resizeOne(row:Row, chosen:Settings, token:number, reserved:Set<string>, remaining:number):Promise<Result> {
  const file=row.file;
  if(file.size<1)throw Error('The image file is empty.');
  if(file.size>LIMITS.bytes)throw Error('This image exceeds the 20 MB per-file input limit.');
  let original:ImageBitmap|null=null, outputImage:ImageBitmap|null=null;
  let canvas:HTMLCanvasElement|null=null, thumbnail:HTMLCanvasElement|null=null;
  try{
    let raw:ArrayBuffer|null=await file.arrayBuffer();
    checkpoint(token);
    const meta=inspectImage(raw);
    const verifiedInput=new Blob([raw],{type:meta.type});raw=null;
    original=await createImageBitmap(verifiedInput);
    checkpoint(token);
    row.original=validateDimensions(original.width,original.height);
    const planned=planResize(original.width,original.height,chosen);
    const type=resolveFormat(meta.type,chosen.format);
    canvas=createCanvas(planned.width,planned.height);
    const ctx=canvas.getContext('2d');
    if(!ctx)throw Error('Canvas is unavailable in this browser.');
    if(type==='image/jpeg'){ctx.fillStyle='#ffffff';ctx.fillRect(0,0,planned.width,planned.height);}
    ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
    ctx.drawImage(original,0,0,planned.width,planned.height);
    original.close();original=null;
    const output=await encode(canvas,type,type==='image/png'?undefined:chosen.quality/100);
    canvas.width=canvas.height=0;canvas=null;
    checkpoint(token);
    if(output.type!==type)throw Error('This browser cannot encode the selected format. Choose another format.');
    if(output.size>BULK_LIMITS.fileOutputBytes)throw Error('This output exceeds 20 MB. Lower the dimensions or choose a lossy format.');
    if(output.size>remaining)throw Error('This output would exceed the 64 MB batch output limit. Try smaller dimensions.');
    const actual=inspectImage(await output.arrayBuffer());
    checkpoint(token);
    if(actual.type!==type||actual.width!==planned.width||actual.height!==planned.height)throw Error('Output verification failed. Try a supported format.');
    // Decoding the encoded copy verifies dimensions and gives the real output
    // preview. Keep only a small thumbnail instead of retaining decoded images.
    outputImage=await createImageBitmap(output);
    checkpoint(token);
    if(outputImage.width!==actual.width||outputImage.height!==actual.height)throw Error('Decoded output dimensions did not match.');
    const s=Math.min(160/actual.width,160/actual.height,1);
    thumbnail=createCanvas(Math.max(1,Math.round(actual.width*s)),Math.max(1,Math.round(actual.height*s)));
    const thumbCtx=thumbnail.getContext('2d');
    if(!thumbCtx)throw Error('Preview is unavailable.');
    thumbCtx.imageSmoothingQuality='high';
    thumbCtx.drawImage(outputImage,0,0,thumbnail.width,thumbnail.height);
    outputImage.close(); outputImage=null;
    const preview=await encode(thumbnail,'image/png');
    checkpoint(token);
    const name=reserveOutputName(file.name,type,reserved);
    return {name,blob:output,previewUrl:URL.createObjectURL(preview),width:actual.width,height:actual.height,type};
  }finally{
    original?.close();outputImage?.close();
    if(canvas)canvas.width=canvas.height=0;
    if(thumbnail)thumbnail.width=thumbnail.height=0;
  }
}

run.addEventListener('click',async()=>{
  if(busy||!rows.length)return;
  error();
  let chosen:Settings;
  try{chosen=settings();validateSettings(chosen);}
  catch(e){error(e instanceof Error?e.message:'Enter valid size settings.');return;}
  discardResults();
  const token=generation, batch=rows.slice(),reserved=new Set<string>();
  busy=true;renderRows();
  let usedBytes=0;
  try{
    for(let index=0;index<batch.length;index++){
      if(!current(token))break;
      const row=batch[index];row.state='working';renderRows();
      status('Resizing image '+(index+1)+' of '+batch.length+'…');
      try{
        const result=await resizeOne(row,chosen,token,reserved,BULK_LIMITS.outputBytes-usedBytes);
        if(!current(token)){URL.revokeObjectURL(result.previewUrl);break;}
        row.result=result;row.state='done';usedBytes+=result.blob.size;
      }catch(e){
        if(!current(token))break;
        row.state='error';row.message=e instanceof Error?e.message:'Could not resize this image.';
      }
      renderRows();
      // Yield between files so cancellation and file reselection are responsive.
      await new Promise<void>(resolve=>setTimeout(resolve,0));
    }
    if(current(token)){
      const good=completed().length,bad=batch.length-good;
      status(good+' of '+batch.length+' images ready · '+bytes(outputBytes())+(bad?' · '+bad+' could not be resized. Review their errors.':'. Download a file or the ZIP.'));
    }
  }finally{busy=false;renderRows();}
});

zip.addEventListener('click',async()=>{
  if(busy)return;
  const items=completed();if(!items.length)return;
  const token=++generation;busy=true;error();status('Preparing a ZIP of '+items.length+' successful images…');renderRows();
  try{
    const archive=await createStoredZip(items,()=>current(token));
    if(!current(token))return;
    download(archive,'resized-images.zip');
    status('ZIP prepared · '+items.length+' images · '+bytes(archive.size)+'.');
  }catch(e){
    if(current(token)){error(e instanceof Error?e.message:'Could not create the ZIP. Download images individually.');status('Use individual downloads or try again.');}
  }finally{busy=false;renderRows();}
});

window.addEventListener('pagehide',()=>{
  generation++;rows.forEach(dispose);rows=[];
  for(const [url,timer] of downloads){clearTimeout(timer);URL.revokeObjectURL(url);}
  downloads.clear();input('bulk-files').value='';
});
window.addEventListener('pageshow',event=>{if(event.persisted){error();status('Choose images to begin.');renderRows();}});
renderRows();
