const integer=(v,name)=>{if(!Number.isFinite(v)||!Number.isInteger(v))throw Error('Enter a whole number for '+name+'.');return v;};
const clamp=(v,min,max)=>Math.min(max,Math.max(min,v));
export const ASPECTS=Object.freeze({'1:1':[1,1],'4:3':[4,3],'3:2':[3,2],'16:9':[16,9],'9:16':[9,16],'3:4':[3,4]});
export function cropRect(imageWidth,imageHeight,rect,aspect='free',axis='width'){
 const W=integer(imageWidth,'image width'),H=integer(imageHeight,'image height');if(W<1||H<1)throw Error('Invalid image dimensions.');
 let x=clamp(integer(rect.x,'X'),0,W-1),y=clamp(integer(rect.y,'Y'),0,H-1);
 let width=clamp(integer(rect.width,'width'),1,W-x),height=clamp(integer(rect.height,'height'),1,H-y);
 if(aspect!=='free'){
  const a=ASPECTS[aspect];if(!a)throw Error('Unknown aspect ratio.');
  const [rw,rh]=a,globalMax=Math.floor(Math.min(W/rw,H/rh));if(globalMax<1)throw Error('The image is too small for this exact aspect ratio.');
  const k=clamp(Math.round(axis==='height'?height/rh:width/rw),1,globalMax);width=k*rw;height=k*rh;x=clamp(x,0,W-width);y=clamp(y,0,H-height);
 }
 return {x,y,width,height};
}
export function moveCrop(W,H,rect,x,y){return {...rect,x:clamp(Math.round(x),0,W-rect.width),y:clamp(Math.round(y),0,H-rect.height)};}
export function fitAspect(W,H,aspect){if(aspect==='free')return {x:0,y:0,width:W,height:H};const a=ASPECTS[aspect];if(!a)throw Error('Unknown aspect ratio.');const k=Math.floor(Math.min(W/a[0],H/a[1]));if(k<1)throw Error('The image is too small for this exact aspect ratio.');const width=k*a[0],height=k*a[1];return {x:Math.floor((W-width)/2),y:Math.floor((H-height)/2),width,height};}
export function validRect(W,H,r){return [W,H,r.x,r.y,r.width,r.height].every(Number.isInteger)&&W>0&&H>0&&r.x>=0&&r.y>=0&&r.width>=1&&r.height>=1&&r.x+r.width<=W&&r.y+r.height<=H;}
