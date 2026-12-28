import * as THREE from 'three';
import { NOISE } from './util.js';

const V = `uniform mat4 uTex;varying vec4 vP;varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vP=uTex*w;gl_Position=projectionMatrix*viewMatrix*w;}`;
const F = `uniform sampler2D tR;uniform vec3 uBase,uFog,uSpill;uniform float uFogD,uRefl,uTravel,uHaus,uStudio,uTunnel,uShadow,uHead,uTime,uRough,uDoor,uWet;
uniform vec2 uRes;varying vec4 vP;varying vec3 vW;${NOISE}
vec2 hexE(vec2 p){const vec2 s=vec2(1.,1.7320508);vec4 hC=floor(vec4(p,p-vec2(.5,1.))/s.xyxy)+.5;vec4 h=vec4(p-hC.xy*s,p-(hC.zw+.5)*s);
 vec2 a=dot(h.xy,h.xy)<dot(h.zw,h.zw)?h.xy:h.zw;vec2 q=abs(a);float e=max(dot(q,s*.5),q.x);vec2 id=dot(h.xy,h.xy)<dot(h.zw,h.zw)?hC.xy:hC.zw+.5;return vec2(.5-e,h21(id));}
float box(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
void main(){
 vec3 V=normalize(cameraPosition-vW);vec2 p=vW.xz;p.y+=uTravel;
 float n=fbm(p*1.1),m=fbm(p*.33+4.);
 float outside=uHaus*smoothstep(7.05,7.2,vW.z);
 float wet=smoothstep(.40,.60,m)*mix(.65,1.,outside);
 wet=mix(wet,1.,uTunnel*.75)*(1.-uStudio)*uWet;
 vec2 hx=hexE(p*2.6);float joint=smoothstep(.0,.05,hx.x);
 float rough=mix(.34+.35*n,.5+.25*hx.y,outside);rough=mix(rough,.07,wet*mix(1.,mix(.55,1.,joint),outside));rough=mix(rough,uRough,uStudio);
 vec2 g=vec2(vnoise(p*22.)-.5,vnoise(p*22.+9.)-.5)*mix(.045,.006,wet)*(1.-uStudio*.9);
 g+=outside*(1.-joint)*vec2(.03,.05);
 // drizzle rings in the puddles outside
 if(outside>.01){vec2 c=floor(p*1.6),f=fract(p*1.6)-.5;float t=fract(uTime*1.1+h21(c)*7.);float r=length(f);float w=sin((r-t*.5)*70.)*exp(-abs(r-t*.5)*26.)*(1.-t);g+=normalize(f+1e-4)*w*.035*wet*outside;}
 float dist=length(cameraPosition-vW);
 vec2 uv=vP.xy/vP.w;uv+=g*min(1.6,8./dist);
 float lod=rough*5.6;vec2 px=exp2(lod)/uRes*.75;
 vec3 r=textureLod(tR,uv,lod).rgb*.36;
 r+=textureLod(tR,uv+px*vec2(.9,.4),lod).rgb*.16+textureLod(tR,uv+px*vec2(-.4,.9),lod).rgb*.16+textureLod(tR,uv+px*vec2(-.9,-.4),lod).rgb*.16+textureLod(tR,uv+px*vec2(.4,-.9),lod).rgb*.16;
 float fr=mix(.16,1.,pow(1.-max(V.y,0.),3.2));
 float refl=uRefl*fr*mix(.55,1.25,wet)*mix(1.,mix(.35,1.,joint),outside);
 vec3 base=uBase*(.72+.5*n)*mix(1.,.65+.6*hx.y,outside)*mix(1.,.35+.65*joint,outside)*mix(1.,.55,wet);
 base=mix(base,uBase,uStudio);
 // pools of light: ceiling strips, headlights, door spill
 float strips=uHaus*(1.-outside)*(.55+.45*cos(vW.x*3.14159))*smoothstep(7.5,2.,abs(vW.z+1.));
 float hd=uHead*(exp(-pow((abs(vW.x)-.85)/(.35+max(vW.z-2.,0.)*.16),2.))*smoothstep(2.1,3.2,vW.z)*exp(-(vW.z-2.2)*.24));
 float spill=uDoor*outside*exp(-(vW.z-7.)*.22)*smoothstep(4.6+(vW.z-7.)*.35,2.4,abs(vW.x));
 vec3 col=base*(.25+strips*.5+uStudio*.75)+uSpill*(spill*.10+hd*.2)*(.5+n)+vec3(1.,.96,.88)*hd*.05;
 // road paint in the tunnel
 float lane=uTunnel*(smoothstep(.07,.05,abs(abs(vW.x)-2.6))+smoothstep(.05,.03,abs(vW.x))*step(.5,fract(p.y*.12)));
 col+=lane*.09;
 col+=r*refl;
 float sh=(1.-smoothstep(-.42,.62,box(vW.xz-vec2(0.,.12),vec2(1.02,2.15),.35)))*uShadow;
 col*=1.-sh*mix(.9,.72,uStudio);
 float fog=1.-exp(-pow(dist*uFogD,2.));
 col=mix(col,uFog,clamp(fog,0.,1.));
 gl_FragColor=vec4(col,1.);}`;

export class Floor extends THREE.Mesh {
  constructor(scale) {
    const v = (x) => ({ value: x });
    const u = { tR: v(null), uTex: v(new THREE.Matrix4()), uBase: v(new THREE.Color('#191720')), uFog: v(new THREE.Color()), uSpill: v(new THREE.Color('#ff8a3c')), uFogD: v(.03), uRefl: v(1), uTravel: v(0), uHaus: v(1), uStudio: v(0), uTunnel: v(0), uShadow: v(1), uHead: v(0), uTime: v(0), uRough: v(.35), uDoor: v(0), uWet: v(1), uRes: v(new THREE.Vector2(4, 4)) };
    const g = new THREE.PlaneGeometry(160, 160); g.rotateX(-Math.PI / 2);
    super(g, new THREE.ShaderMaterial({ uniforms: u, vertexShader: V, fragmentShader: F }));
    this.u = u; this.scaleRes = scale; this.frustumCulled = false;
    this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
    u.tR.value = this.rt.texture; this.vc = new THREE.PerspectiveCamera();
    this._ = { rot: new THREE.Matrix4(), cp: new THREE.Vector3(), view: new THREE.Vector3(), look: new THREE.Vector3(), tgt: new THREE.Vector3(), n: new THREE.Vector3(0, 1, 0), pl: new THREE.Plane(), cl: new THREE.Vector4(), q: new THREE.Vector4() };
  }
  setSize(w, h) { const a = Math.max(4, w * this.scaleRes | 0), b = Math.max(4, h * this.scaleRes | 0); this.rt.setSize(a, b); this.u.uRes.value.set(a, b); }
  reflect(renderer, scene, cam) {
    const { rot, cp, view, look, tgt, n, pl, cl, q } = this._, vc = this.vc;
    if (cam.position.y < 0.02) return;
    rot.extractRotation(cam.matrixWorld); cp.setFromMatrixPosition(cam.matrixWorld);
    view.copy(cp).negate().reflect(n).negate();
    look.set(0, 0, -1).applyMatrix4(rot).add(cp); tgt.copy(look).negate().reflect(n).negate();
    vc.position.copy(view); vc.up.set(0, 1, 0).applyMatrix4(rot).reflect(n); vc.lookAt(tgt);
    vc.near = cam.near; vc.far = cam.far; vc.updateMatrixWorld(); vc.projectionMatrix.copy(cam.projectionMatrix);
    this.u.uTex.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(vc.projectionMatrix).multiply(vc.matrixWorldInverse);
    pl.setFromNormalAndCoplanarPoint(n, new THREE.Vector3(0, 0, 0)).applyMatrix4(vc.matrixWorldInverse);
    cl.set(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant); const pm = vc.projectionMatrix;
    q.x = (Math.sign(cl.x) + pm.elements[8]) / pm.elements[0]; q.y = (Math.sign(cl.y) + pm.elements[9]) / pm.elements[5]; q.z = -1; q.w = (1 + pm.elements[10]) / pm.elements[14];
    cl.multiplyScalar(2 / cl.dot(q)); pm.elements[2] = cl.x; pm.elements[6] = cl.y; pm.elements[10] = cl.z + 1 - .003; pm.elements[14] = cl.w;
    vc.projectionMatrixInverse.copy(pm).invert();
    this.visible = false; renderer.setRenderTarget(this.rt); renderer.clear(); renderer.render(scene, vc); renderer.setRenderTarget(null); this.visible = true;
  }
}
