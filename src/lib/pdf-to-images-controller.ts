import type {PDFDocumentProxy,PDFDocumentLoadingTask,RenderTask,PDFPageProxy} from 'pdfjs-dist';
import {openLocalPdf,AnnotationMode} from './pdf-local-loader';
import {PDF_IMAGE_LIMITS,assertPdfInput,selectPdfPages,pdfPageDimensions,pdfPageName,validatePdfPageBlob} from './pdf-image-helpers.mjs';
import {createStoredZip} from './bulk-resize.mjs';
type Result={page:number,name:string,blob:Blob,url:string,width:number,height:number};
const e=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById('pi-'+id) as T;
const file=e<HTMLInputElement>('file'),settings=e<HTMLFieldSetElement>('settings'),range=e<HTMLInputElement>('range'),dpi=e<HTMLSelectElement>('dpi'),format=e<HTMLSelectElement>('format'),quality=e<HTMLInputElement>('quality'),run=e<HTMLButtonElement>('run'),cancel=e<HTMLButtonElement>('cancel'),clear=e<HTMLButtonElement>('clear'),zip=e<HTMLButtonElement>('zip'),list=e('results');
let documentProxy:PDFDocumentProxy|null=null,task:PDFDocumentLoadingTask|null=null,renderTask:RenderTask|null=null,name='',generation=0,selection=0,reading=false,readPending=false,working=false,zipping=false,results:Result[]=[];
const status=(s:string)=>e('status').textContent=s,error=(s:string)=>e('error').textContent=s;
const size=(n:number)=>n>=1048576?(n/1048576).toFixed(2)+' MB':n>=1024?(n/1024).toFixed(2)+' KB':n+' bytes';
function controls(){file.disabled=readPending;settings.disabled=!documentProxy||reading;run.disabled=!documentProxy||reading||working||zipping;cancel.disabled=!(reading||working||zipping);clear.disabled=!file.value&&!reading&&!documentProxy;zip.disabled=!results.length||working||zipping;quality.disabled=format.value!=='image/jpeg';e('quality-row').hidden=quality.disabled;}
function invalidate(){generation++;renderTask?.cancel();for(const r of results)URL.revokeObjectURL(r.url);results=[];list.replaceChildren();e('empty').hidden=false;e('summary').textContent='';controls();}
function drop(){invalidate();documentProxy=null;const previous=task;task=null;name='';e('file-info').textContent='';e('page-count').textContent='';range.value='';if(previous)void previous.destroy().catch(()=>{});controls();}
function clearAll(){selection++;reading=false;file.value='';drop();error('');status('Choose a PDF to begin.');}
function withTimeout<T>(p:Promise<T>,ms:number,message:string):Promise<T>{return new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error(message)),ms);p.then(value=>{clearTimeout(timer);resolve(value);},err=>{clearTimeout(timer);reject(err);});});}
clear.addEventListener('click',clearAll);
cancel.addEventListener('click',()=>{if(reading){clearAll();status('Reading cancelled.');}else if(working||zipping){invalidate();status('Cancelled. Wait for the current browser operation to finish.');controls();}});
file.addEventListener('change',async()=>{
 if(readPending)return;const token=++selection;reading=false;drop();error('');const selected=file.files?.[0];if(!selected){status('Choose a PDF to begin.');return;}
 reading=true;readPending=true;controls();status('Reading PDF...');
 try{
   if(!selected.size||selected.size>PDF_IMAGE_LIMITS.inputBytes)throw Error('Choose a non-empty PDF no larger than 20 MB.');
   const bytes=new Uint8Array(await selected.arrayBuffer());if(token!==selection)return;assertPdfInput(bytes);
   const opened=openLocalPdf(bytes);task=opened;
   const proxy=await withTimeout(opened.promise,30000,'PDF could not be opened within 30 seconds. Try a simpler file.');if(token!==selection)return;
   if(proxy.numPages<1||proxy.numPages>PDF_IMAGE_LIMITS.pages)throw Error('Choose a PDF with from 1 to 50 pages.');
   const permissions=await withTimeout(proxy.getPermissions(),5000,'Could not verify PDF permissions.');if(token!==selection)return;
   if(permissions!==null)throw Error('Protected PDFs are not supported.');
   documentProxy=proxy;name=selected.name;e('file-info').textContent=name+' · '+size(selected.size);e('page-count').textContent=proxy.numPages+' page(s) found.';range.value=proxy.numPages===1?'1':proxy.numPages<=PDF_IMAGE_LIMITS.selected?'1-'+proxy.numPages:'1';status('PDF ready. Select up to 8 pages.');
 }catch(err){if(token===selection){const message=err instanceof Error?err.message:'Unable to open PDF.';file.value='';drop();status('Unable to open PDF.');error((err as {name?:string})?.name==='PasswordException'||/password/i.test(message)?'Password-protected PDFs are not supported.':message);}}
 finally{readPending=false;if(token===selection)reading=false;controls();}
});
function change(){invalidate();controls();e('quality-value').textContent=quality.value+'%';error('');status('Settings changed. Convert pages again.');}
for(const field of [range,dpi,format,quality])field.addEventListener('input',change);
function trigger(url:string,filename:string){const a=document.createElement('a');a.href=url;a.download=filename;document.body.append(a);a.click();a.remove();}
function addResult(r:Result){
 const li=document.createElement('li');li.className='rounded-lg border border-line p-3 grid grid-cols-[80px_1fr] gap-3 items-center';li.dataset.page=String(r.page);
 const img=document.createElement('img');img.src=r.url;img.alt='Page '+r.page+' image';img.className='w-full max-h-28 object-contain rounded border border-line';
 const body=document.createElement('div');body.className='min-w-0 space-y-2';const label=document.createElement('p');label.className='font-semibold text-sm wrap-break-word';label.textContent='Page '+r.page+' · '+r.width+' × '+r.height+' px';
 const meta=document.createElement('p');meta.className='text-xs text-muted wrap-break-word';meta.textContent=r.name+' · '+size(r.blob.size);
 const button=document.createElement('button');button.type='button';button.className='min-h-11 rounded-lg border border-line px-3 py-2 text-sm font-semibold text-accent-dark';button.textContent='Download page '+r.page;button.dataset.download=String(r.page);button.addEventListener('click',()=>trigger(r.url,r.name));
 body.append(label,meta,button);li.append(img,body);list.append(li);e('empty').hidden=true;
}
run.addEventListener('click',async()=>{
 if(!documentProxy||working||reading||zipping)return;
 invalidate();const token=generation,proxy=documentProxy,source=name;working=true;controls();error('');let failed=false,totalBytes=0;
 try{
   const pages=selectPdfPages(range.value,proxy.numPages),resolution=Number(dpi.value),mime=format.value;
   if(!['image/png','image/jpeg'].includes(mime))throw Error('Choose PNG or JPG.');
   for(let i=0;i<pages.length;i++){
     if(token!==generation)return;const n=pages[i];let page:PDFPageProxy|null=null,canvas:HTMLCanvasElement|null=null,check:ImageBitmap|null=null;
     try{
       status('Rendering page '+n+' ('+(i+1)+' of '+pages.length+')...');
       page=await withTimeout(proxy.getPage(n),15000,'Could not load page '+n+' within 15 seconds.');
       if(token!==generation)return;
       const base=page.getViewport({scale:1}),d=pdfPageDimensions(base.width,base.height,resolution),viewport=page.getViewport({scale:d.scale});
       canvas=document.createElement('canvas');canvas.width=d.width;canvas.height=d.height;
       renderTask=page.render({canvas,viewport,annotationMode:AnnotationMode.DISABLE,background:'rgb(255,255,255)'});
       await withTimeout(renderTask.promise,30000,'Rendering page '+n+' took too long. Choose a lower resolution or simpler PDF.');
       if(token!==generation)return;
       const blob=await new Promise<Blob|null>(resolve=>canvas!.toBlob(resolve,mime,mime==='image/jpeg'?quality.valueAsNumber/100:undefined));
       if(token!==generation)return;
       if(!blob||blob.type!==mime)throw Error('The browser could not encode page '+n+'.');
       if(blob.size>PDF_IMAGE_LIMITS.outputBytes||totalBytes+blob.size>PDF_IMAGE_LIMITS.totalBytes)throw Error('Page '+n+' exceeds the 20 MB per-image or 48 MB total output limit. Choose fewer pages or lower resolution.');
       const bytes=await blob.arrayBuffer();if(token!==generation)return;validatePdfPageBlob(bytes,mime,d.width,d.height);
       check=await createImageBitmap(blob);if(token!==generation)return;if(check.width!==d.width||check.height!==d.height)throw Error('The encoded page did not pass decoding.');
       totalBytes+=blob.size;const item={page:n,name:pdfPageName(source,n,mime),blob,url:URL.createObjectURL(blob),width:d.width,height:d.height};results.push(item);addResult(item);
       e('summary').textContent=results.length+' image(s) ready · '+size(totalBytes);
     }finally{renderTask?.cancel();renderTask=null;check?.close();if(canvas){canvas.width=0;canvas.height=0;}page?.cleanup();}
   }
   status('Selected pages are ready to download.');
 }catch(err){if(token===generation){failed=true;error(err instanceof Error?err.message:'Could not render PDF.');status(results.length?'Conversion stopped. Completed pages remain available.':'No images created.');}}
 finally{working=false;controls();if(token!==generation&&e('status').textContent?.startsWith('Cancelled.'))status('Cancelled. You can convert again.');}
});
zip.addEventListener('click',async()=>{
 if(!results.length||working||zipping)return;const token=generation;zipping=true;controls();error('');status('Creating ZIP...');
 try{const archive=await createStoredZip(results.map(r=>({name:r.name,blob:r.blob})),()=>token===generation);if(token!==generation)return;const url=URL.createObjectURL(archive);trigger(url,'pdf-page-images.zip');setTimeout(()=>URL.revokeObjectURL(url),10000);status('ZIP ready.');}
 catch(err){if(token===generation){error(err instanceof Error?err.message:'Unable to create ZIP.');status('ZIP not created.');}}
 finally{zipping=false;controls();if(token!==generation&&e('status').textContent?.startsWith('Cancelled.'))status('Cancelled. You can convert again.');}
});
window.addEventListener('pagehide',clearAll);controls();

