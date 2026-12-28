// Copy of the site for GitHub Pages (the gh-pages branch).  node tools/pages.mjs <address of the page>   → pages/
// Same site, marked as a preview, hidden from search engines, with a full address for the picture chat apps show.
import { build } from 'vite'; import fs from 'fs'; import path from 'path';
const OUT = 'pages', URL_ = (process.argv[2] || '').replace(/\/?$/, '/'); if (!URL_.startsWith('https://')) throw new Error('give the https address of the page');
await build({ logLevel: 'warn', build: { outDir: OUT, emptyOutDir: true } });
const robots = '<meta name="robots" content="noindex,nofollow">', edit = (f, fn) => { const p = path.join(OUT, f), a = fs.readFileSync(p, 'utf8'), b = fn(a); if (a === b) throw new Error('nothing changed in ' + f); fs.writeFileSync(p, b); };
edit('index.html', (s) => s.replace(/<title>[^<]*<\/title>/, `<title>EURO HAUS site preview</title>${robots}`).replace('property="og:image" content="og.jpg"', `property="og:image" content="${URL_}og.jpg"><meta property="og:url" content="${URL_}"`));
edit('credits.html', (s) => s.replace('</title>', '</title>' + robots));
fs.writeFileSync(path.join(OUT, '.nojekyll'), '');
console.log('pages/ is ready for', URL_);
