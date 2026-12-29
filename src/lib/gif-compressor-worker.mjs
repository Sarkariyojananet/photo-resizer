import {optimizeGif} from './gif-compressor.mjs';
self.onmessage = ({data}) => {
  try {
    const result=optimizeGif(data.buffer,{stripComments:data.stripComments,onProgress:(frame)=>self.postMessage({frame})});
    self.postMessage({result},[result.bytes.buffer]);
  }catch(e){self.postMessage({error:e instanceof Error?e.message:'The GIF could not be processed.'});}
};

