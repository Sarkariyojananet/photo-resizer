
import test from 'node:test';
import assert from 'node:assert/strict';
import {inflateSync} from 'node:zlib';
import {compressIndexedPng} from '../src/lib/png-indexed.mjs';
import {pngParts} from '../src/lib/compress-format.mjs';
function decode(buffer){const u=Buffer.from(buffer),p=pngParts(u);let depth=u[24],pal,alpha;for(const v of p.before){const chunk=Buffer.from(v),tag=chunk.toString('ascii',4,8);if(tag==='PLTE')pal=chunk.subarray(8,-4);if(tag==='tRNS')alpha=chunk.subarray(8,-4);}const w=p.meta.width,h=p.meta.height,stride=Math.ceil(w*depth/8)+1,raw=inflateSync(Buffer.concat(p.idats));assert.equal(raw.length,stride*h);return {w,h,depth,pal,rgba:(x,y)=>{const i=(raw[y*stride+1+((x*depth)>>3)]>>(8-depth-((x*depth)&7)))&((1<<depth)-1);return [...pal.subarray(i*3,i*3+3),alpha?.[i]??255];}};}
test('indexed PNG keeps dimensions and fully transparent and opaque pixels, with valid packed rows',async()=>{const w=33,h=19,p=new Uint8ClampedArray(w*h*4);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const j=(y*w+x)*4;p[j]=x*7;p[j+1]=y*11;p[j+2]=75;p[j+3]=x<5?0:x<10?128:255;}const r=await compressIndexedPng(p,w,h,450);const d=decode(await r.blob.arrayBuffer());assert.equal(d.w,w);assert.equal(d.h,h);assert.equal(d.rgba(0,0)[3],0);assert.equal(d.rgba(10,0)[3],255);assert.equal(d.rgba(6,0)[3],128);assert(d.pal.length/3<=256);assert.equal(r.kind,'indexed');assert.equal(r.blob.type,'image/png');});
test('indexed PNG reports real smallest candidate when target is impossible',async()=>{const p=new Uint8ClampedArray(5*5*4);p.fill(255);const r=await compressIndexedPng(p,5,5,10);assert(r.blob.size>10);const d=decode(await r.blob.arrayBuffer());assert.deepEqual(d.rgba(4,4),[255,255,255,255]);});
test('canceled or invalid input is not presented as output',async()=>{assert.equal(await compressIndexedPng(new Uint8Array(4),1,1,100,()=>true),null);await assert.rejects(()=>compressIndexedPng(new Uint8Array(3),1,1,100),/Invalid/);});
