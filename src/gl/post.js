import * as THREE from 'three';

// HDR scene -> dual-filter bloom -> one composite pass (camera motion blur, radial blur,
// chromatic split, edge softness, grade, grain, flash). Kept as a single pass on purpose.
const VERT = `varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`;
const DOWN = `varying vec2 vUv;uniform sampler2D t;uniform vec2 px;uniform float first;
vec3 s(vec2 o){return min(texture2D(t,vUv+o*px).rgb,vec3(40.));}
void main(){
 vec3 a=s(vec2(-1,-1)),b=s(vec2(1,-1)),c=s(vec2(-1,1)),d=s(vec2(1,1)),e=s(vec2(0)),
 f=s(vec2(-2,0)),g=s(vec2(2,0)),h=s(vec2(0,-2)),i=s(vec2(0,2));
 vec3 r=e*.2+(a+b+c+d)*.125+(f+g+h+i)*.075;
 if(first>.5){float l=max(r.r,max(r.g,r.b));r*=smoothstep(1.05,2.8,l);r/=1.+l*.035;}
 gl_FragColor=vec4(r,1.);}`;
const UP = `varying vec2 vUv;uniform sampler2D t;uniform sampler2D t2;uniform vec2 px;uniform float k;
void main(){vec3 r=vec3(0.);
 r+=texture2D(t,vUv).rgb*4.;
 r+=(texture2D(t,vUv+px*vec2(1,0)).rgb+texture2D(t,vUv-px*vec2(1,0)).rgb+texture2D(t,vUv+px*vec2(0,1)).rgb+texture2D(t,vUv-px*vec2(0,1)).rgb)*2.;
 r+=texture2D(t,vUv+px).rgb+texture2D(t,vUv-px).rgb+texture2D(t,vUv+px*vec2(1,-1)).rgb+texture2D(t,vUv+px*vec2(-1,1)).rgb;
 gl_FragColor=vec4(texture2D(t2,vUv).rgb+r/16.*k,1.);}`;
const FINAL = `varying vec2 vUv;
uniform sampler2D tS,tB,tSoft;uniform mat4 uInv,uPrev;uniform float uZ,uCam,uRad,uCA,uBloom,uTime,uExp,uGrain,uVig,uSoft,uFlash,uAspect,uLight;
uniform vec3 uFlashCol;uniform vec2 uCenter;
float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){
 vec4 w=uInv*vec4(vUv*2.-1.,uZ,1.);w/=w.w;vec4 p=uPrev*w;vec2 vel=(vUv-(p.xy/p.w*.5+.5))*uCam;
 float vl=length(vel);vel*=min(1.,.055/max(vl,1e-5));
 vec2 d=vUv-uCenter;float r=length(d*vec2(uAspect,1.));
 vec2 dir=vel+d*uRad*smoothstep(.05,.9,r);
 float j=h(gl_FragCoord.xy+fract(uTime)*61.)-.5;
 vec3 c=vec3(0.);vec2 ca=d*(uCA*(.25+r*r));
 #ifdef HQ
 const int N=12;
 #else
 const int N=6;
 #endif
 float amt=length(dir);
 if(amt<.0008){c=vec3(texture2D(tS,vUv+ca).r,texture2D(tS,vUv).g,texture2D(tS,vUv-ca).b);}
 else{for(int i=0;i<N;i++){float t=(float(i)+.5+j)/float(N)-.5;vec2 q=vUv+dir*t;
  c+=vec3(texture2D(tS,q+ca).r,texture2D(tS,q).g,texture2D(tS,q-ca).b);}c/=float(N);}
 float soft=uSoft*smoothstep(.32,1.05,r);
 c=mix(c,texture2D(tSoft,vUv).rgb,soft);
 c+=texture2D(tB,vUv).rgb*uBloom;
 c*=uExp;
 c=aces(c);
 float l=dot(c,vec3(.299,.587,.114));
 vec3 g=mix(c,c*vec3(1.03,.99,.96)+vec3(.004,.002,.008)*(1.-l),1.-uLight);
 g=mix(vec3(l),g,1.06);
 g*=1.-uVig*smoothstep(.45,1.35,r);
 g=pow(max(g,0.),vec3(1./2.2));
 g+=(h(gl_FragCoord.xy*.93+fract(uTime*7.)*91.)-.5)*uGrain*(1.-l*.6);
 g=mix(g,uFlashCol,uFlash);
 gl_FragColor=vec4(g,1.);}`;

export class Post {
  constructor(renderer, { hq = true, samples = 4 } = {}) {
    this.r = renderer; this.levels = hq ? 6 : 5;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2));
    this.q = new THREE.Mesh(geo); this.q.frustumCulled = false;
    this.qs = new THREE.Scene(); this.qs.add(this.q); this.qc = new THREE.Camera();
    const m = (f, u, defines = {}) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: f, uniforms: u, depthTest: false, depthWrite: false, defines, toneMapped: false });
    this.down = m(DOWN, { t: { value: null }, px: { value: new THREE.Vector2() }, first: { value: 0 } });
    this.up = m(UP, { t: { value: null }, t2: { value: null }, px: { value: new THREE.Vector2() }, k: { value: 1 } });
    const v = (x) => ({ value: x });
    this.u = { tS: v(null), tB: v(null), tSoft: v(null), uInv: v(new THREE.Matrix4()), uPrev: v(new THREE.Matrix4()), uZ: v(.98), uCam: v(1), uRad: v(0), uCA: v(.004), uBloom: v(.7), uTime: v(0), uExp: v(1), uGrain: v(.05), uVig: v(.5), uSoft: v(.5), uFlash: v(0), uFlashCol: v(new THREE.Color(0, 0, 0)), uCenter: v(new THREE.Vector2(.5, .5)), uAspect: v(1.6), uLight: v(0) };
    this.fin = m(FINAL, this.u, hq ? { HQ: 1 } : {});
    const o = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false };
    this.rt = new THREE.WebGLRenderTarget(4, 4, { ...o, depthBuffer: true, samples });
    this.d = []; this.p = [];
    for (let i = 0; i < this.levels; i++) { this.d.push(new THREE.WebGLRenderTarget(4, 4, o)); this.p.push(new THREE.WebGLRenderTarget(4, 4, o)); }
    this.prev = new THREE.Matrix4(); this.vp = new THREE.Matrix4(); this.cut = true;
  }
  setSize(w, h) {
    this.rt.setSize(w, h); let a = w, b = h; this.u.uAspect.value = w / h;
    for (let i = 0; i < this.levels; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); this.d[i].setSize(a, b); this.p[i].setSize(a, b); }
  }
  pass(mat, target) { this.q.material = mat; this.r.setRenderTarget(target); this.r.render(this.qs, this.qc); }
  render(scene, cam, dt, focus = 6) {
    const { r, u, d, p, levels: L } = this;
    r.setRenderTarget(this.rt); r.clear(); r.render(scene, cam);
    let src = this.rt;
    for (let i = 0; i < L; i++) { this.down.uniforms.t.value = src.texture; this.down.uniforms.px.value.set(1 / src.width, 1 / src.height); this.down.uniforms.first.value = i === 0 ? 1 : 0; this.pass(this.down, d[i]); src = d[i]; }
    let acc = d[L - 1];
    for (let i = L - 2; i >= 0; i--) { this.up.uniforms.t.value = acc.texture; this.up.uniforms.t2.value = d[i].texture; this.up.uniforms.px.value.set(1 / acc.width, 1 / acc.height); this.up.uniforms.k.value = .86; this.pass(this.up, p[i]); acc = p[i]; }
    // unthresholded soft copy for edge falloff
    this.down.uniforms.t.value = this.rt.texture; this.down.uniforms.px.value.set(3 / this.rt.width, 3 / this.rt.height); this.down.uniforms.first.value = 0; this.pass(this.down, d[0]);
    this.down.uniforms.t.value = d[0].texture; this.down.uniforms.px.value.set(1.6 / d[0].width, 1.6 / d[0].height); this.pass(this.down, d[1]);
    this.vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    if (this.cut) { this.prev.copy(this.vp); this.cut = false; }
    u.uInv.value.copy(this.vp).invert(); u.uPrev.value.copy(this.prev);
    const n = cam.near, f = cam.far; u.uZ.value = (f + n) / (f - n) - (2 * f * n) / ((f - n) * focus);
    const base = u.uCam.value; u.uCam.value = base * Math.min(2, (1 / 60) / Math.max(dt, .004)) * 1.6;
    u.tS.value = this.rt.texture; u.tB.value = acc.texture; u.tSoft.value = d[1].texture;
    this.pass(this.fin, null); u.uCam.value = base; this.prev.copy(this.vp);
  }
}
