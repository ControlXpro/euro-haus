# EURO HAUS website

Scroll-driven 3D site. Vite, three.js, GSAP, Lenis. No framework, no backend.

**Live preview:** https://controlxpro.github.io/euro-haus/

A design preview. Car names and badges belong to their makers. The 3D cars and the exhaust recording are other people's work under Creative Commons; [the credits page](https://controlxpro.github.io/euro-haus/credits.html) names them.

- `npm install` first, once
- `npm run dev` runs it at http://localhost:5188
- `npm run build` writes the finished site to `dist/`. Upload that folder to any web host.
- `npm run preview` serves `dist/` at http://localhost:4173
- `node tools/pages.mjs https://controlxpro.github.io/euro-haus` writes the live preview to `pages/`; its contents go on the `gh-pages` branch
- `node tools/share.mjs` writes a preview copy to `share/` for the claude.ai link: same site, models packed as JSON, hidden from search engines

`dist/index.html` needs a web server. It will not run by double-clicking, because browsers block 3D models on `file://`.

## Where to change things
- Phone, LINE, marques, paint colours, builds: `src/data.js`
- Headlines and copy: `index.html`
- Camera path: `src/gl/director.js` (`KW` for desktop, `KP` for portrait phones)

## Before going live
- Change `og:image` in `index.html` to a full `https://…/og.jpg` address, or link previews will have no picture.
- Keep the footer link to `credits.html`. The licences of the 3D cars and the exhaust recording require it. Update that page if you swap a car.

## Wheel builder

Every option (shapes, finishes, sizes, caliper colours, tyres, stance) is a list called `WHEELS` in `src/data.js`; `WHEEL_START` picks what shows first. The 3D shapes are drawn in `src/gl/wheels.js`. They are design previews, not EH Forged's real catalogue.

## The cars

- `public/models/car.glb` is the Aventador SVJ used through the whole film. `node tools/svj.mjs` builds it from `assets-src/svj.glb`. `assets-src/` (large originals) is not in the repository.
- `public/models/makes/` holds one car per make for "What do you drive?". Each file loads only when that make is picked.
- The list is `MARQUES` in `src/data.js`. Makes without a model yet use `{ cover: … }`, a car under an EURO HAUS cover, sized for that make. To show a real car, put `<name>.glb` in `public/models/makes/` and write `'<name>', 'Model name'` instead. `tools/makes.mjs` shrinks and lines up downloaded files.

## The exhaust sound

`public/audio/svj.mp3` is cut from a recording of a real SVJ by `tools/sound.py`. `src/ui/audio.js` plays it: idle loop, the recorded pull at any rpm, recorded lift-offs and crackles. The closed valve is the same recording, muffled.
