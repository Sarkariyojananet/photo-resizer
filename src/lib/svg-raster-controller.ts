import { LIMITS, inspectImage } from './resize-image.mjs';
import {SVG_LIMITS,sanitizeSvg,validateRasterDimensions,svgRasterName} from './svg-raster.mjs';
const e=(id:string)=>document.getElementById('sv-'+id)!;
const input=(id:string)=>e(id) as HTMLInputElement,button=(id:string)=>e(id) as HTMLButtonElement,img=(id:string)=>e(id) as HTMLImageElement,select=(id:string)=>e(id) as HTMLSelectElement,settings=e('settings') as HTMLFieldSetElement;
let source:HTMLImageElement|null=null,sourceSvg='',sourceWidth=0,sourceHeight=0,sourceName='',originalUrl='',resultUrl='',resultName='',selection=0,generation=0,busy=false,lastAxis='width';
const size=(n:number)=>(n/1024).toFixed(2)+' KB ('+n.toLocaleString('en-US')+' bytes)';
const status=(s='')=>{e('status').textContent=s;},error=(s='')=>{e('error').textContent=s;};
const labels:Record<string,string>={'image/png':'PNG','image/jpeg':'JPG','image/webp':'WebP'};
function refresh(){button('run').disabled=!source||busy;button('cancel').disabled=!busy;}
function clearResult(){generation++;if(resultUrl)URL.revokeObjectURL(resultUrl);resultUrl='';resultName='';img('result').removeAttribute('src');img('result').hidden=true;e('result-empty').hidden=false;e('result-stats').textContent='';button('download').disabled=true;refresh();}
function clearOriginal(){source=null;sourceSvg='';clearResult();if(originalUrl)URL.revokeObjectURL(originalUrl);originalUrl='';img('original').removeAttribute('src');img('original').hidden=true;e('original-empty').hidden=false;e('file-info').textContent='';e('original-stats').textContent='';settings.disabled=true;button('clear').disabled=true;}
function options(){const type=select('format').value;e('quality-field').hidden=type==='image/png';input('quality').disabled=type==='image/png';e('background-field').hidden=type!=='image/jpeg';input('background').disabled=type!=='image/jpeg';e('quality-value').textContent=input('quality').value+'%';e('background-value').textContent=input('background').value.toUpperCase();e('note').textContent=type==='image/png'?'PNG retains transparent regions and uses lossless output encoding.':type==='image/jpeg'?'JPG replaces transparency with the chosen background and uses lossy compression.':'WebP can retain transparency; browser WebP encoding support is required.';}
function syncLocked(){if(!source||!input('lock').checked)return;const val=input(lastAxis).valueAsNumber,other=lastAxis==='width'?'height':'width';if(!Number.isInteger(val)||val<1){input(other).value='';return;}input(other).value=String(Math.max(1,Math.round(val*(lastAxis==='width'?sourceHeight/sourceWidth:sourceWidth/sourceHeight))));}
input('file').addEventListener('change',async()=>{
 const token=++selection;clearOriginal();error();status();const f=input('file').files?.[0];if(!f)return;button('clear').disabled=false;status('Validating SVG.');
 let url='';
 try{
  if(!f.size||f.size>SVG_LIMITS.bytes)throw Error('Choose a non-empty SVG no larger than 1 MB.');
  const buffer=await f.arrayBuffer();if(token!==selection)return;const text=new TextDecoder('utf-8',{fatal:true}).decode(buffer);const clean=sanitizeSvg(text);
  url=URL.createObjectURL(new Blob([clean.svg],{type:'image/svg+xml'}));const probe=new Image();probe.src=url;await probe.decode();if(token!==selection)return;
  if(probe.naturalWidth!==clean.width||probe.naturalHeight!==clean.height)throw Error('Validated SVG could not be decoded at its expected dimensions.');
  source=probe;sourceSvg=clean.svg;sourceWidth=clean.width;sourceHeight=clean.height;sourceName=f.name;originalUrl=url;url='';
  img('original').src=originalUrl;img('original').hidden=false;e('original-empty').hidden=true;e('file-info').textContent=f.name;e('original-stats').textContent=sourceWidth+' × '+sourceHeight+' px · '+size(f.size)+' source · validated SVG';input('width').value=String(sourceWidth);input('height').value=String(sourceHeight);input('lock').checked=true;lastAxis='width';settings.disabled=false;button('clear').disabled=false;options();refresh();status('SVG validated. Choose output settings.');
 }catch(ex){if(token!==selection)return;clearOriginal();input('file').value='';status();error(ex instanceof Error?ex.message:'Could not validate or render this SVG.');}
 finally{if(url)URL.revokeObjectURL(url);}
});
button('clear').addEventListener('click',()=>{selection++;input('file').value='';clearOriginal();error();status('File cleared.');});
button('cancel').addEventListener('click',()=>{if(!busy)return;clearResult();error();status('Conversion cancelled.');});
for(const id of ['width','height'])input(id).addEventListener('input',()=>{lastAxis=id;clearResult();error();status();syncLocked();});
input('lock').addEventListener('change',()=>{lastAxis='width';clearResult();error();status();syncLocked();});
select('format').addEventListener('change',()=>{clearResult();error();status();options();});
for(const id of ['quality','background'])input(id).addEventListener('input',()=>{clearResult();error();status();options();});
button('run').addEventListener('click',async()=>{
 if(!source||busy)return;clearResult();error();status();const token=generation,vector=sourceSvg,name=sourceName,type=select('format').value,baseWidth=sourceWidth,baseHeight=sourceHeight;
 let canvas:HTMLCanvasElement|null=null,renderUrl='';
 try{
  if(!labels[type])throw Error('Choose a supported output format.');
  syncLocked();const {width,height}=validateRasterDimensions(input('width').valueAsNumber,input('height').valueAsNumber);
  busy=true;refresh();status('Rasterizing SVG.');
  // Render vector geometry at the chosen size; the outer viewBox scales the original SVG viewport.
  const wrapper='<svg xmlns="http://www.w3.org/2000/svg" width="'+width+'" height="'+height+'" viewBox="0 0 '+baseWidth+' '+baseHeight+'" preserveAspectRatio="none">'+vector+'</svg>';
  renderUrl=URL.createObjectURL(new Blob([wrapper],{type:'image/svg+xml'}));const rendered=new Image();rendered.src=renderUrl;await rendered.decode();if(token!==generation)return;if(rendered.naturalWidth!==width||rendered.naturalHeight!==height)throw Error('SVG raster viewport has unexpected dimensions.');
  canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;const ctx=canvas.getContext('2d');if(!ctx)throw Error('Canvas is unavailable.');
  if(type==='image/jpeg'){const bg=input('background').value;if(!/^#[0-9a-f]{6}$/i.test(bg))throw Error('Choose a valid JPG background color.');ctx.fillStyle=bg;ctx.fillRect(0,0,width,height);}
  ctx.imageSmoothingQuality='high';ctx.drawImage(rendered,0,0,width,height);
  const blob=await new Promise<Blob|null>(r=>canvas!.toBlob(r,type,type==='image/png'?undefined:input('quality').valueAsNumber/100));if(token!==generation)return;if(!blob||blob.type!==type)throw Error('This browser cannot encode the chosen format.');if(blob.size>LIMITS.bytes)throw Error('Converted file exceeds 20 MB. Choose smaller dimensions or lower quality.');const actual=inspectImage(await blob.arrayBuffer());if(token!==generation)return;if(actual.type!==type||actual.width!==width||actual.height!==height)throw Error('Converted file signature or dimensions do not match the requested output.');
  resultUrl=URL.createObjectURL(blob);resultName=svgRasterName(name,type);const probe=new Image();probe.src=resultUrl;await probe.decode();if(token!==generation)return;if(probe.naturalWidth!==width||probe.naturalHeight!==height)throw Error('Converted image has unexpected dimensions.');
  img('result').src=resultUrl;img('result').hidden=false;e('result-empty').hidden=true;e('result-stats').textContent=width+' × '+height+' px · '+size(blob.size)+' · '+labels[type];button('download').disabled=false;button('download').textContent='Download '+labels[type];status('Image ready to download.');
 }catch(ex){if(token===generation){clearResult();status();error(ex instanceof Error?ex.message:'SVG conversion failed.');}}
 finally{if(renderUrl)URL.revokeObjectURL(renderUrl);if(canvas){canvas.width=0;canvas.height=0;}busy=false;refresh();}
});
button('download').addEventListener('click',()=>{if(!resultUrl)return;const link=document.createElement('a');link.href=resultUrl;link.download=resultName;document.body.appendChild(link);link.click();link.remove();});
window.addEventListener('pagehide',()=>{selection++;clearOriginal();input('file').value='';error();status('Choose an SVG file to begin.');});


