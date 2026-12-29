import {LIMITS,inspectImage,hasJpegEoi,validateDimensions,outputName} from './resize-image.mjs';
import {orientationTransform} from './image-orientation.mjs';
type ImageType='image/jpeg'|'image/png'|'image/webp';
export function mountOrientation(root:HTMLElement){
  const el=<T extends HTMLElement=HTMLElement>(id:string)=>root.querySelector('#io-'+id) as T;
  const file=el<HTMLInputElement>('file'),quality=el<HTMLInputElement>('quality'),operation=el<HTMLSelectElement>('operation'),settings=el<HTMLFieldSetElement>('settings'),run=el<HTMLButtonElement>('run'),cancel=el<HTMLButtonElement>('cancel'),clear=el<HTMLButtonElement>('clear'),download=el<HTMLButtonElement>('download'),original=el<HTMLImageElement>('original'),result=el<HTMLImageElement>('result');
  const rotate=root.dataset.kind==='rotate';
  let bitmap:ImageBitmap|null=null,type:ImageType='image/png',sourceName='',originalUrl='',resultUrl='',resultName='',generation=0,selection=0,encoding=false,reading=false;
  const status=(s:string)=>el('status').textContent=s,error=(s:string)=>el('error').textContent=s;
  const size=(n:number)=>n>=1048576?(n/1048576).toFixed(2)+' MB':n>=1024?(n/1024).toFixed(2)+' KB':n+' bytes';
  function controls(){settings.disabled=!bitmap;run.disabled=!bitmap||encoding||reading;cancel.disabled=!(encoding||reading);clear.disabled=!file.files?.length&&!bitmap&&!reading;}
  function invalidate(){generation++;if(resultUrl)URL.revokeObjectURL(resultUrl);resultUrl='';resultName='';result.removeAttribute('src');result.hidden=true;el('result-empty').hidden=false;el('result-stats').textContent='';download.disabled=true;}
  function dropOriginal(){bitmap?.close();bitmap=null;if(originalUrl)URL.revokeObjectURL(originalUrl);originalUrl='';original.removeAttribute('src');original.hidden=true;el('original-empty').hidden=false;el('original-stats').textContent='';el('file-info').textContent='';el('planned').textContent='';invalidate();controls();}
  function plan(){if(!bitmap)return;const d=orientationTransform(bitmap.width,bitmap.height,operation.value);el('planned').textContent='Output dimensions: '+d.width+' × '+d.height+' px';}
  file.addEventListener('change',async()=>{
    const token=++selection;reading=false;dropOriginal();error('');const f=file.files?.[0];if(!f){status('Choose an image to begin.');return;}
    reading=true;controls();status('Reading image...');let decoded:ImageBitmap|null=null;
    try{
      if(!f.size||f.size>LIMITS.bytes)throw Error('Choose a non-empty image no larger than 20 MB.');
      const bytes=await f.arrayBuffer();if(token!==selection)return;
      const meta=inspectImage(bytes);if(meta.type==='image/jpeg'&&!hasJpegEoi(bytes))throw Error('This JPEG is incomplete or damaged.');
      const clean=new Blob([bytes],{type:meta.type});
      decoded=await createImageBitmap(clean,{imageOrientation:'from-image'});
      if(token!==selection){decoded.close();decoded=null;return;}
      validateDimensions(decoded.width,decoded.height);
      bitmap=decoded;decoded=null;type=meta.type as ImageType;sourceName=f.name;originalUrl=URL.createObjectURL(clean);original.src=originalUrl;original.hidden=false;el('original-empty').hidden=true;el('file-info').textContent=f.name;el('original-stats').textContent=bitmap.width+' × '+bitmap.height+' px · '+size(f.size);el('quality-field').hidden=type==='image/png';quality.disabled=type==='image/png';el('format').textContent='Output format: '+({'image/jpeg':'JPG','image/png':'PNG','image/webp':'WebP'}[type]);
      operation.value=rotate?'90':'horizontal';plan();status('Image ready. Choose how to '+(rotate?'rotate':'flip')+' it.');
    }catch(e){if(token===selection){file.value='';dropOriginal();status('Unable to read image.');error(e instanceof Error?e.message:'Could not decode this image.');}}
    finally{decoded?.close();if(token===selection){reading=false;controls();}}
  });
  function clearAll(){selection++;reading=false;file.value='';dropOriginal();error('');status('Choose an image to begin.');}
  clear.addEventListener('click',clearAll);
  cancel.addEventListener('click',()=>{if(reading){clearAll();status('Reading cancelled.');}else if(encoding){invalidate();status('Cancelled. Finishing the current browser operation before retry.');controls();}});
  operation.addEventListener('change',()=>{invalidate();plan();error('');status('Settings changed. Generate a new result.');});
  quality.addEventListener('input',()=>{invalidate();el('quality-value').textContent=quality.value+'%';error('');status('Settings changed. Generate a new result.');});
  run.addEventListener('click',async()=>{
    if(!bitmap||encoding||reading)return;
    invalidate();const token=generation;encoding=true;controls();error('');status('Creating a new image...');let canvas:HTMLCanvasElement|null=null,checkBitmap:ImageBitmap|null=null;
    try{
      const fmt=type,name=sourceName,op=operation.value,d=orientationTransform(bitmap.width,bitmap.height,op);canvas=document.createElement('canvas');canvas.width=d.width;canvas.height=d.height;
      const ctx=canvas.getContext('2d');if(!ctx)throw Error('Canvas is not available in this browser.');
      if(fmt==='image/jpeg'){ctx.fillStyle='#fff';ctx.fillRect(0,0,d.width,d.height);}
      ctx.imageSmoothingEnabled=false;ctx.setTransform(...d.matrix as [number,number,number,number,number,number]);ctx.drawImage(bitmap,0,0);
      const blob=await new Promise<Blob|null>(resolve=>canvas!.toBlob(resolve,fmt,fmt==='image/png'?undefined:quality.valueAsNumber/100));
      if(token!==generation)return;
      if(!blob||blob.type!==fmt)throw Error('This browser cannot encode this format.');
      if(blob.size>LIMITS.bytes)throw Error('The output is larger than 20 MB. Try a smaller input or a lower quality setting.');
      const bytes=await blob.arrayBuffer();if(token!==generation)return;
      const meta=inspectImage(bytes);if(meta.type!==fmt||meta.width!==d.width||meta.height!==d.height||fmt==='image/jpeg'&&!hasJpegEoi(bytes))throw Error('The encoded output failed format or dimension checks.');
      checkBitmap=await createImageBitmap(blob);if(token!==generation)return;
      if(checkBitmap.width!==d.width||checkBitmap.height!==d.height)throw Error('The encoded output could not be decoded at the expected size.');
      resultUrl=URL.createObjectURL(blob);resultName=outputName(name,fmt,rotate?'rotated-'+op:'flipped-'+op);result.src=resultUrl;result.hidden=false;el('result-empty').hidden=true;el('result-stats').textContent=d.width+' × '+d.height+' px · '+size(blob.size);download.disabled=false;status('Image ready to download.');
    }catch(e){if(token===generation){error(e instanceof Error?e.message:'Could not create the image.');status('No result created.');}}
    finally{checkBitmap?.close();if(canvas){canvas.width=0;canvas.height=0;}encoding=false;controls();if(token!==generation&&el('status').textContent?.startsWith('Cancelled.'))status('Cancelled. You can generate a new result now.');}
  });
  download.addEventListener('click',()=>{if(!resultUrl)return;const anchor=document.createElement('a');anchor.href=resultUrl;anchor.download=resultName;document.body.append(anchor);anchor.click();anchor.remove();});
  window.addEventListener('pagehide',clearAll);
  controls();
}

