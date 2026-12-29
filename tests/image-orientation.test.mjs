import test from 'node:test';
import assert from 'node:assert/strict';
import {orientationTransform} from '../src/lib/image-orientation.mjs';
test('all transforms map pixel centers without gaps or distortion',()=>{
 for(const op of ['90','180','270','horizontal','vertical']){
  const w=7,h=4,d=orientationTransform(w,h,op),[a,b,c,e,f,g]=d.matrix;
  assert.equal(d.width*d.height,w*h);const seen=new Set();
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const nx=a*(x+.5)+c*(y+.5)+f-.5,ny=b*(x+.5)+e*(y+.5)+g-.5;
   const expected=op==='90'?[h-1-y,x]:op==='180'?[w-1-x,h-1-y]:op==='270'?[y,w-1-x]:op==='horizontal'?[w-1-x,y]:[x,h-1-y];
   assert.deepEqual([nx,ny],expected);assert(nx>=0&&nx<d.width&&ny>=0&&ny<d.height);seen.add(nx+':'+ny);
  }
  assert.equal(seen.size,w*h);
 }
});
test('validates operation, integer dimensions and memory bounds',()=>{
 assert.throws(()=>orientationTransform(20,30,'45'));assert.throws(()=>orientationTransform(0,2,'90'));assert.throws(()=>orientationTransform(8193,1,'vertical'));assert.throws(()=>orientationTransform(6000,6000,'180'));assert.throws(()=>orientationTransform(1.5,4,'horizontal'));
});

