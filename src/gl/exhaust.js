import * as THREE from 'three';
import { NOISE, clamp, damp } from './util.js';
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

/** A full valvetronic system built from curves: headers, X-pipe, silencers, valve bodies and quad tips. */
export class Exhaust {
  constructor() {
    this.g = new THREE.Group(); this.u = { uT: { value: 0 }, uFlow: { value: 0 }, uGlow: { value: 0 } };
    const ti = (len) => { const m = new THREE.MeshPhysicalMaterial({ color: '#b9b4ad', metalness: 1, roughness: .3, envMapIntensity: .5 });
      m.onBeforeCompile = (s) => { Object.assign(s.uniforms, this.u, { uL: { value: len } }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vT;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvT=uv;');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vT;uniform float uT,uFlow,uGlow,uL;${NOISE}
 vec3 heat(float t){vec3 a=vec3(.80,.78,.74),b=vec3(.86,.60,.26),c=vec3(.62,.20,.42),d=vec3(.18,.24,.72),e=vec3(.36,.62,.78);return t<.25?mix(a,b,t*4.):t<.5?mix(b,c,(t-.25)*4.):t<.75?mix(c,d,(t-.5)*4.):mix(d,e,(t-.75)*4.);}`)
          .replace('#include <color_fragment>', `#include <color_fragment>\n float w=abs(fract(vT.x*uL*1.7+.5)-.5)*2.;float ht=pow(clamp(1.-w,0.,1.),3.)*(.8+.4*vnoise(vec2(vT.y*8.,vT.x*30.)));diffuseColor.rgb*=heat(clamp(ht,0.,1.));diffuseColor.rgb*=1.-.55*smoothstep(.025,.0,w);`)
          .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n float fl=pow(.5+.5*sin(vT.x*uL*7.-uT*(9.+uFlow*16.)),6.);totalEmissiveRadiance+=vec3(1.,.28,.05)*(fl*uFlow*.55+uGlow*(.12+.3*vnoise(vT*vec2(18.,6.))));`); };
      m.customProgramCacheKey = () => 'eh-ti'; return m; };
    const steel = new THREE.MeshPhysicalMaterial({ color: '#8f8d8a', metalness: 1, roughness: .32, envMapIntensity: .5 }); const dark = new THREE.MeshStandardMaterial({ color: '#15151a', metalness: .8, roughness: .35 }); const flapM = new THREE.MeshStandardMaterial({ color: '#c8c4bd', metalness: 1, roughness: .3, side: THREE.DoubleSide, emissive: '#ff5a14', emissiveIntensity: 0 }); this.flapM = flapM;
    const tube = (pts, r, seg = 90) => { const c = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', .35); const L = c.getLength(); const m = new THREE.Mesh(new THREE.TubeGeometry(c, seg, r, 20, false), ti(L)); this.g.add(m); return c; };
    const cyl = (r, l, p, mat, rx = Math.PI / 2, seg = 36) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, l, seg), mat); m.position.copy(p); m.rotation.x = rx; this.g.add(m); return m; };
    this.curves = []; this.flaps = []; this.tips = [];
    // mid-engined layout: six headers a side off the V12, X-pipe, one wide silencer, two valves, two high centre tips
    const can = new THREE.Mesh(new THREE.CapsuleGeometry(.128, .62, 12, 44), new THREE.MeshPhysicalMaterial({ color: '#a7a39c', metalness: 1, roughness: .38, envMapIntensity: .5 })); can.rotation.z = Math.PI / 2; can.scale.set(1, 1, 1.12); can.position.set(0, .47, -1.84); this.g.add(can);
    for (const x of [-.31, -.105, .105, .31]) { const b = new THREE.Mesh(new THREE.TorusGeometry(.130, .008, 8, 44), dark); b.rotation.y = Math.PI / 2; b.scale.set(1.12, 1, 1); b.position.set(x, .47, -1.84); this.g.add(b); }
    for (const s of [1, -1]) {
      for (let i = 0; i < 6; i++) { const z = -.59 - i * .108, m = -1.26 + (i % 3) * .02; tube([V3(s * .29, .50, z), V3(s * .41, .47, z - .01), V3(s * .47, .36, z - .05), V3(s * (.45 - (i % 2) * .03), .27, Math.max(m + .05, z - .16)), V3(s * .41, .255, m - .03)], .0205, 44); }
      const a = tube([V3(s * .41, .255, -1.27), V3(s * .36, .245, -1.38), V3(s * .055, .25, -1.50), V3(s * .055, .27, -1.56), V3(s * .24, .33, -1.66), V3(s * .27, .42, -1.76)], .046, 120);
      cyl(.064, .10, V3(s * .41, .255, -1.25), steel); cyl(.060, .03, V3(s * .055, .26, -1.53), steel);
      const x = s * .289, c = tube([V3(x, .53, -1.93), V3(x, .585, -1.99), V3(x, .612, -2.05), V3(x, .615, -2.11)], .050, 30); this.curves.push([a, c]);
      // valve housing + actuator
      cyl(.064, .08, V3(x, .612, -2.04), steel); const act = new THREE.Mesh(new THREE.BoxGeometry(.075, .05, .085), dark); act.position.set(x, .705, -2.04); this.g.add(act); cyl(.008, .07, V3(x, .675, -2.04), steel, 0, 10);
      const flap = new THREE.Mesh(new THREE.CircleGeometry(.056, 32), flapM); flap.position.set(x, .615, -2.14); this.g.add(flap); this.flaps.push(flap);
      // tip: open, rolled lip
      const prof = [[.058, 0], [.068, .05], [.078, .22], [.086, .30], [.083, .312], [.076, .30], [.070, .22], [.056, .05]].map(([r, y]) => new THREE.Vector2(r, y));
      const lg = new THREE.LatheGeometry(prof, 48), uv = lg.attributes.uv; for (let q = 0; q < uv.count; q++) uv.setXY(q, uv.getY(q), Math.abs(uv.getX(q) - .5)); /* heat colours run along the tip, with no seam */ const tip = new THREE.Mesh(lg, ti(.5)); tip.rotation.x = -Math.PI / 2; tip.position.set(x, .615, -2.06); this.g.add(tip); this.tips.push(V3(x, .615, -2.37));
    }
    // flame cones with shock diamonds
    this.fu = { uT: this.u.uT, uP: { value: 0 } };
    const fm = new THREE.ShaderMaterial({ uniforms: this.fu, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, vertexShader: `varying vec2 vUv;varying vec3 vN,vV;void main(){vUv=uv;vec4 w=modelMatrix*vec4(position,1.);vN=normalize(mat3(modelMatrix)*normal);vV=normalize(cameraPosition-w.xyz);gl_Position=projectionMatrix*viewMatrix*w;}`,
      fragmentShader: `varying vec2 vUv;varying vec3 vN,vV;uniform float uT,uP;${NOISE}void main(){float y=vUv.y;float n=fbm(vec2(vUv.x*7.,y*4.-uT*9.));float core=pow(clamp(abs(dot(normalize(vN),normalize(vV))),0.,1.),1.6);
 float len=uP*(.72+.45*vnoise(vec2(uT*19.,1.)));float a=smoothstep(len,len*.12,y+n*.28)*core;float dia=pow(.5+.5*cos(y*30.-1.),4.)*smoothstep(.75,.0,y);
 vec3 c=mix(vec3(.18,.32,1.4),vec3(2.4,.62,.10),smoothstep(.02,.4,y+n*.12));c+=vec3(1.6,1.2,1.)*dia*1.4;gl_FragColor=vec4(c*a*uP*2.4,1.);}` });
    this.fl = []; for (const t of this.tips) { const g = new THREE.ConeGeometry(.074, 1.35, 28, 30, true); g.translate(0, .675, 0); const m = new THREE.Mesh(g, fm); m.rotation.x = -Math.PI / 2; m.position.copy(t); m.layers.enable(1); this.g.add(m); this.fl.push(m); }
    // the glow down each pipe: rings that rush at the camera and hand over to the light tunnel
    this.du = { uT: this.u.uT, uP: this.fu.uP, uD: { value: 0 } }; const dm = new THREE.ShaderMaterial({ uniforms: this.du, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 vUv;void main(){vUv=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec2 vUv;uniform float uT,uP,uD;void main(){float r=clamp(length(vUv),.004,1.);float z=-log(r);float ring=smoothstep(.80,1.,abs(fract(z*1.15+uT*(.5+uD*2.6))*2.-1.));vec3 c=mix(vec3(2.2,.42,.06),vec3(2.1,1.75,1.4),ring)*ring*(.25+uD*1.6)*smoothstep(0.,.14,r);c+=vec3(2.6,.62,.12)*(pow(1.-r,2.2)*(.10+uP*1.5)+smoothstep(.7,1.,r)*uP*.5);gl_FragColor=vec4(c*step(r,.999),1.);}` });
    for (const t of this.tips) { const m = new THREE.Mesh(new THREE.CircleGeometry(.070, 40), dm); m.rotation.y = Math.PI; m.position.set(t.x, t.y, t.z + .29); m.layers.enable(1); this.g.add(m); }
    // gas particles that follow the plumbing
    const N = this.N = 260; this.pp = new Float32Array(N * 3); this.pd = Array.from({ length: N }, (_, i) => ({ c: i % 2, t: Math.random(), v: .5 + Math.random() * .5, o: [Math.random() - .5, Math.random() - .5], }));
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(this.pp, 3));
    this.lut = this.curves.map(([a, c]) => { const p = [...a.getSpacedPoints(70), ...c.getSpacedPoints(16)]; const e = p[p.length - 1]; for (let i = 1; i <= 34; i++) p.push(V3(e.x, e.y + (i / 34) ** 2 * .12, e.z - i * .055)); return p; });
    this.pm = new THREE.PointsMaterial({ size: .022, color: new THREE.Color('#ff7a2a').multiplyScalar(1.5), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
    this.pm.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.a*=smoothstep(.5,.08,length(gl_PointCoord-.5));'); };
    this.pts = new THREE.Points(geo, this.pm); this.pts.frustumCulled = false; this.pts.layers.set(1); this.g.add(this.pts);
    this.valve = 0; this.fire = 0;
  }
  update(dt, { open, rev, show, y, dive = 0 }) {
    this.g.visible = show > .01; if (!this.g.visible) return; this.g.position.y = y;
    this.u.uT.value += dt; this.du.uD.value = dive; this.valve = damp(this.valve, open || dive > .05 ? 1 : 0, 9, dt); this.fire = damp(this.fire, rev * (open ? 1 : .0), 7, dt);
    this.u.uFlow.value = .25 + rev * .9; this.u.uGlow.value = rev * .5 * show; this.fu.uP.value = this.fire; this.flapM.emissiveIntensity = rev * .8;
    this.flaps.forEach((f, i) => { f.visible = dive < .15; f.rotation.x = this.valve * 1.42 + (rev > .1 && !open ? Math.sin(this.u.uT.value * 40 + i) * .03 : 0); }); this.fl.forEach((f) => { f.visible = this.fire > .02; });
    this.pm.opacity = clamp(.45 + rev * .55) * show * (1 - dive); const sp = .16 + rev * 1.1;
    this.pd.forEach((p, i) => { p.t = (p.t + dt * sp * p.v * .5) % 1; const L = this.lut[p.c]; let f = p.t * (L.length - 1); const lim = 86; if (this.valve < .5 && f > lim) { p.t = 0; f = 0; } const k = f | 0, a = L[k], b = L[Math.min(k + 1, L.length - 1)], r = f - k; const sd = f > lim ? .05 + (f - lim) * .006 : .055; this.pp[i * 3] = a.x + (b.x - a.x) * r + p.o[0] * sd; this.pp[i * 3 + 1] = a.y + (b.y - a.y) * r + p.o[1] * sd; this.pp[i * 3 + 2] = a.z + (b.z - a.z) * r; });
    this.pts.geometry.attributes.position.needsUpdate = true;
  }
}
