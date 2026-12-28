import { chromium } from 'playwright-core';
const b=await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist']});const p=await b.newPage({viewport:{width:1440,height:810}});p.on('pageerror',e=>console.log('PAGEERR',e.message));p.on('console',m=>console.log(m.type(),m.text().slice(0,200)));
await p.goto('http://localhost:5188/?hq=1&t=0');await p.waitForFunction(()=>window.__haus,null,{timeout:14000});
await p.evaluate(()=>['pointerdown','pointerup','click'].forEach(n=>addEventListener(n,e=>console.log(n,e.target.tagName,e.target.className,e.target.closest('[data-go]')?.dataset.go,e.defaultPrevented),true)));
await p.click('#explore');await p.waitForTimeout(1500);await p.click('[data-go=exhaust]');
for(let i=0;i<8;i++){await p.waitForTimeout(250);console.log(await p.evaluate(()=>JSON.stringify({T:__haus.T,y:scrollY,w:document.querySelector('#wipe').style.cssText,m:document.body.className,h:document.documentElement.className})))}
await b.close();
