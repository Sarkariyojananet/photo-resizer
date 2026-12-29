import test from 'node:test';
import assert from 'node:assert/strict';
import {byteRange,relation,findRange,fixedKbName} from '../src/lib/fixed-kb.mjs';
const blob=(n,type='image/jpeg')=>new Blob([new Uint8Array(n)],{type});
const base={width:320,height:240,mime:'image/jpeg',quality:1,range:{min:200,max:300}};
test('inclusive exact byte ranges, KB conversion, rounding',()=>{assert.deepEqual(byteRange(20,50),{min:20480,max:51200});assert.deepEqual(byteRange(20.1,50.1,'bytes'),{min:21,max:50});assert.deepEqual(byteRange(2,2,'bytes'),{min:2,max:2});assert.equal(relation(200,base.range),'within');assert.equal(relation(300,base.range),'within');});
test('invalid and zero-width impossible ranges',()=>{for(const [min,max] of [[1,0],[-1,2],[5,4],[0,20481],[NaN,1],[Infinity,1]])assert.throws(()=>byteRange(min,max));assert.throws(()=>byteRange(.1,.2,'bytes'));});
test('retains original within range, no encoding',async()=>{const orig=blob(250);const x=await findRange({...base,original:orig,encode:()=>{throw Error('unneeded')}});assert.equal(x.blob,orig);assert.equal(x.unchanged,true);assert.equal(x.attempts,0);});
test('refines a narrow measured quality crossing',async()=>{const x=await findRange({...base,range:{min:499,max:501},encode:async(w,h,q)=>blob(Math.round(q*1000))});assert.equal(x.relation,'within');assert.ok(x.blob.size>=499&&x.blob.size<=501);assert.equal(x.width,320);});
test('reports closest candidate and respects resize opt in',async()=>{const encode=async(w,h,q)=>blob(w*h/20|0);const a=await findRange({...base,encode});assert.equal(a.relation,'above');assert.equal(a.width,320);const b=await findRange({...base,encode,allowResize:true});assert.equal(b.relation,'within');assert.ok(b.width<320);});
test('never pads undersize results; minimum enforced',async()=>{const x=await findRange({...base,original:blob(100),encode:async()=>blob(150),allowResize:true});assert.equal(x.relation,'below');assert.equal(x.blob.size,150);assert.equal(x.width,320);});
test('PNG has no quality parameter in reported output',async()=>{const x=await findRange({...base,mime:'image/png',encode:async()=>blob(220,'image/png')});assert.equal(x.quality,null);assert.equal(x.relation,'within');assert.equal(x.attempts,1);});
test('cancel invalidates and unsupported codec fails',async()=>{let cancelled=false;assert.equal(await findRange({...base,encode:async()=>{cancelled=true;return blob(250)},cancelled:()=>cancelled}),null);await assert.rejects(findRange({...base,encode:async()=>blob(250,'image/png')}),/encode/);});
test('safe names, reserved device prefixes',()=>{assert.equal(fixedKbName('photo.png','image/jpeg'),'photo-size-range.jpg');assert.match(fixedKbName('CON.preview.jpg','image/webp'),/^image-CON\.preview-size-range\.webp$/i);});

