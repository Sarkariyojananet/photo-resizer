
import { crc32 } from './compress-format.mjs';
const signature=new Uint8Array([137,80,78,71,13,10,26,10]);
const pause=()=>new Promise(r=>setTimeout(r,0));
function pngChunk(tag,data){const out=new Uint8Array(data.length+12),v=new DataView(out.buffer);v.setUint32(0,data.length);for(let n=0;n<4;n++)out[n+4]=tag.charCodeAt(n);out.set(data,8);v.setUint32(data.length+8,crc32(out.subarray(4,data.length+8)));return out;}
// Quantized histogram buckets; fully transparent and fully opaque pixels never share a palette entry.
function key(r,g,b,a){if(a===0)return 0;const alpha=a===255?15:Math.min(14,Math.max(1,a>>4));return (alpha<<15)|((r>>3)<<10)|((g>>3)<<5)|(b>>3);}
function box(points){let total=0;const low=[255,255,255,255],hi=[0,0,0,0];for(const pt of points){total+=pt.n;for(let c=0;c<4;c++){low[c]=Math.min(low[c],pt.v[c]);hi[c]=Math.max(hi[c],pt.v[c]);}}const range=hi.map((v,c)=>(v-low[c])*(c===3?1.25:1));let axis=range.indexOf(Math.max(...range));return {points,total,axis,score:points.length>1?range[axis]*Math.sqrt(total):-1};}
async function splitPalette(groups,max,cancelled){const boxes=groups.filter(g=>g.length).map(box);if(boxes.length>max)return null;let splits=0;while(boxes.length<max){if(splits>0&&splits%16===0){await pause();if(cancelled())return null;}let best=-1;for(let i=0;i<boxes.length;i++){if(boxes[i].score>0&&(best<0||boxes[i].score>boxes[best].score))best=i;}if(best<0)break;const b=boxes[best];const points=b.points.slice().sort((a,z)=>a.v[b.axis]-z.v[b.axis]);let sum=0,mid=0;while(mid<points.length-1&&sum<b.total/2)sum+=points[mid++].n;mid=Math.max(1,Math.min(points.length-1,mid));boxes.splice(best,1,box(points.slice(0,mid)),box(points.slice(mid)));splits++;}
 const lookup=new Uint8Array(1<<19),palette=new Uint8Array(boxes.length*3),alpha=new Uint8Array(boxes.length);
 for(let i=0;i<boxes.length;i++){if(i>0&&i%64===0){await pause();if(cancelled())return null;}const sums=[0,0,0,0],b=boxes[i];for(const p of b.points){lookup[p.key]=i;for(let c=0;c<4;c++)sums[c]+=p.v[c]*p.n;}for(let c=0;c<3;c++)palette[i*3+c]=Math.round(sums[c]/b.total);alpha[i]=Math.round(sums[3]/b.total);}
 return {lookup,palette,alpha};}
async function encodeIndexed(rgba,w,h,p,cancelled){const n=p.alpha.length,depth=n<=2?1:n<=4?2:n<=16?4:8,stride=Math.ceil(w*depth/8)+1,raw=new Uint8Array(stride*h),mask=(1<<depth)-1;
 for(let y=0;y<h;y++){if(y%128===0){await pause();if(cancelled())return null;}for(let x=0;x<w;x++){const j=(y*w+x)*4,idx=p.lookup[key(rgba[j],rgba[j+1],rgba[j+2],rgba[j+3])],bit=x*depth;raw[y*stride+1+(bit>>3)]|=(idx&mask)<<(8-depth-(bit&7));}}
 const compressed=new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer());if(cancelled())return null;
 const header=new Uint8Array(13),v=new DataView(header.buffer);v.setUint32(0,w);v.setUint32(4,h);header[8]=depth;header[9]=3;const chunks=[signature,pngChunk('IHDR',header),pngChunk('PLTE',p.palette)];if(p.alpha.some(a=>a!==255))chunks.push(pngChunk('tRNS',p.alpha));chunks.push(pngChunk('IDAT',compressed),pngChunk('IEND',new Uint8Array(0)));return new Blob(chunks,{type:'image/png'});}
// Target mode only: palette reduction is deliberately lossy, but never changes width/height.
export async function compressIndexedPng(rgba,w,h,target,cancelled=()=>false){
 if(typeof CompressionStream==='undefined')return null;if(rgba.length!==w*h*4||w<1||h<1||w*h>24000000)throw Error('Invalid PNG pixel dimensions.');
 const bins=new Map();
 for(let j=0;j<rgba.length;j+=4){if(j%4194304===0){await pause();if(cancelled())return null;}const a=rgba[j+3],k=key(rgba[j],rgba[j+1],rgba[j+2],a);let p=bins.get(k);if(!p){p={key:k,n:0,v:[0,0,0,0]};bins.set(k,p);}p.n++;if(a!==0){p.v[0]+=rgba[j];p.v[1]+=rgba[j+1];p.v[2]+=rgba[j+2];p.v[3]+=a;}}
 const groups=[[],[],[]];for(const p of bins.values()){p.v=p.v.map(v=>v/p.n);groups[p.key===0?0:p.key>>15===15?2:1].push(p);}
 bins.clear();
 let smallest=null;
 for(const max of [256,128,64,32,16,8,4,2]){if(cancelled())return null;const p=await splitPalette(groups,max,cancelled);if(cancelled())return null;if(!p)continue;const blob=await encodeIndexed(rgba,w,h,p,cancelled);if(!blob)return null;const r={blob,width:w,height:h,kind:'indexed',colors:p.alpha.length};if(!smallest||blob.size<smallest.blob.size)smallest=r;if(blob.size<=target)return r;}
 return smallest;
}
