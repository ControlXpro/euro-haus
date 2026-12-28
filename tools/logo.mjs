// Traces the company's own logo PNG into clean vectors: 3 light strokes + 8 letters.
import sharp from 'sharp';import potrace from 'potrace';import fs from 'fs';
const src=process.argv[2];const K=6;
const {data,info}=await sharp(src).ensureAlpha().raw().toBuffer({resolveWithObject:true});
const W=info.width,H=info.height;
const word=Buffer.alloc(W*H,255),line=Buffer.alloc(W*H,255);let samples=[];
for(let i=0;i<W*H;i++){const r=data[i*4],g=data[i*4+1],b=data[i*4+2],a=data[i*4+3];const y=i/W|0,x=i%W;
 const sat=Math.max(r,g,b)-Math.min(r,g,b);
 if(y<192){line[i]=255-a*(sat>40||a<255?1:0);if(a>200&&sat>80&&(x%80===10))samples.push([x,y,r,g,b])}
 else if(y<408)word[i]=255-a;}
const trace=(buf,opt)=>new Promise((res,rej)=>potrace.trace(buf,opt,(e,svg)=>e?rej(e):res(svg.match(/ d="([^"]+)"/)[1])));
const up=async(b,blur)=>{let s=sharp(b,{raw:{width:W,height:H,channels:1}}).resize(W*K,H*K,{kernel:'cubic'});if(blur)s=s.blur(blur);return s.png().toBuffer()};
// letters: close grunge speckle with a median before tracing
const med=await sharp(word,{raw:{width:W,height:H,channels:1}}).median(7).resize(W*K,H*K,{kernel:'cubic'}).blur(5).png().toBuffer();
const wd=await trace(med,{threshold:140,turdSize:9000,alphaMax:0.75,optTolerance:1.2});
const ld=await trace(await up(line,2),{threshold:140,turdSize:300,alphaMax:1.2,optTolerance:.6});
// split into closed subpaths, scale back to 500 space
const subs=d=>d.split(/(?=M)/).map(s=>s.trim()).filter(Boolean).map(s=>s.replace(/-?\d+(\.\d+)?/g,n=>+(n/K).toFixed(2)));
const bb=s=>{const n=(s.match(/-?\d+(\.\d+)?/g)||[]).map(Number);let a=[1e9,1e9,-1e9,-1e9];for(let i=0;i<n.length;i+=2){a[0]=Math.min(a[0],n[i]);a[1]=Math.min(a[1],n[i+1]);a[2]=Math.max(a[2],n[i]);a[3]=Math.max(a[3],n[i+1])}return a};
const ws=subs(wd).map(d=>({d,b:bb(d)})),ls=subs(ld).map(d=>({d,b:bb(d)}));
console.log('letters',ws.map(w=>w.b.map(x=>x|0).join(',')));console.log('lines',ls.map(w=>w.b.map(x=>x|0).join(',')));
console.log('grad',samples.filter((_,i)=>i%6==0).map(s=>s.join(',')).join(' | '));
fs.writeFileSync('src/logo.json',JSON.stringify({letters:ws,lines:ls}));
const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 60 500 350"><rect y="60" width="500" height="350" fill="#111"/><path fill-rule="evenodd" fill="#f2efe4" d="${ws.map(w=>w.d).join(' ')}"/><path fill="#f15a24" d="${ls.map(w=>w.d).join(' ')}"/></svg>`;
await sharp(Buffer.from(svg),{density:150}).png().toFile(process.argv[3]);
