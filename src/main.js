import './style.css';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { loadCar } from './gl/load-car.js';
import gsap from 'gsap';
import Lenis from 'lenis';
import logo from './logo.json';
import { Post } from './gl/post.js';
import { Floor } from './gl/floor.js';
import { Car } from './gl/car.js';
import { Makes } from './gl/makes.js';
import { Exhaust } from './gl/exhaust.js';
import { Haus } from './gl/haus.js';
import { Tunnel, LogoMoment, Gallery, Sparks, environments } from './gl/worlds.js';
import { Director, S } from './gl/director.js';
import { Engine } from './ui/audio.js';
import { initUI } from './ui/ui.js';
import { BUILDS } from './data.js';
import { clamp, damp, ss, lerp } from './gl/util.js';

const $ = (q, r = document) => r.querySelector(q), $$ = (q, r = document) => [...r.querySelectorAll(q)];
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches; const touch = matchMedia('(hover: none)').matches; const qs = new URLSearchParams(location.search);
history.scrollRestoration = 'manual';

// ---- logo markup from the traced vectors
const grad = (id, a, b) => `<defs><linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${a}" x2="${b}" y1="0" y2="0"><stop offset="0" stop-color="#f7941e"/><stop offset=".45" stop-color="#f15a24"/><stop offset=".8" stop-color="#ed1c24"/></linearGradient></defs>`;
const LN = logo.wideLines.map((w) => w.d).join(' ');
$('.brand svg').innerHTML = `${grad('lg1', 138, 888)}<path class="lt" fill-rule="evenodd" d="${logo.wide.map((w) => w.d).join(' ')}"/><path fill="url(#lg1)" d="${LN}"/>`;
$('.ld-logo').innerHTML = `${grad('lg2', 138, 888)}<clipPath id="ldc"><rect id="ldr" x="120" y="0" width="0" height="300"/></clipPath><path fill="#2a2631" d="${LN}"/><path clip-path="url(#ldc)" fill="url(#lg2)" d="${LN}"/>`;
const setLoad = (p) => { $('#ldn').textContent = Math.round(p * 100); $('#ldr').setAttribute('width', 790 * p); };

// ---- live, time-driven values. Everything else derives from scroll.
const live = { intro: 0, shutter: 0, lights: 0, flick: 1, sign: 0, neon: 1, head: 0, rain: 1, boost: 0, rev: 0, open: false, drag: 0, fit: 0, tall: 1.14 };
const mouse = { x: 0, y: 0 };
const engine = new Engine();
const lenis = new Lenis({ lerp: reduced ? 1 : .085, wheelMultiplier: .9, smoothWheel: !reduced });

let makes, driving = 'svj', R, scene, cam, post, floor, car, exhaust, haus, tunnel, mark, gallery, sparks, envs, dir, ok = true; const DPR = Math.min(devicePixelRatio || 1, 2); let dpr = DPR, low = touch || innerWidth < 800;

function glInit() {
  R = new THREE.WebGLRenderer({ canvas: $('#gl'), antialias: false, powerPreference: 'high-performance', stencil: false }); R.setClearColor('#0b0a0e', 1); R.toneMapping = THREE.NoToneMapping; R.outputColorSpace = THREE.LinearSRGBColorSpace; R.info.autoReset = false;
  const gpu = R.getContext(); const ext = gpu.getExtension('WEBGL_debug_renderer_info'); const name = ext ? gpu.getParameter(ext.UNMASKED_RENDERER_WEBGL) : ''; if (/SwiftShader|Basic Render|llvmpipe/i.test(name)) low = true; if (qs.has('hq')) low = false;
  dpr = low ? Math.min(DPR, 1.25) : Math.min(DPR, 1.6);
  scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(35, 1, .08, 90); cam.layers.enable(1); post = new Post(R, { hq: !low, samples: low ? 2 : 4 }); floor = new Floor(low ? .4 : .55); scene.add(floor); dir = new Director(cam);
  scene.fog = new THREE.FogExp2('#0b0a0e', .03); scene.background = new THREE.Color('#0b0a0e');
}
function resize() { const w = innerWidth, h = innerHeight; R.setPixelRatio(dpr); R.setSize(w, h, false); const a = Math.round(w * dpr), b = Math.round(h * dpr); post.setSize(a, b); floor.setSize(a, b); }

async function load() {
  const man = new THREE.LoadingManager(); let shown = 0, target = .06; const tick = setInterval(() => { shown += (target - shown) * .14; setLoad(shown); }, 30);
  const gl = new GLTFLoader(man); gl.setMeshoptDecoder(MeshoptDecoder);
  const gltf = await loadCar(gl, 'car', (e) => { if (e.total) target = .06 + .6 * e.loaded / e.total; else target = Math.min(.6, target + .02); });
  target = .7; await document.fonts.ready; await new Promise((r) => setTimeout(r, 30));
  const ml = new GLTFLoader(); ml.setMeshoptDecoder(MeshoptDecoder); makes = new Makes({ loader: ml, R, scene, cam, low, reduced, onState: (b, f) => ui?.carState(b, f) }); scene.add(makes.g); envs = environments(R); car = new Car(gltf); scene.add(car.root); exhaust = new Exhaust(); car.root.add(exhaust.g); target = .8; await new Promise((r) => setTimeout(r, 16));
  haus = new Haus({ low }); scene.add(haus.g); tunnel = new Tunnel({ low }); scene.add(tunnel.g); mark = new LogoMoment(); scene.add(mark.g); gallery = new Gallery(BUILDS, new THREE.TextureLoader()); scene.add(gallery.g); sparks = new Sparks(low ? 90 : 220); scene.add(sparks.o); target = .9; await new Promise((r) => setTimeout(r, 16));
  // compile every world up front so no scene cut ever hitches
  resize(); for (const t of [9.3, 1.4, 3.5, 4.5, 5.4, 6.7, 7.5, 8.4, 0]) { frame(1 / 60, t, true); await new Promise((r) => setTimeout(r, 4)); }
  target = 1; await new Promise((r) => setTimeout(r, 420)); clearInterval(tick); setLoad(1); await new Promise((r) => setTimeout(r, 180));
}

// ---- film position
let wheelSpec = null; let secs = []; const measure = () => { secs = $$('main>section').map((el) => ({ el, id: el.id, top: el.offsetTop, h: el.offsetHeight })); };
const filmT = (y) => { let i = 0; while (i < secs.length - 1 && y >= secs[i + 1].top) i++; const s = secs[i], last = i === secs.length - 1; return i + clamp((y - s.top) / (last ? Math.max(1, s.h - innerHeight) : s.h), 0, last ? 1 : .9999); };
const yOf = (T) => { const i = Math.min(secs.length - 1, Math.floor(T)), s = secs[i]; return s.top + (T - i) * (i === secs.length - 1 ? s.h - innerHeight : s.h); };

const BG = { haus: ['#0b0a0e', .030], tunnel: ['#060509', .018], studio: ['#dcd7c7', .0], gallery: ['#08070b', .03] };
const lin = Object.fromEntries(Object.entries(BG).map(([k, [c]]) => [k, new THREE.Color(c)])); lin.studio.multiplyScalar(1.45);
let last = '', T = 0, vel = 0, tl = 0;
function frame(dt, t, warm) {
  tl += dt; const a = innerWidth / innerHeight; const s = dir.state(t, live); dir.update(t, dt, live, mouse, a, reduced); const w = dir.world, u = floor.u;
  if (w !== last) { post.cut = true; last = w; scene.environment = w === 'haus' ? envs.haus : w === 'studio' ? envs.studio : envs.tunnel; scene.background.copy(lin[w]); scene.fog.color.copy(lin[w]); scene.fog.density = BG[w][1]; u.uFog.value.copy(lin[w]); u.uFogD.value = w === 'studio' ? .05 : BG[w][1] * 1.15; u.uHaus.value = w === 'haus' ? 1 : 0; u.uTunnel.value = w === 'tunnel' ? 1 : 0; u.uStudio.value = w === 'studio' ? 1 : 0; u.uBase.value.set(w === 'studio' ? '#d6d1c0' : w === 'haus' ? '#1b1922' : '#0e0d12').multiplyScalar(w === 'studio' ? 1.45 : 1); u.uWet.value = w === 'gallery' ? .8 : 1; }
  haus.g.visible = w === 'haus'; tunnel.g.visible = w === 'tunnel'; gallery.g.visible = w === 'gallery'; car.root.visible = w !== 'gallery' && !(w === 'studio' && s.ghost > 2.65 && t < 6.965); floor.visible = !(w === 'studio' && s.markLift > .5 && t < 6.965);
  { const on = w === 'studio' && t >= 6.965, q = makes.update(dt, on); live.tall = makes.tall; car.U.uFlip.value = 1; if (on) { s.ghostI = 0; if (q) { s.ghost = q[0]; car.U.uFlip.value = q[1]; } else car.root.visible = false; } }
  car.update(s, dt); exhaust.update(dt, { open: live.open, rev: live.rev, show: s.exh, y: 0, dive: s.dive }); if (w === 'haus') haus.update(dt, s);
  if (w === 'tunnel') { tunnel.update(dt, s.speed, live.boost); scene.environmentRotation.set(tunnel.d * .16, 0, 0); u.uTravel.value = -tunnel.d; } else { scene.environmentRotation.set(0, 0, 0); u.uTravel.value = 0; }
  scene.environmentIntensity = w === 'haus' ? lerp(.05, .92, s.lights) * s.flick * (t > 3 && t < 4 ? lerp(1, .36, s.hot) : 1) * (1 + .45 * s.explode) : w === 'tunnel' ? .9 : 1.0;
  if (w === 'studio') mark.update({ reveal: s.reveal * (t < 6.965 ? 1 : 0), letters: s.letters, lift: s.markLift }); mark.g.visible = w === 'studio' && t < 6.965 && s.reveal > .001;
  if (w === 'gallery') gallery.update(dt, s.gal, live.drag);
  sparks.update(dt, w === 'haus' && s.hot > .35 ? 170 * s.hot : 0, SP, SD); if (w !== 'haus') sparks.o.visible = false;
  u.uTime.value = tl; u.uRefl.value = w === 'studio' ? .16 : w === 'gallery' ? 1.15 : 1; u.uShadow.value = car.root.visible || makes.g.visible ? 1 - clamp(s.lift * .62) : 0; if (w === 'studio' && t < 6.965) u.uShadow.value *= 1 - ss(6.36, 6.5, t); u.uHead.value = w === 'haus' ? s.head * (t < 1 ? 1 : .35) : w === 'tunnel' ? .8 : 0; u.uDoor.value = s.shutter * s.lights;
  if (floor.visible) floor.reflect(R, scene, cam);
  const p = post.u; const sp = w === 'tunnel' ? clamp(s.speed / 70) : s.dive * .7; p.uTime.value = tl; p.uCam.value = reduced ? 0 : .8; p.uRad.value = reduced ? 0 : sp * .085 + s.flash * .28 + live.rev * (s.exh ? .018 : 0); p.uCA.value = w === 'studio' ? .0015 : .004 + sp * .008 + live.rev * s.exh * .006; p.uBloom.value = w === 'studio' ? .06 : .40 + live.boost * .12; p.uExp.value = w === 'studio' ? .92 : 1.08; p.uVig.value = w === 'studio' ? .12 : .55; p.uSoft.value = w === 'studio' ? 0 : w === 'gallery' ? .3 : .75; p.uGrain.value = w === 'studio' ? .025 : .055; p.uLight.value = w === 'studio' ? 1 : 0;
  p.uFlash.value = clamp(s.flash * (s.flashC ? 1 : 1)); p.uFlashCol.value.setRGB(...(s.flashC ? [.955, .94, .885] : [.03, .028, .038]));
  R.info.reset(); post.render(scene, cam, dt, dir.focus); return s;
}
const SP = new THREE.Vector3(.95, .50, 1.12), SD = new THREE.Vector3(.25, .55, -.8).normalize();

// ---- frame-rate governor
let acc = 0, cnt = 0, calm = 0, rest = 0, cut = null;
function govern(dt) {
  acc += dt; cnt++; if (acc < 1) return; const fps = cnt / acc; acc = cnt = 0; if (rest > 0) { rest--; return; }
  const max = low ? Math.min(DPR, 1.25) : Math.min(DPR, 1.6);
  // if fewer pixels bought no speed, the GPU isn't the limit: give the sharpness back
  if (cut) { const c = cut; cut = null; if (fps < c.fps * 1.1) { dpr = c.dpr; rest = 12; resize(); return; } }
  if (fps < 44 && dpr > .67) { cut = { fps, dpr }; dpr = Math.max(.66, dpr * .84); calm = 0; resize(); }
  else if (fps > 57 && dpr < max - .02 && ++calm > 6) { dpr = Math.min(max, dpr * 1.08); calm = 0; resize(); }
}

let prev = performance.now(), running = false, ui;
function loop(now) {
  requestAnimationFrame(loop); lenis.raf(now); if (!running) return; const dt = Math.min(.06, (now - prev) / 1000 || .016); prev = now; const y = lenis.scroll ?? scrollY; const nt = filmT(y); T = nt;
  live.boost = damp(live.boost, ui.hold.boost ? 1 : 0, ui.hold.boost ? 2.2 : 1.6, dt); live.rev = damp(live.rev, ui.hold.rev ? 1 : 0, ui.hold.rev ? 3.2 : 2.2, dt); live.fit = damp(live.fit, ui.fit && T > 2.04 && T < 2.86 ? 1 : 0, 3.2, dt); if (!ui.dragging) ui.yaw = damp(ui.yaw, 0, .7, dt); car.yaw = ui.yaw + (reduced ? 0 : Math.sin(tl * .55) * .20 * (1 - live.fit)); if (T < 8 || T > 9) live.drag = damp(live.drag, 0, 5, dt);
  const lev = ui.sound ? (T > 4 && T < 5 ? .55 + live.rev * .45 : T >= 5 && T < 5.96 ? .5 + live.boost * .5 : 0) : 0; engine.open = T >= 5 ? true : live.open; engine.space = T >= 5 ? 1 : 0; if (T > 3.2 && T < 6 && !engine.file) engine.preload().catch(() => {}); engine.update(dt, lev, T >= 5 ? .22 + live.boost * .75 : live.rev);
  const s = frame(dt, T); vel = damp(vel, Math.abs(lenis.velocity || 0), 6, dt); ui.tick(T, dt, s, { vel, cam, car, gallery, engine }); if (!qs.has('still')) govern(dt);
}

const go = (id) => { const i = S[id] ?? 0; const at = { hero: 0, body: 1.3, wheels: 2.36, brakes: 3.36, exhaust: 4.36, drive: 5.2, mark: 6.2, fit: 7.16, builds: 8.08, visit: 9.7 }[id] ?? i; return ui.wipe(() => { live.drag = 0; lenis.scrollTo(yOf(at), { immediate: true, force: true }); post && (post.cut = true); }); };

function intro() {
  const t = gsap.timeline({ onComplete: () => { document.body.classList.remove('pre'); } }); const st = { v: 0 };
  if (reduced || qs.has('still')) { Object.assign(live, { intro: 1, shutter: 1, lights: 1, sign: 1, head: 1, rain: 0 }); document.body.classList.remove('pre'); ui.reveal(); return; }
  t.to(live, { sign: 1, duration: .05 }, .25).to(live, { keyframes: { neon: [0, 1, .15, .9, .3, 1, .8, 1] }, duration: 1.0, ease: 'none' }, .25)
    .to(live, { shutter: 1, duration: 2.7, ease: 'power2.inOut' }, 1.05).to(live, { lights: 1, duration: 1.3, ease: 'power1.in' }, 1.35).to(live, { keyframes: { flick: [1, .3, 1, .55, 1, .85, 1] }, duration: .9, ease: 'none' }, 1.7)
    .to(live, { intro: 1, duration: 3.6, ease: 'power3.inOut' }, 1.5).to(live, { head: 1, duration: .5, ease: 'power4.out' }, 3.5).to(live, { rain: 0, duration: 1 }, 3.6).add(() => { document.body.classList.remove('pre'); ui.reveal(); }, 3.75);
  const hurry = () => { if (lenis.scroll > 30) { t.timeScale(4); lenis.off?.('scroll', hurry); } }; lenis.on('scroll', hurry);
}

(async () => {
  measure(); document.body.classList.add('pre'); ui = initUI({ lenis, live, engine, mouse, go: (id) => go(id), yOf: (t) => yOf(t), paint: (h) => car?.paintTo(h), drive: (m) => { driving = m; makes?.pick(m); }, wheels: (w) => { wheelSpec = { ...w }; car?.setWheels(w); }, reduced, touch, T: () => T });
  try { glInit(); await load(); } catch (e) { ok = false; console.error(e); document.body.classList.add('nogl'); document.documentElement.style.setProperty('--fallback', '1'); const bg = { hero: 'haus', body: 'carbon', wheels: 'evoque', brakes: 'brembo', exhaust: 'ferrari488b', fit: 'm4', visit: 'haus' }; let shown = ''; document.body.classList.remove('loading', 'pre'); ui.reveal(); requestAnimationFrame(function f(n) { requestAnimationFrame(f); lenis.raf(n); const t = filmT(scrollY); ui.tick(t, .016, null, { vel: 0 }); const id = document.body.dataset.sec, src = id === 'builds' ? BUILDS[ui.act].img : `img/${bg[id] || 'haus'}.webp`; if (src !== shown) { shown = src; $('#gl').style.backgroundImage = `url(${src})`; } }); return; }
  addEventListener('resize', () => { measure(); resize(); post.cut = true; }); document.fonts.ready.then(measure);
  document.body.classList.remove('loading'); const at = qs.get('t'); if (at !== null) { live.shutter = live.lights = live.intro = live.sign = live.head = 1; live.rain = 0; document.body.classList.remove('pre'); ui.reveal(); lenis.scrollTo(yOf(+at), { immediate: true, force: true }); } else { scrollTo(0, 0); lenis.scrollTo(0, { immediate: true }); intro(); }
  if (wheelSpec) car.setWheels(wheelSpec); if (driving !== 'svj') makes.pick(driving); car.U.uColA.value.set('#83878d'); car.U.uColB.value.set('#83878d'); car.U.uPaintZ.value = -10; running = true; prev = performance.now(); if (location.hash && S[location.hash.slice(1)]) setTimeout(() => go(location.hash.slice(1)), 60);
  window.__haus = { live, car, makes, engine, haus, dir, post, floor, R, scene, cam, jump: (t) => lenis.scrollTo(yOf(t), { immediate: true, force: true }), get T() { return T; }, get dpr() { return dpr; }, low };
})();
requestAnimationFrame(loop);
