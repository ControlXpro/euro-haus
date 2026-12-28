// Preview copy of the site for a shareable link.  node tools/share.mjs   → share/
// Same site, with the 3D models as JSON page data, a "preview" title, and a note that keeps it out of search engines.
import { build } from 'vite'; import fs from 'fs'; import path from 'path';
const OUT = 'share';
await build({ mode: 'share', logLevel: 'warn', build: { outDir: OUT, emptyOutDir: true } });
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
for (const f of walk(path.join(OUT, 'models')).filter((f) => f.endsWith('.glb'))) {
  fs.writeFileSync(f.replace(/\.glb$/, '.json'), JSON.stringify({ model: path.basename(f, '.glb'), format: 'glb', encoding: 'base64', data: fs.readFileSync(f).toString('base64') })); fs.rmSync(f);
}
const about = 'Design preview of a website for EURO HAUS, a European car parts and tuning shop in Bangkok. Scroll through a 3D film of an orange Lamborghini Aventador SVJ: body kit, wheels you can customise, brakes, an exhaust valve with real recorded sound, and a garage. Pick a make in "What do you drive?" and the 3D car changes. Dark and light scenes, orange accents.';
const edit = (f, fn) => { const p = path.join(OUT, f), a = fs.readFileSync(p, 'utf8'), b = fn(a); if (a === b) throw new Error('nothing changed in ' + f); fs.writeFileSync(p, b); }, robots = '<meta name="robots" content="noindex,nofollow">';
edit('index.html', (s) => s.replace(/<title>[^<]*<\/title>/, `<title>EURO HAUS site preview</title><meta name="claude:search" content='${about}'>${robots}`).replaceAll('models/car.glb', 'models/car.json'));
edit('credits.html', (s) => s.replace('</title>', '</title>' + robots));
const all = walk(OUT); console.log(all.length, 'files', (all.reduce((t, f) => t + fs.statSync(f).size, 0) / 1e6).toFixed(1), 'MB'); console.log(all.map((f) => path.relative(OUT, f).replaceAll('\\', '/')).filter((f) => /json|assets/.test(f)).join('\n'));
