import * as THREE from 'three';
import { NOISE, PAL, ss, clamp } from './util.js';
import { buildRim, rimR, capTexture, buildTyre, tyreTexture, discGeo, buildCaliper } from './wheels.js';
import { buildInside } from './inside.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { WHEELS, WHEEL_START } from '../data.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
// where each panel travels in the exploded view: metres moved, start time, turn, pivot. Car facing +z
const EXPLODE = {
  BodyHood: [V3(0, .66, .50), .00, V3(-.30, 0, 0), V3(0, .74, 1.36)], BodyEngineCover: [V3(0, .84, -.30), .10, V3(.16, 0, 0), V3(0, 1.0, -.66)], BodyWing: [V3(0, .62, -.80), .04], BodyWindshield: [V3(0, .86, .34), .08],
  BodyShell: [V3(0, .40, 0), .22], BodyDoorL: [V3(.50, .16, .02), .05, V3(.92, 0, -.10), V3(.92, .62, .82)], BodyDoorR: [V3(-.50, .16, .02), .05, V3(.92, 0, .10), V3(-.92, .62, .82)],
  BodyLip: [V3(0, 0, .56), .02], BodySkirtL: [V3(.46, 0, 0), .10], BodySkirtR: [V3(-.46, 0, 0), .10], BodyDiffuser: [V3(0, 0, -.62), .06], BodyHeadlights: [V3(0, .16, .66), .12], BodyTail: [V3(0, .16, -.66), .12], BodyTips: [V3(0, .02, -.44), .16], BodyFloor: [V3(0, 0, 0), 0],
  WheelFrontL: [V3(.62, 0, 0), .12], WheelFrontR: [V3(-.62, 0, 0), .12], WheelRearL: [V3(.62, 0, 0), .18], WheelRearR: [V3(-.62, 0, 0), .18],
};
/** nose and tail of the car, and its axles */
export const NOSE = 2.46, TAIL = -2.46;

function carbonTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) {
    const over = ((i + j) & 3) < 2; const g = over ? x.createLinearGradient(i * 8, 0, i * 8 + 8, 0) : x.createLinearGradient(0, j * 8, 0, j * 8 + 8);
    g.addColorStop(0, over ? '#2a2a2e' : '#0c0c0e'); g.addColorStop(.5, over ? '#4a4a50' : '#1a1a1d'); g.addColorStop(1, over ? '#2a2a2e' : '#0c0c0e');
    x.fillStyle = g; x.fillRect(i * 8, j * 8, 8, 8);
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

/** a mesh with its own transform baked in, so shaders can work in metres */
function bake(o, M, mat) { const g = new THREE.BufferGeometry(), src = o.geometry, p = src.attributes.position, n = src.attributes.normal, P = new Float32Array(p.count * 3), N = new Float32Array(p.count * 3), v = V3(0, 0, 0), q = new THREE.Matrix3().getNormalMatrix(M); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(M).toArray(P, i * 3); v.fromBufferAttribute(n, i).applyMatrix3(q).normalize().toArray(N, i * 3); } g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setIndex(src.index); const m = new THREE.Mesh(g, mat); m.name = o.name; return m; }

/** shared by every car on the site: dissolve plane, paint wipe, carbon weave, tyre print, glowing disc */
export function patchMaterial(mat, kind, U) {
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, mat.userData.u || {}); const gz = kind === 'in' ? 'uGhostIn' : 'uGhostZ';
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vCar;varying vec3 vObj;varying vec3 vObN;uniform mat4 uCarInv;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvCar=(uCarInv*modelMatrix*vec4(transformed,1.)).xyz;vObj=transformed;vObN=normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vCar;varying vec3 vObj;varying vec3 vObN;uniform float uGhostZ,uGhostIn,uFlip,uPaintZ,uHot,uT,uEdge;uniform vec3 uColA,uColB,uTyC,uTyM;uniform sampler2D uCarb;${kind === 'cloth' ? 'uniform sampler2D uLogo;' : ''}${NOISE}`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
 float nz=(vnoise(vCar.xy*9.+vCar.z*5.)-.5)*.16;float gE=(vCar.z-${gz}+nz)*uFlip;if(gE<0.)discard;`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${kind === 'paint' ? 'float pE=vCar.z-uPaintZ+nz*.4;diffuseColor.rgb=mix(uColB,uColA,step(pE,0.));' : ''}${kind === 'carbon' ? 'vec3 cw=pow(abs(normalize(vObN)),vec3(6.));cw/=cw.x+cw.y+cw.z;diffuseColor.rgb=(texture2D(uCarb,vObj.zy*24.).rgb*cw.x+texture2D(uCarb,vObj.xz*24.).rgb*cw.y+texture2D(uCarb,vObj.xy*24.).rgb*cw.z);' : ''}${kind === 'cloth' ? 'float cs=sign(vCar.x);vec2 lq=vec2(.5-cs*(vCar.z+.10)/2.3,(vCar.y-.56)/.72+.5);float lg=texture2D(uLogo,lq).r*step(0.,lq.x)*step(lq.x,1.)*step(0.,lq.y)*step(lq.y,1.)*smoothstep(.55,.75,abs(vCar.x));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.84,.80,.68),lg*.94);' : ''}${kind === 'tyre' ? 'vec3 tk=sampledDiffuseColor.rgb;diffuseColor.rgb=mix(vec3(.021)+tk.b*.012,uTyC,max(tk.r*uTyM.x,tk.g*uTyM.y)*.92);' : ''}${kind === 'disc' ? 'float dr=length(vObj.yz);float da=atan(vObj.y,vObj.z);float dv=(dr-.545)/.088;float du=da/6.2831853*42.+floor(dv)*.36;vec2 dc=vec2((fract(du)-.5)*.1496*dr,(fract(dv)-.5)*.088);float hole=(1.-smoothstep(.0165,.0215,length(dc)))*step(.545,dr)*step(dr,.975);float vent=step(.988,dr)*step(.45,fract(da*9.));hole=max(hole,vent);diffuseColor.rgb=vec3(.42,.41,.40)*(.86+.14*sin(dr*260.))*(1.-.93*hole);' : ''}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
 vec3 hot=mix(vec3(1.,.12,.02),vec3(1.,.55,.12),clamp(vCar.y,0.,1.));
 totalEmissiveRadiance+=hot*smoothstep(.09,0.,gE)*3.6*uEdge*step(-9.,${gz});
 ${kind === 'paint' ? 'totalEmissiveRadiance+=hot*(exp(-abs(pE)*26.)*4.+exp(-abs(pE)*5.)*.3)*uEdge;' : ''}
 ${kind === 'disc' ? 'float band=smoothstep(.50,.80,dr)*(1.-.62*smoothstep(.90,1.,dr));float hr=uHot*(.16+.80*band+.13*(vnoise(vec2(da*2.5,dr*9.-uT*.2))-.5)+.03*sin(dr*210.));totalEmissiveRadiance+=mix(mix(vec3(.16,.004,.0),vec3(.82,.075,.006),smoothstep(.15,.62,hr)),vec3(1.05,.235,.022),smoothstep(.58,1.02,hr))*smoothstep(.05,.5,hr)*(1.-.86*hole);' : ''}`);
  };
  mat.customProgramCacheKey = () => 'eh-' + kind; mat.needsUpdate = true; return mat;
}
let weave; export const carUniforms = () => ({ uGhostZ: { value: -10 }, uGhostIn: { value: -10 }, uFlip: { value: 1 }, uPaintZ: { value: -10 }, uColA: { value: new THREE.Color('#8d9094') }, uColB: { value: new THREE.Color('#ff5a14') }, uCarInv: { value: new THREE.Matrix4() }, uHot: { value: 0 }, uT: { value: 0 }, uEdge: { value: 1 }, uTyC: { value: new THREE.Color('#fff') }, uTyM: { value: V3(1, 0, 1) }, uCarb: { value: weave ||= carbonTexture() } });
/** one look for paint, carbon, glass and lamps, whichever file the car came from */
export const looks = (patch) => { const P = (o) => new THREE.MeshPhysicalMaterial(o), S = (o) => new THREE.MeshStandardMaterial(o); return {
  'Paint 1': () => patch(P({ color: '#fff', metalness: .55, roughness: .34, clearcoat: 1, clearcoatRoughness: .025, envMapIntensity: 1.15 }), 'paint'),
  'Paint 2': () => patch(P({ color: '#fff', metalness: .35, roughness: .42, clearcoat: 1, clearcoatRoughness: .05 }), 'carbon'),
  Glass: () => patch(P({ color: '#06070a', metalness: 0, roughness: .02, transparent: true, opacity: .74, envMapIntensity: 1.5, clearcoat: 1, clearcoatRoughness: 0 })),
  Lens: () => patch(P({ color: '#101216', metalness: 0, roughness: .02, transparent: true, opacity: .30, envMapIntensity: 1.3, clearcoat: 1, clearcoatRoughness: 0 })),
  Headlight: () => patch(S({ color: '#fff', emissive: '#fff4e6', emissiveIntensity: 0, roughness: .4 })), Brakelight: () => patch(S({ color: '#b00c06', emissive: '#ff1606', emissiveIntensity: .6, roughness: .35 })), Signallight: () => patch(S({ color: '#a84208', emissive: '#ff6a10', emissiveIntensity: .12, roughness: .35 })),
}; };

export class Car {
  constructor(gltf) {
    this.root = new THREE.Group(); this.U = carUniforms(); this.drop = this.dropTo = 0; this.track = this.trackTo = 0; this.yaw = 0; this.burst = 0;
    this.patch = (m, kind = 'std') => patchMaterial(m, kind, this.U); this.parts(gltf.scene); this.wheels(); this.rims(); this.inside(); this.ghosts(); this.setWheels(WHEEL_START);
  }
  parts(src) {
    src.updateMatrixWorld(true); const R = this.R = {}, L = looks(this.patch), m4 = new THREE.Matrix4(), c0 = V3(0, 0, 0); const top = src.getObjectByName('Car');
    const mat = (m) => R[m.name] ||= L[m.name] ? L[m.name]() : this.patch(new THREE.MeshStandardMaterial({ color: m.color, metalness: m.metalness, roughness: m.roughness })); for (const n in L) mat({ name: n });
    this.ex = []; this.wh = {}; this.back = []; const under = this.patch(new THREE.MeshStandardMaterial({ color: '#131216', metalness: .35, roughness: .6, side: THREE.BackSide }));
    for (const c of top.children) {
      const e = EXPLODE[c.name]; if (!e) continue; const wheel = c.name.startsWith('Wheel'), g = new THREE.Group(); g.name = c.name; if (wheel) { c.getWorldPosition(c0); g.position.copy(c0); }
      const parts = {}; c.traverse((o) => { if (!o.isMesh) return; m4.copy(o.matrixWorld); if (wheel) m4.premultiply(new THREE.Matrix4().makeTranslation(-c0.x, -c0.y, -c0.z)); const b = bake(o, m4, mat(o.material)); if (wheel) { let k = o, n = ''; while (k && k !== c) { n += k.name; k = k.parent; } parts[/Pad/.test(n) ? 'pad' : 'rim'] = b; } else if (/^Paint/.test(o.material.name)) { const k = new THREE.Mesh(b.geometry, under); k.visible = false; b.add(k); this.back.push(k); } g.add(b); });
      this.root.add(g); this.ex.push({ o: g, base: g.position.clone(), d: e[0], t: e[1], r: e[2], v: e[3] }); if (wheel) this.wh[c.name] = { g, ...parts, R: c.userData.R, W: c.userData.W };
    }
    this.headMat = R.Headlight; this.tailMat = R.Brakelight; this.tips = this.root.getObjectByName('BodyTips'); if (R.Brake) { R.Brake.emissive.set('#fff'); R.Brake.emissiveIntensity = 0; R.Brake.roughness = .26; R.Brake.metalness = .1; R.Brake.envMapIntensity = 1.5; } if (R.Tip) R.Tip.side = THREE.DoubleSide; if (R.Rim1) R.Rim1.envMapIntensity = 1.35;
  }
  wheels() {
    this.w = []; const X = V3(1, 0, 0), dg = discGeo(), box = new THREE.Box3(); this.R.Disc = this.patch(new THREE.MeshStandardMaterial({ color: '#fff', metalness: .9, roughness: .42 }), 'disc'); this.R.Tread = this.patch(new THREE.MeshStandardMaterial({ color: '#141416', metalness: 0, roughness: .86 })); const hat = this.patch(new THREE.MeshStandardMaterial({ color: '#2a2a2e', metalness: .9, roughness: .4 })), sideM = {}, bolt = this.patch(new THREE.MeshStandardMaterial({ color: '#77757a', metalness: 1, roughness: .3 })), cal = [.200, .190].map((r) => { const q = buildCaliper(r); return [mergeGeometries(q.paint), mergeGeometries(q.metal)]; });
    for (const n of ['WheelFrontL', 'WheelFrontR', 'WheelRearL', 'WheelRearR']) {
      const q = this.wh[n], s = /L$/.test(n) ? 1 : -1, front = /Front/.test(n), reach = (m) => { m.geometry.computeBoundingBox(); box.copy(m.geometry.boundingBox); return s > 0 ? [box.max.x, -box.min.x] : [-box.min.x, box.max.x]; };
      const [f, b] = reach(q.rim), r0 = q.rim.geometry.boundingBox.max.y, [pf] = reach(q.pad), rd = front ? .200 : .190, dx = s * (pf - .052), ax = front ? 'f' : 'r';
      const disc = new THREE.Group(), d = new THREE.Mesh(dg, this.R.Disc); d.scale.setScalar(rd); disc.add(d); const h = new THREE.Mesh(new THREE.CylinderGeometry(.088, .104, .046, 40).rotateZ(-s * Math.PI / 2), hat); h.position.x = s * .012; disc.add(h); disc.position.x = dx; q.pad.removeFromParent(); q.pad = new THREE.Group(); q.pad.add(new THREE.Mesh(cal[front ? 0 : 1][0], this.R.Brake), new THREE.Mesh(cal[front ? 0 : 1][1], bolt)); q.pad.position.x = dx; q.pad.rotation.set(0, 0, 0); q.pad.scale.set(s, 1, front ? -1 : 1); q.pad.rotation.x = front ? .16 : -.16; q.g.add(q.pad);
      sideM[ax] ||= this.patch(Object.assign(new THREE.MeshStandardMaterial({ color: '#fff', metalness: 0, roughness: .74, map: tyreTexture(30) }), { name: 'Tireside' }), 'tyre'); const tyre = new THREE.Group(), side = new THREE.Mesh(new THREE.BufferGeometry(), sideM[ax]), tread = new THREE.Mesh(new THREE.BufferGeometry(), this.R.Tread); tyre.add(side, tread); q.g.add(disc, tyre);
      this.w.push({ g: q.g, front, side: s, axis: X, R: q.R, W: q.W, r0, face: f, width: f + b, tyre, wall: side, tread, rim: q.rim, disc, pad: q.pad, sideM: sideM[ax], spin: [q.rim, tyre, disc].map((o) => ({ o, q: o.quaternion.clone() })), p0: [q.rim, tyre, disc, q.pad].map((o) => o.position.clone()) });
    }
    this.angle = 0;
    // machined hub behind the front-left wheel, revealed when the wheel comes off
    const w = this.w[0], hub = new THREE.Group(), qa = new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), w.axis); hub.quaternion.copy(qa); const blk = this.patch(new THREE.MeshStandardMaterial({ color: '#17171a', metalness: .85, roughness: .38 })), st = this.patch(new THREE.MeshStandardMaterial({ color: '#b9b6b0', metalness: 1, roughness: .3 }));
    const add = (r0, r1, h, y, m, x = 0, z = 0, sg = 48) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, sg), m); c.position.set(x, y, z); hub.add(c); return c; };
    add(.066, .082, .03, .012, blk); add(.034, .040, .05, .034, st); for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283; add(.0085, .0085, .06, .034, st, Math.cos(a) * .054, Math.sin(a) * .054, 12); } for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283; add(.006, .006, .02, .038, st, Math.cos(a) * .094, Math.sin(a) * .094, 6); }
    this.hub = hub; hub.position.copy(w.p0[2]).addScaledVector(w.axis, .012); w.g.add(hub); w.spin.push({ o: hub, q: qa.clone() });
  }
  /** a slot for a custom rim on every hub, lined up with the rim that came with the car */
  rims() {
    const C = (o) => this.patch(new THREE.MeshPhysicalMaterial({ metalness: 1, roughness: .3, clearcoat: .6, clearcoatRoughness: .08, envMapIntensity: 1.35, emissive: '#ff5a14', emissiveIntensity: 0, ...o })), S = (o) => this.patch(new THREE.MeshStandardMaterial(o));
    this.rimM = { face: C({}), side: C({}), lip: C({}), barrel: S({ color: '#4d4e54', metalness: 1, roughness: .42, side: THREE.DoubleSide }), metal: S({ color: '#c9c7c2', metalness: 1, roughness: .24 }), cap: S({ color: '#fff', map: capTexture(), metalness: .2, roughness: .35 }) };
    this.rimCache = new Map(); this.tyreCache = new Map(); const Y = V3(0, 1, 0);
    for (const w of this.w) { const out = w.axis.clone().multiplyScalar(w.side), c = new THREE.Group(); c.position.copy(out).multiplyScalar(w.W / 2 - .010); c.quaternion.setFromUnitVectors(Y, out); c.visible = false; w.c0 = c.position.clone(); w.up = Y; w.cust = c; w.slots = {}; for (const k in this.rimM) { const q = new THREE.Mesh(new THREE.BufferGeometry(), this.rimM[k]); q.name = 'Custom' + k; w.slots[k] = q; c.add(q); } w.g.add(c); w.spin.push({ o: c, q: c.quaternion.clone(), cust: true }); }
  }
  /** V12, tub and seats, merged down to one mesh per material */
  inside() {
    const src = buildInside((m) => this.patch(m, 'in'), this.patch(new THREE.MeshPhysicalMaterial({ color: '#fff', metalness: .35, roughness: .42, clearcoat: 1, clearcoatRoughness: .05 }), 'carbon')), by = new Map(); src.updateMatrixWorld(true); this.in = new THREE.Group(); this.in.name = 'Inside';
    src.traverse((o) => { if (!o.isMesh) return; let g = o.geometry.clone().applyMatrix4(o.matrixWorld); if (g.index) g = g.toNonIndexed(); g.deleteAttribute('uv'); (by.get(o.material) || by.set(o.material, []).get(o.material)).push(g); }); for (const [m, l] of by) this.in.add(new THREE.Mesh(mergeGeometries(l), m)); this.root.add(this.in);
  }
  /** spec holds an index into each list in WHEELS */
  setWheels(spec) {
    const W = WHEELS, was = this.spec; this.spec = { ...spec }; const g = (k) => W[k][spec[k]], ch = (...k) => !was || k.some((n) => was[n] !== spec[n]);
    const [, fc, fm, fr, sc] = g('face'), lip = g('lip'), M = this.rimM, put = (m, c, me, ro) => { m.color.set(c); m.metalness = me; m.roughness = ro; }; put(M.face, fc, fm, fr); put(M.side, sc || fc, sc ? .4 : fm, sc ? .3 : fr); lip[1] ? put(M.lip, lip[1], lip[2], lip[3]) : put(M.lip, sc || fc, sc ? .4 : fm, fr);
    { const r = this.R.Rim1, m = M.face; if (r) put(r, m.color, m.metalness, m.roughness); }
    if (this.R.Brake) this.R.Brake.color.set(g('caliper')[1]); const ty = g('tyre'); this.U.uTyC.value.set(ty[2]); this.U.uTyM.value.x = ty[1] === 'letters' ? 1 : 0; this.U.uTyM.value.y = ty[1] === 'ring' ? 1 : 0; this.dropTo = g('height')[1]; this.trackTo = g('track')[1];
    const shape = g('shape')[1], stock = shape === 'stock';
    const inch = (w) => g('size')[w.front ? 1 : 2];
    if (ch('size')) for (const w of this.w) { const r = rimR(inch(w)), k = [w.front, w.side, r].join(); let q = this.tyreCache.get(k); if (!q) this.tyreCache.set(k, q = buildTyre({ R: w.R, W: w.W, rim: r, s: w.side })); w.wall.geometry = q.side; w.tread.geometry = q.tread; if (w.ghost?.wall) w.ghost.wall.geometry = q.side; const z = r / w.r0; w.rim.scale.set(1, z, z); if (w.side > 0) { const h = w.R - r, a = Math.round(Math.PI * (w.R + r) / h), t = this.tyreCache.get('t' + a) || tyreTexture(a); this.tyreCache.set('t' + a, t); w.sideM.map = t; } }
    if (!stock && (!this.rimKey || ch('shape', 'size', 'profile', 'centre'))) for (const w of this.w) { const i = inch(w), wd = Math.round((w.W - .02) * 100) / 100, key = [shape, i, g('profile')[1], g('centre')[1], wd].join(); let q = this.rimCache.get(key); if (!q) { q = buildRim({ shape, inch: i, profile: g('profile')[1], centre: g('centre')[1], width: wd }); this.rimCache.set(key, q); } for (const k in q) { w.slots[k].geometry = q[k]; if (w.ghost?.[k]) w.ghost[k].geometry = q[k]; } this.rimKey = key; }
    this.stock = stock; if (was && ch('shape', 'size', 'profile', 'centre')) this.burst = 1; else if (was && ch('face', 'lip')) this.burst = Math.max(this.burst, .45);
  }
  ghosts() {
    this.gm = new THREE.ShaderMaterial({
      uniforms: { ...this.U, uC: { value: new THREE.Color('#ff6a1c') }, uGI: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `varying vec3 vN,vV,vCar;uniform mat4 uCarInv;void main(){vec4 w=modelMatrix*vec4(position,1.);vCar=(uCarInv*w).xyz;vN=normalize(mat3(modelMatrix)*normal);vV=normalize(cameraPosition-w.xyz);gl_Position=projectionMatrix*viewMatrix*w;}`,
      fragmentShader: `varying vec3 vN,vV,vCar;uniform float uGhostZ,uT,uGI;uniform vec3 uC;${NOISE}void main(){float nz=(vnoise(vCar.xy*9.+vCar.z*5.)-.5)*.16;if(vCar.z-uGhostZ+nz>=0.)discard;
 float f=pow(clamp(1.-abs(dot(normalize(vN),normalize(vV))),0.,1.),2.6);float l=smoothstep(.96,1.,sin(vCar.z*46.-uT*3.)*.5+.5)*.10;gl_FragColor=vec4(mix(vec3(.35,.42,.6),uC,smoothstep(0.,1.1,vCar.y))*(f*.85+l*f+.006)*uGI,1.);}` });
    this.gl = []; const list = [], ghostable = new Set([this.R['Paint 1'], this.R['Paint 2'], this.R.Glass, this.R.Rim1]); this.root.traverse((o) => { if (o.isMesh && ghostable.has(o.material)) list.push(o); });
    const add = (o) => { const g = new THREE.Mesh(o.geometry, this.gm); g.renderOrder = 5; g.layers.set(1); o.add(g); this.gl.push(g); return g; }; for (const o of list) add(o); for (const w of this.w) w.ghost = { face: add(w.slots.face), lip: add(w.slots.lip), wall: add(w.wall) };
  }
  /** colour change that wipes across the body from nose to tail */
  paintTo(hex) { const u = this.U; if (u.uPaintZ.value < TAIL) u.uColA.value.copy(u.uColB.value); u.uColB.value.set(hex); u.uPaintZ.value = NOSE + .15; }
  update(s, dt) {
    const U = this.U; U.uT.value += dt; U.uGhostZ.value = s.ghost; U.uGhostIn.value = s.ghostI > .5 && s.exh > 0 ? -10 : s.ghost; U.uHot.value = s.hot; U.uEdge.value = s.edge;
    this.drop += (this.dropTo - this.drop) * (1 - Math.exp(-5 * dt)); this.track += (this.trackTo - this.track) * (1 - Math.exp(-6 * dt)); this.burst *= Math.exp(-2.6 * dt); const low = this.drop * (1 - clamp(s.lift * 8)); for (const k of ['face', 'lip']) this.rimM[k].emissiveIntensity = this.burst > .01 ? this.burst * this.burst * .9 : 0;
    this.root.position.y = s.lift + s.shake - low; this.root.updateMatrixWorld(); U.uCarInv.value.copy(this.root.matrixWorld).invert();
    const g = s.ghost > -2.5 && s.ghostI > 0; for (const m of this.back) m.visible = s.explode > .01; this.tips.visible = s.exh < .5; this.in.visible = U.uFlip.value < 0 || s.ghost < 2.6 || s.exh > 0; for (const m of this.gl) m.visible = g; this.gm.uniforms.uGI.value = s.ghostI;
    for (const e of this.ex) { const k = ss(e.t, e.t + .72, s.explode); e.o.position.copy(e.base).addScaledVector(e.d, k); if (e.r) { e.o.rotation.set(e.r.x * k, e.r.y * k, e.r.z * k); this.v ||= V3(0, 0, 0); e.o.position.add(e.v).sub(this.v.copy(e.v).applyEuler(e.o.rotation)); } }
    this.angle += s.wheelSpeed * dt; this.steer = s.steer; const qs = new THREE.Quaternion(), Y = V3(0, 1, 0);
    for (const w of this.w) {
      w.g.quaternion.identity(); if (w.front) w.g.quaternion.setFromAxisAngle(Y, s.steer);
      const isL = w.front && w.side > 0; const pull = isL ? s.pull : 0; const a = this.angle + (isL ? s.pull * 1.4 + (this.turn = (this.turn || 0) + this.burst * 15 * dt) : 0);
      w.spin.forEach((x) => { x.o.quaternion.setFromAxisAngle(w.axis, a).multiply(x.q); if (isL && this.yaw && s.pull > .3 && (x.cust || x.o === w.rim)) x.o.quaternion.premultiply(qs.setFromAxisAngle(w.up, this.yaw * ss(.3, .9, s.pull))); });
      const off = (o, base, d) => o.position.copy(base).addScaledVector(w.axis, d * (1));
      off(w.rim, w.p0[0], pull * 1.02); off(w.cust, w.c0, pull * 1.02); off(w.tyre, w.p0[1], pull * .87); const on = !isL || s.wheelOn > .01; w.tyre.visible = on; w.rim.visible = on && this.stock; w.cust.visible = on && !this.stock; if (isL && s.wheelOn < 1) for (const o of [w.rim, w.cust, w.tyre]) o.position.addScaledVector(w.axis, (1 - s.wheelOn) * 5);
      w.pad.position.copy(w.p0[3]); if (s.lift > .02) w.g.position.y = this.ex.find((e) => e.o === w.g).base.y - Math.min(.07, s.lift * .1); w.g.position.y += low; w.g.position.x += w.side * this.track;
    }
    if (this.headMat) this.headMat.emissiveIntensity = s.head * 5; if (this.tailMat) this.tailMat.emissiveIntensity = .6 + s.tail * 7;
  }
}
