import { LIMITS, inspectImage, hasJpegEoi, validateDimensions, scaledDimensions, lockedDimensions, outputName } from './resize-image.mjs';

export function mountResizeVariant(root: HTMLElement) {
 const el = (id:string) => root.querySelector('#rv-'+id) as HTMLElement;
 const input = (id:string) => el(id) as HTMLInputElement;
 const button = (id:string) => el(id) as HTMLButtonElement;
 const img = (id:string) => el(id) as HTMLImageElement;
 const settings = el('settings') as HTMLFieldSetElement;
 const enlarge = root.dataset.variant === 'enlarge', requiredMime = root.dataset.mime || '';
 const quality = input('quality');
 let bitmap:ImageBitmap|null=null, sourceType='', sourceName='', originalUrl='', resultUrl='', resultName='', version=0, selection=0, lastAxis='width', busy=false;
 const err=(message='')=>{el('error').textContent=message;};
 const status=(message='')=>{el('status').textContent=message;};
 const size=(n:number)=> n>=1024*1024?(n/(1024*1024)).toFixed(2)+' MB':(n/1024).toFixed(1)+' KB';
 const mode=()=> (root.querySelector('input[name=rv-mode]:checked') as HTMLInputElement).value;
 function refreshButton(){button('run').disabled=!bitmap || busy;}
 function clearResult(){version++; if(resultUrl)URL.revokeObjectURL(resultUrl); resultUrl=''; resultName='';img('result').removeAttribute('src');img('result').hidden=true;el('result-empty').hidden=false;el('result-stats').textContent='';button('download').disabled=true;refreshButton();}
 function clearOriginal(){bitmap?.close();bitmap=null;clearResult();if(originalUrl)URL.revokeObjectURL(originalUrl);originalUrl='';img('original').removeAttribute('src');img('original').hidden=true;el('original-empty').hidden=false;el('original-stats').textContent='';el('file-info').textContent='';settings.disabled=true;button('clear').disabled=true;}
 function checkLarger(d:{width:number,height:number}){if(enlarge && bitmap && (d.width<bitmap.width || d.height<bitmap.height || (d.width===bitmap.width && d.height===bitmap.height)))throw Error('Choose larger dimensions than the original.');return d;}
 function percentDims(){if(!bitmap)throw Error('Choose an image first.');const p=input('percent').valueAsNumber;if(enlarge&&p<=100)throw Error('Enter a percentage above 100% and at most 400%.');return checkLarger(scaledDimensions(bitmap.width,bitmap.height,p));}
 function syncPercent(){try{const d=percentDims();el('percent-size').textContent=d.width+' × '+d.height+' px';}catch(e){el('percent-size').textContent=bitmap?(e as Error).message:'';}}
 function adjustFormat(){const label={'image/jpeg':'JPG','image/png':'PNG','image/webp':'WebP'}[sourceType];el('output-label').textContent='Output: '+label;if(quality){el('quality-field').hidden=sourceType==='image/png';quality.disabled=sourceType==='image/png';}el('format-note').textContent=sourceType==='image/jpeg'?'JPEG is newly encoded; even 100% quality is not lossless.':sourceType==='image/png'?'PNG preserves transparency; no lossy quality setting is used.':'WebP can preserve transparency; exact browser WebP encoding support is required.';}
 input('file').addEventListener('change',async()=>{const token=++selection;clearOriginal();err();status();const f=input('file').files?.[0];if(!f)return;button('clear').disabled=false;status('Reading image.');let decoded:ImageBitmap|null=null;
 try{if(f.size>LIMITS.bytes)throw Error('Choose a file no larger than 20 MB.');
 const bytes=await f.arrayBuffer();if(token!==selection)return;
 const meta=inspectImage(bytes);
 if(requiredMime&&meta.type!==requiredMime)throw Error('Choose a genuine '+root.dataset.variant!.toUpperCase()+' image for this tool. Renaming a file does not convert it.');
 if(meta.type==='image/jpeg'&&!hasJpegEoi(bytes))throw Error('This JPEG is incomplete or damaged.');
 const actualFile = new Blob([bytes],{type:meta.type});
 decoded=await createImageBitmap(actualFile);if(token!==selection){decoded.close();return;}validateDimensions(decoded.width,decoded.height);
 bitmap=decoded;decoded=null;sourceType=meta.type;sourceName=f.name;originalUrl=URL.createObjectURL(actualFile);img('original').src=originalUrl;img('original').hidden=false;el('original-empty').hidden=true;el('file-info').textContent=f.name;el('original-stats').textContent=bitmap.width+' × '+bitmap.height+' px · '+size(f.size);
 input('width').value=String(bitmap.width);input('height').value=String(bitmap.height);input('lock').checked=true;lastAxis='width';settings.disabled=false;button('clear').disabled=false;adjustFormat();syncPercent();refreshButton();status('Image ready. Choose the new size.');
 }catch(e){decoded?.close();if(token!==selection)return;clearOriginal();input('file').value='';status();err(e instanceof Error?e.message:'Could not read this image.');}});
 button('clear').addEventListener('click',()=>{selection++;input('file').value='';clearOriginal();err();status('Image cleared.');});
 function syncLocked(){if(!bitmap||!input('lock').checked)return;const other=lastAxis==='width'?'height':'width';try{const d=lockedDimensions(bitmap.width,bitmap.height,input(lastAxis).valueAsNumber,lastAxis);input(other).value=String(lastAxis==='width'?d.height:d.width);}catch{input(other).value='';}}
 function changed(){clearResult();err();status();}
 for(const field of ['width','height'])input(field).addEventListener('input',()=>{lastAxis=field;changed();syncLocked();});
 input('lock').addEventListener('change',()=>{lastAxis='width';changed();syncLocked();});
 root.querySelectorAll('input[name=rv-mode]').forEach(r=>r.addEventListener('change',()=>{changed();el('pixels').hidden=mode()!=='pixels';el('percents').hidden=mode()!=='percent';syncPercent();}));
 input('percent').addEventListener('input',()=>{changed();syncPercent();});
 quality?.addEventListener('input',()=>{changed();el('quality-value').textContent=quality.value+'%';});
 button('run').addEventListener('click',async()=>{if(!bitmap||busy)return;changed();const token=version;let canvas:HTMLCanvasElement|null=null;
 try{const d=mode()==='percent'?percentDims():checkLarger(input('lock').checked?lockedDimensions(bitmap.width,bitmap.height,input(lastAxis).valueAsNumber,lastAxis):validateDimensions(input('width').valueAsNumber,input('height').valueAsNumber));if(mode()==='pixels'&&input('lock').checked){input('width').value=String(d.width);input('height').value=String(d.height);}
 const type=sourceType;busy=true;refreshButton();status('Processing image.');canvas=document.createElement('canvas');canvas.width=d.width;canvas.height=d.height;const ctx=canvas.getContext('2d');if(!ctx)throw Error('Canvas is unavailable in this browser.');if(type==='image/jpeg'){ctx.fillStyle='#fff';ctx.fillRect(0,0,d.width,d.height);}ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.drawImage(bitmap,0,0,d.width,d.height);
 const blob=await new Promise<Blob|null>(resolve=>canvas!.toBlob(resolve,type,quality?quality.valueAsNumber/100:undefined));if(token!==version)return;
 if(!blob||blob.type!==type)throw Error('This browser cannot encode the required format. Try a browser that supports it.');
 resultUrl=URL.createObjectURL(blob);resultName=outputName(sourceName,type);img('result').src=resultUrl;img('result').hidden=false;el('result-empty').hidden=true;el('result-stats').textContent=d.width+' × '+d.height+' px · '+size(blob.size)+' · '+({ 'image/jpeg':'JPG','image/png':'PNG','image/webp':'WebP'}[type]);button('download').disabled=false;status('Image ready to download.');
 }catch(e){if(token===version){err(e instanceof Error?e.message:'Could not resize this image.');status();}}finally{if(canvas){canvas.width=0;canvas.height=0;}busy=false;refreshButton();}});
 button('download').addEventListener('click',()=>{if(!resultUrl||!resultName)return;const a=document.createElement('a');a.href=resultUrl;a.download=resultName;document.body.appendChild(a);a.click();a.remove();});
 window.addEventListener('pagehide',()=>{selection++;clearOriginal();input('file').value='';});
 window.addEventListener('pageshow',event=>{if(event.persisted){err();status();refreshButton();}});
}
