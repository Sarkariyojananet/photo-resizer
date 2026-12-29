import test from 'node:test';
import assert from 'node:assert/strict';
import {optimizeGif,encodeLzw,decodeLzw} from '../src/lib/gif-compressor.mjs';
const ascii=s=>Array.from(s,c=>c.charCodeAt(0)),le=n=>[n&255,n>>8];
const blocks=data=>{const a=[]; for(let i=0;i<data.length;i+=255){const b=data.slice(i,i+255);a.push(b.length,...b);}return [...a,0];};
function wasteful(indices){const a=[];let n=0,acc=0;for(const c of [...indices.flatMap(i=>[4,i]),5]){acc|=c<<n;n+=3;if(n>=8){a.push(acc&255);acc>>=8;n-=8;}}if(n)a.push(acc);return a;}
export function fixture({comments=true,efficient=false}={}){
  const parts=[...ascii('GIF89a'),...le(32),...le(24),0x81,0,0,255,0,0,0,255,0,0,0,255,255,255,255,0x21,0xff,11,...ascii('NETSCAPE2.0'),3,1,2,0,0];
  if(comments)parts.push(0x21,0xfe,...blocks(ascii('Original synthetic authorship comment')));
  function frame(x,y,w,h,disposal,delay,transparent){
    const indices=Array.from({length:w*h},(_,i)=>((i%w>>2)+(i/w>>2))%4);
    parts.push(0x21,0xf9,4,disposal<<2|(transparent?1:0),...le(delay),3,0,0x2c,...le(x),...le(y),...le(w),...le(h),0,2,...blocks(efficient?Array.from(encodeLzw(Uint8Array.from(indices),2)):wasteful(indices)));
  }
  frame(0,0,32,24,1,6,false);frame(5,4,16,12,2,12,true);frame(1,2,20,15,3,20,true);frame(2,2,10,10,1,3,true);
  parts.push(0x3b);return Uint8Array.from(parts);
}
test('optimizes inefficient animated GIF, preserves frames and extensions',()=>{
  const orig=fixture(),r=optimizeGif(orig);assert(r.saved>500);assert.equal(r.loop,2);assert.equal(r.frames.length,4);assert.deepEqual(r.frames.map(x=>[x.delay,x.disposal,x.transparent]),[[6,1,null],[12,2,3],[20,3,3],[3,1,3]]);
  assert.equal(r.width,32);assert.equal(r.height,24);assert(Buffer.from(r.bytes).includes(Buffer.from('Original synthetic authorship comment')));
  assert.deepEqual(optimizeGif(r.bytes).frames,r.frames);assert.equal(optimizeGif(r.bytes).saved,0);
});
test('comments opt-in and already optimized original retained',()=>{
  const orig=fixture({efficient:true});const r=optimizeGif(orig);assert.equal(r.saved,0);assert.equal(r.bytes,orig);
  const stripped=optimizeGif(orig,{stripComments:true});assert.equal(stripped.saved,stripped.commentsRemoved);assert(!Buffer.from(stripped.bytes).includes(Buffer.from('authorship')));
});
test('LZW dictionary reset and width boundaries',()=>{for(let min=2;min<=8;min++){let s=123456;const a=Uint8Array.from({length:100000},()=>{s=(s*1664525+1013904223)>>>0;return(s>>>16)&((1<<min)-1);});assert.deepEqual(decodeLzw(encodeLzw(a,min),min,a.length,1<<min),a);}});
test('rejects malformed content and dimensions',()=>{let a=fixture();assert.throws(()=>optimizeGif(a.subarray(0,-1)));assert.throws(()=>optimizeGif(a.subarray(0,30)));assert.throws(()=>optimizeGif(new Uint8Array([1,2,3])));let b=a.slice();b[6]=255;b[7]=255;assert.throws(()=>optimizeGif(b),/canvas/);assert.throws(()=>decodeLzw(Uint8Array.of(0),2,100,4));assert.throws(()=>optimizeGif(Uint8Array.from([...a,0x01])),/after its trailer/);});
test('keeps min code size aligned with palette depth and allows zero trailer padding',()=>{
 const a=fixture();
 const padded=Uint8Array.from([...a,0x00,0x00]);
 const pr=optimizeGif(padded);
 assert.equal(pr.frames.length,4);
 assert.equal(pr.bytes[pr.bytes.length-1],0x00);
 // 256-color global palette using only indices 0..3 must keep LZW minCodeSize=8
 const palette=new Uint8Array(256*3);
 const indices=Uint8Array.from({length:16*16},(_,i)=>i&3);
 const wasteful8=[];{let n=0,acc=0;for(const c of [...Array.from(indices).flatMap(i=>[256,i]),257]){acc|=c<<n;n+=9;while(n>=8){wasteful8.push(acc&255);acc>>=8;n-=8;}}if(n)wasteful8.push(acc);}
 const gif256=Uint8Array.from([...ascii('GIF89a'),...le(16),...le(16),0x87,0,0,...palette,0x2c,...le(0),...le(0),...le(16),...le(16),0,8,...blocks(wasteful8),0x3b]);
 const r256=optimizeGif(gif256);
 assert(r256.saved>0);
 const imgIdx=r256.bytes.indexOf(0x2c);
 const minCode=r256.bytes[imgIdx+10];
 assert.equal(minCode,8);
});

