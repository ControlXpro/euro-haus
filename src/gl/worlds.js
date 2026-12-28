import * as THREE from 'three';
import { buildLogo, gradAt } from './logo3d.js';
import { NOISE, damp, clamp } from './util.js';

/* ---------- light tunnel ---------- */
export class Tunnel {
  constructor({ low }) {
    this.g = new THREE.Group(); this.gap = 5.2; this.n = low ? 12 : 18; this.rings = []; const geo = new THREE.TorusGeometry(4.5, .052, 10, 110), blk = new THREE.TorusGeometry(4.66, .14, 6, 90); const dark = new THREE.MeshStandardMaterial({ color: '#0d0c11', metalness: .8, roughness: .4 });
    for (let i = 0; i < this.n; i++) { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ toneMapped: false })); const r = new THREE.Group(); r.add(m, new THREE.Mesh(blk, dark)); r.position.y = 1.35; this.g.add(r); this.rings.push({ r, m }); }
    // speed streaks
    const N = low ? 90 : 260, p = new Float32Array(N * 6), k = new Float32Array(N * 2), c = new Float32Array(N * 6), col = new THREE.Color(); for (let i = 0; i < N; i++) { const a = Math.random() * 6.283, rr = 3.1 + Math.random() * 1.25, x = Math.cos(a) * rr, y = Math.max(.05, 1.35 + Math.sin(a) * rr), z = Math.random() * 90; p.set([x, y, z, x, y, z], i * 6); k[i * 2 + 1] = 1; gradAt(Math.random(), col); col.toArray(c, i * 6); col.toArray(c, i * 6 + 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('k', new THREE.BufferAttribute(k, 1)); g.setAttribute('col', new THREE.BufferAttribute(c, 3));
    this.u = { uD: { value: 0 }, uL: { value: 1 }, uI: { value: 1 } }; const m = new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'attribute float k;attribute vec3 col;uniform float uD,uL;varying vec3 c;varying float a;void main(){vec3 p=position;p.z=mod(p.z-uD*(1.1+fract(p.x*9.1)*.8),90.)-45.+k*uL;c=col;a=k;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}', fragmentShader: 'varying vec3 c;varying float a;uniform float uI;void main(){gl_FragColor=vec4(c*a*2.6*uI,1.);}' });
    this.st = new THREE.LineSegments(g, m); this.st.frustumCulled = false; this.g.add(this.st); this.d = 0; this.tint = new THREE.Color('#fff1e0');
  }
  update(dt, speed, boost) {
    this.d += speed * dt; const L = this.n * this.gap; this.u.uD.value = this.d; this.u.uL.value = .5 + speed * .085; this.u.uI.value = .25 + boost * .9;
    const c = new THREE.Color(); this.rings.forEach(({ r, m }, i) => { const id = i * this.gap - this.d; const z = ((id % L) + L) % L - L * .5; r.position.z = z; const k = Math.floor(-id / L) + i; if (((k % 5) + 5) % 5 === 0) gradAt(.35 + .3 * Math.sin(k), c).multiplyScalar(4.4); else c.copy(this.tint).multiplyScalar(2.7 + boost * 1.2); m.material.color.lerp(c, .2); });
  }
}

/* ---------- the logo moment ---------- */
export class LogoMoment {
  constructor() {
    this.S = 2.711 / 310; const mat = new THREE.MeshPhysicalMaterial({ color: '#17141a', metalness: .35, roughness: .3, clearcoat: 1, clearcoatRoughness: .08 }); this.L = buildLogo({ kind: 'stacked', scale: this.S, depth: 16, letterMat: mat, glow: 1.0, cx: 0, cy: 0 }); this.g = new THREE.Group(); this.g.add(this.L.g); this.g.rotation.y = Math.PI / 2; this.L.letters.forEach((l) => { l.geometry.computeBoundingBox(); const b = l.geometry.boundingBox; l.userData.c = b.getCenter(new THREE.Vector3()); l.geometry.translate(-l.userData.c.x, -l.userData.c.y, 0); });
  }
  update({ reveal, letters, lift }) {
    const { S, L } = this; this.g.visible = reveal > .001; if (!this.g.visible) return; L.u.uReveal.value = reveal * 1.04; const sy = .74 + .26 * lift;
    // front arch of the mark sits on the front wheel, rear arch on the rear wheel
    this.g.position.set(1.32, .79 + 143 * S * sy + lift * 1.92, 1.24 + 120 * S); L.lines.forEach((m) => { m.scale.y = sy; });
    L.letters.forEach((m, i) => { const t = clamp(letters * 1.9 - i * .11), e = 1 - Math.pow(1 - t, 4); m.visible = t > .001; const c = m.userData.c; m.position.set(c.x + (1 - e) * .3, c.y - (1 - e) * .7, (1 - e) * 2.4); m.rotation.set((1 - e) * -1.5, (1 - e) * .5, 0); m.scale.setScalar(.6 + .4 * e); });
  }
}

/* ---------- curved gallery ---------- */
export class Gallery {
  constructor(items, loader) {
    this.g = new THREE.Group(); this.R = 6.4; this.step = .56; this.items = []; const geo = new THREE.PlaneGeometry(3.05, 2.03, 40, 16);
    items.forEach((it, i) => {
      const u = { t: { value: null }, uV: { value: 0 }, uA: { value: 0 }, uH: { value: 0 }, uOn: { value: 0 }, uT: { value: 0 } };
      const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: u, side: THREE.DoubleSide, vertexShader: `uniform float uV,uA,uH;varying vec2 vUv;void main(){vUv=uv;vec3 p=position;float a=p.x/6.4;p.z+=6.4*(1.-cos(a));p.x=6.4*sin(a);p.z+=sin(uv.y*3.1416)*uV*.5;p.x+=(uv.y-.5)*uV*.9;p.xy*=mix(.86,1.,uA);p.z+=uA*.25;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
        fragmentShader: `uniform sampler2D t;uniform float uV,uA,uOn,uT;varying vec2 vUv;${NOISE}void main(){vec2 q=(vUv-.5)*mix(.82,.94,uA)+.5;q.x+=uV*.03;float s=uV*.022;vec3 c=vec3(texture2D(t,q+vec2(s,0.)).r,texture2D(t,q).g,texture2D(t,q-vec2(s,0.)).b);c=pow(c,vec3(2.2));float l=dot(c,vec3(.3,.6,.1));c=mix(vec3(l)*vec3(.62,.56,.70)*.5,c*1.25,uA);
 float n=fbm(vUv*5.);float w=vUv.x*.72+n*.35;float k=uOn*1.15;if(w>k)discard;c+=vec3(3.,.9,.2)*smoothstep(.07,0.,k-w)*step(uOn,.99);vec2 e=smoothstep(vec2(0.),vec2(.004,.006),min(vUv,1.-vUv));gl_FragColor=vec4(c*e.x*e.y,1.);}` }));
      const a = i * this.step; m.position.set(Math.sin(a) * this.R, 1.62, -Math.cos(a) * this.R); m.rotation.y = -a; this.g.add(m); this.items.push({ m, u, a, it });
      loader.load(it.img, (tx) => { tx.colorSpace = THREE.NoColorSpace; tx.anisotropy = 4; tx.generateMipmaps = true; tx.minFilter = THREE.LinearMipmapLinearFilter; u.t.value = tx; this.items[i].ready = true; });
    });
    this.rot = 0; this.v = 0; this.active = 0;
    // floor line under the arc
    const arc = new THREE.Mesh(new THREE.TorusGeometry(this.R - .3, .012, 6, 200), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff5a14').multiplyScalar(2.6) })); arc.rotation.x = Math.PI / 2; arc.position.y = .03; this.g.add(arc);
  }
  update(dt, p, drag) {
    const x = p * (this.items.length - 1), i0 = Math.floor(x), fr = clamp((x - i0 - .24) / .52); // each build dwells dead centre, then swings to the next
    const target = (i0 + fr * fr * (3 - 2 * fr)) * this.step + drag; const r0 = this.rot; this.rot = damp(this.rot, target, 7, dt); this.v = damp(this.v, clamp((this.rot - r0) / Math.max(dt, .004) * .55, -1, 1), 9, dt);
    this.g.rotation.y = this.rot; this.active = clamp(Math.round(this.rot / this.step), 0, this.items.length - 1); this.items.forEach((o, i) => { const d = Math.abs(o.a - this.rot); o.u.uA.value = damp(o.u.uA.value, i === this.active ? 1 : 0, 6, dt); o.u.uV.value = this.v; o.u.uT.value += dt; if (o.ready && d < 1.7) o.u.uOn.value = Math.min(1, o.u.uOn.value + dt * .9); o.m.visible = d < 1.9; });
  }
}

/* ---------- sparks thrown by the disc ---------- */
export class Sparks {
  constructor(n) {
    this.n = n; this.p = new Float32Array(n * 6); this.c = new Float32Array(n * 6); this.s = Array.from({ length: n }, () => ({ l: 0 })); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.BufferAttribute(this.c, 3)); this.o = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false })); this.o.frustumCulled = false; this.o.layers.set(1); this.acc = 0;
  }
  update(dt, rate, O, dir) {
    this.acc += dt * rate; let live = 0; const w = Math.min(dt, .033);
    for (let i = 0; i < this.n; i++) { const s = this.s[i]; if (s.l <= 0 && this.acc >= 1) { this.acc--; const j = () => (Math.random() - .5); s.x = O.x + j() * .03; s.y = O.y + j() * .06; s.z = O.z + j() * .05; const v = 2.2 + Math.random() * 3.4; s.vx = dir.x * v + j() * 1.4 + .5; s.vy = dir.y * v + j() * 1.6; s.vz = dir.z * v + j() * 1.2; s.l = s.m = .35 + Math.random() * .75; }
      if (s.l > 0) { live++; s.l -= w; s.vy -= 8.5 * w; s.x += s.vx * w; s.y += s.vy * w; s.z += s.vz * w; if (s.y < .012) { s.y = .012; s.vy *= -.42; s.vx *= .7; s.vz *= .7; } const k = Math.max(0, s.l / s.m), t = .017; this.p.set([s.x, s.y, s.z, s.x - s.vx * t, s.y - s.vy * t, s.z - s.vz * t], i * 6); const b = k * k * 7; this.c.set([b, b * (.35 + .4 * k), b * .12 * k, b * .4, b * .08, 0], i * 6); } else this.c.fill(0, i * 6, i * 6 + 6); }
    if (this.acc > 4) this.acc = 4; this.o.visible = live > 0; this.o.geometry.attributes.position.needsUpdate = this.o.geometry.attributes.color.needsUpdate = true;
  }
}

/* ---------- reflection environments ---------- */
export function environments(r) {
  const P = new THREE.PMREMGenerator(r); const mk = (fn) => { const s = new THREE.Scene(); fn(s); const t = P.fromScene(s, .012, .1, 100).texture; s.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); return t; };
  const dome = (s, a, b, c) => { const g = new THREE.SphereGeometry(30, 32, 24); s.add(new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { a: { value: a }, b: { value: b }, c: { value: c } }, vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 p;uniform vec3 a,b,c;void main(){vec3 k=mix(b,a,smoothstep(0.,.7,p.y));k=mix(k,c,smoothstep(0.,-.12,p.y));gl_FragColor=vec4(k,1.);}' }))); };
  const card = (s, w, h, x, y, z, col, i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(i), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  const C = (h, k = 1) => new THREE.Color(h).multiplyScalar(k); const V = (c) => new THREE.Vector3(c.r, c.g, c.b);
  const haus = mk((s) => { dome(s, V(C('#17141d', .8)), V(C('#2b2430', .9)), V(C('#0b0a0d', .6))); for (const x of [-9, -4.5, 0, 4.5, 9]) { const m = new THREE.Mesh(new THREE.BoxGeometry(.55, .1, 24), new THREE.MeshBasicMaterial({ color: C('#fff0dc', 8.5) })); m.position.set(x, 9.5, -1); s.add(m); } card(s, 14, 1.0, 0, 3.4, -15, '#ff5a1a', 5.5); card(s, 9, 3.4, 0, 3, 16, '#9fb0d8', 1.5); card(s, 1.0, 6, -15, 2.5, 3, '#ff7a30', 3.6); card(s, .7, 6, 15, 2.5, -3, '#ffe2c0', 4.5); });
  const tunnel = mk((s) => { dome(s, V(C('#08070b')), V(C('#0d0c12')), V(C('#050507'))); for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; const m = new THREE.Mesh(new THREE.BoxGeometry(34, .5, .3), new THREE.MeshBasicMaterial({ color: C(i % 4 === 0 ? '#ff6a24' : '#fff1e2', i % 4 === 0 ? 16 : 13) })); m.position.set(0, Math.sin(a) * 9, Math.cos(a) * 9); s.add(m); } });
  const studio = mk((s) => { dome(s, V(C('#fffaf0', 1.7)), V(C('#e2decf', 1.0)), V(C('#a9a596', .7))); card(s, 26, 3.2, 0, 11, 4, '#ffffff', 7); card(s, 20, 1.6, 12, 4.2, 0, '#ffffff', 4); card(s, 26, 1.6, 0, 1.4, 17, '#1a181d', 1); card(s, 26, 1.6, 0, 1.4, -17, '#1a181d', 1); card(s, 1.6, 26, 17, 1.0, 0, '#1a181d', 1); });
  P.dispose(); return { haus, tunnel, studio };
}
