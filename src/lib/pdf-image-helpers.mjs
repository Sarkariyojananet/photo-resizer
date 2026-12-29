import {sanitizeBaseName,inspectImage,hasJpegEoi} from './resize-image.mjs';
export const PDF_IMAGE_LIMITS=Object.freeze({inputBytes:20*1024*1024,pages:50,selected:8,pixels:12_000_000,side:8192,outputBytes:20*1024*1024,totalBytes:48*1024*1024});
export function assertPdfInput(bytes,maxBytes=PDF_IMAGE_LIMITS.inputBytes){
 const u=bytes instanceof Uint8Array?bytes:new Uint8Array(bytes);
 if(!u.length||u.length>maxBytes)throw Error('Choose a non-empty PDF within the file size limit.');
 const header=new TextDecoder('latin1').decode(u.subarray(0,Math.min(1024,u.length)));
 if(!/%PDF-[12]\.\d/.test(header))throw Error('Choose a genuine PDF document.');
 const tail=new TextDecoder('latin1').decode(u.subarray(Math.max(0,u.length-1024)));
 if(!tail.includes('%%EOF'))throw Error('This PDF appears incomplete.');
 return u;
}
export function selectPdfPages(value,total,max=PDF_IMAGE_LIMITS.selected){
 if(!Number.isInteger(total)||total<1||total>PDF_IMAGE_LIMITS.pages)throw Error('PDF must have from 1 to 50 pages.');
 if(!String(value).trim())throw Error('Enter pages, for example 1-3,5.');
 const seen=new Set();
 for(const segment of String(value).split(',')){
  const m=segment.trim().match(/^(\d+)(?:\s*-\s*(\d+))?$/);
  if(!m)throw Error('Use page numbers or ranges separated by commas, for example 1-3,5.');
  const a=Number(m[1]),b=Number(m[2]??m[1]);if(!Number.isSafeInteger(a)||!Number.isSafeInteger(b)||a<1||b<a||b>total)throw Error('Choose ascending page ranges within 1 to '+total+'.');
  for(let p=a;p<=b;p++){seen.add(p);if(seen.size>max)throw Error('Select at most '+max+' pages per conversion.');}
 }
 return Array.from(seen).sort((a,b)=>a-b);
}
export function pdfPageDimensions(width,height,dpi){
 if(!Number.isFinite(dpi)||dpi<72||dpi>300||!Number.isFinite(width)||!Number.isFinite(height)||width<=0||height<=0)throw Error('Choose a resolution from 72 to 300 DPI and a valid page.');
 const scale=dpi/72,w=Math.ceil(width*scale),h=Math.ceil(height*scale);
 if(w>PDF_IMAGE_LIMITS.side||h>PDF_IMAGE_LIMITS.side||w*h>PDF_IMAGE_LIMITS.pixels)throw Error('Page exceeds 8,192 px per side or 12 megapixels at this resolution. Reduce DPI.');
 return {width:w,height:h,scale};
}
export function pdfPageName(original,page,type){
 if(!Number.isSafeInteger(page)||page<1||!['image/png','image/jpeg'].includes(type))throw Error('Invalid output filename.');
 let base=sanitizeBaseName(original,70).replace(/[\u061c\u200e\u200f]/g,'_').replace(/[. ]+$/g,'')||'document';
 if(/^(?:CON|PRN|AUX|NUL|COM[1-9¹²³]|LPT[1-9¹²³])(?:[. ]|$)/i.test(base))base='document-'+base;
 return base+'-page-'+String(page).padStart(2,'0')+'.'+(type==='image/png'?'png':'jpg');
}
export function validatePdfPageBlob(bytes,type,width,height){
 const meta=inspectImage(bytes);if(meta.type!==type||meta.width!==width||meta.height!==height||type==='image/jpeg'&&!hasJpegEoi(bytes))throw Error('The output did not pass image validation.');
 return meta;
}

