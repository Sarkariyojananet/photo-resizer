export const MODEL_SIZE=512;
export const PORTRAIT_LIMITS=Object.freeze({side:4096,pixels:12_000_000});
export function portraitBounds(width,height){
 if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||width>PORTRAIT_LIMITS.side||height>PORTRAIT_LIMITS.side||width*height>PORTRAIT_LIMITS.pixels)throw Error('Images must be at most 4,096 pixels per side and 12 megapixels.');
 const scale=MODEL_SIZE/Math.max(width,height),w=Math.max(1,Math.round(width*scale)),h=Math.max(1,Math.round(height*scale));
 return {width:w,height:h,x:Math.floor((MODEL_SIZE-w)/2),y:Math.floor((MODEL_SIZE-h)/2)};
}
export function normalizeRGB(rgba){const n=rgba.length/4,values=new Float32Array(n*3);for(let i=0;i<n;i++){for(let c=0;c<3;c++)values[c*n+i]=rgba[i*4+c]/127.5-1;}return values;}
export function maskToAlpha(mask){const pixels=new Uint8ClampedArray(mask.length*4);let min=255,max=0;for(let i=0;i<mask.length;i++){if(!Number.isFinite(mask[i]))throw Error('Model returned invalid transparency values.');const a=Math.round(Math.max(0,Math.min(1,mask[i]))*255);pixels[i*4]=255;pixels[i*4+1]=255;pixels[i*4+2]=255;pixels[i*4+3]=a;min=Math.min(min,a);max=Math.max(max,a);}if(max-min<10)throw Error('No useful foreground mask was detected. Try a clearly visible subject.');return pixels;}
export const SUBJECT_MODEL_SIZE=320;
export function normalizeSubjectRGB(rgba){if(rgba.length!==SUBJECT_MODEL_SIZE*SUBJECT_MODEL_SIZE*4)throw Error('Unexpected subject input size.');const n=rgba.length/4,mean=[.485,.456,.406],std=[.229,.224,.225];let highest=0;for(let i=0;i<rgba.length;i+=4)highest=Math.max(highest,rgba[i],rgba[i+1],rgba[i+2]);const values=new Float32Array(n*3);for(let i=0;i<n;i++)for(let c=0;c<3;c++)values[c*n+i]=(rgba[i*4+c]/Math.max(highest,1e-6)-mean[c])/std[c];return values;}
export function stretchSubjectMask(values){let lo=Infinity,hi=-Infinity;for(const value of values){if(!Number.isFinite(value))throw Error('Invalid subject mask.');lo=Math.min(lo,value);hi=Math.max(hi,value);}if(lo>=0&&hi<.1)throw Error('No clearly visible subject found. Choose a different image or try Portrait mode for a person.');if(hi-lo<1e-5)throw Error('No useful subject mask found.');return Float32Array.from(values,x=>Math.max(0,Math.min(1,(x-lo)/(hi-lo))));}
