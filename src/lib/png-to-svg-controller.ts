import {pngParts} from './compress-format.mjs';
import {VECTOR_LIMITS,validateVectorDimensions,svgOutputName} from './png-to-svg.mjs';
const e=(id:string)=>document.getElementById('pv-'+id)!;
const input=(id:string)=>e(id) as HTMLInputElement,button=(id:string)=>e(id) as HTMLButtonElement,img=(id:string)=>e(id) as HTMLImageElement,select=(id:string)=>e(id) as HTMLSelectElement,settings=e('settings') as HTMLFieldSetElement;
let bitmap:ImageBitmap|null=null,sourceName='',originalUrl='',resultUrl='',resultName='',selection=0,generation=0,worker:Worker|null=null,busy=false;
const size=(n:number)=>(n/1024).toFixed(2)+' KB ('+n.toLocaleString('en-US')+' bytes)';
const status=(s='')=>{e('status').textContent=s;},error=(s='')=>{e('error').textContent=s;};
function refresh(){button('run').disabled=!bitmap||busy;button('cancel').disabled=!busy;}
function stop(){worker?.terminate();worker=null;busy=false;}
function clearResult(){generation++;stop();if(resultUrl)URL.revokeObjectURL(resultUrl);resultUrl='';resultName='';img('result').removeAttribute('src');img('result').hidden=true;e('result-empty').hidden=false;e('result-stats').textContent='';e('notes').textContent='';button('download').disabled=true;refresh();}
function clearOriginal(){bitmap?.close();bitmap=null;clearResult();if(originalUrl)URL.revokeObjectURL(originalUrl);originalUrl='';img('original').removeAttribute('src');img('original').hidden=true;e('original-empty').hidden=false;e('file-info').textContent='';e('original-stats').textContent='';button('clear').disabled=true;settings.disabled=true;}
input('file').addEventListener('change',async()=>{
 const token=++selection;clearOriginal();error();status();const f=input('file').files?.[0];if(!f)return;button('clear').disabled=false;status('Reading PNG.');
 let decoded:ImageBitmap|null=null;
 try{
  if(f.size>VECTOR_LIMITS.bytes)throw Error('Choose a PNG no larger than 10 MB.');
  const buffer=await f.arrayBuffer();if(token!==selection)return;
  const meta=pngParts(buffer).meta;validateVectorDimensions(meta.width,meta.height);
  const blob=new Blob([buffer],{type:'image/png'});decoded=await createImageBitmap(blob);if(token!==selection)return;validateVectorDimensions(decoded.width,decoded.height);
  bitmap=decoded;decoded=null;sourceName=f.name;originalUrl=URL.createObjectURL(blob);img('original').src=originalUrl;img('original').hidden=false;e('original-empty').hidden=true;e('file-info').textContent=f.name;e('original-stats').textContent=bitmap.width+' × '+bitmap.height+' px · '+size(f.size)+' · PNG';
  settings.disabled=false;button('clear').disabled=false;refresh();status('PNG ready. Choose the trace palette.');
 }catch(ex){if(token!==selection)return;clearOriginal();input('file').value='';status();error(ex instanceof Error?ex.message:'Could not read this PNG.');}
 finally{decoded?.close();}
});
button('clear').addEventListener('click',()=>{selection++;input('file').value='';clearOriginal();error();status('Image cleared.');});
button('cancel').addEventListener('click',()=>{if(!busy)return;clearResult();error();status('Tracing cancelled.');});
select('mode').addEventListener('change',()=>{clearResult();error();status();e('mode-note').textContent=select('mode').value==='exact'?'Trace each visible decoded RGBA color separately. For graphics with more than 64 visible colors, choose a simplified palette.':'Group nearby colors into at most '+select('mode').value+' visible palette entries. Transparent pixels stay empty; visible colors and opacity may be approximated.';});
button('run').addEventListener('click',()=>{
 if(!bitmap||busy)return;clearResult();error();status();const token=generation,source=bitmap,name=sourceName,mode=select('mode').value;let canvas:HTMLCanvasElement|null=null;
 try{
  if(typeof Worker==='undefined')throw Error('This browser does not support the local tracing worker.');
  const {width,height}=validateVectorDimensions(source.width,source.height);busy=true;refresh();status('Reading decoded pixels.');
  canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;const ctx=canvas.getContext('2d',{willReadFrequently:true,colorSpace:'srgb'});if(!ctx)throw Error('Canvas unavailable.');ctx.drawImage(source,0,0);const rgba=ctx.getImageData(0,0,width,height).data;canvas.width=0;canvas.height=0;canvas=null;
  worker=new Worker(new URL('./png-to-svg-worker.mjs',import.meta.url),{type:'module'});
  worker.onerror=()=>{if(token!==generation)return;stop();refresh();status();error('The local tracing worker failed. Try a smaller or simpler PNG.');};
  worker.onmessage=async({data})=>{if(token!==generation)return;if(data.progress){status(data.progress);return;}stop();refresh();if(data.error){status();error(data.error);return;}
   const r=data.result;if(!r?.svg||r.width!==width||r.height!==height){status();error('Vector tracing did not return a valid SVG.');return;}
   const blob=new Blob([r.svg],{type:'image/svg+xml'});resultUrl=URL.createObjectURL(blob);resultName=svgOutputName(name);
   busy=true;refresh();status('Validating SVG preview.');const probe=new Image();probe.src=resultUrl;
   try{await probe.decode();if(probe.naturalWidth!==width||probe.naturalHeight!==height)throw Error('SVG dimensions do not match.');}catch{if(token===generation){clearResult();status();error('The browser could not decode the traced SVG. Try a simpler PNG.');}return;}
   if(token!==generation)return;busy=false;refresh();img('result').src=resultUrl;img('result').hidden=false;e('result-empty').hidden=true;
   e('result-stats').textContent=width+' × '+height+' viewBox · '+size(blob.size)+' · SVG';
   e('notes').textContent=r.colors+' visible palette entries · '+r.paths+' vector paths · '+r.contours+' closed contours. '+(r.approximate?'Simplified colors or opacity may differ.':'Exact decoded visible colors retained.')+(r.transparent?' Transparent regions are empty.':'')+(r.partial?' Partial opacity represented in vector fills.':'');
   button('download').disabled=false;status('SVG ready to download.');
  };
  worker.postMessage({buffer:rgba.buffer,width,height,mode},[rgba.buffer]);
 }catch(ex){stop();refresh();status();error(ex instanceof Error?ex.message:'Vector tracing failed.');}
 finally{if(canvas){canvas.width=0;canvas.height=0;}}
});
button('download').addEventListener('click',()=>{if(!resultUrl)return;const link=document.createElement('a');link.href=resultUrl;link.download=resultName;document.body.appendChild(link);link.click();link.remove();});
window.addEventListener('pagehide',()=>{selection++;clearOriginal();input('file').value='';error();status('Choose a PNG image to begin.');});

