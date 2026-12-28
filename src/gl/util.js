import * as THREE from 'three';
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
/** 1 inside [b,c], easing in over a..b and out over c..d */
export const win = (a, b, c, d, x) => ss(a, b, x) * (1 - ss(c, d, x));
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export const PAL = {
  amber: new THREE.Color('#f7941e'), ember: new THREE.Color('#f15a24'), red: new THREE.Color('#ed1c24'),
  ivory: new THREE.Color('#d8d4c4'), ink: new THREE.Color('#0b0a0e'), wall: new THREE.Color('#1b1922'),
};
export const NOISE = /* glsl */`
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vnoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vnoise(p);p=p*2.03+7.1;a*=.5;}return s;}
`;
