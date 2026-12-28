// "What do you drive?": swaps the car in the studio. Each file loads the first time its make is picked.
import { loadCar } from './load-car.js';
import * as THREE from 'three';
import { patchMaterial, carUniforms } from './car.js';
import logo from '../logo.json';

const EDGE = 2.95, BASE = { cover: [1.90, 1.386, 4.72], 'cover-mid': [2.02, 1.10, 4.92] }, MAPS = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap'];

/** the wordmark printed on the cover */
function printTexture() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 320; const x = c.getContext('2d');
  x.fillStyle = '#000'; x.fillRect(0, 0, 1024, 320); x.fillStyle = '#fff'; x.translate(512, 160); x.scale(.94, .94); x.translate(-513, -150);
  for (const l of [...logo.wide, ...logo.wideLines]) x.fill(new Path2D(l.d), 'evenodd');
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.anisotropy = 8; return t;
}

export class Makes {
  constructor({ loader, R, scene, cam, low, reduced, onState }) {
    Object.assign(this, { loader, R, scene, cam, onState }); this.g = new THREE.Group(); this.cache = new Map();
    this.cur = this.want = 'svj'; this.next = null; this.p = 0; this.max = low ? 2 : 6; this.speed = reduced ? 40 : 1; this.height = this.tall = 1.14;
  }
  key(m) { return typeof m === 'string' ? m : `${m.cover}|${m.size.join()}`; }
  /** m: 'svj', a file name in models/makes, or { cover, size: [w, h, l] } */
  pick(m) { this.want = this.key(m); if (this.want !== 'svj') this.load(this.want, m); this.onState?.(this.busy()); }
  busy() { return this.want !== 'svj' && !this.cache.get(this.want)?.ready; }
  load(k, m) {
    const old = this.cache.get(k); if (old) { old.used = performance.now(); return; }
    const e = { k, used: performance.now(), ready: false, U: carUniforms(), root: new THREE.Group(), mats: new Set() }, file = typeof m === 'string' ? m : m.cover; this.cache.set(k, e);
    loadCar(this.loader, `makes/${file}`).then(async (gltf) => {
      const patch = (q, kind) => { if (!e.mats.has(q)) { e.mats.add(q); patchMaterial(q, kind, e.U); } }; e.root.add(gltf.scene); let cloth = null;
      if (m.cover) {
        gltf.scene.scale.set(...m.size.map((v, i) => v / BASE[file][i]));
        cloth = new THREE.MeshPhysicalMaterial({ color: '#f0410a', roughness: .52, metalness: 0, sheen: 1, sheenRoughness: .38, sheenColor: new THREE.Color('#ff9a5c'), side: THREE.DoubleSide, envMapIntensity: .95 });
        cloth.userData.u = { uLogo: { value: this.print ||= printTexture() } }; patch(cloth, 'cloth');
      }
      gltf.scene.traverse((o) => { if (!o.isMesh) return; if (cloth) { o.material = cloth; return; } const q = o.material; if (q.transparent) q.side = THREE.FrontSide; for (const t of MAPS) if (q[t]) q[t].anisotropy = 8; patch(q, 'std'); });
      e.h = new THREE.Box3().setFromObject(gltf.scene).max.y;
      // compile and upload before it is shown, so the swap never hitches
      await this.R.compileAsync(e.root, this.cam, this.scene).catch(() => {}); for (const q of e.mats) for (const t of MAPS) if (q[t]) this.R.initTexture(q[t]);
      e.root.visible = false; this.g.add(e.root); e.ready = true; this.onState?.(this.busy());
    }).catch((err) => { console.warn('car file did not load', file, err); this.cache.delete(k); if (this.want === k) { this.want = this.next ?? this.cur; this.onState?.(false, true); } });
  }
  /** keep a few recent cars in memory, let the oldest go */
  trim() {
    const l = [...this.cache.values()].filter((e) => e.ready && ![this.cur, this.want, this.next].includes(e.k)).sort((a, b) => a.used - b.used);
    while (l.length && this.cache.size > this.max) { const e = l.shift(); e.root.removeFromParent(); e.root.traverse((o) => o.geometry?.dispose()); for (const q of e.mats) { for (const t of MAPS) q[t]?.dispose(); q.dispose(); } this.cache.delete(e.k); }
  }
  /** where the dissolve plane sits for one car: [position along the car, which side of it stays] */
  plane(k) { if (this.next === null) return k === this.cur ? [-10, 1] : null; const z = EDGE - this.p * EDGE * 2; return k === this.next ? [z, 1] : k === this.cur ? [z, -1] : null; }
  /** returns the plane for the SVJ, or null when another car has replaced it */
  update(dt, on) {
    this.g.visible = on;
    if (this.next === null && this.want !== this.cur && !this.busy()) { this.next = this.want; this.p = 0; }
    if (this.next !== null) { this.p += dt * this.speed * (this.want !== this.next ? 2.6 : 1.05); if (this.p >= 1 || !on) { this.cur = this.next; this.next = null; this.p = 0; this.trim(); } }
    for (const e of this.cache.values()) { if (!e.ready) continue; const q = this.plane(e.k); e.root.visible = !!q; if (q) { e.U.uGhostZ.value = q[0]; e.U.uFlip.value = q[1]; } }
    const k = this.next ?? this.cur; this.height = k === 'svj' ? 1.14 : this.cache.get(k)?.h ?? 1.14; this.tall += (this.height - this.tall) * (1 - Math.exp(-4 * dt));
    return this.plane('svj');
  }
}
