import {validateDimensions} from './resize-image.mjs';
export function orientationTransform(width,height,operation){
  validateDimensions(width,height);
  switch(operation){
    case '90': return {width:height,height:width,matrix:[0,1,-1,0,height,0]};
    case '180': return {width,height,matrix:[-1,0,0,-1,width,height]};
    case '270': return {width:height,height:width,matrix:[0,-1,1,0,0,width]};
    case 'horizontal': return {width,height,matrix:[-1,0,0,1,width,0]};
    case 'vertical': return {width,height,matrix:[1,0,0,-1,0,height]};
    default: throw Error('Choose a supported orientation change.');
  }
}
