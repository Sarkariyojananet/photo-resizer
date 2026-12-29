import test from 'node:test';
import assert from 'node:assert/strict';
import {targetBytes,findCompressed} from '../src/lib/compress-image.mjs';
const encode=async(w,h,q)=>({size:Math.ceil(w*h*q)});
test('target byte boundaries',()=>{assert.equal(targetBytes(20),20480);assert.equal(targetBytes(1.5),1536);assert.throws(()=>targetBytes(0));assert.throws(()=>targetBytes(20481));});
test('target attempts keep dimensions without permission',async()=>{const r=await findCompressed({encode,width:320,height:240,target:20480,quality:.9,allowResize:false,lossless:false});assert.equal(r.metTarget,true);assert.equal(r.width,320);assert.ok(r.blob.size<=20480);});
test('impossible lossless target returns actual smallest candidate',async()=>{const r=await findCompressed({encode,width:320,height:240,target:1024,quality:1,allowResize:false,lossless:true});assert.equal(r.metTarget,false);assert.equal(r.width,320);assert.equal(r.attempts,1);});
test('explicit resize permission and cancellation',async()=>{const r=await findCompressed({encode,width:320,height:240,target:20480,quality:1,allowResize:true,lossless:true});assert.equal(r.metTarget,true);assert.ok(r.width<320);assert.equal(await findCompressed({encode,width:320,height:240,target:1000,quality:1,cancelled:()=>true}),null);});
test('quality mode returns a single actual encoding',async()=>{const r=await findCompressed({encode,width:320,height:240,target:null,quality:.6,allowResize:false,lossless:false});assert.equal(r.attempts,1);assert.equal(r.quality,.6);});
test('target mode clamps quality at 0.1 and deduplicates candidates',async()=>{
 const q10=[];await findCompressed({width:100,height:100,target:1,quality:.1,allowResize:false,lossless:false,encode:async(w,h,q)=>{q10.push(q);return {size:100};}});
 assert.deepEqual(q10,[0.1]);
 const q85=[];await findCompressed({width:100,height:100,target:1,quality:.85,allowResize:false,lossless:false,encode:async(w,h,q)=>{q85.push(q);return {size:100};}});
 assert.ok(q85.every(q=>q>=0.1));
 assert.equal(q85[q85.length-1],0.1);
});
test('tiny image resize deduplicates identical rounded dimensions',async()=>{
 const dims=[];await findCompressed({width:2,height:2,target:1,quality:.85,allowResize:true,lossless:true,encode:async(w,h)=>{dims.push(w+'x'+h);return {size:100};}});
 assert.deepEqual(dims,['2x2','1x1']);
});
