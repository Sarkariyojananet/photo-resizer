import {sanitizeBaseName} from './resize-image.mjs';
export const IMAGE_PDF_LIMITS=Object.freeze({files:12,fileBytes:10*1024*1024,totalBytes:40*1024*1024,side:4096,pixels:8000000,totalPixels:24000000,outputBytes:50*1024*1024});
export const PDF_PAGE_SIZES=Object.freeze({a4:[595.275590551,841.88976378],letter:[612,792]});
const MM_TO_PT=72/25.4;
export function validatePdfImageDimensions(width,height){if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||width>IMAGE_PDF_LIMITS.side||height>IMAGE_PDF_LIMITS.side||width*height>IMAGE_PDF_LIMITS.pixels)throw Error('Each image must be within 4,096 px per side and 8 megapixels.');return {width,height};}
export function imagePdfPlan(width,height,{pageSize='a4',orientation='auto',fit='contain',margin=10}={}){
 validatePdfImageDimensions(width,height);if(!['a4','letter','match'].includes(pageSize)||!['auto','portrait','landscape'].includes(orientation)||!['contain','cover'].includes(fit)||!Number.isFinite(margin)||margin<0||margin>40)throw Error('Choose valid page settings and a margin from 0 to 40 mm.');
 const m=margin*MM_TO_PT;
 let pageWidth,pageHeight;
 if(pageSize==='match'){pageWidth=width+2*m;pageHeight=height+2*m;}
 else{const [small,large]=PDF_PAGE_SIZES[pageSize],landscape=orientation==='landscape'||orientation==='auto'&&width>height;pageWidth=landscape?large:small;pageHeight=landscape?small:large;}
 const innerWidth=pageWidth-2*m,innerHeight=pageHeight-2*m;
 const scale=(fit==='cover'?Math.max:Math.min)(innerWidth/width,innerHeight/height),drawWidth=width*scale,drawHeight=height*scale;
 return {pageWidth,pageHeight,marginPoints:m,innerWidth,innerHeight,drawWidth,drawHeight,x:(pageWidth-drawWidth)/2,y:(pageHeight-drawHeight)/2,clip:fit==='cover'&&pageSize!=='match'};
}
export function pdfColor(hex){if(!/^#[0-9a-f]{6}$/i.test(hex))throw Error('Choose a valid page background color.');return [1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255);}
export function imagePdfName(files,variant){
 if(files.length!==1)return (variant==='jpg'?'jpg':variant==='png'?'png':'images')+'-to-pdf.pdf';
 const base=sanitizeBaseName(files[0],80),reserved=/^(?:CON|PRN|AUX|NUL|COM[1-9\u00B9\u00B2\u00B3]|LPT[1-9\u00B9\u00B2\u00B3]|CONIN\$|CONOUT\$)$/i.test(base.split('.')[0].trim());
 return (reserved?'_':'')+base+'-to-pdf.pdf';
}
// Each normalized raster is supplied sequentially so the controller can release canvases/bitmaps promptly.
export async function buildImagePdf(items,options,readImage,{cancelled=()=>false,onProgress=()=>{}}={}){
 if(!items.length||items.length>IMAGE_PDF_LIMITS.files)throw Error('Select 1 to 12 images.');
 let pixels=0;for(const item of items){validatePdfImageDimensions(item.width,item.height);pixels+=item.width*item.height;}if(pixels>IMAGE_PDF_LIMITS.totalPixels)throw Error('The image batch exceeds 24 megapixels total.');
 const {PDFDocument,rgb,pushGraphicsState,popGraphicsState,rectangle,clip,endPath}=await import('pdf-lib');
 if(cancelled())return null;
 const pdf=await PDFDocument.create(),plans=[],bg=rgb(...pdfColor(options.background||'#ffffff'));
 pdf.setTitle('Images to PDF');pdf.setCreator('Photo Resizer');
 for(let i=0;i<items.length;i++){
  if(cancelled())return null;onProgress(i+1,items.length);const item=items[i],normalized=await readImage(item);
  if(cancelled())return null;if(!normalized||!['image/jpeg','image/png'].includes(normalized.type)||!normalized.bytes?.length)throw Error('An image could not be normalized for PDF.');
  const picture=normalized.type==='image/jpeg'?await pdf.embedJpg(normalized.bytes):await pdf.embedPng(normalized.bytes);
  if(cancelled())return null;if(picture.width!==item.width||picture.height!==item.height)throw Error('An image changed dimensions during processing.');
  const plan=imagePdfPlan(item.width,item.height,options);plans.push(plan);
  const page=pdf.addPage([plan.pageWidth,plan.pageHeight]);page.drawRectangle({x:0,y:0,width:plan.pageWidth,height:plan.pageHeight,color:bg});
  if(plan.clip)page.pushOperators(pushGraphicsState(),rectangle(plan.marginPoints,plan.marginPoints,plan.innerWidth,plan.innerHeight),clip(),endPath());
  page.drawImage(picture,{x:plan.x,y:plan.y,width:plan.drawWidth,height:plan.drawHeight});
  if(plan.clip)page.pushOperators(popGraphicsState());
 }
 if(cancelled())return null;const bytes=await pdf.save({useObjectStreams:true});if(cancelled())return null;
 if(bytes.length>IMAGE_PDF_LIMITS.outputBytes)throw Error('The PDF exceeds 50 MB. Use fewer or smaller images.');
 if(String.fromCharCode(...bytes.subarray(0,5))!=='%PDF-')throw Error('PDF encoding did not return a genuine PDF.');
 const verified=await PDFDocument.load(bytes);if(cancelled())return null;
 const pages=verified.getPages();if(pages.length!==items.length||pages.some((p,i)=>Math.abs(p.getWidth()-plans[i].pageWidth)>.01||Math.abs(p.getHeight()-plans[i].pageHeight)>.01))throw Error('PDF page count or size did not match the requested settings.');
 return {bytes,plans,pageCount:pages.length};
}
