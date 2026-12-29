import test from 'node:test';
import assert from 'node:assert/strict';
import { BULK_LIMITS, validateBatch, validateSettings, planResize, resolveFormat, reserveOutputName, crc32, createStoredZip } from '../src/lib/bulk-resize.mjs';

const settings={mode:'pixels',width:600,height:600,percent:50,stretch:false,upscale:false,format:'same',quality:90};

test('fit preserves each different aspect ratio without unwanted enlargement',()=>{
  assert.deepEqual(planResize(1200,800,settings),{width:600,height:400});
  assert.deepEqual(planResize(800,1200,settings),{width:400,height:600});
  assert.deepEqual(planResize(300,200,settings),{width:300,height:200});
  assert.deepEqual(planResize(300,200,{...settings,upscale:true}),{width:600,height:400});
  assert.deepEqual(planResize(8192,1,{...settings,width:1,height:1}),{width:1,height:1});
});
test('stretch and enlargement require explicit modes and obey bounds',()=>{
  assert.deepEqual(planResize(400,300,{...settings,stretch:true}),{width:600,height:600});
  assert.deepEqual(planResize(400,300,{...settings,mode:'percent'}),{width:200,height:150});
  assert.deepEqual(planResize(400,300,{...settings,mode:'percent',percent:150}),{width:600,height:450});
  assert.throws(()=>planResize(5000,4000,{...settings,mode:'percent',percent:200}),/exceeds/);
  assert.throws(()=>validateSettings({...settings,stretch:true,width:8192,height:8192}),/exceeds/);
});
test('empty, oversized and invalid batch settings rejected',()=>{
  assert.throws(()=>validateBatch([]));
  assert.throws(()=>validateBatch(Array.from({length:13},()=>({size:1}))),/12/);
  assert.throws(()=>validateBatch([{size:BULK_LIMITS.inputBytes+1}]),/60 MB/);
  assert.equal(validateBatch([{size:100},{size:200}]),300);
  for(const change of [{width:0},{height:1.5},{width:8193},{mode:'other'},{quality:0},{format:'image/gif'},{mode:'percent',percent:401},{mode:'percent',percent:NaN}])assert.throws(()=>validateSettings({...settings,...change}));
  assert.equal(resolveFormat('image/webp','same'),'image/webp');
  assert.equal(resolveFormat('image/png','image/jpeg'),'image/jpeg');
  assert.throws(()=>resolveFormat('image/gif','same'));
});
test('same names are made unique with case-safe output names and chosen extension',()=>{
  const used=new Set();
  assert.equal(reserveOutputName('photo.jpg','image/jpeg',used),'photo-resized.jpg');
  assert.equal(reserveOutputName('PHOTO.jpg','image/jpeg',used),'PHOTO-resized-2.jpg');
  assert.equal(reserveOutputName('photo.jpg','image/png',used),'photo-resized.png');
  assert.equal(reserveOutputName('../unsafe:/name.webp','image/webp',used),'_unsafe__name-resized.webp');
  assert.equal(reserveOutputName('.jpg','image/png',used),'image-resized.png');
  const named=reserveOutputName('a'.repeat(200)+'.jpg','image/jpeg',used);
  assert.ok(named.length<100);
});
test('CRC32 known reference vector',()=>assert.equal(crc32(new TextEncoder().encode('123456789')),0xcbf43926));
test('store ZIP contains UTF-8 names, original payload bytes, matching CRCs and directory offsets',async()=>{
  const encoder=new TextEncoder();
  const entries=[{name:'one-resized.png',blob:new Blob([Uint8Array.of(137,80,78,71)])},{name:'café-resized.jpg',blob:new Blob([Uint8Array.of(255,216,255,217)])}];
  const zip=await createStoredZip(entries);
  assert.equal(zip.type,'application/zip');
  const bytes=new Uint8Array(await zip.arrayBuffer()),view=new DataView(bytes.buffer);
  let p=0;const starts=[];
  for(const {name,blob} of entries){
    starts.push(p);
    const data=new Uint8Array(await blob.arrayBuffer()),n=encoder.encode(name);
    assert.equal(view.getUint32(p,true),0x04034b50);
    assert.equal(view.getUint16(p+6,true),0x0800);
    assert.equal(view.getUint16(p+8,true),0);
    assert.equal(view.getUint32(p+14,true),crc32(data));
    assert.equal(view.getUint32(p+18,true),blob.size);
    assert.equal(view.getUint32(p+22,true),blob.size);
    assert.equal(view.getUint16(p+26,true),n.length);
    assert.deepEqual(bytes.slice(p+30,p+30+n.length),n);
    assert.deepEqual(bytes.slice(p+30+n.length,p+30+n.length+data.length),data);
    p+=30+n.length+data.length;
  }
  const centralStart=p;
  for(let i=0;i<entries.length;i++){
    const {name,blob}=entries[i],data=new Uint8Array(await blob.arrayBuffer()),n=encoder.encode(name);
    assert.equal(view.getUint32(p,true),0x02014b50);
    assert.equal(view.getUint16(p+8,true),0x0800);
    assert.equal(view.getUint32(p+16,true),crc32(data));
    assert.equal(view.getUint32(p+20,true),blob.size);
    assert.equal(view.getUint32(p+42,true),starts[i]);
    assert.deepEqual(bytes.slice(p+46,p+46+n.length),n);
    p+=46+n.length;
  }
  assert.equal(view.getUint32(p,true),0x06054b50);
  assert.equal(view.getUint16(p+10,true),entries.length);
  assert.equal(view.getUint32(p+12,true),p-centralStart);
  assert.equal(view.getUint32(p+16,true),centralStart);
  assert.equal(p+22,bytes.length);
});
test('ZIP rejects unsafe/duplicate names, missing entries and stale completion',async()=>{
  const blob=new Blob(['x']);
  await assert.rejects(createStoredZip([]));
  await assert.rejects(createStoredZip([{name:'../escape.jpg',blob}]));
  await assert.rejects(createStoredZip([{name:'A.jpg',blob},{name:'a.jpg',blob}]));
  let current=true;
  class StaleBlob extends Blob{async arrayBuffer(){current=false;return super.arrayBuffer();}}
  await assert.rejects(createStoredZip([{name:'a.jpg',blob:new StaleBlob(['x'])}],()=>current),/cancelled/);
});
