import test from 'node:test';
import assert from 'node:assert/strict';
import {LIMITS,validateDimensions,scaledDimensions,lockedDimensions,inspectImage,hasJpegEoi,outputName} from '../src/lib/resize-image.mjs';
function png(w,h,animated=false){const chunk=(type,data)=>{const b=Buffer.alloc(12+data.length);b.writeUInt32BE(data.length);b.write(type,4);data.copy(b,8);return b;};const hdr=Buffer.alloc(13);hdr.writeUInt32BE(w,0);hdr.writeUInt32BE(h,4);return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',hdr),...(animated?[chunk('acTL',Buffer.alloc(8))]:[]),chunk('IEND',Buffer.alloc(0))]);}
function webp(animated){const b=Buffer.alloc(30);b.write('RIFF');b.writeUInt32LE(22,4);b.write('WEBP',8);b.write('VP8X',12);b.writeUInt32LE(10,16);b[20]=animated?2:0;b[24]=99;b[27]=49;return b;}
test('pixel and percentage math',()=>{assert.deepEqual(scaledDimensions(1200,800,50),{width:600,height:400});assert.deepEqual(lockedDimensions(120,80,19,'height'),{width:29,height:19});assert.deepEqual(scaledDimensions(1,1,1),{width:1,height:1});});
test('dimension and percentage boundaries',()=>{for(const pair of [[0,1],[1.1,10],[8193,1],[8192,8192]])assert.throws(()=>validateDimensions(...pair));assert.throws(()=>scaledDimensions(100,100,401));assert.throws(()=>scaledDimensions(100,100,0));});
test('still image headers and animated rejection',()=>{assert.deepEqual(inspectImage(png(100,50)),{width:100,height:50,type:'image/png'});assert.throws(()=>inspectImage(png(100,50,true)),/Animated PNG/);assert.throws(()=>inspectImage(webp(true)),/Animated WebP/);assert.deepEqual(inspectImage(webp(false)),{width:100,height:50,type:'image/webp'});});
test('large, invalid, and unsupported input',()=>{assert.throws(()=>inspectImage(png(8193,2)),/exceeds/);assert.throws(()=>inspectImage(png(8192,8192)),/exceeds/);assert.throws(()=>inspectImage(Buffer.alloc(LIMITS.bytes+1)),/20 MB/);assert.throws(()=>inspectImage(Buffer.from('GIF89a')),/not supported/);assert.throws(()=>inspectImage(png(100,50).subarray(0,30)),/incomplete/);});
test('download filenames',()=>{
 assert.equal(outputName('<bad>.png','image/jpeg'),'_bad_-resized.jpg');
 assert.equal(outputName('..webp','image/png'),'image-resized.png');
 assert.equal(outputName('my-resized.photo.jpg','image/jpeg','compressed'),'my-resized.photo-compressed.jpg');
 assert.equal(outputName('my-resized.photo.jpg','image/jpeg','unchanged'),'my-resized.photo-unchanged.jpg');
 assert.equal(outputName('  \u202etest..jpg','image/jpeg'),'_test-resized.jpg');
});
test('JPEG EOI validation handles stuffing, restart markers, progressive scans and trailing data',()=>{
 const base=[0xff,0xd8,0xff,0xc0,0x00,0x0b,0x08,0x00,0x10,0x00,0x10,0x01,0x01,0x11,0x00,0xff,0xda,0x00,0x08,0x01,0x01,0x00,0x00,0x3f,0x00,0xaa,0xff,0x00,0xff,0xd0,0xbb];
 assert.equal(hasJpegEoi(Uint8Array.from([...base,0xff,0xd9])),true);
 assert.equal(hasJpegEoi(Uint8Array.from([...base,0xff,0xd9,0x00,0x00,0x4d,0x50,0x34])),true);
 assert.equal(hasJpegEoi(Uint8Array.from([...base,0xff,0xda,0x00,0x08,0x01,0x01,0x00,0x01,0x3f,0x00,0xcc,0xff,0xd9])),true);
 assert.equal(hasJpegEoi(Uint8Array.from(base)),false);
 assert.equal(hasJpegEoi(Uint8Array.from([0x89,0x50,0x4e,0x47])),false);
});
