// "What do you drive?": node tools/fitcheck.mjs <outDir> <WxH> <i,i,…> [mid]   picks makes by index and shoots each one
import { chromium } from 'playwright-core'; import sharp from 'sharp'; import fs from 'fs';
const [, , out, size, list, mid] = process.argv, [w, h] = size.split('x').map(Number); fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--hide-scrollbars'] }), c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: w < 700, isMobile: w < 700 }), p = await c.newPage(), logs = [];
p.on('console', (m) => /error|warn/.test(m.type()) && logs.push(m.text().slice(0, 600))); p.on('pageerror', (e) => logs.push('PAGEERR ' + e.message + (e.stack || '').slice(0, 400)));
await p.goto(`http://localhost:${process.env.PORT || 5188}/?t=7.3&hq=1`, { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window.__haus, null, { timeout: 14000 }); await p.waitForTimeout(900); const files = [];
for (const i of list.split(',').map(Number)) {
  const t0 = Date.now(); await p.evaluate((i) => document.querySelectorAll('.marques button')[i].click(), i); if (mid) { await p.waitForFunction(() => __haus.makes.next !== null, null, { timeout: 9000 }).catch(() => {}); await p.waitForTimeout(420); const f = `${out}/${w}_m${i}_mid.png`; await p.screenshot({ path: f }); files.push(f); }
  await p.waitForFunction(() => __haus.makes.cur === __haus.makes.want, null, { timeout: 12000 }).catch(() => console.log('no swap', i)); const ms = Date.now() - t0; await p.waitForTimeout(500); const f = `${out}/${w}_m${i}.png`; await p.screenshot({ path: f }); files.push(f);
  console.log(i, ms, 'ms', await p.evaluate(() => [__haus.makes.cur, document.querySelector('.car3d').textContent, __haus.R.info.render.triangles, __haus.R.info.render.calls].join(' | ')));
}
console.log([...new Set(logs)].slice(0, 6).join('\n') || 'console clean'); await b.close();
const cols = w < 700 ? 5 : 2, tw = w < 700 ? 300 : 780, th = Math.round(tw * h / w), n = files.length; await sharp({ create: { width: tw * Math.min(cols, n), height: th * Math.ceil(n / cols), channels: 3, background: '#f0f' } }).composite(await Promise.all(files.map(async (f, i) => ({ input: await sharp(f).resize(tw, th).toBuffer(), left: (i % cols) * tw, top: (i / cols | 0) * th })))).jpeg({ quality: 85 }).toFile(`${out}/fit_${w}.jpg`);
