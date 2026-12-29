import {loadSafePdf,optimizeStructure,assembleRasterPdf} from './pdf-compressor.mjs';
self.onmessage=async({data})=>{
 try{
  let result;
  if(data.mode==='inspect'){const loaded=await loadSafePdf(data.bytes);result={pageCount:loaded.pageCount,bytes:null};}
  else if(data.mode==='structure')result=await optimizeStructure(data.bytes);
  else if(data.mode==='raster')result=await assembleRasterPdf(data.pages);
  else throw Error('Unknown PDF task.');
  self.postMessage({ok:true,...result},result.bytes?[result.bytes.buffer]:[]);
 }catch(e){self.postMessage({ok:false,error:e instanceof Error?e.message:'PDF processing failed.'});}
};

