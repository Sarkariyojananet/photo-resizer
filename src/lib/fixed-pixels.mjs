import {validateDimensions,sanitizeBaseName} from './resize-image.mjs';
export const FIXED_EXAMPLES=Object.freeze({'300x300':[300,300],'300x400':[300,400],'600x400':[600,400]});
const position={start:0,center:.5,end:1};
export function fixedFitPlan(sourceWidth,sourceHeight,width,height,mode='pad',horizontal='center',vertical='center'){
 validateDimensions(sourceWidth,sourceHeight);validateDimensions(width,height);
 if(!Object.hasOwn(position,horizontal)||!Object.hasOwn(position,vertical))throw Error('Choose a valid alignment.');
 if(!['crop','pad'].includes(mode))throw Error('Choose crop or pad fitting.');
 const sx=position[horizontal],sy=position[vertical],srcAspect=sourceWidth/sourceHeight,outAspect=width/height;
 if(mode==='crop'){
  // Use a target-aspect source rectangle; destination always fills the exact canvas without stretching.
  const sw=srcAspect>outAspect?sourceHeight*outAspect:sourceWidth;
  const sh=srcAspect>outAspect?sourceHeight:sourceWidth/outAspect;
  return {width,height,sx:(sourceWidth-sw)*sx,sy:(sourceHeight-sh)*sy,sw,sh,dx:0,dy:0,dw:width,dh:height,mode,cropped:sw<sourceWidth-1e-7||sh<sourceHeight-1e-7};
 }
 const scale=Math.min(width/sourceWidth,height/sourceHeight),dw=sourceWidth*scale,dh=sourceHeight*scale;
 return {width,height,sx:0,sy:0,sw:sourceWidth,sh:sourceHeight,dx:(width-dw)*sx,dy:(height-dh)*sy,dw,dh,mode,cropped:false};
}
export function fixedPixelName(name,type,width,height){
 validateDimensions(width,height);
 const ext={'image/png':'png','image/jpeg':'jpg','image/webp':'webp'}[type];if(!ext)throw Error('Choose JPG, PNG or WebP.');
 const base=sanitizeBaseName(name,80),reserved=/^(?:CON|PRN|AUX|NUL|COM[1-9\u00B9\u00B2\u00B3]|LPT[1-9\u00B9\u00B2\u00B3]|CONIN\$|CONOUT\$)$/i.test(base.split('.')[0].trim());
 return (reserved?'_':'')+base+'-'+width+'x'+height+'.'+ext;
}
