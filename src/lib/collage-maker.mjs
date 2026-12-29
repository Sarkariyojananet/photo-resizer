export const COLLAGE_LIMITS=Object.freeze({files:4,fileBytes:12*1024*1024,totalBytes:32*1024*1024,inputPixels:8_000_000,totalPixels:16_000_000,side:4096,outputPixels:12_000_000,outputBytes:20*1024*1024});
export function collageCells(width,height,gap,columns,count){
 if(![width,height,gap,columns,count].every(Number.isInteger)||width<2||height<2||width>COLLAGE_LIMITS.side||height>COLLAGE_LIMITS.side||width*height>COLLAGE_LIMITS.outputPixels)throw Error('Choose whole output dimensions up to 4,096 px per side and 12 megapixels.');
 if(![2,4].includes(count)||![1,2].includes(columns)||count===4&&columns!==2)throw Error('Choose two or four images. Four images use a 2 × 2 grid.');
 if(gap<0||gap>100)throw Error('Choose a gap from 0 to 100 px.');
 const rows=count/columns,aw=width-(columns-1)*gap,ah=height-(rows-1)*gap;
 if(aw<columns||ah<rows)throw Error('The gap is too large for these dimensions.');
 return Array.from({length:count},(_,i)=>{
  const c=i%columns,r=Math.floor(i/columns),left=Math.floor(c*aw/columns),top=Math.floor(r*ah/rows);
  return {x:left+c*gap,y:top+r*gap,width:Math.floor((c+1)*aw/columns)-left,height:Math.floor((r+1)*ah/rows)-top};
 });
}
export function collagePlacement(sourceWidth,sourceHeight,cell,fit){
 if(![sourceWidth,sourceHeight].every(n=>Number.isInteger(n)&&n>0)||!['contain','cover'].includes(fit))throw Error('Choose a valid fit mode and image.');
 if(fit==='contain'){const scale=Math.min(cell.width/sourceWidth,cell.height/sourceHeight),w=sourceWidth*scale,h=sourceHeight*scale;return {sx:0,sy:0,sw:sourceWidth,sh:sourceHeight,dx:cell.x+(cell.width-w)/2,dy:cell.y+(cell.height-h)/2,dw:w,dh:h};}
 const scale=Math.max(cell.width/sourceWidth,cell.height/sourceHeight),sw=cell.width/scale,sh=cell.height/scale;
 return {sx:(sourceWidth-sw)/2,sy:(sourceHeight-sh)/2,sw,sh,dx:cell.x,dy:cell.y,dw:cell.width,dh:cell.height};
}

