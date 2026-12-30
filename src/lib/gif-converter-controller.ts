import { LIMITS, inspectImage, hasJpegEoi } from './resize-image.mjs';
import { validateGifDimensions, gifOutputName } from './gif-converter.mjs';
const e=(id:string)=>document.getElementById('gc-'+id)!;
const input=(id:string)=>e(id) as HTMLInputElement,button=(id:string)=>e(id) as HTMLButtonElement,img=(id:string)=>e(id) as HTMLImageElement;
let bitmap:ImageBitmap|null=null,sourceName='',originalUrl='',resultUrl='',resultName='',selection=0,generation=0,worker:Worker|null=null,busy=false;
const status=(s='')=>{e('status').textContent=s;},error=(s='')=>{e('error').textContent=s;};
const size=(n:number)=>(n/1024).toFixed(2)+' KB ('+n.toLocaleString('en-US')+' bytes)';
function refresh(){button('run').disabled=!bitmap||busy;button('cancel').disabled=!busy;}
function stopWorker(){worker?.terminate();worker=null;busy=false;}
function clearResult(){generation++;stopWorker();if(resultUrl)URL.revokeObjectURL(resultUrl);resultUrl='';resultName='';img('result').removeAttribute('src');img('result').hidden=true;e('result-empty').hidden=false;e('result-stats').textContent='';e('notes').textContent='';button('download').disabled=true;refresh();}
function clearOriginal(){bitmap?.close();bitmap=null;clearResult();if(originalUrl)URL.revokeObjectURL(originalUrl);originalUrl='';img('original').removeAttribute('src');img('original').hidden=true;e('original-empty').hidden=false;e('original-stats').textContent='';e('file-info').textContent='';button('clear').disabled=true;}
input('file').addEventListener('change',async()=>{
 const token=++selection;clearOriginal();error();status();const f=input('file').files?.[0];if(!f)return;button('clear').disabled=false;status('Reading image.');
 let decoded:ImageBitmap|null=null;
 try{
  if(f.size>LIMITS.bytes)throw Error('Choose an image no larger than 20 MB.');
  const bytes=await f.arrayBuffer();if(token!==selection)return;
  const first=new Uint8Array(bytes,0,Math.min(bytes.byteLength,6)),magic=String.fromCharCode(...first);
  if(magic==='GIF87a'||magic==='GIF89a')throw Error('This is already a GIF. Use GIF Compressor to reduce its size while keeping animation.');
  const meta=inspectImage(bytes);validateGifDimensions(meta.width,meta.height);
  if(meta.type==='image/jpeg'&&!hasJpegEoi(bytes))throw Error('This JPEG is incomplete or damaged.');
  const blob=new Blob([bytes],{type:meta.type});
  decoded=await createImageBitmap(blob);if(token!==selection)return;
  validateGifDimensions(decoded.width,decoded.height);
  bitmap=decoded;decoded=null;sourceName=f.name;originalUrl=URL.createObjectURL(blob);img('original').src=originalUrl;img('original').hidden=false;e('original-empty').hidden=true;e('file-info').textContent=f.name;
  e('original-stats').textContent=bitmap.width+' × '+bitmap.height+' px · '+size(f.size)+' · '+({'image/jpeg':'JPG','image/png':'PNG','image/webp':'WebP'}[meta.type]);button('clear').disabled=false;refresh();status('Image ready. Convert to GIF.');
 }catch(ex){if(token!==selection)return;clearOriginal();input('file').value='';status();error(ex instanceof Error?ex.message:'Could not read the image.');}
 finally{decoded?.close();}
});
button('clear').addEventListener('click',()=>{selection++;input('file').value='';clearOriginal();error();status('Image cleared.');});
button('cancel').addEventListener('click',()=>{if(!busy)return;clearResult();error();status('Conversion cancelled.');});
button('run').addEventListener('click',()=>{
 if(!bitmap||busy)return;
 clearResult();error();status();const token=generation,source=bitmap,name=sourceName;
 let canvas:HTMLCanvasElement|null=null;
 try{
  if(typeof Worker==='undefined')throw Error('This browser does not support the local conversion worker.');
  const {width,height}=validateGifDimensions(source.width,source.height);busy=true;refresh();status('Reading decoded pixels.');
  canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;const ctx=canvas.getContext('2d',{willReadFrequently:true});if(!ctx)throw Error('Canvas is unavailable.');
  ctx.drawImage(source,0,0);const pixels=ctx.getImageData(0,0,width,height).data;
  canvas.width=0;canvas.height=0;canvas=null;
  worker=new Worker(new URL('./gif-converter-worker.mjs',import.meta.url),{type:'module'});
  worker.onerror=()=>{if(token!==generation)return;stopWorker();refresh();status();error('The GIF conversion worker failed. Try a smaller image or another browser.');};
  worker.onmessage=({data})=>{
   if(token!==generation)return;
   if(data.progress){status(data.progress);return;}
   stopWorker();refresh();
   if(data.error){error(data.error);status();return;}
   const result=data.result;
   if(!result?.bytes||result.width!==width||result.height!==height){error('GIF conversion did not return a valid result.');status();return;}
   const blob=new Blob([result.bytes],{type:'image/gif'});resultUrl=URL.createObjectURL(blob);resultName=gifOutputName(name);
   img('result').src=resultUrl;img('result').hidden=false;e('result-empty').hidden=true;
   e('result-stats').textContent=result.width+' × '+result.height+' px · '+size(blob.size)+' · GIF · 1 frame';
   e('notes').textContent=result.colorCount+' palette entries used'+(result.transparency?' (including transparent entry)':'')+'. '+(result.reduced?'Source colors were reduced to the GIF palette.':'Opaque source colors fit the GIF palette.')+(result.partialAlpha?' Partial opacity was approximated using the alpha 128 threshold.':'')+(result.transparency?' Transparent pixels retained as binary transparency.':'');
   button('download').disabled=false;status('GIF ready to download.');
  };
  worker.postMessage({buffer:pixels.buffer,width,height},[pixels.buffer]);
 }catch(ex){stopWorker();refresh();status();error(ex instanceof Error?ex.message:'Conversion failed.');}
 finally{if(canvas){canvas.width=0;canvas.height=0;}}
});
button('download').addEventListener('click',()=>{if(!resultUrl)return;const a=document.createElement('a');a.href=resultUrl;a.download=resultName;document.body.appendChild(a);a.click();a.remove();});
window.addEventListener('pagehide',()=>{selection++;clearOriginal();input('file').value='';error();status('Choose a JPG, PNG or WebP image to begin.');});

