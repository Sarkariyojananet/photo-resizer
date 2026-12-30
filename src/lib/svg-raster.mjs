import {safeOutputBase} from './resize-image.mjs';
export const SVG_LIMITS=Object.freeze({bytes:1024*1024,nodes:3000,depth:24,side:4096,pixels:8000000,number:1000000});
const NS='http://www.w3.org/2000/svg',XMLNS='http://www.w3.org/2000/xmlns/';
const invalid=(what)=>{throw Error(what);};
export function validateRasterDimensions(width,height){
 if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||width>SVG_LIMITS.side||height>SVG_LIMITS.side||width*height>SVG_LIMITS.pixels)invalid('Choose whole dimensions up to 4,096 px per side and 8 megapixels.');
 return {width,height};
}
export function svgRasterName(name,mime){const ext={'image/png':'png','image/jpeg':'jpg','image/webp':'webp'}[mime];if(!ext)invalid('Unsupported output format.');return safeOutputBase(name,100,'_')+'-converted.'+ext;}
export function preflightSvg(source){
 if(typeof source!=='string'||!source.trim()||new TextEncoder().encode(source).length>SVG_LIMITS.bytes)invalid('Choose a non-empty SVG no larger than 1 MB.');
 let text=source.replace(/^\uFEFF/,'').trim();
 // An ordinary XML declaration is permitted; all other declarations, PIs and non-predefined entity references are blocked.
 text=text.replace(/^<\?xml\s+version\s*=\s*["']1\.[01]["'](?:\s+encoding\s*=\s*["']UTF-8["'])?(?:\s+standalone\s*=\s*["'](?:yes|no)["'])?\s*\?>/i,'').trim();
 text=text.replace(/<!--[\s\S]*?-->/g,'');
 if(/<!--|-->/.test(text))invalid('Malformed SVG comment.');
 if(/<\?|<!\s*(?:DOCTYPE|ENTITY|\[CDATA\[)|<!|&(?!(?:amp|lt|gt|quot|apos);)/i.test(text))invalid('SVG declarations, processing instructions, CDATA and entity references are not supported.');
 const safeTags=new Set(['svg','g','path','rect','circle','ellipse','line','polyline','polygon','defs','linearGradient','radialGradient','stop','title','desc']);
 for(const match of text.matchAll(/<\s*([A-Za-z_][A-Za-z0-9_.:-]*)\b/g))if(!safeTags.has(match[1]))invalid('Unsupported SVG element: '+match[1]+'.');
 // Check executable or resource-bearing syntax inside markup tags, not plain text inside <title>/<desc>.
 const markupOnly=text.replace(/>[^<]*</g,'><');
 if(/\b(?:href|src|style|base|on[a-z]+)\s*=/i.test(markupOnly))invalid('SVG event handlers, style attributes and resource references are not supported.');
 if(/url\s*\((?!\s*#[A-Za-z_][A-Za-z0-9_.-]{0,99}\s*\))/i.test(markupOnly))invalid('External SVG paint references are not supported.');
 return text;
}
const numberPattern='[+-]?(?:\\d+(?:\\.\\d*)?|\\.\\d+)(?:[eE][+-]?\\d+)?';
const numberRe=new RegExp('^'+numberPattern+'$');
function finiteNumber(v){if(!numberRe.test(v))invalid('Invalid SVG number.');const n=Number(v);if(!Number.isFinite(n)||Math.abs(n)>SVG_LIMITS.number)invalid('SVG numeric value exceeds its safe limit.');return n;}
function lengthValue(v,{percent=false,nonnegative=false,positive=false}={}){const m=v.trim().match(new RegExp('^('+numberPattern+')(px|%)?$'));if(!m||m[2]==='%'&&!percent)invalid('Unsupported SVG length unit.');const n=finiteNumber(m[1]);if((nonnegative&&n<0)||(positive&&n<=0)||m[2]==='%'&&Math.abs(n)>10000)invalid('Invalid SVG length.');return n;}
function tokens(value,commands=false){
 if(value.length>120000)invalid('SVG geometry is too complex.');
 const re=new RegExp((commands?'[AaCcHhLlMmQqSsTtVvZz]|':'')+numberPattern+'|[\\s,]+','y');let pos=0,out=[];
 while(pos<value.length){re.lastIndex=pos;const m=re.exec(value);if(!m)invalid('Unsupported SVG geometry syntax.');pos=re.lastIndex;const t=m[0];if(/^[\s,]+$/.test(t))continue;if(commands&&/^[A-Za-z]$/.test(t))out.push(t);else{finiteNumber(t);out.push(t);}if(out.length>30000)invalid('SVG geometry is too complex.');}
 return out;
}
function nums(value){return tokens(value).map(finiteNumber);}
function pathData(v){
 const ts=tokens(v,true),arity={M:2,L:2,H:1,V:1,C:6,S:4,Q:4,T:2,A:7,Z:0};if(!ts.length||!/[Mm]/.test(ts[0]))invalid('SVG path must start with a move command.');
 let at=0;while(at<ts.length){const cmd=ts[at++].toUpperCase(),n=arity[cmd];if(n===undefined)invalid('Invalid SVG path command.');const start=at;while(at<ts.length&&!/^[A-Za-z]$/.test(ts[at]))at++;const count=at-start;if(n===0?count!==0:count===0||count%n!==0)invalid('Invalid SVG path coordinate count.');
  if(cmd==='A')for(let p=start;p<at;p+=7){if(Number(ts[p])<0||Number(ts[p+1])<0||!['0','1'].includes(ts[p+3])||!['0','1'].includes(ts[p+4]))invalid('Invalid SVG arc parameters.');}
 }
}
function transform(v){let at=0,n=0;const re=/\s*,?\s*(matrix|translate|scale|rotate|skewX|skewY)\s*\(([^()]*)\)\s*/y;while(at<v.length){re.lastIndex=at;const m=re.exec(v);if(!m)invalid('Unsupported SVG transform.');at=re.lastIndex;const count=nums(m[2]).length,allowed={matrix:[6],translate:[1,2],scale:[1,2],rotate:[1,3],skewX:[1],skewY:[1]}[m[1]];if(!allowed.includes(count)||++n>32)invalid('Invalid SVG transform.');}if(!n)invalid('Empty SVG transform.');}
function opacity(v){const n=lengthValue(v,{percent:true,nonnegative:true});if(n>(v.endsWith('%')?100:1))invalid('Opacity must be between zero and one or 0–100%.');}
const safeId=/^[A-Za-z_][A-Za-z0-9_.-]{0,99}$/;
function paint(v,refs,allowReference){
 if(/^#[0-9a-f]{3,4}$/i.test(v)||/^#[0-9a-f]{6}(?:[0-9a-f]{2})?$/i.test(v)||/^[A-Za-z]{1,30}$/.test(v))return;
 const url=v.match(/^url\(\s*#([A-Za-z_][A-Za-z0-9_.-]{0,99})\s*\)$/);if(url&&allowReference){refs.push(url[1]);return;}
 const fn=v.match(/^(rgb|rgba|hsl|hsla)\(([^()]*)\)$/i);if(fn&&/^[\d+\-.,%\s/eE]+$/.test(fn[2])){const values=fn[2].split(/[,\s/]+/).filter(Boolean);if(values.length===3||values.length===4){for(const q of values)lengthValue(q,{percent:true});return;}}
 invalid('SVG paint must be a plain color or a local gradient reference.');
}
const shapes=['g','path','rect','circle','ellipse','line','polyline','polygon'];
const presentation=['fill','stroke','fill-opacity','stroke-opacity','opacity','stroke-width','stroke-linecap','stroke-linejoin','stroke-miterlimit','stroke-dasharray','stroke-dashoffset','fill-rule','clip-rule','color','vector-effect','shape-rendering','transform','id'];
const attrs={
 svg:['width','height','viewBox','preserveAspectRatio','version',...presentation],
 g:presentation,path:['d',...presentation],rect:['x','y','width','height','rx','ry',...presentation],
 circle:['cx','cy','r',...presentation],ellipse:['cx','cy','rx','ry',...presentation],
 line:['x1','y1','x2','y2',...presentation],polyline:['points',...presentation],polygon:['points',...presentation],
 defs:['id'],linearGradient:['id','x1','y1','x2','y2','gradientUnits','gradientTransform','spreadMethod'],
 radialGradient:['id','cx','cy','r','fx','fy','fr','gradientUnits','gradientTransform','spreadMethod'],
 stop:['id','offset','stop-color','stop-opacity'],title:[],desc:[]
};
function checkAttr(name,value,tag,refs){
 const v=value.trim();if(v.length>120000)invalid('SVG attribute is too long.');
 if(name==='id'){if(!safeId.test(v))invalid('Unsupported SVG ID.');return v;}
 if(['fill','stroke','color','stop-color'].includes(name)){paint(v,refs,name==='fill'||name==='stroke');return v;}
 if(['opacity','fill-opacity','stroke-opacity','stop-opacity','offset'].includes(name)){opacity(v);return v;}
 if(name==='viewBox'){const n=nums(v);if(n.length!==4||n[2]<=0||n[3]<=0)invalid('SVG viewBox must have four numbers and positive dimensions.');return n.join(' ');}
 if(name==='d'){pathData(v);return v;}
 if(name==='points'){const n=nums(v);if(n.length<4||n.length%2)invalid('Invalid SVG points.');return n.join(' ');}
 if(name==='transform'||name==='gradientTransform'){transform(v);return v;}
 if(name==='stroke-dasharray'){if(v==='none')return v;const a=nums(v);if(!a.length||a.length>64||a.some(n=>n<0))invalid('Invalid SVG dash array.');return a.join(' ');}
 const enums={'preserveAspectRatio':/^(?:none|x(?:Min|Mid|Max)Y(?:Min|Mid|Max)(?:\s+(?:meet|slice))?)$/,'version':/^1\.[01]$|^2\.0$/,'stroke-linecap':/^(?:butt|round|square)$/,'stroke-linejoin':/^(?:miter|round|bevel)$/,'fill-rule':/^(?:nonzero|evenodd)$/,'clip-rule':/^(?:nonzero|evenodd)$/,'vector-effect':/^(?:none|non-scaling-stroke)$/,'shape-rendering':/^(?:auto|optimizeSpeed|crispEdges|geometricPrecision)$/,'gradientUnits':/^(?:userSpaceOnUse|objectBoundingBox)$/,'spreadMethod':/^(?:pad|reflect|repeat)$/};
 if(enums[name]){if(!enums[name].test(v))invalid('Unsupported SVG '+name+'.');return v;}
 lengthValue(v,{percent:tag!=='svg',nonnegative:['width','height','rx','ry','r','fr','stroke-width','stroke-miterlimit'].includes(name),positive:tag==='svg'&&(name==='width'||name==='height')});return v;
}
export function sourceSvgDimensions(width,height,viewBox){
 const vb=viewBox?nums(viewBox):null;if(vb&&(vb.length!==4||vb[2]<=0||vb[3]<=0))invalid('Invalid SVG viewBox.');
 let w=width==null?null:lengthValue(width,{positive:true}),h=height==null?null:lengthValue(height,{positive:true});
 if(w==null&&h==null&&vb){w=vb[2];h=vb[3];}else if(w==null&&h!=null&&vb)w=h*vb[2]/vb[3];else if(h==null&&w!=null&&vb)h=w*vb[3]/vb[2];
 if(w==null||h==null)invalid('SVG needs explicit pixel width and height, or a valid viewBox.');
 const result=validateRasterDimensions(Math.max(1,Math.round(w)),Math.max(1,Math.round(h)));return {...result,viewBox:vb?vb.join(' '):'0 0 '+w+' '+h};
}
// Browser DOMParser never supplies preview DOM: every supported node and attribute is rebuilt into a fresh document.
export function sanitizeSvg(source){
 const text=preflightSvg(source),parsed=new DOMParser().parseFromString(text,'image/svg+xml'),root=parsed.documentElement;
 if(parsed.querySelector('parsererror')||!root||root.localName!=='svg'||root.namespaceURI!==NS||root.prefix)invalid('Choose a valid SVG document in the SVG namespace.');
 const clean=document.implementation.createDocument(NS,'svg',null),out=clean.documentElement,ids=new Map(),refs=[];let nodes=0;
 function walk(from,to,parentTag,depth){
  if(++nodes>SVG_LIMITS.nodes||depth>SVG_LIMITS.depth)invalid('SVG is too complex to convert safely.');
  const tag=from.localName,allowed=attrs[tag];if(!allowed||from.namespaceURI!==NS||from.prefix)invalid('Unsupported SVG element: '+tag+'.');
  if(parentTag){
   const permitted=(parentTag==='svg'||parentTag==='g')?[...shapes,'title','desc',...(parentTag==='svg'?['defs']:[])]:parentTag==='defs'?['linearGradient','radialGradient']:['linearGradient','radialGradient'].includes(parentTag)?['stop']:[];
   if(!permitted.includes(tag))invalid('Unsupported SVG nesting: '+tag+'.');
  }
  for(const a of from.attributes){
   if(a.namespaceURI===XMLNS&&tag==='svg'&&a.name==='xmlns'&&a.value===NS)continue;
   if(a.namespaceURI||!allowed.includes(a.name))invalid('Unsupported SVG attribute: '+a.name+'.');
   const value=checkAttr(a.name,a.value,tag,refs);
   if(a.name==='id'){if(ids.has(value))invalid('Duplicate SVG ID.');ids.set(value,tag);}
   to.setAttribute(a.name,value);
  }
  for(const child of from.childNodes){
   if(child.nodeType===1){const next=clean.createElementNS(NS,child.localName);walk(child,next,tag,depth+1);to.appendChild(next);}
   else if(child.nodeType===3){if(['title','desc'].includes(tag))to.appendChild(clean.createTextNode(child.nodeValue||''));else if(child.nodeValue.trim())invalid('SVG text is unsupported; convert text to paths first.');}
   else if(child.nodeType!==8)invalid('Unsupported SVG node.');
  }
 }
 walk(root,out,null,1);
 for(const id of refs)if(!['linearGradient','radialGradient'].includes(ids.get(id)))invalid('SVG paint references must point to a defined local gradient.');
 const dims=sourceSvgDimensions(out.getAttribute('width'),out.getAttribute('height'),out.getAttribute('viewBox'));out.setAttribute('width',String(dims.width));out.setAttribute('height',String(dims.height));out.setAttribute('viewBox',dims.viewBox);
 return {svg:new XMLSerializer().serializeToString(clean),width:dims.width,height:dims.height};
}

