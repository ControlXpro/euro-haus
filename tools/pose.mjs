// try camera poses: node tools/pose.mjs <outDir> <T> <rev 0|1> '<json [[pos,target,fov,sx,sy],…]>'
import { chromium } from 'playwright-core';import sharp from 'sharp';import fs from 'fs';
const [,,out,T,rev,js]=process.argv;const P=JSON.parse(js);fs.mkdirSync(out,{recursive:true});
const b=await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist','--hide-scrollbars']});const p=await b.newPage({viewport:{width:1440,height:810}});p.on('pageerror',e=>console.log('PAGEERR',e.message));
await p.goto('http://localhost:5188/?hq=1&still=1&t='+T);await p.waitForFunction(()=>window.__haus,null,{timeout:14000});await p.waitForTimeout(700);
if(+rev){await p.click('#valve');const r=await p.locator('#rev').boundingBox();await p.mouse.move(r.x+60,r.y+20);await p.mouse.down();await p.waitForTimeout(1300)}
const im=[];for(const [i,q] of P.entries()){await p.evaluate(q=>{const d=__haus.dir;d.sample=()=>{const o=d.pose;o.p=[...q[0]];o.t=[...q[1]];o.f=q[2];o.x=q[3];o.y=q[4]||0;return o}},q);await p.waitForTimeout(350);const f=`${out}/pose${i}.png`;await p.screenshot({path:f});im.push(await sharp(f).resize(960).toBuffer())}
await b.close();const c=2,h=540;await sharp({create:{width:960*c,height:h*Math.ceil(im.length/c),channels:3,background:'#000'}}).composite(im.map((input,i)=>({input,left:960*(i%c),top:h*(i/c|0)}))).jpeg({quality:88}).toFile(`${out}/poses.jpg`);
