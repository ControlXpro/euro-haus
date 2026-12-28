import * as THREE from 'three';
import { buildLogo } from './logo3d.js';
import { NOISE, PAL, clamp } from './util.js';

const DOOR_W = 6.6, DOOR_H = 3.9, FRONT = 7;
/** trapezoid roofing profile, like the cladding on the real building */
function cladding(w, h, pitch = .26, deep = .055) {
  const n = Math.round(w / pitch), pos = [], idx = []; const prof = [[0, 0], [.32, 0], [.42, 1], [.86, 1], [.96, 0]];
  const pts = []; for (let i = 0; i < n; i++) for (const [a, b] of prof) pts.push([-w / 2 + (i + a) * pitch, b * deep]); pts.push([w / 2, 0]);
  for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], k = pos.length / 3; pos.push(a[0], 0, a[1], b[0], 0, b[1], b[0], h, b[1], a[0], h, a[1]); idx.push(k, k + 1, k + 2, k, k + 2, k + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const glowTex = () => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.25, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); };

export class Haus {
  constructor({ low }) {
    const G = this.g = new THREE.Group(); this.low = low; const tex = this.tex = glowTex();
    const clad = this.clad = new THREE.MeshStandardMaterial({ color: '#23202c', metalness: .72, roughness: .38, side: THREE.DoubleSide }); const frame = new THREE.MeshStandardMaterial({ color: '#0c0b10', metalness: .6, roughness: .5 });
    const wall = (w, h, x, y, z, ry) => { const m = new THREE.Mesh(cladding(w, h), clad); m.position.set(x, y, z); m.rotation.y = ry; G.add(m); return m; };
    // interior
    wall(14.4, 5.6, 0, 0, -9, 0); wall(16, 5.6, -7.2, 0, -1, Math.PI / 2); wall(16, 5.6, 7.2, 0, -1, -Math.PI / 2);
    const roof = new THREE.Mesh(cladding(16, 14.4, .4, .07), clad); roof.rotation.set(Math.PI / 2, 0, Math.PI / 2); roof.position.set(7.2, 5.5, -1); G.add(roof);
    for (const z of [-7, -4, -1, 2, 5]) { const b = new THREE.Mesh(new THREE.BoxGeometry(14.4, .26, .14), frame); b.position.set(0, 5.18, z); G.add(b); }
    // facade around the door
    const side = (18 - DOOR_W) / 2; for (const s of [-1, 1]) wall(side, 7.4, s * (DOOR_W / 2 + side / 2), 0, FRONT, 0); wall(DOOR_W, 7.4 - DOOR_H, 0, DOOR_H, FRONT, 0);
    const box = (w, h, d, x, y, z, m = frame) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); G.add(b); return b; };
    box(.22, DOOR_H, .3, -DOOR_W / 2 - .02, DOOR_H / 2, FRONT + .05); box(.22, DOOR_H, .3, DOOR_W / 2 + .02, DOOR_H / 2, FRONT + .05); box(DOOR_W + .5, .5, .5, 0, DOOR_H + .2, FRONT + .02);
    box(18.4, .16, .3, 0, 7.45, FRONT + .02);
    // roller shutter
    this.N = Math.ceil(DOOR_H / .105) + 1; const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.quadraticCurveTo(.05, .02, .045, .05); sh.quadraticCurveTo(.04, .092, 0, .1); sh.lineTo(-.012, .1); sh.lineTo(-.012, 0);
    const sg = new THREE.ExtrudeGeometry(sh, { depth: DOOR_W - .2, bevelEnabled: false, curveSegments: 5 }); sg.rotateY(-Math.PI / 2); sg.translate(DOOR_W / 2 - .1, 0, 0);
    this.slatMat = new THREE.MeshStandardMaterial({ color: '#b9b5a4', metalness: .3, roughness: .46, side: THREE.DoubleSide }); this.slats = new THREE.InstancedMesh(sg, this.slatMat, this.N); this.slats.frustumCulled = false; G.add(this.slats);
    this.bar = box(DOOR_W - .15, .12, .09, 0, .06, FRONT - .12, frame); this.shutter = -1; this.setShutter(0);
    // signs
    this.letterMat = new THREE.MeshStandardMaterial({ color: '#e9e5d8', metalness: .2, roughness: .4, emissive: '#fff2dc', emissiveIntensity: .0 });
    this.sign = buildLogo({ scale: .0058, letterMat: this.letterMat, glow: 0, depth: 16 }); this.sign.g.position.set(0, 5.72, FRONT + .12); G.add(this.sign.g);
    this.sign2 = buildLogo({ scale: .0066, letterMat: this.letterMat, glow: 0, depth: 14 }); this.sign2.g.position.set(-2.0, 2.72, -8.82); G.add(this.sign2.g);
    this.halo = []; for (const [x, y, z, w, h] of [[0, 5.85, FRONT + .09, 11, 4.2], [0, 3.3, -8.9, 15, 6.5]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, color: '#ff6a24', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })); m.position.set(x, y, z); G.add(m); this.halo.push(m); }
    // ceiling light bars
    this.bars = []; for (const x of [-4.6, -2.3, 0, 2.3, 4.6]) { const m = new THREE.Mesh(new THREE.BoxGeometry(.09, .05, 11.5), new THREE.MeshBasicMaterial({ color: '#000', toneMapped: false })); m.position.set(x, 4.98, -1.6); G.add(m); this.bars.push(m); }
    // light shafts falling from the bars
    this.shaftU = { uT: { value: 0 }, uI: { value: 0 } }; const sm = new THREE.ShaderMaterial({ uniforms: this.shaftU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, vertexShader: 'varying vec2 vUv;varying vec3 vW;void main(){vUv=uv;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}', fragmentShader: `varying vec2 vUv;varying vec3 vW;uniform float uT,uI;${NOISE}void main(){float a=pow(clamp(vUv.y,0.,1.),1.6)*smoothstep(0.,.18,vUv.x)*smoothstep(1.,.82,vUv.x);float n=fbm(vec2(vW.z*.5+uT*.06,vW.y*.7-uT*.05));gl_FragColor=vec4(vec3(1.,.86,.7)*a*(.25+n)*.05*uI,1.);}` });
    for (const x of [-4.6, -2.3, 2.3, 4.6]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(11.5, 4.9), sm); m.rotation.y = Math.PI / 2; m.position.set(x, 2.5, -1.6); m.layers.set(1); G.add(m); }
    // two-post lift, rises out of the floor when needed
    this.lift = new THREE.Group(); const org = new THREE.MeshStandardMaterial({ color: '#e8520f', metalness: .2, roughness: .42 });
    for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(.26, 3.6, .34), frame); p.position.set(s * 2.05, 1.8, .15); this.lift.add(p); const st = new THREE.Mesh(new THREE.BoxGeometry(.02, 3.2, .1), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff5a14').multiplyScalar(.55) })); st.position.set(s * 1.91, 1.8, .15); this.lift.add(st); }
    this.arms = new THREE.Group(); for (const s of [-1, 1]) for (const z of [-.75, 1.0]) { const a = new THREE.Mesh(new THREE.BoxGeometry(1.15, .075, .12), org); a.position.set(s * 1.42, .1, .15 + (z - .15) * .55); a.rotation.y = s * (z > 0 ? 1 : -1) * .62; this.arms.add(a); const pad = new THREE.Mesh(new THREE.CylinderGeometry(.07, .07, .07, 20), frame); pad.position.set(s * .95, .15, z); this.arms.add(pad); } this.lift.add(this.arms); G.add(this.lift);
    // dust + rain
    const D = low ? 160 : 420, dp = new Float32Array(D * 3); for (let i = 0; i < D; i++) { dp[i * 3] = (Math.random() - .5) * 13; dp[i * 3 + 1] = Math.random() * 4.6; dp[i * 3 + 2] = Math.random() * 15 - 8.5; } const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(dp, 3));
    this.dustU = { uT: this.shaftU.uT, uI: { value: 0 }, uS: { value: 1 } }; const dm = new THREE.ShaderMaterial({ uniforms: this.dustU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'uniform float uT,uS;varying float a;void main(){vec3 p=position;p.y=mod(p.y+uT*.05+sin(p.x*3.+uT*.2)*.1,4.6);p.x+=sin(uT*.13+p.z)*.3;vec4 m=viewMatrix*vec4(p,1.);a=smoothstep(14.,3.,-m.z)*smoothstep(.3,1.4,-m.z);gl_PointSize=uS*(9./-m.z);gl_Position=projectionMatrix*m;}', fragmentShader: 'varying float a;uniform float uI;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(vec3(1.,.8,.6)*smoothstep(.5,.0,d)*a*uI*.5,1.);}' }); const dust = new THREE.Points(dg, dm); dust.layers.set(1); dust.frustumCulled = false; G.add(dust);
    const R = low ? 350 : 1100, rp = new Float32Array(R * 6), rk = new Float32Array(R * 2); for (let i = 0; i < R; i++) { const x = (Math.random() - .5) * 24, z = FRONT + .7 + Math.random() * 11, y = Math.random() * 10; rp.set([x, y, z, x, y, z], i * 6); rk[i * 2 + 1] = 1; } const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(rp, 3)); rg.setAttribute('k', new THREE.BufferAttribute(rk, 1));
    this.rainU = { uT: this.shaftU.uT, uI: { value: 1 } }; const rm = new THREE.ShaderMaterial({ uniforms: this.rainU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'attribute float k;uniform float uT;varying float a;void main(){vec3 p=position;float s=11.+fract(p.x*7.3)*5.;p.y=mod(p.y-uT*s,10.)+k*.42;p.x+=k*.03;a=k;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}', fragmentShader: 'varying float a;uniform float uI;void main(){gl_FragColor=vec4(vec3(.75,.78,.9)*a*.17*uI,1.);}' }); this.rain = new THREE.LineSegments(rg, rm); this.rain.layers.set(1); this.rain.frustumCulled = false; G.add(this.rain);
    // practical lights
    this.key = new THREE.SpotLight('#ffe9d0', 0, 22, .75, .9, 1.4); this.key.position.set(3.4, 4.8, 4.5); this.key.target.position.set(0, .4, .4); G.add(this.key, this.key.target);
    this.rim = new THREE.PointLight('#ff5a1a', 0, 13, 1.7); this.rim.position.set(0, 2.7, -7.6); G.add(this.rim); this.out = new THREE.PointLight('#ff7a34', 0, 16, 1.5); this.out.position.set(0, 5.6, 10.2); G.add(this.out);
  }
  setShutter(p) {
    if (Math.abs(p - this.shutter) < 1e-4) return; this.shutter = p; const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), R = .24;
    for (let i = 0; i < this.N; i++) { const y = i * .105 + p * (DOOR_H + .15); let a = 0, z = FRONT - .12, yy = y; const over = y - DOOR_H - .02; if (over > 0) { a = over / R; const r = R - a * .012; yy = DOOR_H + .02 + Math.sin(a) * r; z = FRONT - .12 - R + Math.cos(a) * r; } v.set(0, yy, z); q.setFromEuler(e.set(-a, 0, 0)); m.compose(v, q, over > 7.2 ? one.clone().multiplyScalar(0) : one); this.slats.setMatrixAt(i, m); }
    this.slats.instanceMatrix.needsUpdate = true; this.bar.position.y = .06 + p * DOOR_H;
  }
  update(dt, s) {
    this.shaftU.uT.value += dt; this.setShutter(s.shutter); const l = s.lights;
    this.bars.forEach((b, i) => b.material.color.setRGB(1, .93, .84).multiplyScalar(2.6 * clamp(l * 1.6 - i * .15) * s.flick)); this.shaftU.uI.value = l; this.dustU.uI.value = l;
    this.key.intensity = 70 * l * s.key; this.rim.intensity = 34 * s.sign2; this.out.intensity = 30 * s.sign;
    this.sign.u.uGlow.value = 1.7 * s.sign * s.neon; this.sign2.u.uGlow.value = 1.55 * s.sign2; this.letterMat.emissiveIntensity = .34 * Math.max(s.sign, s.sign2); this.halo[0].material.opacity = .34 * s.sign * s.neon; this.halo[1].material.opacity = .26 * s.sign2;
    this.rain.visible = s.rain > .01; this.rainU.uI.value = s.rain; this.lift.position.y = (s.posts - 1) * 3.7; this.lift.visible = s.posts > .01; this.arms.position.y = s.lift;
  }
}
