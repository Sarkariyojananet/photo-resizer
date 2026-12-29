import { LIMITS, inspectImage, hasJpegEoi, validateDimensions } from './resize-image.mjs';
import { pointToPixel, validatePoint, previewDimensions, colorCodes } from './color-picker.mjs';

const el=(id:string)=>document.getElementById('picker-'+id)!;
const input=(id:string)=>el(id) as HTMLInputElement;
const button=(id:string)=>el(id) as HTMLButtonElement;
const field=(id:string)=>el(id) as HTMLFieldSetElement;
const canvas=el('canvas') as HTMLCanvasElement,viewport=el('viewport');
let context:CanvasRenderingContext2D|null=null,selection=0,revision=0,point:{x:number,y:number}|null=null;
const status=(s='')=>{el('status').textContent=s;},error=(s='')=>{el('error').textContent=s;};
const codeIds=['hex','rgb','hex-alpha','rgba'];

function clearSample(){
 revision++;point=null;
 for(const id of codeIds)input(id).value='';
 field('codes').disabled=true;
 el('marker').hidden=true;
 el('swatch').style.backgroundColor='transparent';
 el('pixel-label').textContent='Choose a pixel to see its color.';
 el('alpha').textContent='Alpha: —';
 el('alpha-note').textContent='HEX and RGB omit transparency. Use RGBA or eight-digit HEX to retain the sampled alpha channel.';
 el('copy-status').textContent='';
}
function clearImage(){
 clearSample();context=null;canvas.width=0;canvas.height=0;canvas.style.removeProperty('width');canvas.style.removeProperty('height');
 el('stage').hidden=true;el('empty').hidden=false;
 field('zoom-settings').disabled=true;field('coordinates').disabled=true;
 button('clear').disabled=true;input('zoom').value='100';el('zoom-value').textContent='100%';
 input('x').value='';input('y').value='';input('x').removeAttribute('max');input('y').removeAttribute('max');
 el('coordinate-limits').textContent='X and Y start at zero in the top-left corner.';
 el('file-info').textContent='';viewport.scrollTop=0;viewport.scrollLeft=0;
}
function moveMarker(){
 if(!point||!context)return;
 const marker=el('marker');
 marker.style.left=((point.x+.5)*100/canvas.width)+'%';
 marker.style.top=((point.y+.5)*100/canvas.height)+'%';
 marker.hidden=false;
}
function updateZoom(){
 if(!context)return;
 const pad=16,availableWidth=Math.max(1,viewport.clientWidth-pad);
 const fitHeight=Math.max(100,Math.min(500,window.innerHeight*.58)-pad);
 const zoom=input('zoom').valueAsNumber;
 const d=previewDimensions(canvas.width,canvas.height,availableWidth,fitHeight,zoom);
 canvas.style.width=d.width+'px';canvas.style.height=d.height+'px';
 el('zoom-value').textContent=zoom+'%';
 moveMarker();
}
function sample(x:number,y:number,scroll=false){
 if(!context)return;
 try{
  const chosen=validatePoint(x,y,canvas.width,canvas.height);
  const pixel=context.getImageData(chosen.x,chosen.y,1,1).data;
  const codes=colorCodes(pixel[0],pixel[1],pixel[2],pixel[3]);revision++;point=chosen;
  input('x').value=String(x);input('y').value=String(y);
  input('hex').value=codes.hex;input('rgb').value=codes.rgb;input('hex-alpha').value=codes.hexAlpha;input('rgba').value=codes.rgba;
  field('codes').disabled=false;
  el('pixel-label').textContent='Pixel X '+x+', Y '+y+' — '+codes.hex;
  el('alpha').textContent='Alpha: '+codes.alpha+' / 255 ('+codes.alphaPercent.toFixed(2)+'%)';
  el('swatch').style.backgroundColor=codes.hexAlpha;
  el('alpha-note').textContent=codes.alpha===0?'Fully transparent pixel. Its decoded RGB is not a visible color and hidden source RGB may not survive decoding.':codes.alpha===255?'Opaque pixel. HEX and RGB describe the same color without transparency.':'Partially transparent pixel. Use RGBA or eight-digit HEX to keep the sampled alpha.';
  el('copy-status').textContent='';error();moveMarker();
  if(scroll){
   const c=canvas.getBoundingClientRect(),v=viewport.getBoundingClientRect();
   const px=c.left+(x+.5)*c.width/canvas.width,py=c.top+(y+.5)*c.height/canvas.height;
   if(px<v.left+12||px>v.right-12)viewport.scrollLeft+=px-(v.left+v.width/2);
   if(py<v.top+12||py>v.bottom-12)viewport.scrollTop+=py-(v.top+v.height/2);
  }
 }catch(ex){clearSample();error(ex instanceof Error?ex.message:'Unable to sample this pixel.');}
}

input('file').addEventListener('change',async()=>{
 const token=++selection;clearImage();error();status();const f=input('file').files?.[0];if(!f)return;
 button('clear').disabled=false;status('Reading image.');
 let bitmap:ImageBitmap|null=null;
 try{
  if(f.size>LIMITS.bytes)throw Error('Choose an image no larger than 20 MB.');
  const bytes=await f.arrayBuffer();if(token!==selection)return;
  const meta=inspectImage(bytes);
  if(meta.type==='image/jpeg'&&!hasJpegEoi(bytes))throw Error('This JPEG is incomplete or damaged.');
  const blob=new Blob([bytes],{type:meta.type});
  bitmap=await createImageBitmap(blob);if(token!==selection)return;
  validateDimensions(bitmap.width,bitmap.height);
  canvas.width=bitmap.width;canvas.height=bitmap.height;
  context=canvas.getContext('2d',{willReadFrequently:true,colorSpace:'srgb'});
  if(!context)throw Error('Canvas is not available in this browser.');
  context.clearRect(0,0,canvas.width,canvas.height);context.drawImage(bitmap,0,0);
  el('empty').hidden=true;el('stage').hidden=false;field('zoom-settings').disabled=false;field('coordinates').disabled=false;
  button('clear').disabled=false;
  input('x').max=String(canvas.width-1);input('y').max=String(canvas.height-1);
  el('coordinate-limits').textContent='X: 0–'+(canvas.width-1)+'; Y: 0–'+(canvas.height-1)+'.';
  el('file-info').textContent=f.name+' · '+canvas.width+' × '+canvas.height+' px';
  updateZoom();sample(0,0);status('Image ready. Choose a pixel.');
 }catch(ex){if(token!==selection)return;clearImage();input('file').value='';error(ex instanceof Error?ex.message:'Could not decode this image.');status();}
 finally{bitmap?.close();}
});
button('clear').addEventListener('click',()=>{selection++;input('file').value='';clearImage();error();status('Image cleared.');});
canvas.addEventListener('click',ev=>{
 if(!context)return;
 try{const p=pointToPixel(ev.clientX,ev.clientY,canvas.getBoundingClientRect(),canvas.width,canvas.height);sample(p.x,p.y);}
 catch(ex){error(ex instanceof Error?ex.message:'Could not select a pixel.');}
});
canvas.addEventListener('keydown',ev=>{
 if(!context||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'].includes(ev.key))return;
 ev.preventDefault();let x=point?.x??0,y=point?.y??0,step=ev.shiftKey?10:1;
 if(ev.key==='ArrowLeft')x-=step;if(ev.key==='ArrowRight')x+=step;if(ev.key==='ArrowUp')y-=step;if(ev.key==='ArrowDown')y+=step;
 if(ev.key==='Home'){x=0;y=0;}if(ev.key==='End'){x=canvas.width-1;y=canvas.height-1;}
 sample(Math.max(0,Math.min(canvas.width-1,x)),Math.max(0,Math.min(canvas.height-1,y)),true);
});
for(const id of ['x','y'])input(id).addEventListener('input',()=>sample(input('x').valueAsNumber,input('y').valueAsNumber,true));
input('zoom').addEventListener('input',updateZoom);
button('fit').addEventListener('click',()=>{input('zoom').value='100';updateZoom();viewport.scrollLeft=0;viewport.scrollTop=0;});
if(typeof ResizeObserver!=='undefined'){const observer=new ResizeObserver(()=>updateZoom());observer.observe(viewport);}
window.addEventListener('resize',updateZoom);
document.querySelectorAll<HTMLButtonElement>('[data-copy]').forEach(control=>control.addEventListener('click',async()=>{
 const id=control.dataset.copy!;
 if(!point||!codeIds.includes(id))return;
 const from=input(id),copy=from.value,token=revision;if(!copy)return;
 try{if(!navigator.clipboard?.writeText)throw Error('Clipboard unavailable.');await navigator.clipboard.writeText(copy);if(token===revision)el('copy-status').textContent='Copied '+copy+'.';}
 catch{if(token!==revision)return;from.focus();from.select();el('copy-status').textContent='Clipboard unavailable. Code selected; use your device’s Copy command.';}
}));
window.addEventListener('pagehide',()=>{selection++;clearImage();input('file').value='';error();status();});
