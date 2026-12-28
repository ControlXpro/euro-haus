import * as THREE from 'three';
import { SVGLoader } from 'three/addons/loaders/SVGLoader.js';
import data from '../logo.json';
import { PAL } from './util.js';

const flip = (d) => { let i = 0; return d.replace(/-?\d+(\.\d+)?/g, (n) => (i++ % 2 ? String(-n) : n)); };
const shapes = (d) => { const s = new SVGLoader().parse(`<svg xmlns="http://www.w3.org/2000/svg"><path fill-rule="evenodd" d="${flip(d)}"/></svg>`); return s.paths.flatMap((p) => p.toShapes()); };
export const gradAt = (t, c = new THREE.Color()) => t < .45 ? c.copy(PAL.amber).lerp(PAL.ember, t / .45) : c.copy(PAL.ember).lerp(PAL.red, Math.min(1, (t - .45) / .35));

/** Extruded logo. kind 'wide' (one line) or 'stacked' (the official lock-up). Units: metres after `scale`. */
export function buildLogo({ kind = 'wide', scale = .006, depth = 14, letterMat, glow = 2.2, cx, cy }) {
  const g = new THREE.Group(), L = kind === 'wide' ? data.wide : data.stacked, S = kind === 'wide' ? data.wideLines : data.lines;
  const x0 = kind === 'wide' ? 138 : 13, xr = kind === 'wide' ? 750 : 473; cx ??= kind === 'wide' ? 510 : 252; cy ??= kind === 'wide' ? 160 : 237;
  const fix = (geo) => { geo.translate(-cx, cy, 0); geo.scale(scale, scale, scale); return geo; };
  const letters = L.map(({ d }) => { const geo = new THREE.ExtrudeGeometry(shapes(d), { depth, bevelEnabled: true, bevelThickness: 1.6, bevelSize: 1.1, bevelSegments: 3, curveSegments: 10 }); fix(geo); const m = new THREE.Mesh(geo, letterMat); g.add(m); return m; });
  const u = { uReveal: { value: 2 }, uGlow: { value: glow }, uX0: { value: (x0 - cx) * scale }, uXR: { value: xr * scale }, uTip: { value: 1 } };
  const lm = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  lm.onBeforeCompile = (s) => { Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vX;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvX=position.x;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vX;uniform float uReveal,uGlow,uX0,uXR,uTip;').replace('#include <color_fragment>', '#include <color_fragment>\nfloat k=(vX-uX0)/uXR;if(k>uReveal)discard;diffuseColor.rgb*=uGlow;diffuseColor.rgb+=vec3(3.,1.6,.7)*smoothstep(.05,0.,uReveal-k)*step(uReveal,1.02)*uTip;'); };
  const lines = S.map(({ d }) => { const geo = new THREE.ExtrudeGeometry(shapes(d), { depth: depth * .6, bevelEnabled: false, curveSegments: 14 }); const p = geo.attributes.position, c = new Float32Array(p.count * 3), col = new THREE.Color(); for (let i = 0; i < p.count; i++) { gradAt((p.getX(i) - x0) / xr, col); col.toArray(c, i * 3); } geo.setAttribute('color', new THREE.BufferAttribute(c, 3)); fix(geo); const m = new THREE.Mesh(geo, lm); g.add(m); return m; });
  return { g, letters, lines, u };
}
