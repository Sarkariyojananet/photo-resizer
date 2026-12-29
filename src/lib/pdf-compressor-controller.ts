import {openLocalPdf,AnnotationMode} from './pdf-local-loader';
import type {PDFDocumentLoadingTask,PDFDocumentProxy,PDFPageProxy,RenderTask} from 'pdfjs-dist';
import {PDF_COMPRESS_LIMITS as LIMITS,assertPdfBytes,rasterGeometry,compressedPdfName} from './pdf-compressor.mjs';

type WorkerResult={pageCount:number,bytes:Uint8Array|null};
type Job={doc:PDFDocumentProxy,task:PDFDocumentLoadingTask};
function bytesText(n:number){return n.toLocaleString('en-US')+' bytes'+(n>=1048576?' ('+(n/1048576).toFixed(2)+' MB)':n>=1024?' ('+(n/1024).toFixed(2)+' KB)':'');}
export function mountPdfCompressor(root:HTMLElement){
 const el=<T extends HTMLElement=HTMLElement>(id:string)=>root.querySelector('#pc-'+id) as T;
 const file=el<HTMLInputElement>('file'),settings=el<HTMLFieldSetElement>('settings'),mode=el<HTMLSelectElement>('mode'),dpi=el<HTMLSelectElement>('dpi'),quality=el<HTMLInputElement>('quality'),confirm=el<HTMLInputElement>('confirm'),run=el<HTMLButtonElement>('run'),clear=el<HTMLButtonElement>('clear'),cancel=el<HTMLButtonElement>('cancel'),download=el<HTMLButtonElement>('download'),original=el<HTMLImageElement>('original'),result=el<HTMLImageElement>('result');
 let source:Blob|null=null,sourceName='',sourceCount=0,originalUrl='',resultUrl='',resultPreviewUrl='',resultName='',version=0,pending=false,phase:'idle'|'read'|'compress'='idle';
 let activeWorker:Worker|null=null,workerReject:((reason:Error)=>void)|null=null,renderTask:RenderTask|null=null;
 const tasks=new Set<PDFDocumentLoadingTask>();
 const status=(s:string)=>el('status').textContent=s,error=(s:string)=>el('error').textContent=s;
 function controls(){file.disabled=pending;settings.disabled=!source||pending;run.disabled=!source||pending||(mode.value==='raster'&&!confirm.checked);cancel.disabled=phase==='idle';clear.disabled=!source&&!file.value&&!pending;download.disabled=!resultUrl||pending;el('raster-options').hidden=mode.value!=='raster';}
 function dropResult(){if(resultUrl)URL.revokeObjectURL(resultUrl);if(resultPreviewUrl)URL.revokeObjectURL(resultPreviewUrl);resultUrl=resultPreviewUrl=resultName='';result.removeAttribute('src');result.hidden=true;el('result-empty').hidden=false;el('result-stats').textContent='';el('comparison').textContent='';download.textContent='Download PDF';}
 function dropSource(){source=null;sourceName='';sourceCount=0;if(originalUrl)URL.revokeObjectURL(originalUrl);originalUrl='';original.removeAttribute('src');original.hidden=true;el('original-empty').hidden=false;el('original-stats').textContent='';el('file-info').textContent='';dropResult();}
 function abortAll(){renderTask?.cancel();renderTask=null;if(activeWorker){activeWorker.terminate();activeWorker=null;}workerReject?.(Error('Cancelled.'));workerReject=null;for(const t of tasks){void t.destroy().catch(()=>{});}tasks.clear();}
 function clearAll(){version++;phase='idle';abortAll();file.value='';dropSource();confirm.checked=false;error('');status('Choose a PDF to begin.');controls();}
 function deadline(token:number){return window.setTimeout(()=>{if(token===version){version++;phase='idle';abortAll();error('Processing exceeded the two-minute local safety limit. Try a smaller PDF.');status('Processing stopped.');controls();}},LIMITS.seconds*1000);}
 function check(token:number){if(token!==version)throw Error('Cancelled.');}
 function workerRun(data:any,transfer:Transferable[]=[]):Promise<WorkerResult>{
  return new Promise((resolve,reject)=>{
   const worker=new Worker(new URL('./pdf-compressor.worker.mjs',import.meta.url),{type:'module'});activeWorker=worker;workerReject=reject;
   const finish=()=>{worker.terminate();if(activeWorker===worker){activeWorker=null;workerReject=null;}};
   worker.onmessage=({data:msg})=>{finish();if(msg.ok)resolve({pageCount:msg.pageCount,bytes:msg.bytes||null});else reject(Error(msg.error||'PDF processing failed.'));};
   worker.onerror=()=>{finish();reject(Error('The local PDF processor could not start or complete this document.'));};
   worker.onmessageerror=()=>{finish();reject(Error('The local PDF processor returned an invalid response.'));};
   try{worker.postMessage(data,transfer);}catch(e){finish();reject(e);}
  });
 }
 async function openDoc(bytes:Uint8Array):Promise<Job>{
  const task=openLocalPdf(bytes);tasks.add(task);
  try{const doc=await new Promise<PDFDocumentProxy>((resolve,reject)=>{
   task.onPassword=()=>{reject(Error('Encrypted or password-protected PDFs are not supported.'));void task.destroy().catch(()=>{});};
   task.promise.then(resolve,reject);
  });return {doc,task};}
  catch(e){tasks.delete(task);void task.destroy().catch(()=>{});throw e;}
 }
 async function closeDoc(job:Job|null){if(!job)return;tasks.delete(job.task);await job.task.destroy().catch(()=>{});}
 async function renderPage(page:PDFPageProxy,scale:number,mime:'image/png'|'image/jpeg',token:number,q?:number){
  const viewport=page.getViewport({scale}),w=Math.ceil(viewport.width),h=Math.ceil(viewport.height);if(w<1||h<1||w>LIMITS.side||h>LIMITS.side||w*h>LIMITS.pixels)throw Error('Page rendering exceeds local safety limits.');
  const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
  let task:RenderTask|null=null;
  try{
   task=page.render({canvas,viewport,background:'#ffffff',annotationMode:AnnotationMode.DISABLE});renderTask=task;await task.promise;check(token);
   const blob=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,mime,q));check(token);
   if(!blob||blob.type!==mime||!blob.size)throw Error('The browser could not create the page image.');return blob;
  }finally{if(renderTask===task)renderTask=null;canvas.width=0;canvas.height=0;page.cleanup();}
 }
 async function thumbnail(doc:PDFDocumentProxy,token:number){
  const page=await doc.getPage(1);check(token);const v=page.getViewport({scale:1});
  if(!Number.isFinite(v.width)||!Number.isFinite(v.height)||v.width<=0||v.height<=0||v.width>14400||v.height>14400)throw Error('Unsupported PDF page dimensions.');
  return renderPage(page,Math.min(1,560/Math.max(v.width,v.height)),'image/png',token);
 }
 async function comparePages(a:PDFDocumentProxy,b:PDFDocumentProxy,token:number,compareText:boolean){
  if(a.numPages!==b.numPages)throw Error('The candidate failed page-count verification.');
  let chars=0;
  for(let i=1;i<=a.numPages;i++){
   check(token);const pa=await a.getPage(i),pb=await b.getPage(i);
   try{
    const va=pa.getViewport({scale:1}),vb=pb.getViewport({scale:1});
    if(!Number.isFinite(va.width)||!Number.isFinite(va.height)||va.width<=0||va.height<=0||Math.abs(va.width-vb.width)>.03||Math.abs(va.height-vb.height)>.03)throw Error('The candidate failed page-size verification.');
    if(compareText){
     const [ta,tb]=await Promise.all([pa.getTextContent(),pb.getTextContent()]);
     const get=(v:typeof ta)=>v.items.map(item=>'str' in item?item.str+(item.hasEOL?'\n':''):'').join('');
     const sa=get(ta),sb=get(tb);chars+=sa.length+sb.length;if(chars>2_000_000)throw Error('The PDF contains too much text for local verification.');if(sa!==sb)throw Error('The candidate failed searchable text verification.');
    }
   }finally{pa.cleanup();pb.cleanup();}
  }
 }
 clear.addEventListener('click',clearAll);
 cancel.addEventListener('click',()=>{if(phase==='read'){clearAll();status('Reading cancelled.');}else if(phase==='compress'){version++;phase='idle';abortAll();dropResult();status('Compression cancelled.');controls();}});
 file.addEventListener('change',async()=>{
  if(pending)return;const f=file.files?.[0],token=++version;dropSource();confirm.checked=false;error('');if(!f){status('Choose a PDF to begin.');controls();return;}
  pending=true;phase='read';controls();status('Checking PDF structure and safety...');const timer=deadline(token);let job:Job|null=null;
  try{
   if(!f.size||f.size>LIMITS.bytes)throw Error('Choose a non-empty PDF no larger than 20 MB.');
   const bytes=assertPdfBytes(await f.arrayBuffer());check(token);const copy=bytes.slice();
   const parsed=await workerRun({mode:'inspect',bytes:copy},[copy.buffer]);check(token);
   const clean=new Blob([bytes],{type:'application/pdf'});job=await openDoc(bytes);check(token);
   if(job.doc.numPages!==parsed.pageCount||job.doc.numPages<1||job.doc.numPages>LIMITS.pages)throw Error('The PDF page count could not be verified.');
   for(let i=1;i<=job.doc.numPages;i++){
    const p=await job.doc.getPage(i);check(token);const v=p.getViewport({scale:1});p.cleanup();
    if(!Number.isFinite(v.width)||!Number.isFinite(v.height)||v.width<=0||v.height<=0||v.width>14400||v.height>14400)throw Error('The PDF contains unsupported page dimensions.');
   }
   const preview=await thumbnail(job.doc,token);check(token);
   source=clean;sourceName=f.name;sourceCount=job.doc.numPages;originalUrl=URL.createObjectURL(preview);original.src=originalUrl;original.hidden=false;el('original-empty').hidden=true;el('file-info').textContent=f.name;el('original-stats').textContent=sourceCount+' pages • '+bytesText(clean.size);status('PDF ready. Choose a compression method.');
  }catch(e){if(token===version){file.value='';dropSource();error(e instanceof Error?e.message:'Could not open PDF.');status('No PDF opened.');}}
  finally{await closeDoc(job);window.clearTimeout(timer);pending=false;phase='idle';controls();}
 });
 for(const field of [mode,dpi,quality,confirm])field.addEventListener('input',()=>{version++;dropResult();error('');if(field===mode)confirm.checked=false;el('quality-value').textContent=quality.value+'%';status('Settings changed. Compress again.');controls();});
 run.addEventListener('click',async()=>{
  if(!source||pending||(mode.value==='raster'&&!confirm.checked))return;
  const token=++version,src=source,name=sourceName,count=sourceCount,raster=mode.value==='raster';dropResult();pending=true;phase='compress';controls();error('');status('Preparing local PDF compression...');const timer=deadline(token);
  let inputJob:Job|null=null,outputJob:Job|null=null;
  try{
   if(raster&&count>LIMITS.rasterPages)throw Error('Raster compression supports up to 20 pages. Use structure mode for this PDF.');
   const input=assertPdfBytes(await src.arrayBuffer());check(token);let candidate:Uint8Array|null=null,unchangedReason='';
   if(!raster){
    const copy=input.slice();status('Rewriting PDF structure without deliberately re-encoding page content...');
    const built=await workerRun({mode:'structure',bytes:copy},[copy.buffer]);check(token);
    if(built.pageCount!==count)throw Error('The local optimizer returned an unexpected page count.');candidate=built.bytes;
   }else{
    inputJob=await openDoc(input.slice());check(token);
    const pages:{width:number,height:number,bytes:Uint8Array}[]=[];let pixels=0,sumBytes=0;
    for(let i=1;i<=count;i++){
     check(token);status('Rendering page '+i+' of '+count+'...');
     const page=await inputJob.doc.getPage(i);check(token);
     const g=rasterGeometry(page.getViewport({scale:1}),Number(dpi.value),pixels);pixels=g.total;
     const jpg=await renderPage(page,Number(dpi.value)/72,'image/jpeg',token,quality.valueAsNumber/100);check(token);
     sumBytes+=jpg.size;
     // A new PDF cannot be smaller than the JPEG streams it must contain.
     if(sumBytes>=src.size){unchangedReason='The rendered pages alone would not be smaller than the original.';break;}
     pages.push({width:g.pageWidth,height:g.pageHeight,bytes:new Uint8Array(await jpg.arrayBuffer())});check(token);
    }
    if(pages.length===count){status('Building a new image-only PDF...');const built=await workerRun({mode:'raster',pages},pages.map(p=>p.bytes.buffer));check(token);if(built.pageCount!==count)throw Error('The raster builder returned an unexpected page count.');candidate=built.bytes;}
   }
   let unchanged=!candidate||candidate.length>=src.size;
   let output=unchanged?src:new Blob([candidate!],{type:'application/pdf'});
   if(!inputJob)inputJob=await openDoc(input.slice());check(token);
   if(unchanged){outputJob=await openDoc(new Uint8Array(await src.arrayBuffer()));check(token);}
   else{
    assertPdfBytes(candidate!);
    outputJob=await openDoc(candidate!.slice());check(token);status('Verifying page count and dimensions'+(raster?'...':' and searchable text...'));
    try{await comparePages(inputJob.doc,outputJob.doc,token,!raster);}
    catch(e){check(token);await closeDoc(outputJob);outputJob=null;unchanged=true;output=src;unchangedReason='The candidate did not pass structural verification; the validated original was retained.';outputJob=await openDoc(new Uint8Array(await src.arrayBuffer()));check(token);}
   }
   if(outputJob.doc.numPages!==count)throw Error('Verification failed: unexpected output page count.');
   const preview=await thumbnail(outputJob.doc,token);check(token);
   resultUrl=URL.createObjectURL(output);resultPreviewUrl=URL.createObjectURL(preview);resultName=compressedPdfName(name,unchanged);result.src=resultPreviewUrl;result.hidden=false;el('result-empty').hidden=true;
   el('result-stats').textContent=count+' pages • '+bytesText(output.size)+(unchanged?' • Original bytes retained':raster?' • Image-only PDF':' • Structure optimized');
   const saving=src.size-output.size;
   el('comparison').textContent=unchanged?(unchangedReason||'No smaller verified PDF was produced.')+' Downloading keeps the original PDF byte-for-byte.':'Saved '+bytesText(saving)+' ('+(saving/src.size*100).toFixed(1)+'%). '+(raster?'The new PDF is flattened to JPEG images; original searchable text, annotations, links and metadata are not retained.':'Page count, displayed dimensions and extracted text matched during local verification.');
   download.textContent=unchanged?'Download original copy':'Download compressed PDF';status(unchanged?'Original copy ready.':'Verified smaller PDF ready.');
  }catch(e){if(token===version){dropResult();error(e instanceof Error?e.message:'PDF compression failed.');status('No output created.');}}
  finally{await closeDoc(outputJob);await closeDoc(inputJob);window.clearTimeout(timer);pending=false;phase='idle';controls();}
 });
 download.addEventListener('click',()=>{if(!resultUrl||!resultName||pending)return;const a=document.createElement('a');a.href=resultUrl;a.download=resultName;document.body.append(a);a.click();a.remove();});
 window.addEventListener('pagehide',clearAll);controls();
}


