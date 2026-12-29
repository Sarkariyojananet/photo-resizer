import { encodeStillGif } from './gif-converter.mjs';
self.onmessage=({data})=>{
 try{
  const result=encodeStillGif(new Uint8ClampedArray(data.buffer),data.width,data.height,progress=>self.postMessage({progress}));
  self.postMessage({result},[result.bytes.buffer]);
 }catch(e){self.postMessage({error:e instanceof Error?e.message:'GIF encoding failed.'});}
};
