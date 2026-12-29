import {sanitizeBaseName} from './resize-image.mjs';
export const VECTOR_LIMITS=Object.freeze({bytes:10*1024*1024,side:1024,pixels:1000000,exactColors:64,edges:180000,contours:20000,svgBytes:2000000});
export function validateVectorDimensions(width,height){
 if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||width>VECTOR_LIMITS.side||height>VECTOR_LIMITS.side||width*height>VECTOR_LIMITS.pixels)
  throw Error('Choose a PNG up to 1,024 px per side and one million pixels.');
 return {width,height};
}
export function svgOutputName(name){
 const base=sanitizeBaseName(name,100),reserved=/^(?:CON|PRN|AUX|NUL|COM[1-9¹²³]|LPT[1-9¹²³]|CONIN\$|CONOUT\$)$/i.test(base.split('.')[0].trim());
 return (reserved?'_':'')+base+'-vector.svg';
}
const packed=(r,g,b,a)=>((r*256+g)*256+b)*256+a;
const binKey=(r,g,b,a)=>((a===255?15:Math.min(14,Math.max(1,a>>4)))<<12)|((r>>4)<<8)|((g>>4)<<4)|(b>>4);
function makeBox(points){
 const low=[255,255,255,255],high=[0,0,0,0];let total=0;
 for(const p of points){total+=p.n;for(let k=0;k<4;k++){low[k]=Math.min(low[k],p.rgba[k]);high[k]=Math.max(high[k],p.rgba[k]);}}
 const ranges=high.map((v,k)=>(v-low[k])*(k===3?1.25:1)),axis=ranges.indexOf(Math.max(...ranges));
 return {points,total,axis,score:points.length>1?ranges[axis]*Math.sqrt(total):-1};
}
export function vectorPalette(rgba,width,height,mode='exact'){
 validateVectorDimensions(width,height);
 if(!(rgba instanceof Uint8Array||rgba instanceof Uint8ClampedArray)||rgba.length!==width*height*4)throw Error('Invalid PNG pixel data.');
 const max=mode==='exact'?VECTOR_LIMITS.exactColors:Number(mode);
 if(mode!=='exact'&&![8,16,32].includes(max))throw Error('Choose an available palette size.');
 const exact=new Map(),bins=new Map();let over=false,transparent=0,visible=0,partial=false;
 for(let i=0;i<rgba.length;i+=4){
  const r=rgba[i],g=rgba[i+1],b=rgba[i+2],a=rgba[i+3];
  if(!a){transparent++;continue;}visible++;if(a<255)partial=true;
  if(!over){const key=packed(r,g,b,a);if(!exact.has(key)){exact.set(key,[r,g,b,a]);if(exact.size>max){over=true;exact.clear();if(mode==='exact')throw Error('More than 64 visible colors. Choose a simplified palette, or a simpler graphic.');}}}
  if(mode!=='exact'){const key=binKey(r,g,b,a);let p=bins.get(key);if(!p){p={key,n:0,rgba:[0,0,0,0]};bins.set(key,p);}p.n++;p.rgba[0]+=r;p.rgba[1]+=g;p.rgba[2]+=b;p.rgba[3]+=a;}
 }
 if(!visible)throw Error('This PNG has no visible pixels to trace.');
 const palette=[null],index=new Map(),lookup=new Uint8Array(65536),labels=new Uint8Array(width*height);
 if(!over){
  for(const [key,channels] of exact){index.set(key,palette.length);palette.push(channels);}
 }else{
  // Keep opaque and partially transparent groups separate; fully transparent pixels are never traced.
  const groups=[[],[]];for(const p of bins.values()){p.rgba=p.rgba.map(v=>v/p.n);groups[p.key>>12===15?0:1].push(p);}
  const boxes=groups.filter(g=>g.length).map(makeBox);
  while(boxes.length<max){
   let best=-1;for(let j=0;j<boxes.length;j++)if(boxes[j].score>0&&(best<0||boxes[j].score>boxes[best].score))best=j;
   if(best<0)break;
   const b=boxes[best],sorted=b.points.slice().sort((a,z)=>a.rgba[b.axis]-z.rgba[b.axis]);let count=0,mid=0;
   while(mid<sorted.length-1&&count<b.total/2)count+=sorted[mid++].n;mid=Math.max(1,Math.min(sorted.length-1,mid));
   boxes.splice(best,1,makeBox(sorted.slice(0,mid)),makeBox(sorted.slice(mid)));
  }
  for(const box of boxes){const label=palette.length,sums=[0,0,0,0];for(const p of box.points){lookup[p.key]=label;for(let k=0;k<4;k++)sums[k]+=p.rgba[k]*p.n;}palette.push(sums.map(v=>Math.round(v/box.total)));}
 }
 for(let p=0,i=0;p<labels.length;p++,i+=4){const a=rgba[i+3];if(a)labels[p]=over?lookup[binKey(rgba[i],rgba[i+1],rgba[i+2],a)]:index.get(packed(rgba[i],rgba[i+1],rgba[i+2],a));}
 return {labels,palette,approximate:over,transparent,partial};
}
// Each visible region is bounded by directed unit edges, with interior on the right.
// A right-turn preference separates diagonal-touching contours. Even-odd fill preserves holes.
export function traceRegions(labels,width,height,palette){
 validateVectorDimensions(width,height);if(!(labels instanceof Uint8Array)||labels.length!==width*height||palette.length>65)throw Error('Invalid trace data.');
 const stride=width+1,sets=palette.map(()=>new Set()),delta=[1,stride,-1,-stride];let edgeCount=0,contours=0;
 const add=(id,vertex,dir)=>{if(++edgeCount>VECTOR_LIMITS.edges)throw Error('This image has too many boundaries to trace safely. Try fewer colors or a simpler, smaller graphic.');sets[id].add(vertex*4+dir);};
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const p=y*width+x,id=labels[p];if(!id)continue;if(!sets[id])throw Error('Invalid trace palette.');
  const v=y*stride+x;
  if(y===0||labels[p-width]!==id)add(id,v,0);
  if(x===width-1||labels[p+1]!==id)add(id,v+1,1);
  if(y===height-1||labels[p+width]!==id)add(id,v+stride+1,2);
  if(x===0||labels[p-1]!==id)add(id,v+stride,3);
 }
 const paths=[];
 for(let id=1;id<sets.length;id++){
  const set=sets[id];if(!set.size)continue;const commands=[];
  while(set.size){
   if(++contours>VECTOR_LIMITS.contours)throw Error('This image has too many separate shapes to trace safely. Try fewer colors or a simpler graphic.');
   const first=set.values().next().value,start=Math.floor(first/4);let vertex=start,dir=first%4;
   commands.push('M'+(start%stride)+' '+Math.floor(start/stride));
   for(;;){
    if(!set.delete(vertex*4+dir))throw Error('Could not trace a closed shape.');vertex+=delta[dir];
    if(vertex===start){commands.push('Z');break;}
    const next=[(dir+1)%4,dir,(dir+3)%4,(dir+2)%4].find(d=>set.has(vertex*4+d));
    if(next===undefined)throw Error('Could not trace a closed shape.');
    if(next!==dir)commands.push(dir%2===0?'H'+(vertex%stride):'V'+Math.floor(vertex/stride));
    dir=next;
   }
  }
  paths.push({id,d:commands.join(' ')});
 }
 return {paths,contours,edgeCount};
}
const hex=rgb=>'#'+rgb.slice(0,3).map(v=>v.toString(16).padStart(2,'0')).join('');
export function pngPixelsToSvg(rgba,width,height,mode='exact',onProgress=()=>{}){
 onProgress('Preparing color palette.');const q=vectorPalette(rgba,width,height,mode);
 onProgress('Tracing closed vector paths.');const traced=traceRegions(q.labels,width,height,q.palette);
 const paths=traced.paths.map(({id,d})=>{const rgba=q.palette[id];return '<path fill="'+hex(rgba)+'"'+(rgba[3]===255?'':' fill-opacity="'+(rgba[3]/255).toFixed(6).replace(/0+$/,'')+'"')+' fill-rule="evenodd" d="'+d+'"/>';});
 const svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+width+'" height="'+height+'" viewBox="0 0 '+width+' '+height+'" shape-rendering="crispEdges">\n'+paths.join('\n')+'\n</svg>';
 if(svg.length>VECTOR_LIMITS.svgBytes)throw Error('SVG output exceeds the 2 MB complexity limit. Try fewer colors or a simpler graphic.');
 return {svg,width,height,colors:q.palette.length-1,paths:paths.length,contours:traced.contours,approximate:q.approximate,transparent:q.transparent>0,partial:q.partial};
}
