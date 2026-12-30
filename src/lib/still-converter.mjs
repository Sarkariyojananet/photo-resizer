import {inspectImage,hasJpegEoi,safeOutputBase} from './resize-image.mjs';
export const FORMAT_LABELS=Object.freeze({'image/jpeg':'JPG','image/png':'PNG','image/webp':'WebP'});
export function inspectConversionImage(bytes){
 const u=bytes instanceof Uint8Array?bytes:new Uint8Array(bytes);
 if(u.length>=6&&['GIF87a','GIF89a'].includes(String.fromCharCode(...u.subarray(0,6))))throw Error('GIF is not supported by this still-image converter. Use the dedicated GIF Compressor for animated GIF files.');
 const meta=inspectImage(u);
 if(meta.type==='image/jpeg'&&!hasJpegEoi(u))throw Error('This JPEG is incomplete or damaged.');
 return meta;
}
export function validateConversion(source,target,requiredSource=""){
 if(!Object.hasOwn(FORMAT_LABELS,source)||!Object.hasOwn(FORMAT_LABELS,target))throw Error('Choose JPG, PNG or WebP.');
 if(requiredSource&&source!==requiredSource)throw Error('Choose a genuine still '+FORMAT_LABELS[requiredSource]+' image. Renaming a file does not convert it.');
 if(source===target)throw Error('The file is already '+FORMAT_LABELS[target]+'. Choose a different format to convert it.');
 return target;
}
export function conversionName(name,target){
 if(!Object.hasOwn(FORMAT_LABELS,target))throw Error('Unknown output format.');
 const base=safeOutputBase(name,80,'image-');
 const ext={'image/jpeg':'jpg','image/png':'png','image/webp':'webp'}[target];
 return base+'-converted.'+ext;
}
