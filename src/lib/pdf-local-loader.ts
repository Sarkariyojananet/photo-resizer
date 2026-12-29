import {getDocument,PDFWorker,GlobalWorkerOptions,AnnotationMode} from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
// Only pinned same-origin package resources are used. No viewer, scripting manager,
// link service, annotation layer, form execution, document URL, or PDF JavaScript.
const assets=new URL('/pdfjs-assets/',window.location.origin);
GlobalWorkerOptions.workerSrc=workerUrl;
export {AnnotationMode};
export function openLocalPdf(data:Uint8Array){
  const url=new URL(workerUrl,window.location.href);
  if(url.origin!==location.origin)throw Error('The local PDF worker is unavailable.');
  const port=new Worker(url,{type:'module'});
  const worker=PDFWorker.create({port,verbosity:0});
  try{
    const task=getDocument({
      data,worker,stopAtErrors:true,enableXfa:false,pdfBug:false,
      disableRange:true,disableStream:true,disableAutoFetch:true,
      useWorkerFetch:true,cMapPacked:true,
      cMapUrl:new URL('cmaps/',assets).href,standardFontDataUrl:new URL('standard_fonts/',assets).href,
      iccUrl:new URL('iccs/',assets).href,wasmUrl:new URL('wasm/',assets).href,
      useSystemFonts:true,useWasm:true,enableHWA:false,disableWorkerRendering:true,
      canvasMaxAreaInBytes:48*1024*1024,maxImageSize:24_000_000,verbosity:0
    });
    // An explicitly supplied worker is not owned by PDFDocumentLoadingTask.
    // Terminate it even if malformed input prevents orderly teardown.
    const original=task.destroy.bind(task);
    let closing:Promise<void>|null=null;
    task.destroy=()=>closing??=(async()=>{
      try{await Promise.race([original().catch(()=>{}),new Promise<void>(resolve=>setTimeout(resolve,1000))]);}
      finally{worker.destroy();port.terminate();}
    })();
    return task;
  }catch(error){worker.destroy();port.terminate();throw error;}
}

