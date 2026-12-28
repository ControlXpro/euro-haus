// Visits a published copy like a stranger would.  node tools/live.mjs <address> <outDir> <WxH> [touch]
import { chromium } from 'playwright-core'; import fs from 'fs';
const [, , url, out, size, touch] = process.argv, [w, h] = size.split('x').map(Number); fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio'] });
const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: !!touch, isMobile: !!touch }), p = await c.newPage(), bad = [];
p.on('console', (m) => { if (['error', 'warning'].includes(m.type())) bad.push(m.text().slice(0, 160)); }); p.on('pageerror', (e) => bad.push('ERR ' + e.message)); p.on('response', (r) => { if (r.status() >= 400) bad.push(r.status() + ' ' + r.url()); });
const t0 = Date.now(); await p.goto(url); await p.waitForFunction(() => window.__haus?.makes, null, { timeout: 30000 }); await p.waitForTimeout(2500); console.log(size, 'ready after about', Date.now() - t0 - 2500, 'ms ·', await p.title());
const shot = (n) => p.screenshot({ path: `${out}/${w}_${n}.png` }); await shot('1hero');
const go = async (id) => { await p.evaluate((i) => { const a = document.querySelector(`[data-go="${i}"]`); a.click(); }, id); await p.waitForTimeout(3500); };
await go('fit'); for (const m of ['Volkswagen', 'Tesla']) { await p.getByRole('button', { name: m, exact: true }).click(); await p.waitForFunction((m) => window.__haus.makes.cur === m, { Volkswagen: 'vw', Tesla: 'tesla' }[m], { timeout: 15000 }); await p.waitForTimeout(600); await shot('2' + m); console.log(size, m, 'shown'); }
const mp3 = p.waitForResponse((r) => r.url().includes('svj.mp3'), { timeout: 8000 }).then((r) => r.status(), () => 'already loaded'); await go('exhaust'); await shot('3exhaust'); console.log(size, 'exhaust recording', await mp3);
const r = await c.request.get(new URL('credits.html', url).href); console.log(size, 'credits', r.status()); console.log(size, bad.length ? bad : 'no errors'); await b.close();
