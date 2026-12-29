const get=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T;
const file=get<HTMLInputElement>('gif-file'), strip=get<HTMLInputElement>('gif-comments'), run=get<HTMLButtonElement>('gif-run'), cancel=get<HTMLButtonElement>('gif-cancel'), clear=get<HTMLButtonElement>('gif-clear'), download=get<HTMLAnchorElement>('gif-download'), original=get<HTMLImageElement>('gif-original'), output=get<HTMLImageElement>('gif-output'), result=get('gif-result'), status=get('gif-status'), error=get('gif-error'), previews=get('gif-previews');
let generation=0,worker:Worker|null=null,selected:File|null=null,urls:string[]=[];
const size=(n:number)=>n>=1048576?(n/1048576).toFixed(2)+' MB':n>=1024?(n/1024).toFixed(2)+' KB':n+' bytes';
function cleanup(){generation++;worker?.terminate();worker=null;for(const url of urls)URL.revokeObjectURL(url);urls=[];original.removeAttribute('src');output.removeAttribute('src');previews.hidden=true;download.hidden=true;download.removeAttribute('href');result.textContent='';cancel.disabled=true;run.disabled=!selected;strip.disabled=false;}
function pick(){cleanup();error.textContent='';selected=file.files?.[0]??null;run.disabled=!selected;clear.disabled=!selected;status.textContent=selected?selected.name+' ('+size(selected.size)+') selected.':'Choose a GIF to begin.';}
file.addEventListener('change',pick);clear.addEventListener('click',()=>{file.value='';pick();});strip.addEventListener('change',()=>{cleanup();status.textContent=selected?'Settings changed. Compress again.':'Choose a GIF to begin.';error.textContent='';});
cancel.addEventListener('click',()=>{cleanup();status.textContent='Cancelled. The original file is unchanged.';});
run.addEventListener('click',async()=>{
  if(!selected)return;cleanup();error.textContent='';const job=generation,source=selected;
  if(!source.size||source.size>12*1024*1024){error.textContent='Choose a non-empty GIF no larger than 12 MB.';status.textContent='Unable to process this file.';return;}
  run.disabled=true;cancel.disabled=false;strip.disabled=true;status.textContent='Checking GIF structure...';
  function fail(message:string){if(job!==generation)return;cleanup();error.textContent=message;status.textContent='Unable to compress this file.';}
  try {
    const buffer=await source.arrayBuffer();if(job!==generation)return;
    worker=new Worker(new URL('./gif-compressor-worker.mjs',import.meta.url),{type:'module'});
    worker.onerror=()=>fail('The compression worker did not complete. Try a smaller GIF.');
    worker.onmessage=({data})=>{
      if(job!==generation)return;
      if(data.error){fail(data.error);return;}
      if(data.frame){status.textContent='Checked '+data.frame+' frame(s)...';return;}
      const value=data.result;if(!value){fail('Compression did not return a result.');return;}
      worker?.terminate();worker=null;run.disabled=false;cancel.disabled=true;strip.disabled=false;
      const before=URL.createObjectURL(source),after=URL.createObjectURL(new Blob([value.bytes],{type:'image/gif'}));urls.push(before,after);
      original.src=before;output.src=after;previews.hidden=false;
      const loop=value.loop===null?'No loop extension':value.loop===0?'Infinite loop':value.loop+' repeats';
      const savings=value.saved?size(value.saved)+' saved ('+(100*value.saved/source.size).toFixed(1)+'%).':'No reduction possible with these settings; the original bytes are retained.';
      result.textContent=value.width+' × '+value.height+' px · '+value.frames.length+' image frame(s) · '+loop+'. '+size(source.size)+' → '+size(value.bytes.length)+'. '+savings;
      download.href=after;download.download=(source.name.replace(/\.gif$/i,'').replace(/[<>:"/\\|?*\u0000-\u001f]/g,'_').slice(0,100)||'image')+(value.saved?'-compressed':'-original')+'.gif';download.textContent=value.saved?'Download compressed GIF':'Download unchanged GIF';download.hidden=false;
      status.textContent=value.saved?'Compression complete.':'Checked successfully; no smaller lossless result.';
    };
    worker.postMessage({buffer,stripComments:strip.checked},[buffer]);
  }catch(e){fail(e instanceof Error?e.message:'The GIF could not be read.');}
});
window.addEventListener('pagehide',cleanup);

