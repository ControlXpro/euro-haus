// Wheels built from scratch: every shape, diameter and face profile is its own geometry.
// Local space: the axle is +Y pointing out of the car, y = 0 is the outer face of the rim lip. Metres.
import * as THREE from 'three';
import logo from '../logo.json';
import { ss, lerp } from './util.js';

const TAU = Math.PI * 2, RH = .062;
export const rimR = (inch) => inch * .0127 + .0185;
// yo: how far the spokes sit behind the lip, d: how far the face falls towards the hub
const PROFILE = { flat: { yo: .006, d: .012 }, concave: { yo: .006, d: .034 }, deep: { yo: .006, d: .054 }, dish: { yo: .038, d: .020 } };

// One rib runs from the hub (u = 0) to the barrel (u = 1). a: angle, w: width, h: thickness, k: ridge height
const fan = (n, f) => Array.from({ length: n }, (_, i) => (u) => f(u, i / n * TAU, i));
const pair = (n, f) => [...fan(n, (u, a, i) => f(u, a, 1, i)), ...fan(n, (u, a, i) => f(u, a, -1, i))];
const SHAPES = {
  // the rim that came with the car model; these ribs only draw its picker icon
  stock: () => pair(5, (u, a, s) => ({ a: a + s * (.10 + .20 * u), w: .020 + .006 * u, h: .02 })),
  five: () => fan(5, (u, a) => ({ a, w: .084 - .030 * Math.sin(u * Math.PI * .82) + .036 * ss(.78, 1, u), h: .030, k: .006 })),
  twin: () => pair(5, (u, a, s) => ({ a, off: s * lerp(.017, .036, u), w: .023 + .010 * ss(.82, 1, u), h: .028, k: .003 })),
  ten: () => fan(10, (u, a) => ({ a, w: .027 - .008 * Math.sin(u * Math.PI) + .012 * ss(.84, 1, u), h: .028, k: .003 })),
  split: () => pair(7, (u, a, s) => ({ a: a + s * .20 * ss(.30, 1.05, u), w: .021 + .008 * (1 - ss(0, .4, u)), h: .027, k: .002 })),
  wye: () => pair(10, (u, a, s) => ({ a: a + s * .155 * ss(.48, 1.02, u), w: .014 + .006 * (1 - ss(.2, .6, u)), h: .024, k: .002 })),
  mesh: () => pair(16, (u, a, s) => ({ a: a + s * .40 * u, w: .0095, h: .020, k: .001 })),
  turbine: () => fan(16, (u, a) => ({ a: a + .62 * Math.pow(u, 1.25), w: .017 + .010 * u, h: .026, k: .002 })),
  blade: () => fan(9, (u, a) => ({ a: a + .30 * u * u, w: .034 + .026 * u, h: .028, k: .006, roll: .20 * u })),
  multi: () => fan(24, (u, a) => ({ a, w: .0105 + .006 * ss(.86, 1, u), h: .022, k: .001 })),
  mono: () => fan(6, (u, a) => ({ a, w: .062 + .092 * ss(.05, .9, u), h: .026, k: .004 })),
  aero: () => fan(20, (u, a, _, r) => ({ a: a + .10 * u, w: .0195 + .050 * u, h: .016, k: 0 })),
};

class Buf {
  constructor() { this.p = []; this.n = []; this.i = []; }
  /** a strip between two polylines; `out` only has to point roughly outwards */
  strip(A, B, out, N) {
    const b0 = this.p.length / 3, e = new THREE.Vector3(), d = new THREE.Vector3(), n = new THREE.Vector3(); let flip = 0; const L = A.length;
    for (let k = 0; k < L; k++) {
      if (N) n.copy(N[k]); else { d.subVectors(A[Math.min(L - 1, k + 1)], A[Math.max(0, k - 1)]); e.subVectors(B[k], A[k]); n.crossVectors(d, e).normalize(); if (n.dot(out[k]) < 0) n.negate(); }
      for (const v of [A[k], B[k]]) { this.p.push(v.x, v.y, v.z); this.n.push(n.x, n.y, n.z); }
    }
    d.subVectors(A[1], A[0]); e.subVectors(B[0], A[0]); if (e.lengthSq() < 1e-12) e.subVectors(B[1], A[1]); n.crossVectors(d, e); flip = n.dot(N ? N[0] : out[0]) < 0;
    for (let k = 0; k < L - 1; k++) { const a = b0 + k * 2, b = a + 1, c = a + 2, f = a + 3; flip ? this.i.push(a, b, c, c, b, f) : this.i.push(a, c, b, c, f, b); }
  }
  /** profile runs lip edge → top → inwards → down the barrel; normals follow from that direction */
  lathe(P, seg = 72) {
    for (let j = 0; j < P.length - 1; j++) {
      const [r0, y0] = P[j], [r1, y1] = P[j + 1], l = Math.hypot(r1 - r0, y1 - y0) || 1, nr = (y1 - y0) / l, ny = -(r1 - r0) / l, A = [], B = [], N = [];
      for (let k = 0; k <= seg; k++) { const t = k / seg * TAU, c = Math.cos(t), s = Math.sin(t); A.push(new THREE.Vector3(r0 * c, y0, r0 * s)); B.push(new THREE.Vector3(r1 * c, y1, r1 * s)); N.push(new THREE.Vector3(nr * c, ny, nr * s)); }
      this.strip(A, B, null, N);
    }
  }
  add(geo, x, y, z) { const b = this.p.length / 3, g = geo, p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) { this.p.push(p.getX(i) + x, p.getY(i) + y, p.getZ(i) + z); this.n.push(n.getX(i), n.getY(i), n.getZ(i)); } for (let i = 0; i < g.index.count; i++) this.i.push(b + g.index.getX(i)); }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setIndex(this.i); g.computeBoundingSphere(); return g; }
}

function path(f, u, rb) { const o = f(u), r = lerp(RH - .012, rb + .004, u); const a = o.a + (o.off ? Math.asin(Math.min(.9, o.off / Math.max(r, .03))) : 0); return { ...o, r, a, x: Math.cos(a) * r, z: Math.sin(a) * r }; }

function sweep(face, side, f, rb, prof, M = 22) {
  const L = Array.from({ length: 7 }, () => []), outTop = [], outL = [], outR = [], down = [];
  for (let k = 0; k <= M; k++) {
    const u = k / M, c = path(f, u, rb), p = path(f, Math.max(0, u - .01), rb), q = path(f, Math.min(1, u + .01), rb), tx = q.x - p.x, tz = q.z - p.z, tl = Math.hypot(tx, tz) || 1, sx = -tz / tl, sz = tx / tl;
    const y = -prof.yo - prof.d * (1 - Math.pow(u, 1.75)) + .0006, b = Math.min(.0032, c.w * .2), W = c.w / 2, h = c.h * lerp(1.0, .82, u), ro = c.roll || 0;
    const at = (s, v) => new THREE.Vector3(c.x + sx * s, y + v + s * ro, c.z + sz * s);
    L[0].push(at(-W + b, 0)); L[1].push(at(0, -(c.k || 0))); L[2].push(at(W - b, 0)); L[3].push(at(W, -b)); L[4].push(at(W * .78, -h)); L[5].push(at(-W * .78, -h)); L[6].push(at(-W, -b));
    outTop.push(new THREE.Vector3(0, 1, 0)); outR.push(new THREE.Vector3(sx, .2, sz)); outL.push(new THREE.Vector3(-sx, .2, -sz)); down.push(new THREE.Vector3(0, -1, 0));
  }
  // a shallow channel down the middle of each spoke gives the light something to run along
  face.strip(L[0], L[1], outTop); face.strip(L[1], L[2], outTop); face.strip(L[2], L[3], outR); face.strip(L[6], L[0], outL); side.strip(L[3], L[4], outR); side.strip(L[5], L[6], outL); side.strip(L[4], L[5], down);
}

/** geometries for one complete rim, split by material slot */
export function buildRim({ shape, inch, profile, centre, width }) {
  const R = rimR(inch), rb = R - .020, pr = PROFILE[profile], hy = -pr.yo - pr.d, B = { face: new Buf(), side: new Buf(), lip: new Buf(), barrel: new Buf(), metal: new Buf() };
  for (const f of SHAPES[shape]()) sweep(B.face, B.side, f, rb, pr);
  if (shape === 'aero') { const y = (u) => -pr.yo - pr.d * (1 - Math.pow(u, 1.75)) + .0012, r = (u) => lerp(RH - .012, rb, u); const P = []; for (let i = 0; i <= 8; i++) { const u = .56 - i / 8 * .56; P.push([r(u), y(u)]); } B.face.lathe([[r(.56), y(.56) - .012], ...P]); }
  B.face.lathe([[RH, hy - .024], [RH, hy - .003], [RH - .004, hy + .001], [.034, hy + .001], [.032, hy - .004], [.0, hy - .004]], 48);
  B.lip.lathe([[R, -.016], [R, -.004], [R - .003, 0], [R - .010, 0], [R - .0135, -.0035], [rb + .001, -pr.yo - .006], [rb - .001, -pr.yo - .020]], 96);
  B.barrel.lathe([[rb - .001, -pr.yo - .016], [rb - .003, -.075], [rb - .022, -.105], [rb - .022, -width + .06], [rb - .004, -width + .02], [R - .004, -width]], 72);
  const hex = (r, h) => new THREE.CylinderGeometry(r * .92, r, h, 6), cyl = (r0, r1, h) => new THREE.CylinderGeometry(r0, r1, h, 32); let cap = { r: .029, y: hy + .0025 };
  if (centre === 'bolts') { for (let i = 0; i < 5; i++) { const a = (i + .5) / 5 * TAU; B.metal.add(hex(.0072, .012), Math.cos(a) * .047, hy + .003, Math.sin(a) * .047); } B.metal.add(cyl(.0305, .032, .008), 0, hy - .002, 0); }
  if (centre === 'lock') { B.metal.add(hex(.045, .020), 0, hy + .006, 0); B.metal.add(cyl(.030, .036, .012), 0, hy + .018, 0); cap = { r: .024, y: hy + .0245 }; }
  if (centre === 'cover') { B.lip.lathe([[.0585, hy], [.057, hy + .008], [.050, hy + .013], [.031, hy + .0145], [.031, hy + .0145]], 48); B.metal.add(cyl(.031, .031, .006), 0, hy + .0125, 0); cap = { r: .028, y: hy + .0162 }; }
  const cg = new THREE.CircleGeometry(cap.r, 40).rotateX(-Math.PI / 2).translate(0, cap.y, 0);
  return { face: B.face.geo(), side: B.side.geo(), lip: B.lip.geo(), barrel: B.barrel.geo(), metal: B.metal.geo(), cap: cg };
}

/** a tyre that fits the chosen rim. Axle +X, out of the car on side s. Returns sidewall and tread separately so only one side carries lettering */
export function buildTyre({ R, W, rim, s }) {
  const h = R - rim, H = W / 2, wall = [[rim - .004, H - .020], [rim + .003, H - .007], [rim + h * .22, H - .001], [rim + h * .52, H], [rim + h * .80, H - .006], [R - .006, H - .020], [R - .0015, H - .032]], N = 128;
  const lathe = (P, uv) => { const p = [], t = [], i = []; P.forEach(([r, x], j) => { for (let k = 0; k <= N; k++) { const a = k / N * TAU; p.push(x * s, Math.cos(a) * r, Math.sin(a) * r * s); t.push(k / N, uv(r)); if (j < P.length - 1 && k < N) { const q = j * (N + 1) + k, b = q + N + 1; i.push(q, b, q + 1, b, b + 1, q + 1); } } }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(t, 2)); g.setIndex(i); g.computeVertexNormals(); const n = g.attributes.normal; for (let j = 0; j < P.length; j++) { const a = j * (N + 1), b = a + N, x = n.getX(a) + n.getX(b), y = n.getY(a) + n.getY(b), z = n.getZ(a) + n.getZ(b), l = Math.hypot(x, y, z) || 1; for (const v of [a, b]) n.setXYZ(v, x / l, y / l, z / l); } return g; };
  const T = [], c = H - .032, G = [.62, .22, -.22, -.62]; T.push([R - .0015, c]); for (const g of G) { const x = g * c; T.push([R, x + .009], [R - .007, x + .006], [R - .007, x - .006], [R, x - .009]); } T.push([R - .0015, -c]);
  return { side: lathe(wall, (r) => (r - rim) / h), tread: lathe([...T, ...wall.slice(0, -1).reverse().map(([r, x]) => [r, -x])], () => 0) };
}

/** sidewall print, unrolled: red = lettering, green = ring, blue = moulded lines */
export function tyreTexture(aspect) {
  const c = document.createElement('canvas'); c.width = 4096; c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, 4096, 128); x.globalCompositeOperation = 'lighter';
  x.fillStyle = '#00f'; for (const y of [10, 116]) x.fillRect(0, y, 4096, 3); for (let i = 0; i < 256; i++) x.fillRect(i * 16, 119, 6, 9); x.fillStyle = '#0f0'; x.fillRect(0, 46, 4096, 22);
  x.fillStyle = '#f00'; const L = logo.wide.map(({ d }) => d), nums = L.join(' ').match(/-?\d+(\.\d+)?/g).map(Number); let a = 1e9, b = -1e9, t = 1e9, u = -1e9; for (let i = 0; i < nums.length; i += 2) { a = Math.min(a, nums[i]); b = Math.max(b, nums[i]); t = Math.min(t, nums[i + 1]); u = Math.max(u, nums[i + 1]); }
  const hy = 74 / (u - t), hx = hy * (4096 / 128) / aspect; for (const k of [.25, .75]) { x.save(); x.translate(k * 4096, 64); x.scale(hx, -hy); x.scale(-1, 1); x.translate(-(a + b) / 2, -(t + u) / 2); for (const d of L) x.fill(new Path2D(d), 'evenodd'); x.restore(); }
  const q = new THREE.CanvasTexture(c); q.colorSpace = THREE.NoColorSpace; q.wrapS = THREE.RepeatWrapping; q.anisotropy = 8; return q;
}

/** drilled brake disc, radius 1, axle +X; the shader draws the holes and the heat */
export function discGeo(t = .17) { const P = [[.50, -t / 2], [.50, t / 2], [.985, t / 2], [1, t / 2 - .02], [1, -t / 2 + .02], [.985, -t / 2], [.50, -t / 2]].map(([r, y]) => new THREE.Vector2(r, y)); return new THREE.LatheGeometry(P, 96).rotateZ(-Math.PI / 2); }

/** six-piston monoblock caliper that wraps a disc of radius rd. Axle +X; it sits at angle 0 (+Z), outer face towards +X */
export function buildCaliper(rd) {
  const r0 = rd * .60, r1 = rd * 1.13, A = .62, arc = (g, r, a, b, n) => { for (let i = 0; i <= n; i++) { const t = lerp(a, b, i / n); g.push([Math.cos(t) * r, Math.sin(t) * r]); } }, out = [], shape = (pts) => new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  const slab = (pts, t, x, bev = .005) => out.push(new THREE.ExtrudeGeometry(shape(pts), { depth: t - bev * 2, bevelEnabled: true, bevelSize: bev, bevelThickness: bev, bevelSegments: 3, curveSegments: 4 }).translate(0, 0, x + bev));
  // each half: a crescent with a scalloped inner edge
  const half = (k) => { const p = []; arc(p, r1, -A * k, A * k, 26); for (let i = 0; i <= 36; i++) { const u = i / 36, t = lerp(A * .94 * k, -A * .94 * k, u); const q = r0 + rd * .05 * Math.abs(Math.sin(u * Math.PI * 3)) + rd * .10 * Math.pow(Math.abs(u * 2 - 1), 6); p.push([Math.cos(t) * q, Math.sin(t) * q]); } return p; };
  slab(half(1), .034, .018); slab(half(1), .034, -.052);
  // bridges over the edge of the disc
  for (const [a, b] of [[-A, -A * .62], [-A * .16, A * .16], [A * .62, A]]) { const p = []; arc(p, r1 + .004, a, b, 8); arc(p, rd * 1.035, b, a, 8); slab(p, .080, -.040, .003); }
  const flat = (g) => g.index ? g.toNonIndexed() : g, paint = out.map(flat), metal = []; const cyl = (r, h, x, y, z) => { const g = new THREE.CylinderGeometry(r, r, h, 26).rotateX(Math.PI / 2).translate(x, y, z); return g.toNonIndexed(); };
  for (const t of [-.40, 0, .40]) { const r = rd * .84; paint.push(cyl(rd * .125, .010, Math.cos(t) * r, Math.sin(t) * r, .055)); metal.push(cyl(rd * .055, .012, Math.cos(t) * r, Math.sin(t) * r, .058)); }
  for (const t of [-.56, .56]) metal.push(cyl(.0075, .012, Math.cos(t) * rd * 1.02, Math.sin(t) * rd * 1.02, .054)); { const p = []; arc(p, rd * .985, -A * .60, A * .60, 14); arc(p, rd * .66, A * .60, -A * .60, 14); const m = new THREE.ExtrudeGeometry(shape(p), { depth: .010, bevelEnabled: false }); metal.push(flat(m.clone().translate(0, 0, .010)), flat(m.translate(0, 0, -.020))); }
  // extrusion plane (x, y) becomes the wheel plane (z, y), depth becomes the axle
  const turn = (g) => { g.applyMatrix4(new THREE.Matrix4().set(0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1)); const p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i += 3) for (const q of [p, n]) { const a = [q.getX(i), q.getY(i), q.getZ(i)], b = i + 2; q.setXYZ(i, q.getX(b), q.getY(b), q.getZ(b)); q.setXYZ(b, ...a); } g.deleteAttribute('uv'); return g; };
  return { paint: paint.map(turn), metal: metal.map(turn) };
}

/** the same ribs, drawn flat, for the picker buttons */
export function shapeIcon(shape) {
  const rb = 44, out = []; const C = 50, S = rb / .265;
  for (const f of SHAPES[shape]()) { const l = [], r = []; for (let k = 0; k <= 12; k++) { const c = path(f, k / 12, .265), q = path(f, Math.min(1, k / 12 + .02), .265), p = path(f, Math.max(0, k / 12 - .02), .265), tx = q.x - p.x, tz = q.z - p.z, tl = Math.hypot(tx, tz) || 1, sx = -tz / tl * c.w / 2, sz = tx / tl * c.w / 2; l.push([C + (c.x + sx) * S, C + (c.z + sz) * S]); r.unshift([C + (c.x - sx) * S, C + (c.z - sz) * S]); } out.push('M' + [...l, ...r].map((v) => v.map((n) => n.toFixed(1)).join(' ')).join('L') + 'Z'); }
  return `<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="46.5" fill="none" stroke="currentColor" stroke-width="3.4"/><path fill="currentColor" d="${out.join('')}"/><circle cx="50" cy="50" r="11" fill="currentColor"/></svg>`;
}

export function capTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#0c0b0f'; x.fillRect(0, 0, 256, 256); x.strokeStyle = '#6d6a64'; x.lineWidth = 6; x.beginPath(); x.arc(128, 128, 122, 0, TAU); x.stroke();
  const g = x.createLinearGradient(138, 0, 888, 0); g.addColorStop(0, '#f7941e'); g.addColorStop(.45, '#f15a24'); g.addColorStop(1, '#ed1c24'); x.translate(128, 132); x.scale(.262, .262); x.translate(-513, -100); x.fillStyle = g; for (const l of logo.wideLines) x.fill(new Path2D(l.d));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
