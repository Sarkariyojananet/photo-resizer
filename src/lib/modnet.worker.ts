import * as ort from 'onnxruntime-web/wasm';
import {stretchSubjectMask} from './portrait-matte.mjs';
ort.env.wasm.numThreads=1;
ort.env.wasm.proxy=false;
// Embedded ESM factory with same-origin binary override; compatible with Vite dev and static preview.
ort.env.wasm.wasmPaths={wasm:'/models/modnet/ort-wasm-simd-threaded.wasm'};
self.onmessage=async (event:MessageEvent<{data:Float32Array,width:number,height:number,mode:'portrait'|'subject'}>)=>{
 let session:ort.InferenceSession|undefined,input:ort.Tensor|undefined,results:ort.InferenceSession.OnnxValueMapType|undefined;
 try{
  const {data,width,height,mode}=event.data;
  if(mode!=='portrait'&&mode!=='subject')throw Error('Choose a supported mode.');
  const size=mode==='portrait'?512:320;
  if(width!==size||height!==size||data.length!==3*size*size)throw Error('Invalid model input.');
  self.postMessage({type:'status',message:'Loading local model and runtime.'});
  session=await ort.InferenceSession.create(mode==='portrait'?'/models/modnet/model_quantized.onnx':'/models/u2netp/u2netp.onnx',{executionProviders:['wasm'],graphOptimizationLevel:'all'});
  self.postMessage({type:'status',message:'Estimating foreground transparency.'});
  input=new ort.Tensor('float32',data,[1,3,height,width]);
  results=await session.run({[session.inputNames[0]]:input});
  const output=results[session.outputNames[0]];
  if(output.type!=='float32'||output.dims.length!==4||output.dims[0]!==1||output.dims[1]!==1||output.dims[2]!==size||output.dims[3]!==size)throw Error('Unexpected model output shape.');
  const mask=mode==='subject'?stretchSubjectMask(output.data as Float32Array):Float32Array.from(output.data as Float32Array);
  self.postMessage({type:'result',mask,width:output.dims[3],height:output.dims[2]},{transfer:[mask.buffer]});
 }catch(e){self.postMessage({type:'error',message:e instanceof Error?e.message:String(e)});}finally{input?.dispose();if(results)for(const value of Object.values(results))value.dispose();await session?.release();}
};
