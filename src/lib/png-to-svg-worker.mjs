import {pngPixelsToSvg} from './png-to-svg.mjs';
self.onmessage=({data})=>{try{let result=pngPixelsToSvg(new Uint8ClampedArray(data.buffer),data.width,data.height,data.mode,progress=>self.postMessage({progress}));self.postMessage({result});}catch(e){self.postMessage({error:e instanceof Error?e.message:'Vector tracing failed.'});}};
