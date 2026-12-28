import gsap from 'gsap';
import * as THREE from 'three';
import { MARQUES, PAINTS, BUILDS, CONTACT, WHEELS, WHEEL_START } from '../data.js';
import { shapeIcon } from '../gl/wheels.js';
import { clamp, damp, ss } from '../gl/util.js';
const $ = (q, r = document) => r.querySelector(q), $$ = (q, r = document) => [...r.querySelectorAll(q)];

/** wraps words and characters for the 3D flip while keeping the accessible name intact */
function split(el) {
  const label = el.textContent.replace(/\s+/g, ' ').trim(); const out = []; const walk = (n) => { if (n.nodeType === 3) { const f = document.createDocumentFragment(); n.textContent.split(/(\s+)/).forEach((w) => { if (!w.trim()) { if (w) f.append(' '); return; } const s = document.createElement('span'); s.className = 'wd'; [...w].forEach((c) => { const k = document.createElement('span'); k.className = 'ch'; k.textContent = c; s.append(k); out.push(k); }); f.append(s); }); n.replaceWith(f); } else [...n.childNodes].forEach(walk); };
  const wrap = document.createElement('span'); wrap.setAttribute('aria-hidden', 'true'); wrap.append(...el.childNodes); const sr = document.createElement('span'); sr.textContent = label; sr.style.cssText = 'position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)'; el.replaceChildren(sr, wrap); [...wrap.childNodes].forEach(walk); return out;
}

export function initUI({ lenis, live, engine, mouse, go, yOf, paint, wheels, drive, reduced, touch, T }) {
  const body = document.body; const api = { hold: { rev: false, boost: false }, sound: false, act: 0 }; let muted = false;

  let ready = false; api.reveal = () => { ready = true; };
  const WIN = { hero: [-1, .56], body: [1.10, 1.74], wheels: [2.08, 2.80], brakes: [3.12, 3.72], exhaust: [4.14, 4.78], drive: [5.03, 5.80], mark: [6.10, 6.52], fit: [7.02, 7.80], builds: [8.0, 8.95], visit: [9.42, 11] };

  // copy leaves just after its stage un-pins, whatever the screen height
  const END = {}; const ends = () => { Object.keys(WIN).forEach((k, i) => { END[k] = i > 8 ? 99 : i + 1 - innerHeight / $('#' + k).offsetHeight + .035; }); }; ends(); addEventListener('resize', ends);

  // ---- menu
  const ex = $('#explore'), menu = $('#menu'); const setMenu = (v) => { body.classList.toggle('menu-open', v); ex.setAttribute('aria-expanded', v); menu.setAttribute('aria-hidden', !v); menu.inert = !v; $('#exT').textContent = v ? 'Close' : 'Explore'; v ? lenis.stop() : lenis.start(); if (v && !reduced) gsap.fromTo('.t', { opacity: 0, rotationX: -38, y: 90, z: -260 }, { opacity: 1, rotationX: 0, y: 0, z: 0, duration: 1, ease: 'expo.out', stagger: .045, clearProps: 'all' }); };
  ex.onclick = () => setMenu(!body.classList.contains('menu-open')); addEventListener('keydown', (e) => { if (e.key === 'Escape' && body.classList.contains('menu-open')) { setMenu(false); ex.focus(); } });
  $$('[data-go]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); go(a.dataset.go).then(() => {}); }));
  $$('.t').forEach((t) => { t.addEventListener('pointermove', (e) => { if (touch || reduced) return; const r = t.getBoundingClientRect(); t.style.setProperty('--ry', ((e.clientX - r.left) / r.width - .5) * 9 + 'deg'); t.style.setProperty('--rx', -((e.clientY - r.top) / r.height - .5) * 9 + 'deg'); }); t.addEventListener('pointerleave', () => { t.style.setProperty('--rx', '0deg'); t.style.setProperty('--ry', '0deg'); }); });

  // ---- shutter wipe used for long jumps
  api.wipe = (fn) => new Promise((res) => { const w = $('#wipe'); const fin = () => { if (body.classList.contains('menu-open')) setMenu(false); fn(); }; /* Lenis is stopped while the menu is open, so release it before jumping */ if (reduced) { fin(); return res(); } gsap.killTweensOf(w); gsap.timeline({ onComplete: res }).fromTo(w, { yPercent: 0, y: '-104%', visibility: 'visible' }, { y: '0%', duration: .62, ease: 'power3.in' }).add(fin).to(w, { y: '1.2%', duration: .07, yoyo: true, repeat: 1 }).to(w, { y: '-104%', duration: .85, ease: 'power3.inOut' }, '+=.12').set(w, { visibility: 'hidden' }); });

  // ---- sound + holds
  const sb = $('#sound'); const setSound = (v) => { api.sound = v; engine.on = v; if (v) engine.start(); sb.setAttribute('aria-pressed', v); $('#soundT').textContent = v ? 'Sound on' : 'Sound off'; }; sb.onclick = () => { setSound(!api.sound); muted = !api.sound; };
  const hold = (id, key) => { const b = $(id); const on = (e) => { if (e.type === 'keydown') { if ((e.key !== ' ' && e.key !== 'Enter') || e.repeat) return; e.preventDefault(); } if (!muted && !api.sound) setSound(true); else if (api.sound) engine.start(); api.hold[key] = true; }; const off = () => { if (!api.hold[key]) return; api.hold[key] = false; if (api.sound) engine.lift(); if (key === 'rev' && live.open && api.sound) for (let i = 0; i < 5; i++) setTimeout(() => engine.pop(), 130 + i * 105 + Math.random() * 90); }; b.addEventListener('pointerdown', (e) => { b.setPointerCapture?.(e.pointerId); on(e); }); b.addEventListener('keydown', on); ['pointerup', 'pointercancel', 'lostpointercapture', 'keyup', 'blur'].forEach((n) => b.addEventListener(n, off)); b.addEventListener('contextmenu', (e) => e.preventDefault()); return b; };
  const revB = hold('#rev', 'rev'), boB = hold('#boost', 'boost');
  const va = $('#valve'); va.onclick = () => { if (!muted && !api.sound) setSound(true); live.open = !live.open; va.setAttribute('aria-checked', live.open); $('.sw-l', va).textContent = live.open ? 'Valve open' : 'Valve closed'; };
  const tk = $('#ticks'); for (let i = 0; i <= 18; i++) { const a = Math.PI * (1 - i / 18), r0 = i % 2 ? 86 : 83, r1 = 92; tk.insertAdjacentHTML('beforeend', `<line class="${i >= 15 ? 'r' : ''}" x1="${100 + Math.cos(a) * r0}" y1="${104 - Math.sin(a) * r0}" x2="${100 + Math.cos(a) * r1}" y2="${104 - Math.sin(a) * r1}"/>`); }

  // ---- paint
  let cur = -1; const pw = $('#paints'), setPaint = (i) => { if (i === cur) return; cur = i; paint(PAINTS[i][1]); $('#paintN').textContent = PAINTS[i][0]; $$('button', pw).forEach((b, k) => { b.setAttribute('aria-checked', k === i); b.tabIndex = k === i ? 0 : -1; }); };
  PAINTS.forEach(([n, c], i) => { const b = document.createElement('button'); b.setAttribute('role', 'radio'); b.setAttribute('aria-label', n); b.setAttribute('aria-checked', i === 0); b.tabIndex = i ? -1 : 0; b.style.setProperty('--c', c); b.onclick = () => setPaint(i); b.onkeydown = (e) => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (d) { e.preventDefault(); const k = (i + d + PAINTS.length) % PAINTS.length; setPaint(k); pw.children[k].focus(); } }; pw.append(b); });

  // ---- wheel builder
  const TABS = [['Design', [['shape', 'Shape', 'ico'], ['centre', 'Centre', 'txt']]], ['Finish', [['face', 'Face', 'sw'], ['lip', 'Lip', 'sw']]], ['Size', [['size', 'Diameter', 'txt'], ['profile', 'Profile', 'txt']]], ['Brakes', [['caliper', 'Caliper colour', 'sw']]], ['Tyre', [['tyre', 'Sidewall', 'txt']]], ['Stance', [['height', 'Ride height', 'txt'], ['track', 'Track', 'txt']]]];
  const spec = { ...WHEEL_START }, cfg = $('#cfg'), ct0 = $('.cfg-tabs', cfg), cb = $('.cfg-body', cfg), carB = $('#cfgCar'), sets = {}; api.fit = false; const low = (x) => /^(Haus|SVJ)/.test(x) ? x : x[0].toLowerCase() + x.slice(1), nm = (k) => WHEELS[k][spec[k]][0];
  const seeCar = (v) => { api.fit = v; carB.setAttribute('aria-pressed', v); carB.textContent = v ? 'View the wheel' : 'View on the car'; }; carB.onclick = () => seeCar(!api.fit);
  const words = () => `${nm('size')} ${low(nm('shape'))}, ${low(nm('face'))} face, ${nm('lip') === 'Same as face' ? 'matching lip' : low(nm('lip')) + ' lip'}, ${WHEELS.shape[spec.shape][1] === 'stock' ? '' : `${low(nm('profile'))}, ${low(nm('centre'))}, `}${low(nm('caliper'))} calipers, ${low(nm('tyre'))}, ${nm('height') === 'Factory' ? 'factory height' : low(nm('height'))}, ${low(nm('track'))} track`;
  const sync = () => { for (const k in sets) { sets[k].b.forEach((b, i) => { b.setAttribute('aria-checked', i === spec[k]); b.tabIndex = i === spec[k] ? 0 : -1; }); sets[k].n.textContent = nm(k); } const stock = WHEELS.shape[spec.shape][1] === 'stock'; for (const k of ['centre', 'profile']) sets[k].g.hidden = stock; $('#cfgSpec').textContent = words() + '. A design preview: we confirm the real set and fitment for your car.'; wheels(spec); };
  TABS.forEach(([name, groups], i) => {
    const t = document.createElement('button'), pn = document.createElement('div'); t.id = 'ct' + i; t.textContent = name; t.setAttribute('role', 'tab'); t.setAttribute('aria-controls', 'cp' + i); pn.id = 'cp' + i; pn.className = 'cfg-pane'; pn.setAttribute('role', 'tabpanel'); pn.setAttribute('aria-labelledby', t.id);
    t.onclick = () => { [...ct0.children].forEach((b, k) => { b.setAttribute('aria-selected', k === i); b.tabIndex = k === i ? 0 : -1; cb.children[k].hidden = k !== i; }); cb.scrollTop = 0; if (name === 'Stance') seeCar(true); if (t.scrollIntoView && ct0.scrollWidth > ct0.clientWidth) ct0.scrollTo({ left: t.offsetLeft - 60, behavior: reduced ? 'auto' : 'smooth' }); }; t.onkeydown = (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); const n = ct0.children[(i + d + TABS.length) % TABS.length]; n.click(); n.focus(); } }; ct0.append(t); cb.append(pn);
    groups.forEach(([key, label, kind]) => { const g = document.createElement('div'); g.className = 'cfg-g'; g.innerHTML = `<p><span>${label}</span><b></b></p><div class="opts ${kind}" role="radiogroup" aria-label="${label}"></div>`; const o = g.lastChild, L = WHEELS[key]; const b = L.map((v, k) => { const x = document.createElement('button'); x.setAttribute('role', 'radio'); if (kind === 'txt') x.textContent = v[0]; else { x.setAttribute('aria-label', v[0]); x.title = v[0]; } if (kind === 'ico') x.innerHTML = shapeIcon(v[1]); if (kind === 'sw') x.style.setProperty('--c', v[1] ? (v[4] ? `linear-gradient(135deg,${v[1]} 50%,${v[4]} 50%)` : v[1]) : 'linear-gradient(135deg,#8b8c92 50%,#46474c 50%)'); x.onclick = () => { spec[key] = k; sync(); }; x.onkeydown = (e) => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (d) { e.preventDefault(); spec[key] = (k + d + L.length) % L.length; sync(); b[spec[key]].focus(); } }; o.append(x); return x; }); sets[key] = { b, g, n: $('b', g) }; pn.append(g); });
  }); ct0.children[0].click();
  $('#cfgMix').onclick = () => { for (const k in WHEELS) spec[k] = Math.random() * WHEELS[k].length | 0; if (!spec.shape) spec.shape = 1 + (Math.random() * (WHEELS.shape.length - 1) | 0); sync(); };
  const ask = $('#cfgAsk'); ask.href = CONTACT.line; ask.onclick = () => { navigator.clipboard?.writeText(`Hi EURO HAUS, I would like a price for this wheel set: ${words()}. My car is: `).then(() => { ask.textContent = 'Copied, paste in LINE'; setTimeout(() => { ask.textContent = 'Ask for this set'; }, 4000); }, () => {}); };
  sync();
  // drag anywhere beside the panel to turn the wheel
  const wst = $('#wheels .stage'); wst.style.pointerEvents = 'auto'; let wd0 = null; api.yaw = 0; api.dragging = false; wst.addEventListener('pointerdown', (e) => { if (e.target.closest('.cfg,a,button')) return; wd0 = { x: e.clientX, y: api.yaw }; api.dragging = true; }); addEventListener('pointermove', (e) => { if (wd0) api.yaw = clamp(wd0.y + (e.clientX - wd0.x) / innerWidth * 3.4, -1.15, 1.15); }); for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => { wd0 = null; api.dragging = false; });

  // ---- fitment
  const mq = $('#marques'), md = $('#models'); let dwell = 0, at = 4; const shown = (i, busy) => { const [n, , m, car] = MARQUES[i]; return m.cover ? 'Under wraps for now' : busy ? `Bringing out the ${car}` : `Shown: ${car}`; };
  const pick = (i, now) => { at = i; const [n, m, file] = MARQUES[i]; $$('button', mq).forEach((b, k) => { b.setAttribute('aria-pressed', k === i); if (k === i && mq.scrollWidth > mq.clientWidth + 2) mq.scrollTo({ left: b.parentElement.offsetLeft - mq.offsetLeft - (mq.clientWidth - b.offsetWidth) / 2, behavior: reduced ? 'auto' : 'smooth' }); }); md.innerHTML = `<h3>${n}</h3><p>${m.join(', ')}</p><p class="car3d" role="status">${shown(i, false)}</p><a class="btn hot" href="${CONTACT.line}" target="_blank" rel="noopener">Ask about your car</a>`; clearTimeout(dwell); dwell = setTimeout(() => drive(file), now ? 0 : 170); if (!reduced) gsap.fromTo(md.children, { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: .5, stagger: .05, ease: 'expo.out' }); };
  api.carState = (busy, failed) => { const e = $('.car3d', md); if (!e) return; e.textContent = failed ? 'That car did not load. Pick it again to retry.' : shown(at, busy); e.classList.toggle('busy', busy); };
  MARQUES.forEach(([n], i) => { const li = document.createElement('li'), b = document.createElement('button'); b.textContent = n; b.onclick = () => pick(i, true); if (!touch) b.onpointerenter = () => { if (b.getAttribute('aria-pressed') !== 'true') pick(i); }; li.append(b); mq.append(li); }); pick(4, true);

  // ---- section text choreography
  const tls = {}; for (const sec of $$('main>section')) {
    const h = $$('h1,.copy h2,h2.md,.mark-t', sec), rest = $$('.lede,.row,.names li,.link,.rig,.cfg,.paints,.paint-n,.hold,address,.marques li,.models,footer,.cap,.cap-r', sec).filter((e) => (!e.closest('.rig') || e.classList.contains('rig')) && (!e.closest('.cfg') || e.classList.contains('cfg')));
    const t = gsap.timeline({ paused: true }); if (reduced) t.fromTo([...h, ...rest], { opacity: 0 }, { opacity: 1, duration: .3 }); else { h.forEach((e) => { const c = split(e); t.fromTo(c, { rotateX: -96, yPercent: 62, z: -160, opacity: 0 }, { rotateX: 0, yPercent: 0, z: 0, opacity: 1, duration: 1.05, ease: 'expo.out', stagger: { each: .017 } }, 0); }); if (rest.length) t.fromTo(rest, { opacity: 0, y: 34 }, { opacity: 1, y: 0, duration: .9, ease: 'expo.out', stagger: .045 }, .28); }
    tls[sec.id] = { t, on: false };
  }
  const show = (id, v) => { const k = tls[id]; if (!k || k.on === v) return; k.on = v; v ? k.t.timeScale(1).play() : k.t.timeScale(2.4).reverse(); };
  // ---- builds: drag, arrows
  let act = -1; const step = (d) => { const i = clamp((act < 0 ? 0 : act) + d, 0, BUILDS.length - 1); live.drag = 0; lenis.scrollTo(yOf(8.06 + .84 * (i / (BUILDS.length - 1))), { duration: 1.1 }); }; $('#prev').onclick = () => step(-1); $('#next').onclick = () => step(1);
  const st = $('#builds .stage'); st.style.pointerEvents = 'auto'; st.style.touchAction = 'pan-y'; let dg = null; st.addEventListener('pointerdown', (e) => { if (e.target.closest('a,button')) return; dg = { x: e.clientX, y0: lenis.scroll }; }); addEventListener('pointermove', (e) => { if (dg) { const dx = e.clientX - dg.x; const span = yOf(8.90) - yOf(8.06); lenis.scrollTo(clamp(dg.y0 - dx / innerWidth * span * .34, yOf(8.03), yOf(8.92)), { immediate: false, lerp: .16 }); } }); addEventListener('pointerup', () => { dg = null; });

  // ---- pointer
  addEventListener('pointermove', (e) => { if (e.pointerType === 'touch') return; mouse.x = e.clientX / innerWidth * 2 - 1; mouse.y = e.clientY / innerHeight * 2 - 1; mouse.px = e.clientX; mouse.py = e.clientY; mouse.el = e.target; $('#cur').classList.add('on'); }); document.addEventListener('pointerleave', () => $('#cur').classList.remove('on')); const c = $('#cur'), cs = $('span', c); let cx = 0, cy = 0;
  if (!touch && !reduced) $$('.btn:not(.hold),#explore').forEach((b) => { b.addEventListener('pointermove', (e) => { const r = b.getBoundingClientRect(); gsap.to(b, { x: (e.clientX - r.left - r.width / 2) * .16, y: (e.clientY - r.top - r.height / 2) * .24, duration: .5, ease: 'power3.out' }); }); b.addEventListener('pointerleave', () => gsap.to(b, { x: 0, y: 0, duration: .9, ease: 'elastic.out(1,.4)' })); });

  // ---- callouts pinned to the exploded car
  const CO = [['Carbon bonnet', 'BodyHood', [.56, .66, 1.80]], ['Front lip', 'BodyLip', [.72, .16, 2.20]], ['Side skirts', 'BodySkirtL', [1.0, .14, .30]], ['Rear wing', 'BodyWing', [.86, 1.10, -2.10]], ['Forged wheels', 'WheelRearL', [.17, .18, .12]]].map(([n, p, a], i) => { const e = document.createElement('div'); e.className = 'co'; e.style.setProperty('--l', [70, 46, 62, 54, 48][i] + 'px'); e.innerHTML = `<span>${n}</span>`; $('#callouts').append(e); return { e, p, a: new THREE.Vector3(...a), o: 0, i }; }); const v = new THREE.Vector3();

  // ---- clock
  const ck = $('#clock'), f = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Bangkok', hour: '2-digit', minute: '2-digit' }); const tick = () => { ck.textContent = f.format(new Date()); }; tick(); setInterval(tick, 10000);

  // Headlines squeeze with scroll speed: real glyph width on desktop, a compositor-only transform on phones,
  // because re-rasterising type every frame is far too slow there.
  let sqW = 128, sqId = 'hero'; const heads = {}; for (const k in WIN) heads[k] = $$('h1,h2,h3,.mark-t', $('#' + k));
  const setW = (els, n) => { for (const e of els) { if (touch) e.style.transform = n >= 128 ? '' : `scaleX(${(0.8 + 0.2 * (n - 74) / 54).toFixed(3)})`; else e.style.setProperty('--w', n); } };
  const squeeze = (id, n) => { if (n === sqW && id === sqId) return; if (id !== sqId) setW(heads[sqId], 128); sqW = n; sqId = id; setW(heads[id], n); };

  let wd = 128, painted = false, max = 0; const prog = $('#prog'), nd = $('#needle'), arc = $('#arc'), rp = $('#rpm'), ct = $('#capT'), cp = $('#capP');
  api.tick = (t, dt, s, { vel, cam, car, gallery, engine: en }) => {
    const i = Math.min(9, Math.floor(t)), id = Object.keys(WIN)[i]; for (const k in WIN) show(k, ready && t >= WIN[k][0] && t < Math.min(WIN[k][1], END[k]));
    const light = !!s && t >= 5.955 && t < 7.965; const tone = light ? 'light' : 'dark'; if (body.dataset.tone !== tone) body.dataset.tone = tone; if (body.dataset.sec !== id) body.dataset.sec = id;
    max = lenis.limit || 1; prog.style.transform = `scaleX(${clamp((lenis.scroll || 0) / max)})`;
    if (!reduced) { wd = damp(wd, clamp(128 - vel * .9, 74, 128), 7, dt); squeeze(id, Math.round(wd)); cx = damp(cx, mouse.px || 0, 16, dt); cy = damp(cy, mouse.py || 0, 16, dt); c.style.transform = `translate3d(${cx}px,${cy}px,0)`; const hot = mouse.el?.closest?.('a,button'); const lab = !hot && (id === 'builds' || (id === 'wheels' && !api.fit && t > 2.2 && !mouse.el?.closest?.('.cfg'))) && !body.classList.contains('menu-open'); c.classList.toggle('hot', !!hot); c.classList.toggle('lab', lab); cs.textContent = lab ? (id === 'wheels' ? 'Turn' : 'Drag') : ''; }
    if (!s) { const i = clamp(Math.round(clamp((t - 8.06) / .84) * (BUILDS.length - 1)), 0, BUILDS.length - 1); if (i !== act) { act = api.act = i; ct.textContent = BUILDS[i].car; cp.textContent = BUILDS[i].part; } return; }
    // the car arrives standard and leaves in Haus orange
    if (!painted && t > 1.40) { painted = true; if (cur < 0) setPaint(0); } if (car.U.uPaintZ.value > -2.6) car.U.uPaintZ.value = reduced ? -2.7 : car.U.uPaintZ.value - dt * 3.4;
    const live3 = s.explode > .55; for (const k of CO) { k.o = damp(k.o, live3 ? ss(.62 + k.i * .06, .8 + k.i * .06, s.explode) : 0, 12, dt); if (k.o < .01) { k.e.style.opacity = 0; continue; } const part = car.ex.find((x) => x.o.name === k.p); v.copy(k.a); if (part) part.o.localToWorld(v); v.project(cam); const X = (v.x * .5 + .5) * innerWidth, flip = X > innerWidth - 230; if (flip !== k.f) { k.f = flip; k.e.classList.toggle('l', flip); } k.e.style.opacity = k.o; k.e.style.transform = `translate3d(${X}px,${(-v.y * .5 + .5) * innerHeight - 17}px,0)${flip ? ' translateX(-100%)' : ''}`; }
    const rpm = .9 + (t >= 4 && t < 5 ? Math.max(live.rev * 7.2, 0) : 0) + Math.sin(performance.now() * .02) * .04 * (1 - live.rev); const k = clamp(rpm / 9); nd.setAttribute('transform', `rotate(${k * 180} 100 104)`); arc.style.strokeDasharray = `${k * 100} 100`; rp.textContent = rpm.toFixed(1); revB.style.setProperty('--p', live.rev.toFixed(3)); boB.style.setProperty('--p', live.boost.toFixed(3));
    if (t >= 8 && t < 9 && gallery.active !== act) { act = gallery.active; const b = BUILDS[act]; if (reduced) { ct.textContent = b.car; cp.textContent = b.part; } else { gsap.killTweensOf([ct, cp]); gsap.to([ct, cp], { opacity: 0, y: -14, duration: .16, onComplete: () => { ct.textContent = b.car; cp.textContent = b.part; gsap.fromTo([ct, cp], { opacity: 0, y: 22 }, { opacity: 1, y: 0, duration: .6, stagger: .05, ease: 'expo.out' }); } }); } $('#prev').disabled = act === 0; $('#next').disabled = act === BUILDS.length - 1; }
  };
  return api;
}
