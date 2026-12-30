import {inspectConversionImage,FORMAT_LABELS} from './still-converter.mjs';
import {pngParts} from './compress-format.mjs';
import {IMAGE_PDF_LIMITS,validatePdfImageDimensions,imagePdfPlan,imagePdfName,buildImagePdf,pdfColor} from './image-pdf.mjs';
const root=document.getElementById('image-pdf')!,variant=root.dataset.variant!,required=root.dataset.required||'';
const e=(id:string)=>document.getElementById('ip-'+id)!;
const input=(id:string)=>e(id) as HTMLInputElement,button=(id:string)=>e(id) as HTMLButtonElement,select=(id:string)=>e(id) as HTMLSelectElement,settings=e('settings') as HTMLFieldSetElement;
type Item={id:number,file:File,width:number,height:number,type:string,thumb:string};
let items:Item[]=[],selection=0,generation=0,nextId=0,loading=false,busy=false,resultUrl='',resultName='';
const status=(s='')=>{e('status').textContent=s;},error=(s='')=>{e('error').textContent=s;};
const size=(n:number)=>n>=1024*1024?(n/1024/1024).toFixed(2)+' MB':(n/1024).toFixed(2)+' KB';
const pt=(n:number)=>String(Math.round(n*100)/100);
const options=()=>({pageSize:select('page-size').value,orientation:select('orientation').value,fit:select('fit').value,margin:input('margin').valueAsNumber,background:input('bg').value});
function refresh(){settings.disabled=items.length===0||loading;button('run').disabled=!items.length||loading||busy;button('clear').disabled=!items.length&&!loading;button('cancel').disabled=!loading&&!busy;}
function clearResult(){generation++;if(resultUrl)URL.revokeObjectURL(resultUrl);resultUrl='';resultName='';e('result').hidden=true;e('result-info').textContent='';e('result-sizes').textContent='';button('download').disabled=true;const a=e('preview') as HTMLAnchorElement;a.hidden=true;a.removeAttribute('href');refresh();}
function removeThumbs(list:Item[]){for(const item of list)URL.revokeObjectURL(item.thumb);}
function resetSelection(){selection++;loading=false;removeThumbs(items);items=[];clearResult();render();}
function syncSettings(){const match=select('page-size').value==='match';select('orientation').disabled=match;select('fit').disabled=match;e('bg-value').textContent=input('bg').value.toUpperCase();e('setting-note').textContent=match?'Each PDF page uses the image dimensions as points plus margins. Orientation and crop settings do not apply.':select('fit').value==='cover'?'Fill mode crops overflow inside the margins. Check image order and choose Fit entire image if no content should be cut.':'Fit entire image keeps all source content. Auto orientation follows each image shape.';}
function render(focus?:{id:number;action:string}){
 const list=e('list');list.replaceChildren();e('empty').hidden=items.length>0;e('selection').textContent=items.length?items.length+' image'+(items.length===1?'':'s')+' · '+size(items.reduce((n,i)=>n+i.file.size,0))+' input':'No images selected.';
 for(let index=0;index<items.length;index++){
  const item=items[index],li=document.createElement('li');li.className='rounded-lg border border-line p-3 min-w-0';li.tabIndex=-1;li.dataset.item=String(item.id);
  const row=document.createElement('div');row.className='flex gap-3 items-start min-w-0';const thumb=document.createElement('img');thumb.src=item.thumb;thumb.alt='Image '+(index+1)+' thumbnail';thumb.className='w-20 h-20 shrink-0 object-contain rounded-md border border-line bg-paper';row.append(thumb);
  const detail=document.createElement('div');detail.className='min-w-0 flex-1';const name=document.createElement('p');name.className='font-semibold text-sm break-all';name.textContent=(index+1)+'. '+item.file.name;detail.append(name);
  const stats=document.createElement('p');stats.className='text-xs text-muted mt-1 wrap-break-word';stats.textContent=item.width+' × '+item.height+' px · '+FORMAT_LABELS[item.type]+' · '+size(item.file.size);detail.append(stats);
  const planText=document.createElement('p');planText.className='text-xs text-muted mt-1 wrap-break-word';try{const p=imagePdfPlan(item.width,item.height,options());planText.textContent='Page '+(index+1)+': '+pt(p.pageWidth)+' × '+pt(p.pageHeight)+' pt'+(p.clip?' · crop inside margins':'');}catch(ex){planText.textContent=ex instanceof Error?ex.message:'Invalid page settings.';}
  detail.append(planText);row.append(detail);li.append(row);
  const buttons=document.createElement('div');buttons.className='grid grid-cols-3 gap-2 mt-3';
  for(const [action,label,disabled] of [['up','Move up',index===0],['down','Move down',index===items.length-1],['remove','Remove',false]] as const){
   const b=document.createElement('button');b.type='button';b.className='min-h-11 rounded-lg border border-line p-2 text-xs font-semibold text-accent-dark disabled:opacity-40';b.textContent=label;b.disabled=disabled;b.dataset.action=action;b.dataset.id=String(item.id);b.setAttribute('aria-label',label+' '+item.file.name);b.addEventListener('click',()=>{
    const current=items.findIndex(i=>i.id===item.id);if(current<0)return;
    if(action==='remove'){let removed=items.splice(current,1)[0];URL.revokeObjectURL(removed.thumb);if(!items.length)input('files').value='';}
    else{const target=current+(action==='up'?-1:1);if(target>=0&&target<items.length)[items[current],items[target]]=[items[target],items[current]];}
    clearResult();error();status(items.length?'Page order updated. Create the PDF when ready.':'All images removed.');render(action==='remove'?undefined:{id:item.id,action});
   });buttons.append(b);
  }
  li.append(buttons);list.append(li);
 }
 syncSettings();refresh();
 if(focus){const match=list.querySelector<HTMLButtonElement>('[data-id="'+focus.id+'"][data-action="'+focus.action+'"]');if(match&&!match.disabled)match.focus();else list.querySelector<HTMLElement>('[data-item="'+focus.id+'"]')?.focus();}
}
async function thumbnail(bitmap:ImageBitmap){const factor=Math.min(1,180/bitmap.width,180/bitmap.height),canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(bitmap.width*factor));canvas.height=Math.max(1,Math.round(bitmap.height*factor));try{const ctx=canvas.getContext('2d');if(!ctx)throw Error('Canvas unavailable.');ctx.imageSmoothingQuality='high';ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);const blob=await new Promise<Blob|null>(r=>canvas.toBlob(r,'image/png'));if(!blob||blob.type!=='image/png')throw Error('Could not create an image preview.');return URL.createObjectURL(blob);}finally{canvas.width=0;canvas.height=0;}}
input('files').addEventListener('change',async()=>{
 resetSelection();error();status();const token=selection,files=Array.from(input('files').files||[]);if(!files.length)return;
 loading=true;refresh();let fresh:Item[]=[],pixels=0;
 try{
  if(files.length>IMAGE_PDF_LIMITS.files)throw Error('Select no more than 12 images.');if(files.reduce((n,f)=>n+f.size,0)>IMAGE_PDF_LIMITS.totalBytes)throw Error('Choose a batch no larger than 40 MB.');
  for(let i=0;i<files.length;i++){
   if(token!==selection)return;const f=files[i];status('Checking image '+(i+1)+' of '+files.length+'.');let bitmap:ImageBitmap|null=null,thumb='';
   try{if(!f.size||f.size>IMAGE_PDF_LIMITS.fileBytes)throw Error('Each image must be non-empty and no larger than 10 MB.');const bytes=await f.arrayBuffer();if(token!==selection)return;const meta=inspectConversionImage(bytes);if(required&&meta.type!==required)throw Error('Choose a genuine '+FORMAT_LABELS[required]+' file for this converter.');validatePdfImageDimensions(meta.width,meta.height);if(meta.type==='image/png')pngParts(bytes);
    bitmap=await createImageBitmap(new Blob([bytes],{type:meta.type}));if(token!==selection)return;validatePdfImageDimensions(bitmap.width,bitmap.height);pixels+=bitmap.width*bitmap.height;if(pixels>IMAGE_PDF_LIMITS.totalPixels)throw Error('The batch exceeds 24 megapixels total. Choose fewer or smaller images.');
    thumb=await thumbnail(bitmap);if(token!==selection)return;fresh.push({id:++nextId,file:f,width:bitmap.width,height:bitmap.height,type:meta.type,thumb});thumb='';
   }catch(ex){throw Error(f.name+': '+(ex instanceof Error?ex.message:'Could not decode the image.'));}
   finally{bitmap?.close();if(thumb)URL.revokeObjectURL(thumb);}
  }
  if(token!==selection)return;items=fresh;fresh=[];loading=false;render();status('Images ready. Check the page order and PDF settings.');
 }catch(ex){if(token===selection){input('files').value='';loading=false;render();status();error(ex instanceof Error?ex.message:'Could not read selected images.');}}
 finally{removeThumbs(fresh);if(token===selection){loading=false;refresh();}}
});
button('clear').addEventListener('click',()=>{input('files').value='';resetSelection();error();status('Images cleared.');});
button('cancel').addEventListener('click',()=>{if(loading){input('files').value='';resetSelection();error();status('Selection cancelled.');}else if(busy){clearResult();error();status('PDF creation cancelled.');}});
for(const id of ['page-size','orientation','fit'])select(id).addEventListener('change',()=>{clearResult();error();status();render();});
for(const id of ['margin','bg'])input(id).addEventListener('input',()=>{clearResult();error();status();render();});
button('run').addEventListener('click',async()=>{
 if(!items.length||busy||loading)return;clearResult();error();status();const token=generation,batch=items.slice(),opts=options(),cancelled=()=>token!==generation;
 try{
  pdfColor(opts.background);for(const item of batch)imagePdfPlan(item.width,item.height,opts);busy=true;refresh();status('Preparing local PDF.');
  const result=await buildImagePdf(batch,opts,async(item:Item)=>{
   let bitmap:ImageBitmap|null=null,canvas:HTMLCanvasElement|null=null;
   try{if(cancelled())return null;bitmap=await createImageBitmap(new Blob([item.file],{type:item.type}));if(cancelled())return null;if(bitmap.width!==item.width||bitmap.height!==item.height)throw Error('An image changed dimensions during decoding.');
    canvas=document.createElement('canvas');canvas.width=bitmap.width;canvas.height=bitmap.height;const ctx=canvas.getContext('2d');if(!ctx)throw Error('Canvas is unavailable.');
    const target=item.type==='image/jpeg'?'image/jpeg':'image/png';if(target==='image/jpeg'){ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);}ctx.drawImage(bitmap,0,0);
    const blob=await new Promise<Blob|null>(r=>canvas!.toBlob(r,target,target==='image/jpeg'?.95:undefined));if(cancelled())return null;if(!blob||blob.type!==target)throw Error('Could not normalize this image for PDF.');if(blob.size>IMAGE_PDF_LIMITS.outputBytes)throw Error('A normalized image is too large for the PDF.');
    const bytes=new Uint8Array(await blob.arrayBuffer());if(cancelled())return null;return {type:target,bytes};
   }finally{bitmap?.close();if(canvas){canvas.width=0;canvas.height=0;}}
  },{cancelled,onProgress:(i:number,total:number)=>{if(!cancelled())status('Creating PDF page '+i+' of '+total+'.');}});
  if(cancelled()||!result)return;
  const blob=new Blob([result.bytes],{type:'application/pdf'});resultUrl=URL.createObjectURL(blob);resultName=imagePdfName(batch.map(item=>item.file.name),variant);
  e('result').hidden=false;e('result-info').textContent='Verified PDF · '+result.pageCount+' page'+(result.pageCount===1?'':'s')+' · '+size(blob.size)+' ('+blob.size.toLocaleString('en-US')+' bytes).';
  e('result-sizes').textContent=result.plans.map((p,i)=>'Page '+(i+1)+': '+pt(p.pageWidth)+' × '+pt(p.pageHeight)+' pt').join(' · ');
  button('download').disabled=false;const open=e('preview') as HTMLAnchorElement;open.href=resultUrl;open.hidden=false;status('PDF ready to download.');
 }catch(ex){if(!cancelled()){clearResult();status();error(ex instanceof Error?ex.message:'Could not create the PDF.');}}
 finally{busy=false;refresh();}
});
button('download').addEventListener('click',()=>{if(!resultUrl)return;const link=document.createElement('a');link.href=resultUrl;link.download=resultName;document.body.appendChild(link);link.click();link.remove();});
window.addEventListener('pagehide',()=>{input('files').value='';resetSelection();error();status();});

