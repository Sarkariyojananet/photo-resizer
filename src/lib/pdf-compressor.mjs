import {PDFDocument,PDFArray,PDFDict,PDFName,PDFNumber,PDFStream} from 'pdf-lib';
import {sanitizeBaseName} from './resize-image.mjs';
export const PDF_COMPRESS_LIMITS=Object.freeze({bytes:20*1024*1024,pages:50,rasterPages:20,side:4096,pixels:8_000_000,totalPixels:50_000_000,objects:200_000,seconds:120});
export function assertPdfBytes(input){
 const bytes=input instanceof Uint8Array?input:new Uint8Array(input);
 if(bytes.length<12||bytes.length>PDF_COMPRESS_LIMITS.bytes)throw Error('Choose a non-empty PDF no larger than 20 MB.');
 const head=String.fromCharCode(...bytes.subarray(0,8));if(!/^%PDF-[12]\.[0-9]$/.test(head))throw Error('Choose a genuine PDF document.');
 const tail=String.fromCharCode(...bytes.subarray(Math.max(0,bytes.length-1024)));
 if(!/%%EOF[\x00\t\n\f\r ]*$/.test(tail))throw Error('The PDF is incomplete or contains unsupported trailing data.');
 return bytes;
}
const nameOf=n=>n instanceof PDFName?n.decodeText():'';
export function assertSafePdf(doc){
 if(doc.isEncrypted||doc.context.trailerInfo?.Encrypt)throw Error('Encrypted or password-protected PDFs are not supported.');
 const objects=doc.context.enumerateIndirectObjects();
 if(objects.length>PDF_COMPRESS_LIMITS.objects)throw Error('The PDF has too many objects for safe local processing.');
 const stack=[doc.catalog,...objects.map(pair=>pair[1])],seen=new Set();let visited=0;
 const signed=new Set(['ByteRange','DocMDP','Perms','SigFlags','UR3']);
 const interactive=new Set(['AcroForm','XFA','JavaScript','JS','OpenAction','AA','EmbeddedFiles','AF']);
 while(stack.length){
  const obj=stack.pop();if(!obj||seen.has(obj))continue;seen.add(obj);
  if(++visited>PDF_COMPRESS_LIMITS.objects)throw Error('The PDF has too many objects for safe local processing.');
  if(obj instanceof PDFStream){stack.push(obj.dict);continue;}
  if(obj instanceof PDFArray){for(const item of obj.asArray())stack.push(item);continue;}
  if(!(obj instanceof PDFDict))continue;
  if(nameOf(obj.lookup(PDFName.of('Subtype')))==='Image'){
   const w=obj.lookup(PDFName.of('Width')),h=obj.lookup(PDFName.of('Height'));
   if(!(w instanceof PDFNumber)||!(h instanceof PDFNumber)||!Number.isInteger(w.asNumber())||!Number.isInteger(h.asNumber())||w.asNumber()<1||h.asNumber()<1||w.asNumber()*h.asNumber()>24_000_000)throw Error('A PDF image exceeds local decoding limits or has invalid dimensions.');
  }
  for(const [key,value] of obj.entries()){
   const k=nameOf(key),v=nameOf(value);
   if(signed.has(k)||((k==='Type'||k==='FT')&&(v==='Sig'||v==='DocTimeStamp')))throw Error('Signed or signature-enabled PDFs are not supported. Keep the signed original unchanged.');
   if(interactive.has(k)||(k==='Subtype'&&v==='Widget')||(k==='S'&&['JavaScript','Launch','SubmitForm','ImportData','GoToE','RichMediaExecute'].includes(v)))throw Error('PDFs with forms, active actions or embedded files are not supported.');
   stack.push(value);
  }
 }
 const pageCount=doc.getPageCount();
 if(!Number.isInteger(pageCount)||pageCount<1||pageCount>PDF_COMPRESS_LIMITS.pages)throw Error('Choose a PDF with 1 to 50 pages.');
 return pageCount;
}
export async function loadSafePdf(input){
 const bytes=assertPdfBytes(input);
 let doc;try{doc=await PDFDocument.load(bytes,{ignoreEncryption:false,throwOnInvalidObject:true,updateMetadata:false});}
 catch(err){if(/encrypt|password/i.test(String(err)))throw Error('Encrypted or password-protected PDFs are not supported.');throw Error('The PDF could not be parsed safely. It may be damaged or unsupported.');}
 const pageCount=assertSafePdf(doc);return {doc,pageCount};
}
export async function optimizeStructure(input){
 const {doc,pageCount}=await loadSafePdf(input);
 const bytes=await doc.save({useObjectStreams:true,addDefaultPage:false,updateFieldAppearances:false});
 if(bytes.length>PDF_COMPRESS_LIMITS.bytes)return {pageCount,bytes:null};
 assertPdfBytes(bytes);return {pageCount,bytes};
}
export function rasterGeometry(viewport,dpi,total=0){
 const {width,height}=viewport;
 if(!Number.isFinite(width)||!Number.isFinite(height)||width<=0||height<=0||width>14400||height>14400)throw Error('This PDF has unsupported page dimensions.');
 if(![72,96,120,144,180].includes(dpi))throw Error('Choose a supported raster resolution.');
 const w=Math.ceil(width*dpi/72),h=Math.ceil(height*dpi/72),pixels=w*h;
 if(w>PDF_COMPRESS_LIMITS.side||h>PDF_COMPRESS_LIMITS.side||pixels>PDF_COMPRESS_LIMITS.pixels||total+pixels>PDF_COMPRESS_LIMITS.totalPixels)throw Error('Raster resolution exceeds local safety limits. Choose a lower DPI or a smaller PDF.');
 return {width:w,height:h,pixels,total:total+pixels,pageWidth:width,pageHeight:height};
}
export async function assembleRasterPdf(pages){
 if(!Array.isArray(pages)||!pages.length||pages.length>PDF_COMPRESS_LIMITS.rasterPages)throw Error('Raster compression supports 1 to 20 pages.');
 const doc=await PDFDocument.create();let total=0;
 for(const p of pages){
  if(!Number.isFinite(p.width)||!Number.isFinite(p.height)||p.width<=0||p.height<=0||p.width>14400||p.height>14400)throw Error('Invalid page dimensions.');
  const bytes=p.bytes instanceof Uint8Array?p.bytes:new Uint8Array(p.bytes);total+=bytes.length;
  if(total>PDF_COMPRESS_LIMITS.bytes)throw Error('Raster images exceed the 20 MB safety limit.');
  if(bytes.length<4||bytes[0]!==255||bytes[1]!==216||bytes.at(-2)!==255||bytes.at(-1)!==217)throw Error('Invalid JPEG page image.');
  const img=await doc.embedJpg(bytes.byteOffset===0&&bytes.byteLength===bytes.buffer.byteLength?bytes:new Uint8Array(bytes));const page=doc.addPage([p.width,p.height]);page.drawImage(img,{x:0,y:0,width:p.width,height:p.height});
 }
 const bytes=await doc.save({useObjectStreams:true,addDefaultPage:false});
 if(bytes.length>PDF_COMPRESS_LIMITS.bytes)return {pageCount:pages.length,bytes:null};
 assertPdfBytes(bytes);return {pageCount:pages.length,bytes};
}
export function compressedPdfName(fileName,unchanged=false){
 let base=sanitizeBaseName(fileName,80).replace(/[\u061c\u200e\u200f]/g,'_').replace(/[. ]+$/g,'')||'document';
 if(/^(?:CON|PRN|AUX|NUL|COM[1-9\u00b9\u00b2\u00b3]|LPT[1-9\u00b9\u00b2\u00b3])(?:[. ]|$)/i.test(base))base='file-'+base;
 return base+(unchanged?'-original-copy.pdf':'-compressed.pdf');
}


