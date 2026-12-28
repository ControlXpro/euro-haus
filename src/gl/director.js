import * as THREE from 'three';
import { clamp, lerp, ss, win } from './util.js';

// T is the film position: integer = section index, fraction = progress through it.
export const S = { hero: 0, body: 1, wheels: 2, brakes: 3, exhaust: 4, drive: 5, mark: 6, fit: 7, builds: 8, visit: 9 };
//        T     position              target              fov  shift(x,y)
const KW = [
  [0.00, [2.55, 0.95, 9.4], [0.0, 0.74, 0.0], 27.5, .13, -.15],
  [0.50, [0.35, 0.62, 8.3], [0.0, 0.72, 0.0], 27.5, .12, -.15],
  [1.00, [3.9, 1.35, 6.3], [0.0, 0.85, 0.1], 32, .04, 0],
  [1.36, [6.3, 2.75, 6.1], [0.0, 0.95, 0.1], 44, .215, 0],
  [1.72, [6.8, 2.2, 2.4], [0.0, 1.0, 0.0], 51, .235, 0],
  [2.00, [4.9, 0.95, 3.4], [0.9, 0.55, 1.1], 30, .12, 0],
  [2.30, [6.1, 0.70, 3.35], [2.0, 0.42, 1.50], 21, .235, 0],
  [2.78, [6.3, 0.80, 2.60], [2.0, 0.42, 1.50], 21, .235, 0],
  [3.00, [3.1, 0.60, 2.6], [1.05, 0.42, 1.47], 25, .16, 0],
  [3.40, [2.9, 0.50, 2.75], [1.0, 0.41, 1.45], 20.5, .20, -.02],
  [3.78, [3.2, 0.74, 1.05], [1.0, 0.41, 1.42], 22, .18, 0],
  [4.00, [3.9, 1.25, -2.9], [0.2, 0.85, -0.6], 36, .10, 0],
  [4.34, [1.25, 0.46, -5.55], [0.0, 1.43, -1.5], 36, .21, 0],
  [4.76, [-0.35, 0.40, -5.35], [0.0, 1.43, -1.6], 35, .21, 0],
  [4.89, [-0.289, 1.57, -3.9], [-0.289, 1.67, -2.0], 44, .02, 0],
  [4.97, [-0.289, 1.675, -2.47], [-0.289, 1.675, -1.5], 46, 0, 0],
  [5.03, [-2.9, 0.72, 6.4], [0.0, 0.62, 0.3], 40, .19, -.05],
  [5.36, [2.9, 0.42, 6.2], [0.0, 0.62, 0.2], 37, .215, -.06],
  [5.70, [5.0, 1.15, 3.2], [0.0, 0.66, 0.0], 46, .235, -.05],
  [5.96, [0.6, 1.15, -7.2], [0.0, 1.25, 8.0], 66, 0, 0],
  [6.00, [15.0, 0.95, 0.2], [0.0, 0.72, 0.2], 17.5, 0, .05],
  [6.40, [15.0, 0.95, 0.24], [0.0, 0.78, 0.24], 17, 0, .04],
  [6.66, [15.0, 1.70, 0.32], [0.0, 1.72, 0.32], 20, 0, 0],
  [6.93, [15.0, 1.70, 0.32], [0.0, 1.72, 0.32], 20, 0, 0],
  [7.05, [6.4, 2.6, 6.6], [0.0, 0.55, 0.0], 32, .17, -.165],
  [7.97, [8.8, 2.0, 0.6], [0.0, 0.55, 0.0], 33, .17, -.165],
  [8.00, [0, 1.62, -0.7], [0, 1.34, -6], 42, 0, -.03],
  [8.97, [0, 1.62, -0.7], [0, 1.34, -6], 42, 0, -.03],
  [9.00, [1.9, 1.35, 11.0], [0.0, 1.9, 5.0], 42, .0, 0],
  [9.55, [2.4, 1.55, 18.2], [0.0, 3.45, 7.0], 38, .19, 0],
  [10.0, [2.4, 1.55, 18.2], [0.0, 3.45, 7.0], 38, .19, 0],
];
// Portrait screens get their own camera path: same story, framed tall, always inside the building.
const KP = [
  [0.00, [1.9, 1.15, 8.0], [0.0, 0.72, 0.0], 54, 0, -.21],
  [0.50, [1.1, 0.65, 7.7], [0.0, 0.72, 0.0], 52, 0, -.21],
  [1.00, [3.0, 1.40, 6.5], [0.0, 0.80, 0.1], 50, 0, -.18],
  [1.36, [4.2, 3.00, 6.5], [0.0, 0.85, 0.1], 73, 0, -.20],
  [1.72, [5.2, 2.60, 5.0], [0.0, 0.85, 0.0], 73, 0, -.20],
  [2.00, [4.5, 1.00, 4.6], [0.7, 0.55, 0.9], 50, 0, -.20],
  [2.30, [6.0, 0.75, 3.5], [1.95, 0.42, 1.50], 33, 0, -.24],
  [2.78, [6.2, 0.85, 2.8], [1.95, 0.42, 1.50], 33, 0, -.24],
  [3.00, [3.1, 0.60, 2.8], [1.05, 0.42, 1.47], 42, 0, -.20],
  [3.40, [2.75, 0.50, 2.95], [1.0, 0.41, 1.45], 37, 0, -.20],
  [3.78, [3.1, 0.70, 1.3], [1.0, 0.41, 1.42], 38, 0, -.20],
  [4.00, [3.9, 1.25, -2.9], [0.2, 0.85, -0.6], 58, 0, -.18],
  [4.34, [1.0, 0.50, -6.2], [0.0, 1.43, -1.5], 57, 0, -.20],
  [4.76, [-0.35, 0.42, -6.1], [0.0, 1.43, -1.6], 57, 0, -.20],
  [4.89, [-0.289, 1.57, -3.9], [-0.289, 1.67, -2.0], 54, 0, -.06],
  [4.97, [-0.289, 1.675, -2.51], [-0.289, 1.675, -1.5], 62, 0, 0],
  [5.03, [-1.6, 0.80, 6.6], [0.0, 0.62, 0.3], 50, 0, -.19],
  [5.36, [1.6, 0.50, 6.5], [0.0, 0.62, 0.2], 57, 0, -.19],
  [5.70, [3.0, 1.20, 5.6], [0.0, 0.66, 0.0], 66, 0, -.19],
  [5.96, [0.6, 1.15, -7.2], [0.0, 1.25, 8.0], 66, 0, 0],
  [6.00, [15.0, 0.95, 0.2], [0.0, 0.72, 0.2], 41, 0, 0],
  [6.40, [15.0, 0.95, 0.24], [0.0, 0.78, 0.24], 40, 0, 0],
  [6.66, [15.0, 1.70, 0.32], [0.0, 1.72, 0.32], 42, 0, 0],
  [6.93, [15.0, 1.70, 0.32], [0.0, 1.72, 0.32], 42, 0, 0],
  [7.05, [3.6, 2.40, 7.4], [0.0, 0.55, 0.0], 60, 0, -.32],
  [7.97, [-3.2, 2.00, 7.6], [0.0, 0.55, 0.0], 60, 0, -.32],
  [8.00, [0, 1.62, -0.7], [0, 1.50, -6], 64, 0, -.13],
  [8.97, [0, 1.62, -0.7], [0, 1.50, -6], 64, 0, -.13],
  [9.00, [1.0, 1.35, 11.0], [0.0, 1.9, 5.0], 62, 0, -.10],
  [9.55, [1.2, 1.60, 24.0], [0.0, 3.0, 7.0], 64, 0, -.29],
  [10.0, [1.2, 1.60, 24.0], [0.0, 3.0, 7.0], 64, 0, -.29],
];
// the finished set seen on the car, blended in from the wheel builder
const FIT = { wide: [[6.35, 0.78, 2.55], [0.0, 0.62, 0.10], 41, .215, -.01], tall: [[6.35, 1.00, 3.0], [0.0, 0.62, 0.05], 71, 0, -.24] };
const CUTS = [4.97, 5.96, 6.965, 7.97, 8.97];
// the wheel and brake scenes look at the front axle, the dive aims down the left tailpipe
const AXLE = -.25, LIFT = 1.06;
for (const K of [KW, KP]) for (const k of K) if (k[0] >= 2 && k[0] < 3.9) { k[1][2] += AXLE; k[2][2] += AXLE; k[1][1] -= .03; k[2][1] -= .07; }
const cat = (a, b, c, d, t) => { const u = t * t, v = u * t; return .5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * u + (-a + 3 * b - 3 * c + d) * v); };

export class Director {
  constructor(cam) { this.cam = cam; this.pos = new THREE.Vector3(); this.tgt = new THREE.Vector3(); this.pose = { p: [0, 0, 0], t: [0, 0, 0], f: 35, x: 0, y: 0 }; this.intro = 0; this.mx = 0; this.my = 0; this.t = 0; }
  sample(T, tall) {
    const K = tall ? KP : KW; let i = 0; while (i < K.length - 2 && T >= K[i + 1][0]) i++;
    const cutAt = (a, b) => CUTS.some((c) => c > a - 1e-3 && c < b + 1e-3 && b - a < .08); // scene cuts never interpolate across
    const k1 = K[i], k2 = K[i + 1]; const k0 = i > 0 && !cutAt(K[i - 1][0], k1[0]) ? K[i - 1] : k1, k3 = i < K.length - 2 && !cutAt(k2[0], K[i + 2][0]) ? K[i + 2] : k2;
    let t = clamp((T - k1[0]) / (k2[0] - k1[0])); if (cutAt(k1[0], k2[0])) t = T >= CUTS.find((c) => c > k1[0] - 1e-3 && c < k2[0] + 1e-3) ? 1 : 0;
    const o = this.pose; for (let n = 0; n < 3; n++) { o.p[n] = cat(k0[1][n], k1[1][n], k2[1][n], k3[1][n], t); o.t[n] = cat(k0[2][n], k1[2][n], k2[2][n], k3[2][n], t); } const e = t * t * (3 - 2 * t); o.f = lerp(k1[3], k2[3], e); o.x = lerp(k1[4], k2[4], e); o.y = lerp(k1[5], k2[5], e); return o;
  }
  state(T, live) {
    const s = {}; const w = this.world = T < 4.97 ? 'haus' : T < 5.96 ? 'tunnel' : T < 7.97 ? 'studio' : T < 8.97 ? 'gallery' : 'haus';
    s.explode = win(1.10, 1.44, 1.70, 1.97, T); s.pull = win(2.03, 2.24, 3.9, 4.0, T) * (1 - (live.fit || 0)); s.wheelOn = T < 4 ? 1 - ss(2.86, 3.08, T) : ss(4.0, 4.02, T); if (T >= 4.0) s.pull = 0;
    s.hot = win(3.08, 3.42, 3.82, 4.0, T); s.lift = LIFT * win(4.02, 4.26, 9.0, 9.0001, T); if (T >= 4.97) s.lift = 0; s.posts = T < 4.97 ? ss(3.92, 4.1, T) : 0;
    s.ghost = -10; if (T > 4.12 && T < 4.97) s.ghost = lerp(-2.6, 2.8, ss(4.12, 4.36, T)); if (T > 6.38 && T < 6.965) s.ghost = lerp(2.6, 2.62, 0); s.ghostI = 1; s.edge = T > 4.12 && T < 4.97 ? 1 - .82 * ss(4.34, 4.40, T) : 1; s.dive = T < 4.97 ? ss(4.82, 4.95, T) : 0;
    if (w === 'studio' && T < 6.965) { s.ghost = lerp(-2.6, 2.7, ss(6.36, 6.60, T)); s.ghostI = 0; }
    s.exh = T < 4.97 ? ss(4.1, 4.2, T) : 0; s.steer = T < 1 ? .42 - .42 * ss(.5, 1, T) - .0 : T < 2 ? 0 : w === 'tunnel' ? Math.sin(this.t * .5) * .05 : w === 'studio' && T > 6.965 ? .35 : 0;
    s.head = w === 'studio' ? .25 : 1; s.tail = win(3.95, 4.05, 4.9, 4.97, T) * .7 + (w === 'tunnel' ? .8 : .15); if (T < .02) s.head = live.head;
    s.shutter = T < 9 ? live.shutter : 1 - ss(9.5, 9.86, T); s.rain = T >= 8.97 ? 1 : (T < .02 ? live.rain : 0); s.wheelSpeed = w === 'tunnel' ? 34 + live.boost * 40 : T > 3 && T < 4 ? 16 * s.hot : 0;
    s.lights = T >= 8.97 ? 1 - .92 * ss(9.62, 9.9, T) : live.lights; s.flick = live.flick; s.key = T > 3 && T < 4 ? lerp(1, .25, s.hot) : 1; s.sign = T >= 8.97 ? 1 : live.sign; s.neon = live.neon; s.sign2 = T >= 8.97 ? .5 * (1 - ss(9.6, 9.86, T)) : live.lights;
    s.reveal = ss(6.10, 6.36, T); s.letters = ss(6.56, 6.80, T); s.markLift = ss(6.44, 6.70, T);
    s.speed = w === 'tunnel' ? 26 + live.boost * 46 + 60 * ss(5.8, 5.96, T) : 0; s.gal = clamp((T - 8.06) / .84); s.shake = 0;
    // cut flashes
    s.flash = 0; s.flashC = 0; for (const c of CUTS) { const d = Math.abs(T - c); const hot = c === 5.96; const f = 1 - ss(0, hot ? .035 : .022, d); if (f > s.flash) { s.flash = f; s.flashC = hot || c === 6.965 ? 1 : 0; } }
    if (T >= 5.96 && T < 6.1) s.flash = Math.max(s.flash, 1 - ss(5.965, 6.05, T)), s.flashC = 1;
    return s;
  }
  update(T, dt, live, mouse, aspect, reduced) {
    this.t += dt; const tall = aspect < .95, o = this.sample(T, tall), c = this.cam; const k = live.intro; // 0 = outside the shutter, 1 = scroll-driven
    const P = this.pos.fromArray(o.p), G = this.tgt.fromArray(o.t); let f = o.f, sx = o.x, sy = o.y;
    if (live.fit > .002 && T > 2 && T < 3) { const F = tall ? FIT.tall : FIT.wide, e = live.fit * live.fit * (3 - 2 * live.fit); (this.fp ||= new THREE.Vector3()).fromArray(F[0]); P.lerp(this.fp, e); this.fp.fromArray(F[1]); G.lerp(this.fp, e); f = lerp(f, F[2], e); sx = lerp(sx, F[3], e); sy = lerp(sy, F[4], e); }
    if (k < 1 && T < .9) { const e = k; P.set(P.x * e * e, lerp(1.55, P.y, e), lerp(tall ? 24 : 16.2, P.z, e)); G.set(lerp(0, G.x, e), lerp(tall ? 3.4 : 2.95, G.y, e), lerp(7, G.z, e)); f = lerp(tall ? 60 : 37, f, e); sx *= e; sy *= e; }
    if (this.world === 'studio' && T >= 6.965) { const q = clamp((live.tall - 1.2) / .5); P.sub(G).multiplyScalar((tall ? 1.12 : 1) + .13 * q).add(G); G.y += .17 * q; P.y += .17 * q; }
    // handheld drift + pointer parallax
    const m = reduced ? 0 : 1; this.mx = lerp(this.mx, mouse.x * m, 1 - Math.exp(-3.5 * dt)); this.my = lerp(this.my, mouse.y * m, 1 - Math.exp(-3.5 * dt)); const dist = P.distanceTo(G), a = Math.min(dist, 7) * .035;
    const fwd = G.clone().sub(P).normalize(), right = new THREE.Vector3().crossVectors(fwd, new THREE.Vector3(0, 1, 0)).normalize(); const still = this.world === 'studio' && T < 6.965 ? .35 : T > 4.8 && T < 4.97 ? 1 - ss(4.82, 4.93, T) : 1;
    P.addScaledVector(right, this.mx * a * still); P.y = Math.max(.12, P.y - this.my * a * .6 * still); if (m) { P.x += Math.sin(this.t * .43) * .018 * still; P.y += Math.sin(this.t * .61) * .012 * still; }
    if (this.world === 'tunnel' && m) { const b = .006 + live.boost * .016; P.x += Math.sin(this.t * 31) * b; P.y = Math.max(.1, P.y + Math.sin(this.t * 37.7) * b); }
    // squarer landscape screens: widen first, then dolly back, but never through a wall
    const ref = this.world === 'gallery' ? 1.05 : this.world === 'studio' && T < 6.965 ? 1.62 : 1.38; let half = Math.tan(THREE.MathUtils.degToRad(f / 2));
    if (!tall && aspect < ref) { const need = half * ref / aspect, cap = Math.max(half, Math.tan(THREE.MathUtils.degToRad(this.world === 'studio' && T < 6.965 ? 14 : 27))); const got = Math.min(need, cap); if (need > got) P.sub(G).multiplyScalar(need / got).add(G); half = got; P.y = Math.max(.12, P.y); if (T < 4.97) { P.x = clamp(P.x, -6.6, 6.6); P.z = Math.max(-8.4, P.z); } }
    c.position.copy(P); c.lookAt(G); c.fov = THREE.MathUtils.radToDeg(2 * Math.atan(half)) * (1 + live.boost * (this.world === 'tunnel' ? .16 : 0)); c.aspect = aspect;
    const vx = sx, vy = sy; const W = 1000 * aspect; c.setViewOffset(W, 1000, -vx * W, -vy * 1000, W, 1000); /* also sets cam.aspect, so the full size must carry it */ c.updateProjectionMatrix(); c.updateMatrixWorld(); this.focus = P.distanceTo(G); return o;
  }
}
