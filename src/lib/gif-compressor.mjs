export const GIF_LIMITS = Object.freeze({bytes:12*1024*1024, side:4096, screen:4_000_000, frames:120, total:24_000_000});
const fail = (why='The GIF is damaged, incomplete or unsupported.') => { throw Error(why); };
export function decodeLzw(bytes,min,count,paletteSize) {
  if(min<2||min>8)fail();
  const clear=1<<min,end=clear+1,prefix=new Int16Array(4096),suffix=new Uint8Array(4096),stack=new Uint8Array(4096),out=new Uint8Array(count);
  let bit=0,width=min+1,next=end+1,old=-1,first=0,pos=0,started=false;
  while(bit+width<=bytes.length*8){
    const n=bit>>3,v=(bytes[n]|((bytes[n+1]||0)<<8)|((bytes[n+2]||0)<<16));
    const code=(v>>(bit&7))&((1<<width)-1);bit+=width;
    if(code===clear){width=min+1;next=end+1;old=-1;started=true;continue;}
    if(!started)fail();
    if(code===end){if(pos!==count)fail();return out;}
    if(code>next||code>=4096||old<0&&code>=clear)fail();
    let cur=code,k=0;
    if(cur===next){if(old<0||next>=4096)fail();stack[k++]=first;cur=old;}
    while(cur>=clear){if(cur<=end||cur>=next||k>=4095)fail();stack[k++]=suffix[cur];cur=prefix[cur];}
    first=cur;stack[k++]=first;
    while(k){const idx=stack[--k];if(pos>=count||idx>=paletteSize)fail();out[pos++]=idx;}
    if(old>=0&&next<4096){prefix[next]=old;suffix[next]=first;next++;if(next===(1<<width)&&width<12)width++;}
    old=code;
  }
  fail();
}
export function encodeLzw(indices,min) {
  const clear=1<<min,end=clear+1,dict=new Map();let width=min+1,decoderNext=end+1,decoderOld=false,next=end+1,buf=[],bits=0,acc=0;
  function emit(code){
    acc|=code<<bits;bits+=width;while(bits>=8){buf.push(acc&255);acc>>>=8;bits-=8;}
    if(code===clear){width=min+1;decoderNext=end+1;decoderOld=false;}
    else if(code!==end){if(decoderOld&&decoderNext<4096){decoderNext++;if(decoderNext===(1<<width)&&width<12)width++;}decoderOld=true;}
  }
  emit(clear);let word=indices[0];
  for(let i=1;i<indices.length;i++){
    const c=indices[i],key=word*256+c,hit=dict.get(key);
    if(hit!==undefined){word=hit;continue;}
    emit(word);
    if(next<4096){dict.set(key,next++);} else {emit(clear);dict.clear();next=end+1;}
    word=c;
  }
  emit(word);emit(end);if(bits)buf.push(acc&255);
  return Uint8Array.from(buf);
}
function packedData(bytes,min){
  const out=new Uint8Array(bytes.length+Math.ceil(bytes.length/255)+2);let p=0;out[p++]=min;
  for(let n=0;n<bytes.length;n+=255){const chunk=bytes.subarray(n,n+255);out[p++]=chunk.length;out.set(chunk,p);p+=chunk.length;}
  out[p]=0;return out;
}
export function optimizeGif(input, {stripComments=false, onProgress=()=>{}}={}) {
  const u=input instanceof Uint8Array?input:new Uint8Array(input);if(!u.length||u.length>GIF_LIMITS.bytes)fail('Choose a GIF no larger than 12 MB.');
  let p=0;const read=(n)=>{if(n<0||p+n>u.length)fail();const r=u.subarray(p,p+n);p+=n;return r;};
  const byte=()=>read(1)[0], le=(v,n)=>v[n]|(v[n+1]<<8);
  const hdr=read(13),magic=String.fromCharCode(...hdr.subarray(0,6));if(magic!=='GIF87a'&&magic!=='GIF89a')fail('Choose a valid GIF image.');
  const width=le(hdr,6),height=le(hdr,8);
  if(!width||!height||width>GIF_LIMITS.side||height>GIF_LIMITS.side||width*height>GIF_LIMITS.screen)fail('GIF canvas exceeds 4,096 pixels per side or 4 megapixels.');
  const globalPalette=hdr[10]&128?2<<(hdr[10]&7):0;read(globalPalette*3);
  const parts=[u.subarray(0,p)],frames=[];let total=0,commentsRemoved=0,optimizedFrames=0,loop=null,control=null,terminated=false;
  const subblocks=(collect=false)=>{const chunks=[];let size=0;for(;;){const n=byte();if(!n)break;const block=read(n);if(collect){chunks.push(block);size+=n;}}if(!collect)return;const a=new Uint8Array(size);let at=0;for(const c of chunks){a.set(c,at);at+=c.length;}return a;};
  while(p<u.length){
    const start=p,marker=byte();
    if(marker===0x3b){
      if(p!==u.length){for(let z=p;z<u.length;z++)if(u[z]!==0)fail('GIF has data after its trailer.');parts.push(u.subarray(start,u.length));p=u.length;}
      else parts.push(u.subarray(start,p));
      terminated=true;break;
    }
    if(marker===0x21){
      const label=byte();
      if(label===0xf9){
        if(byte()!==4)fail();const gce=read(4);if(byte()!==0)fail();
        const disposal=(gce[0]>>2)&7;if(disposal>3)fail('GIF uses an unsupported disposal method.');
        control={delay:le(gce,1),disposal,transparent:gce[0]&1?gce[3]:null};
      } else if(label===0xff){
        if(byte()!==11)fail();const id=String.fromCharCode(...read(11)),data=subblocks(id==='NETSCAPE2.0'||id==='ANIMEXTS1.0');
        if(data?.length===3&&data[0]===1)loop=le(data,1);
      } else if(label===0x01)fail('GIF plain-text rendering blocks are not supported.');
      else subblocks();
      if(label===0xfe&&stripComments){commentsRemoved+=p-start;continue;}
      parts.push(u.subarray(start,p));continue;
    }
    if(marker!==0x2c)fail();const descriptor=read(9),x=le(descriptor,0),y=le(descriptor,2),w=le(descriptor,4),h=le(descriptor,6);
    if(!w||!h||x+w>width||y+h>height||frames.length>=GIF_LIMITS.frames||(total+=w*h)>GIF_LIMITS.total)fail('GIF exceeds frame dimensions, 120 frames or 24 million stored frame pixels.');
    const palette=descriptor[8]&128?2<<(descriptor[8]&7):globalPalette;if(!palette)fail();
    if(descriptor[8]&128)read(palette*3);
    if(control?.transparent!==null&&control?.transparent!==undefined&&control.transparent>=palette)fail();
    const prefixEnd=p,min=byte(),encoded=subblocks(true),indices=decodeLzw(encoded,min,w*h,palette);
    let max=0;for(const index of indices)if(index>max)max=index;
    const safeMin=Math.max(2,Math.ceil(Math.log2(palette)),Math.ceil(Math.log2(max+1))),newData=packedData(encodeLzw(indices,safeMin),safeMin);
    parts.push(u.subarray(start,prefixEnd));
    if(newData.length<p-prefixEnd){
      parts.push(newData);optimizedFrames++;
    }else parts.push(u.subarray(prefixEnd,p));
    frames.push({x,y,width:w,height:h,interlaced:!!(descriptor[8]&64),delay:control?.delay??0,disposal:control?.disposal??0,transparent:control?.transparent??null});
    control=null;onProgress(frames.length);
  }
  if(!terminated||!frames.length)fail();
  const length=parts.reduce((sum,part)=>sum+part.length,0);let bytes=u;
  if(length<u.length){bytes=new Uint8Array(length);let at=0;for(const part of parts){bytes.set(part,at);at+=part.length;}}
  return {bytes,width,height,frames,loop,commentsRemoved,optimizedFrames,saved:u.length-bytes.length};
}

