// node tools/shoot.mjs <outDir> <WxH> <T,T,...> [query]
import { chromium } from 'playwright-core';import sharp from 'sharp';import fs from 'fs';
const [,, out, size, list, query='hq=1'] = process.argv;const [w,h]=size.split('x').map(Number);const Ts=list.split(',').map(Number);
fs.mkdirSync(out,{recursive:true});
const b=await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist','--enable-unsafe-swiftshader','--hide-scrollbars']});
const c=await b.newContext({viewport:{width:w,height:h},deviceScaleFactor:1,hasTouch:w<700,isMobile:w<700});const p=await c.newPage();const logs=[];
p.on('console',m=>{if(/error|warn/.test(m.type()))logs.push(m.type()+': '+m.text().slice(0,900))});p.on('pageerror',e=>logs.push('PAGEERR '+e.message+'\n'+(e.stack||'').slice(0,500)));
const t0=Date.now();await p.goto(`http://localhost:${process.env.PORT||5188}/?t=${Ts[0]}&${query}`,{waitUntil:'domcontentloaded'});
try{await p.waitForFunction(()=>window.__haus,null,{timeout:14000});}catch(e){console.log('no __haus');}
console.log('load ms',Date.now()-t0);
const gpu=await p.evaluate(()=>{const g=document.querySelector('#gl').getContext('webgl2');if(!g)return'none';const e=g.getExtension('WEBGL_debug_renderer_info');return g.getParameter(e.UNMASKED_RENDERER_WEBGL)});console.log(gpu);
const files=[];for(const T of Ts){await p.evaluate(t=>window.__haus?.jump(t),T);await p.waitForTimeout(process.env.W?+process.env.W:1500);const f=`${out}/${w}_${T.toFixed(2)}.png`;await p.screenshot({path:f});files.push(f);}
const info=await p.evaluate(()=>window.__haus?({dpr:__haus.dpr,calls:__haus.R.info.render.calls,tris:__haus.R.info.render.triangles,T:__haus.T}):null);console.log(JSON.stringify(info));console.log([...new Set(logs)].slice(0,8).join('\n')||'console clean');await b.close();
const cols=w<700?5:2;const tw=w<700?300:780,th=Math.round(tw*h/w);const n=files.length;await sharp({create:{width:tw*Math.min(cols,n),height:th*Math.ceil(n/cols),channels:3,background:'#f0f'}}).composite(await Promise.all(files.map(async(f,i)=>({input:await sharp(f).resize(tw,th).toBuffer(),left:(i%cols)*tw,top:(i/cols|0)*th})))).jpeg({quality:84}).toFile(`${out}/sheet_${w}.jpg`);
