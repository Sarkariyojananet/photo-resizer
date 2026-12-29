import {LIMITS,validateDimensions} from './resize-image.mjs';
import {inspectConversionImage,FORMAT_LABELS} from './still-converter.mjs';
import {pngParts} from './compress-format.mjs';
import {FIXED_EXAMPLES,fixedFitPlan,fixedPixelName} from './fixed-pixels.mjs';
const e=(id:string)=>document.getElementById('fp-'+id)!;
const input=(id:string)=>e(id) as HTMLInputElement,button=(id:string)=>e(id) as HTMLButtonElement,img=(id:string)=>e(id) as HTMLImageElement,select=(id:string)=>e(id) as HTMLSelectElement,settings=e('settings') as HTMLFieldSetElement;
let bitmap:ImageBitmap|null=null,sourceName='',sourceType='',originalUrl='',resultUrl='',resultName='',selection=0,generation=0,busy=false;
const size=(n:number)=>(n/1024).toFixed(2)+' KB ('+n.toLocaleString('en-US')+' bytes)';
const status=(s='')=>{e('status').textContent=s;},error=(s='')=>{e('error').textContent=s;};
const mode=()=> (document.querySelector('input[name=fp-fit]:checked') as HTMLInputElement).value;
const mime=()=>select('format').value==='same'?sourceType:select('format').value;
const solid=()=>mime()==='image/jpeg'||select('bg-mode').value==='solid';
const getPlan=()=>fixedFitPlan(bitmap!.width,bitmap!.height,input('width').valueAsNumber,input('height').valueAsNumber,mode(),select('horizontal').value,select('vertical').value);
function refresh(){button('run').disabled=!bitmap||busy;button('cancel').disabled=!busy;}
function clearResult(){generation++;if(resultUrl)URL.revokeObjectURL(resultUrl);resultUrl='';resultName='';img('result').removeAttribute('src');img('result').hidden=true;e('result-empty').hidden=false;e('result-stats').textContent='';e('verified').textContent='';button('download').disabled=true;refresh();}
function clearOriginal(){bitmap?.close();bitmap=null;sourceName='';sourceType='';clearResult();if(originalUrl)URL.revokeObjectURL(originalUrl);originalUrl='';img('original').removeAttribute('src');img('original').hidden=true;e('original-empty').hidden=false;e('original-stats').textContent='';e('file-info').textContent='';e('plan').textContent='Choose a photo and dimensions to see the fit plan.';button('clear').disabled=true;settings.disabled=true;}
function syncOptions(){const type=mime();e('bg-mode-label').hidden=type==='image/jpeg';select('bg-mode').disabled=type==='image/jpeg';e('color-field').hidden=!solid();input('color').disabled=!solid();e('quality-field').hidden=type==='image/png';input('quality').disabled=type==='image/png';e('quality-value').textContent=input('quality').value+'%';e('color-value').textContent=input('color').value.toUpperCase();e('format-note').textContent=type==='image/jpeg'?'JPG uses the chosen solid background for padding and any source transparency.':type==='image/png'?'PNG can keep transparency; no lossy quality setting.':'WebP can keep transparency when your browser supports encoding it.';}
const round=(n:number)=>String(Math.round(n*10)/10);
function syncPlan(){if(!bitmap)return;try{const p=getPlan();e('plan').textContent='Exact canvas: '+p.width+' × '+p.height+' px. '+(p.mode==='crop'?(p.cropped?'Crop a '+round(p.sw)+' × '+round(p.sh)+' px source area, then scale to fill.':'Source proportions match the target; no cropping needed.'):'Keep the full source image, fitted to about '+round(p.dw)+' × '+round(p.dh)+' px with '+round(Math.max(0,p.width-p.dw))+' px total horizontal padding, '+round(Math.max(0,p.height-p.dh))+' px total vertical padding.');}catch(ex){e('plan').textContent=ex instanceof Error?ex.message:'Enter valid target dimensions.';}}
function changed(){clearResult();error();status();syncOptions();syncPlan();}
input('file').addEventListener('change',async()=>{
 const token=++selection;clearOriginal();error();status();const file=input('file').files?.[0];if(!file)return;button('clear').disabled=false;status('Reading photo.');
 let decoded:ImageBitmap|null=null;
 try{
  if(file.size>LIMITS.bytes)throw Error('Choose an image no larger than 20 MB.');const bytes=await file.arrayBuffer();if(token!==selection)return;const meta=inspectConversionImage(bytes);if(meta.type==='image/png')pngParts(bytes);
  const blob=new Blob([bytes],{type:meta.type});decoded=await createImageBitmap(blob);if(token!==selection)return;validateDimensions(decoded.width,decoded.height);bitmap=decoded;decoded=null;sourceName=file.name;sourceType=meta.type;
  originalUrl=URL.createObjectURL(blob);img('original').src=originalUrl;img('original').hidden=false;e('original-empty').hidden=true;e('file-info').textContent=file.name;e('original-stats').textContent=bitmap.width+' × '+bitmap.height+' px · '+size(file.size)+' · '+FORMAT_LABELS[sourceType];settings.disabled=false;button('clear').disabled=false;syncOptions();syncPlan();refresh();status('Photo ready. Choose an exact pixel size.');
 }catch(ex){if(token!==selection)return;clearOriginal();input('file').value='';status();error(ex instanceof Error?ex.message:'Could not read this photo.');}
 finally{decoded?.close();}
});
button('clear').addEventListener('click',()=>{selection++;input('file').value='';clearOriginal();error();status('Photo cleared.');});
button('cancel').addEventListener('click',()=>{if(!busy)return;clearResult();error();status('Resizing cancelled.');});
select('preset').addEventListener('change',()=>{const preset=FIXED_EXAMPLES[select('preset').value];if(preset){input('width').value=String(preset[0]);input('height').value=String(preset[1]);}changed();});
for(const id of ['width','height'])input(id).addEventListener('input',()=>{select('preset').value='custom';changed();});
for(const id of ['horizontal','vertical','format','bg-mode'])select(id).addEventListener('change',changed);
for(const id of ['color','quality'])input(id).addEventListener('input',changed);
document.querySelectorAll('input[name=fp-fit]').forEach(r=>r.addEventListener('change',changed));
button('run').addEventListener('click',async()=>{
 if(!bitmap||busy)return;clearResult();error();status();const token=generation,source=bitmap,name=sourceName,type=mime(),fill=solid();let canvas:HTMLCanvasElement|null=null;
 try{
  if(!Object.hasOwn(FORMAT_LABELS,type))throw Error('Choose a supported output format.');
  const p=getPlan();busy=true;refresh();status('Fitting photo to exact pixels.');
  canvas=document.createElement('canvas');canvas.width=p.width;canvas.height=p.height;const ctx=canvas.getContext('2d');if(!ctx)throw Error('Canvas is unavailable.');
  if(fill){const bg=input('color').value;if(!/^#[0-9a-f]{6}$/i.test(bg))throw Error('Choose a valid background color.');ctx.fillStyle=bg;ctx.fillRect(0,0,p.width,p.height);}
  ctx.imageSmoothingQuality='high';ctx.drawImage(source,p.sx,p.sy,p.sw,p.sh,p.dx,p.dy,p.dw,p.dh);
  const blob=await new Promise<Blob|null>(r=>canvas!.toBlob(r,type,type==='image/png'?undefined:input('quality').valueAsNumber/100));if(token!==generation)return;
  if(!blob||blob.type!==type)throw Error('This browser cannot encode the selected format.');if(blob.size>LIMITS.bytes)throw Error('Output exceeds 20 MB. Choose smaller dimensions or lower encoder quality.');
  const verified=inspectConversionImage(await blob.arrayBuffer());if(token!==generation)return;if(verified.type!==type||verified.width!==p.width||verified.height!==p.height)throw Error('The encoded file does not match the requested pixel dimensions or format.');
  resultUrl=URL.createObjectURL(blob);resultName=fixedPixelName(name,type,p.width,p.height);const probe=new Image();probe.src=resultUrl;await probe.decode();if(token!==generation)return;
  if(probe.naturalWidth!==p.width||probe.naturalHeight!==p.height)throw Error('The resized image preview has unexpected dimensions.');
  img('result').src=resultUrl;img('result').hidden=false;e('result-empty').hidden=true;e('result-stats').textContent=p.width+' × '+p.height+' px · '+size(blob.size)+' · '+FORMAT_LABELS[type];e('verified').textContent='Verified: exactly '+p.width+' × '+p.height+' pixels in '+FORMAT_LABELS[type]+' format.';button('download').disabled=false;status('Exact-size photo ready to download.');
 }catch(ex){if(token===generation){clearResult();status();error(ex instanceof Error?ex.message:'Resizing failed.');}}finally{if(canvas){canvas.width=0;canvas.height=0;}busy=false;refresh();}
});
button('download').addEventListener('click',()=>{if(!resultUrl)return;const link=document.createElement('a');link.href=resultUrl;link.download=resultName;document.body.appendChild(link);link.click();link.remove();});
window.addEventListener('pagehide',()=>{selection++;clearOriginal();input('file').value='';status();error();});
