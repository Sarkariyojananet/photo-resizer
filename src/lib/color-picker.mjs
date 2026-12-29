export function validatePoint(x,y,width,height){
 if(!Number.isInteger(x)||!Number.isInteger(y)||x<0||y<0||x>=width||y>=height)
  throw Error('Enter whole pixel coordinates within the image.');
 return {x,y};
}
export function pointToPixel(clientX,clientY,rect,width,height){
 if(!Number.isFinite(clientX)||!Number.isFinite(clientY)||rect.width<=0||rect.height<=0||width<1||height<1)
  throw Error('Image preview is not ready.');
 let x=Math.floor((clientX-rect.left)*width/rect.width),y=Math.floor((clientY-rect.top)*height/rect.height);
 return validatePoint(Math.min(width-1,Math.max(0,x)),Math.min(height-1,Math.max(0,y)),width,height);
}
export function previewDimensions(width,height,availableWidth,availableHeight,zoom=100){
 if(![width,height,availableWidth,availableHeight,zoom].every(n=>Number.isFinite(n)&&n>0)||zoom<100||zoom>400)
  throw Error('Invalid preview dimensions.');
 const scale=Math.min(availableWidth/width,availableHeight/height)*zoom/100;
 return {width:Math.max(1,width*scale),height:Math.max(1,height*scale)};
}
export function colorCodes(r,g,b,a){
 if(![r,g,b,a].every(n=>Number.isInteger(n)&&n>=0&&n<=255))throw Error('Invalid pixel channels.');
 const hexByte=n=>n.toString(16).padStart(2,'0').toUpperCase(),hex='#'+[r,g,b].map(hexByte).join('');
 const alpha=Math.round(a/255*10000)/100,opacity=String(Math.round(a/255*1000)/1000);
 return {hex,hexAlpha:hex+hexByte(a),rgb:'rgb('+r+', '+g+', '+b+')',rgba:'rgba('+r+', '+g+', '+b+', '+opacity+')',alpha:a,alphaPercent:alpha};
}
